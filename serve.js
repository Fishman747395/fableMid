// The game's own tiny static server:  node serve.js  →  http://localhost:8092
// (a page of ES modules cannot be opened as a file: the browser refuses to import modules from file://).
// It answers only this computer and hands out only what the page needs: an address is answered only if it is listed in
// PUBLIC and is a file of a known kind. Nothing else of the folder (tools\, backups\, an env file) is ever served.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { DevGate } from './dev-gate.js';
import { report } from './server/stats.js';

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

/**
 * The page, with its code named by the build, told whether the game is online only here (onlineOnly), and given the
 * list of the models, pictures and sounds as they are now (assetsOf).
 */
export const page = (build = buildOf(), env = process.env, root = ROOT) =>
  fs.readFileSync(INDEX, 'utf8').replaceAll('__BUILD__', build).replaceAll('__ONLINE__', onlineOnly(env) ? '1' : '').replaceAll('__MAP__', mapName(env)).replaceAll('__ASSETS__', JSON.stringify(assetsOf(root)));
/**
 * The map the game is played on here: the island, or the old world where the server is started with MAP=world
 * (start-world.bat). One word for the page and for the room: both build the map of this name (shared/island.js loadMap).
 */
export const mapName = (env = process.env) => (env.MAP === 'world' ? 'world' : 'island');
const PUBLIC = ['/client/', '/shared/', '/vendor/', '/assets/']; // the game's code, three.js, the models and pictures
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.glb': 'model/gltf-binary',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2', // (the menu's title, index.html @font-face: assets/font, with its licence)
};

/**
 * The models, pictures and sounds as they are now: each file's address from the page → its bytes and its mark
 * (markOf, without the quotes). The page asks for a file as `<address>?v=<mark>` (client/stream-loader.js): that
 * address is that very file for good, so the browser keeps it without asking again (answer), and a file that was
 * changed has another address. The bytes are the page's count of how much of the details has come.
 * @param root  the game's folder (a test gives another) @returns {Record<string, [number, string]>}
 */
export function assetsOf(root = ROOT) {
  const out = {};
  const walk = (dir, at) => {
    if (!fs.existsSync(dir)) return;
    for (const f of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (f.isDirectory()) walk(path.join(dir, f.name), `${at}/${f.name}`);
      else if (TYPES[path.extname(f.name)]) {
        const st = fs.statSync(path.join(dir, f.name));
        out[`${at}/${f.name}`] = [st.size, markOf(st).slice(1, -1)];
      }
    }
  };
  walk(path.join(root, 'assets'), 'assets');
  return out;
}

// What is sent smaller than it lies on the disk: text (the code is 4.4 MB as it is, about 1 MB packed) and the
// models (a .glb is numbers: a hero's 1.1 MB goes as 0.6, the zone's kit of 6 MB as 2). Pictures and sounds are packed
// already. A file is packed once, the first time a browser asks for it, and kept in memory by its mark: brotli where
// the browser takes it (every browser of today over https, and on this computer), gzip otherwise.
// least: bytes, a smaller file goes as it is; keep: bytes of packed files kept at most (the oldest are forgotten)
const PACK = { kinds: ['.html', '.js', '.json', '.glb'], least: 1024, keep: 160e6, brotli: 5, gzip: 6 };
const packs = new Map(); // `<file> <how>` → {mark, data: a promise of the packed bytes, size}
let packsSize = 0;
/** How an answer is packed for this browser: 'br', 'gzip', or '' (as it is). @param accepts  its Accept-Encoding header */
export const packFor = (file, size, accepts) => {
  if (!PACK.kinds.includes(path.extname(file)) || size < PACK.least || typeof accepts !== 'string') return '';
  const takes = accepts.split(',').map(a => a.split(';')[0].trim());
  return takes.includes('br') ? 'br' : takes.includes('gzip') ? 'gzip' : '';
};
const pack = (data, how) =>
  new Promise((done, fail) => {
    const then = (err, out) => (err ? fail(err) : done(out));
    if (how === 'br') zlib.brotliCompress(data, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: PACK.brotli, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: data.length } }, then);
    else zlib.gzip(data, { level: PACK.gzip }, then);
  });
