// The page's own code on the island, run in Node:  node tools/island-page-test.js
// As tools/page-test.js runs the game the page runs on a stand-in for the browser (tools/lib/page.js), on the old map,
// this runs it on the island: the page is told the map's name as its server tells it (<body data-map>), builds the
// island's scene (the land round her, the far land, the water) and plays: she walks, takes her car, drives.
// It checks that nothing throws and that the picture follows the Sim. How it LOOKS is for the headless pictures.
import assert from 'node:assert/strict';
import { frames, runFrames } from './lib/page.js';

document.body.dataset.map = 'island';
location.search = '?map=island'; // (a heroine past the trainee island: a new one's page would build it instead, client/which-game.js; tools/noob-page-test.js)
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
const town = W.sites.find(s => s.key === 'harbour'), at = Math.hypot(h.x - W.begin.x, h.z - W.begin.z); // (where the game begins: by the drill line, shared/island-drill.js)
assert.ok(W.island && sim.quests.now?.id === 'hope' && at < 1, `the page did not build the island, or a new heroine does not begin where the game begins, on her first task (${at.toFixed(0)} m off)`);
assert.ok(!document.getElementById('quest').hidden, 'her task is not on the screen');
console.log(`  ok  the game is built on the island: ${scene.children.length} things on the stage; a new heroine begins where the game begins, by the drill line, her task on the screen`);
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
assert.ok(far.length >= 8 && tris > 40000 && top > 500, `the far land: ${far.length} pieces, ${tris} triangles, its top at ${top.toFixed(0)} m`);
// (the mountains stand before the clouds, as before the sky: the far land is drawn among what is seen through, right
// after the clouds' cards (renderOrder -1) and before everything else, and still writes its depth; its faces' relief
// is a number of each point, -1 a gully .. 1 a spur)
assert.ok(far.every(m => m.material.transparent && m.material.depthWrite && m.renderOrder > -1 && m.renderOrder < 0), 'the far land is not drawn right after the clouds');
let spur = 0, gully = 0;
for (const m of far) {
  const r = m.geometry.attributes.relief;
  assert.ok(r && r.count === m.geometry.attributes.position.count, 'a piece of the far land with no relief');
  for (let i = 0; i < r.count; i++) (assert.ok(r.getX(i) >= -1 && r.getX(i) <= 1), r.getX(i) > 0.5 && spur++, r.getX(i) < -0.5 && gully++);
}
assert.ok(spur > 1000 && gully > 1000, `the far land's relief: ${spur} points of spurs, ${gully} of gullies`);
assert.ok(water.length === 1 && water[0].geometry.index.count > 1000 && water[0].material.transparent && water[0].frustumCulled === false, 'the sea is not there');
// (the lakes: things of the scene of their own, a square of the map each, so that those past the haze are not drawn;
// the big lake's water at its level over its middle)
const fresh = scene.children.filter(o => o.isMesh && o.name === 'island-water' && o.material.transparent), big = W.island.lakes.find(l => l.area > 3e5);
assert.ok(fresh.length >= 1 && fresh.every(m => m.geometry.index.count > 0 && m.geometry.boundingSphere), `the lakes: ${fresh.length} pieces`);
assert.ok(big && fresh.some(m => {
  const p = m.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - big.x, p.getZ(i) - big.z) < 300 && Math.abs(p.getY(i) - big.level) < 0.01) return true;
  return false;
}) && big.level - W.groundAt(big.x, big.z) > 2, 'the big lake\'s water does not lie at its level over its middle');
console.log(`  ok  the far land (${far.length} pieces, ${Math.round(tris / 1000)} thousand triangles, up to ${top.toFixed(0)} m), the sea, the lakes (${fresh.length} pieces, ${big.name} among them) are on the stage`);

