// The island's lands' own things, run in Node with no browser:  node tools/island-props-test.js ["a part of a test's name"]
// Stage 3 «А» of the island (shared/island-props.js: W.props; numbers ISLE.props): hoodoos in the canyons, glowing
// mushrooms in the moon forest, crystals, skulls, dead trees, columns, obsidian, wrecked boats, boulders: the same
// from the same seed, each in its own land and only where it may stand (no road, no water, no place, not by the
// start, not on the cliffs), the solid ones walls (a car stops at a hoodoo, she walks round a boulder), the others
// none (a creature walks through a mushroom, and through a dead tree's trunk, which stops her). And their picture
// (client/island-props.js) on a stand-in for the browser: the squares round the camera, the near and the far mesh.
// Every place is found by what it is (a hoodoo with a level run before it); nothing here uses luck.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './lib/page.js';
import { TICK, HERO } from '../shared/config/core.js';
import { ISLE } from '../shared/config/island.js';
import { PEAK, LAND, LANDS, MID } from '../shared/config/worldgen.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { floorAt } from '../shared/map.js';
import { walk } from '../shared/monster-walk.js';
import { buildIsland } from '../shared/island.js';
import { wallOf } from '../shared/island-props.js';

const T0 = performance.now(), W = buildIsland(), BUILT = performance.now() - T0, G = W.island, g = G.g, P = ISLE.props, ALL = W.props.list;
const tests = [], test = (name, fn) => tests.push({ name, fn });
const input = over => ({ ...NO_INPUT, ...over });
const landAt = (x, z) => LANDS[G.land[Math.max(0, Math.min(g.n - 1, Math.round((x + g.half) / g.cell))) + Math.max(0, Math.min(g.n - 1, Math.round((z + g.half) / g.cell))) * g.n]].key;
const of = kind => ALL.filter(p => p.kind === kind);
const print = list => JSON.stringify(list.map(p => [p.kind, +p.x.toFixed(3), +p.z.toFixed(3), +p.s.toFixed(3), +p.yaw.toFixed(4), +p.k.toFixed(4), p.land]));
function alone() {
  const sim = new Sim(W);
  sim.life = Infinity;
  sim.monsters.packs = [];
  sim.raid.next = Infinity;
  return sim;
}
const stand = (sim, x, z, yaw = 0) => Object.assign(sim.hero, { x, z, yaw, y: floorAt(W, x, z, Infinity), vx: 0, vz: 0, vy: 0, air: false, inCar: false, safe: 600 });
function carAt(x, z, yaw) {
  const sim = alone(), c = sim.car;
  Object.assign(c, { x, z, yaw, y: W.groundAt(x, z), vx: 0, vz: 0, vy: 0, spin: 0, air: false });
  Object.assign(sim.hero, { x, z, y: c.y, yaw, inCar: true, vx: 0, vz: 0 });
  return sim;
}
const inBox = (b, x, z, pad = 0) => x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad;
// A thing with a way to it: `far` m of level open ground (no wall, no water, no road, nothing steeper than `steep`)
// along one of the map's four ways, `wide` m to each side, up to its wall (or its middle). {p, ux, uz: the way to it}
function reached(list, far, wide, steep = 0.1, past = 0) {
  for (const p of list) {
    const w = wallOf(W, p), half = w ? (w.maxX - w.minX) / 2 : 0;
    for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let good = true;
      for (let d = half + 1; d <= far && good; d += 2)
        for (const o of [-wide, 0, wide]) {
          const x = p.x - ux * d - uz * o, z = p.z - uz * d + ux * o;
          good = !W.col.blocked(x, z) && W.slopeAt(x, z).s < steep && W.waterAt(x, z) < W.groundAt(x, z) - 0.2 && W.roadClear(x, z, 4) && !W.riverAt(x, z, 8);
        }
      // (past: m behind it that she walks on, with no wall, a trunk's neither)
      for (let d = 0.5; d <= past && good; d += 0.5) for (const o of [-0.5, 0, 0.5]) good = !W.col.blocked(p.x + ux * d - uz * o, p.z + uz * d + ux * o) && W.slopeAt(p.x + ux * d, p.z + uz * d).s < 0.5;
      // (and nothing else of the things by the way or right behind it)
      if (good && !ALL.some(q => q !== p && wallOf(W, q) && Math.abs((q.x - p.x) * uz - (q.z - p.z) * ux) < wide + 6 && (q.x - p.x) * ux + (q.z - p.z) * uz > -far - 6 && (q.x - p.x) * ux + (q.z - p.z) * uz < 14)) return { p, ux, uz, w };
    }
  }
  return null;
}

