// Slice 3 of the island (shared/island.js): the game's forest over the generator's forest map, the lakes' shores
// (the big lake: a level of its own, the world's edge as the sea is), and the deep sea at the half-ring's capes.
// Run: node tools/island-forest-test.js ["a part of a test's name"]
import assert from 'node:assert/strict';
import { VILLAS } from '../shared/config/villa.js';
import { TICK, HERO, FOREST } from '../shared/config/core.js';
import { ISLE } from '../shared/config/island.js';
import { LANDS, LAND, PROOF, LAKES } from '../shared/config/worldgen.js';
import { buildIsland } from '../shared/island.js';
import { newDriver } from '../shared/traffic.js';
import { forwardSpeed } from '../shared/car.js';
import { floorAt } from '../shared/map.js';
import { Sim, NO_INPUT } from '../shared/sim.js';

const began = Date.now(), W = buildIsland(), built = Date.now() - began, G = W.island, VC = W.VC;
const tests = [], test = (name, fn) => tests.push({ name, fn });
const input = over => ({ ...NO_INPUT, ...over });
const RAD = Math.PI / 180;
const road = id => W.roads.find(r => r.id === id);
const landOf = (x, z) => G.land[Math.round((x + G.g.half) / G.g.cell) + Math.round((z + G.g.half) / G.g.cell) * G.g.n];

/** A game with her alone in it, standing at a place. */
function gameAt(x, z, yaw = 0) {
  const sim = new Sim(W);
  Object.assign(sim.hero, { x, z, yaw, y: floorAt(W, x, z, Infinity), vx: 0, vz: 0, vy: 0, air: false, inCar: false });
  return sim;
}
/** A game with her at the wheel of her car, standing at a place, its nose along a yaw. */
function carAt(x, z, yaw) {
  const sim = new Sim(W), c = sim.car;
  Object.assign(c, { x, z, yaw, y: W.groundAt(x, z), vx: 0, vz: 0, vy: 0, spin: 0, air: false });
  Object.assign(sim.hero, { x, z, y: c.y, yaw, inCar: true, vx: 0, vz: 0 });
  return sim;
}
/** A step towards a place: she runs (and jumps now and then), a car is steered at it. */
function stepTo(sim, wheels, x, z, i) {
  const b = wheels ? sim.car : sim.hero, way = Math.atan2(x - b.x, z - b.z);
  if (!wheels) return sim.step(input({ mx: Math.sin(way), mz: Math.cos(way), run: true, aim: way, jump: i % 90 === 0 }));
  const e = Math.atan2(Math.sin(way - b.yaw), Math.cos(way - b.yaw));
  sim.step(input({ throttle: Math.abs(e) > 2.2 ? -1 : 1, steer: Math.max(-1, Math.min(1, e * 2)) }));
}
// (the forest's trees: the kits plant some of their own, an orchard by a farm, a row round a village; those are
// looked at in tools/zone-test.js)
const KIT_TREES = new Set(W.kits.trees.map(t => `${t.x},${t.z}`));
for (const t of W.trees.villa || []) KIT_TREES.add(`${t.x},${t.z}`); // (and the palms of the villas' gardens: villas.js villaTrees)
for (const [x, z] of (W.hopeTown && W.hopeTown.trees) || []) KIT_TREES.add(`${x},${z}`); // (and the town of Hope's street trees and its park's: hope-town.js hopeTrees)
const treesOf = (ix, iz) => W.trees.cell(ix, iz).trees.filter(t => !KIT_TREES.has(`${t.x},${t.z}`));
const cellsBy = (pts, pad) => {
  const keys = new Set();
  for (const p of pts) for (let ix = Math.floor((p[0] - pad) / VC); ix <= Math.floor((p[0] + pad) / VC); ix++) for (let iz = Math.floor((p[1] - pad) / VC); iz <= Math.floor((p[1] + pad) / VC); iz++) keys.add(ix * 4096 + iz);
  return [...keys].map(k => [Math.round(k / 4096), k - Math.round(k / 4096) * 4096]);
};
// every second cell of the island each way, and every cell by a road and the spire: the trees looked at
const SAMPLE = [];
for (let ix = -78; ix < 78; ix += 2) for (let iz = -78; iz < 78; iz += 2) SAMPLE.push([ix, iz]);
const BY_ROADS = cellsBy(W.roads.flatMap(r => r.pts), 24);
// a place deep in the forest of «Лес и озеро», far from every road: the middle of the 64 m cell that is deepest all over
const DEEP = (() => {
  let best = null;
  for (const [ix, iz] of SAMPLE) {
    const x = (ix + 0.5) * VC, z = (iz + 0.5) * VC;
    if (LANDS[landOf(x, z)].key !== 'woods' || W.roadNear(x, z, 250)) continue;
    let deep = 0;
    for (let a = -300; a <= 300; a += 60) for (let b = -300; b <= 300; b += 60) deep += W.forest.depth(x + a, z + b) >= 1 ? 1 : 0;
    if (!best || deep > best.deep) best = { x, z, deep };
  }
  return best;
})();

