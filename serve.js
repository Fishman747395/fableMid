// The game's own tiny static server:  node serve.js  →  http://localhost:8092
// (a page of ES modules cannot be opened as a file: the browser refuses to import modules from file://).
// It answers only this computer and hands out only what the page needs: an address is answered only if it is listed in
// PUBLIC and is a file of a known kind. Nothing else of the folder (tools\, backups\, an env file) is ever served.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DevGate } from './dev-gate.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8092;
const INDEX = path.join(ROOT, 'index.html');
// The page names all its code under /v/<name>/...: the name is the code's own (buildOf: every file the page may fetch
// under it, its size and the time it was written). The same code, the same name: a browser keeps it all from one visit
// to the next, across the server's restarts, and asks for none of it (immutable, answer). A file changed, added or
// removed: another name, addresses nobody has seen, and nothing kept from before (a browser's cache, a proxy's: the
// public server's Cloudflare) can be served in its place.
const CODE = ['client', 'shared', 'vendor'];
/** The name of the code as it is now (a word of 12 letters). @param root  the game's folder (a test gives another) */
export function buildOf(root = ROOT) {
  const hash = crypto.createHash('sha1');
  const walk = dir => {
    if (!fs.existsSync(dir)) return;
    for (const f of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const file = path.join(dir, f.name);
      if (f.isDirectory()) walk(file);
      else if (TYPES[path.extname(f.name)]) {
        const st = fs.statSync(file);
        hash.update(`${path.relative(root, file)}\0${st.size}\0${st.mtimeMs}\n`);
      }
    }
  };
  for (const dir of CODE) walk(path.join(root, dir));
  return BigInt('0x' + hash.digest('hex').slice(0, 15)).toString(36);
}
let named = ''; // the name the last page was given: the code under it is kept by the browser (answer)

/** The page, with its code named by the build, and told whether the game is online only here (onlineOnly). */
export const page = (build = buildOf(), env = process.env) => fs.readFileSync(INDEX, 'utf8').replaceAll('__BUILD__', build).replaceAll('__ONLINE__', onlineOnly(env) ? '1' : '').replaceAll('__MAP__', mapName(env));
/**
 * The map the game is played on here: the island, or the old world where the server is started with MAP=world
 * (start-world.bat). One word for the page and for the room: both build the map of this name (shared/island.js loadMap).
 */
export const mapName = (env = process.env) => (env.MAP === 'world' ? 'world' : 'island');
const PUBLIC = ['/client/', '/shared/', '/vendor/', '/assets/']; // the game's code, three.js, the models and pictures
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.glb': 'model/gltf-binary',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg',
};