/** A file's bytes, packed (kept from the last time while the file is the same one). @returns {Promise<Buffer>} */
export function packed(file, mark, how) {
  const key = `${file}\0${how}`, had = packs.get(key);
  if (had && had.mark === mark) return had.data;
  if (had) (packs.delete(key), (packsSize -= had.size));
  const kept = { mark, size: 0, data: fs.promises.readFile(file).then(data => pack(data, how)) };
  packs.set(key, kept);
  kept.data.then(
    out => {
      if (packs.get(key) !== kept) return;
      packsSize += kept.size = out.length;
      for (const [k, old] of packs) {
        if (packsSize <= PACK.keep || old === kept) break;
        packs.delete(k);
        packsSize -= old.size;
      }
    },
    () => packs.get(key) === kept && packs.delete(key),
  );
  return kept.data;
}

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
  if (!['/auth/nonce', '/auth/verify', '/auth/adm', '/auth/out', '/auth/stats'].includes(p)) return json(404, { err: 'no' });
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
    // (the game's numbers, server/stats.js: the developer's alone, as the F8 replay is; sums of counts and seconds)
    if (p === '/auth/stats') {
      if (!isDeveloper() && !gate.adm(m.sid)) return json(403, { err: 'no' });
      const got = statsNow();
      return got ? json(200, got) : json(500, { err: 'stats' });
    }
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

// The developer's page of the game's numbers (server/stats.html: GET /stats). The page itself holds no number: it asks
// for them with her session (POST /auth/stats, above), and only the developer is answered.
const STATS_PAGE = path.join(ROOT, 'server', 'stats.html');
let live = null; // the game online's count (server/stats.js Stats), once it runs: written before it is read
/** The game's numbers as the developer's page is sent them: today's as they are now, and the days kept before; null: they could not be read (the server goes on). */
export function statsNow(env = process.env, now = Date.now()) {
  try {
    live?.flush();
    return report(path.join(dataDir(env), 'stats'), now);
  } catch (e) {
    console.error('The game\'s numbers could not be read:', e && (e.code || e.message));
    return null;
  }
}
function statsPage(res) {
  fs.readFile(STATS_PAGE, (err, html) => (err ? res.writeHead(404).end('not found') : res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' }).end(html)));
}

const FOREVER = 'public, max-age=31536000, immutable';
/** The mark an address asks its file by (`?v=<mark>`), or ''. */
const versionOf = url => {
  const q = String(url).split('?')[1] || '', v = /(?:^|&)v=([\w-]+)/.exec(q);
  return v ? v[1] : '';
};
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
  if (req.method === 'GET' && req.url.split('?')[0] === '/stats') return statsPage(res);
  const file = req.method === 'GET' ? fileFor(req.url) : null;
  if (!file) return res.writeHead(404).end('not found');
  // (no-cache: the browser may keep a file but asks before every use of it; nosniff: it must take a file for what we
  // say it is, never guess)
  const head = { 'Content-Type': TYPES[path.extname(file)], 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' };
  const accepts = req.headers['accept-encoding'];
  // (the page names the build and lists the models as they are: always sent, never kept; packed, it is a few kB)
  if (file === INDEX) {
    const html = Buffer.from(page((named = buildOf()))), how = packFor(file, html.length, accepts);
    head.Vary = 'Accept-Encoding';
    if (!how) return res.writeHead(200, head).end(html);
    head['Content-Encoding'] = how;
    return res.writeHead(200, head).end(how === 'br' ? zlib.brotliCompressSync(html, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: PACK.brotli } }) : zlib.gzipSync(html));
  }
  // The code under the name the last page was given is that code for good: the browser keeps it and never asks again
  // (a year; immutable: not even when the page is reloaded). Under another name (an old page's, opened before the code
  // changed) or none, and whatever is not of the code (a model, a picture: the name does not change with them), as
  // before: asked for again at every use.
  if (named && CODE.some(dir => req.url.startsWith(`/v/${named}/${dir}/`))) head['Cache-Control'] = FOREVER;
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) return res.writeHead(404).end('not found');
    // A model, a picture or a sound asked for by its mark (`?v=<mark>`, the page's list: assetsOf) is that file for
    // good, as the code under the build's name is: kept for a year, never asked for again. By another mark (an old
    // page's list) or none: as before, asked about at every use.
    const mark = markOf(stat), how = packFor(file, stat.size, accepts);
    if (versionOf(req.url) === mark.slice(1, -1)) head['Cache-Control'] = FOREVER;
    if (PACK.kinds.includes(path.extname(file))) head.Vary = 'Accept-Encoding'; // (a cache on the way keeps the packed and the plain apart)
    // The browser keeps each file with the mark we give it and asks «still this one?». If it is: 304 and not a byte
    // of the file. The models and pictures (34 MB) are sent once, not at every visit; a file that was changed has
    // another mark and is sent anew.
    head.ETag = how ? `${mark.slice(0, -1)}-${how}"` : mark; // (packed, it is other bytes: another mark)
    if (hasAlready(req.headers['if-none-match'], head.ETag)) return res.writeHead(304, head).end();
    if (how) return void packed(file, mark, how).then(data => res.writeHead(200, { ...head, 'Content-Encoding': how }).end(data), () => res.writeHead(404).end('not found'));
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