test('the places the tests are played at are what they are taken for', () => {
  assert.ok(DEEP && DEEP.deep > 100, `the deep place of the forest: ${DEEP && DEEP.deep} of 121 points round it are deep forest`);
  assert.equal(W.zoneAt(DEEP.x, DEEP.z), 'forest');
  assert.ok(W.rivers.length === 0 && G.lakes.some(l => l.name === LAKES[0].name), 'rivers on the island, or no big lake');
});

test('the forest stands where the generator\'s forest map says: in each land its share is the plan\'s; thick where the map is thick, thin at its edge, none off it', () => {
  // the share of each land's cells (every second one each way) that are the game's forest
  const n = G.g.n, all = LANDS.map(() => 0), wood = LANDS.map(() => 0);
  for (let j = 0; j < n; j += 2)
    for (let i = 0; i < n; i += 2) {
      const l = G.land[i + j * n], x = i * G.g.cell - G.g.half, z = j * G.g.cell - G.g.half;
      all[l]++;
      if (W.forest.depth(x, z) > 0) wood[l]++;
      if (G.places.some(p => Math.hypot(p.x - x, p.z - z) < ISLE.places.clear[p.kind] + ISLE.places.fade) || W.sites.some(s => Math.hypot(s.x - x, s.z - z) < s.r + ISLE.sites.zone + ISLE.places.fade) || W.villas.some(v => Math.hypot(v.x - x, v.z - z) < VILLAS.grounds + ISLE.places.fade) || (W.town && Math.hypot(W.town.x - x, W.town.z - z) < W.town.r + ISLE.places.fade) || (W.hopeTown && Math.hypot(W.hopeTown.x - x, W.hopeTown.z - z) < W.hopeTown.r + ISLE.places.fade)) {
        // (a place of the plan is a clearing, and so is its lot by the road and the town of Hope: no forest in it, and its edge thins out)
        if (G.places.some(p => Math.hypot(p.x - x, p.z - z) < ISLE.places.clear[p.kind])) assert.equal(W.forest.depth(x, z), 0, `forest in a place of the plan at ${x}, ${z}`);
        continue;
      }
      assert.equal(W.forest.depth(x, z) > 0, G.forest[i + j * n] > 0, `at ${x}, ${z} the map says ${G.forest[i + j * n]}, the game's forest is ${W.forest.depth(x, z).toFixed(2)} deep`);
      assert.ok(Math.abs(W.biomeW(x, z).forest - (G.forest[i + j * n] ? 0.5 + (0.5 * (G.forest[i + j * n] / 255 - ISLE.forest.edge)) / (1 - ISLE.forest.edge) : 0)) < 1e-6);
    }
  const said = [];
  LANDS.forEach((L, l) => {
    if (!all[l] || l === LAND.sea) return;
    const share = wood[l] / all[l];
    said.push(`${L.key} ${(share * 100).toFixed(0)}%`);
    assert.ok(Math.abs(share - (L.forest || 0)) < PROOF.forest, `${L.key}: ${(share * 100).toFixed(1)}% forest, the plan has ${((L.forest || 0) * 100).toFixed(0)}%`);
  });
  console.log('      forest by land: ' + said.join(', '));
  // smooth between the cells: no jump of the forest's share over a metre
  for (let k = 0; k < 4000; k++) {
    const x = DEEP.x - 2000 + k, a = W.biomeW(x, DEEP.z).forest, b = W.biomeW(x + 1, DEEP.z).forest;
    assert.ok(Math.abs(a - b) < 0.09, `the forest's share jumps from ${a.toFixed(2)} to ${b.toFixed(2)} in a metre at ${x}`);
  }
  // the trees: thick where it is deep, fewer at its edge, none where there is no forest
  let deepN = 0, deepT = 0, thinN = 0, thinT = 0, total = 0;
  for (const [ix, iz] of SAMPLE) {
    const T = treesOf(ix, iz), d = W.forest.depth((ix + 0.5) * VC, (iz + 0.5) * VC), x = (ix + 0.5) * VC, z = (iz + 0.5) * VC;
    total += T.length;
    for (const t of T) assert.ok(W.forest.depth(t.x, t.z) > 0 && t.kind === 'gold' && t.h >= FOREST.h[0] && t.r >= FOREST.r[0], 'a tree out of the forest, or not a tree of the forest');
    if (W.roadNear(x, z, 120) || W.waterAt(x, z) > -Infinity) continue;
    let all1 = true, some = false;
    for (let a = 0; a <= 64; a += 16) for (let b = 0; b <= 64; b += 16) (W.forest.depth(ix * VC + a, iz * VC + b) >= 1 ? (some = true) : (all1 = false));
    if (all1 && W.slopeAt(x, z).s < 0.3) deepN++, (deepT += T.length);
    else if (!some && d > 0 && d < 0.4) thinN++, (thinT += T.length);
  }
  const per = (VC / FOREST.step) ** 2;
  console.log(`      trees: about ${Math.round((total * 9) / 1000)} thousand on the island; ${(deepT / deepN).toFixed(0)} a cell of 64 m deep in the forest (${deepN} cells), ${(thinT / thinN).toFixed(0)} at its edge (${thinN} cells)`);
  assert.ok(deepN > 200 && deepT / deepN > per * FOREST.fill * 0.85, `deep in the forest ${(deepT / deepN).toFixed(0)} trees a cell, of ${per} points`);
  assert.ok(thinN > 20 && thinT / thinN < (deepT / deepN) * 0.6, `at the forest's edge ${(thinT / thinN).toFixed(0)} trees a cell`);
});