/** The file an address stands for, or null: not ours to give. */
export function fileFor(url) {
  let p;
  try {
    p = decodeURIComponent(new URL(url, 'http://localhost').pathname);
  } catch {
    return null;
  }
  if (p === '/' || p === '/index.html') return INDEX;
  if (p.includes('\0')) return null;
  p = p.replace(/^\/v\/[\w-]+\//, '/'); // (a build's name before the path: the same file under any name)
  const file = path.resolve(ROOT, '.' + p);
  // (`..` in the address resolves to a path outside the listed folder: refused here)
  const listed = PUBLIC.some(pub => file.startsWith(path.join(ROOT, pub)));
  return listed && TYPES[path.extname(file)] ? file : null;
}

/**
 * Is whoever asks the developer? On the developer's own computer: yes. On the public server (PUBLIC=1 in its
 * service: deploy/setup.sh) nobody is: every visitor comes through the tunnel as «this computer», and the F8 replay
 * is not for strangers.
 */
export const isDeveloper = (env = process.env) => !isPublic(env);
/**
 * Is this the public server? Its service says PUBLIC=1 (deploy/setup.sh). Windows gives every program a variable of
 * that very name, the path of a folder (C:\Users\Public): with it the developer's own computer took itself for the
 * public server (nobody the developer, F8 dead, the game online off). A path is not the service's word; any other
 * word is taken for it (the safe side: on a server that says anything, strangers are never developers).
 */
export function isPublic(env = process.env) {
  return !!env.PUBLIC && !/[\\/:]/.test(env.PUBLIC);
}

// The developer's door (dev-gate.js), as in GTA MID: her wallet signs a text, and a session whose wallet is the service's
// ADMIN_WALLET is the developer's. body: bytes of a request at most; perMin: requests a minute from one visitor at most.
export const gate = new DevGate({ admin: process.env.ADMIN_WALLET, site: process.env.SITE });
const AUTH = { body: 2048, perMin: 30 };
const asked = new Map(); // a visitor -> the times of its requests in the last minute
// who asks: behind the Cloudflare tunnel every request comes from this computer, and then (only then) its header names the visitor
const visitor = req => {
  const a = (req.socket.remoteAddress || '').replace(/^::ffff:/, ''), cf = req.headers['cf-connecting-ip'];
  return (a === '127.0.0.1' || a === '::1') && typeof cf === 'string' && cf.length < 64 ? cf : a;
};
/** POST /auth/...: the developer's door. Answers JSON; the developer's wallet never leaves the server. */
export function door(req, res) {
  const json = (code, o) => res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }).end(JSON.stringify(o));
  const p = req.url;
  if (!['/auth/nonce', '/auth/verify', '/auth/adm', '/auth/out'].includes(p)) return json(404, { err: 'no' });
  const who = visitor(req), now = Date.now(), times = (asked.get(who) || []).filter(t => now - t < 60e3);
  if (times.length >= AUTH.perMin) return json(429, { err: 'slow' });
  times.push(now);
  asked.set(who, times);
  if (asked.size > 10000) asked.clear();
  let body = '', big = false;
  req.setEncoding('utf8');
  req.on('data', d => {
    if (big || (body += d).length <= AUTH.body) return;
    big = true;
    json(413, { err: 'big' });
  });
  req.on('end', () => {
    if (big) return;
    let m = null;
    try {
      m = JSON.parse(body);
    } catch {}
    if (!m || typeof m !== 'object') return json(400, { err: 'json' });
    if (p === '/auth/nonce') {
      const r = gate.nonce(String(m.addr || ''));
      return json(r.err ? 400 : 200, r);
    }
    if (p === '/auth/verify') {
      const r = gate.verify(String(m.addr || ''), String(m.nonce || ''), String(m.sig || ''));
      return json(r.err === 'sig' ? 401 : r.err ? 400 : 200, r);
    }
    // (on the developer's own computer whoever plays is the developer, with no wallet: isDeveloper)
    // (rec: this server writes her F8 replay itself: keepRec, on her own computer only)
    if (p === '/auth/adm') return json(200, { adm: isDeveloper() || gate.adm(m.sid), rec: isDeveloper() });
    gate.out(m.sid);
    return json(200, { ok: 1 });
  });
}

// The developer's F8 replay (client/rec.js), written by this server on the developer's own computer:
// POST /rec/<name>/<file> puts the file into videos10secforcloud\<name>\ of this folder (git never takes it). A page
// cannot choose a folder of the disk, and the browser's own way needs a folder picked once in every browser and a
// permission that is asked for again and again. Never on the public server. Only for a page of this very server: a
// page of another site open in the same browser must not write files here (its request carries its own Origin, or a
// Host that is not this computer's). Only names of the replay's own form, a video or a log, of REC.most bytes at most.
const REC = { dir: 'videos10secforcloud', name: /^[a-z]+-rec-\d{8}-\d{6}$/, kinds: ['.webm', '.txt'], most: 120e6 };
export function keepRec(req, res, env = process.env, root = ROOT) {
  const say = (code, o) => res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }).end(JSON.stringify(o));
  const host = String(req.headers.host || ''), own = /^(localhost|127\.0\.0\.1):\d+$/.test(host) && req.headers.origin === 'http://' + host;
  if (!isDeveloper(env) || !own) return say(403, { err: 'no' });
  const m = /^\/rec\/([^/]+)\/([^/]+)$/.exec(String(req.url).split('?')[0]), name = m ? m[1] : '', file = m ? m[2] : '';
  if (!REC.name.test(name) || !REC.kinds.some(kind => file === name + kind)) return say(400, { err: 'name' });
  const parts = [];
  let size = 0, big = false;
  req.on('data', d => {
    if (big || (size += d.length) <= REC.most) return void (big || parts.push(d));
    big = true;
    say(413, { err: 'big' });
  });
  req.on('end', () => {
    if (big) return;
    try {
      const dir = path.join(root, REC.dir, name);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, file), Buffer.concat(parts));
      say(200, { ok: 1, at: REC.dir + '\\' + name });
    } catch {
      say(500, { err: 'write' });
    }
  });
}

