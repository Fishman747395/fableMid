// The trees' checks, run in Node with no browser:  node tools/trees-test.js ["a part of a test's name"]
// Every tree of the map, whatever put it there, is one kind of thing (shared/trees.js, W.trees) and a tall one: the
// map's own plants, the cities' trees, the forest's. Played on the real map at places found on it by what they are.
// Nothing here uses luck. (The forest's own rules: tools/forest-test.js.)
import assert from 'node:assert/strict';
import { TICK, HERO, TREES, FOREST } from '../shared/config/core.js';
import { CITY_TREES } from '../shared/config/city-trees.js';
import { isFree } from '../shared/map.js';
import { buildMap } from '../shared/old-map.js';
import { carCircles } from '../shared/car.js';
import { walk } from '../shared/monster-walk.js';
import { LANDS } from '../shared/config/worldgen.js';
import { wearOf, dressOf, rimOf } from '../client/tree-wear.js';
import { W, test, run, play, until, input, alone, stand, go, FIELD } from './lib/creatures.js';

const VC = W.VC;
/** The trees within `far` m of a place. */
function treesNear(x, z, far, M = W) {
  const out = [];
  for (let ix = Math.floor((x - far) / VC); ix <= Math.floor((x + far) / VC); ix++)
    for (let iz = Math.floor((z - far) / VC); iz <= Math.floor((z + far) / VC); iz++)
      for (const t of M.trees.cell(ix, iz).trees) if (Math.hypot(t.x - x, t.z - z) < far) out.push(t);
  return out;
}
/** How far a trunk's bark is from a circle's edge, m (below 0: they overlap). A trunk is a square of side 2r. */
const barkOf = (t, x, z, r) => Math.hypot(Math.max(Math.abs(t.x - x) - t.r, 0), Math.max(Math.abs(t.z - z) - t.r, 0)) - r;
const inTrunk = (x, z) => treesNear(x, z, 2).some(t => Math.abs(t.x - x) < t.r && Math.abs(t.z - z) < t.r);

// ---- the places of the map the tests are played at ----
// a road well inside a land: the first point of a road out of the cities with that land 150 m before and after it
function onRoad(land) {
  for (const rd of W.roads) {
    if (rd.city) continue;
    for (let i = 15; i < rd.pts.length - 15; i += 5)
      if ([-15, -8, 0, 8, 15].every(k => W.biomeAt(rd.pts[i + k][0], rd.pts[i + k][1]) === land) && Math.abs(rd.pts[i][0]) < W.edge - 300 && Math.abs(rd.pts[i][1]) < W.edge - 300) return { rd, i, x: rd.pts[i][0], z: rd.pts[i][1] };
  }
  return null;
}
const FIELDS = onRoad('fields'), COAST = onRoad('coast');
// a street of Mid-City with a row of trees on its pavement: the row's first tree and the way along it
const STREET = (() => {
  const row = treesNear(70, -380, 60).filter(t => Math.abs(t.z + 379.8) < 0.01 && t.x > 20 && t.x < 120).sort((a, b) => a.x - b.x);
  return { row, x: row.length ? row[0].x : 0, z: -379.8, mid: -390 }; // (mid: the street's middle line)
})();
// a park of Port-Mid: palms
const PORT = W.cities.find(c => c.id === 'port');
// a tree of the fields with 14 m of open, level ground to its west: a car is driven into it from there
const TARGET = (() => {
  for (const t of treesNear(FIELDS.x, FIELDS.z, 400)) {
    if (t.kind === 'gold' || W.slopeAt(t.x, t.z).s > 0.08 || !W.roadClear(t.x - 7, t.z, 12)) continue;
    let clear = Math.abs(W.groundAt(t.x - 14, t.z) - W.groundAt(t.x, t.z)) < 0.6;
    for (let d = 2.5; d <= 16 && clear; d += 0.5) clear = isFree(W, t.x - d, t.z, 1.8, W.groundAt(t.x - d, t.z));
    if (clear) return t;
  }
  return null;
})();

