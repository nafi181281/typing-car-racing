# Typing Car Racing

A responsive browser-based typing racing game combining a **Nitro Type night-rain 2.5D highway race track** with **Monkeytype's Serika typing experience**.

## Features

- **Start on First Keystroke**: All 5 supercars idle on the starting grid with pulsing signal lights until you type the first character — then the lights flash green (`GO!`) and the race launches immediately.
- **Realistic Night-Rain Race Track**: High-DPI HTML5 Canvas featuring dusk-brown sky, slanted rain streaks, parallax hills and forest trees, glowing streetlamps, white guardrails, beveled red/white curbs, wet asphalt reflections, 5 aerodynamic GT supercars with spinning 5-spoke alloys, and an embedded automotive analog speedometer.
- **Monkeytype Serika Typing Engine**: Borderless 3-line `Roboto Mono` typing area, smooth gliding caret, automatic smooth line scrolling, Dark & Light theme toggle, and full mobile virtual keyboard support via an invisible input layer.
- **Automatic Nitro Boost**: Type **12 words in a row without mistakes** to automatically ignite Nitro flames and surge forward. Any mistake resets the streak.
- **4 Game Modes**:
  - **Bots** — Race against 4 AI cars (Easy 30 WPM, Medium 50 WPM, Hard 80 WPM).
  - **Ghost** — Records your exact timestamped progress curve and replays your personal best shadow car.
  - **Time** — 30s or 60s endless sprint.
  - **Practice** — No timer or opponents, pure relaxed typing.
- **Curated Multi-Topic Library**: Stories, Famous Quotes, Movie Dialogues, and Coding across Words, Sentences, Stories, and Symbols (`!@#`), with anti-repeat selection.
- **Nitro Type Style Race Results**: Shows finishing placement, time, WPM, accuracy, 5-car standings, WPM-over-time sparkline graph, and `localStorage` Personal Best & Ghost persistence.

## Project Structure

```text
typing-car-racing/
├── package.json      # Node.js config & scripts
├── server.js         # Express server, visit stats
├── rooms.js          # Multiplayer rooms (WebSocket at /ws)
├── public/
│   ├── index.html    # Entry point
│   ├── css/
│   │   └── styles.css
│   └── js/
│       ├── texts.js
│       ├── renderer.js
│       ├── app.js
│       └── multiplayer.js
└── README.md
```

## How to Run (Node.js)

```bash
npm install
npm start
```

Then open http://localhost:3000 (change port: `PORT=4000 npm start`).

Press `Tab` then `Enter` to restart (like Monkeytype).

## Multiplayer Rooms

Race your friends live, up to 5 players in one room.

1. Click **play with friends** (or the people icon at the top).
2. Enter your name and click **Create room**. You get a 6-digit room code.
3. Click **Copy code** (or the code itself) and send it to your friends. They click **play with friends**, enter their own name and the code, then **Join**.
4. The room creator (host) clicks **Start race** when at least 2 players are in. Everyone gets the same text and a 3-second countdown.
5. Every car moves live. The results show the finishing order, each player's WPM and the fastest typist. **Back to room** returns to the lobby for the next race.

Notes:
- Rooms live in the server's memory. They disappear when the server restarts or when everyone leaves.
- If the host leaves, the next player becomes host.
- If someone's connection drops (for example, they switch to another app to send the code), their seat is kept for 3 minutes and the game reconnects on its own. Reloading the page also brings them back to the same seat.
- Your hosting must support WebSockets (Render, Railway, Fly.io and a normal VPS do; static-only hosts do not).

## Visit Stats

The server counts every time someone opens the game, per day and per year (time zone `Asia/Dhaka`).

- Open http://localhost:3000/stats to see today, yesterday, this month, this year, all-time totals, a 30-day chart and per-year table.
- JSON version: `/api/stats`
- Lock the page with a key: `STATS_KEY=yourkey npm start`, then open `/stats?key=yourkey`
- Change time zone: `STATS_TZ=Europe/London npm start`
- Data is saved in `data/visits.json`. On hosts that wipe files on restart, point `STATS_DIR` to a persistent disk.
