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
assert.ok(mapName({}) === 'island' && mapName({ MAP: 'island' }) === 'island' && mapName({ MAP: 'x' }) === 'island' && mapName({ MAP: 'world' }) === 'world');
assert.ok(page('k', {}).includes('data-map="island"') && page('k', { MAP: 'world' }).includes('data-map="world"') && !page('k', {}).includes('__MAP__'));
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
const town = W.sites.find(s => s.key === 'hope'), out = Math.hypot(h.x - town.x, h.z - town.z);
assert.ok(W.island && sim.quests.now?.id === 'hope' && out > 200, `the page did not build the island, or a new heroine is not out of the town on her first task (${out.toFixed(0)} m)`);
assert.ok(!document.getElementById('quest').hidden, 'her task is not on the screen');
console.log(`  ok  the game is built on the island: ${scene.children.length} things on the stage; a new heroine stands ${out.toFixed(0)} m out of ${W.start.name}, her task on the screen`);
Object.assign(h, { x: W.start.x, z: W.start.z, y: W.groundAt(W.start.x, W.start.z), yaw: W.start.yaw }); // (the rest is looked at from the start, in the town)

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
// (the lakes: things of the scene of their own, a square of the map each, so that those past the haze are not drawn;
// the big lake's water at its level over its middle)
const fresh = scene.children.filter(o => o.isMesh && o.name === 'island-water' && o.material.transparent), big = W.island.lakes.find(l => l.area > 1e6);
assert.ok(fresh.length >= 5 && fresh.every(m => m.geometry.index.count > 0 && m.geometry.boundingSphere), `the lakes: ${fresh.length} pieces`);
assert.ok(big && fresh.some(m => {
  const p = m.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - big.x, p.getZ(i) - big.z) < 300 && Math.abs(p.getY(i) - big.level) < 0.01) return true;
  return false;
}) && big.level - W.groundAt(big.x, big.z) > 2, 'the big lake\'s water does not lie at its level over its middle');
console.log(`  ok  the far land (${far.length} pieces, ${Math.round(tris / 1000)} thousand triangles, up to ${top.toFixed(0)} m), the sea, the lakes (${fresh.length} pieces, ${big.name} among them) are on the stage`);