test('the same forest from the same seed, whatever is asked first', () => {
  const V = buildIsland(), cells = [[Math.floor(DEEP.x / VC), Math.floor(DEEP.z / VC)], ...BY_ROADS.filter((_, i) => i % 400 === 0)];
  const print = (M, [ix, iz]) => M.trees.cell(ix, iz).trees.map(t => `${t.x.toFixed(3)},${t.z.toFixed(3)},${t.r.toFixed(3)},${t.h.toFixed(2)}`).join(';');
  for (const c of [...cells].reverse()) assert.equal(print(V, c), print(W, c), `the cell ${c} has other trees on a second island`);
  assert.ok(print(W, cells[0]).length > 1000);
});

test('no trunk stands on a way (a road, the railway, a bridge\'s ramps) or within a car\'s width of its edge', () => {
  let n = 0, nearest = Infinity;
  const kinds = {};
  for (const [ix, iz] of BY_ROADS)
    for (const t of treesOf(ix, iz)) {
      const near = W.roadNear(t.x, t.z, 30);
      n++;
      if (!near) continue;
      kinds[near.road.kind] = (kinds[near.road.kind] || 0) + 1;
      nearest = Math.min(nearest, near.edge - t.r);
      assert.ok(near.edge - t.r >= FOREST.road - 1e-6, `a trunk ${(near.edge - t.r).toFixed(2)} m from the edge of ${near.road.id} at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`);
    }
  assert.ok(n > 20000 && nearest < FOREST.road + 0.5, `${n} trees by the roads, the nearest ${nearest.toFixed(2)} m from an edge`);
  // every kind of way has trees by it somewhere (within 30 m), and is clear of them; the ways and the passes' roads run through deep forest
  for (const kind of ['tract', 'side', 'lane']) assert.ok(kinds[kind] > 20, `${kinds[kind] || 0} trees by a ${kind} way`);
  for (const kind of ['tract', 'side']) {
    const by = W.roads.filter(r => r.kind === kind).flatMap(r => r.pts).filter(p => W.forest.depth(p[0], p[1]) >= 1);
    assert.ok(by.length > 20, `no ${kind} way runs through deep forest (${by.length} points)`);
  }
});