/** A file's mark: another when the file is another (its size, the time it was written). */
export const markOf = stat => `"${stat.size.toString(36)}-${Math.round(stat.mtimeMs).toString(36)}"`;
/** Has the browser this very file already? Its If-None-Match header carries the marks of what it keeps. */
export const hasAlready = (header, mark) => typeof header === 'string' && header.split(',').some(m => m.trim().replace(/^W\//, '') === mark);

export function answer(req, res) {
  // The F8 replay (client/rec.js) and the page (client/dev.js) ask «is this the developer?» (door, above). This server answers this computer only (127.0.0.1
  // below), and whoever plays on this computer is the developer; not so on the public server (isDeveloper). The
  // public server answers by the wallet.
  if (req.method === 'POST' && req.url.startsWith('/auth/')) return door(req, res);
  if (req.method === 'POST' && req.url.startsWith('/rec/')) return keepRec(req, res); // (her F8 replay, on her own computer)
  const file = req.method === 'GET' ? fileFor(req.url) : null;
  if (!file) return res.writeHead(404).end('not found');
  // (no-cache: the browser may keep a file but asks before every use of it; nosniff: it must take a file for what we
  // say it is, never guess)
  const head = { 'Content-Type': TYPES[path.extname(file)], 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' };
  if (file === INDEX) return res.writeHead(200, head).end(page((named = buildOf()))); // (the page is small and names the build: always sent)
  // The code under the name the last page was given is that code for good: the browser keeps it and never asks again
  // (a year; immutable: not even when the page is reloaded). Under another name (an old page's, opened before the code
  // changed) or none, and whatever is not of the code (a model, a picture: the name does not change with them), as
  // before: asked for again at every use.
  if (named && CODE.some(dir => req.url.startsWith(`/v/${named}/${dir}/`))) head['Cache-Control'] = 'public, max-age=31536000, immutable';
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) return res.writeHead(404).end('not found');
    // The browser keeps each file with the mark we give it and asks «still this one?». If it is: 304 and not a byte
    // of the file. The models and pictures (34 MB) are sent once, not at every visit; a file that was changed has
    // another mark and is sent anew.
    head.ETag = markOf(stat);
    if (hasAlready(req.headers['if-none-match'], head.ETag)) return res.writeHead(304, head).end();
    fs.readFile(file, (err2, data) => (err2 ? res.writeHead(404).end('not found') : res.writeHead(200, head).end(data)));
  });
}

/**
 * Is the game online here (server/net.js: WebSockets at /ws, the room of the players)? On the developer's own
 * computer: yes. On the public server only when its service says so (ONLINE=1): that is the owner's word, not a
 * deploy's (and ws must be installed there).
 */
export const isOnline = (env = process.env) => !isPublic(env) || env.ONLINE === '1';
/**
 * Is the game here online only (no game alone)? On the public server with the game online: yes (the owner's word:
 * whoever comes plays with the others). On the developer's computer the game alone stays (its creatures, its cars).
 */
export const onlineOnly = (env = process.env) => isPublic(env) && env.ONLINE === '1';

/**
 * Where the players' progress online is kept (server/players.js): DATA of the service's environment (the public
 * server's: deploy/setup.sh, a folder no deploy writes or removes), or `data/` of this folder (git never takes it).
 */
export const dataDir = (env = process.env) => env.DATA || path.join(ROOT, 'data');

// (started as a program, not imported by a test)
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = http.createServer(answer).listen(PORT, '127.0.0.1', () => console.log(`GtaMidFable: http://localhost:${PORT}  (Ctrl+C stops it)${mapName() === 'world' ? '  [the old world: MAP=world]' : ''}`));
  // (the map is built for the room once, in a few seconds; the pages are served meanwhile)
  // (a player who signed in with her wallet is kept by it; the developer may set her level: on her own computer,
  // whoever plays, on the public server only her wallet's session)
  if (isOnline())
    Promise.all([import('./server/net.js'), import('./shared/island.js')])
      .then(async ([{ goOnline }, { loadMap }]) => {
        const on = goOnline(server, await loadMap(mapName()), { gate, dev: sid => isDeveloper() || gate.adm(sid), data: dataDir() });
        // (stopped, by Ctrl+C or by its service at a deploy: every player's progress is written first)
        const bye = () => (on.save(), process.exit(0));
        process.once('SIGINT', bye);
        process.once('SIGTERM', bye);
        console.log(`Online: http://localhost:${PORT}/?online  (two windows: two players)`);
      })
      .catch(e => console.log('The game online is off:', e.message));
}