/** A game with nobody about and no car but hers. */
function empty() {
  const sim = alone();
  sim.cars = [sim.car];
  return sim;
}
/** The least way from a road's edge to a trunk's bark, m, over these roads; `seen`: the trees looked at. */
function leastToRoad(roads, where = () => true) {
  let seen = 0, least = Infinity;
  for (const rd of roads)
    for (let i = 0; i < rd.pts.length - 1; i++) {
      const [ax, az] = rd.pts[i], [bx, bz] = rd.pts[i + 1], l = Math.hypot(bx - ax, bz - az);
      if (!where(ax, az)) continue;
      for (let s = 0; s < l; s += 2) {
        const x = ax + ((bx - ax) * s) / l, z = az + ((bz - az) * s) / l;
        for (const t of treesNear(x, z, rd.w / 2 + 8)) {
          seen++;
          least = Math.min(least, Math.hypot(t.x - x, t.z - z) - t.r - rd.w / 2);
        }
      }
    }
  return { seen, least };
}

test('the places the tests are played at are what they are taken for', () => {
  assert.ok(FIELDS && COAST && W.biomeAt(FIELDS.x, FIELDS.z) === 'fields' && W.biomeAt(COAST.x, COAST.z) === 'coast', 'no road of the fields or of the coast');
  assert.ok(treesNear(FIELDS.x, FIELDS.z, 150).length > 10 && treesNear(COAST.x, COAST.z, 300).some(t => t.kind === 'palm'), 'no tree by the road of the fields, or no palm by the coast\'s');
  assert.ok(W.roadNear(STREET.x, STREET.mid, 1) && STREET.row.length >= 4 && STREET.row.every(t => t.kind === 'oak' && W.inCity(t.x, t.z)), `${STREET.row.length} trees stand in a row on the street's pavement`);
  assert.ok(PORT && treesNear(PORT.parks[0].cx, PORT.parks[0].cz, 40).filter(t => t.kind === 'palm').length >= 5, 'no palms in the port\'s park');
  assert.ok(TARGET, 'no tree of the fields with open ground before it');
});

test('one place for every tree: the map\'s own drawers are left none, and each tree keeps its wall', () => {
  assert.ok(!W.urb.some(o => o.t === 'tree' && TREES.kinds[o.k]) && !W.deadTrees.length && W.cities.every(c => !c.trees || !c.trees.length), 'a tree is left in a list of the copied drawers');
  const kinds = {};
  let n = 0, walls = 0, left = 0;
  for (const [x, z] of [[FIELDS.x, FIELDS.z], [COAST.x, COAST.z], [STREET.x, STREET.z], [PORT.parks[0].cx, PORT.parks[0].cz], [-2100, 40], [0, 2166], [-393, -4354], [0, -1800]])
    for (let ix = Math.floor(x / VC) - 3; ix <= Math.floor(x / VC) + 3; ix++)
      for (let iz = Math.floor(z / VC) - 3; iz <= Math.floor(z / VC) + 3; iz++) {
        for (const o of W.vegCell(ix, iz).objs) if (TREES.kinds[o.k] && !W.deckAt(o.x, o.z, Infinity, 0, TREES.deck) && !W.col.blocked(o.x, o.z, true)) left++; // (by a bridge, in a wall: left short)
        for (const t of W.trees.cell(ix, iz).trees) {
          n++;
          kinds[t.kind] = (kinds[t.kind] || 0) + 1;
          if (W.col.blocked(t.x, t.z) && !W.col.blocked(t.x, t.z, true)) walls++; // (a wall to a body, none to a spell: `small`)
          assert.ok(TREES.kinds[t.kind] && t.r >= 0.2 && t.r <= 0.5 && t.k >= 0 && t.k < 1, `a tree of kind ${t.kind} with a trunk of ${t.r} m`);
          assert.ok(t.h >= TREES.least && t.h <= 31, `a ${t.kind} is ${t.h.toFixed(1)} m tall`);
          if (t.kind !== 'gold') assert.ok(t.c >= TREES.slim && t.c <= TREES.kinds[t.kind].crown, `a ${t.kind}'s crown reaches ${t.c} m`);
        }
      }
  assert.equal(left, 0, 'a tree is still among the map\'s own plants');
  assert.ok(n > 2000 && walls === n, `${walls} of ${n} trees have a trunk's wall`);
  // (a city street's linden grows only in the real cities: looked for there, below)
  for (const k of Object.keys(TREES.kinds)) if (k !== 'lime') assert.ok(kinds[k] > 20, `only ${kinds[k] || 0} trees of kind ${k} at the places looked at`);
});

