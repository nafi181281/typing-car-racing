const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { attachRooms } = require('./rooms');

const app = express();
const PORT = process.env.PORT || 3000;

/* --------------------------------------------------------------------------
   Visit counter: daily + yearly visits and unique visitors
   - Saved in data/visits.json (created automatically)
   - Dates use STATS_TZ (default Asia/Dhaka)
   - Open /stats to see the numbers. Set STATS_KEY to lock it: /stats?key=YOUR_KEY
   -------------------------------------------------------------------------- */
const DATA_DIR = process.env.STATS_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'visits.json');
const TZ = process.env.STATS_TZ || 'Asia/Dhaka';
const STATS_KEY = process.env.STATS_KEY || '';
const BOT_RE = /bot|crawl|spider|slurp|preview|facebookexternalhit|curl|wget|python-requests|headless/i;

let stats = { total: 0, days: {}, years: {} };
try {
  if (fs.existsSync(DATA_FILE)) stats = Object.assign(stats, JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')));
} catch (e) {
  console.error('Could not read visit stats, starting fresh:', e.message);
}

let saveTimer = null;
function saveSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = DATA_FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(stats));
      fs.renameSync(tmp, DATA_FILE);
    } catch (e) {
      console.error('Could not save visit stats:', e.message);
    }
  }, 1500);
}

const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
function todayKey(d = new Date()) { return dayFmt.format(d); } // YYYY-MM-DD

