// The island's ground, each land its own (shared/island-ground.js, client/island-ground.js):  node tools/island-ground-test.js
// With no video card: what the ground IS at each land (the drawing's own question, which changes nothing of what the
// Sim asks), that the lands' colours are told apart, that the far land wears the near land's colours, that the
// land's shader is worded once and keeps its pictures under a painted look's waves, and that the file of pictures,
// if it is there, is the one the page will take. How it LOOKS is for the eyes: tools/headless/lands-shots.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './lib/page.js';
import { buildIsland } from '../shared/island.js';
import { islandGround, GROUNDS, VARIANTS } from '../shared/island-ground.js';
import { LAND, LANDS, BIOME, SALT } from '../shared/config/worldgen.js';

const THREE = await import('three');
const { groundOf, LOOK } = await import('../client/island-ground.js');
const { dressLand } = await import('../client/grass.js');
const { LOOKS } = await import('../client/look.js');

const W = buildIsland(), I = W.island, { n, cell, half } = I.g;
const tests = [], test = (name, fn) => tests.push({ name, fn });
// the ground each of the plan's lands is on its plain (the ice land: under snow, BIOME.snow)
const OWN = { hope: 'turf', meadows: 'meadow', desert: 'dune', woods: 'moss', tundra: 'steppe', ice: 'snow', swamps: 'swamp', pass: 'granite', crags: 'marble', heart: 'obsidian' };
// a land's spot: the cell of its plain ground (the swamps': wet; the pass's: rock; the ice land's: snow) nearest to the middle of them all
const SPOT = {};
for (let l = 1; l < LANDS.length; l++) {
  if (!OWN[LANDS[l].key]) continue;
  const cells = [], want = l === LAND.swamps ? BIOME.wet : l === LAND.pass ? BIOME.rock : l === LAND.ice ? BIOME.snow : BIOME.plain;
  let sx = 0, sz = 0;
  for (let j = 2; j < n - 2; j += 2) for (let i = 2; i < n - 2; i += 2) if (I.land[i + j * n] === l && I.biome[i + j * n] === want) cells.push([i * cell - half, j * cell - half]), (sx += i * cell - half), (sz += j * cell - half);
  const mx = sx / cells.length, mz = sz / cells.length;
  SPOT[LANDS[l].key] = cells.sort((a, b) => Math.hypot(a[0] - mx, a[1] - mz) - Math.hypot(b[0] - mx, b[1] - mz))[0];
}

test('every cell of the island has a ground of the list, on the level and on a steep side; each of the plan\'s lands its own', () => {
  const G = islandGround(W);
  assert.equal(GROUNDS.length, 14);
  assert.deepEqual(Object.keys(LOOK.grounds), GROUNDS, 'the page has not a colour for every ground, in the list\'s order');
  for (let c = 0; c < n * n; c++) assert.ok(G.flat[c] < GROUNDS.length && G.steep[c] < GROUNDS.length);
  // a land's cells that are neither beach, snow, salt nor rock wear its own ground, all of them
  const seen = new Set();
  for (let c = 0; c < n * n; c++) {
    const key = LANDS[I.land[c]].key, b = I.biome[c];
    if (!OWN[key] || b === BIOME.beach || (b === BIOME.snow && key !== 'ice') || b === BIOME.salt || b === BIOME.rock) continue;
    assert.equal(GROUNDS[G.flat[c]], OWN[key], `a cell of ${key} wears ${GROUNDS[G.flat[c]]}`);
    seen.add(key);
  }
  assert.equal(seen.size + 1, Object.keys(OWN).length, 'a land has no cell of its own ground'); // (the pass is rock all over: BARE in worldgen/cover.js)
  assert.equal(new Set(Object.values(OWN)).size, Object.keys(OWN).length, 'two lands share a ground');
  // a canyon's wall is the canyon's stone, the Heart's is its glass; elsewhere granite
  for (let c = 0; c < n * n; c++) if (I.land[c] !== LAND.sea) assert.equal(GROUNDS[G.steep[c]], { desert: 'canyon', heart: 'obsidian', rift: 'obsidian', peak: 'obsidian' }[LANDS[I.land[c]].key] || 'granite');
});

