// The page's own code on the island, run in Node:  node tools/island-page-test.js
// As tools/page-test.js runs the game the page runs on a stand-in for the browser (tools/lib/page.js), on the old map,
// this runs it on the island: the page is told the map's name as its server tells it (<body data-map>), builds the
// island's scene (the land round her, the far land, the water) and plays: she walks, takes her car, drives.
// It checks that nothing throws and that the picture follows the Sim. How it LOOKS is for the headless pictures.
import assert from 'node:assert/strict';
import { frames, runFrames } from './lib/page.js';

document.body.dataset.map = 'island';
const THREE = await import('three');
const { startGame } = await import('../client/game.js');
const { Hud } = await import('../client/hud.js');
const { page, mapName } = await import('../serve.js');

// the server's word: the old world unless it is started with MAP=island, and the page carries it
assert.ok(mapName({}) === 'world' && mapName({ MAP: 'island' }) === 'island' && mapName({ MAP: 'x' }) === 'world');
assert.ok(page('k', {}).includes('data-map="world"') && page('k', { MAP: 'island' }).includes('data-map="island"') && !page('k', {}).includes('__MAP__'));
console.log('  ok  the server names the map, and the page carries its name');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9cc3e6);
scene.fog = new THREE.Fog(0x9cc3e6, 230, 880);
const camera = new THREE.PerspectiveCamera(62, 4 / 3, 0.1, 1500);
const sun = new THREE.DirectionalLight(0xffffff, 2);
scene.add(sun, sun.target);
let drawn = 0;
const renderer = {
  shadowMap: {}, properties: { get: () => ({}) }, capabilities: { getMaxAnisotropy: () => 1 },
  setPixelRatio() {}, setSize() {}, getContext: () => null, render: () => void drawn++,
};
const canvas = document.getElementById('view'), hud = new Hud();
const starting = startGame({ renderer, scene, camera, sun }, canvas, hud);
let game = null, t = 0;
starting.then(g => (game = g));
for (let i = 0; i < 400 && !game; i++) t = await runFrames(1, 16, t);
await starting;
assert.ok(game && frames.length === 1, 'the game did not start its frames');
const { sim, input } = game, W = sim.world, h = sim.hero;
assert.ok(W.island && h.x === W.start.x && h.z === W.start.z, 'the page did not build the island, or she is not at its start');
console.log(`  ok  the game is built on the island: ${scene.children.length} things on the stage, she stands in ${W.start.name}`);

// the island's own things: the far land in pieces and the sea, in one group far-cull.js leaves alone
const isle = scene.children.find(o => o.isGroup && o.children.some(c => c.material && c.material.customProgramCacheKey && c.material.customProgramCacheKey() === 'island-far'));
assert.ok(isle, 'the far land is not on the stage');
const far = isle.children.filter(c => c.material.vertexColors), water = isle.children.filter(c => !c.material.vertexColors);
let tris = 0, top = -Infinity;
for (const m of far) {
  tris += m.geometry.index.count / 3;
  const p = m.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i));
}
assert.ok(far.length >= 8 && tris > 100000 && top > 500, `the far land: ${far.length} pieces, ${tris} triangles, its top at ${top.toFixed(0)} m`);
assert.ok(water.length === 1 && water[0].geometry.index.count > 1000 && water[0].material.transparent && water[0].frustumCulled === false, 'the sea is not there');
// (the lakes and the rivers: things of the scene of their own, a square of the map each, so that those past the haze are not drawn)
const fresh = scene.children.filter(o => o.isMesh && o.name === 'island-water' && o.material.transparent);
assert.ok(fresh.length > 40 && fresh.every(m => m.geometry.index.count > 0 && m.geometry.boundingSphere), `the lakes and the rivers: ${fresh.length} pieces`);
console.log(`  ok  the far land (${far.length} pieces, ${Math.round(tris / 1000)} thousand triangles, up to ${top.toFixed(0)} m), the sea, the lakes and the rivers (${fresh.length} pieces) are on the stage`);

