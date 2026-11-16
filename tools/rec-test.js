// The F8 replay kept by the page's own server:  node tools/rec-test.js
// On the developer's own computer the server writes F8's files into videos10secforcloud\ of the game's folder
// (serve.js keepRec; client/rec.js sends them). It must write only there, only a replay's own files, only for its own
// page, and never on the public server. Run against a real server on this computer, writing into a folder of the
// system's own for passing things (not into the game's).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { keepRec, answer, isPublic, isDeveloper, isOnline, onlineOnly } from '../serve.js';

// The developer's own computer is Windows, and Windows gives every program PUBLIC=C:\Users\Public: that is not the
// public server's word (its service says PUBLIC=1). Taken for it, her computer had no developer, no F8, no game online.
const WINDOWS = { PUBLIC: 'C:\\Users\\Public' };
assert.ok(!isPublic(WINDOWS) && isDeveloper(WINDOWS) && isOnline(WINDOWS) && !onlineOnly(WINDOWS), 'a Windows computer takes itself for the public server');
assert.ok(!isPublic({}) && isDeveloper({}) && isOnline({}) && !onlineOnly({}));
for (const word of ['1', 'true', 'yes', '0']) assert.ok(isPublic({ PUBLIC: word }) && !isDeveloper({ PUBLIC: word }) && !isOnline({ PUBLIC: word }) && onlineOnly({ PUBLIC: word, ONLINE: '1' }), `PUBLIC=${word} is not taken for the public server`);
console.log('  ok  Windows\' own PUBLIC (a folder\'s path) is the developer\'s computer; the service\'s word is the public server');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rec-test-'));
const serve = handler => new Promise(done => { const s = http.createServer(handler).listen(0, '127.0.0.1', () => done(s)); });
const post = (server, url, body, headers = {}) => { const at = `http://127.0.0.1:${server.address().port}`; return fetch(at + url, { method: 'POST', body, headers: { Origin: at, ...headers } }); };
const NAME = 'gtamidfable-rec-20261116-050600';

const own = await serve((req, res) => keepRec(req, res, {}, root)), video = Buffer.from(Array.from({ length: 70000 }, (_, i) => i % 251));
// her own page's F8: the video and the log are written, byte for byte, where an agent looks for them
assert.equal((await post(own, `/rec/${NAME}/${NAME}.webm`, video)).status, 200);
const said = await (await post(own, `/rec/${NAME}/${NAME}.txt`, 'лог: кадр/с 60')).json();
assert.ok(said.ok && said.at === 'videos10secforcloud\\' + NAME);
assert.ok(fs.readFileSync(path.join(root, 'videos10secforcloud', NAME, NAME + '.webm')).equals(video) && fs.readFileSync(path.join(root, 'videos10secforcloud', NAME, NAME + '.txt'), 'utf8') === 'лог: кадр/с 60', 'the files are not what was sent');
console.log('  ok  her own page\'s F8 is written into videos10secforcloud\\<name>\\: the video and the log, byte for byte');

// a page of another site (its own Origin), a request with none, a Host that is not this computer's: refused, nothing written
for (const headers of [{ Origin: 'http://evil.example' }, { Origin: '' }, { Origin: 'null' }, { Host: 'evil.example:8092', Origin: 'http://evil.example:8092' }]) {
  const r = await post(own, `/rec/${NAME}/${NAME}-x.txt`.replace('-x', ''), 'x', headers);
  assert.equal(r.status, 403, `a request with ${JSON.stringify(headers)} is answered ${r.status}`);
}
assert.equal(fs.readFileSync(path.join(root, 'videos10secforcloud', NAME, NAME + '.txt'), 'utf8'), 'лог: кадр/с 60', 'a foreign page wrote over the log');
// names that are not a replay's: a way out of the folder, another kind of file, a file of another replay's name
for (const url of ['/rec/../x.txt', '/rec/..%2F..%2Fserve/serve.js', `/rec/${NAME}/${NAME}.js`, `/rec/${NAME}/${NAME}.webm.exe`, `/rec/${NAME}/other-rec-20261116-050600.txt`, `/rec/${NAME}`, `/rec/${NAME}/a/b.txt`, '/rec/x/x.txt', `/rec/${NAME.toUpperCase()}/${NAME.toUpperCase()}.txt`]) {
  const r = await post(own, url, 'x');
  assert.ok(r.status === 400 || r.status === 404, `${url} is answered ${r.status}`);
}
assert.deepEqual(fs.readdirSync(root), ['videos10secforcloud']);
assert.deepEqual(fs.readdirSync(path.join(root, 'videos10secforcloud')), [NAME]);
assert.deepEqual(fs.readdirSync(path.join(root, 'videos10secforcloud', NAME)).sort(), [NAME + '.txt', NAME + '.webm']);
console.log('  ok  a foreign page, a foreign host and a name that is no replay\'s are refused: nothing else is written anywhere');
own.close();
own.closeAllConnections();

// the public server never writes; and it tells the page so (the page then saves the browser's own way)
const pub = await serve((req, res) => keepRec(req, res, { PUBLIC: '1', ONLINE: '1' }, root));
assert.equal((await post(pub, `/rec/gtamidfable-rec-20261116-050700/gtamidfable-rec-20261116-050700.txt`, 'x')).status, 403);
assert.ok(!fs.existsSync(path.join(root, 'videos10secforcloud', 'gtamidfable-rec-20261116-050700')));
pub.close();
pub.closeAllConnections();
// the server itself: POST /rec/ goes to the keeper (a bad name: refused before anything is written), and its answer
// to «is this the developer?» says that it keeps the replays (this test runs as the developer's own computer)
const real = await serve(answer);
assert.equal((await post(real, '/rec/x/x.txt', 'x')).status, 400);
assert.equal((await post(real, `/rec/${NAME}/${NAME}.txt`, 'x', { Origin: 'http://evil.example' })).status, 403);
const adm = await (await post(real, '/auth/adm', JSON.stringify({ sid: 'local' }), { 'Content-Type': 'application/json' })).json();
assert.ok(adm.adm === true && adm.rec === true, 'on her own computer the page is not told that the server keeps the replays');
real.close();
real.closeAllConnections();
console.log('  ok  the public server never writes; the server routes F8\'s files to the keeper and tells its page it keeps them');
console.log('\nall passed');
process.exit(0);