test('the same island gives the same things: every one of them, to the millimetre; some seven thousand, in squares for the page', () => {
  const again = buildIsland();
  assert.equal(print(again.props.list), print(ALL));
  assert.equal(again.solids.boxes.length, W.solids.boxes.length);
  assert.ok(ALL.length > 4000 && ALL.length < 20000, `${ALL.length} things`);
  // (a square's things are those that stand in it, and every thing is in one)
  let n = 0;
  const C = P.cell, seen = new Set();
  for (const p of ALL) {
    const ix = Math.floor(p.x / C), iz = Math.floor(p.z / C), key = ix * 4096 + iz;
    assert.ok(W.props.cell(ix, iz).includes(p));
    if (seen.has(key)) continue;
    seen.add(key);
    n += W.props.cell(ix, iz).length;
  }
  assert.equal(n, ALL.length);
  assert.ok(!ALL.some(p => Math.hypot(p.x - MID[0], p.z - MID[1]) < PEAK.top - 20), 'a thing on МИД\'s peak');
  assert.equal(JSON.parse(JSON.stringify(ALL[0])).kind, ALL[0].kind); // (plain data)
});

test('each land has its kinds, as many as its rules say, and a kind stands only in the lands it belongs to', () => {
  const by = {};
  for (const p of ALL) {
    assert.equal(landAt(p.x, p.z), p.land, `${p.kind} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)} says ${p.land}`);
    assert.ok((P.lands[p.land] || []).some(r => r[0] === p.kind), `${p.kind} in ${p.land}`);
    const K = P.kinds[p.kind];
    assert.ok(p.s >= K.size[0] && p.s <= K.size[1] && p.k >= 0 && p.k < 1 && p.yaw >= 0 && p.yaw < 2 * Math.PI + 1e-9);
    by[p.land + '/' + p.kind] = (by[p.land + '/' + p.kind] || 0) + 1;
  }
  // (a land's area: the generator's cells of it; a rule's most: a group in every square of its land)
  const area = {};
  for (let c = 0; c < g.n * g.n; c++) area[LANDS[G.land[c]].key] = (area[LANDS[G.land[c]].key] || 0) + g.cell * g.cell;
  for (const land in P.lands)
    for (const [kind, every, chance, count, , where] of P.lands[land]) {
      const n = by[land + '/' + kind] || 0, most = (area[land] / (every * every)) * chance * count[1];
      assert.ok(n >= (where === 'beach' ? 3 : 10) && n <= most * 1.15, `${land}: ${n} of ${kind} (at most about ${most.toFixed(0)})`);
    }
  // hoodoos in the desert and a few in the crater, obsidian in the crater alone, the ice land's crystals
  assert.ok(by['desert/hoodoo'] > 20 * by['heart/hoodoo'] && by['heart/obsidian'] > 100 && by['ice/crystals'] > 100);
  for (const land of ['rim', 'ridge', 'peak', 'rift', 'sea', 'isle']) assert.ok(!ALL.some(p => p.land === land), `a thing in ${land}`);
  assert.equal(LAND.desert, LANDS.findIndex(l => l.key === 'desert'));
});