// the roads: their surfaces in squares of the map (each a thing of the scene far-cull.js may hide), four materials in all;
// the Tract's surface lies a hand over its bed all along; every bridge has its slab, every tunnel's mouth its portal
{
  const things = scene.children.filter(o => o.isMesh && o.name.startsWith('island-road-')), kinds = new Set(things.map(o => o.name)), mats = new Set(things.map(o => o.material));
  assert.ok(things.length > 150 && kinds.size === 4 && mats.size === 4, `the roads: ${things.length} things of ${kinds.size} kinds, ${mats.size} materials`);
  assert.ok(things.every(o => o.frustumCulled && o.material.fog !== false && o.geometry.boundingSphere && o.geometry.boundingSphere.radius < 1100 && o.geometry.index.count > 0), 'a piece of road far-cull.js could not hide, or an empty one');
  let roadTris = 0, low = Infinity, high = -Infinity;
  const T = W.roads.find(r => r.id === 'tract'), near = (x, z) => T.pts.some((p, i) => !T.deck[i] && Math.abs(p[0] - x) < 0.01 && Math.abs(p[1] - z) < 0.01);
  for (const o of things) {
    roadTris += o.geometry.index.count / 3;
    if (o.name !== 'island-road-asphalt') continue;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (!near(p.getX(i), p.getZ(i))) continue;
      const over = p.getY(i) - W.groundAt(p.getX(i), p.getZ(i));
      (low = Math.min(low, over)), (high = Math.max(high, over));
    }
  }
  assert.ok(low > 0.03 && high < 0.15, `the Tract's surface lies ${low.toFixed(3)} to ${high.toFixed(3)} m over its bed`);
  // (a box is 12 triangles: each stretch of a deck is a slab and two parapets, each mouth a portal of 6 boxes and its rocks)
  const boxes = things.filter(o => o.name === 'island-road-solid').reduce((n, o) => n + o.geometry.index.count / 36, 0);
  assert.ok(W.decks.length > 20 && W.tunnels.length === 4 && boxes > 3 * W.decks.reduce((n, d) => n + d.i1 - d.i0, 0) + 8 * 20, `only ${boxes} boxes for the bridges and the mouths`);
  console.log(`  ok  the roads are on the stage: ${things.length} pieces, ${Math.round(roadTris / 1000)} thousand triangles; ${W.decks.length} bridges, ${2 * W.tunnels.length} shut mouths`);
}

// МИД's spire: a thing of the scene of its own, always drawn; as tall as the map says and no wider than its wall; it glows more by night
{
  const { ISLE } = await import('../shared/config/island.js'), { buildSpire } = await import('../client/island-spire.js');
  const spire = scene.children.find(o => o.name === 'island-spire');
  assert.ok(spire && spire.children.length === 2, 'the spire is not on the stage');
  const [tower, halo] = spire.children, p = tower.geometry.attributes.position, glow = tower.geometry.attributes.glow, S = ISLE.spire;
  let high = -Infinity, low = Infinity, wide = 0, lit = 0;
  for (let i = 0; i < p.count; i++) {
    high = Math.max(high, p.getY(i)), low = Math.min(low, p.getY(i)), wide = Math.max(wide, Math.hypot(p.getX(i) - S.x, p.getZ(i) - S.z));
    if (glow.getX(i) + glow.getY(i) + glow.getZ(i) > 0) lit++;
  }
  assert.ok(Math.abs(high - S.top) < 1 && low < W.groundAt(S.x, S.z) - 5 && wide <= S.r + 0.5, `the spire: from ${low.toFixed(0)} to ${high.toFixed(0)} m, ${wide.toFixed(0)} m wide`);
  assert.ok(p.count / 3 > 300 && p.count / 3 < 6000 && lit > 30 && !tower.geometry.index, `the spire: ${p.count / 3} triangles, ${lit} points of glow`);
  assert.ok(tower.frustumCulled === false && halo.frustumCulled === false && halo.material.fog === false && tower.material.customProgramCacheKey() === 'island-spire' && !tower.castShadow);
  assert.ok(halo.material.uniforms.uGlow.value > 0 && Math.abs(halo.position.x - S.x) < 30 && halo.position.y > high - 400);
  const one = buildSpire(new THREE.Scene(), W);
  one.update(0, 0);
  const day = one.glow.value;
  one.update(0, 1);
  assert.ok(one.glow.value > day * 2, 'the spire does not glow more by night');
  console.log(`  ok  МИД's spire is on the stage: ${p.count / 3} triangles, ${low.toFixed(0)} to ${high.toFixed(0)} m, its glow ${day.toFixed(2)} by day and ${one.glow.value.toFixed(2)} by night`);
}