test('no trunk stands in water, on the cliffs\' belt, on ground too steep, by the spire, in a place of the plan', () => {
  const C = ISLE.cliff, SP = ISLE.spire, shores = [];
  for (let c = 0; c < G.lake.length; c += 7) if (G.lake[c]) shores.push([(c % G.g.n) * G.g.cell - G.g.half, Math.floor(c / G.g.n) * G.g.cell - G.g.half]);
  let n = 0;
  for (const [ix, iz] of [...SAMPLE, ...BY_ROADS, ...cellsBy(G.places.map(p => [p.x, p.z]), 160), ...cellsBy(shores, 40)])
    for (const t of treesOf(ix, iz)) {
      const g = W.groundAt(t.x, t.z), at = `at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`;
      n++;
      assert.ok(!(W.waterAt(t.x, t.z) > g) && !W.seaAt(t.x, t.z) && g > 0, 'a trunk in water ' + at);
      assert.ok(g < C.from || g > C.to, 'a trunk on the cliffs\' belt ' + at);
      assert.ok(W.slopeAt(t.x, t.z).s <= FOREST.slope, 'a trunk on ground too steep ' + at);
      assert.ok(Math.hypot(t.x - SP.x, t.z - SP.z) > SP.r * 1.07 + FOREST.room, 'a trunk in the spire ' + at);
      for (const p of G.places) assert.ok(Math.hypot(t.x - p.x, t.z - p.z) >= ISLE.places.clear[p.kind], `a trunk in ${p.name} ` + at);
      assert.ok(!W.solids.near(t.x - 0.01, t.z - 0.01, t.x + 0.01, t.z + 0.01, b => !b.small), 'a trunk inside a wall ' + at);
    }
  assert.ok(n > 100000, `${n} trees looked at`);
  // and where the game begins: clear ground, her car free
  assert.ok(!W.col.blocked(W.start.x, W.start.z) && !W.col.blocked(W.carStart.x, W.carStart.z) && W.zoneAt(W.start.x, W.start.z) === 'village');
});

/** The game's own driver (traffic.js) along a route of roads; what happened on the way. */
function drive(route) {
  const sim = new Sim(W), legs = route.map(([id, dir]) => ({ ri: W.roads.findIndex(r => r.id === id), dir })), pts = [];
  legs.forEach((leg, k) => {
    const rd = W.roads[leg.ri], n = rd.pts.length, near = p => rd.pts.reduce((b, q, i) => (Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(rd.pts[b][0] - p[0], rd.pts[b][1] - p[1]) ? i : b), 0);
    const a = k ? near(pts.at(-1).p) : leg.dir > 0 ? 1 : n - 2, next = legs[k + 1] && W.roads[legs[k + 1].ri];
    // (where it leaves this road for the next: the end of the next it comes onto, or, where this road itself ends on the next one's side, its own end)
    const end = leg.dir > 0 ? n - 1 : 0, onNext = next && next.pts.some(q => Math.hypot(q[0] - rd.pts[end][0], q[1] - rd.pts[end][1]) < 12);
    const b = !next || onNext ? end : near(next.pts[legs[k + 1].dir > 0 ? 0 : next.pts.length - 1]);
    for (let i = a; leg.dir > 0 ? i <= b : i >= b; i += leg.dir) pts.push({ p: rd.pts[i], ri: leg.ri, i, far: pts.length ? pts.at(-1).far + Math.hypot(rd.pts[i][0] - pts.at(-1).p[0], rd.pts[i][1] - pts.at(-1).p[1]) : 0 });
  });
  const first = pts[0], t0 = W.roads[first.ri].tan[first.i], dir0 = legs[0].dir;
  const c = sim.addCar({ type: 'sedan', color: 0x3c6e9e, x: first.p[0] + t0[1] * dir0 * -3, z: first.p[1] + t0[0] * dir0 * 3, yaw: Math.atan2(t0[0] * dir0, t0[1] * dir0) });
  c.driver = newDriver(first.ri, first.i, dir0);
  const out = { steps: 0, total: pts.at(-1).far, far: 0, arrived: false, hits: 0, hitAt: '', wood: 0, deep: 0, wet: 0, forded: 0, c };
  let at = 0, v0 = 0, mark = 0, markAt = 0;
  for (; out.steps < 4000 / TICK; out.steps++) {
    while (at < pts.length - 1 && Math.hypot(pts[at + 1].p[0] - c.x, pts[at + 1].p[1] - c.z) <= Math.hypot(pts[at].p[0] - c.x, pts[at].p[1] - c.z)) at++;
    let g = at;
    while (g < pts.length - 1 && pts[g].far - pts[at].far < 150) g++;
    c.driver.goal = { x: pts[g].p[0], z: pts[g].p[1] };
    c.driver.flip = 1;
    if (c.driver.turn && !legs.some(l => l.ri === c.driver.turn.to[0])) c.driver.turn = null; // (it keeps to the route: tools/island-test.js drive)
    sim.step(NO_INPUT);
    out.far = pts[at].far;
    const v = forwardSpeed(c), here = `${W.roads[pts[at].ri].id} point ${pts[at].i} (${c.x.toFixed(0)}, ${c.z.toFixed(0)})`;
    // a crash: more speed lost in a step than its brakes take
    if (v0 - v > 1.5) out.hits++, (out.hitAt ||= here);
    v0 = v;
    const d = W.forest.depth(c.x, c.z);
    if (d > 0) out.wood++;
    if (d >= 1) out.deep++;
    if (W.waterAt(c.x, c.z) > c.y + 0.05) out.wet++, (out.forded = Math.max(out.forded, W.waterAt(c.x, c.z) - c.y));
    if (out.steps - mark >= 6 / TICK) {
      assert.ok(out.far - markAt > 0.5 || at >= pts.length - 3, 'the car hangs at ' + here);
      (mark = out.steps), (markAt = out.far);
    }
    assert.ok(Math.hypot(pts[at].p[0] - c.x, pts[at].p[1] - c.z) < 40, 'the car left its road at ' + here);
    if (at >= pts.length - 2 && Math.hypot(pts.at(-1).p[0] - c.x, pts.at(-1).p[1] - c.z) < 25) {
      out.arrived = true;
      break;
    }
  }
  return out;
}