test('none stands on a road or its shoulder, in water, in a place, by the start, on the rim\'s cliffs or past the edge; each on land its foot can take', () => {
  const sh = ISLE.roads.shoulder;
  ALL.forEach((p, i) => {
    const K = P.kinds[p.kind], at = `${p.kind} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`, w = wallOf(W, p), b = K.base * p.s, h = W.heightAt(p.x, p.z);
    const near = W.roadNear(p.x, p.z, 60);
    assert.ok(!near || near.edge > sh + P.road + b - 1e-6, `${at}: ${near && near.edge.toFixed(1)} m from a road's edge`);
    assert.ok(!w || !near || near.edge > sh + Math.max(w.maxX - w.minX, w.maxZ - w.minZ) / 2, `${at}: its wall on a road's shoulder`);
    assert.ok(W.waterAt(p.x, p.z) < h - P.water + 1e-9 && !W.seaAt(p.x, p.z), `${at}: in water`);
    assert.ok(W.placeBy(p.x, p.z) >= P.place, `${at}: in a place or ${W.placeBy(p.x, p.z).toFixed(0)} m by it`);
    assert.ok(Math.hypot(p.x - W.start.x, p.z - W.start.z) >= P.start, `${at}: by the start`);
    assert.ok(h < ISLE.cliff.from - P.under && Math.abs(p.x) < W.edge - P.edge && Math.abs(p.z) < W.edge - P.edge, `${at}: on the cliffs or past the edge`);
    for (const [ex, ez] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) assert.ok(Math.abs(W.heightAt(p.x + ex * b, p.z + ez * b) - h) <= K.slope * b + 1e-9, `${at}: too steep`);
    // (and on the ground as the game has it: the mesh, a square of it a thing; every 40th)
    if (i % 40) return;
    assert.ok(!['village', 'water'].includes(W.zoneAt(p.x, p.z)), `${at}: its zone is ${W.zoneAt(p.x, p.z)}`);
    assert.ok(W.waterAt(p.x, p.z) < W.groundAt(p.x, p.z) && W.slopeAt(p.x, p.z).s < K.slope * 2 + 0.3, `${at}: under water or on a face of the mesh`);
  });
  // (nothing of them where the game begins: she and her car stand free, with room)
  assert.ok(!W.col.blocked(W.start.x, W.start.z) && !W.col.blocked(W.carStart.x, W.carStart.z));
  for (const s of W.sites) assert.ok(!ALL.some(p => Math.hypot(p.x - s.x, p.z - s.z) < s.r + ISLE.sites.zone + P.place - 1e-6), `a thing in ${s.name}`);
});

test('the solid ones are walls of the map (a house\'s kind; a dead tree\'s: its trunk, none to a creature), the others none; no two walls nearer than a body\'s room, none by a pack\'s home', () => {
  let walls = 0, trunks = 0, low = 0, none = 0;
  const hash = new Map();
  for (const p of ALL) {
    const K = P.kinds[p.kind], w = wallOf(W, p);
    if (!w) {
      none++;
      assert.ok(!K.foot || p.s < K.least, `${p.kind} of ${p.s.toFixed(1)} m has no wall`);
      continue;
    }
    assert.ok(W.col.blocked(p.x, p.z), `${p.kind}: its wall is not in the map`);
    assert.equal(W.col.blocked(p.x, p.z, true), !K.trunk, `${p.kind}: a wall to a spell and a creature`);
    assert.ok(w.maxX - w.minX >= 0.5 && w.maxX - w.minX <= 2 * 0.45 * p.s && w.maxZ - w.minZ <= 2 * 0.45 * p.s);
    if (K.top) (low++, assert.ok(w.top > W.heightAt(p.x, p.z) + 0.8 && w.top < W.heightAt(p.x, p.z) + p.s));
    else assert.equal(w.top, undefined);
    K.trunk ? trunks++ : walls++;
    const key = Math.floor(p.x / 32) * 4096 + Math.floor(p.z / 32);
    (hash.get(key) || hash.set(key, []).get(key)).push(w);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (const q of hash.get(key + a * 4096 + b) || []) {
          if (q === w) continue;
          const gap = Math.max(w.minX - q.maxX, q.minX - w.maxX, w.minZ - q.maxZ, q.minZ - w.maxZ);
          assert.ok(gap >= P.room - 1e-9, `${p.kind} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}: ${gap.toFixed(2)} m from another's wall`);
        }
  }
  assert.ok(walls > 2000 && trunks > 800 && low > 800 && none > 2000, `${walls} walls, ${trunks} trunks, ${low} low, ${none} with none`);
  assert.ok(of('moon-shrooms').every(p => !wallOf(W, p)) && of('boulder').some(p => !wallOf(W, p)) && of('boulder').some(p => wallOf(W, p)));
  // a long thing lies along one of the map's axes, its wall along its length
  for (const p of of('boat-wreck')) {
    const w = wallOf(W, p), q = Math.round(p.yaw / (Math.PI / 2));
    assert.ok(Math.abs(p.yaw - (q * Math.PI) / 2) < 1e-9 && (q % 2 ? w.maxZ - w.minZ > w.maxX - w.minX : w.maxX - w.minX > w.maxZ - w.minZ));
  }
  // no pack's home in or by a wall (its creatures stand round it), no car of the map
  const solid = ALL.filter(p => wallOf(W, p));
  for (const m of [...W.packs, ...W.cars]) assert.ok(!solid.some(p => Math.abs(p.x - m.x) < 40 && Math.hypot(p.x - m.x, p.z - m.z) < P.pack), `a wall by a pack's home or a car at ${m.x.toFixed(0)}, ${m.z.toFixed(0)}`);
});