test('a real city\'s parks are woods and its streets have their rows: the map\'s trees, every kind of the city\'s lists, none on a way, a track or in a house', () => {
  const m = W.home.city, D = m.map, at = m.toWorld(0, 0), kinds = {};
  let n = 0, onWay = 0, inWall = 0;
  // (the middle of Warsaw, a square of 1.2 km: its parks, its streets)
  for (let ix = Math.floor((at.x - 600) / VC); ix <= Math.floor((at.x + 600) / VC); ix++)
    for (let iz = Math.floor((at.z - 600) / VC); iz <= Math.floor((at.z + 600) / VC); iz++)
      for (const t of W.trees.cell(ix, iz).trees) {
        if (!W.realCityAt(t.x, t.z)) continue;
        n++;
        kinds[t.kind] = (kinds[t.kind] || 0) + 1;
        if (W.col.blocked(t.x, t.z, true)) inWall++;
        const x = t.x - m.x, y = m.z - t.z;
        // (a way of the map, or a track: a tram's bed is 1.4 m each side of its middle)
        for (const [half, l] of [...D.r.map(([w, , l]) => [w / 20, l]), ...D.rail.map(([, l]) => [1.4, l])])
          for (let i = 0; i + 3 < l.length; i += 2) {
            const ax = l[i] / 10, ay = l[i + 1] / 10, dx = l[i + 2] / 10 - ax, dy = l[i + 3] / 10 - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
            if (Math.hypot(x - ax - dx * u, y - ay - dy * u) < half) onWay++;
          }
      }
  assert.ok(n > 2000, `${n} trees in the middle of Warsaw`);
  for (const [k] of [...CITY_TREES.parks, ...CITY_TREES.streets]) assert.ok(kinds[k] > 30, `only ${kinds[k] || 0} trees of kind ${k} in the middle of Warsaw`);
  assert.equal(onWay, 0, `${onWay} trees stand on a way or a track`);
  assert.equal(inWall, 0, `${inWall} trees stand in a house`);
});

test('every tree is tall: none under 12 m, most of 18 to 30 m, each kind of its own height', () => {
  const by = {};
  let n = 0, most = 0;
  for (let ix = -100; ix <= 100; ix += 4)
    for (let iz = -100; iz <= 100; iz += 4)
      for (const t of W.trees.cell(ix, iz).trees) {
        const b = (by[t.kind] ||= { n: 0, sum: 0, min: Infinity, max: 0 });
        b.n++;
        b.sum += t.h;
        b.min = Math.min(b.min, t.h);
        b.max = Math.max(b.max, t.h);
        n++;
        if (t.h >= 18 && t.h <= 31) most++;
      }
  assert.ok(n > 20000 && most / n > 0.75, `${most} of ${n} trees are 18 to 31 m tall`);
  for (const [k, b] of Object.entries(by)) {
    const K = TREES.kinds[k];
    assert.ok(b.min >= TREES.least && b.max <= K.h[1] + 0.01 && b.sum / b.n > (K.h[0] + K.h[1]) / 2 - 3, `the ${b.n} trees of kind ${k} are ${b.min.toFixed(1)} to ${b.max.toFixed(1)} m, ${(b.sum / b.n).toFixed(1)} m on average`);
  }
  assert.ok(by.oak.sum / by.oak.n > by.palm.sum / by.palm.n + 3 && by.pine.sum / by.pine.n > by.dead.sum / by.dead.n + 3, 'a palm or a dead tree is as tall as an oak or a pine');
});

test('the same trees from the same seed, whatever is asked first', () => {
  const V = buildMap();
  // (the other map is asked from the far corner first, and through its collisions before its cells)
  for (const [x, z] of [[FIELDS.x, FIELDS.z], [STREET.x, STREET.z], [PORT.parks[0].cx, PORT.parks[0].cz], [0, -1800]]) {
    const ix = Math.floor(x / VC), iz = Math.floor(z / VC);
    V.col.blocked(x + 100, z + 100);
    for (let a = 2; a >= -2; a--) for (let b = 2; b >= -2; b--) assert.deepEqual(V.trees.cell(ix + a, iz + b).trees, W.trees.cell(ix + a, iz + b).trees);
    assert.equal(W.trees.cell(ix, iz), W.trees.cell(ix, iz), 'a cell asked twice is made twice');
  }
});