test('the shares of the grounds round a place add up to 1 and run into each other across a border; the Sim\'s own answers are not touched', () => {
  const G = islandGround(W), before = JSON.stringify([W.biomeW(SPOT.hope[0], SPOT.hope[1]), W.biomeAt(SPOT.heart[0], SPOT.heart[1]), W.zoneAt(SPOT.woods[0], SPOT.woods[1])]);
  let borders = 0;
  for (let k = 0; k < 8000; k++) {
    const x = ((k * 7919) % 9000) - 4500 + 0.37 * k % 20, z = ((k * 104729) % 9000) - 4500 + 0.61 * k % 20, a = G.at(x, z);
    let sum = 0;
    for (let i = 0; i < a.n; i++) {
      assert.ok(a.w[i] > 0 && a.id[i] < GROUNDS.length * VARIANTS);
      sum += a.w[i];
    }
    assert.ok(Math.abs(sum - 1) < 1e-5 && a.n >= 1 && a.n <= 4 && a.forest >= 0 && a.forest <= 1, `the shares at ${x}, ${z}: ${sum}`);
    if (a.n > 1) borders++;
  }
  assert.ok(borders > 100, `only ${borders} places of 8000 lie on a border of two grounds`);
  // along a line across a border the first ground's share falls evenly to nothing: no step in the colour
  const c = new THREE.Color(), d = new THREE.Color(), view = groundOf(W);
  let worst = 0;
  for (const key of ['meadows', 'tundra', 'ice']) {
    const [x0, z0] = SPOT[key];
    view.colour(c, x0, z0, 50, 0);
    for (let s = 1; s < 6000; s++) {
      view.colour(d, x0 + s * 0.5, z0, 50, 0); // (half a metre a step, eastwards over 3 km: several borders)
      worst = Math.max(worst, Math.abs(d.r - c.r) + Math.abs(d.g - c.g) + Math.abs(d.b - c.b));
      c.copy(d);
    }
  }
  assert.ok(worst < 0.07, `the ground's colour steps by ${worst.toFixed(3)} between two places half a metre apart`); // (black glass to pale sand over a cell of 20 m is 0.045 a step)
  assert.equal(JSON.stringify([W.biomeW(SPOT.hope[0], SPOT.hope[1]), W.biomeAt(SPOT.heart[0], SPOT.heart[1]), W.zoneAt(SPOT.woods[0], SPOT.woods[1])]), before);
  // (the questions the Sim asks: the old ten kinds, as they were)
  assert.equal(W.biomeAt(SPOT.desert[0], SPOT.desert[1]), 'desert');
  assert.equal(W.biomeAt(SPOT.heart[0], SPOT.heart[1]), 'canyon');
  return `the colour steps by ${worst.toFixed(3)} at most over half a metre`;
});

test('each of the plan\'s lands has a colour of its own, told from every other; the far land wears the near land\'s', () => {
  const view = groundOf(W), col = {};
  for (const key in SPOT) col[key] = view.colour(new THREE.Color(), SPOT[key][0], SPOT[key][1], 50, 0).clone();
  // how far apart two colours are to the eye: in the screen's numbers
  const far = (a, b) => { const p = a.clone().convertLinearToSRGB(), q = b.clone().convertLinearToSRGB(); return Math.hypot(p.r - q.r, p.g - q.g, p.b - q.b); };
  let least = Infinity, pair = '';
  const keys = Object.keys(col);
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) { const d = far(col[keys[i]], col[keys[j]]); if (d < least) (least = d), (pair = keys[i] + ' / ' + keys[j]); }
  assert.ok(least > 0.09, `${pair} are ${least.toFixed(3)} apart: one land to the eye`);
  // one function for both (client/terrain.js, client/island.js), one thing for a map
  assert.equal(groundOf(W), view);
  assert.ok(view.colour(new THREE.Color(), SPOT.heart[0], SPOT.heart[1], 50, 0).equals(col.heart));
  // a steep side is rock; the top of the ring is snow; under the sea is the sea's floor
  const side = view.colour(new THREE.Color(), SPOT.hope[0], SPOT.hope[1], 50, 1.5), snow = view.colour(new THREE.Color(), SPOT.pass[0], SPOT.pass[1], W.mountain.snow + 80, 0), deep = view.colour(new THREE.Color(), SPOT.hope[0], SPOT.hope[1], -5, 0);
  assert.ok(far(side, col.hope) > 0.15 && Math.abs(side.r - side.g) < 0.05, 'a cliff in Берег Надежды is not rock');
  assert.ok(snow.r > 0.7 && snow.b > 0.7 && deep.r > deep.b && far(deep, col.hope) > 0.15);
  // the tufts: none on the crust, the glass; green on the turf
  assert.equal(view.tuft(SALT.at[0], SALT.at[1]), null); // (the frozen lake's crust)
  assert.equal(view.thin(SPOT.heart[0], SPOT.heart[1]), 1);
  assert.ok(view.tuft(SPOT.hope[0], SPOT.hope[1])[1] > view.tuft(SPOT.hope[0], SPOT.hope[1])[0] && view.thin(SPOT.hope[0], SPOT.hope[1]) === 0);
  return `the nearest two: ${pair}, ${least.toFixed(2)} apart`;
});

