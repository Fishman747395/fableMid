// The static server gives the page its files and nothing else of the folder:  node tools/serve-test.js
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import crypto from 'node:crypto';
import { fileFor, page, answer, markOf, hasAlready, gate } from '../serve.js';
import { b58encode } from '../dev-gate.js';

const served = [
  '/', '/index.html', '/client/main.js?v=2', '/shared/sim.js', '/shared/core/car.js',
  '/v/k3x9a/client/main.js', '/v/k3x9a/vendor/three.module.js', '/v/k3x9a/assets/models/hypercar.glb',
  '/vendor/addons/loaders/GLTFLoader.js', '/assets/models/assassin.glb', '/v/k3x9a/client/rec.js', '/assets/tex/tex.json', '/assets/tex/facades.jpg',
];
for (const url of served) assert.ok(fileFor(url), `must be served: ${url}`);

// its own tools and notes, secrets, folders, ways out of the listed folders
const refused = [
  '/serve.js', '/tools/sim-test.js', '/README.md', '/CLAUDE.md', '/package.json', '/client/', '/backups/x.js',
  '/.env', '/client/../serve.js', '/client/../.env', '/shared/..%2f.env', '/shared/..%2ftools%2fsim-test.js',
  '/client/main.js%00.html', '/vendor/three.module.js.map', '/node_modules/eslint/lib/api.js',
  '/v/k3x9a/serve.js', '/v/k3x9a/.env', '/v/k3x9a/client/../.env', '/v/../.env', '/v/a/v/b/serve.js',
];
for (const url of refused) assert.equal(fileFor(url), null, `must be refused: ${url}`);

// the page names its code by the build, and every file it names is there
const html = page('k3x9a');
assert.ok(!html.includes('__BUILD__') && !html.includes('__ONLINE__'), 'the page still carries a placeholder (the build, online only)');
// (on the public server with the game online the page is told it is online only; on the developer's computer it is not)
assert.ok(page('k', { PUBLIC: '1', ONLINE: '1' }).includes('data-online="1"') && page('k', {}).includes('data-online=""') && page('k', { PUBLIC: '1' }).includes('data-online=""'), 'the page is told wrong whether the game is online only');
const urls = [...html.matchAll(/"(\.\/v\/[^"]+)"/g)].map(m => m[1]);
assert.ok(urls.length >= 3 && urls.every(u => u.includes('/v/k3x9a/')), 'the page names code without the build');
for (const u of urls.filter(u => u.endsWith('.js'))) assert.ok(fs.existsSync(fileFor(new URL(u, 'http://x/').pathname) ?? ''), `the page names a file the server has not got: ${u}`);

console.log('  ok  the server gives only the page, its code, three.js and the assets');

// a file the browser has already is not sent again: the server marks each file, the browser asks with the mark
assert.ok(hasAlready('"a-1"', '"a-1"') && hasAlready('"x", W/"a-1"', '"a-1"') && !hasAlready('"a-2"', '"a-1"') && !hasAlready(undefined, '"a-1"'));
assert.notEqual(markOf({ size: 10, mtimeMs: 5 }), markOf({ size: 10, mtimeMs: 6 }), 'a file written again has the mark it had');
assert.notEqual(markOf({ size: 10, mtimeMs: 5 }), markOf({ size: 11, mtimeMs: 5 }));
const server = http.createServer(answer);
await new Promise(done => server.listen(0, '127.0.0.1', done));
const at = `http://127.0.0.1:${server.address().port}`, get = (url, headers = {}) => fetch(at + url, { headers });
const model = '/v/k3x9a/assets/models/assassin.glb', bytes = fs.statSync(fileFor(model)).size;
const first = await get(model), mark = first.headers.get('etag');
assert.ok(first.status === 200 && mark && first.headers.get('cache-control') === 'no-cache' && (await first.arrayBuffer()).byteLength === bytes, 'a model is not sent whole with its mark');
const again = await get(model, { 'If-None-Match': mark });
assert.ok(again.status === 304 && again.headers.get('etag') === mark && (await again.arrayBuffer()).byteLength === 0, `asked with its mark, the model is sent again (${again.status})`);
const other = await get(model, { 'If-None-Match': '"another"' });
assert.ok(other.status === 200 && (await other.arrayBuffer()).byteLength === bytes, 'asked with another mark, the model is not sent');
const index = await get('/', { 'If-None-Match': mark });
assert.ok(index.status === 200 && !index.headers.get('etag') && (await index.text()).includes('/v/'), 'the page itself is not sent every time');
assert.equal((await get('/serve.js', { 'If-None-Match': mark })).status, 404);
server.close();
server.closeAllConnections();
console.log(`  ok  a file the browser has is not sent again: 304 for a model of ${(bytes / 1e6).toFixed(1)} MB`);

