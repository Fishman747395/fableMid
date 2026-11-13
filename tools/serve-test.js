// The static server gives the page its files and nothing else of the folder:  node tools/serve-test.js
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { fileFor, page, answer, markOf, hasAlready } from '../serve.js';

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
assert.ok(!html.includes('__BUILD__'), 'the page still carries the placeholder of the build');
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