test('a road stays a road: no trunk on it or within a car\'s width of its edge out of the cities; in a city none on it', () => {
  const wide = 2 * carCircles(empty().car)[0].r;
  const country = W.roads.filter(r => !r.city), land = k => (x, z) => W.biomeAt(x, z) === k && W.forest.depth(x, z) <= 0;
  const fields = leastToRoad(country, land('fields')), coast = leastToRoad(country, land('coast')), all = leastToRoad(country, (x, z) => W.forest.depth(x, z) <= 0);
  assert.ok(fields.seen > 1000 && coast.seen > 500 && all.seen > 5000, `${fields.seen} trees were found by the roads of the fields, ${coast.seen} by the coast's, ${all.seen} by all`);
  assert.ok(wide > 1.5 && fields.least > wide && coast.least > wide && all.least > wide, `a car is ${wide.toFixed(2)} m wide; a trunk stands ${fields.least.toFixed(2)} m from a road's edge in the fields, ${coast.least.toFixed(2)} m on the coast, ${all.least.toFixed(2)} m anywhere`);
  // a city's streets: the trees stand where the map put them, beside the street (most on its pavement, behind the
  // kerb): nearer to its edge than a car is wide, but never on it. A street is 18 m wide, its lanes are in its middle
  const city = leastToRoad(W.roads.filter(r => r.city));
  assert.ok(city.seen > 20000 && city.least > TREES.kerb, `of ${city.seen} trees by the cities' streets one stands ${city.least.toFixed(2)} m from a street's edge (${TREES.kerb} m at least)`);
});

