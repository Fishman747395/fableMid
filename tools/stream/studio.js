// The stream studio: run on the home PC beside Streamlabs, never deployed (`node tools/stream/studio.js`, or
// start-stream.bat). It reads the Twitch chat anonymously (read only: no bot account, no token, nothing secret), keeps
// the viewers' ideas and the owner's word on them in tools/stream/data/state.json, and serves two pages, to this
// computer only (STUDIO.host): /overlay for Streamlabs (a browser source, 1920×1080, see-through) and /studio for the
// owner (through the remote desktop). Its rules: studio-core.js. No dependency: Node 22 has its own WebSocket.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STUDIO } from './config.js';
import { emptyState, readState, chat, act, overlayOf, promptOf, parseIrc, cleanChannel, budgetOf, suspicious, dailyOf, topIdeas, dailyAt, clockOf } from './studio-core.js';

// (for the tests and pictures only: STUDIO_PORT another port, STUDIO_DATA another folder than the real state,
// STUDIO_CLOCK an ISO time the studio's clock starts from, to see the stream at 19:55 at any hour)
const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = process.env.STUDIO_DATA ? path.resolve(process.env.STUDIO_DATA) : path.join(HERE, 'data'), FILE = path.join(DATA, 'state.json');
const PORT = +process.env.STUDIO_PORT || STUDIO.port;
const SHIFT = process.env.STUDIO_CLOCK ? Date.parse(process.env.STUDIO_CLOCK) - Date.now() : 0;
const now = () => (Date.now() + (SHIFT || 0)) / 1000;
// every line also goes to data/studio.log, so that what went wrong can be read later (no secrets are ever logged here)
const log = (...a) => {
  const line = [new Date().toISOString().slice(0, 19), ...a].join(' ');
  console.log(line);
  try {
    fs.mkdirSync(DATA, { recursive: true });
    fs.appendFileSync(path.join(DATA, 'studio.log'), line + '\n');
  } catch {}
};
let problem = ''; // what keeps the chat from being read, for the studio's page
process.on('uncaughtException', e => (log('error:', e && e.stack ? e.stack : e), (problem = String((e && e.message) || e))));

// ---------- the state, kept ----------
let state = emptyState();
try {
  state = readState(JSON.parse(fs.readFileSync(FILE, 'utf8')));
} catch (e) {
  if (e.code !== 'ENOENT') {
    log('the kept state could not be read: put aside, the studio begins empty');
    try {
      fs.renameSync(FILE, FILE + '.bad-' + Date.now());
    } catch {}
  }
}
if (process.env.TWITCH_CHANNEL) state.channel = cleanChannel(process.env.TWITCH_CHANNEL);
let saving = null;
const flush = () => {
  clearTimeout(saving);
  saving = null;
  fs.mkdirSync(DATA, { recursive: true });
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 1)); // (a stop mid-write leaves the last good file)
  fs.renameSync(tmp, FILE);
};
const save = () => {
  clearTimeout(saving);
  saving = setTimeout(flush, STUDIO.save * 1000);
};
// (closed with Ctrl+C or its window: what waited to be written is written first)
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => (saving && flush(), process.exit(0)));