// the roads: their surfaces in squares of the map (each a thing of the scene far-cull.js may hide), three materials in all;
// the Tract's surface lies a hand over its bed all along; every bridge has its slab and parapets
{
  const things = scene.children.filter(o => o.isMesh && o.name.startsWith('island-road-')), kinds = new Set(things.map(o => o.name)), mats = new Set(things.map(o => o.material));
  assert.ok(things.length > 100 && kinds.size === 3 && mats.size === 3, `the roads: ${things.length} things of ${kinds.size} kinds, ${mats.size} materials`);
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
  // (a box is 12 triangles: each stretch of a deck is a slab and two parapets)
  const boxes = things.filter(o => o.name === 'island-road-solid').reduce((n, o) => n + o.geometry.index.count / 36, 0);
  assert.ok(W.decks.length >= 3 && boxes > 3 * W.decks.reduce((n, d) => n + d.i1 - d.i0, 0), `only ${boxes} boxes for the bridges`);
  console.log(`  ok  the roads are on the stage: ${things.length} pieces, ${Math.round(roadTris / 1000)} thousand triangles; ${W.decks.length} bridges`);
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

// the places: every town, village and camp of the Sim's has its board on its posts on the stage from the first
// frame (two materials in all); its houses are things of the zone's kits (checked below); the dungeons' six doors,
// the ways back and the Warsaw stone are drawn as portals; the dungeons themselves are on the stage
{
  const ISLE_SITES = (await import('../shared/config/island.js')).ISLE.sites;
  const posts = scene.children.filter(o => o.isMesh && o.name === 'island-place'), boards = scene.children.filter(o => o.name === 'island-place-board');
  assert.ok(W.sites.length === W.island.places.filter(q => ISLE_SITES.kinds[q.kind]).length && posts.length === W.sites.length && boards.length === W.sites.length, `${posts.length} places' posts, ${boards.length} boards on the stage for ${W.sites.length} places`);
  assert.ok(new Set(posts.map(o => o.material)).size === 1 && new Set(boards.map(o => o.material)).size === 1 && boards[0].material.map, 'the boards are not drawn with two materials');
  W.sites.forEach((s, k) => {
    const pp = posts[k].geometry.attributes.position, box = new THREE.Box3().setFromBufferAttribute(pp);
    assert.ok(pp.count / 3 === 20 && box.min.y < W.groundAt(s.sign.x, s.sign.z) && Math.hypot((box.min.x + box.max.x) / 2 - s.sign.x, (box.min.z + box.max.z) / 2 - s.sign.z) < 0.1, `${s.name}: its board's posts are not by its road`);
    const bp = boards[k].geometry.attributes.position, mid = new THREE.Box3().setFromBufferAttribute(bp).getCenter(new THREE.Vector3());
    assert.ok(bp.count === 12 && Math.hypot(mid.x - s.sign.x, mid.z - s.sign.z) < 0.1 && mid.y > W.groundAt(s.sign.x, s.sign.z) + 1.5, `${s.name}: its board is not by its road`);
  });
  const { ISLE } = await import('../shared/config/island.js');
  assert.ok(W.dungeons.length === 6 && W.portals.filter(q => q.id.endsWith('_in')).length === 7 && W.dungeons[0].x0 === ISLE.dens.x0, 'the island has not its six dungeons and seven ways in');
  assert.ok(sim.dungeons.rings.length === W.portals.length, 'the game does not know the island\'s rings');
  console.log(`  ok  the places are on the stage: ${boards.length} boards on their posts, two materials; six dungeons and their doors`);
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

// the zone's kits (the Sim's: W.kits), looked at from the town she walks in: one group of the scene, three materials and two a model with a picture of its
// own, all built with the game; once the models have come a square of the map is ONE far shape (and one instanced
// thing a kind with its own picture), and one instanced thing a kind when she is near: a house is drawn where its
// walls are, its eaves no wider than a wall's reach; the kits' ground and what grows round her are one material each
{
  const { KITS, HOUSES } = await import('../shared/config/kits.js'), { FLORA_KINDS, FLORA_ALIAS } = await import('../shared/island-flora.js');
  const { kits, dress, flora } = game.isle;
  assert.ok(kits && dress && flora && W.kits.list.length > 500 && scene.children.includes(kits.root) && scene.children.includes(dress.root) && scene.children.includes(flora.root), 'the kits, their ground or the flora are not on the stage');
  await kits.kit.ready;
  assert.ok(kits.ready && !kits.kit.failed && kits.kit.info, 'the kit\'s models did not come');
  for (const kind in KITS.things) assert.ok(kits.kit.shapes.has(kind), `no model of a thing of the kits: ${kind}`);
  for (const kind in HOUSES) assert.ok(kits.kit.shapes.get(kind)?.far, `a house has no far look: ${kind}`);
  for (const kind of FLORA_KINDS) assert.ok(kits.kit.shapes.has(FLORA_ALIAS[kind] || kind), `no model of a plant: ${kind}`);
  // (the seeds: one tiny thing of every model, drawn from the frame the models came)
  assert.ok(kits.seeds.length >= kits.kit.shapes.size && kits.seeds.every(o => o.frustumCulled === false && o.parent === kits.root), 'the kit\'s models are not all drawn once as the game begins');
  const keys = new Set([kits.mats.near, kits.mats.far, ...[...kits.own.values()].flatMap(m => [m.near, m.far]), flora.mat, dress.mat].map(m => m.customProgramCacheKey()));
  assert.ok(keys.size === 6 && kits.own.size >= 4, `the kits are drawn with ${keys.size} kinds of shader`);
  // the squares round the town are made, a step a frame
  // (a square at the very edge of the kits' reach, met as the camera came and left behind it, waits there unmade)
  const made = () => kits.blocks.size > 0 && Math.hypot(camera.position.x - h.x, camera.position.z - h.z) < 30 && [...kits.blocks.values()].every(q => (q.far || q.by > kits.farR - KITS.cell) && (q.by > kits.nearR || q.near));
  for (let i = 0; i < 900 && !made(); i++) t = await runFrames(1, 16, t);
  assert.ok(made(), `the kits' squares round her are not made (${kits.blocks.size} squares, the camera ${Math.hypot(camera.position.x - h.x, camera.position.z - h.z).toFixed(0)} m from her)`);
  const B = KITS.cell, mat = new THREE.Matrix4(), at = new THREE.Vector3(), quat = new THREE.Quaternion(), size = new THREE.Vector3();
  let seen = 0, calls = 0, tris = 0;
  for (const q of kits.blocks.values()) {
    if (!q.far && q.by > kits.farR - B) continue; // (a square at the edge of the reach, left behind unmade)
    assert.ok(q.far && q.far.filter(o => !o.isInstancedMesh).length <= 1 && q.far.every(o => o.material === kits.mats.far || o.isInstancedMesh), 'a square of the kits is more than one far shape');
    for (const o of q.far) if (o.visible) (calls++, (tris += ((o.geometry.index.count / 3) * (o.isInstancedMesh ? o.count : 1))));
    for (const o of q.near || []) if (o.visible) (calls++, (tris += (o.geometry.index.count / 3) * o.count));
  }
  for (const hs of town.houses) {
    const q = kits.blocks.get(Math.floor(hs.x / B) * 4096 + Math.floor(hs.z / B)), S = kits.kit.shapes.get(hs.kind);
    assert.ok(q && q.near, `${hs.kind}: its square is not made near her`);
    const im = q.near.find(o => o.geometry === S.near);
    let found = false;
    for (let i = 0; im && i < im.count && !found; i++) {
      im.getMatrixAt(i, mat);
      mat.decompose(at, quat, size);
      if (Math.hypot(at.x - hs.x, at.z - hs.z) > 1e-3) continue;
      // (it stands on the ground under its walls, turned as its walls are, as big; its eaves reach no further than 1.6 m past them)
      const box = S.near.boundingBox || (S.near.computeBoundingBox(), S.near.boundingBox), c0 = new THREE.Vector3(box.min.x, 0, box.min.z).applyMatrix4(mat), c1 = new THREE.Vector3(box.max.x, 0, box.max.z).applyMatrix4(mat);
      const x0 = Math.min(c0.x, c1.x), x1 = Math.max(c0.x, c1.x), z0 = Math.min(c0.z, c1.z), z1 = Math.max(c0.z, c1.z);
      found = Math.abs(size.x - hs.s) < 1e-3 && at.y > W.groundAt(hs.x, hs.z) - 0.5 && at.y < W.groundAt(hs.x, hs.z) + 1.5 && x0 <= hs.box[0] + 0.05 && x1 >= hs.box[2] - 0.05 && z0 <= hs.box[1] + 0.05 && z1 >= hs.box[3] - 0.05 && x0 > hs.box[0] - 1.6 && x1 < hs.box[2] + 1.6 && z0 > hs.box[1] - 1.6 && z1 < hs.box[3] + 1.6;
      assert.ok(found, `${hs.kind}: drawn from ${x0.toFixed(1)}, ${z0.toFixed(1)} to ${x1.toFixed(1)}, ${z1.toFixed(1)}, its walls from ${hs.box.map(v => v.toFixed(1))}`);
    }
    assert.ok(found, `${hs.kind}: a house of the town is not drawn where its walls are`);
    seen++;
  }
  // the kits' ground: a mesh a square, its triangles over the land; what grows: one instanced thing a kind, plants round her
  const patches = dress.root.children.filter(o => o.isMesh && o.geometry.index && o.geometry.index.count > 0);
  assert.ok(patches.length >= 1 && patches.every(o => o.material === dress.mat) && dress.mat.transparent && !dress.mat.depthWrite, 'the kits\' ground is not drawn');
  assert.ok(flora.root.children.length === FLORA_KINDS.length && flora.root.children.every(o => o.isInstancedMesh && o.material === flora.mat && o.frustumCulled === false), 'the flora is not one thing a kind');
  assert.ok(flora.count > 300 && flora.count < FLORA_KINDS.length * 7000, `${flora.count} plants round her`);
  console.log(`  ok  the zone's kits are on the stage: ${kits.kit.shapes.size} models, ${kits.blocks.size} squares round her (${calls} things drawn, ${Math.round(tris / 1000)} thousand triangles), ${seen} houses of ${town.name} where their walls are; ${patches.length} squares of trodden ground, ${flora.count} plants round her`);
}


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
// crowns and the leaves on the ground; the haze comes near; none of them on the road
{
  const deep = (T, i) => i > 400 && i < T.pts.length - 31 && W.forest.depth(T.pts[i][0], T.pts[i][1]) === 1 && W.forest.depth(T.pts[i + 30][0], T.pts[i + 30][1]) === 1;
  const { forest, trees } = game, T = W.roads.find(r => r.kind === 'tract' && r.pts.some((_, i) => deep(r, i))), deepAt = T.pts.findIndex((_, i) => deep(T, i)) + 15, [fx, fz] = T.pts[deepAt];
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
  const golds = b => b.trees.filter(tr => tr.kind === 'gold'), clusters = b => trees.clustersOf('gold', golds(b)); // (a forest's tree: its clusters of leaves, two more at the forest's edge)
  assert.ok(whole.every(b => b.kinds.some(k => k.kind === 'gold' && k.crowns.count === clusters(b) && k.crowns.count >= k.trunks.count * 3)) && whole.some(b => b.floor && b.floor.count > 200), 'a block near her has no crowns, or no block has leaves on the ground');
  // (every tree of a block near her is also its far tree, a crown and a stem, which comes in where the near one goes out: client/trees.js)
  assert.ok(whole.every(b => b.far.visible && b.part.im.count === b.trees.length * 2 && b.part.im.material === trees.farNear), 'a block near her does not draw its far trees');
  assert.ok(forest.deep > 0.98 && scene.fog.far < 260, `deep in the forest: ${forest.deep.toFixed(2)}, the haze ends at ${scene.fog.far.toFixed(0)} m`);
  console.log(`  ok  on the Tract (${T.id}) in the forest: ${whole.length} blocks of trees whole (${drawn} trunks, all the Sim's, none on the road), leaves on the ground, the haze at ${scene.fog.far.toFixed(0)} m`);
  Object.assign(h, { x: W.start.x, z: W.start.z, y: W.surfaceAt(W.start.x, W.start.z), vx: 0, vz: 0 });
  t = await runFrames(300, 16, t);
}

// the talk of Hope, played as a scene (client/talk-scene.js): the elder stands in the village, in the scene since the
// game began; she walks up to him and the scene begins: the bars come in, the HUD's lines go, her keys are not sent to
// the Sim; the camera shows the two of them, then cuts to the one who speaks on each line (Enter), never from inside a
// wall; Esc ends it: the bars go and the camera comes back behind her, and her keys are hers again. Nothing is drawn in
// the scene's frames that was not on the stage before it (no new material: no shader built mid-game)
{
  const { talk, npcs, cam } = game, { npcAt } = await import('../shared/quests.js'), { FILM } = await import('../client/talk-scene.js');
  const { HERO } = await import('../shared/config/core.js'), { CAM } = await import('../client/camera.js'), { freeSpot } = await import('../shared/map.js');
  const n = npcAt(W, 'elder'), elder = npcs.people.elder, $ = id => document.getElementById(id);
  assert.ok(n && elder && elder.root.parent === scene && elder.root.visible && Math.hypot(elder.root.position.x - n.x, elder.root.position.z - n.z) < 1e-6, 'the elder is not on the stage at his spot');
  elder.root.traverse(o => o.isMesh && assert.ok(!o.frustumCulled, 'a part of the elder is culled: it would first be drawn when the camera turns to it'));
  assert.ok(elder.now === 'idle' && sim.quests.now?.id === 'hope', 'the elder does not stand idle, or her first task is over before she came to him');
  // she walks up to him from 14 m off, along the way he faces (open ground: his village's road)
  const by = freeSpot(W, n.x + Math.sin(n.yaw) * 14, n.z + Math.cos(n.yaw) * 14, HERO.r, n.y, 4);
  Object.assign(h, { x: by.x, z: by.z, y: W.surfaceAt(by.x, by.z), vx: 0, vz: 0, vy: 0, inCar: false, air: false });
  cam.yaw = Math.atan2(n.x - by.x, n.z - by.z); // (W: away from the camera, towards him)
  input.locked = true;
  input.held.add('KeyW');
  for (let i = 0; i < 300 && !talk.on; i++) t = await runFrames(1, 1000 / 60, t);
  assert.ok(talk.on && sim.quests.now?.id === 'wolves', 'walking up to the elder did not end her task and begin the talk');
  const mats = new Set();
  scene.traverse(o => o.material && [].concat(o.material).forEach(m => mats.add(m)));
  const newMats = () => {
    let news = 0;
    scene.traverseVisible(o => o.material && [].concat(o.material).forEach(m => !mats.has(m) && news++));
    return news;
  };
  // her keys are not sent: W is still held, Space pressed; she stops, does not jump, and the Sim steps on
  const was = { x: h.x, z: h.z, tick: sim.tick };
  input.pressed.add('Space');
  t = await runFrames(Math.ceil(FILM.in * 60) + 6, 1000 / 60, t);
  assert.ok(sim.tick > was.tick + FILM.in * 55 && Math.hypot(h.x - was.x, h.z - was.z) < 1 && !h.air, `in the scene she moved ${Math.hypot(h.x - was.x, h.z - was.z).toFixed(2)} m on her keys, or jumped`);
  assert.ok(!$('barTop').hidden && !$('barBottom').hidden && $('barTop').style.transform === 'scaleY(1)' && document.body.dataset.scene === '1', 'the bars are not in, or the HUD\'s lines are not hidden');
  // the camera on the two of them, then on the one who speaks; out of the walls; the line and its speaker at the bottom
  const head = (p, up) => new THREE.Vector3(p.x, p.y + up, p.z), herHead = () => head(h, 1.5), hisHead = head(n, 1.65);
  const seen = p => {
    camera.updateMatrixWorld();
    const q = p.clone().project(camera);
    return Math.abs(q.x) < 0.95 && Math.abs(q.y) < 0.95 && q.z < 1;
  };
  const shots = [];
  for (let i = 0; i < talk.lines.length; i++) {
    if (i) talk.key('Enter', false);
    t = await runFrames(2, 1000 / 60, t);
    const L = talk.lines[talk.i], at = camera.position, nearHim = at.distanceTo(hisHead) < at.distanceTo(herHead());
    assert.ok(talk.i === i && $('talk').innerHTML.includes(L.text) && $('talk').innerHTML.includes(L.name) && !$('talk').hidden, `the line ${i} is not on the screen`);
    assert.ok(seen(L.who === 'her' ? herHead() : hisHead), `the line ${i}: the one who speaks (${L.who}) is not in the picture`);
    assert.ok(i === 0 ? seen(herHead()) && seen(hisHead) : L.who === 'her' ? nearHim : !nearHim, `the line ${i}: the camera is not over the shoulder of the one who listens`);
    assert.ok(!W.col.blocked(at.x, at.z, true, at.y) && at.y > W.surfaceAt(at.x, at.z) + CAM.floor - 0.01, `the line ${i}: the camera stands in a wall or under the ground`);
    shots.push(`${L.who}:${talk.shot}`);
    if (i === talk.lines.length - 2) break; // (the last line is left: Esc ends the talk before it)
  }
  assert.ok(Math.abs(Math.atan2(Math.sin(elder.root.rotation.y - Math.atan2(h.x - n.x, h.z - n.z)), Math.cos(elder.root.rotation.y - Math.atan2(h.x - n.x, h.z - n.z)))) < 0.1, 'the elder does not face her');
  assert.equal(newMats(), 0, 'something was drawn in the scene that was not on the stage before it');
  talk.key('Escape', false);
  t = await runFrames(Math.ceil(FILM.out * 60) + 6, 1000 / 60, t);
  assert.ok(!talk.on && talk.phase === '' && $('barTop').hidden && $('barBottom').hidden && $('talk').hidden && !('scene' in document.body.dataset), 'Esc did not end the talk: the bars, the line or the hidden HUD stay');
  const back = camera.position, behind = Math.sin(h.yaw) * (back.x - h.x) + Math.cos(h.yaw) * (back.z - h.z);
  assert.ok(Math.abs(Math.atan2(Math.sin(cam.yaw - h.yaw), Math.cos(cam.yaw - h.yaw))) < 0.01 && behind < -2, `the camera did not come back behind her (${behind.toFixed(1)} m along her look)`);
  assert.equal(newMats(), 0, 'something was drawn as the talk ended that was not on the stage before it');
  // her keys are hers again (and the Space pressed in the scene was not kept for after it)
  const at = { x: h.x, z: h.z };
  input.held.delete('KeyW');
  input.held.add('KeyS');
  t = await runFrames(30, 1000 / 60, t);
  input.held.delete('KeyS');
  assert.ok(Math.hypot(h.x - at.x, h.z - at.z) > 1 && !h.air, 'after the talk her keys do not move her, or the jump pressed in it was done');
  console.log(`  ok  the talk of Hope as a scene: the elder at his spot, never culled; walked up to, the bars come in, her keys held; the shots ${shots.join(' ')}; Esc: the camera back behind her; nothing new drawn`);
}

// the map of the world opens, the frames go on with it
assert.doesNotThrow(() => game.worldMap.update(sim, true, 0.1, false));
await runFrames(30, 1000 / 60, t);
console.log('  ok  the world\'s map opens over the island');
console.log('\nall passed');
process.exit(0);
