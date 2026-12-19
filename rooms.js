/* --------------------------------------------------------------------------
   Multiplayer rooms (WebSocket)
   - One player creates a room and gets a 6-digit code
   - Up to 5 players join with that code and their own name
   - The host starts the race; everyone types the same text and sees
     each other's cars move live
   -------------------------------------------------------------------------- */
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const MAX_PLAYERS = 5;
const COUNTDOWN_MS = 4000;
const RACE_TIMEOUT_MS = 5 * 60 * 1000;
const BROADCAST_MS = 150;
// Keep a seat this long when a connection drops (phone switched apps, bad network)
const GRACE_MS = 3 * 60 * 1000;

const rooms = new Map(); // code -> room
let nextId = 1;

function cleanName(v) {
  return String(v || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
}

function newCode() {
  for (let i = 0; i < 1000; i++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    if (!rooms.has(code)) return code;
  }
  return null;
}

function send(ws, msg) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
}

function publicState(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    status: room.status, // lobby | countdown | racing | finished
    raceNo: room.raceNo,
    players: [...room.players.values()].map(p => ({
      id: p.id,
      name: p.name,
      lane: p.lane,
      progress: p.progress,
      wpm: p.wpm,
      acc: p.acc,
      finished: p.finished,
      finishTime: p.finishTime,
      inRace: p.inRace,
      offline: !p.ws,
      left: !!p.left
    }))
  };
}

function broadcast(room, msg) {
  for (const p of room.players.values()) send(p.ws, msg);
}

function broadcastState(room) {
  broadcast(room, { type: 'state', room: publicState(room) });
}

function freeLane(room) {
  // Lane 3 (the 4th car) is filled first, like the solo game, then the rest
  const order = [3, 0, 1, 2, 4];
  const used = new Set([...room.players.values()].map(p => p.lane));
  return order.find(l => !used.has(l));
}