// the roads: their surfaces in squares of the map (each a thing of the scene far-cull.js may hide), two materials in all;
// the Tract's surface lies a hand over its bed all along; every bridge has its slab and parapets
{
  const things = scene.children.filter(o => o.isMesh && o.name.startsWith('island-road-')), kinds = new Set(things.map(o => o.name)), mats = new Set(things.map(o => o.material));
  assert.ok(things.length > 30 && kinds.size === 2 && mats.size === 2, `the roads: ${things.length} things of ${kinds.size} kinds, ${mats.size} materials`); // (the surfaces and the bridges' boxes; plan v8 has no railway: its rails were the third)
  assert.ok(things.every(o => o.frustumCulled && o.material.fog !== false && o.geometry.boundingSphere && o.geometry.boundingSphere.radius < 1100 && o.geometry.index.count > 0), 'a piece of road far-cull.js could not hide, or an empty one');
  let roadTris = 0, low = Infinity, high = -Infinity;
  const T = W.roads.find(r => r.id === 'tract'), near = (x, z) => T.pts.some((p, i) => !T.deck[i] && Math.abs(p[0] - x) < 0.01 && Math.abs(p[1] - z) < 0.01);
  for (const o of things) {
    roadTris += o.geometry.index.count / 3;
    if (o.name !== 'island-road-surface') continue;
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

  // what they are made of (shared/island-road-look.js): the first zone's a country road, cobbled by its places (whole
  // in them, none 200 m out of them), asphalt past the zone and on every bridge; the surfaces' corners carry it, and
  // the map on M paints the same stretches
  const { roadLook, roadRuns } = await import('../shared/island-road-look.js'), { ISLE } = await import('../shared/config/island.js'), Lk = roadLook(W), K = ISLE.roads.look;
  const ti = W.roads.indexOf(T), at = s => T.len.findIndex(l => l >= s), hope = W.sites.find(s => s.key === 'hope');
  const by = (s, i) => Math.hypot(T.pts[i][0] - s.x, T.pts[i][1] - s.z) - s.r;
  const towns = W.sites.filter(s => ['hope', 'ford', 'harbour'].includes(s.key)), out = T.pts.findIndex((_, i) => towns.every(s => by(s, i) > K.setts[1] + 10) && !T.deck[i]);
  const inTown = T.pts.findIndex((_, i) => by(hope, i) < 0);
  assert.ok(Lk.dirt[ti].every((d, i) => d === 1 || T.deck[i]) && Lk.setts[ti][inTown] === 1 && Lk.setts[ti][out] === 0 && out > 0, `the Tract is not a country road all through the zone, cobbled in ${hope.name} and not out of its places`);
  const outside = W.roads.filter(r => !r.rail && ['to-wars', 'to-msk', 'mid'].includes(r.id)), bridge = W.roads.find(r => r.id === 'bridge');
  assert.ok(outside.length === 3 && outside.every(r => Lk.dirt[W.roads.indexOf(r)].every(d => d === 0)) && bridge.deck.every((d, i) => !d || Lk.dirt[W.roads.indexOf(bridge)][i] === 0), 'a road past the first zone, or a bridge, is not asphalt');
  const surf = things.filter(o => o.name === 'island-road-surface'), [px, pz] = T.pts[at(600)];
  let carried = 0;
  for (const o of surf) {
    const p = o.geometry.attributes.position, b = o.geometry.attributes.roadB;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - px) < 0.01 && Math.abs(p.getZ(i) - pz) < 0.01 && b.getX(i) === 1 && b.getW(i) > 0) carried++;
  }
  assert.ok(carried >= 1 && surf.every(o => o.renderOrder < 0 && o.material.transparent && !o.material.depthWrite), `the surfaces' corners do not carry what the road is made of (${carried}), or they are not laid over the land as its ground is`);
  const runs = roadRuns(W), dirtM = runs.filter(r => r.kind === 'dirt').reduce((m, r) => m + r.pts.length, 0), settsM = runs.filter(r => r.kind === 'setts').length;
  assert.ok(dirtM > 1000 && settsM >= 6 && runs.every(r => r.pts.length > 1 && r.w >= 4), `the map's country roads: ${runs.length} stretches`);
  console.log(`  ok  the first zone's roads are country roads (${(Lk.dirt.reduce((m, d, ri) => m + d.reduce((k, v, i) => k + (i && v >= 0.5 ? W.roads[ri].len[i] - W.roads[ri].len[i - 1] : 0), 0), 0) / 1000).toFixed(1)} km), cobbled by ${towns.length} places of the Tract; past the zone and on the bridges asphalt; the map has ${runs.length} stretches of them`);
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
  assert.ok(Math.abs(high - S.top) < 1 && low < W.groundAt(S.x, S.z) - 5 && wide <= S.r + 2, `the spire: from ${low.toFixed(0)} to ${high.toFixed(0)} m, ${wide.toFixed(0)} m wide`);
  assert.ok(p.count / 3 > 300 && p.count / 3 < 6000 && lit > 30 && !tower.geometry.index, `the spire: ${p.count / 3} triangles, ${lit} points of glow`);
  assert.ok(tower.frustumCulled === false && halo.frustumCulled === false && halo.material.fog === false && tower.material.customProgramCacheKey() === 'island-spire' && !tower.castShadow);
  assert.ok(halo.material.uniforms.uGlow.value > 0 && Math.abs(halo.position.x - S.x) < 30 && halo.position.y > high - (high - low) * 0.2); // (its crystal's light: in the top fifth of it)
  const one = buildSpire(new THREE.Scene(), W);
  one.update(0, 0);
  const day = one.glow.value;
  one.update(0, 1);
  assert.ok(one.glow.value > day * 2, 'the spire does not glow more by night');
  console.log(`  ok  МИД's spire is on the stage: ${p.count / 3} triangles, ${low.toFixed(0)} to ${high.toFixed(0)} m, its glow ${day.toFixed(2)} by day and ${one.glow.value.toFixed(2)} by night`);
}