test('the forest: a mushroom stands in the forest of «Лес и озеро» or by it; every other thing out of the forest, clear of its trees; the beaches\' boats by the sea', () => {
  for (const p of of('moon-shrooms')) {
    let by = false;
    for (const [ex, ez] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) by = by || W.forest.depth(p.x + ex * P.by, p.z + ez * P.by) > 0;
    assert.ok(by, `a mushroom at ${p.x.toFixed(0)}, ${p.z.toFixed(0)} far from the forest`);
  }
  assert.ok(of('moon-shrooms').filter(p => W.forest.depth(p.x, p.z) > 0).length > of('moon-shrooms').length * 0.6, 'most mushrooms stand in the forest itself');
  const VC = W.VC;
  ALL.forEach((p, i) => {
    if (p.kind === 'moon-shrooms') return;
    assert.equal(W.forest.depth(p.x, p.z), 0, `${p.kind} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)} in the forest`);
    // (the trees themselves, round every 25th: none nearer than a crown)
    if (i % 25) return;
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (const t of W.trees.cell(Math.floor(p.x / VC) + a, Math.floor(p.z / VC) + b).trees) assert.ok(Math.hypot(t.x - p.x, t.z - p.z) > 3, `${p.kind} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}: a tree ${Math.hypot(t.x - p.x, t.z - p.z).toFixed(1)} m from it`);
  });
  for (const p of of('boat-wreck')) {
    let sea = Infinity;
    for (let a = 0; a < 16; a++) for (let d = 5; d <= P.beach[0] + 30 && d < sea; d += 5) if (W.seaAt(p.x + Math.sin(a * 0.3927) * d, p.z + Math.cos(a * 0.3927) * d)) sea = d;
    assert.ok(sea <= P.beach[0] + 30 && W.heightAt(p.x, p.z) <= P.beach[1] && ['hope', 'meadows'].includes(p.land), `a boat ${sea} m from the sea, ${W.heightAt(p.x, p.z).toFixed(1)} m over it`);
  }
});

const HOODOO = reached(of('hoodoo').filter(p => p.land === 'desert'), 110, 4), SKULL = reached(of('skull'), 60, 3);
test('a car driven at speed into a hoodoo stops at it and does not pass through; at a skull too', () => {
  for (const [name, R, far, fastest] of [['a hoodoo', HOODOO, 105, 20], ['a skull', SKULL, 55, 12]]) {
    assert.ok(R, `no ${name} with a level run before it`);
    const { p, ux, uz, w } = R, sim = carAt(p.x - ux * far, p.z - uz * far, Math.atan2(ux, uz)), c = sim.car;
    let fast = 0, deepest = -Infinity, hit = false, v0 = 0;
    for (let i = 0; i < 12 / TICK; i++) {
      sim.step(input({ throttle: 1 }));
      const v = c.vx * ux + c.vz * uz;
      if (v0 - v > 3) hit = true;
      v0 = v;
      fast = Math.max(fast, v);
      deepest = Math.max(deepest, (c.x - p.x) * ux + (c.z - p.z) * uz);
      assert.ok(!inBox(w, c.x, c.z), `${name}: the car's middle is in its wall after ${(i * TICK).toFixed(1)} s`);
    }
    const half = (ux ? w.maxX - w.minX : w.maxZ - w.minZ) / 2;
    assert.ok(fast > fastest, `${name}: the car never ran (${fast.toFixed(1)} m/s)`);
    assert.ok(hit && deepest > -half - 4 && deepest < -half, `${name}: the car ${hit ? 'hit it' : 'hit nothing'} and came to ${deepest.toFixed(1)} m from its middle (its wall: ${half.toFixed(1)} m)`);
  }
});