function getCookie(req, name) {
  const raw = req.headers.cookie || '';
  const m = raw.split(';').map(s => s.trim()).find(s => s.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : null;
}

function recordVisit(req, res) {
  const ua = req.headers['user-agent'] || '';
  if (BOT_RE.test(ua)) return;
  if ((req.headers['purpose'] || req.headers['sec-purpose'] || '').includes('prefetch')) return;

  let vid = getCookie(req, 'tcr_vid');
  if (!vid || !/^[a-f0-9]{16,64}$/.test(vid)) {
    vid = crypto.randomBytes(12).toString('hex');
    res.setHeader('Set-Cookie', `tcr_vid=${vid}; Path=/; Max-Age=${60 * 60 * 24 * 400}; SameSite=Lax`);
  }
  const short = crypto.createHash('sha256').update(vid).digest('hex').slice(0, 12);

  const day = todayKey();
  const year = day.slice(0, 4);
  const d = (stats.days[day] = stats.days[day] || { visits: 0, visitors: [] });
  const y = (stats.years[year] = stats.years[year] || { visits: 0, visitors: [] });

  d.visits++;
  y.visits++;
  stats.total++;
  if (!d.visitors.includes(short)) d.visitors.push(short);
  if (!y.visitors.includes(short)) y.visitors.push(short);
  saveSoon();
}

// Count only real page views of the game (not CSS/JS/images)
app.use((req, res, next) => {
  if (req.method === 'GET' && (req.path === '/' || req.path === '/index.html')) recordVisit(req, res);
  next();
});

function checkKey(req, res) {
  if (!STATS_KEY) return true;
  if (req.query.key === STATS_KEY) return true;
  res.status(401).send('Stats are locked. Open /stats?key=YOUR_KEY');
  return false;
}

function summary() {
  const now = new Date();
  const today = todayKey(now);
  const yesterday = todayKey(new Date(now.getTime() - 864e5));
  const year = today.slice(0, 4);
  const month = today.slice(0, 7);
  const dv = k => (stats.days[k] ? stats.days[k].visits : 0);
  const du = k => (stats.days[k] ? stats.days[k].visitors.length : 0);

  let monthVisits = 0;
  for (const [k, v] of Object.entries(stats.days)) if (k.startsWith(month)) monthVisits += v.visits;

  const last30 = [];
  for (let i = 29; i >= 0; i--) {
    const k = todayKey(new Date(now.getTime() - i * 864e5));
    last30.push({ date: k, visits: dv(k), visitors: du(k) });
  }
  const years = Object.keys(stats.years).sort().reverse().map(k => ({
    year: k, visits: stats.years[k].visits, visitors: stats.years[k].visitors.length
  }));
  return {
    timezone: TZ,
    today: { date: today, visits: dv(today), visitors: du(today) },
    yesterday: { date: yesterday, visits: dv(yesterday), visitors: du(yesterday) },
    thisMonth: { month, visits: monthVisits },
    thisYear: { year, visits: stats.years[year] ? stats.years[year].visits : 0, visitors: stats.years[year] ? stats.years[year].visitors.length : 0 },
    total: stats.total,
    last30,
    years
  };
}

// Small public counter for the game page (only totals, no visitor details)
app.get('/api/visits', (req, res) => {
  const today = todayKey();
  res.set('Cache-Control', 'no-store');
  res.json({ total: stats.total, today: stats.days[today] ? stats.days[today].visits : 0 });
});

app.get('/api/stats', (req, res) => {
  if (!checkKey(req, res)) return;
  res.json(summary());
});

app.get('/stats', (req, res) => {
  if (!checkKey(req, res)) return;
  const s = summary();
  const max = Math.max(1, ...s.last30.map(d => d.visits));
  const bars = s.last30.map(d => `
      <div class="bar" title="${d.date}: ${d.visits} visits, ${d.visitors} visitors">
        <div class="fill" style="height:${Math.round((d.visits / max) * 100)}%"></div>
        <span>${d.date.slice(8)}</span>
      </div>`).join('');
  const yearRows = s.years.length
    ? s.years.map(y => `<tr><td>${y.year}</td><td>${y.visits}</td><td>${y.visitors}</td></tr>`).join('')
    : '<tr><td colspan="3">No visits yet</td></tr>';
  const dayRows = s.last30.slice().reverse().map(d => `<tr><td>${d.date}</td><td>${d.visits}</td><td>${d.visitors}</td></tr>`).join('');
  const warn = STATS_KEY ? '' : '<p class="warn">Anyone with this link can see this page. Set the STATS_KEY environment variable to lock it.</p>';

  res.send(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Visit Stats · Typing Car Racing</title>
<link href="https://fonts.googleapis.com/css2?family=Lexend+Deca:wght@400;600;700&family=Roboto+Mono:wght@500&display=swap" rel="stylesheet">
<style>
  body{margin:0;background:#323437;color:#d1d0c5;font-family:'Lexend Deca',system-ui,sans-serif;padding:28px 18px}
  .wrap{max-width:960px;margin:0 auto}
  h1{font-size:1.4rem;margin:0 0 4px}h1 b{color:#e2b714}
  .sub{color:#7e8186;font-size:.85rem;margin-bottom:22px}
  .warn{background:#3a2f12;color:#e2b714;padding:8px 12px;border-radius:8px;font-size:.82rem}
  .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:26px}
  .card{background:#2c2e31;border-radius:10px;padding:14px 16px}
  .card .l{color:#7e8186;font-size:.78rem}.card .v{font-family:'Roboto Mono',monospace;color:#e2b714;font-size:1.9rem;margin-top:4px}
  .card .u{color:#9a9a92;font-size:.75rem;margin-top:2px}
  h2{font-size:1rem;margin:22px 0 10px;color:#d1d0c5}
  .chart{display:flex;align-items:flex-end;gap:4px;height:160px;background:#2c2e31;border-radius:10px;padding:14px 12px 24px}
  .bar{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;position:relative}
  .bar .fill{width:100%;background:#e2b714;border-radius:3px 3px 0 0;min-height:2px}
  .bar span{position:absolute;bottom:-18px;font-size:.6rem;color:#646669}
  table{width:100%;border-collapse:collapse;background:#2c2e31;border-radius:10px;overflow:hidden;font-size:.86rem}
  th,td{text-align:left;padding:8px 14px;border-bottom:1px solid #3a3c40}th{color:#7e8186;font-weight:600}
  td:not(:first-child),th:not(:first-child){text-align:right;font-family:'Roboto Mono',monospace}
  .grid2{display:grid;grid-template-columns:1fr 2fr;gap:16px}@media(max-width:700px){.grid2{grid-template-columns:1fr}}
  a{color:#e2b714}
</style></head><body><div class="wrap">
  <h1>typing<b>car</b>racing · visit stats</h1>
  <div class="sub">Time zone: ${s.timezone} · a "visit" is one page open, a "visitor" is one browser · <a href="/">back to game</a></div>
  ${warn}
  <div class="cards">
    <div class="card"><div class="l">Today (${s.today.date})</div><div class="v">${s.today.visits}</div><div class="u">${s.today.visitors} visitors</div></div>
    <div class="card"><div class="l">Yesterday</div><div class="v">${s.yesterday.visits}</div><div class="u">${s.yesterday.visitors} visitors</div></div>
    <div class="card"><div class="l">This month</div><div class="v">${s.thisMonth.visits}</div><div class="u">visits</div></div>
    <div class="card"><div class="l">This year (${s.thisYear.year})</div><div class="v">${s.thisYear.visits}</div><div class="u">${s.thisYear.visitors} visitors</div></div>
    <div class="card"><div class="l">All time</div><div class="v">${s.total}</div><div class="u">visits</div></div>
  </div>
  <h2>Last 30 days</h2>
  <div class="chart">${bars}</div>
  <div class="grid2">
    <div><h2>Per year</h2><table><tr><th>Year</th><th>Visits</th><th>Visitors</th></tr>${yearRows}</table></div>
    <div><h2>Per day</h2><table><tr><th>Date</th><th>Visits</th><th>Visitors</th></tr>${dayRows}</table></div>
  </div>
</div></body></html>`);
});

// index.html, css/ ar js/ sob public folder theke serve hobe
app.use(express.static(path.join(__dirname, 'public')));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const server = app.listen(PORT, () => {
  console.log(`Typing Car Racing running at http://localhost:${PORT}`);
  console.log(`Visit stats at http://localhost:${PORT}/stats${STATS_KEY ? '?key=YOUR_KEY' : ''}`);
});

// Multiplayer rooms run on the same server at /ws
attachRooms(server);
