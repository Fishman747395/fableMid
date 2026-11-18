// What the island's page fetches as it starts, and what the browser keeps between visits:  node tools/load-test.js
// 1. The page's start (index.html's scripts and every module they import, as a browser follows them) never reaches
//    the old world: its building (shared/old-map.js: world.js, Warsaw's and Minsk's maps, 7.6 MB) and its drawers
//    (client/old-world-view.js) are imported only where that map is asked for (island.js loadMap, game.js). And the
//    start stays under a weight (START.most): a big file pulled in by one import more is seen here, not on the laptop.
// 2. The server names the code by what it is (serve.js buildOf): the same files, the same name, so the browser keeps
//    the code (immutable) and asks for none of it at the next visit; a file changed, a new name, all fetched anew. A
//    name that is not the code's of now (an old page's) is never kept; the page is asked for every time; models and
//    pictures are sent once and then answered «you have it» (304).
// No browser: the module graph is read by espree, the server answered in this process. The page's real numbers in
// a browser (requests, bytes, the start's parts): tools/headless/load-probe.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import * as espree from 'espree';
import { answer, page, buildOf, fileFor } from '../serve.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = f => path.relative(ROOT, f).replaceAll('\\', '/');
// the island's start: at most this many bytes of code (three.js is 1.27 MB of it); before the old world was split
// off it was 11.5 MB (Warsaw's and Minsk's maps 7.6, the old world's code 0.3)
const START = { most: 4.5e6 };
// what the old world's two doors import that the island's start needs too (the reason, for the next reader)
const BOTH = {
  'shared/forest.js': 'the forest: grown on both maps',
  'shared/trees.js': 'the trees: planted on both maps',
  'shared/home.js': 'Warsaw\'s lots: traffic.js asks lotKey of any map (it answers nothing on the island)',
};
const tests = [], test = (name, fn) => tests.push({ name, fn });

// ---- the module graph, as a browser follows it from the page
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const importMap = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)[1]).imports;
const fromPage = u => path.join(ROOT, u.replace(/^\.\/v\/__BUILD__\//, ''));
const parsed = new Map();
/** A module's static imports and its import() of a plain address: files of the folder. */
function importsOf(file) {
  if (parsed.has(file)) return parsed.get(file);
  const ast = espree.parse(fs.readFileSync(file, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' });
  const where = spec => {
    for (const [key, to] of Object.entries(importMap)) if (spec === key || (key.endsWith('/') && spec.startsWith(key))) return fromPage(to + spec.slice(key.length));
    return spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : null;
  };
  const out = { fixed: [], later: [] };
  for (const n of ast.body) if (/^(Import|Export(Named|All))Declaration$/.test(n.type) && n.source) out.fixed.push(where(n.source.value));
  const walk = n => {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'ImportExpression' && n.source.type === 'Literal') out.later.push(where(n.source.value));
    for (const k in n) if (k !== 'parent') for (const v of [n[k]].flat()) if (v && typeof v === 'object') walk(v);
  };
  walk(ast);
  out.fixed = out.fixed.filter(Boolean);
  out.later = out.later.filter(Boolean);
  parsed.set(file, out);
  return out;
}
/** Every module a list of modules brings with it before it runs. */
function closure(entries) {
  const seen = new Set(), stack = [...entries];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    stack.push(...importsOf(f).fixed);
  }
  return seen;
}
const bytes = files => [...files].reduce((n, f) => n + fs.statSync(f).size, 0);
const MB = n => (n / 1e6).toFixed(2) + ' MB';
const entries = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(m => fromPage(m[1]));
const start = closure(entries);
const OLD_MAP = path.join(ROOT, 'shared/old-map.js'), OLD_VIEW = path.join(ROOT, 'client/old-world-view.js');

test('the page names its scripts, and every module of its start is a file of the folder', () => {
  assert.ok(entries.length >= 2 && entries.some(f => f.endsWith('client/main.js')), `the page's scripts are not found: ${entries.map(rel)}`);
  for (const f of start) assert.ok(fs.existsSync(f), `the start imports ${rel(f)}, which is not there`);
});

test('the island\'s page never fetches the old world as it starts: its map and its drawers come only where it is asked for', () => {
  for (const door of [OLD_MAP, OLD_VIEW]) {
    assert.ok(!start.has(door), `${rel(door)} is imported at the page's start (it must come only by import(), where the old world is asked for)`);
    for (const f of importsOf(door).fixed) assert.ok(!start.has(f) || BOTH[rel(f)], `${rel(f)} (the old world's, imported by ${rel(door)}) is fetched at the island's start: import it only behind ${rel(door)}, or list it in BOTH with its reason`);
  }
  for (const name of ['shared/world.js', 'shared/world/warsaw-data.js', 'shared/world/minsk-data.js', 'shared/floors.js', 'shared/gta/decor.js', 'client/real-city-scene.js', 'client/city-chunks.js'])
    assert.ok(!start.has(path.join(ROOT, name)), `${name} is fetched at the island's start`);
  for (const name of Object.keys(BOTH)) assert.ok(start.has(path.join(ROOT, name)) && [OLD_MAP, OLD_VIEW].some(d => importsOf(d).fixed.includes(path.join(ROOT, name))), `${name} is listed in BOTH, and the island's start does not need it, or neither door imports it`);
  // (and the old world still comes where it is asked for: the map's builder, the page's drawers)
  assert.ok(importsOf(path.join(ROOT, 'shared/island.js')).later.includes(OLD_MAP), 'island.js loadMap does not import the old map');
  assert.ok(importsOf(path.join(ROOT, 'client/game.js')).later.includes(OLD_VIEW), 'game.js does not import the old world\'s drawers');
  const old = closure([OLD_MAP, OLD_VIEW]);
  const only = [...old].filter(f => !start.has(f));
  console.log(`      the island's start: ${start.size} modules, ${MB(bytes(start))}; the old world besides: ${only.length} modules, ${MB(bytes(only))}, fetched only with MAP=world`);
});

test(`the island's start weighs under ${MB(START.most)}`, () => {
  const n = bytes(start), big = [...start].sort((a, b) => fs.statSync(b).size - fs.statSync(a).size).slice(0, 4).map(f => `${rel(f)} ${MB(fs.statSync(f).size)}`);
  assert.ok(n < START.most, `the island's start is ${MB(n)}: what made it heavier? the biggest: ${big.join(', ')}`);
});

// ---- the server: the code's name, and what the browser may keep
/** A folder of code to name: client/, shared/, vendor/ with a file each, and a file the page never fetches. */
function tree() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'load-test-'));
  for (const [f, text] of [['client/a.js', 'a'], ['shared/b.js', 'b'], ['vendor/c.js', 'c'], ['tools/d.js', 'd']]) {
    fs.mkdirSync(path.join(root, path.dirname(f)), { recursive: true });
    fs.writeFileSync(path.join(root, f), text);
  }
  return root;
}

