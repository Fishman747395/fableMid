// Slice 3 of the island (shared/island.js): the game's forest over the generator's forest map, the rivers in their
// beds, the lakes' shores, and the west wall that shuts the way north from Город Надежды.
// Run: node tools/island-forest-test.js ["a part of a test's name"]
import assert from 'node:assert/strict';
import { TICK, HERO, FOREST } from '../shared/config/core.js';
import { ISLE } from '../shared/config/island.js';
import { LANDS, LAND, PROOF } from '../shared/config/worldgen.js';
import { buildIsland } from '../shared/island.js';
import { newDriver } from '../shared/traffic.js';
import { forwardSpeed } from '../shared/car.js';
import { floorAt } from '../shared/map.js';
import { Sim, NO_INPUT } from '../shared/sim.js';

const began = Date.now(), W = buildIsland(), built = Date.now() - began, G = W.island, VC = W.VC, IR = ISLE.river;
const tests = [], test = (name, fn) => tests.push({ name, fn });
const input = over => ({ ...NO_INPUT, ...over });
const RAD = Math.PI / 180;
// a point by its distance from МИД and its bearing (the plan's degrees: 0 east, anticlockwise, north up)
const polar = (r, deg) => ({ x: r * Math.cos(deg * RAD), z: -r * Math.sin(deg * RAD) });
const bearing = b => ((Math.atan2(-b.z, b.x) / RAD) + 360) % 360;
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
const treesOf = (ix, iz) => W.trees.cell(ix, iz).trees;
const cellsBy = (pts, pad) => {
  const keys = new Set();
  for (const p of pts) for (let ix = Math.floor((p[0] - pad) / VC); ix <= Math.floor((p[0] + pad) / VC); ix++) for (let iz = Math.floor((p[1] - pad) / VC); iz <= Math.floor((p[1] + pad) / VC); iz++) keys.add(ix * 4096 + iz);
  return [...keys].map(k => [Math.round(k / 4096), k - Math.round(k / 4096) * 4096]);
};
// every third cell of the island each way, and every cell by a road, a tunnel's mouth and the spire: the trees looked at
const SAMPLE = [];
for (let ix = -156; ix < 156; ix += 3) for (let iz = -156; iz < 156; iz += 3) SAMPLE.push([ix, iz]);
const BY_ROADS = cellsBy(W.roads.flatMap(r => r.pts), 24);
// a place deep in the Moon forest, far from every road and river: the middle of the 64 m cell that is deepest all over
const DEEP = (() => {
  let best = null;
  for (const [ix, iz] of SAMPLE) {
    const x = (ix + 0.5) * VC, z = (iz + 0.5) * VC;
    if (LANDS[landOf(x, z)].key !== 'moon' || W.roadNear(x, z, 400) || W.riverAt(x, z, 300)) continue;
    let deep = 0;
    for (let a = -300; a <= 300; a += 60) for (let b = -300; b <= 300; b += 60) deep += W.forest.depth(x + a, z + b) >= 1 ? 1 : 0;
    if (!best || deep > best.deep) best = { x, z, deep };
  }
  return best;
})();

test('the places the tests are played at are what they are taken for', () => {
  assert.ok(DEEP && DEEP.deep > 100, `the deep place of the Moon forest: ${DEEP && DEEP.deep} of 121 points round it are deep forest`);
  assert.equal(W.zoneAt(DEEP.x, DEEP.z), 'forest');
  assert.ok(W.rivers.length >= 12 && W.roads.some(r => r.ford.some(Boolean)) && W.decks.some(d => d.kind === 'river'));
  assert.ok(LANDS[landOf(polar(7000, 181.5).x, polar(7000, 181.5).z)].key === 'cliffs', 'the west wall does not stand on the west cliffs');
});