// the places: every town, village and camp of the Sim's has its board on its posts on the stage from the first
// frame (two materials in all); its houses are things of the zone's kits (checked below); the mine's door and the deep
// dungeons' six are doors of their own, the Warsaw stone is drawn as a portal
{
  const ISLE_SITES = (await import('../shared/config/island.js')).ISLE.sites;
  const posts = scene.children.filter(o => o.isMesh && o.name === 'island-place'), boards = scene.children.filter(o => o.name === 'island-place-board');
  assert.ok(W.sites.filter(s => !s.face).length === W.island.places.filter(q => ISLE_SITES.kinds[q.kind]).length && posts.length === W.sites.length && boards.length === W.sites.length, `${posts.length} places' posts, ${boards.length} boards on the stage for ${W.sites.length} places`);
  assert.ok(new Set(posts.map(o => o.material)).size === 1 && new Set(boards.map(o => o.material)).size === 1 && boards[0].material.map, 'the boards are not drawn with two materials');
  W.sites.forEach((s, k) => {
    const pp = posts[k].geometry.attributes.position, box = new THREE.Box3().setFromBufferAttribute(pp);
    assert.ok(pp.count / 3 === 20 && box.min.y < W.groundAt(s.sign.x, s.sign.z) && Math.hypot((box.min.x + box.max.x) / 2 - s.sign.x, (box.min.z + box.max.z) / 2 - s.sign.z) < 0.1, `${s.name}: its board's posts are not by its road`);
    const bp = boards[k].geometry.attributes.position, mid = new THREE.Box3().setFromBufferAttribute(bp).getCenter(new THREE.Vector3());
    assert.ok(bp.count === 12 && Math.hypot(mid.x - s.sign.x, mid.z - s.sign.z) < 0.1 && mid.y > W.groundAt(s.sign.x, s.sign.z) + 1.5, `${s.name}: its board is not by its road`);
  });
  assert.ok(W.dungeons.length === 0 && W.portals.filter(q => q.id.endsWith('_in') && !q.map).length === 0 && W.portals.filter(q => q.map === 'world').length === 2 && W.portals.filter(q => q.map === 'mine').length === 1 && W.portals.filter(q => q.map === 'deep').length === 6, 'the island has not its ways: two to the old world, its door to the mine and six to the deep dungeons (shared/map-ways.js), and no dungeon of its own');
  assert.ok(sim.dungeons.rings.length === W.portals.length, 'the game does not know the island\'s rings');
  assert.ok(scene.children.some(o => o.name === 'mine-door') && scene.children.filter(o => o.name === 'deep-door').length === 6, 'the mine\'s door or the deep dungeons\' six are not on the stage (client/mine-door.js, deep-door.js)');
  console.log(`  ok  the places are on the stage: ${boards.length} boards on their posts, two materials; the doors of the mine and of the six deep dungeons`);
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
  assert.ok(!sh.fragmentShader.includes('farWood'), 'the far land of the look `low` wears the painted looks\' wood: it is not the game as it was');
  console.log('  ok  the island\'s haze is worded into every shader\'s fog before the first frame, over each look\'s own; the far land takes it as the land does');
}

// paused she stands; playing she walks, and the land is loaded round her
t = await runFrames(5, 16, t);
assert.equal(sim.tick, 0);