test('a driver takes the east way through the forest lands, from Город Надежды to Последний бастион, then the gate\'s road to МИД, and never touches a tree', () => {
  const r = drive([['east', 1], ['west', 1], ['gate', 1], ['bridge', 1], ['mid', 1]]); // (the east way meets the west one just before the bastion: its last metres are the west way's)
  console.log(`      the drive: ${(r.total / 1000).toFixed(1)} km, ${(r.wood * TICK / 60).toFixed(1)} min of it in the forest (${(r.deep * TICK / 60).toFixed(1)} deep in it); crashes ${r.hits} ${r.hitAt}`);
  assert.ok(r.arrived, `it did not arrive: ${(r.far / 1000).toFixed(1)} of ${(r.total / 1000).toFixed(1)} km`);
  assert.equal(r.hits, 0, 'it hit something at ' + r.hitAt);
  assert.equal(r.wet, 0, 'it drove through water');
  assert.ok(r.wood * TICK > 60 && r.deep * TICK > 25, 'the east way does not run through the forest');
});

test('the side roads and the south pass\'s road through the forest are driven too', () => {
  let wood = 0;
  for (const id of ['to-minsk', 'to-wars', 'to-fishers', 'to-bobr', 'south']) {
    const r = drive([[id, 1]]);
    assert.ok(r.arrived, `${id}: it did not arrive: ${(r.far / 1000).toFixed(1)} of ${(r.total / 1000).toFixed(1)} km`);
    assert.equal(r.hits, 0, `${id}: it hit something at ${r.hitAt}`);
    assert.equal(r.wet, 0, `${id}: it drove through water`);
    wood += r.wood;
  }
  assert.ok(wood * TICK > 20, 'the side roads do not run through the forest');
});

test('a car driven off the Tract into the deep forest hits a trunk and does not get far', () => {
  let tried = 0;
  for (const T of ['east', 'south'].map(road))
  for (let k = 0, i = 0; k < 4; k++) {
    // (deep forest on the road and 60 m to its left, and nothing laid in the car's way there: no lane to a stop, no kit's clearing)
    const wild = i => [30, 60, 90, 120].every(d => {
      const px = T.pts[i][0] - T.tan[i][1] * d, pz = T.pts[i][1] + T.tan[i][0] * d;
      return W.roadClear(px, pz, 25) && !W.kits.sets.some(s => Math.hypot(s.x - px, s.z - pz) < s.r + 25);
    });
    for (i += 40; i < T.pts.length - 2 && !(W.forest.depth(T.pts[i][0] - T.tan[i][1] * 60, T.pts[i][1] + T.tan[i][0] * 60) >= 1 && W.forest.depth(T.pts[i][0], T.pts[i][1]) >= 1 && !T.deck[i] && wild(i)); ) i++;
    if (i >= T.pts.length - 2) break;
    const [x, z] = T.pts[i], nx = -T.tan[i][1], nz = T.tan[i][0], sim = carAt(x, z, Math.atan2(nx, nz)), c = sim.car;
    let hit = false, v0 = 0;
    for (let s = 0; s < 8 / TICK; s++) {
      sim.step(input({ throttle: 1 }));
      if (v0 - forwardSpeed(c) > 1.5) hit = true;
      v0 = forwardSpeed(c);
    }
    tried++;
    assert.ok(hit && (c.x - x) * nx + (c.z - z) * nz < 90, `off the Tract at ${i} the car went ${((c.x - x) * nx + (c.z - z) * nz).toFixed(0)} m into the forest${hit ? '' : ' and hit nothing'}`);
  }
  assert.ok(tried >= 4);
});