// the places: every town, village and camp of the Sim's has its houses, its yard and its board on the stage from the
// first frame (three materials in all); a house is drawn where its wall is; the dungeons' six doors, the ways back and
// the Warsaw stone are drawn as portals; the dungeons themselves are on the stage
{
  const solids = scene.children.filter(o => o.isMesh && o.name === 'island-place'), yards = scene.children.filter(o => o.name === 'island-place-yard'), boards = scene.children.filter(o => o.name === 'island-place-board');
  assert.ok(W.sites.length === 18 && solids.length === W.sites.length && yards.length === W.sites.length && boards.length === W.sites.length, `${solids.length} places' houses, ${yards.length} yards, ${boards.length} boards on the stage for ${W.sites.length} places`);
  assert.ok(new Set(solids.map(o => o.material)).size === 1 && new Set(yards.map(o => o.material)).size === 1 && new Set(boards.map(o => o.material)).size === 1 && boards[0].material.map, 'the places are not drawn with three materials');
  W.sites.forEach((s, k) => {
    const p = solids[k].geometry.attributes.position, box = new THREE.Box3().setFromBufferAttribute(p);
    for (const b of s.houses) {
      // (a corner of its walls' top is a point of the shape; nothing of the house is drawn wider than its eaves)
      let corner = false;
      for (let i = 0; i < p.count && !corner; i++) corner = Math.abs(p.getX(i) - (b.x - b.w / 2)) < 1e-3 && Math.abs(p.getZ(i) - (b.z - b.d / 2)) < 1e-3 && Math.abs(p.getY(i) - (s.y + b.h)) < 1e-3;
      assert.ok(corner, `${s.name}: a house is not drawn where its wall is`);
    }
    assert.ok(box.min.y < s.y && box.max.y < s.y + 9 && Math.hypot(yards[k].position.x - s.x, yards[k].position.z - s.z) < 1e-6 && yards[k].position.y > s.y && yards[k].position.y < s.y + 0.2, `${s.name}: its houses or its yard are not on its lot`);
    const bp = boards[k].geometry.attributes.position, mid = new THREE.Box3().setFromBufferAttribute(bp).getCenter(new THREE.Vector3());
    assert.ok(bp.count === 12 && Math.hypot(mid.x - s.sign.x, mid.z - s.sign.z) < 0.1 && mid.y > W.groundAt(s.sign.x, s.sign.z) + 1.5, `${s.name}: its board is not by its road`);
  });
  const { ISLE } = await import('../shared/config/island.js');
  assert.ok(W.dungeons.length === 6 && W.portals.filter(q => q.id.endsWith('_in')).length === 7 && W.dungeons[0].x0 === ISLE.dens.x0, 'the island has not its six dungeons and seven ways in');
  assert.ok(sim.dungeons.rings.length === W.portals.length, 'the game does not know the island\'s rings');
  console.log(`  ok  the places are on the stage: ${solids.length} places' houses (${solids.reduce((n, o) => n + o.geometry.attributes.position.count / 3, 0)} triangles), yards and boards, three materials; six dungeons and their doors`);
}