function uniqueName(room, name) {
  const taken = new Set([...room.players.values()].map(p => p.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  for (let i = 2; i < 10; i++) {
    const n = `${name.slice(0, 11)} ${i}`;
    if (!taken.has(n.toLowerCase())) return n;
  }
  return name;
}

function addPlayer(room, ws, name) {
  const player = {
    id: 'p' + nextId++,
    token: crypto.randomBytes(12).toString('hex'),
    ws,
    name: uniqueName(room, name),
    lane: freeLane(room),
    progress: 0, wpm: 0, acc: 100,
    finished: false, finishTime: null, inRace: false
  };
  room.players.set(player.id, player);
  ws.roomCode = room.code;
  ws.playerId = player.id;
  return player;
}

function endRace(room) {
  if (room.status !== 'racing' && room.status !== 'countdown') return;
  clearTimeout(room.timeout);
  room.status = 'finished';
  broadcastState(room);
}

function checkAllFinished(room) {
  const racers = [...room.players.values()].filter(p => p.inRace && !p.left);
  if (racers.length === 0 || racers.every(p => p.finished)) endRace(room);
}

function deletePlayer(room, player) {
  clearTimeout(player.dropTimer);
  room.players.delete(player.id);
  if (room.players.size === 0) {
    clearTimeout(room.timeout);
    clearInterval(room.ticker);
    rooms.delete(room.code);
    return;
  }
  if (room.hostId === player.id) {
    const all = [...room.players.values()];
    room.hostId = (all.find(p => p.ws) || all[0]).id;
  }
  broadcast(room, { type: 'info', text: `${player.name} left the room` });
  if (room.status === 'racing' || room.status === 'countdown') checkAllFinished(room);
  broadcastState(room);
}

// Player chose to leave: free the seat now
function removePlayer(ws) {
  const room = rooms.get(ws.roomCode);
  const player = room && room.players.get(ws.playerId);
  ws.roomCode = null;
  ws.playerId = null;
  if (player) deletePlayer(room, player);
}

// Connection dropped: keep the seat for a while so the player can come back
function dropConnection(ws) {
  const room = rooms.get(ws.roomCode);
  const player = room && room.players.get(ws.playerId);
  ws.roomCode = null;
  ws.playerId = null;
  if (!player || player.ws !== ws) return;
  player.ws = null;
  clearTimeout(player.dropTimer);
  player.dropTimer = setTimeout(() => {
    if (!player.ws && room.players.get(player.id) === player) deletePlayer(room, player);
  }, GRACE_MS);
  broadcastState(room);
}

function handle(ws, msg) {
  const room = rooms.get(ws.roomCode);
  const me = room && room.players.get(ws.playerId);

  switch (msg.type) {
    case 'create': {
      const name = cleanName(msg.name);
      if (!name) return send(ws, { type: 'error', text: 'Enter your name first.' });
      if (me) removePlayer(ws);
      const code = newCode();
      if (!code) return send(ws, { type: 'error', text: 'Could not create a room, try again.' });
      const r = { code, hostId: null, status: 'lobby', raceNo: 0, players: new Map(), passage: '' };
      rooms.set(code, r);
      const p = addPlayer(r, ws, name);
      r.hostId = p.id;
      r.ticker = setInterval(() => { if (r.status === 'racing') broadcastState(r); }, BROADCAST_MS);
      send(ws, { type: 'joined', you: p.id, token: p.token, room: publicState(r) });
      break;
    }

    case 'join': {
      const name = cleanName(msg.name);
      const code = String(msg.code || '').replace(/\D/g, '');
      if (!name) return send(ws, { type: 'error', text: 'Enter your name first.' });
      if (code.length !== 6) return send(ws, { type: 'error', text: 'The room code has 6 numbers.' });
      const r = rooms.get(code);
      if (!r) return send(ws, { type: 'error', text: `No room found with code ${code}.` });
      if (me && room === r) return send(ws, { type: 'joined', you: me.id, token: me.token, room: publicState(r) });
      if (r.players.size >= MAX_PLAYERS) return send(ws, { type: 'error', text: 'This room is full (5 players).' });
      if (r.status === 'countdown' || r.status === 'racing') {
        return send(ws, { type: 'error', text: 'A race is running in this room. Try again when it ends.' });
      }
      if (me) removePlayer(ws);
      const p = addPlayer(r, ws, name);
      send(ws, { type: 'joined', you: p.id, token: p.token, room: publicState(r) });
      broadcast(r, { type: 'info', text: `${p.name} joined the room` });
      broadcastState(r);
      break;
    }

    case 'resume': {
      const r = rooms.get(String(msg.code || ''));
      const p = r && [...r.players.values()].find(x => x.token === msg.token);
      if (!p) return send(ws, { type: 'resume_failed' });
      if (me && me !== p) removePlayer(ws);
      if (p.ws && p.ws !== ws) {
        const old = p.ws;
        old.roomCode = null; old.playerId = null;
        try { old.terminate(); } catch { /* ignore */ }
      }
      clearTimeout(p.dropTimer);
      p.ws = ws;
      ws.roomCode = r.code;
      ws.playerId = p.id;
      // A reloaded page has lost its race; do not make the others wait for it
      if (p.inRace && !p.finished && !msg.inRace && (r.status === 'racing' || r.status === 'countdown')) {
        p.inRace = false;
        checkAllFinished(r);
      }
      send(ws, { type: 'joined', you: p.id, token: p.token, resumed: true, room: publicState(r) });
      broadcastState(r);
      break;
    }

    case 'leave':
      removePlayer(ws);
      send(ws, { type: 'left' });
      break;

    case 'start': {
      if (!me) return;
      if (room.hostId !== me.id) return send(ws, { type: 'error', text: 'Only the room creator can start the race.' });
      if (room.status === 'countdown' || room.status === 'racing') return;
      if (room.players.size < 2) return send(ws, { type: 'error', text: 'Wait for at least one more player to join.' });
      const passage = String(msg.passage || '').replace(/\s+/g, ' ').trim().slice(0, 1500);
      if (passage.length < 20) return send(ws, { type: 'error', text: 'Could not start, try again.' });
      room.passage = passage;
      room.raceNo++;
      room.status = 'countdown';
      for (const p of room.players.values()) {
        Object.assign(p, { progress: 0, wpm: 0, acc: 100, finished: false, finishTime: null, inRace: true });
      }
      broadcast(room, { type: 'countdown', passage, ms: COUNTDOWN_MS, raceNo: room.raceNo, room: publicState(room) });
      setTimeout(() => {
        if (room.status !== 'countdown') return;
        room.status = 'racing';
        room.startedAt = Date.now();
        broadcast(room, { type: 'go', raceNo: room.raceNo });
        broadcastState(room);
      }, COUNTDOWN_MS);
      room.timeout = setTimeout(() => endRace(room), COUNTDOWN_MS + RACE_TIMEOUT_MS);
      break;
    }

    case 'progress': {
      if (!me || room.status !== 'racing' || !me.inRace || me.finished) return;
      me.progress = Math.max(0, Math.min(1, Number(msg.progress) || 0));
      me.wpm = Math.max(0, Math.min(400, Number(msg.wpm) || 0));
      me.acc = Math.max(0, Math.min(100, Number(msg.acc) || 0));
      break;
    }

    case 'finish': {
      if (!me || room.status !== 'racing' || !me.inRace || me.finished) return;
      me.finished = true;
      me.progress = 1;
      me.wpm = Math.max(0, Math.min(400, Number(msg.wpm) || 0));
      me.acc = Math.max(0, Math.min(100, Number(msg.acc) || 0));
      // Use the server clock so nobody can fake a faster time
      me.finishTime = Math.max(0.5, (Date.now() - room.startedAt) / 1000);
      broadcastState(room);
      checkAllFinished(room);
      break;
    }

    case 'ping':
      send(ws, { type: 'pong' });
      break;
  }
}

function attachRooms(server) {
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8 * 1024 });

  wss.on('connection', (ws) => {
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('message', (data) => {
      let msg;
      try { msg = JSON.parse(data); } catch { return; }
      if (msg && typeof msg.type === 'string') handle(ws, msg);
    });
    ws.on('close', () => dropConnection(ws));
    ws.on('error', () => {});
  });

  // Drop connections that stopped answering
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) { ws.terminate(); continue; }
      ws.isAlive = false;
      ws.ping();
    }
  }, 25000);
  wss.on('close', () => clearInterval(beat));

  return wss;
}

module.exports = { attachRooms };