const ROCK = reached(of('boulder').filter(p => wallOf(W, p)), 14, 3, 0.2), PEBBLE = reached(of('boulder').filter(p => !wallOf(W, p)), 14, 2, 0.2, 12);
test('she is stopped by a boulder and walks round it; a stone smaller than a rock she walks through', () => {
  assert.ok(ROCK && PEBBLE, 'no boulder with open ground before it');
  {
    const { p, ux, uz, w } = ROCK, sim = alone(), h = stand(sim, p.x - ux * 10, p.z - uz * 10, Math.atan2(ux, uz)), aim = Math.atan2(ux, uz), along = () => (h.x - p.x) * ux + (h.z - p.z) * uz;
    // straight at it: stopped at its wall
    for (let i = 0; i < 5 / TICK; i++) {
      sim.step(input({ mx: ux, mz: uz, aim }));
      assert.ok(!inBox(w, h.x, h.z), `she is in the boulder after ${(i * TICK).toFixed(1)} s`);
    }
    const half = (ux ? w.maxX - w.minX : w.maxZ - w.minZ) / 2;
    assert.ok(along() < -half && along() > -half - 1.2, `straight at it she came to ${along().toFixed(2)} m from its middle (its wall: ${half.toFixed(2)} m)`);
    // getting no further, she steps aside and goes on: round it
    let best = along(), since = 0, aside = 0;
    for (let i = 0; i < 30 / TICK && along() < half + 3; i++) {
      if (along() > best + 0.02) (best = along()), (since = 0);
      else if ((since += TICK) > 0.3 && aside <= 0) (aside = 0.6), (since = 0);
      aside -= TICK;
      sim.step(input(aside > 0 ? { mx: -uz, mz: ux, aim } : { mx: ux, mz: uz, aim }));
      assert.ok(!inBox(w, h.x, h.z), 'she is in the boulder on her way round it');
    }
    assert.ok(along() >= half + 3, `she did not come round it: ${along().toFixed(1)} m`);
  }
  {
    const { p, ux, uz } = PEBBLE, sim = alone(), h = stand(sim, p.x - ux * 8, p.z - uz * 8, Math.atan2(ux, uz));
    let nearest = Infinity;
    for (let i = 0; i < 6 / TICK; i++) {
      sim.step(input({ mx: ux, mz: uz, aim: Math.atan2(ux, uz) }));
      nearest = Math.min(nearest, Math.hypot(h.x - p.x, h.z - p.z));
    }
    assert.ok(nearest < 0.5 && (h.x - p.x) * ux + (h.z - p.z) * uz > 5, `through a small stone she came ${nearest.toFixed(2)} m from its middle`);
  }
});

test('a creature walks through a mushroom, and through a dead tree\'s trunk that stops her; a hoodoo stops the creature', () => {
  const walkAt = (p, ux, uz, far) => {
    const sim = alone(), m = sim.monsters.add('wolf', p.x - ux * far, p.z - uz * far, { home: { x: p.x, z: p.z } });
    let nearest = Infinity;
    for (let i = 0; i < 200; i++) {
      walk(W, m, ux, uz, 0.1, 1);
      nearest = Math.min(nearest, Math.hypot(m.x - p.x, m.z - p.z));
    }
    return { m, nearest, along: (m.x - p.x) * ux + (m.z - p.z) * uz };
  };
  const shroom = reached(of('moon-shrooms').filter(p => W.forest.depth(p.x, p.z) === 0), 10, 1, 0.3);
  assert.ok(shroom, 'no mushroom on open ground');
  const a = walkAt(shroom.p, shroom.ux, shroom.uz, 8);
  assert.ok(a.nearest < 0.2 && a.along > 10, `a wolf through a mushroom: ${a.nearest.toFixed(2)} m from its middle, ${a.along.toFixed(1)} m past it`);
  // and she walks through it too
  {
    const { p, ux, uz } = shroom, sim = alone(), h = stand(sim, p.x - ux * 6, p.z - uz * 6, Math.atan2(ux, uz));
    for (let i = 0; i < 5 / TICK; i++) sim.step(input({ mx: ux, mz: uz, aim: Math.atan2(ux, uz) }));
    assert.ok((h.x - p.x) * ux + (h.z - p.z) * uz > 4, 'a mushroom stopped her');
  }
  for (const kind of ['swamp-tree', 'charred-tree']) {
    const tree = reached(of(kind), 10, 1, 0.3);
    assert.ok(tree, `no ${kind} with open ground before it`);
    const b = walkAt(tree.p, tree.ux, tree.uz, 8);
    assert.ok(b.nearest < 0.2 && b.along > 10, `a wolf through a ${kind}: ${b.nearest.toFixed(2)} m from its middle`);
    const { p, ux, uz, w } = tree, sim = alone(), h = stand(sim, p.x - ux * 6, p.z - uz * 6, Math.atan2(ux, uz));
    for (let i = 0; i < 5 / TICK; i++) {
      sim.step(input({ mx: ux, mz: uz, aim: Math.atan2(ux, uz) }));
      assert.ok(!inBox(w, h.x, h.z), `she is in a ${kind}'s trunk`);
    }
    assert.ok((h.x - p.x) * ux + (h.z - p.z) * uz < 0, `a ${kind}'s trunk did not stop her`);
    assert.ok(w.small && w.maxX - w.minX < 1.2 && w.maxX - w.minX >= 2 * HERO.r * 0.5);
  }
  const c = walkAt(HOODOO.p, HOODOO.ux, HOODOO.uz, 12), half = (HOODOO.w.maxX - HOODOO.w.minX) / 2;
  assert.ok(c.nearest > half && c.along < -half, `a wolf came ${c.nearest.toFixed(2)} m from a hoodoo's middle (its wall: ${half.toFixed(2)} m)`);
});