// the opening film (client/intro.js on client/talk-scene.js): as a new heroine first plays it begins — the bars, a
// narrator's line with no speaker, her keys held from the Sim; Enter the next line, Esc the end; seen, it is kept in
// her record and never played again; then her first note is announced and J opens her journal: her task with its
// story, ← → its tab of the world's notes; J shuts it
{
  const { talk, intro, journal, saver } = game, $ = id => document.getElementById(id);
  const { FILM } = await import('../client/talk-scene.js'), { Intro } = await import('../client/intro.js');
  const { INTRO, JOURNAL, NOTES_TEXT } = await import('../client/lore-words.js');
  input.locked = true;
  input.held.add('KeyW');
  const at = { x: h.x, z: h.z };
  t = await runFrames(Math.ceil(FILM.in * 60) + 6, 1000 / 60, t);
  assert.ok(intro.state === 'on' && talk.on && talk.npc === null && talk.lines.length === INTRO.length, 'the film did not begin as she first played');
  assert.ok(sim.tick > FILM.in * 55 && Math.hypot(h.x - at.x, h.z - at.z) < 0.5, `W held, she moved ${Math.hypot(h.x - at.x, h.z - at.z).toFixed(2)} m in the film`);
  assert.ok(talk.phase === 'talk' && $('talk').innerHTML.includes(INTRO[0][1]) && !$('talk').innerHTML.includes('<b>') && document.body.dataset.scene === '1', 'the film\'s first line is not on the screen, or has a speaker');
  const spire = talk.lines[0].shot.at;
  camera.updateMatrixWorld();
  const q = new THREE.Vector3(spire.x, spire.y, spire.z).project(camera);
  assert.ok(Math.abs(q.x) < 0.5 && Math.abs(q.y) < 0.5 && q.z < 1, 'the first shot does not look at МИД\'s spire');
  talk.key('Enter', false);
  t = await runFrames(2, 1000 / 60, t);
  assert.ok(talk.i === 1 && $('talk').innerHTML.includes(INTRO[1][1]), 'Enter did not show the next line');
  journal.key('KeyJ', false, false);
  assert.ok(!journal.open, 'the journal opened over the film');
  talk.key('Escape', false);
  t = await runFrames(Math.ceil(FILM.out * 60) + 6, 1000 / 60, t);
  assert.ok(!talk.on && talk.phase === '' && intro.state === 'done' && sim.quests.journal.intro, 'Esc did not end the film, or it is not kept as seen');
  input.held.delete('KeyW');
  saver.flush();
  assert.equal(JSON.parse(localStorage.getItem('gtamidfable.save')).lore.intro, true, 'the film seen is not in her record');
  const again = new Intro(sim, talk, false);
  again.update(true);
  assert.ok(!talk.on && again.state === 'done', 'the film played again');
  assert.ok(hud.lines.some(l => l.text === JOURNAL.news) && sim.quests.journal.open.includes('arrival'), 'her first note was not announced after the film');
  journal.key('KeyJ', false, false);
  t = await runFrames(1, 1000 / 60, t);
  const J = $('journal');
  assert.ok(journal.open && !J.hidden && J.innerHTML.includes(JOURNAL.tabs.quests) && J.innerHTML.includes(JOURNAL.tabs.world) && J.innerHTML.includes('Дорога в Надежду'), 'J did not open her journal on her task');
  journal.key('ArrowRight', false, false);
  assert.ok(journal.tab === 'world' && J.innerHTML.includes(NOTES_TEXT.arrival.title) && J.innerHTML.includes(JOURNAL.fresh), 'the world\'s tab does not show her new note');
  journal.key('KeyJ', false, false);
  assert.ok(!journal.open && J.hidden && journal.fresh.size === 0, 'J did not shut the journal');
  console.log(`  ok  the opening film: ${INTRO.length} lines, the spire first, her keys held, Enter/Esc; kept as seen, never again; her note announced; J: the journal's two tabs`);
}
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
  // (a forest's tree is drawn in the look its land's forest wears, client/tree-wear.js: its clusters or clumps of
  // leaves, more at the forest's edge; a look a block has is one thing of trunks and one of crowns)
  const of = (b, look) => b.trees.filter(tr => trees.lookOf(tr) === look);
  const crowned = b => b.kinds.some(k => k.crowns) && b.kinds.every(k => !k.crowns || (k.crowns.count === trees.clustersOf(k.kind, of(b, k.kind)) && k.crowns.count >= k.trunks.count * 3));
  assert.ok(whole.every(crowned) && whole.some(b => b.floor && b.floor.count > 200), 'a block near her has no crowns, or no block has leaves on the ground');
  // (every tree of a block near her is also its far tree, a crown and a stem, which comes in where the near one goes out: client/trees.js)
  assert.ok(whole.every(b => b.far.visible && b.part.im.count === b.trees.length * 2 && b.part.im.material === trees.farNear), 'a block near her does not draw its far trees');
  // (the haze of the forest she is in: a summer one's where the forest wears its land's dress, client/forest-air.js)
  const { AIR } = await import('../client/forest-air.js'), haze = forest.air.summer > 0.5 ? AIR.summer.far : AIR.mood.far;
  assert.ok(forest.deep > 0.98 && scene.fog.far < haze + 1, `deep in the forest: ${forest.deep.toFixed(2)}, the haze ends at ${scene.fog.far.toFixed(0)} m, not by ${haze} m`);
  console.log(`  ok  on the Tract (${T.id}) in the forest: ${whole.length} blocks of trees whole (${drawn} trunks, all the Sim's, none on the road), leaves on the ground, the haze at ${scene.fog.far.toFixed(0)} m`);
  // The summer forest's trees by its rim and deep in it (client/trees.js formOf, tree-wear.js rimOf): by the open
  // land a crown of lobes begun low, a wall of leaves; deep in the forest the top lobe alone, on a plain trunk.
  // Every clump of a crown lies in its tree's own room; a far tree's stem ends in its crown; over the band the far
  // tree comes in first, then the near one goes out.
  {
    const { LOOK, WOOD } = await import('../client/trees.js'), S = W.start, near = [];
    for (let ix = Math.floor((S.x - 700) / W.VC); ix <= Math.floor((S.x + 700) / W.VC); ix++) for (let iz = Math.floor((S.z - 700) / W.VC); iz <= Math.floor((S.z + 700) / W.VC); iz++) near.push(...W.trees.cell(ix, iz).trees);
    const wood = near.filter(tr => tr.kind === 'gold' && LOOK[trees.lookOf(tr)].wood), rim = wood.filter(tr => trees.rim(tr.x, tr.z) > 0.9), deepIn = wood.filter(tr => trees.rim(tr.x, tr.z) <= 0);
    assert.ok(rim.length > 50 && deepIn.length > 500 && rim.every(tr => W.forest.depth(tr.x, tr.z) < 1 || [-40, 40].some(d => W.forest.depth(tr.x + d, tr.z) < 1 || W.forest.depth(tr.x, tr.z + d) < 1)), `${rim.length} trees stand at the forest's rim and ${deepIn.length} deep in it, or a rim's tree has no open land by it`);
    let out = 0, clumps = 0;
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    for (const tr of [...rim.slice(0, 40), ...deepIn.slice(0, 40), ...near.filter(o => o.c !== undefined && LOOK[o.kind].crown).slice(0, 40)]) {
      const look = trees.lookOf(tr), L = LOOK[look], K = L.crown, F = trees.formOf(tr, L), n = trees.clustersOf(look, [tr]), y = tr.y ?? W.groundAt(tr.x, tr.z);
      const isRim = tr.c === undefined && trees.rim(tr.x, tr.z) > 0.9, isDeep = tr.c === undefined && !isRim;
      assert.ok(isRim ? F.side >= K.side && F.from < L.wood.low + 0.05 : isDeep ? F.side === 0 && F.from === L.wood.from && n === K.per : F.side >= K.side && F.side <= K.side * K.most + 0.5 && F.from === K.from, `a ${look}'s crown ${isRim ? 'at the rim' : isDeep ? 'deep in the forest' : 'in the open'}: ${F.side} lobes from ${F.from} of its height, ${n} clumps`);
      const im = trees.crownsInto(new THREE.InstancedMesh(trees.clusters[L.shape], null, n), look, [tr]);
      for (let i = 0; i < n; i++, clumps++) {
        im.getMatrixAt(i, m4);
        m4.decompose(p, q, sc);
        // (a clump's middle: no further from the trunk than the crown reaches, from the crown's bottom (a little under
        // it: a clump hangs) to the tree's top)
        if (Math.hypot(p.x - tr.x, p.z - tr.z) > F.c * K.wide * F.grow + 0.01 || p.y < y + tr.h * F.from - sc.x * 0.25 || p.y > y + tr.h || !(sc.x > 0.5)) out++;
      }
      // (its far tree: a crown's piece over the crown's own span, and a stem that ends in it)
      const far = new THREE.InstancedMesh(trees.piece, null, 2);
      trees.farInto(far, [tr], 0, 1);
      far.getMatrixAt(1, m4);
      const stem = Math.hypot(m4.elements[4], m4.elements[5], m4.elements[6]);
      far.getMatrixAt(0, m4);
      assert.ok(stem > tr.h * F.from && stem < tr.h * (F.from + K.to) / 2 && m4.elements[13] - m4.elements[5] < y + tr.h * F.from && m4.elements[13] + m4.elements[5] > y + tr.h * K.to, `a far ${look}'s stem is ${stem.toFixed(1)} m of a tree of ${tr.h.toFixed(1)} m whose crown begins at ${(tr.h * F.from).toFixed(1)} m`);
    }
    assert.equal(out, 0, `${out} of ${clumps} clumps lie out of their tree's room`);
    const Fd = trees.fade, B = WOOD.band;
    assert.ok(Math.abs(Fd.near.value.x - Fd.farNear.value.x - B * WOOD.swap) < 1e-6 && Math.abs(1 / Fd.farNear.value.y - B * WOOD.swap) < 1e-6 && Math.abs(Fd.near.value.x + 1 / Fd.near.value.y - (trees.nearR - WOOD.lead)) < 1e-6 && Fd.farNear.value.x > 20, `the far tree comes in from ${Fd.farNear.value.x} m, the near one goes out from ${Fd.near.value.x} m`);
    // (a tree deep in the forest has its look's plain trunk, one by the rim or in the open the limbed one: one thing each)
    const plain = whole.flatMap(b => b.kinds).filter(k => LOOK[k.kind].wood && k.trunks.geometry === trees.trunks[LOOK[k.kind].wood.trunk]);
    // (by the port the forest's blocks may all be rim: its plain trunks are held to their rule wherever a block has some)
    assert.ok(plain.every(k => k.trunks.count > 0) && whole.every(b => b.kinds.reduce((n, k) => n + k.trunks.count, 0) === b.trees.length), `${plain.length} things of plain trunks deep in the forest, or a block's trunks are not its trees`);
    console.log(`  ok  the summer forest: ${rim.length} trees at its rim carry low crowns of lobes, ${deepIn.length} deep in it the top lobe on a plain trunk; ${clumps} clumps in their trees' room; a far stem ends in its crown; the far tree comes in before the near one goes out`);
  }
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
  {
    // a task of kills says where the nearest of its creatures are: the side of the world and the metres (the map marks the same pack)
    const { wayTo } = await import('../client/quest-view.js'), goal = sim.quests.target();
    assert.ok(wayTo({ x: 0, z: 900 }, { x: 0, z: 0 }) === ' · ближайшие к югу, 900 м' && wayTo({ x: -500, z: -500 }, { x: 0, z: 0 }) === ' · ближайшие к северо-западу, 710 м' && wayTo({ x: 300, z: 0 }, { x: 0, z: 0 }).includes('к востоку') && wayTo({ x: 20, z: 0 }, { x: 0, z: 0 }) === '' && wayTo(null, h) === '', 'the way to a task\'s creatures is worded wrong');
    t = await runFrames(2, 1000 / 60, t);
    assert.ok(goal && $('quest').innerHTML.includes('Убей волков вокруг города: 0 из 15' + wayTo(goal, h)) && wayTo(goal, h), `the task of the wolves does not say the way (${$('quest').innerHTML.slice(0, 120)})`);
  }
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