// the island's haze: worded into the fog's chunks before any shader is built (the page did it as it began), over a look's own haze too;
// the far land takes the same chunk as the land round her (no haze of its own: no seam between the two)
{
  const { islandHaze, HAZE } = await import('../client/island-haze.js'), { lookShaders } = await import('../client/atmosphere.js'), { LOOKS } = await import('../client/look.js');
  const C = THREE.ShaderChunk;
  assert.ok(C.fog_fragment.includes('hazeBare') && C.fog_fragment.includes('vHazeY') && C.fog_vertex.includes('vHazeY = dot( viewMatrix[ 1 ].xyz, mvPosition.xyz ) + cameraPosition.y;') && C.fog_pars_vertex.includes('vHazeY') && C.fog_pars_fragment.includes('vHazeY'), 'the page did not word the island\'s haze');
  assert.ok(C.fog_fragment.indexOf('hazeBare') < C.fog_fragment.indexOf('fogFactor') && C.fog_fragment.lastIndexOf('hazeClear') > C.fog_fragment.lastIndexOf('fogFactor') && C.fog_fragment.trim().endsWith('#endif'));
  for (const key of Object.keys(LOOKS)) {
    const fresh = await import('../vendor/three.module.js?fresh=' + key).catch(() => null), chunks = { ...(fresh ? fresh.ShaderChunk : {}) };
    if (!fresh) break;
    lookShaders(LOOKS[key], chunks);
    islandHaze(chunks);
    assert.ok(chunks.fog_fragment.includes('hazeClear') && chunks.fog_fragment.split('#ifdef USE_FOG').length === 2, `the look ${key}: the island's haze is not worded over its own`);
  }
  const farMat = far[0].material, sh = { uniforms: {}, vertexShader: '#include <common>\n#include <fog_vertex>', fragmentShader: '#include <common>\nvoid main() {\n#include <fog_fragment>\n}' };
  farMat.onBeforeCompile(sh);
  assert.ok(sh.fragmentShader.includes('#include <fog_fragment>') && sh.fragmentShader.includes('discard') && HAZE.low[0] < HAZE.low[1], 'the far land has a haze of its own');
  console.log('  ok  the island\'s haze is worded into every shader\'s fog before the first frame, over each look\'s own; the far land takes it as the land does');
}

// paused she stands; playing she walks, and the land is loaded round her
t = await runFrames(5, 16, t);
assert.equal(sim.tick, 0);
input.locked = true;
const was = { x: h.x, z: h.z };
input.held.add('KeyW');
t = await runFrames(120, 1000 / 60, t);
input.held.delete('KeyW');
assert.ok(sim.tick > 100 && Math.hypot(h.x - was.x, h.z - was.z) > 5, `playing with W held, the Sim made ${sim.tick} steps in 120 frames and she moved ${Math.hypot(h.x - was.x, h.z - was.z).toFixed(1)} m`);
assert.ok(Math.abs(h.y - W.groundAt(h.x, h.z)) < 0.01 || h.air, 'she is not on the island\'s ground');
assert.ok(scene.children.filter(o => o.isMesh && o.geometry.attributes.color && o.geometry.attributes.position.count === 65 * 65).length >= 20, 'the land round her is not loaded');
console.log(`  ok  playing, the Sim steps and the land round her is loaded (she moved ${Math.hypot(h.x - was.x, h.z - was.z).toFixed(1)} m)`);

// into her car (F) and off: the car is drawn where the Sim has it
Object.assign(h, { x: sim.car.x + 1.6, z: sim.car.z, y: sim.car.y });
input.pressed.add('KeyF');
t = await runFrames(2, 1000 / 60, t);
assert.ok(h.inCar, 'F did not take her into her car');
input.held.add('KeyW');
t = await runFrames(180, 1000 / 60, t);
input.held.delete('KeyW');
const view = game.carViews.of(sim.car);
assert.ok(Math.hypot(sim.car.vx, sim.car.vz) > 10 && view && Math.hypot(view.root.position.x - sim.car.x, view.root.position.z - sim.car.z) < 2, 'her car does not drive, or is not drawn where it is');
console.log(`  ok  she takes her car and drives: ${(Math.hypot(sim.car.vx, sim.car.vz) * 3.6).toFixed(0)} km/h, drawn where the Sim has it`);