test('she walks 200 m between the trunks deep in the forest: stopped by one she steps round it, never inside one', () => {
  const sim = gameAt(DEEP.x + 1.2, DEEP.z + 1.2), h = sim.hero;
  // (the trunks are tried, not the woods' creatures: since their packs grew denser they felled her on the way, and she rose far off)
  Object.assign(sim.monsters, { packs: [], loose: [] });
  sim.raid.next = Infinity;
  const inTrunk = () => treesOf(Math.floor(h.x / VC), Math.floor(h.z / VC)).some(t => Math.abs(t.x - h.x) < t.r && Math.abs(t.z - h.z) < t.r);
  let best = 0, since = 0, aside = 0, turns = 0, i = 0;
  for (; i < 120 / TICK && h.x - DEEP.x < 200; i++) {
    assert.ok(!inTrunk(), `she is inside a trunk after ${(i * TICK).toFixed(1)} s`);
    if (h.x - DEEP.x > best + 0.02) (best = h.x - DEEP.x), (since = 0);
    else if ((since += TICK) > 0.33 && aside <= 0) (aside = 0.5), (since = 0), turns++;
    aside -= TICK;
    sim.step(input(aside > 0 ? { mx: 0, mz: 1, aim: 0 } : { mx: 1, mz: 0, aim: Math.PI / 2 }));
  }
  assert.ok(h.x - DEEP.x >= 200, `in 120 s she got ${(h.x - DEEP.x).toFixed(0)} m, stepping aside ${turns} times`);
  assert.ok(i * TICK < (200 / HERO.walk) * 1.8, `200 m at ${HERO.walk} m/s took her ${(i * TICK).toFixed(0)} s`);
  // between any two trunks there she passes
  const T = [];
  for (let ix = Math.floor(DEEP.x / VC) - 1; ix <= Math.floor(DEEP.x / VC) + 4; ix++) for (let iz = Math.floor(DEEP.z / VC) - 1; iz <= Math.floor(DEEP.z / VC) + 1; iz++) T.push(...treesOf(ix, iz));
  let gap = Infinity;
  for (let a = 0; a < T.length; a++) for (let b = a + 1; b < T.length; b++) gap = Math.min(gap, Math.max(Math.abs(T[a].x - T[b].x), Math.abs(T[a].z - T[b].z)) - T[a].r - T[b].r);
  assert.ok(T.length > 1500 && gap > 2 * HERO.r, `the narrowest gap between two of ${T.length} trunks is ${gap.toFixed(2)} m, she is ${2 * HERO.r} m wide`);
});