// the beasts of the pens and the pastures (client/island-animals.js): every kind the map places has its model come;
// a camera by a herd puts the pool of its kind at the nearest places, on the ground, each grazing and standing by
// turns; a camera far from every beast shows none
{
  const A = game.isle.animals;
  await A.ready;
  const kinds = [...new Set(A.all.map(a => a.kind))].sort();
  assert.ok(kinds.length && kinds.every(k => A.pools.get(k)?.length), `a kind of beast placed has no model: ${kinds.filter(k => !A.pools.get(k))}`);
  const herd = A.all.find(a => A.all.filter(b => b.kind === a.kind && Math.hypot(b.x - a.x, b.z - a.z) < 14).length >= 3);
  const eye = { x: herd.x + 6, z: herd.z }, list = A.pools.get(herd.kind), played = new Set();
  for (let s = 0; s < 60; s += 0.5) {
    A.update(eye, A.t + 0.5);
    for (const B of list) if (B.at && B.root.visible) played.add(B.now);
  }
  const standing = list.filter(B => B.at && B.root.visible);
  assert.ok(standing.some(B => B.at === herd) && standing.every(B => Math.abs(B.root.position.y - W.groundAt(B.at.x, B.at.z)) < 1e-6 && Math.hypot(B.at.x - eye.x, B.at.z - eye.z) < 130), `the ${herd.kind}s by the camera do not stand at their places on the ground`);
  assert.ok(played.has('idle') && played.has('graze'), `the ${herd.kind}s do not graze and stand by turns (${[...played]})`);
  A.update({ x: 1e5, z: 1e5 }, A.t + 0.5);
  assert.ok([...A.pools.values()].every(l => l.every(B => !B.root.visible)), 'a beast is drawn far from the camera');
  console.log(`  ok  the beasts: ${kinds.join(', ')} come; by a herd ${standing.length} ${herd.kind}s stand at their places, idle and graze by turns; none far away`);
}