// the developer's door (dev-gate.js): a wallet signs the text it is given; the developer's wallet is let in, another
// is not; a forged signature, a code used twice, another wallet's code are refused; the address is never told
{
  const wallet = () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    const raw = publicKey.export({ format: 'der', type: 'spki' }).subarray(12); // (the key's 32 bytes, after its DER head)
    return { addr: b58encode(raw), sign: text => crypto.sign(null, Buffer.from(text, 'utf8'), privateKey).toString('base64') };
  };
  const me = wallet(), stranger = wallet(), told = [];
  gate.admin = me.addr;
  process.env.PUBLIC = '1'; // (the public server: nobody is the developer by being on this computer)
  const door = http.createServer(answer);
  await new Promise(done => door.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${door.address().port}`;
  const post = async (p, o, raw) => {
    const r = await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: raw ?? JSON.stringify(o) });
    const text = await r.text();
    if (p !== '/auth/nonce') told.push(text); // (the code's own text names the wallet that asked for it: that is the asker's own)
    return { status: r.status, ...JSON.parse(text) };
  };
  const signIn = async w => {
    const n = await post('/auth/nonce', { addr: w.addr });
    return post('/auth/verify', { addr: w.addr, nonce: n.nonce, sig: w.sign(n.text) });
  };
  const mine = await signIn(me), theirs = await signIn(stranger);
  assert.ok(mine.status === 200 && mine.sid && theirs.status === 200 && theirs.sid, 'a wallet that signed its code got no session');
  assert.ok((await post('/auth/adm', { sid: mine.sid })).adm === true, 'the developer\'s wallet is not let in');
  assert.ok((await post('/auth/adm', { sid: theirs.sid })).adm === false && (await post('/auth/adm', { sid: 'local' })).adm === false, 'another wallet, or a word in place of a session, is let in on the public server');
  const n = await post('/auth/nonce', { addr: me.addr });
  assert.equal((await post('/auth/verify', { addr: me.addr, nonce: n.nonce, sig: stranger.sign(n.text) })).status, 401, 'a signature of another wallet is taken');
  assert.equal((await post('/auth/verify', { addr: me.addr, nonce: n.nonce, sig: me.sign(n.text) })).status, 400, 'a code is good twice');
  const theirsCode = await post('/auth/nonce', { addr: stranger.addr });
  assert.equal((await post('/auth/verify', { addr: me.addr, nonce: theirsCode.nonce, sig: me.sign(theirsCode.text) })).status, 400, 'a code given to another wallet is taken');
  assert.equal((await post('/auth/nonce', { addr: 'not-a-wallet' })).status, 400);
  assert.equal((await post('/auth/adm', null, '{bad')).status, 400);
  assert.equal((await post('/auth/adm', null, JSON.stringify({ sid: 'x'.repeat(3000) }))).status, 413, 'a big request is read whole');
  assert.ok(told.every(t => !t.includes(me.addr)), 'an answer of the door tells the developer\'s address');
  await post('/auth/out', { sid: mine.sid });
  assert.ok((await post('/auth/adm', { sid: mine.sid })).adm === false, 'the session lives after «out»');
  delete process.env.PUBLIC;
  assert.ok((await post('/auth/adm', { sid: 'local' })).adm === true, 'on the developer\'s own computer she is not the developer');
  let slow = 0;
  for (let i = 0; i < 31; i++) if ((await post('/auth/adm', { sid: 'local' })).status === 429) slow++;
  assert.ok(slow > 0, 'the door answers a visitor without end');
  door.close();
  door.closeAllConnections();
  gate.admin = '';
  console.log('  ok  the developer\'s door: her wallet signs, the developer\'s is let in and no other; forged, used, foreign codes refused; the address never told');
}

// The game online on the wire (server/net.js): a page says who she is and comes in at /ws and is told her number (a
// page that says anything else first, or says it in another tongue, an old page the browser kept, is turned away
// before she is let into the room); her keys move her game,
// and the snapshots say which of them were taken; another path is refused, and no more pages than NET.perIp come
// from one address; a page that closes is out of the room. (Real sockets: each check waits until it is so.)
{
  const { WebSocket } = await import('ws'), { goOnline } = await import('../server/net.js'), { buildMap } = await import('../shared/old-map.js');
  const { packInput, PROTOCOL } = await import('../shared/protocol.js'), { NO_INPUT } = await import('../shared/sim.js'), { NET } = await import('../shared/config/core.js');
  const web = http.createServer(answer);
  await new Promise(done => web.listen(0, '127.0.0.1', done));
  const on = goOnline(web, { world: buildMap() }), url = `ws://127.0.0.1:${web.address().port}`;
  const open = (path = '/ws') => new Promise((done, fail) => {
    const ws = new WebSocket(url + path), got = [];
    ws.on('message', d => got.push(JSON.parse(String(d))));
    ws.on('open', () => done({ ws, got }));
    ws.on('error', fail);
  });
  const until = async (ok, ms = 8000) => {
    for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 20))) if (ok()) return true;
    return false;
  };
  const old = await open();
  old.ws.send(JSON.stringify({ t: 'i', k: [], at: 0 }));
  assert.ok(await until(() => old.got.some(m => m.t === 'no' && m.why === 'protocol') && old.ws.readyState === old.ws.CLOSED), 'a page that did not say who she is was not turned away');
  // (a page of the tongue before, which says who she is with no word of it, and one of another number)
  for (const v of [undefined, PROTOCOL - 1]) {
    const other = await open();
    other.ws.send(JSON.stringify({ t: 'in', v, key: 'k'.repeat(30), sid: 'local' }));
    assert.ok(await until(() => other.got.some(m => m.t === 'no' && m.why === 'protocol') && other.ws.readyState === other.ws.CLOSED), `a page of the protocol ${v} was not turned away`);
    assert.ok(!other.got.some(m => m.t === 'hi') && on.room.players.size === 0, `a page of the protocol ${v} was let into the room`);
  }
  const a = await open();
  a.ws.send(JSON.stringify({ t: 'in', v: PROTOCOL, key: 'k'.repeat(30), sid: 'local' }));
  assert.ok(await until(() => a.got.some(m => m.t === 'hi')), 'a page at /ws was not let in');
  const p = on.room.players.get(a.got.find(m => m.t === 'hi').id), x0 = p.sim.hero.x;
  for (let i = 1; i <= 20; i++) a.ws.send(JSON.stringify({ t: 'i', k: [packInput(i, { ...NO_INPUT, mx: 1, run: true })], at: 0 }));
  assert.ok(await until(() => a.got.some(m => m.t === 's' && m.a === 20)), 'her keys were not all taken');
  assert.ok(p.sim.hero.x > x0 + 1, 'her keys did not move her');
  // (a hidden tab: she says so, and is sent no snapshots, only her pings back; she stays in; seen again, she is sent them)
  a.ws.send(JSON.stringify({ t: 'h', h: 1 }));
  await until(() => p.hidden);
  await new Promise(r => setTimeout(r, 100)); // (what was sent before she said so has come)
  const hid = a.got.length;
  a.ws.send(JSON.stringify({ t: 'p', c: 7 }));
  assert.ok(await until(() => a.got.some(m => m.t === 'p' && m.c === 7)), 'a hidden page was not sent her ping back');
  await new Promise(r => setTimeout(r, 300));
  assert.ok(!a.got.slice(hid).some(m => m.t === 's') && on.room.players.has(p.id), 'a hidden page was sent snapshots, or let go');
  a.ws.send(JSON.stringify({ t: 'h', h: 0 }));
  assert.ok(await until(() => a.got.slice(hid).some(m => m.t === 's')), 'a page seen again was not sent snapshots');
  await assert.rejects(open('/elsewhere'), 'a page at another path was let in');
  const more = [];
  for (let i = 1; i < NET.perIp; i++) more.push(await open());
  await assert.rejects(open(), 'more pages than NET.perIp from one address were let in');
  for (const c of [a, ...more]) c.ws.close();
  assert.ok(await until(() => on.room.players.size === 0), 'the pages that closed are still in the room');
  on.stop();
  web.close();
  web.closeAllConnections();
  console.log('  ok  the game online on the wire: a page comes in at /ws, her keys move her, the snapshots say which were taken; a hidden page is sent none, and stays; another path refused, no more than NET.perIp pages from one address; out when closed');
}

