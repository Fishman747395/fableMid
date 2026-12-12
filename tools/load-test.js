// What the island's page fetches as it starts, and what the browser keeps between visits:  node tools/load-test.js
// 1. The page's start (index.html's scripts and every module they import, as a browser follows them) never reaches
//    the old world: its building (shared/old-map.js: world.js, Warsaw's and Minsk's maps, 7.6 MB) and its drawers
//    (client/old-world-view.js) are imported only where that map is asked for (island.js loadMap, game.js). And the
//    start stays under a weight (START.most): a big file pulled in by one import more is seen here, not on the laptop.
// 2. The server names the code by what it is (serve.js buildOf): the same files, the same name, so the browser keeps
//    the code (immutable) and asks for none of it at the next visit; a file changed, a new name, all fetched anew. A
//    name that is not the code's of now (an old page's) is never kept; the page is asked for every time; models and
//    pictures are sent once and then answered «you have it» (304).
// 3. Text and models are sent packed (brotli, gzip), pictures as they are; the page lists its models and pictures
//    with their sizes and marks, and a file asked for by its mark is kept for good (client/stream-loader.js).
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
const START = { most: 5.21e6, noob: 60e3, mine: 70e3, deep: 240e3, neon: 40e3, grapelz: 90e3 }; // (a guard against a big file pulled in by an import, not against a feature's few KB: the ruined port's plan where the game begins 20 KB (shared/island-harbour.js, config/harbour.js: its drawing, client/harbour-view.js, is fetched after the game's code), the town's builder and the road's happenings were 49 KB of it, Город Надежды's plan, its townsfolk's rounds and their words in Russian and English 63 KB (its drawing, client/hope-town-view.js, is fetched after the game has begun), the stream's bot's words on the wire and in the dictionary 3 KB (its autopilot is fetched only for ?bot), the trainee island's lessons, their words and the page's choice of its map 30 KB (its builder and its view are fetched only for it: `noob`, the most they may weigh), the phone's 8 KB (client/phone.js, its words, the pages' phone lines; its stick and buttons, client/touch.js, are fetched only on a phone), the world of plan v8 27 KB (the plan's shapes as numbers and the questions about them: config/worldgen.js, worldgen/plan.js; the ridge; the ice sorts; its names in English), the mine's door on the big island and its plan's numbers 20 KB (its builder and view are fetched only for it: `mine`); the deep dungeons' builder, MID's plans (132 KB) and their view are fetched only for their map: `deep`, the auto-battle's switch, journal button and words 15 KB (its play, 117 KB with the autopilot it is made of, and its words, are fetched only when it is first turned on), the creatures' forms 13 KB (their table config/forms.js, shared/subs.js, their looks and words), loot online 7 KB (her bag's asks on the wire, the page's end of what lies and what she has: shared/protocol.js, client/link.js, the room's notes in shared/); how the heroine moves, client/hero-anim.js, hero-gait.js, hero-split.js, hero-flinch.js, 18 KB, the loot moment 21 KB (client/loot-fx.js, the ground's ring, flash and pull in client/drops-view.js, their words in English), the game's lines rewritten to VOICES.md filled what was left; the auto-battle's farm zone painted on the map 23 KB: its brush and bar on the map (client/map-zone.js), its rounds and numbers (shared/farm-zone.js, config/autobattle.js) and its words in two languages: the map must show a kept zone before the auto-battle's own code is ever fetched; the first half hour's top 10 (FRICTION.md) about 10 KB: the look by the graphics preset, the HUD's clear lines, the sounds of winning, a level's and a chest's moment, a task's way, their words in two languages; salvage, the waystones and a smith in every town 21 KB: the Sim's waystones and the place kept (shared/waystones.js, 9 KB: every game steps it), the bag window's buttons and choice, the smiths' names, the words of all of it in two languages; the stones' drawing and their board are fetched after the game has begun, the auto-battle's hand with its play; the far towns 41 KB: their people and tasks (config/town-quests.js 5 KB), their words in Russian (client/town-words.js 17 KB) and English (19 KB): her main task's line and the people of the towns are the page's from its first frame; the neon city's night 17 KB: the shop signs in the fronts' shader (client/real-city-facade.js), her rim, the cars' underglow, the lamps in the wet street, the health bars, the loot beams, the town's taller houses, alleys and their bins, vending machines and dumpsters as the Sim's walls; the walls' dress and screens are fetched with the town's drawing; the coast's shore in the painted looks 11 KB (client/shore.js: the sea's depth from the generator's heights, its breakers, the swash and the wet sand) and its numbers in look.js; the field bosses 22 KB (shared/field-bosses.js with its ways through the lands, config/field-boss.js, their names in Russian and English, their marks on the map: the Sim's own system, it cannot come later); the roads' and Hope's surroundings 46 KB (shared/infra.js, infra-parts.js, infra-hope.js, config/infra.js: the last step of buildIsland, so the server, the tests and the page build one map; its drawing, client/infra-view.js, and the cemetery's night, shared/graves.js, are fetched after the game has begun))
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
  assert.ok(n < START.most, `the island's start is ${MB(n)} (${n} B): what made it heavier? the biggest: ${big.join(', ')}`);
});