// ---------- the chat: Twitch's IRC over a WebSocket, as a guest ----------
let ws = null, joined = '', wait = 1;
function connect() {
  if (!state.channel) return void log('no channel yet: set it on the studio page');
  if (typeof WebSocket === 'undefined') {
    problem = `Node ${process.version} без WebSocket: нужен Node 22 или новее (nodejs.org)`;
    return void log(problem);
  }
  joined = state.channel;
  ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
  ws.onopen = () => {
    wait = 1;
    problem = '';
    // (a guest: «justinfan» and any number is Twitch's read-only login, no password)
    for (const l of ['CAP REQ :twitch.tv/tags', 'PASS SCHMOOPIIE', `NICK justinfan${10000 + Math.floor(Math.random() * 80000)}`, `JOIN #${joined}`]) ws.send(l);
    log('reading the chat of', joined);
  };
  ws.onmessage = e => {
    for (const line of String(e.data).split('\r\n')) {
      const m = line && parseIrc(line);
      if (!m) continue;
      if ('ping' in m) ws.send('PONG ' + m.ping);
      else {
        const r = chat(state, m.nick, m.text, now());
        if (r.say) log(m.nick, '→', r.say);
        if (r.ok) save();
      }
    }
  };
  ws.onclose = () => {
    if (joined !== state.channel) return; // (closed on purpose: another channel)
    log(`the chat's line is lost: again in ${wait} s`);
    problem = 'нет связи с чатом Twitch, пробую снова';
    setTimeout(connect, wait * 1000);
    wait = Math.min(wait * 2, 60);
  };
  ws.onerror = () => {}; // (onclose follows)
}
const rejoin = () => {
  if (ws) (joined = ''), ws.close();
  connect();
};

// ---------- the pages ----------
const page = name => fs.readFileSync(path.join(HERE, name));
const TYPES = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.js': 'text/javascript; charset=utf-8' };
const send = (res, code, body, type = 'application/json; charset=utf-8') => (res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }), res.end(body));

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'GET') {
    if (url.pathname === '/' || url.pathname === '/studio') return send(res, 200, page('studio.html'), TYPES['.html']);
    if (url.pathname === '/overlay') return send(res, 200, page('overlay.html'), TYPES['.html']);
    if (url.pathname === '/overlay-qr.png') return send(res, 200, page('overlay-qr.png'), TYPES['.png']);
    // (the game's page reads it too, for F6's clip: client/clip.js; a page of another address is let read it, nothing else)
    if (url.pathname === '/overlay.json') return res.setHeader('Access-Control-Allow-Origin', '*'), send(res, 200, JSON.stringify(overlayOf(state, now())));
    if (url.pathname === '/state.json') {
      const t = now(), day = dailyOf(state, t);
      return send(res, 200, JSON.stringify({
        ...state,
        prompts: Object.fromEntries(state.ideas.filter(i => i.status === 'approved').map(i => [i.n, promptOf(i)])),
        weights: STUDIO.weights, budgetNow: budgetOf(state, t), problem, node: process.version, line: ws && ws.readyState === 1 ? joined : '',
        why: Object.fromEntries(state.ideas.map(i => [i.n, suspicious(i.text)]).filter(w => w[1])), // (the ideas the overlay never shows)
        daily: { at: dailyAt(), on: day, top: day ? day.top.map(i => i.n) : topIdeas(state, t - STUDIO.daily.days * 86400).slice(0, STUDIO.daily.top).map(i => i.n), picked: state.ideas.find(i => i.day === clockOf(t).day)?.n ?? null },
      }));
    }
    return send(res, 404, '"no"');
  }
  // (a page of the public address asking this computer: Chrome asks first whether it may, Private Network Access)
  if (req.method === 'OPTIONS' && url.pathname === '/overlay.json') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Private-Network': 'true', 'Access-Control-Allow-Methods': 'GET' });
    return res.end();
  }
  if (req.method === 'POST' && url.pathname === '/act') {
    let body = '';
    req.on('data', c => (body += c).length > 10000 && req.destroy());
    req.on('end', () => {
      let a = null;
      try {
        a = JSON.parse(body);
      } catch {}
      if (!a || typeof a.act !== 'string') return send(res, 400, '"no"');
      a.t = now(); // (the time is the studio's, not the page's)
      const before = state.channel, r = act(state, a);
      if (r.ok) save();
      if (state.channel !== before) rejoin();
      log('owner:', a.act, a.n ?? '', '→', r.say);
      send(res, r.ok ? 200 : 409, JSON.stringify(r));
    });
    return;
  }
  send(res, 405, '"no"');
});
server.listen(PORT, STUDIO.host, () => {
  log(`the studio: http://${STUDIO.host}:${PORT}/studio  ·  Streamlabs: http://${STUDIO.host}:${PORT}/overlay`);
  connect();
});