// the chests (shared/chests.js; client/chests-view.js, chest-feed.js): the one by her is drawn where it lies, shut; F
// opens it: its lid goes back, its lights leave it, what was in it is listed; then its place in the pool is free again
{
  const { chestsView, chestFeed, input: keys } = game, G = game.sim, h = G.hero;
  const c = G.chests.pool.near(h.x, h.z, 900, 0).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
  assert.ok(c, 'no chest within 900 m of her');
  Object.assign(h, { inCar: false, dead: 0, x: c.x + Math.sin(c.yaw) * 1.2, z: c.z + Math.cos(c.yaw) * 1.2, y: c.y, vx: 0, vz: 0, vy: 0, air: false });
  keys.locked = true;
  t = await runFrames(45, 1000 / 60, t);
  const slot = chestsView.of.get(c.id);
  assert.ok(slot && slot.open < 0 && slot.body.visible && slot.lit.visible && slot.body.position.x === c.x && slot.body.position.y === c.y && slot.body.position.z === c.z, 'the chest by her is not drawn where it lies');
  assert.ok(chestsView.warm === 0 && chestsView.lights.every(l => !l.sprite.visible) && !slot.soft.visible, 'a shut chest has its beam or its lights');
  assert.equal(document.getElementById('hint').textContent, 'F — открыть сундук', 'no hint for F by a chest');
  keys.pressed.add('KeyF');
  t = await runFrames(12, 1000 / 60, t);
  const told = G.events.filter(e => e.kind === 'chest');
  assert.ok(told.length === 1 && told[0].id === c.id && !h.inCar, 'F by a chest did not open it');
  assert.ok(slot.open > 0 && (!slot.lid || slot.lid.rotation.x < 0) && slot.soft.visible && chestsView.lights.some(l => l.t !== Infinity), 'the opened chest has no beam, no lights, or its lid is shut');
  assert.ok(chestFeed.lines.length === 1 + told[0].got.length && chestFeed.lines[0].head && chestFeed.lines.every(l => l.text && l.color), 'what was in the chest is not listed');
  t = await runFrames(300, 1000 / 60, t);
  assert.ok(!chestsView.of.has(c.id) && !slot.body.visible && !slot.soft.visible && chestsView.lights.every(l => l.t === Infinity && !l.sprite.visible), 'the opened chest, its beam or its lights are still drawn');
  t = await runFrames(300, 1000 / 60, t);
  assert.equal(chestFeed.lines.length, 0, 'the list of the chest stays for ever');
  console.log(`  ok  the chest by her (${c.by}, rarity ${c.rare}) is drawn shut with its hint; F opens it: the lid, the beam, ${told[0].got.length} things listed; then it is gone`);
}

// out of the mine and of a deep dungeon: she stands before its door looking away from it, the camera behind her in
// the door's mouth; from there it sees her and the land out of the mouth, not the dark of the adit (client/mine-door.js,
// deep-door.js: the dark is a box open to the front)
{
  const { cam } = game, G = game.sim, h = G.hero, ray = new THREE.Raycaster(), head = new THREE.Vector3();
  const doors = scene.children.filter(o => o.name === 'mine-door' || o.name === 'deep-door').flatMap(g => { const l = []; g.traverse(o => o.isMesh && l.push(o)); return l; }); // (its shapes: the glows and the name are sprites, seen through)
  for (const p of G.world.portals.filter(q => q.map === 'mine' || q.map === 'deep')) {
    Object.assign(h, { inCar: false, dead: 0, x: p.to.x, z: p.to.z, y: G.world.floorAt(p.to.x, p.to.z, p.y + 2), yaw: p.to.yaw, vx: 0, vz: 0, vy: 0, air: false });
    cam.yaw = p.to.yaw;
    cam.pitch = 0.2;
    t = await runFrames(40, 1000 / 60, t);
    scene.updateMatrixWorld(); // (the page's renderer here draws nothing: it would have)
    head.set(h.x, h.y + 1.6, h.z);
    ray.set(camera.position, head.clone().sub(camera.position).normalize());
    ray.far = camera.position.distanceTo(head);
    const hit = ray.intersectObjects(doors, false)[0];
    assert.ok(!hit, `out of ${p.name}: the camera ${Math.hypot(camera.position.x - p.x, camera.position.z - p.z).toFixed(1)} m from the door's mouth does not see her: ${hit && (hit.object.name || hit.object.geometry.type)} ${hit && hit.distance.toFixed(2)} m before it`);
  }
  console.log(`  ok  out of the mine and of the six deep dungeons: the camera behind her in the door's mouth sees her, not the dark of the adit`);
}

