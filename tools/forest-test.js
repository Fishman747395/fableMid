// The forest's checks, run in Node with no browser:  node tools/forest-test.js ["a part of a test's name"]
// The tall forest is this game's own layer over the copied map (shared/forest.js): its trunks are walls to her and to
// a car, a road stays a road, and a creature goes through a trunk. Played on the real map at places found on it by
// what they are. Nothing here uses luck.
import assert from 'node:assert/strict';
import { TICK, HERO, FOREST } from '../shared/config/core.js';
import { buildMap } from '../shared/old-map.js';
import { buildWorld } from '../shared/world.js';
import { buildDecor } from '../shared/gta/decor.js';
import { carCircles, forwardSpeed } from '../shared/car.js';
import { newDriver, lanePt, speedOf } from '../shared/traffic.js';
import { walk } from '../shared/monster-walk.js';
import { W, test, run, play, until, input, alone, stand, go, FIELD } from './lib/creatures.js';

// ---- the places of the map the tests are played at ----
// the forest road: road N (the north road out of Mid-City) from the point where it enters the forest land to the
// point where it leaves it, about 1.3 km; MID is the middle of that way
const ROAD = (() => {
  const ri = W.roads.findIndex(r => r.id === 'N'), rd = W.roads[ri], inside = rd.pts.map(p => W.biomeAt(p[0], p[1]) === 'forest');
  const from = inside.indexOf(true), to = inside.lastIndexOf(true), mid = (from + to) >> 1;
  return { ri, rd, from, to, mid, x: rd.pts[mid][0], z: rd.pts[mid][1], tx: rd.tan[mid][0], tz: rd.tan[mid][1] };
})();
// deep in the forest, off the road: 70 m to the left of the road's middle point, and from there on away from it
const DEEP = { x: ROAD.x + ROAD.tz * 70, z: ROAD.z - ROAD.tx * 70, ux: ROAD.tz, uz: -ROAD.tx };
const VC = W.VC;

