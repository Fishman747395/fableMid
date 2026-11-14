// The game's own tiny static server:  node serve.js  →  http://localhost:8092
// (a page of ES modules cannot be opened as a file: the browser refuses to import modules from file://).
// It answers only this computer and hands out only what the page needs: an address is answered only if it is listed in
// PUBLIC and is a file of a known kind. Nothing else of the folder (tools\, backups\, an env file) is ever served.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DevGate } from './dev-gate.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8092;
const INDEX = path.join(ROOT, 'index.html');
// A name for this start of the server. The page names all its code under /v/<name>/..., so after every restart the code
// has addresses nobody has seen, and nothing kept from before (a browser's cache, a proxy's) can be served in its place.
const BUILD = Date.now().toString(36);

/** The page, with its code named by this build. */
export const page = (build = BUILD) => fs.readFileSync(INDEX, 'utf8').replaceAll('__BUILD__', build);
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
export const isDeveloper = (env = process.env) => !env.PUBLIC;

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
    if (p === '/auth/adm') return json(200, { adm: isDeveloper() || gate.adm(m.sid) });
    gate.out(m.sid);
    return json(200, { ok: 1 });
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
  const file = req.method === 'GET' ? fileFor(req.url) : null;
  if (!file) return res.writeHead(404).end('not found');
  // (no-cache: the browser may keep a file but asks before every use of it; nosniff: it must take a file for what we
  // say it is, never guess)
  const head = { 'Content-Type': TYPES[path.extname(file)], 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' };
  if (file === INDEX) return res.writeHead(200, head).end(page()); // (the page is small and names the build: always sent)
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

// (started as a program, not imported by a test)
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  http.createServer(answer).listen(PORT, '127.0.0.1', () => console.log(`GtaMidFable: http://localhost:${PORT}  (Ctrl+C stops it)`));