// ---------------------------------------------------------------- the lakes, the capes
test('the lakes\' shores meet the water: under a lake\'s cells the ground lies under its level in the middle; past its water\'s edge the land is not under it', () => {
  const { n, cell, half } = G.g, drawn = new Uint16Array(n * n);
  for (let j = 1; j < n - 1; j++)
    for (let i = 1; i < n - 1; i++) {
      let id = G.lake[i + j * n];
      for (let b = -1; b <= 1 && !id; b++) for (let a = -1; a <= 1 && !id; a++) id = G.lake[i + a + (j + b) * n];
      drawn[i + j * n] = id; // (the squares the page lays a lake's water in: its cells and a ring round them)
    }
  let cells = 0, edges = 0, low = 0;
  for (let j = 2; j < n - 2; j++)
    for (let i = 2; i < n - 2; i++) {
      const id = drawn[i + j * n], x = i * cell - half, z = j * cell - half;
      if (!id) continue;
      const level = G.lakes[id - 1].level;
      if (G.lake[i + j * n]) cells++, assert.ok(W.groundAt(x, z) < level && W.waterAt(x, z) >= level, `a lake's cell at ${x}, ${z} is dry`);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (drawn[i + a + (j + b) * n]) continue;
        for (const t of [-8, 0, 8]) {
          const px = x + a * 10.5 + (a ? 0 : t), pz = z + b * 10.5 + (b ? 0 : t);
          edges++;
          if (level - W.groundAt(px, pz) > 0.3) low++;
        }
      }
    }
  console.log(`      lakes: ${G.lakes.length}, ${cells} cells; past the water's edge the land lies under its level at ${low} of ${edges} places`);
  assert.ok(cells > 1000 && low < edges * 0.01, `past the water's edge the land lies under the lake's level at ${low} of ${edges} places`);
});

test('the big lake is the world\'s edge: she and a car run at it from every side and wade in no deeper than one may', () => {
  const L = G.lakes.find(l => l.name === LAKES[0].name);
  let came = 0, runs = 0;
  for (let k = 0; k < 12; k++)
    for (const wheels of [false, true]) {
      // from the land 120 m past the shore on a bearing from its middle, straight at its middle
      const ux = Math.cos((k * 30 + 7) * RAD), uz = Math.sin((k * 30 + 7) * RAD);
      let d = 0;
      while (W.waterAt(L.x + ux * d, L.z + uz * d) > W.groundAt(L.x + ux * d, L.z + uz * d)) d += 4;
      const sx = L.x + ux * (d + 120), sz = L.z + uz * (d + 120);
      if (W.col.blocked(sx, sz) || W.roadNear(sx, sz, 8)) continue;
      const sim = wheels ? carAt(sx, sz, Math.atan2(-ux, -uz)) : gameAt(sx, sz), b = wheels ? sim.car : sim.hero;
      let deepest = 0;
      for (let i = 0; i < 30 / TICK; i++) {
        stepTo(sim, wheels, L.x, L.z, i);
        deepest = Math.max(deepest, L.level - W.groundAt(b.x, b.z));
      }
      runs++;
      if (deepest > ISLE.wade * 0.5) came++; // (a trunk on the way may have stopped it before the water)
      assert.ok(deepest < ISLE.wade + 0.6, `${wheels ? 'a car' : 'she'} went ${deepest.toFixed(2)} m deep into ${L.name}, from the bearing ${k * 30 + 7}`);
      assert.ok(Math.hypot(b.x - L.x, b.z - L.z) > d - 200, `${wheels ? 'a car' : 'she'} came to the middle of ${L.name}`);
    }
  console.log(`      ${runs} runs at ${L.name} (${(L.area / 1e6).toFixed(1)} km², its level ${L.level.toFixed(1)} m), ${came} came into the water`);
  assert.ok(runs >= 18 && came > runs * 0.6, `${came} of ${runs} runs came into the water`);
});

test('the sea at the half-ring\'s capes is deep at their foot: a few metres off their rock, deeper than one wades', () => {
  const { n, cell, half } = G.g;
  let foot = 0, shallowest = Infinity;
  for (let c = 0; c < n * n; c++) {
    if (G.land[c] !== LAND.rim || G.h[c] < 20) continue; // (the ring's rock where it stands high over the water)
    const ix = c % n, iz = (c - ix) / n;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (G.land[ix + a + (iz + b) * n] !== LAND.sea) continue;
      const x = ix * cell - half + a * 22, z = iz * cell - half + b * 22, deep = W.sea - W.groundAt(x, z); // (12 m past the rock's cell)
      foot++;
      shallowest = Math.min(shallowest, deep);
      assert.ok(deep > ISLE.wade + 0.5, `the sea is ${deep.toFixed(1)} m deep 12 m off the cape's rock at ${x}, ${z}`);
    }
  }
  console.log(`      ${foot} places of the capes' rock by the sea, the water 12 m off it ${shallowest.toFixed(1)} m deep at the least`);
  assert.ok(foot > 20, `${foot} places of the capes' shore`);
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
console.log(`buildIsland: ${built} ms`);
console.log(failed ? `\n${failed} of ${tests.length} failed` : `\nall ${only ? 'chosen' : tests.length} passed`);
process.exit(failed ? 1 : 0);