test('the code\'s name is the same while the code is, and another when a file of it is changed, added or removed', () => {
  const root = tree(), name = buildOf(root);
  assert.ok(/^[\w-]+$/.test(name) && name === buildOf(root), `the name «${name}» is not a word, or not the same twice`);
  const touch = (f, text, t) => (fs.writeFileSync(path.join(root, f), text), fs.utimesSync(path.join(root, f), t, t));
  touch('tools/d.js', 'dd', 1e6);
  assert.equal(buildOf(root), name, 'a file the page never fetches renamed the code');
  touch('shared/b.js', 'b', 2e6);
  const written = buildOf(root);
  assert.notEqual(written, name, 'a file written again (its time) kept the name');
  touch('shared/b.js', 'bb', 2e6);
  assert.notEqual(buildOf(root), written, 'a file of another size kept the name');
  fs.writeFileSync(path.join(root, 'client/e.js'), 'e');
  const added = buildOf(root);
  fs.rmSync(path.join(root, 'client/e.js'));
  assert.ok(added !== written && buildOf(root) !== added, 'a file added or removed kept the name');
  fs.rmSync(root, { recursive: true, force: true });
  assert.equal(buildOf(), buildOf(), 'the game\'s own code is named differently twice');
});

test('the browser keeps the code of the name it is given, and asks again for all else', async () => {
  const server = http.createServer(answer);
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const at = `http://127.0.0.1:${server.address().port}`, get = (url, headers = {}) => fetch(at + url, { headers });
  try {
    const home = await get('/'), html = await home.text(), name = /\.\/v\/([\w-]+)\/client\/main\.js/.exec(html)?.[1];
    assert.ok(home.status === 200 && /no-cache|no-store/.test(home.headers.get('cache-control')) && name === buildOf(), `the page is kept, or names its code otherwise than buildOf (${name})`);
    assert.equal(page(), html, 'the page is not the one page() makes');
    for (const file of ['client/main.js', 'vendor/three.module.js', 'shared/world/warsaw-data.js']) {
      const r = await get(`/v/${name}/${file}`), cc = r.headers.get('cache-control') || '';
      assert.ok(r.status === 200 && /immutable/.test(cc) && /max-age=\d{7,}/.test(cc), `${file} under the code's name is not kept (${r.status}, ${cc})`);
      await r.arrayBuffer();
    }
    // (an old page's name, or none: the file as it is now, asked for again at every use, as before)
    for (const url of ['/v/an0ld1/client/main.js', '/client/main.js', '/assets/models/hero/blade.glb', '/assets/tex/tex.json', `/v/${name}/assets/tex/tex.json`]) {
      const r = await get(url), cc = r.headers.get('cache-control') || '', mark = r.headers.get('etag');
      assert.ok(r.status === 200 && cc === 'no-cache' && mark, `${url} is kept without asking (${r.status}, ${cc})`);
      await r.arrayBuffer();
      const again = await get(url, { 'If-None-Match': mark });
      assert.ok(again.status === 304 && (await again.arrayBuffer()).byteLength === 0, `${url} asked with its mark is sent again`);
    }
    assert.ok(fileFor(`/v/${name}/client/main.js`), 'the code under its name is not served');
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

let failed = 0;
const only = process.argv[2];
for (const { name, fn } of tests) {
  if (only && !name.includes(only)) continue;
  try {
    await fn();
    console.log('  ok  ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0]);
  }
}
console.log(failed ? `\n${failed} of ${tests.length} failed` : `\nall ${only ? 'chosen' : tests.length} passed`);
process.exit(failed ? 1 : 0);