/** The forest's trees within `far` m of a place. */
function treesNear(x, z, far) {
  const out = [];
  for (let ix = Math.floor((x - far) / VC); ix <= Math.floor((x + far) / VC); ix++)
    for (let iz = Math.floor((z - far) / VC); iz <= Math.floor((z + far) / VC); iz++)
      for (const t of W.forest.cell(ix, iz).trees) if (Math.hypot(t.x - x, t.z - z) < far) out.push(t);
  return out;
}
/** How far the nearest trunk's bark is from a circle's edge, m (below 0: they overlap). A trunk is a square of side 2r. */
function barkFrom(x, z, r) {
  let best = Infinity;
  for (const t of treesNear(x, z, r + 8)) best = Math.min(best, Math.hypot(Math.max(Math.abs(t.x - x) - t.r, 0), Math.max(Math.abs(t.z - z) - t.r, 0)) - r);
  return best;
}
const inTrunk = (x, z) => treesNear(x, z, 2).some(t => Math.abs(t.x - x) < t.r && Math.abs(t.z - z) < t.r);
/** A game with nobody about and no car but hers. */
function empty() {
  const sim = alone();
  sim.cars = [sim.car];
  return sim;
}
/** One more car with a driver of its own, in its lane at point i of road ri. */
function driver(sim, ri, i, dir) {
  const [x, z] = lanePt(W, ri, i, dir), t = W.roads[ri].tan[i];
  const c = sim.addCar({ type: 'sedan', color: 0xffffff, x, z, yaw: Math.atan2(t[0] * dir, t[1] * dir) });
  c.driver = newDriver(ri, i, dir);
  return c;
}
/** Her car at a place with her at the wheel. */
function seat(sim, x, z, yaw) {
  Object.assign(sim.car, { x, z, yaw, y: W.groundAt(x, z), vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
  Object.assign(sim.hero, { inCar: true, x, z });
  return sim.car;
}

test('the places the tests are played at are what they are taken for', () => {
  const len = ROAD.rd.len[ROAD.to] - ROAD.rd.len[ROAD.from];
  assert.ok(ROAD.from > 0 && len > 1000, `road N runs ${Math.round(len)} m through the forest`);
  assert.equal(W.forest.depth(ROAD.x, ROAD.z), 1, 'the middle of the forest road is not deep in the forest');
  assert.ok(W.forest.depth(DEEP.x, DEEP.z) === 1 && W.zoneAt(DEEP.x, DEEP.z) === 'forest' && W.roadClear(DEEP.x, DEEP.z, 40), 'the place off the road is not deep in the forest, or by a road');
  assert.ok(W.forest.depth(FIELD.x, FIELD.z) === 0 && W.forest.depth(0, 0) === 0, 'the airfield or the city is in the forest');
});

test('the forest is thick and tall where the land is forest, and thins out to nothing at its edge', () => {
  const cell = W.forest.cell(Math.floor(DEEP.x / VC), Math.floor(DEEP.z / VC)).trees;
  assert.ok(cell.length > 100, `${cell.length} trees in a cell of ${VC} m deep in the forest`);
  assert.ok(cell.every(t => t.h >= FOREST.h[0] && t.h <= FOREST.h[1] && t.r >= FOREST.r[0] && t.r <= FOREST.r[1]), 'a tree is not as tall or as thick as the forest\'s numbers say');
  assert.equal(W.forest.cell(Math.floor(FIELD.x / VC), Math.floor(FIELD.z / VC)).trees.length + W.forest.cell(0, 0).trees.length, 0, 'trees of the forest at the airfield or in the city');
  // along the road out of the city: no tree before the forest land begins, more and more of them after
  const count = i => treesNear(ROAD.rd.pts[i][0], ROAD.rd.pts[i][1], 60).length;
  for (let i = 0; i < ROAD.from; i += 8) assert.ok(treesNear(ROAD.rd.pts[i][0], ROAD.rd.pts[i][1], 40).every(t => W.biomeAt(t.x, t.z) === 'forest'), 'a tree of the forest stands out of the forest land');
  assert.ok(count(ROAD.from + 2) < count(ROAD.mid) * 0.6 && count(ROAD.mid) > 150, `${count(ROAD.from + 2)} trees within 60 m at the forest's edge, ${count(ROAD.mid)} in its middle`);
  for (const t of treesNear(DEEP.x, DEEP.z, 150)) assert.ok(W.biomeAt(t.x, t.z) === 'forest' && W.forest.depth(t.x, t.z) > 0, 'a tree stands out of the forest');
});

test('the same forest from the same seed, whatever is asked first', () => {
  const V = buildMap(), ix = Math.floor(DEEP.x / VC), iz = Math.floor(DEEP.z / VC);
  // (the other map is asked from the far corner first, and through its collisions before its cells)
  V.col.blocked(DEEP.x + 100, DEEP.z + 100);
  for (let a = 2; a >= -2; a--) for (let b = 2; b >= -2; b--) assert.deepEqual(V.forest.cell(ix + a, iz + b).trees, W.forest.cell(ix + a, iz + b).trees);
});

test('a road stays a road: no trunk on it or within a car\'s width of its edge, on any road of the forest', () => {
  let seen = 0, least = Infinity;
  for (const rd of W.roads)
    for (let i = 0; i < rd.pts.length - 1; i++) {
      const [ax, az] = rd.pts[i], [bx, bz] = rd.pts[i + 1], l = Math.hypot(bx - ax, bz - az);
      if (W.forest.depth(ax, az) <= 0 && W.forest.depth(bx, bz) <= 0) continue;
      for (let s = 0; s < l; s += 2) {
        const x = ax + ((bx - ax) * s) / l, z = az + ((bz - az) * s) / l;
        for (const t of treesNear(x, z, rd.w / 2 + 12)) {
          seen++;
          least = Math.min(least, Math.hypot(t.x - x, t.z - z) - t.r - rd.w / 2);
        }
      }
    }
  assert.ok(seen > 5000, `only ${seen} trees were found by the forest's roads`);
  assert.ok(least >= FOREST.road - 0.01, `a trunk stands ${least.toFixed(2)} m from a road's edge (${FOREST.road} m is kept clear)`);
});

test('a car driven along the forest road for its whole length, both ways, touches no tree', () => {
  for (const dir of [1, -1]) {
    const sim = empty(), start = dir > 0 ? ROAD.from - 6 : Math.min(ROAD.to + 6, ROAD.rd.pts.length - 3), [ex, ez] = ROAD.rd.pts[dir > 0 ? ROAD.to : ROAD.from];
    const c = driver(sim, ROAD.ri, start, dir), body = carCircles(c)[0].r;
    let least = Infinity, was = 0, lost = 0, way = 0, ox = c.x, oz = c.z;
    const there = until(sim, 240, () => {
      for (const k of carCircles(c)) least = Math.min(least, barkFrom(k.x, k.z, k.r));
      const v = Math.hypot(c.vx, c.vz);
      lost = Math.max(lost, was - v); // (a blow takes metres a second in one step; braking takes a fraction)
      was = v;
      way += Math.hypot(c.x - ox, c.z - oz);
      (ox = c.x), (oz = c.z);
      return Math.hypot(c.x - ex, c.z - ez) < 12;
    });
    assert.ok(there, `going ${dir > 0 ? 'north' : 'south'} it never came out of the forest: after ${Math.round(way)} m it stands at ${Math.round(c.x)}, ${Math.round(c.z)}`);
    assert.ok(way > 1200 && lost < 1.5, `it drove ${Math.round(way)} m and lost ${lost.toFixed(1)} m/s in one step`);
    assert.ok(least > FOREST.road - 1.5 - body, `a trunk came within ${least.toFixed(2)} m of its body`);
    assert.ok(way / (sim.tick * TICK) > speedOf(ROAD.rd) * 0.75, `on a road of ${speedOf(ROAD.rd)} m/s it made ${(way / (sim.tick * TICK)).toFixed(1)} m/s through the forest`);
  }
});

test('a car driven off the road into the forest hits a trunk, stays out of it, and does not get far', () => {
  const side = ROAD.rd.w / 2 + 2, yaw = Math.atan2(DEEP.ux, DEEP.uz); // (at the road's edge, its nose to the trees)
  const sim = empty(), c = seat(sim, ROAD.x + DEEP.ux * side, ROAD.z + DEEP.uz * side, yaw);
  let was = 0, blow = 0, hitAt = -1;
  play(sim, 10, i => {
    const v = Math.hypot(c.vx, c.vz);
    if (was - v > blow) (blow = was - v), (hitAt = i * TICK);
    was = v;
    for (const k of carCircles(c)) assert.ok(barkFrom(k.x, k.z, k.r) > -0.02, `the car is in a trunk after ${(i * TICK).toFixed(1)} s`);
    return input({ throttle: 1 });
  });
  const far = Math.hypot(c.x - ROAD.x, c.z - ROAD.z);
  assert.ok(blow > 4 && hitAt < 5, `the hardest blow in 10 s took ${blow.toFixed(1)} m/s, ${hitAt.toFixed(1)} s in`);
  // (on open ground ten seconds of full throttle are some 400 m)
  assert.ok(far < 150 && forwardSpeed(c) < 20, `after 10 s of full throttle among the trees it is ${Math.round(far)} m from the road at ${forwardSpeed(c).toFixed(0)} m/s`);
});

test('she walks 200 m through the forest off the road: stopped by a trunk she steps round it, never walled in, never inside one', () => {
  // a blind walker: straight on; when a trunk has stopped her for a third of a second, half a second to the side
  const sim = empty(), h = stand(sim, DEEP.x, DEEP.z);
  assert.ok(!inTrunk(h.x, h.z), 'the walk begins in a trunk');
  const ahead = () => (h.x - DEEP.x) * DEEP.ux + (h.z - DEEP.z) * DEEP.uz;
  let best = 0, since = 0, aside = 0, turns = 0;
  const there = until(sim, 90, () => ahead() >= 200, i => {
    assert.ok(!inTrunk(h.x, h.z), `she is inside a trunk after ${(i * TICK).toFixed(1)} s`);
    if (ahead() > best + 0.02) (best = ahead()), (since = 0);
    else if ((since += TICK) > 0.33 && aside <= 0) (aside = 0.5), (since = 0), turns++;
    aside -= TICK;
    return aside > 0 ? go(-DEEP.uz, DEEP.ux, false) : go(DEEP.ux, DEEP.uz, false);
  });
  assert.ok(there, `in 90 s she got ${ahead().toFixed(0)} m into the forest, stepping aside ${turns} times`);
  assert.ok(sim.tick * TICK < (200 / HERO.walk) * 1.6, `200 m at ${HERO.walk} m/s took her ${(sim.tick * TICK).toFixed(0)} s`);
  // and between any two trunks there she passes: none nearer to another than she is wide
  const T = treesNear(DEEP.x + DEEP.ux * 100, DEEP.z + DEEP.uz * 100, 130);
  let gap = Infinity;
  for (let a = 0; a < T.length; a++) for (let b = a + 1; b < T.length; b++) gap = Math.min(gap, Math.max(Math.abs(T[a].x - T[b].x), Math.abs(T[a].z - T[b].z)) - T[a].r - T[b].r);
  assert.ok(T.length > 1500 && gap > 2 * HERO.r, `the narrowest gap between two of ${T.length} trunks is ${gap.toFixed(2)} m, she is ${2 * HERO.r} m wide`);
});

test('a trunk is a wall to her and none to a creature: it goes through, as through every trunk and post', () => {
  const t = treesNear(DEEP.x, DEEP.z, 40).find(o => barkFrom(o.x - 3, o.z, 0.5) > 0.5 && barkFrom(o.x + 3, o.z, 0.5) > 0.5); // (nothing else beside it, west or east)
  assert.ok(t, 'no trunk with room on both its sides');
  const sim = empty(), h = stand(sim, t.x - 3, t.z);
  play(sim, 3, go(1, 0, false));
  assert.ok(h.x < t.x - t.r - HERO.r + 0.01 && h.x > t.x - 1.5, `walking east at the trunk she stands at ${(h.x - t.x).toFixed(2)} m from its middle`);
  const m = { x: t.x - 3, y: W.groundAt(t.x - 3, t.z), z: t.z, r: 0.5, yaw: 0 };
  for (let i = 0; i < 3 / TICK; i++) walk(W, m, 1, 0, 3 * TICK, 1);
  assert.ok(m.x > t.x + 2 && Math.abs(m.z - t.z) < 0.01, `a creature walking east at the trunk ended at ${(m.x - t.x).toFixed(2)} m from its middle`);
  assert.ok(W.col.blocked(t.x, t.z) && !W.col.blocked(t.x, t.z, true), 'a trunk stops a spell, or is no wall at all'); // (an arrow, a spell and the camera pass a trunk: `small`)
});

test('out of the forest the map is its own; under the tall trees its short ones are bushes, the deeper the more, its rocks stay', () => {
  // the map without this game's forest, asked the same questions
  const V = buildWorld();
  buildDecor(V, {});
  const boxes = (M, x, z) => {
    const out = [];
    M.col.near(x - 90, z - 90, x + 90, z + 90, b => void out.push(`${b.minX.toFixed(2)},${b.minZ.toFixed(2)},${b.maxX.toFixed(2)},${b.maxZ.toFixed(2)},${b.small ? 1 : 0},${b.top === undefined ? '' : b.top.toFixed(2)}`));
    return out.sort();
  };
  for (const [x, z] of [[FIELD.x, FIELD.z], [0, 0], [300, 2671], [-2500, 300], [2600, -300], [0, 3300]]) {
    assert.equal(W.forest.depth(x, z), 0);
    assert.deepEqual(boxes(W, x, z), boxes(V, x, z), `the walls round ${x}, ${z} are not the map's own`);
  }
  // deep in the forest: every rock and wall of the map still stands, none of its trees' trunks does, and each of
  // its trees is a bush at the same place
  const mine = new Set(boxes(W, DEEP.x, DEEP.z)), its = boxes(V, DEEP.x, DEEP.z), walls = its.filter(b => !b.endsWith(',1,')); // (not small with no top: not a trunk or a post)
  assert.ok(its.length > 50 && walls.length > 2 && walls.every(b => mine.has(b)) && mine.size > its.length + 500, `of the map's ${walls.length} rocks and walls deep in the forest ${walls.filter(b => mine.has(b)).length} are still there; ${mine.size} things stand there`);
  const ix = Math.floor(DEEP.x / VC), iz = Math.floor(DEEP.z / VC), was = V.vegCell(ix, iz).objs, now = W.vegCell(ix, iz).objs;
  const trunk = b => b.small && b.top === undefined;
  assert.ok(V.vegCell(ix, iz).boxes.filter(trunk).length > 10 && !W.vegCell(ix, iz).boxes.some(trunk), 'a trunk of the map\'s own short trees still stands deep in the forest');
  assert.equal(W.vegCell(ix, iz).boxes.length, V.vegCell(ix, iz).boxes.filter(b => !trunk(b)).length, 'a rock of the map is gone');
  assert.ok(was.length > 10 && now.length === was.length && now.every((o, i) => o.x === was[i].x && o.z === was[i].z && (was[i].k === 'rock' ? o.k === 'rock' && o.s === was[i].s : o.k === 'shrub' && o.s <= 1.2)), 'a short tree deep in the forest is not a bush at its own place, or a rock is not itself');
  // at the forest's edge some of the map's trees still stand: among the map's trees (trees.js), no longer its plants
  const [ex, ez] = ROAD.rd.pts[ROAD.from + 1], kinds = [], at = o => W.forest.depth(o.x, o.z) > 0 && W.forest.depth(o.x, o.z) < 0.25;
  for (let a = -2; a <= 2; a++)
    for (let b = -2; b <= 2; b++) {
      const ix = Math.floor(ex / VC) + a, iz = Math.floor(ez / VC) + b;
      for (const o of W.vegCell(ix, iz).objs) if (at(o)) kinds.push(o.k);
      for (const t of W.trees.cell(ix, iz).trees) if (at(t)) kinds.push(t.kind);
    }
  assert.ok(kinds.some(k => k === 'pine' || k === 'oak') && kinds.includes('shrub') && kinds.includes('gold'), `at the forest's edge the map's plants and trees are ${[...new Set(kinds)].join(', ')}`);
  for (const c of W.cars) assert.ok(barkFrom(c.x, c.z, 0) > FOREST.car - FOREST.r[1] - 0.01, 'a trunk stands in a car of the map');
  for (const c of W.camps) assert.ok(barkFrom(c.x, c.z, 0) > 8, 'a trunk stands in a camp');
});

run();