// the forest: on the Tract where it runs deep in the forest the Sim's own trees are drawn round her, whole, with their
// crowns and the leaves on the ground; the haze comes near; none of them on the road; a river's ribbon lies in its bed
{
  const { forest, trees } = game, T = W.roads.find(r => r.id === 'tract'), deepAt = T.pts.findIndex((p, i) => i > 400 && W.forest.depth(p[0], p[1]) === 1 && W.forest.depth(T.pts[i + 30][0], T.pts[i + 30][1]) === 1 && !W.riverAt(p[0], p[1], 300)) + 15, [fx, fz] = T.pts[deepAt];
  assert.ok(deepAt > 15, 'the Tract does not run deep in a forest');
  Object.assign(h, { x: fx, z: fz, y: W.surfaceAt(fx, fz), vx: 0, vz: 0, inCar: false });
  t = await runFrames(600, 16, t);
  const blocks = [...trees.blocks.values()], whole = blocks.filter(b => b.whole && b.kinds.every(k => k.trunks.visible)), drawn = whole.reduce((n, b) => n + b.kinds.reduce((m, k) => m + k.trunks.count, 0), 0);
  const m4 = new THREE.Matrix4(), at = new THREE.Vector3();
  let onRoad = 0, ghosts = 0;
  for (const b of whole)
    for (const k of b.kinds)
      for (let i = 0; i < k.trunks.count; i++) {
        k.trunks.getMatrixAt(i, m4);
        at.setFromMatrixPosition(m4);
        if (!W.roadClear(at.x, at.z, 2.9)) onRoad++;
        if (!W.trees.cell(Math.floor(at.x / W.VC), Math.floor(at.z / W.VC)).trees.some(tr => Math.hypot(tr.x - at.x, tr.z - at.z) < 0.01)) ghosts++;
      }
  assert.ok(whole.length >= 3 && drawn > 1000 && ghosts === 0 && onRoad === 0, `${whole.length} blocks of trees are drawn whole round her, ${drawn} trunks, ${ghosts} of them not the Sim's, ${onRoad} on the road`);
  assert.ok(whole.every(b => b.kinds.some(k => k.kind === 'gold' && k.crowns.count === k.trunks.count * 3)) && whole.some(b => b.floor && b.floor.count > 200), 'a block near her has no crowns, or no block has leaves on the ground');
  assert.ok(forest.deep > 0.98 && scene.fog.far < 260, `deep in the forest: ${forest.deep.toFixed(2)}, the haze ends at ${scene.fog.far.toFixed(0)} m`);
  // a river's ribbon: at its water's level, over the bed's ground in the middle, reaching into its banks
  const R = W.rivers.find(r => r.pts.length > 200), k = 150, [rx, rz] = R.pts[k], piece = fresh.find(m => {
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - rx, p.getZ(i) - rz) < R.ws[k] / 2 + 8 && Math.abs(p.getY(i) - R.wl[k]) < 0.01) return true;
    return false;
  });
  assert.ok(piece && R.wl[k] - W.groundAt(rx, rz) > 1, 'a river\'s ribbon does not lie at its water\'s level over its bed');
  console.log(`  ok  on the Tract in the forest: ${whole.length} blocks of trees whole (${drawn} trunks, all the Sim's, none on the road), leaves on the ground, the haze at ${scene.fog.far.toFixed(0)} m; a river's water lies in its bed`);
  Object.assign(h, { x: W.start.x, z: W.start.z, y: W.surfaceAt(W.start.x, W.start.z), vx: 0, vz: 0 });
  t = await runFrames(300, 16, t);
}

// the map of the world opens, the frames go on with it
assert.doesNotThrow(() => game.worldMap.update(sim, true, 0.1, false));
await runFrames(30, 1000 / 60, t);
console.log('  ok  the world\'s map opens over the island');
console.log('\nall passed');
process.exit(0);