test('the trainee island\'s builder and view are fetched only for it, and are light: a new heroine\'s page starts with the island\'s code and a little more', () => {
  const own = ['shared/noob-island.js', 'shared/noob-kits.js', 'client/noob-view.js'].map(f => path.join(ROOT, f));
  for (const f of own) assert.ok(!start.has(f), `${rel(f)} is fetched by every page as it starts`);
  const more = [...closure(own)].filter(f => !start.has(f));
  assert.ok(bytes(more) < START.noob, `the trainee island's own code is ${bytes(more)} B: ${more.map(rel).join(', ')}`);
  for (const [file, word] of [['shared/island.js', "import('./noob-island.js')"], ['client/game.js', "import('./noob-view.js')"]]) assert.ok(fs.readFileSync(path.join(ROOT, file), 'utf8').includes(word), `${file} does not fetch it where it is asked for`);
});

test('Neon City\'s builder and view are fetched only for it, and are light: a page that came through its portal starts with the island\'s code and a little more', () => {
  const own = ['shared/neon-map.js', 'client/neon-view.js'].map(f => path.join(ROOT, f));
  for (const f of own) assert.ok(!start.has(f), `${rel(f)} is fetched by every page as it starts`);
  const more = [...closure(own)].filter(f => !start.has(f));
  assert.ok(bytes(more) < START.neon, `Neon City's own code is ${bytes(more)} B: ${more.map(rel).join(', ')}`);
  for (const [file, word] of [['shared/island.js', "import('./neon-map.js')"], ['client/game.js', "import('./neon-view.js')"]]) assert.ok(fs.readFileSync(path.join(ROOT, file), 'utf8').includes(word), `${file} does not fetch it where it is asked for`);
  console.log(`      Neon City's own code: ${more.length} modules, ${bytes(more)} B, fetched only on its map`);
});

test('the starting world of Grapelz: its builder and view are fetched only for it, and are light: a page that came through its portal starts with the island\'s code and a little more', () => {
  const own = ['shared/grapelz-map.js', 'client/grapelz-view.js'].map(f => path.join(ROOT, f));
  for (const f of own) assert.ok(!start.has(f), `${rel(f)} is fetched by every page as it starts`);
  const more = [...closure(own)].filter(f => !start.has(f));
  assert.ok(bytes(more) < START.grapelz, `its own code is ${bytes(more)} B: ${more.map(rel).join(', ')}`);
  for (const [file, word] of [['shared/island.js', "import('./grapelz-map.js')"], ['client/game.js', "import('./grapelz-view.js')"]]) assert.ok(fs.readFileSync(path.join(ROOT, file), 'utf8').includes(word), `${file} does not fetch it where it is asked for`);
  console.log(`      the starting world of Grapelz's own code: ${more.length} modules, ${bytes(more)} B, fetched only on its map`);
});

