/* ==========================================================================
   Typing Car Racing — Multiplayer rooms (client)
   Create a room -> share the 6-digit code -> up to 5 friends join with
   their name -> the host starts -> everyone races the same text live.
   ========================================================================== */
(function (global) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAME_KEY = 'tcr_player_name';
  const SESSION_KEY = 'tcr_room_session';

  class RoomClient {
    constructor(app) {
      this.app = app;
      this.ws = null;
      this.room = null;      // latest room state from the server
      this.youId = null;
      this.raceNo = 0;
      this.inRace = false;   // this browser is in the current room race
      this.sendTimer = null;
      this.countdownTimer = null;
      this.pending = null;   // message to send once connected
      this.reconnectTries = 0;
      this.reconnecting = false;
      this.session = null;   // { code, token } to get the seat back after a drop
      this.afterResume = null;

      this.dom = {
        backdrop: $('roomBackdrop'),
        menu: $('roomMenu'),
        lobby: $('roomLobby'),
        name: $('roomName'),
        code: $('roomCodeInput'),
        error: $('roomError'),
        lobbyError: $('roomLobbyError'),
        btnCreate: $('btnRoomCreate'),
        btnJoin: $('btnRoomJoin'),
        btnClose: $('btnRoomClose'),
        btnStart: $('btnRoomStart'),
        btnLeave: $('btnRoomLeave'),
        btnCopy: $('btnRoomCopy'),
        codeBig: $('roomCodeBig'),
        playerList: $('roomPlayers'),
        waitText: $('roomWaitText'),
        lastResults: $('roomLastResults'),
        badge: $('roomBadge'),
        badgeCode: $('roomBadgeCode'),
        hint: $('startHintPill'),
        raceAgain: $('btnRaceAgain'),
        standings: $('standingsList'),
        resPlaced: $('resPlaced'),
        resultsTitle: $('resultsTitle')
      };

      app.roomHooks = {
        onFinish: (r) => this._onLocalFinish(r),
        onLeaveRace: () => this._backToLobby()
      };

      this._bind();
      this._resumeSaved();
    }

    /* ---------------- UI wiring ---------------- */
    _bind() {
      const open = () => this.open();
      ['btnRooms', 'btnRoomsTop', 'btnRoomsDrawer'].forEach((id) => {
        const b = $(id);
        if (b) b.addEventListener('click', () => {
          const drawer = $('mobileDrawerBackdrop');
          if (drawer) drawer.classList.add('hidden');
          open();
        });
      });
      if (this.dom.badge) this.dom.badge.addEventListener('click', open);

      this.dom.btnClose.addEventListener('click', () => this.close());
      this.dom.backdrop.addEventListener('click', (e) => { if (e.target === this.dom.backdrop) this.close(); });

      this.dom.btnCreate.addEventListener('click', () => {
        const name = this._readName();
        if (!name) return;
        this._send({ type: 'create', name });
      });
      this.dom.btnJoin.addEventListener('click', () => this._join());
      this.dom.code.addEventListener('input', () => {
        this.dom.code.value = this.dom.code.value.replace(/\D/g, '').slice(0, 6);
        this.dom.code.classList.remove('invalid');
      });
      this.dom.code.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this._join(); } });
      this.dom.name.addEventListener('input', () => this.dom.name.classList.remove('invalid'));

      this.dom.btnStart.addEventListener('click', () => {
        const passage = global.TCR.TextLibrary.getRaceText(this.app.prefs.topic, this.app.prefs.level, 'bots');
        this._send({ type: 'start', passage });
      });
      this.dom.btnLeave.addEventListener('click', () => this.leave());
      this.dom.btnCopy.addEventListener('click', () => this._copy(this.room ? this.room.code : '', this.dom.btnCopy, 'Copied!'));
      this.dom.codeBig.addEventListener('click', () => this._copy(this.room ? this.room.code : '', this.dom.btnCopy, 'Copied!'));

      // Coming back to the tab (e.g. after sending the code on WhatsApp): reconnect at once
      const wake = () => {
        if (document.visibilityState === 'hidden') return;
        if (this.session && (!this.ws || this.ws.readyState > 1)) this._reconnectNow();
      };
      document.addEventListener('visibilitychange', wake);
      global.addEventListener('online', wake);
      global.addEventListener('pageshow', wake);

      // "Race again" on the results card goes back to the room in a room race
      this.dom.raceAgain.addEventListener('click', (e) => {
        if (!this.app.roomRace) return;
        e.stopImmediatePropagation();
        this._backToLobby();
      }, true);

      // Keys typed inside the room dialog must not reach the game
      this.dom.backdrop.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') this.close();
      });
    }

    // After a reload or a closed tab on the phone, take the same seat back
    _resumeSaved() {
      let saved = null;
      try { saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch { /* ignore */ }
      if (!saved || !saved.code || !saved.token) return;
      this.session = saved;
      this.silentResume = true;
      this._reconnectNow();
    }

    _saveSession() {
      try {
        if (this.session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(this.session));
        else sessionStorage.removeItem(SESSION_KEY);
      } catch { /* ignore */ }
    }

    _reconnectNow() {
      if (!this.session) return;
      clearTimeout(this.reconnectTimer);
      this.reconnecting = true;
      this.pending = { type: 'resume', code: this.session.code, token: this.session.token, inRace: this.inRace };
      if (this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(this.pending)); this.pending = null; return; }
      this._connect();
    }

    _scheduleReconnect() {
      this.reconnectTries++;
      // Seats are kept for 3 minutes on the server; keep trying a bit less than that
      if (this.reconnectTries > 40) return this._giveUp('Connection to the room was lost. Create or join the room again.');
      const delay = Math.min(5000, 500 * this.reconnectTries);
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = setTimeout(() => this._reconnectNow(), delay);
    }

    _giveUp(text) {
      const silent = this.silentResume;
      this.reconnecting = false;
      this.silentResume = false;
      this.session = null;
      this.afterResume = null;
      this._saveSession();
      clearTimeout(this.reconnectTimer);
      if (!this.room) return;
      this._leftRoom();
      if (!silent) {
        this.open();
        this._error(text);
      }
    }

    _readName() {
      const name = String(this.dom.name.value || '').replace(/\s+/g, ' ').trim().slice(0, 14);
      if (!name) {
        this.dom.name.classList.add('invalid');
        this.dom.name.focus();
        this._error('Enter your name first.');
        return '';
      }
      if (name !== this.app.playerName) {
        this.app.playerName = name;
        try { localStorage.setItem(NAME_KEY, name); } catch { /* ignore */ }
        if (this.app._updateNameChip) this.app._updateNameChip();
      }
      return name;
    }

    _join() {
      const name = this._readName();
      if (!name) return;
      const code = this.dom.code.value.replace(/\D/g, '');
      if (code.length !== 6) {
        this.dom.code.classList.add('invalid');
        this.dom.code.focus();
        return this._error('The room code has 6 numbers.');
      }
      this._send({ type: 'join', code, name });
    }

    _copy(text, btn, done) {
      if (!text) return;
      const old = btn.dataset.label || btn.textContent;
      btn.dataset.label = old;
      const ok = () => { btn.textContent = done; setTimeout(() => { btn.textContent = old; }, 1400); };
      // Older phones and plain http pages have no clipboard API: copy through a hidden box
      const fallback = () => {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        let copied = false;
        try { copied = document.execCommand('copy'); } catch { copied = false; }
        ta.remove();
        if (copied) ok(); else window.prompt('Copy this code:', text);
      };
      if (navigator.clipboard && navigator.clipboard.writeText && global.isSecureContext) {
        navigator.clipboard.writeText(text).then(ok, fallback);
      } else {
        fallback();
      }
    }

    _error(text) {
      const el = this.room ? this.dom.lobbyError : this.dom.error;
      el.textContent = text || '';
      el.classList.toggle('hidden', !text);
    }

    isOpen() { return !this.dom.backdrop.classList.contains('hidden'); }

    open() {
      if (this.app.phase === 'racing' && this.app.roomRace) return;
      if (this.app.phase === 'racing') this.app.resetRace();
      this.dom.name.value = this.app.playerName || '';
      this._error('');
      this._render();
      this.dom.backdrop.classList.remove('hidden');
      setTimeout(() => {
        if (this.room) return;
        (this.dom.name.value ? (this.dom.code.value ? this.dom.btnJoin : this.dom.code) : this.dom.name).focus();
      }, 30);
    }

    close() {
      this.dom.backdrop.classList.add('hidden');
      this.app._focusInput();
    }

    leave() {
      this._send({ type: 'leave' });
      this.session = null;
      this.reconnecting = false;
      clearTimeout(this.reconnectTimer);
      this._saveSession();
      this._leftRoom();
    }

    /* ---------------- Connection ---------------- */
    _connect() {
      if (this.ws && (this.ws.readyState === 0 || this.ws.readyState === 1)) return;
      const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;
      ws.onopen = () => {
        this.reconnectTries = 0;
        if (this.pending) { ws.send(JSON.stringify(this.pending)); this.pending = null; }
      };
      ws.onmessage = (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return; }
        this._onMessage(msg);
      };
      ws.onclose = () => {
        if (this.ws !== ws) return;
        this.ws = null;
        if (this.session && (this.room || this.reconnecting)) {
          if (!this.reconnecting && !this.silentResume) this._toast('Connection lost. Reconnecting…');
          this.reconnecting = true;
          this._scheduleReconnect();
        } else if (this.pending) {
          this._error('Could not connect to the game server. Check your internet and try again.');
          this.pending = null;
        }
      };
    }

    _send(msg) {
      if (this.reconnecting && msg.type !== 'resume') {
        // Progress is resent anyway; keep only the finish message for later
        if (msg.type === 'finish') this.afterResume = msg;
        return;
      }
      if (this.ws && this.ws.readyState === 1) {
        this.ws.send(JSON.stringify(msg));
      } else {
        this.pending = msg;
        this._connect();
      }
    }

    /* ---------------- Server messages ---------------- */
    _onMessage(msg) {
      switch (msg.type) {
        case 'joined': {
          const resumed = !!msg.resumed;
          const wasReconnecting = this.reconnecting && !this.silentResume;
          this.youId = msg.you;
          this.room = msg.room;
          this.session = { code: msg.room.code, token: msg.token };
          this._saveSession();
          this.reconnecting = false;
          this.reconnectTries = 0;
          this.silentResume = false;
          this._error('');
          this._render();
          if (resumed && this.inRace) {
            if (this.afterResume) { this._send(this.afterResume); this.afterResume = null; }
            // Missed the start signal while away
            if (msg.room.status === 'racing' && this.app.phase === 'ready' && msg.room.raceNo === this.raceNo) this._go();
            this._applyRoomToRace();
          } else {
            this.dom.backdrop.classList.remove('hidden');
          }
          if (wasReconnecting) this._toast('Reconnected to the room');
          break;
        }
        case 'resume_failed':
          this._giveUp('The room was closed. Create a new room or join with a new code.');
          break;
        case 'state':
          this.room = msg.room;
          this._applyRoomToRace();
          this._render();
          break;
        case 'countdown':
          this.room = msg.room;
          this._startCountdown(msg);
          break;
        case 'go':
          if (msg.raceNo === this.raceNo && this.inRace) this._go();
          break;
        case 'error':
          this._error(msg.text);
          break;
        case 'info':
          this._toast(msg.text);
          break;
        case 'left':
          break;
      }
    }

    _leftRoom() {
      const wasRacing = !!this.app.roomRace;
      this.room = null;
      this.youId = null;
      this.inRace = false;
      this._stopSending();
      clearInterval(this.countdownTimer);
      this.app.roomRace = null;
      if (wasRacing) this.app.resetRace();
      this._setHint(null);
      this._render();
    }

    /* ---------------- Race flow ---------------- */
    _startCountdown(msg) {
      this.raceNo = msg.raceNo;
      this.inRace = true;
      this.dom.backdrop.classList.add('hidden');
      $('resultsBackdrop').classList.add('hidden');

      this.app.roomRace = { passage: msg.passage, players: msg.room.players.filter((p) => p.inRace), youId: this.youId };
      this.app.resetRace(true);

      const endAt = performance.now() + msg.ms;
      const tick = () => {
        const left = Math.ceil((endAt - performance.now()) / 1000);
        if (left > 0) this._setHint(`Race starts in ${left}…`);
      };
      tick();
      clearInterval(this.countdownTimer);
      this.countdownTimer = setInterval(tick, 200);
      this._render();
    }

    _go() {
      clearInterval(this.countdownTimer);
      this._setHint(null);
      if (!this.app.roomRace || this.app.phase !== 'ready') return;
      this.app._startRaceNow();
      this.app._focusInput();
      this._startSending();
    }

    _setHint(text) {
      const span = this.dom.hint.querySelector('span:last-child');
      if (!this._hintDefault) this._hintDefault = span.textContent;
      if (text) {
        span.textContent = text;
        this.dom.hint.classList.remove('hidden-hint');
        this.dom.hint.classList.add('room-countdown');
      } else {
        span.textContent = this._hintDefault;
        this.dom.hint.classList.remove('room-countdown');
      }
    }

    _startSending() {
      this._stopSending();
      this.sendTimer = setInterval(() => {
        const a = this.app;
        if (!a.roomRace || a.phase !== 'racing') return;
        const progress = Math.min(1, a._getCurrentCorrectChars() / a.totalExpectedChars);
        const acc = a.totalKeystrokes > 0 ? (a.correctKeystrokes / a.totalKeystrokes) * 100 : 100;
        this._send({ type: 'progress', progress, wpm: a.liveWpm, acc });
      }, 200);
    }

    _stopSending() {
      clearInterval(this.sendTimer);
      this.sendTimer = null;
    }

    _onLocalFinish(r) {
      this._stopSending();
      this._send({ type: 'finish', wpm: r.wpm, acc: r.acc, time: r.time });
      this.dom.raceAgain.textContent = 'BACK TO ROOM';
      this._renderStandings();
    }

    _backToLobby() {
      this._stopSending();
      clearInterval(this.countdownTimer);
      this._setHint(null);
      this.inRace = false;
      this.app.roomRace = null;
      this.dom.raceAgain.textContent = 'RACE AGAIN';
      $('resultsBackdrop').classList.add('hidden');
      this.app.resetRace();
      if (this.room) this.open();
    }

    // Copy the server's positions onto the other players' cars
    _applyRoomToRace() {
      const a = this.app;
      if (!a.roomRace || !this.room || this.room.raceNo !== this.raceNo) return;
      const byId = new Map(this.room.players.map((p) => [p.id, p]));
      for (const car of a.cars) {
        if (!car.isRemote) continue;
        const p = byId.get(car.remoteId);
        if (!p) {
          if (!car.left) { car.left = true; car.name = car.name + ' (left)'; }
          continue;
        }
        car.targetProgress = p.progress;
        car.finalWpm = p.wpm;
        if (p.finished && !car.finished) {
          car.finished = true;
          car.finishTime = p.finishTime;
        }
      }
      if (a.phase === 'finished') this._renderStandings();
    }

    // Results card: the real finishing order of everyone in the room
    _renderStandings() {
      if (!this.room || !this.app.roomRace) return;
      const racers = this.room.players.filter((p) => p.inRace);
      const done = racers.filter((p) => p.finished).sort((a, b) => a.finishTime - b.finishTime);
      const racing = racers.filter((p) => !p.finished).sort((a, b) => b.progress - a.progress);
      const ordered = done.concat(racing);
      const allDone = racing.length === 0;

      const myIdx = ordered.findIndex((p) => p.id === this.youId);
      if (myIdx >= 0 && this.dom.resPlaced) this.dom.resPlaced.textContent = `${myIdx + 1}/${ordered.length}`;

      const fastest = done.slice().sort((a, b) => b.wpm - a.wpm)[0];
      const fmt = (t) => {
        const m = Math.floor(t / 60);
        const s = (t % 60).toFixed(1).padStart(4, '0');
        return `${m}:${s}`;
      };
      const carSvg = (p) => {
        const car = this.app.cars.find((c) => (p.id === this.youId ? c.id === 'player' : c.remoteId === p.id));
        return car ? global.TCR.createMiniCarSvg(car) : '';
      };

      let html = ordered.map((p, i) => {
        const you = p.id === this.youId;
        const right = p.finished
          ? `<span class="st-wpm">${Math.round(p.wpm)} WPM</span><span class="st-time">${fmt(p.finishTime)}</span>`
          : `<span class="st-wpm">${Math.round(p.wpm)} WPM</span><span class="st-time st-racing">racing ${Math.round(p.progress * 100)}%</span>`;
        return `<div class="standing-row ${you ? 'is-you' : ''}">
            <span class="st-rank">#${i + 1}</span>
            <span class="st-car-swatch">${carSvg(p)}</span>
            <span class="st-name">${esc(p.name)}${you ? ' (you)' : ''}</span>
            ${right}
          </div>`;
      }).join('');

      if (fastest) {
        html += `<div class="room-fastest">${allDone ? '🏆 Fastest typist' : '⚡ Fastest so far'}: <b>${esc(fastest.name)}</b> · ${Math.round(fastest.wpm)} WPM</div>`;
      }
      if (!allDone) html += `<div class="room-waiting">Waiting for ${racing.length} more player${racing.length > 1 ? 's' : ''} to finish…</div>`;
      this.dom.standings.innerHTML = html;
    }

    /* ---------------- Lobby rendering ---------------- */
    _render() {
      const room = this.room;
      this.dom.menu.classList.toggle('hidden', !!room);
      this.dom.lobby.classList.toggle('hidden', !room);

      if (this.dom.badge) {
        this.dom.badge.classList.toggle('hidden', !room);
        if (room) this.dom.badgeCode.textContent = `room ${room.code} · ${room.players.length}/5`;
      }
      if (!room) return;

      this.dom.codeBig.textContent = room.code;
      const isHost = room.hostId === this.youId;
      const lanes = [0, 1, 2, 3, 4];
      const byLane = new Map(room.players.map((p) => [p.lane, p]));
      const colors = global.TCR.CAR_MODELS.map((c) => c.bodyTop);

      this.dom.playerList.innerHTML = lanes.map((lane) => {
        const p = byLane.get(lane);
        if (!p) return `<li class="room-slot empty"><span class="room-dot"></span><span>Empty seat</span></li>`;
        const tags = [];
        if (p.id === room.hostId) tags.push('<span class="room-tag host">host</span>');
        if (p.id === this.youId) tags.push('<span class="room-tag you">you</span>');
        let status = '';
        if (p.offline) status = 'reconnecting…';
        else if (room.status === 'racing' || room.status === 'countdown') {
          status = p.inRace ? (p.finished ? `${Math.round(p.wpm)} wpm` : 'racing…') : 'waiting';
        }
        return `<li class="room-slot${p.offline ? ' offline' : ''}"><span class="room-dot" style="background:${colors[lane]}"></span>
          <span class="room-pname">${esc(p.name)}</span>${tags.join('')}<span class="room-pstat">${status}</span></li>`;
      }).join('');

      const busy = room.status === 'racing' || room.status === 'countdown';
      const enough = room.players.length >= 2;
      this.dom.btnStart.classList.toggle('hidden', !isHost);
      this.dom.btnStart.disabled = !enough || busy;
      this.dom.btnStart.textContent = busy ? 'Race in progress…' : (room.raceNo > 0 ? 'Start next race' : 'Start race');

      let wait;
      if (busy) wait = 'A race is running. You can join the next one.';
      else if (!enough) wait = 'Share the code. The race can start when at least 2 players are in the room.';
      else if (isHost) wait = `${room.players.length} players ready. Text: ${this.app.prefs.topic} · ${this.app.prefs.level}.`;
      else wait = 'Waiting for the host to start the race…';
      this.dom.waitText.textContent = wait;

      // Last race summary in the lobby
      const last = room.players.filter((p) => p.finished).sort((a, b) => a.finishTime - b.finishTime);
      if (room.status === 'finished' && last.length) {
        this.dom.lastResults.classList.remove('hidden');
        this.dom.lastResults.innerHTML = '<div class="room-sub">Last race</div>' + last.map((p, i) =>
          `<div class="room-res"><span>#${i + 1} ${esc(p.name)}</span><span>${Math.round(p.wpm)} wpm · ${Math.round(p.acc)}%</span></div>`).join('');
      } else {
        this.dom.lastResults.classList.add('hidden');
      }
    }

    _toast(text) {
      let t = $('roomToast');
      if (!t) {
        t = document.createElement('div');
        t.id = 'roomToast';
        t.className = 'room-toast';
        document.body.appendChild(t);
      }
      t.textContent = text;
      t.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
    }
  }

  global.addEventListener('DOMContentLoaded', () => {
    // app.js creates window.tcrApp in its own DOMContentLoaded handler (loaded first)
    if (global.tcrApp) global.tcrRooms = new RoomClient(global.tcrApp);
  });
})(window);