// the waystones (shared/waystones.js; client/way-stones.js, way-board.js): a stone stands in every town; by one the
// screen says F; F: its board as a talk whose last line lists the towns she has stood in; her number takes her there;
// and the bag's window breaks the things of her bag into cubes («Разобрать», «разобрать всё ниже», the lock)
{
  const { talk, input: keys, inventory } = game, G = game.sim, h = G.hero, $ = id => document.getElementById(id);
  const { stonesOf } = await import('../shared/waystones.js'), { stoneMeshes } = await import('../client/way-stones.js');
  const stones = stonesOf(W), hope = stones.find(s => s.key === 'hope'), sands = stones.find(s => s.key === 'sands');
  const meshes = stoneMeshes(W);
  // (the port's great stone is the port's own model, client/harbour-view.js: of it only its name is here)
  assert.ok(stones.length >= 8 && meshes.length === stones.length * 4 - 3 * stones.filter(s => s.great).length && meshes.every(o => o.isSprite || (o.geometry.getAttribute('position').count > 0 && Math.abs(o.position.y - W.groundAt(o.position.x, o.position.z)) < 1)), 'the stones are not drawn, each on the ground of its town');
  for (let i = 0; i < 200 && !game.wayBoard; i++) t = await runFrames(1, 1000 / 60, t); // (its board comes after the game has begun)
  assert.ok(game.wayBoard, 'the waystones\' board did not come');
  if (talk.on) talk.key('Escape', false);
  G.hero.lvl = Math.max(G.hero.lvl, 20);
  Object.assign(h, { inCar: false, dead: 0, x: hope.x + 2, z: hope.z, y: hope.y, vx: 0, vz: 0, vy: 0, air: false });
  G.stones.found = ['harbour', 'sands'];
  keys.locked = true;
  t = await runFrames(45, 1000 / 60, t);
  assert.ok(G.stones.found.includes('hope') && $('hint').textContent === 'F — камень пути', `no hint for F by a waystone: «${$('hint').textContent}»`);
  keys.pressed.add('KeyF');
  for (let i = 0; i < 120 && !(talk.on && talk.phase === 'talk'); i++) t = await runFrames(1, 1000 / 60, t);
  assert.ok(talk.on && talk.lines.length === 2 && talk.lines[1].text.includes('Тихая Гавань') && talk.lines[1].text.includes(sands.name) && !talk.lines[1].text.includes(hope.name) && /не найдено городов: \d/.test(talk.lines[1].text), `F by the stone did not show its board: ${JSON.stringify(talk.lines.map(l => l.text))}`);
  talk.key('Enter', false);
  for (let i = 0; i < 120 && !talk.asking; i++) t = await runFrames(1, 1000 / 60, t);
  talk.key('Digit2', false); // (the second town of the list: the towns she may go to, in the stones' order)
  for (let i = 0; i < 120 && Math.hypot(h.x - hope.x, h.z - hope.z) < 50; i++) t = await runFrames(1, 1000 / 60, t);
  assert.ok(Math.hypot(h.x - sands.site.rise.x, h.z - sands.site.rise.z) < 3 && !talk.on && G.events.some(e => e.kind === 'wayTook' && e.name === sands.name), `her number did not take her to ${sands.name}: she is ${Math.hypot(h.x - sands.site.rise.x, h.z - sands.site.rise.z).toFixed(0)} m from its rise`);
  // her bag's window: a thing's buttons, the lock, «разобрать всё ниже»
  const L = G.loot, T = (slot, tier) => ({ slot, tier, lv: 10, v: 1, af: [] }), cubes = [...L.enchant.cubes];
  L.bag = [T(0, 1), T(1, 2), T(2, 3), T(3, 4)];
  keys.toggleBag();
  keys.locked = false;
  inventory.show('bag');
  inventory.sel = { at: 'bag', i: 0 };
  t = await runFrames(2, 1000 / 60, t);
  assert.ok(inventory.html.includes('data-do="salvage"') && inventory.html.includes('Запереть') && inventory.html.includes('РАЗОБРАТЬ ВСЁ НИЖЕ') && inventory.html.includes('Разобрать: 2<'), 'the bag\'s window has no salvage button, no lock, or no «разобрать всё ниже» with its count');
  inventory.ask('lock');
  t = await runFrames(3, 1000 / 60, t);
  assert.ok(L.bag[0].lk === 1 && inventory.html.includes('🔒') && inventory.html.includes('Отпереть') && inventory.html.includes('Разобрать: 1<'), 'the lock is not on the thing, or not in the window');
  inventory.ask('salvageUnder');
  t = await runFrames(3, 1000 / 60, t);
  assert.ok(L.bag.length === 3 && L.bag[0].lk && L.enchant.cubes[1] === cubes[1] + 1 && G.events.at(-1).kind === 'salvaged', '«разобрать всё ниже синих» did not break the green thing alone');
  inventory.sel = { at: 'bag', i: 2 };
  inventory.ask('salvage');
  t = await runFrames(3, 1000 / 60, t);
  assert.ok(L.bag.length === 2 && L.enchant.cubes[3] > cubes[3] && inventory.html.includes(`СУМКА 2 /`), '«Разобрать» did not break the thing chosen');
  L.bag = [];
  keys.locked = true; // (the pointer is the game's again: shut so, the game does not stand)
  keys.shutBag(false);
  t = await runFrames(2, 1000 / 60, t);
  console.log(`  ok  the waystones: ${stones.length} stones drawn; by Hope's the hint, F shows the board of the towns found, 2 takes her to ${sands.name}; the bag's window locks a thing, breaks one and «всё ниже синих» into cubes`);
}

// the map of the world opens, the frames go on with it
assert.doesNotThrow(() => game.worldMap.update(sim, true, 0.1, false));
await runFrames(30, 1000 / 60, t);
console.log('  ok  the world\'s map opens over the island');