test('the mine\'s builder and view are fetched only for it, and are light: a page that came through its door starts with the island\'s code and a little more', () => {
  const own = ['shared/mine-map.js', 'client/mine-view.js', 'client/mine-props.js', 'client/mine-look.js'].map(f => path.join(ROOT, f));
  for (const f of own) assert.ok(!start.has(f), `${rel(f)} is fetched by every page as it starts`);
  const more = [...closure(own)].filter(f => !start.has(f));
  assert.ok(bytes(more) < START.mine, `the mine's own code is ${bytes(more)} B: ${more.map(rel).join(', ')}`);
  for (const [file, word] of [['shared/island.js', "import('./mine-map.js')"], ['client/game.js', "import('./mine-view.js')"]]) assert.ok(fs.readFileSync(path.join(ROOT, file), 'utf8').includes(word), `${file} does not fetch it where it is asked for`);
  console.log(`      the mine's own code: ${more.length} modules, ${bytes(more)} B, fetched only on its map`);
});

test('the deep dungeons\' builder, MID\'s plans and their view are fetched only for them, and are light: a page that came through a door starts with the island\'s code and a little more', () => {
  const own = ['shared/deep-map.js', 'shared/world/dungeon-data.js', 'client/deep-view.js', 'client/deep-props.js'].map(f => path.join(ROOT, f)); // (their look, deep-look.js, is the doors' too: on the island)
  for (const f of own) assert.ok(!start.has(f), `${rel(f)} is fetched by every page as it starts`);
  const more = [...closure(own)].filter(f => !start.has(f));
  assert.ok(bytes(more) < START.deep, `the deep dungeons' own code is ${bytes(more)} B: ${more.map(rel).join(', ')}`);
  for (const [file, word] of [['shared/island.js', "import('./deep-map.js')"], ['client/game.js', "import('./deep-view.js')"]]) assert.ok(fs.readFileSync(path.join(ROOT, file), 'utf8').includes(word), `${file} does not fetch it where it is asked for`);
  console.log(`      the deep dungeons' own code: ${more.length} modules, ${bytes(more)} B, fetched only on their map`);
});