// A hidden tab sleeps: after some minutes Chrome runs its timers once a minute, so the page says nothing for longer than
// NET.quiet. The server pings it on the socket itself, and a browser answers such a ping from its network code, asleep
// or not: a page that answers stays in; one that answers nothing (gone for real) is let go. (NET.quiet shortened here.)
{
  const { WebSocket } = await import('ws'), { goOnline } = await import('../server/net.js'), { buildMap } = await import('../shared/old-map.js');
  const { PROTOCOL } = await import('../shared/protocol.js'), { NET } = await import('../shared/config/core.js');
  const web = http.createServer(answer);
  await new Promise(done => web.listen(0, '127.0.0.1', done));
  const on = goOnline(web, { world: buildMap() }), url = `ws://127.0.0.1:${web.address().port}/ws`, quiet = NET.quiet;
  NET.quiet = 1.5;
  const come = (autoPong, key) => new Promise((done, fail) => {
    const ws = new WebSocket(url, { autoPong }), got = [];
    ws.on('message', d => got.push(JSON.parse(String(d))));
    ws.on('open', () => (ws.send(JSON.stringify({ t: 'in', v: PROTOCOL, key: key.repeat(30), sid: 'local' })), done({ ws, got })));
    ws.on('error', fail);
  });
  const asleep = await come(true, 'a'), gone = await come(false, 'b');
  await new Promise(r => setTimeout(r, 4000)); // (both silent for more than NET.quiet)
  NET.quiet = quiet;
  assert.equal(asleep.ws.readyState, asleep.ws.OPEN, 'a sleeping page that answers the socket\'s pings was let go as silent');
  assert.equal(gone.ws.readyState, gone.ws.CLOSED, 'a page that answers nothing was not let go');
  asleep.ws.close();
  on.stop();
  web.close();
  web.closeAllConnections();
  console.log('  ok  a sleeping tab stays online: the server pings the socket and the browser answers it asleep; a page that answers nothing is let go');
}