// The farm zone (client/map-zone.js): painted on the map with the brush it is the auto-battle's at once (on, or turned
// on later), a stroke more and the eraser too; it is kept in this browser under the map's name and is there after a
// reload; a spoiled record is no zone; «Стереть всё»: the auto-battle's usual life again
{
  const { worldMap, farm, auto } = game, G = game.sim, h = G.hero;
  const { fromScreen } = await import('../client/world-map.js'), { MapZone, ZONE } = await import('../client/map-zone.js');
  const frame = async (n = 1) => { for (let i = 0; i < n; i++) (worldMap.update(G, true, 0.016, false), (t = await runFrames(1, 1000 / 60, t))); };
  Object.assign(h, { inCar: false, dead: 0, x: G.world.start.x, z: G.world.start.z, y: G.world.groundAt(G.world.start.x, G.world.start.z), vx: 0, vz: 0, vy: 0 });
  worldMap.shown(true);
  input.map = input.onMap = true; // (M: the map is open, the mouse is its own)
  await frame(2);
  assert.ok(worldMap.zone === farm && !farm.bar.hidden && !farm.tool && !farm.stamps.length && localStorage.getItem(ZONE.key + 'island') === null, 'the island\'s map has no farm zone\'s bar, or a zone nobody painted');
  const v0 = { ...worldMap.view }, stroke = async pts => {
    worldMap.press(...pts[0]);
    for (const p of pts.slice(1)) worldMap.move(...p);
    await frame();
    worldMap.release();
    await frame();
  };
  // (the brush: a stroke of three points; the map stays under it)
  farm.pick('brush');
  await stroke([[420, 300], [480, 300], [540, 340]]);
  const n1 = farm.stamps.length, [ax, az] = fromScreen(v0, 420, 300), kept = () => JSON.parse(localStorage.getItem(ZONE.key + 'island'));
  assert.ok(n1 >= 4 && Math.hypot(farm.stamps[0].x - ax, farm.stamps[0].z - az) < 2 && farm.stamps.every(c => c.r === farm.stamps[0].r && c.r >= 12), `the brush's stroke: ${JSON.stringify(farm.stamps)}`);
  assert.ok(worldMap.follow && Math.abs(worldMap.view.cx - v0.cx) < 1e-6 && Math.abs(worldMap.view.cz - v0.cz) < 1e-6 && kept().length === n1, 'the stroke dragged the map, or the zone is not kept');
  // (the auto-battle turned on: the zone is its own, it says so; the map open and the strokes leave it on)
  await auto.start();
  await frame(3);
  // (the zone is painted round the quay, where nothing of hers stands since the drill line went to its own yard: she
  // takes the zone and may say once that it holds nothing for her; the zone's own lines only)
  const said = () => game.auto.bot.notes.map(o => o.kind).filter(k => k !== 'zoneNone').join(',');
  assert.ok(auto.on && auto.bot.zone && auto.bot.zone.Z.c.length === n1 && auto.bot.status().zone && said() === 'zone', `the auto-battle did not take the zone painted: ${auto.bot.zone && auto.bot.zone.Z.c.length} rounds of ${n1}, said «${said()}»`);
  assert.ok(document.getElementById('auto').textContent.includes('зон'), `the auto-battle's line with a zone: «${document.getElementById('auto').textContent}»`);
  await stroke([[540, 340], [600, 400]]);
  const n2 = farm.stamps.length;
  assert.ok(n2 > n1 && auto.on && auto.bot.zone.Z.c.length === n2 && kept().length === n2 && said() === 'zone', `a stroke more: ${n2} rounds, the auto-battle's ${auto.bot.zone.Z.c.length}, said «${said()}»`);
  // (the eraser over the stroke's beginning)
  farm.pick('eraser');
  await stroke([[420, 300], [450, 300]]);
  const n3 = farm.stamps.length;
  assert.ok(farm.tool === 'eraser' && n3 < n2 && n3 > 0 && auto.bot.zone.Z.c.length === n3 && !auto.bot.zone.Z.has(ax, az) && kept().length === n3, `the eraser left ${n3} rounds of ${n2}`);
  // (the page loaded again: the zone is there, on this map only; a spoiled record: none, and no error)
  const again = new MapZone(/** @type {any} */ ({ view: worldMap.view }), 'island'), other = new MapZone(/** @type {any} */ ({ view: worldMap.view }), 'noob');
  assert.deepEqual(again.stamps, farm.stamps, 'the zone is not there after a reload');
  assert.equal(other.stamps.length, 0, 'the island\'s zone is on another map');
  localStorage.setItem(ZONE.key + 'mine', '{"x":[1,2');
  assert.equal(new MapZone(/** @type {any} */ ({ view: worldMap.view }), 'mine').stamps.length, 0);
  // («Стереть всё»: no zone, the usual auto-battle; the map shut: the tool let go)
  farm.clear();
  await frame(2);
  assert.ok(!farm.stamps.length && auto.on && !auto.bot.zone && said().endsWith('zoneOff') && kept().length === 0, `«Стереть всё»: ${farm.stamps.length} rounds left, the auto-battle said «${said()}»`);
  farm.pick('brush');
  worldMap.shown(false);
  input.map = input.onMap = false;
  assert.ok(!farm.tool && farm.bar.hidden, 'the map shut with the brush still chosen');
  auto.off('');
  console.log(`  ok  the farm zone: the brush paints ${n1} rounds and the map stays, the auto-battle takes them (and ${n2} after a stroke more, ${n3} after the eraser), kept for this map and there after a reload; «Стереть всё»: its usual life`);
}
// a side task's talk while the auto-battle plays: no scene (the owner: she «talked to a person again and again» as it
// took his tasks one after another, a scene each); without it, the scene as ever
{
  const { QuestView } = await import('../client/quest-view.js');
  const scenes = { n: 0, on: false, play() { this.n++; } }, qv = new QuestView(game.sim, hud, /** @type {any} */ (scenes));
  const news = { kind: 'sideNew', q: 'goat', by: 'goatwife' };
  qv.side(news);
  assert.equal(scenes.n, 1, 'a side task taken by hand played no talk');
  qv.auto = () => true;
  qv.side(news);
  qv.side({ ...news, kind: 'sideDone' });
  assert.equal(scenes.n, 1, 'a side task taken by the auto-battle played its talk as a scene');
  console.log('  ok  a side task\'s talk: a scene by hand, none while the auto-battle plays');
}
console.log('\nall passed');
process.exit(0);