test('the auto-battle\'s play is fetched only when it is first turned on: every page starts with its switch and its line only', () => {
  const page = path.join(ROOT, 'client/autobattle.js'), play = path.join(ROOT, 'shared/autobattle.js');
  for (const f of ['shared/autobattle.js', 'shared/autopilot.js', 'shared/noob-player.js', 'shared/bot-player.js'].map(f => path.join(ROOT, f))) assert.ok(!start.has(f), `${rel(f)} is fetched by every page as it starts`);
  assert.ok(start.has(page) && importsOf(page).later.includes(play) && importsOf(page).later.includes(path.join(ROOT, 'client/autobattle-words.js')), 'client/autobattle.js does not fetch its play and its words when it is turned on');
  assert.ok(!start.has(path.join(ROOT, 'client/autobattle-words.js')), 'the auto-battle\'s words are fetched by every page as it starts');
  const more = [...closure([play, path.join(ROOT, 'client/autobattle-words.js')])].filter(f => !start.has(f));
  console.log(`      the auto-battle's play: ${more.length} modules, ${bytes(more)} B, fetched the first time it is turned on`);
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

test('text and models are sent packed, pictures as they are; a file asked for by its mark is kept for good', async () => {
  const zlib = await import('node:zlib'), { assetsOf } = await import('../serve.js');
  const server = http.createServer(answer);
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const port = server.address().port;
  // (node's own fetch unpacks an answer without a word: asked here as a browser asks, the bytes as they were sent)
  const get = (url, headers = {}) => new Promise((done, fail) => http.get({ host: '127.0.0.1', port, path: url, headers }, res => {
    const parts = [];
    res.on('data', d => parts.push(d)).on('end', () => done({ status: res.statusCode, head: res.headers, body: Buffer.concat(parts) }));
  }).on('error', fail));
  try {
    const list = assetsOf(), glb = 'assets/models/hero/archer.glb', png = 'assets/tex/forest-crown.png', onDisk = f => fs.readFileSync(path.join(ROOT, f));
    assert.ok(list[glb] && list[glb][0] === onDisk(glb).length && /^[\w-]+$/.test(list[glb][1]) && list[png], 'the list of the models and pictures has no size or mark of a file');
    const html = (await get('/')).body.toString(), inPage = JSON.parse(/<script type="application\/json" id="assets">([^<]*)<\/script>/.exec(html)[1]);
    assert.deepEqual(inPage, list, 'the page does not carry the list of its models and pictures');
    assert.ok(!html.includes('__ASSETS__'));
    // packed for a browser that takes it, and the same file when unpacked; packed twice it is the same bytes (kept)
    const name = /\.\/v\/([\w-]+)\/client\/main\.js/.exec(html)[1], js = `v/${name}/vendor/three.module.js`;
    for (const [file, disk] of [[glb, glb], [js, 'vendor/three.module.js'], ['assets/models/mon/index.json', 'assets/models/mon/index.json']]) {
      const plain = await get('/' + file), br = await get('/' + file, { 'accept-encoding': 'gzip, deflate, br' }), gz = await get('/' + file, { 'accept-encoding': 'gzip' });
      assert.ok(plain.status === 200 && !plain.head['content-encoding'] && plain.body.equals(onDisk(disk)), `${file} asked for plain is not sent as it is`);
      if (onDisk(disk).length < 1024) continue; // (a small file is not worth it)
      assert.ok(br.head['content-encoding'] === 'br' && zlib.brotliDecompressSync(br.body).equals(onDisk(disk)), `${file} is not sent in brotli, or is another file unpacked`);
      assert.ok(gz.head['content-encoding'] === 'gzip' && zlib.gunzipSync(gz.body).equals(onDisk(disk)), `${file} is not sent in gzip`);
      assert.ok(br.body.length < plain.body.length * 0.8 && /accept-encoding/i.test(br.head.vary), `${file} packed is ${br.body.length} of ${plain.body.length} bytes, or a cache is not told it differs by the browser`);
      assert.ok(br.head.etag !== plain.head.etag && br.head.etag !== gz.head.etag, 'the packed file and the plain one carry one mark');
      const again = await get('/' + file, { 'accept-encoding': 'br', 'if-none-match': br.head.etag });
      assert.ok(again.status === 304 && again.body.length === 0, 'a packed file the browser has is sent again');
    }
    const pic = await get('/' + png, { 'accept-encoding': 'gzip, deflate, br' });
    assert.ok(!pic.head['content-encoding'] && pic.body.equals(onDisk(png)), 'a picture, packed already, is packed again');
    const home = await get('/', { 'accept-encoding': 'br' });
    assert.ok(home.head['content-encoding'] === 'br' && zlib.brotliDecompressSync(home.body).toString() === html && home.head['cache-control'] === 'no-cache', 'the page is not sent packed, or is kept');
    // by its mark: kept for good; by another mark (an old page's list) or none: asked about every time
    for (const file of [glb, png]) {
      const kept = await get(`/${file}?v=${list[file][1]}`, { 'accept-encoding': 'br' }), old = await get(`/${file}?v=0ld-mark`), bare = await get('/' + file);
      assert.ok(/immutable/.test(kept.head['cache-control']) && /max-age=\d{7,}/.test(kept.head['cache-control']), `${file} asked for by its mark is not kept (${kept.head['cache-control']})`);
      assert.ok(old.head['cache-control'] === 'no-cache' && bare.head['cache-control'] === 'no-cache' && old.status === 200, `${file} by an old mark, or by none, is kept without asking`);
    }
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