test('the land\'s shader is worded once, with the game: the map of the pictures and their layers; a painted look\'s waves keep it', () => {
  const view = groundOf(W), m = view.material, u = view.uniforms;
  assert.ok(m.isMeshStandardMaterial && m.vertexColors && m.customProgramCacheKey() === 'island-ground');
  const word = mat => {
    const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    mat.onBeforeCompile(sh);
    return sh;
  };
  const sh = word(m);
  for (const name of ['uGMap', 'uGPic', 'uGOn', 'uGMetres', 'uGBox', 'uGMean']) assert.ok(sh.uniforms[name] === u[name] && sh.fragmentShader.includes(name), `the shader has no ${name}`);
  assert.ok(sh.vertexShader.includes('gWP = ') && sh.vertexShader.includes('gUp = '));
  assert.equal(sh.fragmentShader.split('texture(uGPic').length - 1, 2, 'a point reads its picture twice');
  assert.equal(sh.fragmentShader.split('texture2D(uGMap').length - 1, 1);
  // before the pictures have come (and with none at all) it is the colours alone: nothing is read
  assert.ok(u.uGOn.value === 0 && u.uGPic.value === null);
  // the map: a ground a cell, on the level and on a steep side, as the Sim's world has them (the picture a ground
  // wears: its own, or the one its look names: Hope's turf wears the meadow's long grass)
  const G = islandGround(W), map = u.uGMap.value, PIC = GROUNDS.map((k, i) => (LOOK.grounds[k].pic ? GROUNDS.indexOf(LOOK.grounds[k].pic) : i));
  assert.ok(PIC.every(i => i >= 0) && PIC[GROUNDS.indexOf('turf')] === GROUNDS.indexOf('meadow'));
  assert.ok(map.isDataTexture && map.image.width === n && map.image.height === n && map.format === THREE.RGFormat && map.magFilter === THREE.NearestFilter && !map.generateMipmaps);
  for (let c = 0; c < n * n; c += 997) assert.ok(map.image.data[c * 2] === PIC[G.flat[c]] && map.image.data[c * 2 + 1] === PIC[G.steep[c]]);
  assert.ok(u.uGBox.value.x === half && u.uGBox.value.y === cell && u.uGBox.value.z === n);
  // a painted look dresses the land with the wind's waves (client/game.js): over the pictures, not in their place
  const dressed = new THREE.MeshStandardMaterial({ vertexColors: true });
  dressed.onBeforeCompile = m.onBeforeCompile;
  dressed.customProgramCacheKey = m.customProgramCacheKey;
  dressLand(dressed, LOOKS.high.paint.grass);
  const both = word(dressed);
  assert.ok(both.fragmentShader.includes('uGPic') && both.fragmentShader.includes('uLookTime') && both.uniforms.uGMap === u.uGMap && dressed.customProgramCacheKey() === 'paint-landisland-ground');
  // the old map's land is dressed as it was
  const old = new THREE.MeshStandardMaterial({ vertexColors: true });
  dressLand(old, LOOKS.high.paint.grass);
  assert.ok(old.customProgramCacheKey() === 'paint-land' && !word(old).fragmentShader.includes('uGPic'));
});

test('the file of pictures, if it is there, is the one the page takes: the game\'s grounds in its order, one under another', () => {
  const dir = new URL('../assets/tex/', import.meta.url);
  if (!fs.existsSync(new URL('island-ground.json', dir))) return 'no file yet: the ground is its colours alone';
  const info = JSON.parse(fs.readFileSync(new URL('island-ground.json', dir), 'utf8'));
  assert.deepEqual(info.layers, GROUNDS);
  assert.ok(info.size % 16 === 0 && info.size >= 256 && info.size <= 1024 && info.metres > 1 && info.metres < 40);
  for (const k of GROUNDS) assert.ok(Array.isArray(info.mean[k]) && info.mean[k].length === 3 && info.mean[k].every(v => v > 4 && v <= 255), `the mean colour of ${k}`);
  // the picture's size, from the JPEG's own head (its frame's marker: FF C0..C2, then the height and the width)
  const b = fs.readFileSync(new URL('island-ground.jpg', dir));
  let at = 2, size = null;
  while (at < b.length && !size) {
    const mark = b[at + 1], len = b.readUInt16BE(at + 2);
    if (mark >= 0xc0 && mark <= 0xc2) size = [b.readUInt16BE(at + 7), b.readUInt16BE(at + 5)];
    at += 2 + len;
  }
  assert.deepEqual(size, [info.size, info.size * GROUNDS.length], 'the picture is not the grounds one under another');
  assert.ok(info.size * GROUNDS.length <= 16384, 'taller than a browser\'s canvas may be');
  return `${GROUNDS.length} grounds of ${info.size} px, ${info.metres} m each, ${Math.round(b.length / 1024)} KB` + (info.standin.length ? `; not come yet: ${info.standin.join(', ')}` : '');
});

const only = process.argv[2];
let failed = 0;
for (const t of tests) {
  if (only && !t.name.includes(only)) continue;
  try {
    const note = t.fn();
    console.log(`  ok  ${t.name}${note ? `\n      (${note})` : ''}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${t.name}\n      ${e.message}`);
  }
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