/**
 * The bots of the stream (server/bot-guard.js): BOT_IDS of the service's environment (the public server's: the owner's
 * deploy/gtamidfable.env, sent by deploy/deploy.sh to /etc/gtamidfable/bots.env), the records its pages show once
 * (?bot&id: client/autopilot.js), split by commas or spaces; what is not a record's form is no bot.
 */
export const botIds = (env = process.env) => String(env.BOT_IDS || '').split(/[\s,]+/).filter(s => /^[0-9a-f]{64}$/.test(s));

// (started as a program, not imported by a test)
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = http.createServer(answer).listen(PORT, '127.0.0.1', () => console.log(`GtaMidFable: http://localhost:${PORT}  (Ctrl+C stops it)${mapName() === 'world' ? '  [the old world: MAP=world]' : ''}`));
  // (the map is built for the room once, in a few seconds; the pages are served meanwhile)
  // (a player who signed in with her wallet is kept by it; the developer may set her level: on her own computer,
  // whoever plays, on the public server only her wallet's session)
  // (every map has its room, built now, the server's own first: a page that names none comes there. Never while
  // somebody plays: a map takes the server's thread for seconds, and every room would stand meanwhile, server/net.js)
  if (isOnline())
    Promise.all([import('./server/net.js'), import('./shared/island.js')])
      .then(async ([{ goOnline }, { loadMap, MAPS, ALONE }]) => {
        const maps = {};
        for (const name of [mapName(), ...MAPS.filter(n => n !== mapName() && !ALONE.includes(n))]) maps[name] = await loadMap(name); // (a map played alone has no room)
        const on = goOnline(server, maps, { gate, dev: sid => isDeveloper() || gate.adm(sid), data: dataDir(), bots: botIds() });
        live = on.stats;
        // (stopped, by Ctrl+C or by its service at a deploy: every player's progress is written first)
        const bye = () => (on.save(), process.exit(0));
        process.once('SIGINT', bye);
        process.once('SIGTERM', bye);
        console.log(`Online: http://localhost:${PORT}/?online  (two windows: two players)`);
      })
      .catch(e => console.log('The game online is off:', e.message));
}