// ---------------------------------------------------------------- the picture (client/island-props.js)
const THREE = await import('three');
const { IslandProps, PROPS } = await import('../client/island-props.js');
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x9cc3e6, 230, 880);
const view = new IslandProps(scene, W);
for (let i = 0; i < 400 && view.waiting; i++) await new Promise(r => setTimeout(r, 10));

test('the models: ten files, each two meshes and one picture, small; a kind\'s model is as big as the middle of its sizes', () => {
  let bytes = 0;
  for (const kind in P.kinds) {
    const file = `assets/models/prop/${kind}.glb`, K = view.kinds.get(kind), size = fs.statSync(file).size;
    bytes += size;
    assert.ok(K, `${kind}: its model did not load`);
    assert.ok(size < 450 * 1024, `${file}: ${(size / 1024).toFixed(0)} KB`);
    const tris = s => (s.index ? s.index.count : s.attributes.position.count) / 3;
    assert.ok(tris(K.near) >= 1300 && tris(K.near) <= 2700 && tris(K.far) >= 200 && tris(K.far) <= 750, `${kind}: ${tris(K.near)} and ${tris(K.far)} triangles`);
    assert.ok(K.near.attributes.uv && K.far.attributes.uv && K.near.attributes.normal && K.mat.map, `${kind}: no picture on it`);
    for (const s of [K.near, K.far]) {
      s.computeBoundingBox();
      const b = s.boundingBox, big = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), mid = (P.kinds[kind].size[0] + P.kinds[kind].size[1]) / 2;
      assert.ok(Math.abs(big - mid) < mid * 0.04 && Math.abs(b.min.y) < mid * 0.03, `${kind}: its model is ${big.toFixed(2)} m, from ${b.min.y.toFixed(2)} m up`);
    }
    assert.equal(!!K.glow, ['moon-shrooms', 'obsidian', 'charred-tree', 'crystals'].includes(kind), `${kind}: what shines`);
  }
  assert.ok(bytes < 3.2 * 1024 * 1024, `the ten models: ${(bytes / 1024).toFixed(0)} KB`);
  assert.equal(view.kinds.size, Object.keys(P.kinds).length);
  // every material takes the map's light as the rest of the map (no light of its own), every thing takes shadows
  assert.ok([...view.kinds.values()].every(K => K.mat.isMeshLambertMaterial && K.mat.fog));
  assert.ok(view.seeds.length === 20 && view.seeds.every(s => s.isInstancedMesh && !s.frustumCulled && s.receiveShadow && s.instanceColor));
});