test('the forest stands where the generator\'s forest map says: in each land its share is the plan\'s; thick where the map is thick, thin at its edge, none off it', () => {
  // the share of each land's cells (every second one each way) that are the game's forest
  const n = G.g.n, all = LANDS.map(() => 0), wood = LANDS.map(() => 0);
  for (let j = 0; j < n; j += 2)
    for (let i = 0; i < n; i += 2) {
      const l = G.land[i + j * n], x = i * G.g.cell - G.g.half, z = j * G.g.cell - G.g.half;
      all[l]++;
      if (W.forest.depth(x, z) > 0) wood[l]++;
      if (G.places.some(p => Math.hypot(p.x - x, p.z - z) < ISLE.places.clear[p.kind] + ISLE.places.fade) || W.sites.some(s => Math.hypot(s.x - x, s.z - z) < s.r + ISLE.sites.zone + ISLE.places.fade)) {
        // (a place of the plan is a clearing, and so is its lot by the road: no forest in it, and its edge thins out)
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
    if (W.roadNear(x, z, 120) || W.riverAt(x, z, 80) || W.waterAt(x, z) > -Infinity) continue;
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

test('no trunk stands on a way (a road, a track, the railway, a bridge\'s ramps, a tunnel\'s mouth) or within a car\'s width of its edge', () => {
  let n = 0, nearest = Infinity;
  for (const [ix, iz] of BY_ROADS)
    for (const t of treesOf(ix, iz)) {
      const near = W.roadNear(t.x, t.z, 30);
      n++;
      if (!near) continue;
      nearest = Math.min(nearest, near.edge - t.r);
      assert.ok(near.edge - t.r >= FOREST.road - 1e-6, `a trunk ${(near.edge - t.r).toFixed(2)} m from the edge of ${near.road.id} at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`);
    }
  assert.ok(n > 50000 && nearest < FOREST.road + 0.5, `${n} trees by the roads, the nearest ${nearest.toFixed(2)} m from an edge`);
  // every kind of way has trees by it somewhere, and is clear of them
  for (const kind of ['tract', 'old', 'side', 'dirt', 'rail']) {
    const by = W.roads.filter(r => r.kind === kind).flatMap(r => r.pts).filter(p => W.forest.depth(p[0], p[1]) >= 1);
    assert.ok(by.length > 20, `no ${kind} way runs through deep forest (${by.length} points)`);
  }
});

test('no trunk stands in water, on the cliffs\' belt, on ground too steep, in a tunnel\'s wall, by the spire, by the west wall, in a place of the plan', () => {
  const C = ISLE.cliff, SP = ISLE.spire, M = ISLE.roads.mouth, wl = W.wall, wd = Math.hypot(wl.x1 - wl.x0, wl.z1 - wl.z0);
  const mouths = W.tunnels.flatMap(t => t.mouths.map(m => ({ ...m, half: t.w / 2 + M.wide })));
  let n = 0, wettest = Infinity;
  for (const [ix, iz] of [...SAMPLE, ...BY_ROADS, ...cellsBy(mouths.map(m => [m.x, m.z]), 80), ...cellsBy(G.places.map(p => [p.x, p.z]), 160), ...cellsBy(W.rivers.flatMap(r => r.pts.filter((_, i) => i % 5 === 0)), 20)])
    for (const t of treesOf(ix, iz)) {
      const g = W.groundAt(t.x, t.z), at = `at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`;
      n++;
      assert.ok(!(W.waterAt(t.x, t.z) > g) && !W.seaAt(t.x, t.z) && g > 0, 'a trunk in water ' + at);
      const r = W.riverAt(t.x, t.z, 40);
      if (r) wettest = Math.min(wettest, r.d - r.r.w / 2), assert.ok(r.d - r.r.w / 2 >= FOREST.river, `a trunk ${(r.d - r.r.w / 2).toFixed(1)} m from a river's water ` + at);
      assert.ok(g < C.from || g > C.to, 'a trunk on the cliffs\' belt ' + at);
      assert.ok(W.slopeAt(t.x, t.z).s <= FOREST.slope, 'a trunk on ground too steep ' + at);
      assert.ok(Math.hypot(t.x - SP.x, t.z - SP.z) > SP.r * 1.07 + FOREST.room, 'a trunk in the spire ' + at);
      assert.ok(Math.abs((t.x - wl.x0) * (wl.z1 - wl.z0) - (t.z - wl.z0) * (wl.x1 - wl.x0)) / wd > wl.reach || LANDS[landOf(t.x, t.z)].key !== 'cliffs', 'a trunk on the west wall ' + at);
      for (const m of mouths) {
        const along = (t.x - m.x) * m.dx + (t.z - m.z) * m.dz, across = Math.abs((t.z - m.z) * m.dx - (t.x - m.x) * m.dz);
        assert.ok(!(along > -FOREST.room + 1 && along < M.thick + 1 + FOREST.room && across < m.half + 1 + FOREST.room - 1), 'a trunk in a tunnel\'s wall ' + at);
      }
      for (const p of G.places) assert.ok(Math.hypot(t.x - p.x, t.z - p.z) >= ISLE.places.clear[p.kind], `a trunk in ${p.name} ` + at);
      assert.ok(!W.solids.near(t.x - 0.01, t.z - 0.01, t.x + 0.01, t.z + 0.01, b => !b.small), 'a trunk inside a wall ' + at);
    }
  assert.ok(n > 300000 && wettest < FOREST.river + 1, `${n} trees looked at; the nearest to a river ${wettest.toFixed(1)} m from its water`);
  // and where the game begins: clear ground, her car free
  assert.ok(!W.col.blocked(W.start.x, W.start.z) && !W.col.blocked(W.carStart.x, W.carStart.z) && W.zoneAt(W.start.x, W.start.z) === 'village');
});

/** The game's own driver (traffic.js) along a route of roads; what happened on the way. */
function drive(route) {
  const sim = new Sim(W), legs = route.map(([id, dir]) => ({ ri: W.roads.findIndex(r => r.id === id), dir })), pts = [];
  legs.forEach((leg, k) => {
    const rd = W.roads[leg.ri], n = rd.pts.length, near = p => rd.pts.reduce((b, q, i) => (Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(rd.pts[b][0] - p[0], rd.pts[b][1] - p[1]) ? i : b), 0);
    const a = k ? near(pts.at(-1).p) : leg.dir > 0 ? 1 : n - 2, next = legs[k + 1] && W.roads[legs[k + 1].ri];
    const b = next ? near(next.pts[legs[k + 1].dir > 0 ? 0 : next.pts.length - 1]) : leg.dir > 0 ? n - 1 : 0;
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

test('a driver takes the Tract through the forest lands, from Город Надежды to the pass and on to МИД, and never touches a tree', () => {
  const r = drive([['tract', 1], ['ring:0', -1], ['mid-out', 1], ['bridge', 1], ['mid-in', 1]]);
  console.log(`      the drive: ${(r.total / 1000).toFixed(1)} km, ${(r.wood * TICK / 60).toFixed(1)} min of it in the forest (${(r.deep * TICK / 60).toFixed(1)} deep in it); crashes ${r.hits} ${r.hitAt}`);
  assert.ok(r.arrived, `it did not arrive: ${(r.far / 1000).toFixed(1)} of ${(r.total / 1000).toFixed(1)} km`);
  assert.equal(r.hits, 0, 'it hit something at ' + r.hitAt);
  assert.equal(r.wet, 0, 'it drove through water');
  assert.ok(r.wood * TICK > 240 && r.deep * TICK > 120, 'the Tract does not run through the forest');
});

test('the Moon forest\'s own road and a track through the woods are driven too, the track through its ford', () => {
  for (const id of ['moon', 'dirt-6', 'dirt-1']) {
    const r = drive([[id, 1]]);
    assert.ok(r.arrived, `${id}: it did not arrive: ${(r.far / 1000).toFixed(1)} of ${(r.total / 1000).toFixed(1)} km`);
    assert.equal(r.hits, 0, `${id}: it hit something at ${r.hitAt}`);
    if (road(id).ford.some(Boolean)) assert.ok(r.wet > 0 && r.forded < ISLE.wade && r.forded > 0.1, `${id}: through its ford the water came ${r.forded.toFixed(2)} m up the car`);
    else assert.equal(r.wet, 0, `${id}: it drove through water`);
  }
});

test('a car driven off the Tract into the deep forest hits a trunk and does not get far', () => {
  const T = road('tract');
  let i = 0, tried = 0;
  for (let k = 0; k < 6; k++) {
    for (i += 40; i < T.pts.length - 2 && !(W.forest.depth(T.pts[i][0] - T.tan[i][1] * 60, T.pts[i][1] + T.tan[i][0] * 60) >= 1 && W.forest.depth(T.pts[i][0], T.pts[i][1]) >= 1 && !W.riverAt(T.pts[i][0], T.pts[i][1], 150) && !T.deck[i]); ) i++;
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

test('she walks 200 m between the trunks deep in the Moon forest: stopped by one she steps round it, never inside one', () => {
  const sim = gameAt(DEEP.x + 1.2, DEEP.z + 1.2), h = sim.hero, inTrunk = () => treesOf(Math.floor(h.x / VC), Math.floor(h.z / VC)).some(t => Math.abs(t.x - h.x) < t.r && Math.abs(t.z - h.z) < t.r);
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

// ---------------------------------------------------------------- the rivers and the lakes
// a river's points with the way across it there: [x, z, nx, nz, the water's level, its width, m along it]
const across = r => {
  let far = 0;
  return r.pts.map((p, i) => {
    const a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(r.pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    far += i ? Math.hypot(p[0] - a[0], p[1] - a[1]) : 0;
    return [p[0], p[1], -(b[1] - a[1]) / l, (b[0] - a[0]) / l, r.wl[i], r.ws[i], far];
  });
};
const crossed = (x, z) => W.roadNear(x, z, 40); // (a ford, a bridge's ends: the road's bed is over the river's)

test('a river\'s water lies in its bed: under its middle the ground is deeper than one wades, all along every river; its banks stand over the water', () => {
  let n = 0, shallow = 0, least = Infinity, hang = 0, edges = 0;
  for (const r of W.rivers) {
    const A = across(r), len = A.at(-1)[6];
    A.forEach(([x, z, nx, nz, wl, w, far], i) => {
      if (i === 0 || i === A.length - 1) return;
      const depth = wl - W.groundAt(x, z);
      assert.ok(depth > 0.02, `a river's water lies ${(-depth).toFixed(2)} m under its ground at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      assert.ok(Math.abs(W.riverAt(x, z, 0).wl - wl) < 0.6 && W.waterAt(x, z) >= wl - 0.6);
      // the bed's edges: the banks are not under the water (a waterfall's lip into the rift and the last of a river by the sea aside)
      if (far < len - 80 || r.to === 'river' || r.to === 'lake')
        for (const s of [1, -1]) {
          const e = w / 2 + IR.bank + 4, px = x + nx * s * e, pz = z + nz * s * e;
          edges++;
          if (W.groundAt(px, pz) < wl - 0.3 && !(W.waterAt(px, pz) > -Infinity)) hang++;
        }
      if (far < IR.head[1] || far > len - 40 || crossed(x, z)) return; // (its shallow head; its mouth; a ford)
      n++;
      least = Math.min(least, depth);
      if (depth < ISLE.wade + 0.15) shallow++;
    });
  }
  console.log(`      rivers: ${W.rivers.length}, ${n} points along them, the shallowest middle ${least.toFixed(2)} m; banks under the water at ${hang} of ${edges} edges`);
  assert.equal(shallow, 0, `${shallow} points of a river's middle are shallower than one wades (the shallowest ${least.toFixed(2)} m)`);
  assert.ok(hang < edges * 0.004, `the bank lies under the water at ${hang} of ${edges} edges`);
});

test('she walks into a river from its bank and is stopped, and a car is; at rivers narrow and wide, from both banks, running, jumping, at speed', () => {
  // the narrowest, the widest and every 400th point between, off the roads
  const all = W.rivers.flatMap(r => across(r).filter(a => a[6] > 200 && !crossed(a[0], a[1]) && !W.riverAt(a[0] + a[2] * 40, a[1] + a[3] * 40, 20) && !W.riverAt(a[0] - a[2] * 40, a[1] - a[3] * 40, 20)));
  const by = [...all].sort((a, b) => a[5] - b[5]), tried = [by[0], by.at(-1), ...all.filter((_, i) => i % 400 === 0)];
  assert.ok(tried.length > 30 && by[0][5] < 7 && by.at(-1)[5] > 18, `${tried.length} places, the rivers ${by[0][5].toFixed(0)} to ${by.at(-1)[5].toFixed(0)} m wide`);
  let tried2 = 0, came = 0;
  for (const [x, z, nx, nz, , w] of tried)
    for (const side of [1, -1])
      for (const wheels of [false, true]) {
        const back = w / 2 + (wheels ? 45 : 18), sx = x + nx * side * back, sz = z + nz * side * back;
        if (W.col.blocked(sx, sz) || W.waterAt(sx, sz) > W.groundAt(sx, sz)) continue;
        const sim = wheels ? carAt(sx, sz, Math.atan2(-nx * side, -nz * side)) : gameAt(sx, sz), b = wheels ? sim.car : sim.hero, bank = W.riverAt(sx, sz, 80).side;
        let over = false, deepest = 0, nearest = Infinity;
        tried2++;
        for (let i = 0; i < 14 / TICK; i++) {
          stepTo(sim, wheels, x - nx * side * 60, z - nz * side * 60, i);
          // (the bottom rises up the river too: in the water she is carried along her own bank; the bank she is by is the river's word)
          const r = W.riverAt(b.x, b.z, 80);
          if (r && r.side !== bank && r.d > 1) over = true;
          if (r) nearest = Math.min(nearest, r.d - r.half);
          deepest = Math.max(deepest, W.waterAt(b.x, b.z) - W.groundAt(b.x, b.z));
        }
        assert.ok(!over, `${wheels ? 'a car' : 'she'} crossed a river ${w.toFixed(0)} m wide at ${x.toFixed(0)}, ${z.toFixed(0)}`);
        if (nearest < 0 && deepest > ISLE.wade * 0.5) came++; // (a trunk or a steep bank may have stopped it before the water)
        assert.ok(deepest < ISLE.wade + 0.6, `${wheels ? 'a car' : 'she'} went ${deepest.toFixed(2)} m deep at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      }
  console.log(`      ${tried2} runs at ${tried.length} places of the rivers, ${came} of them came into the water`);
  assert.ok(came > tried2 * 0.7, `${came} of ${tried2} runs came into the water`);
});

test('a ford is waded: she walks across the river on every track\'s ford, never deeper than the knee; beside the ford the river is deep', () => {
  let fords = 0;
  for (const rd of W.roads)
    for (let i = 1; i < rd.pts.length - 1; i++) {
      if (!rd.ford[i] || rd.ford[i - 1]) continue;
      let j = i;
      while (rd.ford[j + 1]) j++;
      fords++;
      const a = rd.pts[Math.max(0, i - 4)], b = rd.pts[Math.min(rd.pts.length - 1, j + 4)], sim = gameAt(a[0], a[1]), h = sim.hero;
      let deepest = 0, wet = 0;
      for (let s = 0; s < 40 / TICK && Math.hypot(h.x - b[0], h.z - b[1]) > 2; s++) {
        stepTo(sim, false, b[0], b[1], 1);
        const d = W.waterAt(h.x, h.z) - h.y;
        if (d > 0.05) wet++, (deepest = Math.max(deepest, d));
      }
      assert.ok(Math.hypot(h.x - b[0], h.z - b[1]) <= 2, `${rd.id}: she did not cross its ford at ${i}`);
      assert.ok(wet > 20 && deepest < 0.7, `${rd.id}: on its ford at ${i} the water came ${deepest.toFixed(2)} m up her, for ${wet} steps`);
      assert.ok(rd.hs[i] < W.riverAt(rd.pts[i][0], rd.pts[i][1], IR.bank).wl - IR.ford + 0.01 && !rd.paved && !rd.deck[i]);
    }
  assert.ok(fords >= 2, `${fords} fords`);
});

test('a bridge stands over its river\'s whole bed: no abutment in the water, the bed under it as deep as beside it; a body on its deck is not in the water', () => {
  let n = 0;
  for (const D of W.decks) {
    const rd = W.roads[D.ri];
    if (D.kind !== 'river') continue;
    let over = 0;
    for (let i = D.i0; i <= D.i1; i++) {
      const [x, z] = rd.pts[i], r = W.riverAt(x, z, 0);
      if (!r) continue;
      over++;
      // the river's middle under the road: as deep as a river is
      assert.ok(rd.bed[i] === 0, `${rd.id}: a bed in the river at ${i}`);
      assert.ok(rd.hs[i] - r.wl > 1.5, `${rd.id}: its deck ${(rd.hs[i] - r.wl).toFixed(1)} m over the water at ${i}`);
      const b = { x, z, y: rd.hs[i] };
      W.clampEdge(b);
      assert.ok(b.x === x && b.z === z, `${rd.id}: a body on the deck at ${i} is moved by the water under it`);
    }
    if (!over) continue;
    n++;
    // along the river under the bridge: its middle is deep all the way through (but at a river's shallow head)
    const m = rd.pts[Math.round((D.i0 + D.i1) / 2)], R = W.rivers.flatMap(r => across(r)).filter(a => Math.hypot(a[0] - m[0], a[1] - m[1]) < 30 && a[6] > IR.head[1] + 10);
    assert.ok(R.every(a => a[4] - W.groundAt(a[0], a[1]) > ISLE.wade), `${rd.id}: the river under its bridge at ${D.i0} is shallow (an abutment in it?)`);
  }
  assert.ok(n >= 20, `${n} bridges over rivers`);
});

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
          if (level - W.groundAt(px, pz) > 0.3 && !W.riverAt(px, pz, 12)) low++;
        }
      }
    }
  console.log(`      lakes: ${G.lakes.length}, ${cells} cells; past the water's edge the land lies under its level at ${low} of ${edges} places`);
  assert.ok(cells > 3000 && low < edges * 0.01, `past the water's edge the land lies under the lake's level at ${low} of ${edges} places`);
});

// ---------------------------------------------------------------- the west wall
test('the west wall stands from the rim\'s face out into deep sea: sheer all along, its rock a wall, no road and no river through it', () => {
  const wl = W.wall, len = Math.hypot(wl.x1 - wl.x0, wl.z1 - wl.z0), ux = (wl.x1 - wl.x0) / len, uz = (wl.z1 - wl.z0) / len, C = ISLE.cliff, WL = ISLE.wall;
  assert.ok(W.groundAt(wl.x0, wl.z0) > C.from + (C.at - C.from) * C.ledge + 1, 'it does not begin above the rim\'s face');
  assert.ok(W.sea - (W.groundAt(wl.x1 + ux * (wl.reach + 8), wl.z1 + uz * (wl.reach + 8)) ) > ISLE.wade + 3 && W.seaAt(wl.x1, wl.z1), 'it does not end in deep sea');
  for (let s = 0; s <= len; s += 4) {
    const x = wl.x0 + ux * s, z = wl.z0 + uz * s;
    if (W.groundAt(x, z) - WL.h > C.from - 10) continue; // (on the rim's side under its face: the face itself is the wall there)
    assert.ok(!W.roadNear(x, z, wl.reach + 20) && !W.riverAt(x, z, wl.reach + 10), `a way or a river at the wall, ${s} m along it`);
    for (const side of [1, -1]) {
      // from its top down its side: rock (a wall of W.col) somewhere on the way, on both sides, all along
      let rock = false;
      for (let d = WL.top; d <= wl.reach + 4 && !rock; d += 1) rock = W.col.blocked(x - uz * side * d, z + ux * side * d);
      assert.ok(rock, `no rock on the wall's ${side > 0 ? 'one' : 'other'} side ${s} m along it`);
      assert.ok(W.groundAt(x, z) - Math.max(W.sea, W.groundAt(x - uz * side * (wl.reach + 4), z + ux * side * (wl.reach + 4))) > WL.h * 0.5, `the wall is low ${s} m along it`);
    }
  }
});

test('no way north from Город Надежды but round the crater: along the shore and over the west cliffs, on foot and on wheels, the wall and the deep water stop her', () => {
  const wl = W.wall, len = Math.hypot(wl.x1 - wl.x0, wl.z1 - wl.z0), ux = (wl.x1 - wl.x0) / len, uz = (wl.z1 - wl.z0) / len;
  const north = b => (b.z - wl.z0) * ux - (b.x - wl.x0) * uz; // m past the wall's line, northward (from Город Надежды: negative)
  assert.ok(north(W.start) < -3000 && north(polar(8000, 170)) > 0);
  // along arcs round МИД, from 4.5 degrees south of the wall northward: every 150 m from the rim's foot to the shore, and
  // along the shore itself: on the last of the land, at the water's edge, in the shallows
  let tried = 0, wet = 0, shore = 9000;
  while (W.groundAt(polar(shore, ISLE.wall.at + 4.5).x, polar(shore, ISLE.wall.at + 4.5).z) <= 0) shore -= 1;
  const arcs = [shore - 40, shore - 12, shore - 3, shore, shore + 1, shore + 2];
  for (let r = 5500; r < shore - 60; r += 150) arcs.push(r);
  for (const r of arcs)
    for (const wheels of [false, true]) {
      const p = polar(r, ISLE.wall.at + 4.5);
      if (W.col.blocked(p.x, p.z) || W.sea - W.groundAt(p.x, p.z) > ISLE.wade) continue; // (a wall; water deeper than anybody comes into)
      const sim = wheels ? carAt(p.x, p.z, 0) : gameAt(p.x, p.z), b = wheels ? sim.car : sim.hero;
      let most = -Infinity;
      for (let i = 0; i < (wheels ? 90 : 190) / TICK; i++) {
        const q = polar(r, bearing(b) - 1.2);
        stepTo(sim, wheels, q.x, q.z, i);
        most = Math.max(most, north(b));
        if (W.sea - W.groundAt(b.x, b.z) > 0.3) wet++;
      }
      tried++;
      assert.ok(most < 0, `${wheels ? 'a car' : 'she'} on the arc of ${r} m came ${most.toFixed(0)} m north of the west wall`);
      assert.ok(W.sea - W.groundAt(b.x, b.z) < ISLE.wade + 0.6, `${wheels ? 'a car' : 'she'} on the arc of ${r} m ended ${(W.sea - W.groundAt(b.x, b.z)).toFixed(1)} m deep in the sea at ${b.x.toFixed(0)}, ${b.z.toFixed(0)}`);
    }
  console.log(`      ${tried} runs northward along ${arcs.length} arcs, ${wet} steps of them in the sea`);
  assert.ok(tried > 40 && wet > 100, `${tried} runs, ${wet} steps of them in the sea`);
  // straight at the wall, from both sides, all along it: running and jumping, and a sport car at full throttle
  for (let s = 40; s < len - 300; s += 97)
    for (const side of [1, -1])
      for (const wheels of [false, true]) {
        const x = wl.x0 + ux * s - uz * side * 75, z = wl.z0 + uz * s + ux * side * 75;
        if (W.col.blocked(x, z) || W.groundAt(x, z) > ISLE.cliff.from) continue;
        const sim = wheels ? carAt(x, z, Math.atan2(uz * side, -ux * side)) : gameAt(x, z), b = wheels ? sim.car : sim.hero, to = { x: x + uz * side * 200, z: z - ux * side * 200 };
        let over = false;
        for (let i = 0; i < 14 / TICK; i++) {
          stepTo(sim, wheels, to.x, to.z, i % 50 === 49 ? 0 : 1);
          if (Math.sign(north(b)) !== Math.sign(north({ x, z }))) over = true;
        }
        assert.ok(!over, `${wheels ? 'a car' : 'she'} went through the wall ${s} m along it`);
      }
  // and the sea under the cliffs is deep at their foot: a few metres out, deeper than one wades
  let foot = 0;
  for (let deg = 164; deg <= 199; deg += 1) {
    let r = 7800;
    while (r < 9900 && W.groundAt(polar(r, deg).x, polar(r, deg).z) > 0) r += 2;
    const on = polar(r - 30, deg), out = polar(r + 10, deg);
    if (LANDS[landOf(on.x, on.z)].key !== 'cliffs') continue; // (the cliffs' two ends)
    foot++;
    assert.ok(W.sea - W.groundAt(out.x, out.z) > ISLE.wade + 0.5, `at ${deg} degrees the sea is ${(W.sea - W.groundAt(out.x, out.z)).toFixed(1)} m deep 10 m off the cliffs' foot`);
  }
  assert.ok(foot > 20, `${foot} bearings of the cliffs' shore`);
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