test('a car driven off the road into a tree stops at its bark: not inside it, not a metre before it', () => {
  const t = TARGET, sim = empty(), c = sim.car, x = t.x - 14;
  Object.assign(c, { x, z: t.z, yaw: Math.PI / 2, y: W.groundAt(x, t.z), vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
  Object.assign(sim.hero, { inCar: true, x, z: t.z });
  let least = Infinity, was = 0, blow = 0;
  play(sim, 4, () => {
    const v = Math.hypot(c.vx, c.vz);
    blow = Math.max(blow, was - v);
    was = v;
    for (const k of carCircles(c)) least = Math.min(least, barkOf(t, k.x, k.z, k.r));
    return input({ throttle: 1 });
  });
  assert.ok(blow > 3, `the hardest blow took ${blow.toFixed(1)} m/s off the car`);
  assert.ok(least > -0.02 && least < 0.1, `the car's body came within ${least.toFixed(3)} m of the ${t.kind}'s bark`);
  assert.ok(c.x < t.x, 'the car went through the tree');
});

test('she walks between the trees of a city street, and along their row: stopped by a trunk she steps round it, never inside one', () => {
  // between two trees of the row, across the pavement: from the street to the houses' side
  const [a, b] = STREET.row, mid = (a.x + b.x) / 2, sim = empty(), h = stand(sim, mid, STREET.z + 1.5);
  play(sim, 1.5, go(0, -1, false));
  assert.ok(h.z < STREET.z - 0.5 && Math.abs(h.x - mid) < 0.3, `walking between two trees ${(b.x - a.x).toFixed(1)} m apart she got to ${(h.z - STREET.z).toFixed(2)} m past their row`);
  // a blind walker along the row itself, 80 m: straight on; when a trunk has stopped her for a third of a second, half a second aside
  const far = STREET.row[STREET.row.length - 1].x - STREET.x + 7;
  stand(sim, STREET.x - 3, STREET.z);
  let best = 0, since = 0, aside = 0, turns = 0;
  const ahead = () => h.x - (STREET.x - 3);
  const there = until(sim, 90, () => ahead() >= far, i => {
    assert.ok(!inTrunk(h.x, h.z), `she is inside a trunk after ${(i * TICK).toFixed(1)} s`);
    if (ahead() > best + 0.02) (best = ahead()), (since = 0);
    else if ((since += TICK) > 0.33 && aside <= 0) (aside = 0.5), (since = 0), turns++;
    aside -= TICK;
    return aside > 0 ? go(0, -1, false) : go(1, 0, false);
  });
  assert.ok(far > 60 && there && turns >= 1, `in 90 s she got ${ahead().toFixed(0)} of ${far.toFixed(0)} m along the row, stepping aside ${turns} times`);
});

test('a trunk of the fields and of the city is a wall to her and none to a creature', () => {
  for (const t of [TARGET, STREET.row[1]]) {
    const sim = empty(), h = stand(sim, t.x - 3, t.z);
    play(sim, 3, go(1, 0, false));
    assert.ok(h.x < t.x - t.r - HERO.r + 0.01 && h.x > t.x - 1.5, `walking east at the ${t.kind} she stands at ${(h.x - t.x).toFixed(2)} m from its middle`);
    const m = { x: t.x - 3, y: W.surfaceAt(t.x - 3, t.z), z: t.z, r: 0.5, yaw: 0 };
    for (let i = 0; i < 3 / TICK; i++) walk(W, m, 1, 0, 3 * TICK, 1);
    assert.ok(m.x > t.x + 2, `a creature walking east at the ${t.kind} ended at ${(m.x - t.x).toFixed(2)} m from its middle`);
  }
});

test('a crown does not cut into a house: by a wall a tree is slim and lower, in the open broad', () => {
  let tight = 0, n = 0;
  for (const c of [W.cities[0], PORT])
    for (const t of treesNear(c.x, c.z, 700)) {
      if (t.kind === 'gold') continue;
      n++;
      if (t.c < TREES.kinds[t.kind].crown) tight++;
      if (t.c <= TREES.slim) continue;
      // (no wall that stands up into a crown within the crown's reach)
      const over = W.groundAt(t.x, t.z) + TREES.under;
      const hit = W.solids.near(t.x - t.c, t.z - t.c, t.x + t.c, t.z + t.c, b => !b.small && !(b.top <= over) && Math.hypot(Math.max(b.minX - t.x, 0, t.x - b.maxX), Math.max(b.minZ - t.z, 0, t.z - b.maxZ)) < t.c - 0.01);
      assert.ok(!hit, `the crown of a ${t.kind} at ${t.x.toFixed(0)}, ${t.z.toFixed(0)} reaches ${t.c.toFixed(1)} m, into a wall`);
    }
  assert.ok(n > 3000 && tight > 500, `${tight} of ${n} trees of two cities have a crown cut to their room`);
  const open = treesNear(FIELDS.x, FIELDS.z, 300).filter(t => t.kind === 'oak');
  const broad = open.filter(t => t.c === TREES.kinds.oak.crown);
  assert.ok(open.length > 5 && broad.length > open.length * 0.8 && broad.every(t => t.h >= TREES.kinds.oak.h[0]), `${broad.length} of ${open.length} oaks of the open fields are broad and tall`);
  const slim = treesNear(W.cities[0].x, W.cities[0].z, 700).filter(t => t.c === TREES.slim);
  assert.ok(slim.every(t => t.h >= TREES.least), 'a tree by a wall is under the least height');
});

test('a new map hands over a list of points and has tall trees there, walls and all', () => {
  const V = buildMap(), x = FIELD.x + 40, z = FIELD.z + 60, list = [{ x, z, kind: 'oak' }, { x: x + 9, z, kind: 'birch', s: 1.2 }, { x: x + 18, z, kind: 'palm' }];
  assert.ok(!treesNear(x + 9, z, 20, V).length && !V.col.blocked(x, z), 'the place is not empty');
  V.trees.plant(list);
  const got = treesNear(x + 9, z, 20, V);
  assert.deepEqual(got.map(t => t.kind).sort(), ['birch', 'oak', 'palm']);
  assert.ok(got.every(t => t.h >= TREES.least && V.col.blocked(t.x, t.z) && !V.col.blocked(t.x, t.z, true)), 'a planted tree is short or has no trunk to run into');
  assert.ok(!treesNear(x + 9, z, 20).length && FOREST.h[0] === TREES.kinds.gold.h[0] && FOREST.h[1] === TREES.kinds.gold.h[1], 'the other map got the trees too, or the forest\'s heights are not its kind\'s');
});

test('the forest wears a land\'s dress in the first zone, and stays golden anywhere else (the picture\'s alone: no kind of the Sim\'s)', () => {
  // (a land of the island by its number, as the generated world keeps it: a tiny one, a row a land)
  const n = LANDS.length, G = { g: { n, cell: 100, half: 0 }, land: Uint8Array.from({ length: n * n }, (_, c) => c % n) }, wear = wearOf({ island: G });
  assert.equal(wearOf(W)(FIELD.x, FIELD.z), null, 'the old map\'s forest is dressed');
  for (const [i, L] of LANDS.entries()) assert.equal(wear(i * 100, 300), TREES.wear[L.key] || null, `the forest of ${L.key}`);
  assert.ok(['hope', 'meadows', 'bay'].every(k => TREES.wear[k]) && Object.keys(TREES.wear).length === 3, 'the first zone\'s three lands, and no other, have a summer forest');
  for (const key in TREES.wear) {
    const list = TREES.wear[key], all = list.reduce((s, l) => s + l[1], 0), got = {};
    // (trees on the forest's own grid over a square kilometre: each look gets about its share, in groves)
    let same = 0, pairs = 0, last = null;
    for (let i = 0; i < 200; i++)
      for (let j = 0; j < 200; j++) {
        const look = dressOf(list, { x: i * 5, z: j * 5, k: ((i * 73 + j * 151) % 997) / 997 });
        got[look] = (got[look] || 0) + 1;
        if (j) pairs++, (same += look === last ? 1 : 0);
        last = look;
        assert.equal(look, dressOf(list, { x: i * 5, z: j * 5, k: ((i * 73 + j * 151) % 997) / 997 }), 'a tree\'s dress is not the same at the next visit');
      }
    for (const [look, share] of list) assert.ok(TREES.kinds[look] || look === 'lime', `${key}: ${look} is no look`), assert.ok(Math.abs(got[look] / 40000 - share / all) < 0.12, `${key}: ${look} is ${(got[look] / 400).toFixed(0)} % of the forest, its share is ${((share / all) * 100).toFixed(0)} %`);
    assert.ok(same / pairs > 0.5, `${key}: a tree's neighbour wears the same only ${((same / pairs) * 100).toFixed(0)} times of 100: no groves`);
  }
});

test('the forest\'s rim is found in metres: 1 by the open land, nothing some tens of metres in, never rising on the way in; a map with no forest is all rim', () => {
  // (a forest whose own depth is full at once, as the island's is a few steps in: east of x = 0, with a glade in it)
  const glade = (x, z) => Math.hypot(x - 400, z - 300) < 30, rim = rimOf({ forest: { depth: (x, z) => (x > 0 && !glade(x, z) ? 1 : 0) } });
  assert.ok(rim(-30, 50) === 1 && rim(2, 50) > 0.9 && rim(10, 77) > 0.9, `by the open land the rim is ${rim(2, 50).toFixed(2)}, ${rim(10, 77).toFixed(2)}`);
  let last = 1;
  for (let x = 0; x <= 120; x += 3) {
    const v = rim(x, 50);
    assert.ok(v <= last + 1e-9 && v >= 0, `the rim rises on the way into the forest: ${v.toFixed(2)} at ${x} m after ${last.toFixed(2)}`);
    last = v;
  }
  assert.ok(rim(30, 50) > 0 && rim(30, 50) < 0.6 && rim(60, 50) === 0 && rim(200, 300) === 0, `30 m in the rim is ${rim(30, 50).toFixed(2)}, 60 m in ${rim(60, 50).toFixed(2)}`);
  // (a glade deep in the forest has a rim of its own)
  assert.ok(rim(400, 300) === 1 && rim(400, 340) > 0.8 && rim(400, 400) === 0, `by a glade the rim is ${rim(400, 340).toFixed(2)}`);
  assert.equal(rim(123, 456), rimOf({ forest: { depth: (x, z) => (x > 0 && !glade(x, z) ? 1 : 0) } })(123, 456), 'the rim of a place is not the same at the next visit');
  assert.equal(rimOf({})(5, 5), 1, 'a map with no forest has a rim that is not 1');
});

run();