test('the page draws the Sim\'s things: a square\'s near things by the camera, its far ones further, none past a kind\'s reach; each where the Sim has it', () => {
  const p = HOODOO.p, eye = { x: p.x + 20, y: W.groundAt(p.x, p.z) + 3, z: p.z };
  view.setQuality({ vegR: 650, fog: 1 });
  for (let i = 0; i < 400; i++) view.update(eye, i * 0.016, 0);
  const things = view.root.children.filter(o => o.isInstancedMesh && !view.seeds.includes(o));
  assert.ok(view.built > 20 && things.length > 4, `${view.built} squares made, ${things.length} things`);
  // every square within reach is made, and holds the Sim's things of it, a near and a far thing a kind
  const C = P.cell, bi = Math.floor(p.x / C), bj = Math.floor(p.z / C), b = view.blocks.get(bi * 4096 + bj), list = W.props.cell(bi, bj);
  assert.ok(b && b.things && b.things.some(t => t.whole), 'the square she stands in is not made, or not near');
  assert.equal(b.things.reduce((n, t) => n + t.near.count, 0), list.length);
  for (const t of b.things) {
    assert.ok((t.kind !== 'hoodoo' || t.near.visible) && t.near.visible !== t.far.visible && t.near.castShadow === (t.kind !== 'moon-shrooms') && !t.far.castShadow && t.near.count === t.far.count && t.near.material === t.far.material);
    assert.ok(t.near.geometry === view.kinds.get(t.kind).near && t.far.geometry === view.kinds.get(t.kind).far);
    const m = new THREE.Matrix4(), at = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), mine = list.filter(o => o.kind === t.kind), c = new THREE.Color();
    mine.forEach((o, i) => {
      t.near.getMatrixAt(i, m);
      m.decompose(at, q, s);
      const K = P.kinds[o.kind], mid = (K.size[0] + K.size[1]) / 2, ground = W.groundAt(o.x, o.z);
      assert.ok(Math.abs(at.x - o.x) < 1e-3 && Math.abs(at.z - o.z) < 1e-3, 'a thing is not where the Sim has it'); // (a matrix keeps 32 bits a number)
      assert.ok(Math.abs(s.x - o.s / mid) < 1e-4 && Math.abs(s.x - s.y) < 1e-6, 'a thing is not as big as the Sim has it');
      assert.ok(at.y <= ground - PROPS.sink * o.s + 1e-3 && at.y > ground - PROPS.sink * o.s - K.slope * K.base * o.s - 0.5, `a thing ${(at.y - ground).toFixed(2)} m over the ground`);
      t.near.getColorAt(i, c);
      assert.ok(c.g >= PROPS.tint[0] - 1e-6 && c.g <= PROPS.tint[1] + 1e-6);
    });
  }
  // far squares: the far mesh; past a kind's reach: neither
  let far = 0, near = 0;
  for (const q of view.blocks.values())
    for (const t of q.things || []) {
      assert.ok(!(t.near.visible && t.far.visible));
      if (t.near.visible) (near++, assert.ok(t.d < PROPS.near + PROPS.back));
      if (t.far.visible) (far++, assert.ok(t.d >= PROPS.near && t.d < view.reach(t.kind)));
      if (t.d > view.reach(t.kind)) assert.ok(!t.near.visible && !t.far.visible);
    }
  assert.ok(near >= 1 && far > 5, `${near} near things, ${far} far ones`);
  // a low graphics setting draws them less far; the night makes what shines brighter (the material's own light)
  view.setQuality({ vegR: 330, fog: 0.72 });
  view.update(eye, 10, 1);
  for (const q of view.blocks.values()) for (const t of q.things || []) assert.ok(!(t.near.visible || t.far.visible) || t.d < 330);
  const glow = view.kinds.get('obsidian').mat;
  const night = glow.emissiveIntensity;
  view.update(eye, 10.1, 0);
  assert.ok(night > glow.emissiveIntensity && glow.emissiveIntensity > 0 && glow.emissiveMap && !scene.children.some(o => o.isLight), 'the obsidian does not shine more by night');
  // the seeds go once every model has come and been drawn a while; far behind, a square's things are given back
  view.update(eye, 100, 0);
  assert.equal(view.seeds.length, 0);
  view.update({ x: eye.x + 5000, y: eye.y, z: eye.z }, 101, 0);
  assert.ok(!view.blocks.has(bi * 4096 + bj) && !view.root.children.includes(b.things?.[0]?.near));
});

let failed = 0;
const only = process.argv[2];
for (const { name, fn } of tests) {
  if (only && !name.includes(only)) continue;
  const t = Date.now();
  try {
    fn();
    console.log(`  ok  ${name}  (${Date.now() - t} ms)`);
  } catch (e) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0]);
  }
}
const by = {};
for (const p of ALL) by[p.land + '/' + p.kind] = (by[p.land + '/' + p.kind] || 0) + 1;
console.log(`buildIsland: ${BUILT.toFixed(0)} ms; ${ALL.length} things: ${Object.entries(by).map(([k, n]) => `${k} ${n}`).join(', ')}`);
console.log(failed ? `\n${failed} of ${tests.length} failed` : `\nall ${only ? 'chosen' : tests.length} passed`);
process.exit(failed ? 1 : 0);
