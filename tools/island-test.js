// The island's checks, run in Node with no browser:  node tools/island-test.js ["a part of a test's name"]
// The island (shared/island.js buildIsland) is the game's second map: the generator's world made the ground under her
// feet and her wheels. Played by the Sim itself, by keys, at places found on the island by what they are. No luck.
import assert from 'node:assert/strict';
import { TICK, HERO, JUMP } from '../shared/config/core.js';
import { MESH_STEP } from '../shared/world.js';
import { ISLE } from '../shared/config/island.js';
import { RIM, PASS, PEAK, WANDER, WAYS, LAND, LANDS, RIDGE, MID, fromMid } from '../shared/config/worldgen.js';
import { ridgeAt, RIDGE_LEN, PASS_AT } from '../shared/worldgen/plan.js';
import { printOf } from '../shared/worldgen/index.js';
import { buildIsland } from '../shared/island.js';
import { roadsPrint } from '../shared/island-roads.js';
import { newDriver } from '../shared/traffic.js';
import { forwardSpeed } from '../shared/car.js';
import { startOf, carStartOf, floorAt } from '../shared/map.js';
import { Sim, NO_INPUT } from '../shared/sim.js';

const began = Date.now(), W = buildIsland(), built = Date.now() - began, G = W.island;
const tests = [], test = (name, fn) => tests.push({ name, fn });
const input = over => ({ ...NO_INPUT, ...over });
const RAD = Math.PI / 180;
// a point by its distance from МИД and its bearing round it (degrees: 0 east, anticlockwise, north up: the plan's),
// and the way inward there (towards МИД)
const polar = (r, deg) => ({ x: MID[0] + r * Math.cos(deg * RAD), z: MID[1] - r * Math.sin(deg * RAD), ux: -Math.cos(deg * RAD), uz: Math.sin(deg * RAD) });
const inPass = deg => Math.abs(((deg - PASS.at + 540) % 360) - 180) < PASS.half + PASS.shoulder + 3;
// the half-ring stands whole at a bearing: land all across it, from well inside the crater to well outside (its
// part north of МИД stands in the sea: its ends are capes)
const whole = deg => {
  for (let r = RIM.in - WANDER.r - 120; r < RIM.out + WANDER.r + 120; r += 20) if (W.seaAt(polar(r, deg).x, polar(r, deg).z)) return false;
  return true;
};
const INSIDE = new Set([LAND.heart, LAND.peak, LAND.rift]); // the crater
const OUTSIDE = new Set([LAND.hope, LAND.meadows, LAND.desert, LAND.woods, LAND.tundra, LAND.ice, LAND.swamps, LAND.crags]); // the lands before the pass
const cellOf = (x, z) => Math.max(0, Math.min(G.g.n - 1, Math.round((x + G.g.half) / G.g.cell))) + Math.max(0, Math.min(G.g.n - 1, Math.round((z + G.g.half) / G.g.cell))) * G.g.n;
const landAt = (x, z) => G.land[Math.max(0, Math.min(G.g.n - 1, Math.round((x + G.g.half) / G.g.cell))) + Math.max(0, Math.min(G.g.n - 1, Math.round((z + G.g.half) / G.g.cell))) * G.g.n];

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
// The belt of cliffs at a bearing, coming from outside the rim (`side` 1) or from the crater (-1): the last point of
// the lower ledge before the face, m from МИД; null: no face on this ray.
function faceAt(deg, side) {
  const from = side > 0 ? RIM.out + WANDER.r + 150 : RIM.in - WANDER.r - 100, to = RIM.crest; // (the ring wanders in and out)
  for (let r = from; side > 0 ? r > to - WANDER.r - 150 : r < to + WANDER.r + 150; r -= side * MESH_STEP) {
    const p = polar(r, deg), q = polar(r - side * 2 * MESH_STEP, deg);
    if (W.groundAt(q.x, q.z) - W.groundAt(p.x, p.z) > 30) return r;
  }
  return null;
}
const JUMP_UP = (JUMP.v ** 2 + JUMP.again ** 2) / (2 * JUMP.g) + HERO.step + 1; // m: as high as her two jumps and a step take her, and a metre
const FOOT_TOP = ISLE.cliff.from + (ISLE.cliff.at - ISLE.cliff.from) * ISLE.cliff.ledge + 1; // m: the lower ledge is nowhere higher

test('the island is the generator\'s world of its seed, the same every time it is built', () => {
  assert.equal(G.issues.length, 0, 'the generator could not keep the plan: ' + JSON.stringify(G.issues[0]));
  const again = buildIsland();
  assert.equal(printOf(again.island), printOf(G));
  for (let k = 0; k < 400; k++) {
    const x = ((k * 7919) % 9400) - 4700 + 0.37, z = ((k * 104729) % 9400) - 4700 + 0.61;
    assert.equal(again.groundAt(x, z), W.groundAt(x, z));
  }
  assert.deepEqual(again.start, W.start);
});

test('the ground is the mesh\'s own triangles: at its points the land\'s height, between them the flat triangle the page draws', () => {
  const S = MESH_STEP;
  for (let k = 0; k < 3000; k++) {
    const x = ((k * 7919) % 9600) - 4800 + ((k * 31) % 97) / 97, z = ((k * 104729) % 9600) - 4800 + ((k * 17) % 89) / 89;
    const i = Math.floor(x / S), j = Math.floor(z / S), fx = x / S - i, fz = z / S - j, h = (a, b) => W.meshHeightAt((i + a) * S, (j + b) * S);
    // (client/terrain.js: a cell's two triangles are a, c, b and b, c, d: the diagonal runs from (i+1, j) to (i, j+1))
    const flat = fx + fz <= 1 ? h(0, 0) + (h(1, 0) - h(0, 0)) * fx + (h(0, 1) - h(0, 0)) * fz : h(1, 1) + (h(0, 1) - h(1, 1)) * (1 - fx) + (h(1, 0) - h(1, 1)) * (1 - fz);
    assert.ok(Math.abs(W.groundAt(x, z) - flat) < 1e-3, `at ${x.toFixed(1)}, ${z.toFixed(1)}: the ground ${W.groundAt(x, z)}, the triangle ${flat}`);
    assert.equal(h(0, 0), Math.fround(W.heightAt(i * S, j * S)));
    const s = W.slopeAt(x, z);
    assert.ok(Math.abs(s.s - Math.hypot(s.sx, s.sz)) < 1e-9 && Number.isFinite(s.s));
  }
});

test('the land is smooth between the generator\'s cells: off the cliffs no step at the mesh\'s 4 m', () => {
  // along lines through the lands outside the rim and across the crater's floor: the steepest 4 m of each is a slope, not a step
  for (const [x0, z0, dx, dz, n] of [[-3000, 3000, 1, 0, 1400], [-1600, -1000, 0, 1, 900], [MID[0] - 380, MID[1] + 560, 1, 0, 190], [3600, -1400, -1, 0, 500]]) {
    let worst = 0;
    for (let k = 0; k < n; k++) worst = Math.max(worst, Math.abs(W.groundAt(x0 + dx * 4 * (k + 1), z0 + dz * 4 * (k + 1)) - W.groundAt(x0 + dx * 4 * k, z0 + dz * 4 * k)));
    assert.ok(worst < 6, `a step of ${worst.toFixed(1)} m in 4 m on the line from ${x0}, ${z0}`);
  }
  // and a cell of the generator is not a flat tile: inside one the ground goes on rising as it did
  const p = polar(RIM.out + 60, 300), a = W.heightAt(p.x, p.z), b = W.heightAt(p.x + p.ux * 5, p.z + p.uz * 5), c = W.heightAt(p.x + p.ux * 10, p.z + p.uz * 10);
  assert.ok(Math.abs(b - a - (c - b)) < 0.35 * Math.abs(c - a) + 0.05, `the rise of two halves of 10 m: ${(b - a).toFixed(2)} and ${(c - b).toFixed(2)}`);
});

test('the game begins on Тихая Гавань\'s quay: by the sea, on dry level ground, her car by her side; the port and Город Надежды are named for those who build them, the mine\'s door too', () => {
  const at = startOf(W), car = carStartOf(W), sim = new Sim(W), port = G.places.find(p => p.key === 'harbour'), hope = G.places.find(p => p.key === 'hope');
  assert.equal(at.name, 'Тихая Гавань');
  assert.ok(Math.hypot(at.x - port.x, at.z - port.z) < 260, `${Math.hypot(at.x - port.x, at.z - port.z).toFixed(0)} m from the port's middle`);
  let sea = Infinity;
  for (let a = 0; a < 16; a++) for (let d = 5; d < sea; d += 5) if (W.seaAt(at.x + Math.sin((a * Math.PI) / 8) * d, at.z + Math.cos((a * Math.PI) / 8) * d)) sea = d;
  assert.ok(sea < 60, `the sea is ${sea} m from where the game begins`);
  assert.ok(W.groundAt(at.x, at.z) > 0.3 && !W.seaAt(at.x, at.z) && W.waterAt(at.x, at.z) < W.groundAt(at.x, at.z) && W.slopeAt(at.x, at.z).s < 0.25);
  assert.ok(Math.hypot(car.x - at.x, car.z - at.z) < 12 && sim.car && sim.car.hers && Math.hypot(sim.car.x - car.x, sim.car.z - car.z) < 0.01);
  assert.equal(sim.hero.y, W.groundAt(at.x, at.z));
  // the pier she lands at lies behind her, out to sea; the port's own place rises her there
  assert.ok(W.kits.sets.some(k => k.kind === 'pier' && k.at === 'harbour' && Math.hypot(k.x - at.x, k.z - at.z) < 40), 'no pier by where the game begins');
  assert.equal(W.sites.find(q => q.key === 'harbour').rise, W.begin);
  // W.cities: the two cities by name (the list itself is empty: the old map's cities are none here)
  assert.equal(W.cities.length, 0);
  for (const [key, p] of [['harbour', port], ['hope', hope]]) {
    const c = W.cities[key];
    assert.deepEqual([c.key, c.name, c.x, c.z, c.r], [key, p.name, p.x, p.z, p.town], key);
    assert.ok(Number.isFinite(c.yaw) && c.r >= 90, `${key}: yaw ${c.yaw}, r ${c.r}`);
    // level ground all over its round, the plan's road through its middle
    let lo = Infinity, hi = -Infinity;
    for (let dx = -c.r; dx <= c.r; dx += 10) for (let dz = -c.r; dz <= c.r; dz += 10) if (Math.hypot(dx, dz) < c.r - 10 && !W.roadNear(c.x + dx, c.z + dz, 14)) (lo = Math.min(lo, G.h[cellOf(c.x + dx, c.z + dz)])), (hi = Math.max(hi, G.h[cellOf(c.x + dx, c.z + dz)]));
    assert.ok(hi - lo < 1.5, `${c.name}: its ground lies from ${lo.toFixed(1)} to ${hi.toFixed(1)} m`);
    assert.ok(W.roadNear(c.x, c.z, 30), `${c.name}: no road through its middle`);
  }
  const drive = road('tract').len.at(-1);
  assert.ok(drive > 1200 && drive < 2300, `the Tract from the port to Город Надежды is ${drive.toFixed(0)} m`);
  console.log(`      the drive from Тихая Гавань to Город Надежды: ${(drive / 1000).toFixed(2)} km, ${(drive / 25 / 60).toFixed(1)} min at 90 km/h`);
  // the mine's door: on dry ground by its lane's end, near the port, she looks up a hillside
  const M = W.mine, by = W.roadNear(M.x, M.z, 30), fx = Math.sin(M.yaw), fz = Math.cos(M.yaw);
  assert.ok(M.name === 'Шахта' && Math.abs(M.y - W.groundAt(M.x, M.z)) < 0.01 && by && !W.seaAt(M.x, M.z), 'the mine\'s door');
  assert.ok(Math.hypot(M.x - port.x, M.z - port.z) < 1600, `the mine is ${Math.hypot(M.x - port.x, M.z - port.z).toFixed(0)} m from the port`);
  assert.ok(W.heightAt(M.x + fx * 60, M.z + fz * 60) - W.heightAt(M.x - fx * 20, M.z - fz * 20) > 6, `before the mine's door the hill rises ${(W.heightAt(M.x + fx * 60, M.z + fz * 60) - W.heightAt(M.x - fx * 20, M.z - fz * 20)).toFixed(1)} m in 80 m`);
});

test('she walks 500 m up the Tract from the start, on the ground all the way', () => {
  const sim = new Sim(W), h = sim.hero, T = road('tract');
  Object.assign(h, { x: W.start.x, z: W.start.z, y: W.groundAt(W.start.x, W.start.z), yaw: W.start.yaw });
  sim.monsters.packs = []; // (the walk is about the ground: whether a pack by the road fells her on the way is the creatures' luck)
  let k = 8;
  for (let i = 0; i < 120 / TICK && T.len[k] < 520; i++) {
    const [tx, tz] = T.pts[k], yaw = Math.atan2(tx - 6 - h.x, tz - h.z); // (along its shoulder)
    if (Math.hypot(tx - 6 - h.x, tz - h.z) < 4) k++;
    sim.step(input({ mx: Math.sin(yaw), mz: Math.cos(yaw), run: true, aim: yaw, jump: i % 300 === 299 }));
    assert.ok(Number.isFinite(h.x + h.y + h.z));
    if (!h.air) assert.ok(Math.abs(h.y - W.floorAt(h.x, h.z, h.y + 0.3)) < 0.01, `step ${i}: she is at ${h.y}, the floor at ${W.floorAt(h.x, h.z, h.y + 0.3)}`);
    else assert.ok(h.y > W.groundAt(h.x, h.z) - 0.01, 'she is under the ground');
  }
  assert.ok(Math.hypot(h.x - W.start.x, h.z - W.start.z) >= 400, `she came ${Math.hypot(h.x - W.start.x, h.z - W.start.z).toFixed(0)} m`);
});

test('her car drives off from the start and stays on the ground', () => {
  const sim = new Sim(W), c = sim.car, h = sim.hero;
  Object.assign(h, { x: c.x + 1.6, z: c.z });
  sim.step(input({ use: true }));
  assert.ok(h.inCar, 'she did not get in');
  for (let i = 0; i < 12 / TICK; i++) {
    sim.step(input({ throttle: 1 }));
    if (!c.air) assert.ok(Math.abs(c.y - W.floorAt(c.x, c.z, c.y + 0.3)) < 0.01, `step ${i}: the car at ${c.y}, the floor at ${W.floorAt(c.x, c.z, c.y + 0.3)}`);
    else assert.ok(c.y > W.groundAt(c.x, c.z) - 0.01, 'the car is under the ground');
  }
  const from = carStartOf(W);
  assert.ok(Math.hypot(c.x - from.x, c.z - from.z) > 60, `it came ${Math.hypot(c.x - from.x, c.z - from.z).toFixed(0)} m from the quay`); // (inland of the quay stand the dummies' line and the port's houses: it drives off, not far)
});

test('the sea is the world\'s edge: on foot and on wheels one wades in to the waist and no further', () => {
  // west of the start the sea is nearest: straight into it, along the first row by the start's with nothing standing
  // in the way down the beach (a wreck or a boulder on the sand is a wall: it is the sea's edge that is tried here)
  const at = z => {
    let x = W.start.x;
    while (!W.seaAt(x, z) && W.start.x - x < 2500) x -= 20;
    return x;
  };
  const free = (x, z) => [-2.5, 0, 2.5].every(side => { for (let d = -80; d <= 70; d++) if (W.col.blocked(x + d, z + side)) return false; return true; });
  const from = { x: W.start.x, z: [0, 10, -10, 20, -20, 30, -30, 40, -40, 50, -50].map(dz => W.start.z + dz).find(z => free(at(z), z)) ?? W.start.z };
  const x = at(from.z);
  assert.ok(from.x - x < 2500, 'no sea west of the start');
  for (const wheels of [false, true]) {
    const sim = wheels ? carAt(x + 60, from.z, -Math.PI / 2) : gameAt(x + 60, from.z, -Math.PI / 2), b = wheels ? sim.car : sim.hero;
    let deepest = 0;
    for (let i = 0; i < 40 / TICK; i++) {
      sim.step(wheels ? input({ throttle: 1 }) : input({ mx: -1, mz: 0, run: true, aim: -Math.PI / 2, jump: i % 120 === 0 }));
      deepest = Math.max(deepest, W.sea - W.groundAt(b.x, b.z));
    }
    assert.ok(deepest > ISLE.wade * 0.6, `${wheels ? 'the car' : 'she'} never came into the water (${deepest.toFixed(2)} m)`);
    assert.ok(deepest < ISLE.wade + 0.35, `${wheels ? 'the car' : 'she'} went ${deepest.toFixed(2)} m deep`);
    assert.ok(Math.abs(b.x) < ISLE.edge + 1 && Math.abs(b.z) < ISLE.edge + 1);
  }
  // and every lake: from its west shore towards its middle, down into its water no deeper
  for (const L of G.lakes) {
    let sx = L.x;
    while (W.waterAt(sx, L.z) - W.groundAt(sx, L.z) > 0) sx -= 4;
    const sim = gameAt(sx - 10, L.z, Math.PI / 2), h = sim.hero;
    let deepest = -Infinity;
    for (let i = 0; i < 30 / TICK; i++) {
      sim.step(input({ mx: 1, mz: 0, run: true, aim: Math.PI / 2, jump: i % 120 === 0 }));
      deepest = Math.max(deepest, L.level - W.groundAt(h.x, h.z));
    }
    assert.ok(deepest > ISLE.wade * 0.6 && deepest < ISLE.wade + 0.6, `in the lake ${L.name || L.id} she went ${deepest.toFixed(2)} m deep`);
  }
});

test('the half-ring has its belt of cliffs all along, outside and inside, but in the pass', () => {
  let along = 0;
  for (let deg = 0; deg < 360; deg += 2) {
    if (inPass(deg) || !whole(deg)) continue;
    along += 2;
    for (const side of [1, -1]) assert.ok(faceAt(deg, side) !== null, `no cliff at bearing ${deg}, from ${side > 0 ? 'outside' : 'the crater'}`);
  }
  assert.ok(along > 130, `the half-ring stands whole over ${along} degrees only`);
  const C = ISLE.cliff;
  // nothing but the rim and the ridge reaches the belt's heights: the passes' floors and МИД's peak lie under it
  for (let c = 0; c < G.h.length; c++) if (G.h[c] > C.from && G.h[c] < C.to) assert.ok([LAND.rim, LAND.ridge, LAND.pass].includes(G.land[c]), `ground of the belt's height off the mountains (${LANDS[G.land[c]].name})`);
});

// The ways a body is sent at the face: straight in, and aslant by these degrees to either side
const ASLANT = [0, 30, -30, 60, -60, 75, -75, 84, -84];

test('the rim is not climbed on foot: at points all along it, from outside and from the crater, straight and aslant, running and jumping', () => {
  for (let deg = 5; deg < 360; deg += 10) {
    if (inPass(deg) || !whole(deg)) continue;
    for (const side of [1, -1]) {
      const r = faceAt(deg, side);
      for (const turn of ASLANT) {
        const p = polar(r + side * 6, deg), way = Math.atan2(p.ux * side, p.uz * side) + turn * RAD, sim = gameAt(p.x, p.z, way), h = sim.hero;
        let top = h.y;
        // (the jump's key held at every second bearing: a jump the moment she lands, and its second one in the air)
        for (let i = 0; i < 8 / TICK; i++) {
          sim.step(input({ mx: Math.sin(way), mz: Math.cos(way), run: true, aim: way, jump: deg % 20 === 5 ? true : i % 40 === 0 }));
          top = Math.max(top, h.y);
        }
        for (let i = 0; i < 3 / TICK; i++) sim.step(NO_INPUT); // (what she won by a jump up the face she slides down again)
        // a jump lifts her its own height up the face (two jumps and a step: JUMP_UP), never onto it
        assert.ok(top < FOOT_TOP + JUMP_UP && W.groundAt(h.x, h.z) < FOOT_TOP, `bearing ${deg}, from ${side > 0 ? 'outside' : 'the crater'}, ${turn} degrees aslant: she came up to ${top.toFixed(0)} m, and stands at ${W.groundAt(h.x, h.z).toFixed(0)} m`);
      }
    }
  }
});

test('the rim is not climbed on wheels: at points all along it, a sport car at full throttle, straight and aslant, with a run-up', () => {
  let tried = 0;
  for (let deg = 5; deg < 360; deg += 10) {
    if (inPass(deg) || !whole(deg)) continue;
    for (const side of [1, -1]) {
      const r = faceAt(deg, side);
      for (const turn of ASLANT)
        for (const [back, steer] of [[8, 0], [40, 0], [40, 0.25], [40, -0.25], [250, 0]]) { // m before the face: from a stand; with a run-up over the ledge, the wheel straight and held to either side; from down the rim's side at speed
          if (back > 100 && turn) continue;
          const p = polar(r + side * back, deg), way = Math.atan2(p.ux * side, p.uz * side) + turn * RAD, sim = carAt(p.x, p.z, way), c = sim.car;
          let top = -Infinity;
          for (let i = 0; i < 12 / TICK; i++) {
            sim.step(input({ throttle: 1, steer }));
            top = Math.max(top, W.groundAt(c.x, c.z));
          }
          tried++;
          assert.ok(top < FOOT_TOP, `bearing ${deg}, from ${side > 0 ? 'outside' : 'the crater'}, ${turn} degrees aslant, ${back} m of run-up, the wheel at ${steer}: the ground under the car came up to ${top.toFixed(0)} m`);
        }
    }
  }
  assert.ok(tried > 1000, `${tried} tries`);
});

test('nor along the face: where it runs along the mesh\'s own lines a car goes nearly beside it, and the rock is a wall', () => {
  // (by the slope's rules alone such a way IS a way up: a wall of the land is a rise along the car's own way, and
  // 3 to 5 degrees off the face's line 70 m of rock are a ramp. The face's cells are walls of W.col for that.)
  for (const deg of [359, 0, 1, 179, 180, 181, 224, 225, 226, 314, 315, 316].filter(whole))
    for (const hand of [1, -1])
      for (let off = 1; off <= 12; off += 1) {
        const r = faceAt(deg, 1), p = polar(r + 3, deg), way = Math.atan2(p.ux, p.uz) + hand * (90 - off) * RAD, sim = carAt(p.x, p.z, way), c = sim.car;
        let top = -Infinity;
        for (let i = 0; i < 12 / TICK; i++) {
          sim.step(input({ throttle: 1 }));
          top = Math.max(top, W.groundAt(c.x, c.z));
        }
        assert.ok(top < FOOT_TOP, `bearing ${deg}, ${off * hand} degrees off the face's line: the ground under the car came up to ${top.toFixed(0)} m`);
      }
});

test('the ridge has its belt of cliffs on both sides all along but at its two passes and its ends: she does not climb it, on foot or on wheels; a driver crosses it by each pass\'s road', () => {
  // across the ridge (it runs north to south: along x) at places 250 m apart down its length, from each side
  const zs = [];
  for (let z = RIDGE.pts[0][1] + RIDGE.ends + 150; z <= RIDGE.pts.at(-1)[1] - RIDGE.ends - 150; z += 250) {
    const s = ridgeAt(RIDGE.pts[0][0], z).s;
    if (PASS_AT.every((p, i) => Math.abs(s - p) > RIDGE.passes[i].half + RIDGE.passes[i].shoulder + 120)) zs.push(z);
  }
  assert.ok(zs.length >= 6 && RIDGE_LEN > 4000, `${zs.length} places along the ridge`);
  let runs = 0;
  for (const z of zs)
    for (const side of [-1, 1]) { // from the west, from the east
      const x0 = RIDGE.pts[0][0] + side * (RIDGE.half * 1.6 + RIDGE.wander + 200);
      let face = null;
      for (let x = x0; Math.abs(x - x0) < RIDGE.half * 2.5 && face === null; x -= side * MESH_STEP) if (W.groundAt(x - side * 2 * MESH_STEP, z) - W.groundAt(x, z) > 30) face = x;
      assert.ok(face !== null, `no cliff on the ridge's ${side < 0 ? 'west' : 'east'} side at z ${z}`);
      for (const turn of [0, 40, -40, 75, -75]) {
        const way = Math.atan2(-side, 0) + turn * RAD, sim = gameAt(face + side * 6, z, way), h = sim.hero;
        let top = h.y;
        for (let i = 0; i < 8 / TICK; i++) (sim.step(input({ mx: Math.sin(way), mz: Math.cos(way), run: true, aim: way, jump: i % 40 === 0 })), (top = Math.max(top, h.y)));
        for (let i = 0; i < 3 / TICK; i++) sim.step(NO_INPUT);
        assert.ok(top < FOOT_TOP + JUMP_UP && W.groundAt(h.x, h.z) < FOOT_TOP, `the ridge at z ${z} from the ${side < 0 ? 'west' : 'east'}, ${turn} degrees aslant: she came up to ${top.toFixed(0)} m, and stands at ${W.groundAt(h.x, h.z).toFixed(0)} m`);
        const car = carAt(face + side * 40, z, way), c = car.car;
        let high = -Infinity;
        for (let i = 0; i < 12 / TICK; i++) (car.step(input({ throttle: 1 })), (high = Math.max(high, W.groundAt(c.x, c.z))));
        assert.ok(high < FOOT_TOP, `the ridge at z ${z} from the ${side < 0 ? 'west' : 'east'}, ${turn} degrees aslant: the ground under the car came up to ${high.toFixed(0)} m`);
        runs += 2;
      }
    }
  // and the passes are open: a driver takes each pass's road from its west end to its east end
  for (const P of RIDGE.passes) {
    const r = drive([[P.key, 1]], { from: 1 });
    assert.ok(r.arrived && r.under === 0, `${P.name}: the driver came ${(r.far / 1000).toFixed(1)} of ${(r.total / 1000).toFixed(1)} km, to ${r.at}`);
    const rd = road(P.key);
    assert.ok(rd.pts[0][0] < RIDGE.pts[0][0] - RIDGE.half && rd.pts.at(-1)[0] > RIDGE.pts[0][0] + RIDGE.half && Math.max(...rd.hs) < ISLE.cliff.from - 20, `${P.name}: its road's highest point ${Math.max(...rd.hs).toFixed(0)} m`);
  }
  console.log(`      ${zs.length} places along the ridge, ${runs} runs at its two faces: none came up; both passes driven`);
});

// МИД's spire (ISLE.spire): the least height over the sea at its axis that an eye `eye` m over the ground at a place sees
function seenFrom(x, z, eye = 10) {
  const S = ISLE.spire, d = Math.hypot(x - S.x, z - S.z), y0 = W.groundAt(x, z) + eye;
  let rise = -Infinity;
  for (let t = 4; t < d - ISLE.spire.r; t += 4) rise = Math.max(rise, (W.groundAt(x + ((S.x - x) * t) / d, z + ((S.z - z) * t) / d) - y0) / t);
  return y0 + rise * d;
}

test('МИД\'s spire stands on the peak\'s level top, and over the rim: from the start its upper part is seen and its foot hidden, from the rim\'s foot none of it, from the pass all', () => {
  const S = ISLE.spire, y = W.groundAt(S.x, S.z);
  assert.ok(S.r < PEAK.top / 2.5 && Math.abs(y - PEAK.h) < 5, `its foot of ${S.r} m at ${y.toFixed(1)} m`);
  for (let deg = 0; deg < 360; deg += 10)
    for (let r = 0; r <= S.r + 30; r += 10) {
      const p = polar(r, deg), h = W.groundAt(p.x, p.z);
      assert.ok(Math.abs(h - y) < 4, `the ground under it at ${r} m, bearing ${deg}: ${h.toFixed(1)} m, at its middle ${y.toFixed(1)}`);
    }
  const start = seenFrom(W.start.x, W.start.z), port = G.places.find(p => p.key === 'cove'), far = seenFrom(port.x, port.z);
  assert.ok(S.top - start > 300 && start > PEAK.h + 30, `from the start it is seen from ${start.toFixed(0)} m up: ${(S.top - start).toFixed(0)} m of it`);
  console.log(`      from the start ${(S.top - start).toFixed(0)} m of it are seen, from ${port.name} ${(S.top - far).toFixed(0)} m`);
  assert.ok(S.top - far > 100, `from ${port.name} it is seen from ${far.toFixed(0)} m up`);
  const foot = polar(RIM.out + 60, 225), saddle = polar(RIM.crest, PASS.at);
  assert.ok(seenFrom(foot.x, foot.z) > S.top, 'it is seen from the rim\'s very foot');
  assert.ok(seenFrom(saddle.x, saddle.z) < PEAK.h + 60, `from the pass it is hidden up to ${seenFrom(saddle.x, saddle.z).toFixed(0)} m`);
});

// (its wall is a round of boxes: their corners stand this share of its radius inside and outside the round at most)
const SPIRE_IN = 0.93, SPIRE_OUT = 1.07;

test('the spire\'s foot is a wall: she runs at it from 8 sides, jumping, and stays outside', () => {
  const S = ISLE.spire;
  for (let k = 0; k < 8; k++) {
    const deg = k * 45 + 7, p = polar(S.r + 30, deg), way = Math.atan2(p.ux, p.uz), sim = gameAt(p.x, p.z, way), h = sim.hero;
    let nearest = Infinity;
    for (let i = 0; i < 12 / TICK; i++) {
      sim.step(input({ mx: Math.sin(way), mz: Math.cos(way), run: true, aim: way, jump: i % 50 === 0 }));
      nearest = Math.min(nearest, Math.hypot(h.x - S.x, h.z - S.z));
    }
    assert.ok(nearest > S.r * SPIRE_IN, `bearing ${deg}: she came to ${nearest.toFixed(1)} m from its middle`);
    assert.ok(nearest < S.r * SPIRE_OUT + 1, `bearing ${deg}: she never reached it (${nearest.toFixed(1)} m)`);
    const q = polar((S.r + 30) * 0.5, deg), o = polar((S.r + 30) * 1.2, deg);
    assert.ok(W.col.blocked(q.x, q.z, true) && !W.col.blocked(o.x, o.z));
  }
});

test('a car driven at the spire\'s foot from 8 sides stops outside it', () => {
  const S = ISLE.spire;
  for (let k = 0; k < 8; k++) {
    const deg = k * 45 + 19, p = polar(S.r + 62, deg), way = Math.atan2(p.ux, p.uz), sim = carAt(p.x, p.z, way), c = sim.car;
    let nearest = Infinity, fast = 0;
    for (let i = 0; i < 10 / TICK; i++) {
      sim.step(input({ throttle: 1 }));
      nearest = Math.min(nearest, Math.hypot(c.x - S.x, c.z - S.z));
      fast = Math.max(fast, Math.hypot(c.vx, c.vz));
    }
    assert.ok(fast > 20, `bearing ${deg}: the car never ran (${fast.toFixed(1)} m/s)`);
    assert.ok(nearest > S.r * SPIRE_IN - 1, `bearing ${deg}: the car came to ${nearest.toFixed(1)} m from its middle`);
    assert.ok(nearest < S.r * SPIRE_OUT + 6, `bearing ${deg}: the car never reached it (${nearest.toFixed(1)} m)`);
  }
});

// ---------------------------------------------------------------- the roads (slice 2)
const road = id => W.roads.find(r => r.id === id), IR = ISLE.roads;
const turnAt = (rd, i) => {
  const a = rd.pts[i - 1], b = rd.pts[i], c = rd.pts[i + 1], ax = b[0] - a[0], az = b[1] - a[1], bx = c[0] - b[0], bz = c[1] - b[1];
  return Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
};

test('the roads are the generator\'s ways: the Tract, the two ways round the ridge, the passes\' roads, the gate\'s road with its bridge, the side roads; every one of a width, heights at its points, the same from the same seed', () => {
  assert.equal(roadsPrint(buildIsland()), roadsPrint(W));
  for (const id of ['tract', 'west', 'east', 'south', 'north', 'gate', 'bridge', 'mid', 'pit', 'to-fishers']) assert.ok(road(id), 'no road ' + id);
  for (const rd of W.roads) {
    const n = rd.pts.length;
    assert.ok(n >= 2 && rd.w === IR.w[rd.kind] && rd.closed === false && rd.tan.length === n && rd.len.length === n && rd.hs.length === n && rd.deck.length === n && rd.bed.length === n, rd.id);
    for (let i = 0; i < n; i++) assert.ok(Number.isFinite(rd.pts[i][0] + rd.pts[i][1] + rd.hs[i] + rd.len[i]) && Math.abs(Math.hypot(rd.tan[i][0], rd.tan[i][1]) - 1) < 1e-9, `${rd.id} at ${i}`);
    for (let i = 1; i < n; i++) assert.ok(rd.len[i] - rd.len[i - 1] > 0.5 && rd.len[i] - rd.len[i - 1] < 30, `${rd.id}: a stretch of ${(rd.len[i] - rd.len[i - 1]).toFixed(1)} m at ${i}`);
  }
  const tract = W.roads.filter(r => r.kind === 'tract').reduce((sum, r) => sum + r.len.at(-1), 0);
  assert.ok(tract > 15000 && Math.hypot(road('tract').pts[0][0] - W.start.x, road('tract').pts[0][1] - W.start.z) < 120, `the Tract (${(tract / 1000).toFixed(1)} km) does not begin by the start`);
  assert.deepEqual(W.roadNotes.filter(q => !/left out/.test(q.what)), [], 'a way could not be made as it should');
  assert.equal(W.street, false);
});

test('no road is steeper than its kind\'s grade, and none turns tighter than a road\'s radius: a hairpin is a loop', () => {
  for (const rd of W.roads) {
    // (the railway's embankment comes down to a road it crosses: that slope is its own)
    const G0 = WAYS[rd.kind].grade, most = G0 * 1.02 + (rd.rail ? IR.rail / IR.level[1] + 0.004 : 0.001);
    for (let i = 1; i < rd.pts.length; i++) {
      const g = Math.abs(rd.hs[i] - rd.hs[i - 1]) / (rd.len[i] - rd.len[i - 1]);
      assert.ok(g <= most, `${rd.id} at ${i}: a grade of ${g.toFixed(4)} (its kind's: ${G0})`);
    }
    // the turn over any 12 m of it is no more than a bend of the least radius turns (but at its very ends, where it comes onto another road)
    const least = IR.radius * Math.min(...IR.sizes) * 0.9;
    for (let i = 3; i < rd.pts.length - 3; i++) {
      let sum = 0, far = 0, j = i;
      for (; j < rd.pts.length - 3 && far < 12; j++) (sum += turnAt(rd, j)), (far = rd.len[j] - rd.len[i - 1]);
      assert.ok(sum <= (far + 6) / least, `${rd.id} at ${i}: a turn of ${((sum * 180) / Math.PI).toFixed(0)} degrees in ${far.toFixed(0)} m`);
    }
  }
  // the pass's hairpins are there, as loops: the gate's road turns more than 120 degrees within 150 m
  const T = road('gate');
  let loops = 0;
  for (let i = 1, sum = 0, from = 1; i < T.pts.length - 1; i++) {
    sum += turnAt(T, i);
    while (T.len[i] - T.len[from] > 150) sum -= turnAt(T, from++);
    if (sum > (120 * Math.PI) / 180) (loops++, (sum = 0), (from = i + 1));
  }
  assert.ok(loops >= 1, `only ${loops} hairpins on the gate's road`);
});

test('a road\'s surface is its profile: the ground (on a bridge the deck) under its middle line within centimetres, across its lanes too', () => {
  let worst = 0, off = 0, count = 0;
  for (const rd of W.roads)
    for (let i = 0; i + 1 < rd.pts.length; i++)
      for (const f of [0, 0.5])
        for (const o of [0, -0.3, 0.3]) {
          const a = rd.pts[i], b = rd.pts[i + 1], x = a[0] + (b[0] - a[0]) * f - rd.tan[i][1] * o * rd.w, z = a[1] + (b[1] - a[1]) * f + rd.tan[i][0] * o * rd.w;
          const y = rd.hs[i] + (rd.hs[i + 1] - rd.hs[i]) * f, err = Math.abs(W.floorAt(x, z, y + 0.6) - y);
          count++;
          if (err > 0.05) off++;
          if (err > worst) worst = err;
          assert.ok(err < 0.3, `${rd.id} at ${i}: the floor ${W.floorAt(x, z, y + 0.6).toFixed(2)}, its profile ${y.toFixed(2)} (at ${x.toFixed(0)}, ${z.toFixed(0)})`);
        }
  // (more than 5 cm off only where two roads meet at two slopes: a lane or a side road every few hundred metres)
  assert.ok(off < count / 150, `${off} of ${count} places are more than 5 cm off (the worst ${worst.toFixed(2)} m)`);
});

test('a road\'s bed is cut and banked into the land: level across its shoulders, then a slope, no wall; and the cliffs\' belt is not cut', () => {
  // (every piece of the Tract; but where another road's bed reaches, as at a fork, the two beds blend: «a road's
  // surface is its profile» holds there)
  const crowded = (T, x, z, r) => W.roads.some(o => o !== T && o.pts.some(p => Math.abs(p[0] - x) < r && Math.abs(p[1] - z) < r && Math.hypot(p[0] - x, p[1] - z) < r));
  let cut = 0, bank = 0;
  for (const T of W.roads.filter(r => r.kind === 'tract'))
    for (let i = 40; i < T.pts.length - 40; i += 7) {
      if (T.deck[i] || T.deck[i - 1] || T.deck[i + 1]) continue;
      const [x, z] = T.pts[i], nx = -T.tan[i][1], nz = T.tan[i][0], flat = T.w / 2 + IR.shoulder;
      if (crowded(T, x, z, 2 * flat + IR.reach)) continue;
      for (const side of [-1, 1]) {
        // level out to the shoulder's edge (a mesh cell short of it), then never steeper than a slope a car and she climb
        assert.ok(Math.abs(W.groundAt(x + nx * side * (flat - 6), z + nz * side * (flat - 6)) - T.hs[i]) < 0.12, `the shoulder at ${i} is not level`);
        for (let d = flat; d < flat + IR.reach; d += 4) {
          const rise = Math.abs(W.groundAt(x + nx * side * (d + 4), z + nz * side * (d + 4)) - W.groundAt(x + nx * side * d, z + nz * side * d)) / 4;
          if (W.roadNear(x + nx * side * (d + 2), z + nz * side * (d + 2), 60).road === T && W.roadNear(x + nx * side * (d + 2), z + nz * side * (d + 2), 60).d > d - 3) assert.ok(rise < 1.2, `a wall beside the Tract at ${i}: ${rise.toFixed(2)} a metre`);
        }
        const edge = W.groundAt(x + nx * side * (flat + 10), z + nz * side * (flat + 10)) - T.hs[i];
        if (edge > 1.5) cut++;
        if (edge < -1.5) bank++;
      }
    }
  assert.ok(cut > 20 && bank > 20, `the Tract has ${cut} cuts and ${bank} banks`);
  // no road's bed where the rim's belt of cliffs is
  for (const rd of W.roads) for (let i = 0; i < rd.pts.length; i++) assert.ok(rd.hs[i] < ISLE.cliff.from - IR.belt[0], `${rd.id} runs in the cliffs' belt at ${i}`);
});

// A car of the game's own driver (traffic.js: it only presses the pedals) on a road, sent along a route: the roads'
// names in turn, each with the way along it (1 up its points, -1 down). Returns what happened on the way.
function drive(route, { from = 0, until = Infinity } = {}) {
  const sim = new Sim(W), legs = route.map(([id, dir]) => ({ ri: W.roads.findIndex(r => r.id === id), dir }));
  // the route's points: of each leg from where the leg before came onto it to where the next one leaves it
  const pts = [];
  legs.forEach((leg, k) => {
    const rd = W.roads[leg.ri], n = rd.pts.length, near = p => rd.pts.reduce((b, q, i) => (Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(rd.pts[b][0] - p[0], rd.pts[b][1] - p[1]) ? i : b), 0);
    const a = k ? near(pts.at(-1).p) : leg.dir > 0 ? from : n - 1 - from, next = legs[k + 1] && W.roads[legs[k + 1].ri];
    const b = next ? near(next.pts[legs[k + 1].dir > 0 ? 0 : next.pts.length - 1]) : leg.dir > 0 ? n - 1 : 0;
    for (let i = a; leg.dir > 0 ? i <= b : i >= b; i += leg.dir) pts.push({ p: rd.pts[i], ri: leg.ri, i, far: pts.length ? pts.at(-1).far + Math.hypot(rd.pts[i][0] - pts.at(-1).p[0], rd.pts[i][1] - pts.at(-1).p[1]) : 0 });
  });
  const first = pts[0], t0 = W.roads[first.ri].tan[first.i], dir0 = legs[0].dir, yaw = Math.atan2(t0[0] * dir0, t0[1] * dir0);
  const c = sim.addCar({ type: 'sedan', color: 0x3c6e9e, x: first.p[0] + t0[1] * dir0 * -3, z: first.p[1] + t0[0] * dir0 * 3, yaw });
  c.driver = newDriver(first.ri, first.i, dir0);
  const out = { steps: 0, far: 0, total: pts.at(-1).far, arrived: false, slowest: Infinity, back: 0, off: 0, under: 0, stuck: 0, steep: 0, steepest: 0, steepAt: '', onDeck: 0, c, at: '' };
  let at = 0, mark = 0, markAt = 0, py = c.y, px = c.x, pz = c.z;
  for (; out.steps < 4000 / TICK && out.far < until; out.steps++) {
    // where it is along the route; the place it is after: 150 m on (past the next meeting of roads, so that it keeps to the route there)
    while (at < pts.length - 1 && Math.hypot(pts[at + 1].p[0] - c.x, pts[at + 1].p[1] - c.z) <= Math.hypot(pts[at].p[0] - c.x, pts[at].p[1] - c.z)) at++;
    let g = at;
    while (g < pts.length - 1 && pts[g].far - pts[at].far < 150) g++;
    c.driver.goal = { x: pts[g].p[0], z: pts[g].p[1] };
    c.driver.flip = 1; // (the place it is after lies round a hairpin behind its back: it does not turn back for it)
    if (c.driver.turn && !legs.some(l => l.ri === c.driver.turn.to[0])) c.driver.turn = null; // (a side road that meets its road in a bend may head straighter for that place than the bend does: it keeps to the route)
    sim.step(NO_INPUT);
    out.far = pts[at].far;
    out.at = `${W.roads[pts[at].ri].id} point ${pts[at].i} (${c.x.toFixed(0)}, ${c.z.toFixed(0)}), ${(out.steps * TICK).toFixed(0)} s`;
    const floor = W.floorAt(c.x, c.z, c.y + 0.5), v = forwardSpeed(c);
    assert.ok(Number.isFinite(c.x + c.y + c.z), 'the car is nowhere: ' + out.at);
    if (c.y < floor - 0.08) out.under++;
    assert.ok(c.y > floor - 0.5, `the car fell through at ${out.at}: it is at ${c.y.toFixed(2)}, the floor at ${floor.toFixed(2)}`);
    if (v < -0.5 || c.driver.back > 0) out.back++;
    if (W.deckAt(c.x, c.z, c.y + 0.5, 0)) out.onDeck++;
    const offRoad = Math.hypot(pts[at].p[0] - c.x, pts[at].p[1] - c.z);
    if (offRoad > 14) out.off++;
    assert.ok(offRoad < 40, 'the car left its road at ' + out.at);
    // its own climb, over every half second of its way: within its road's grade, and two fifths more (the inner lane of a bend of 15 m is a quarter shorter than the road's middle line)
    if (out.steps % 30 === 29) {
      const moved = Math.hypot(c.x - px, c.z - pz), rise = moved > 2 ? Math.abs(c.y - py) / moved : 0;
      if (rise > out.steepest) (out.steepest = rise), (out.steepAt = out.at);
      if (rise > WAYS[W.roads[pts[at].ri].kind].grade * 1.4 + 0.01) out.steep++;
      (py = c.y), (px = c.x), (pz = c.z);
    }
    // it keeps moving: every 6 s it has come further along the route
    if (out.steps - mark >= 6 / TICK) {
      if (out.far - markAt < 4) out.stuck++;
      assert.ok(out.far - markAt > 0.5 || at >= pts.length - 3, 'the car hangs at ' + out.at);
      (mark = out.steps), (markAt = out.far);
    }
    if (at >= pts.length - 2 && Math.hypot(pts.at(-1).p[0] - c.x, pts.at(-1).p[1] - c.z) < 25) {
      out.arrived = true;
      break;
    }
  }
  return out;
}

test('a driver takes the Tract from Тихая Гавань to Город Надежды, the west way to Последний бастион, the gate\'s road over the pass and the rift\'s bridge up to МИД\'s square: never through the floor, never hanging, never reversing, within the grade, and arrives', () => {
  const began = Date.now(), r = drive([['tract', 1], ['west', 1], ['gate', 1], ['bridge', 1], ['mid', 1]], { from: 1 });
  const ms = Date.now() - began;
  console.log(`      the drive: ${(r.total / 1000).toFixed(1)} km in ${(r.steps * TICK / 60).toFixed(0)} min of the game, ${ms} ms of Node; on decks ${(r.onDeck * TICK).toFixed(0)} s; steps under the floor ${r.under}, reversing ${r.back}, off its road ${r.off}, slow ${r.stuck}, steep ${r.steep} (its steepest half second: ${r.steepest.toFixed(3)} at ${r.steepAt})`);
  assert.ok(r.arrived, `it did not arrive: it came ${(r.far / 1000).toFixed(1)} of ${(r.total / 1000).toFixed(1)} km, to ${r.at}`);
  assert.equal(r.under, 0, 'steps under the floor');
  assert.equal(r.back, 0, 'it reversed');
  assert.equal(r.off, 0, 'it was off its road');
  assert.equal(r.steep, 0, 'steps steeper than the grade');
  assert.ok(r.onDeck > 60 && r.total > 10000);
  const top = road('mid').pts.at(-1);
  assert.ok(Math.hypot(r.c.x - top[0], r.c.z - top[1]) < 30 && r.c.y > PEAK.h - 30 && fromMid(r.c.x, r.c.z) < PEAK.top, 'not on МИД\'s top');
  assert.ok(ms < 45000, `the drive took ${ms} ms`);
});

test('she walks across the rift\'s bridge on its deck and does not fall; under it she walks on the rift\'s floor', () => {
  const bridges = W.decks.filter(d => d.kind !== 'deck');
  assert.deepEqual(bridges.map(d => d.kind).sort(), ['rift'], 'the plan\'s bridge is not the deck of the map');
  for (const D of bridges) {
    const T = W.roads[D.ri], t = T.tan[D.i0], [x0, z0] = T.pts[D.i0], sim = gameAt(x0 - t[0] * 30, z0 - t[1] * 30, 0), h = sim.hero;
    sim.monsters.packs = []; // (no creature on her way: the deck is what is tried here, not a fight; the rift's packs are of level 50 and more)
    let over = 0, on = 0, k = D.i0;
    for (let i = 0; i < ((T.len[D.i1] - T.len[D.i0]) / 4 + 60) / TICK && k <= D.i1; i++) {
      const b = T.pts[k], to = Math.atan2(b[0] - h.x, b[1] - h.z);
      if (Math.hypot(h.x - b[0], h.z - b[1]) < 1.5) k++;
      sim.step(input({ mx: Math.sin(to), mz: Math.cos(to), run: true, aim: to }));
      const d = W.deckAt(h.x, h.z, h.y + 0.5, 0);
      if (d) {
        assert.ok(Math.abs(h.y - d.h) < 0.05, `on ${T.id} at ${k} she is at ${h.y.toFixed(2)}, its deck at ${d.h.toFixed(2)}`);
        over = Math.max(over, d.h - W.groundAt(h.x, h.z));
        on++;
      } else assert.ok(Math.abs(h.y - W.groundAt(h.x, h.z)) < 0.05, `by ${T.id}, off its deck, she is at ${h.y.toFixed(2)}, the ground at ${W.groundAt(h.x, h.z).toFixed(2)}`);
    }
    assert.ok(k > D.i1, `she did not cross ${T.id}`);
    assert.ok(on > 60 && over > 3, `${T.id}: ${on} steps on its deck, ${over.toFixed(1)} m over the ground`);
  }
  // under the rift's bridge, where it is highest over the rift's floor: across under it, from 40 m on one side to 40 m on the other
  const B = road('bridge');
  let m = 1;
  for (let i = 1; i < B.pts.length - 1; i++) if (B.deck[i] && B.hs[i] - W.groundAt(B.pts[i][0], B.pts[i][1]) > B.hs[m] - W.groundAt(B.pts[m][0], B.pts[m][1])) m = i;
  const [mx, mz] = B.pts[m], nx = -B.tan[m][1], nz = B.tan[m][0], s2 = gameAt(mx - nx * 40, mz - nz * 40, 0), g = s2.hero, way = Math.atan2(nx, nz);
  s2.monsters.packs = [];
  assert.ok(B.hs[m] - W.groundAt(mx, mz) > 100, 'the rift\'s bridge is not high over the rift');
  let under = false;
  for (let i = 0; i < 40 / TICK && (g.x - mx) * nx + (g.z - mz) * nz < 40; i++) {
    s2.step(input({ mx: Math.sin(way), mz: Math.cos(way), run: true, aim: way }));
    assert.ok(g.y < B.hs[m] - 6, 'she is on the deck, not under it');
    if (!g.air) assert.ok(Math.abs(g.y - W.groundAt(g.x, g.z)) < 0.05, 'under the bridge she is not on the ground');
    if (W.deckAt(g.x, g.z, 1e9, 0)) under = true;
  }
  assert.ok(under && (g.x - mx) * nx + (g.z - mz) * nz >= 40, 'she did not pass under the bridge');
});

// The north shore by a cape: [x, z of the shore] every 20 m along x, from `x0` to `x1`
function shoreLine(x0, x1) {
  const out = [];
  for (let x = x0; x0 < x1 ? x <= x1 : x >= x1; x += x0 < x1 ? 20 : -20) {
    let z = -ISLE.edge;
    while (W.seaAt(x, z) && z < MID[1]) z += 4;
    out.push([x, z]);
  }
  return out;
}

test('the half-ring\'s ends stand in the sea, and its rock closes the crater from the north shore: nobody walks, wades or drives round a cape into the crater', () => {
  // each end: the last bearing where the half-ring stands whole, going from the pass round the west, and round the east
  let west = PASS.at, east = PASS.at;
  while (whole(west - 1)) west--;
  while (whole(east + 1)) east++;
  assert.ok(west > 90 && west < 180 && east > 360 && east < 450, `the half-ring's ends at the bearings ${west} and ${east % 360}`);
  let runs = 0;
  for (const end of [west, east]) {
    const cape = polar(RIM.crest, end), out = end === west ? -1 : 1; // (outside the ring is west of the west cape, east of the east one)
    for (const dir of [1]) { // from outside in: along the shore from 160 m off the cape's foot to 700 m past it (the crater has no shore of its own: below)
      const mine = dir > 0 ? OUTSIDE : INSIDE, other = dir > 0 ? INSIDE : OUTSIDE, back = shoreLine(cape.x, cape.x + out * dir * 900);
      // (the rim's own strip along the north shore is up to 250 m wide: the land behind it says whose shore it is)
      const foot = back.find(q => [60, 120, 180, 240, 300].some(d => mine.has(landAt(q[0], q[1] + d))))[0], from = foot + out * dir * 160, to = foot - out * dir * 700, line = shoreLine(from, to);
      let reached = false;
      for (const [inland, wheels] of [[-12, false], [4, false], [20, false], [50, false], [20, true], [50, true]]) {
        const [sx, sz] = line[0], sim = wheels ? carAt(sx, sz + inland, 0) : gameAt(sx, sz + inland, 0), b = wheels ? sim.car : sim.hero;
        let k = 0, crossed = false;
        for (let i = 0; i < (wheels ? 60 : 120) / TICK; i++) {
          // the place along the shore ahead of it, `inland` m from the water
          while (k < line.length - 1 && Math.hypot(line[k][0] - b.x, line[k][1] + inland - b.z) < 30) k++;
          const to2 = Math.atan2(line[k][0] - b.x, line[k][1] + inland - b.z);
          if (wheels) {
            let turn = to2 - b.yaw;
            turn = Math.atan2(Math.sin(turn), Math.cos(turn));
            sim.step(input({ throttle: 1, steer: Math.max(-1, Math.min(1, turn * 2)) }));
          } else sim.step(input({ mx: Math.sin(to2), mz: Math.cos(to2), run: true, aim: to2, jump: i % 45 === 0 }));
          if (other.has(landAt(b.x, b.z))) crossed = true;
          if (Math.abs(b.x - foot) < 40) reached = true;
        }
        runs++;
        assert.ok(!crossed, `${wheels ? 'a car' : 'she'} went round the ${end === west ? 'west' : 'east'} cape ${dir > 0 ? 'into the crater' : 'out of it'}, ${inland} m from the water`);
      }
      // (some run came up to the cape itself: its foot is 160 m on from where they set off)
      assert.ok(reached, `at the ${end === west ? 'west' : 'east'} cape, ${dir > 0 ? 'from outside' : 'from the crater'}, no run came to its foot`);
    }
  }
  // the crater's own land nowhere comes to the sea: between the two capes the shore is the ring's rock
  const n = G.g.n;
  for (let c = 0; c < n * n; c++) {
    if (!INSIDE.has(G.land[c])) continue;
    for (const d of [-4, 4, -4 * n, 4 * n]) assert.ok(G.land[c + d] !== LAND.sea, `the crater's land is 80 m from the sea at ${(c % n) * G.g.cell - G.g.half}, ${Math.floor(c / n) * G.g.cell - G.g.half}`);
  }
  console.log(`      the half-ring's ends at the bearings ${west} and ${east % 360}; ${runs} runs along the shore at them, none came round; no land of the crater by the sea`);
});

test('the map answers for its roads: the nearest road, no road near, a deck over water; the forest and the grass ask the same', () => {
  const T = road('tract'), [x, z] = T.pts[60], near = W.roadNear(x + 3, z, 20);
  assert.ok(near && near.road === T && near.d < 3.01 && near.edge < 0 && Math.abs(Math.hypot(near.tx, near.tz) - 1) < 1e-9);
  assert.equal(W.roadClear(x, z, 1.5), false);
  assert.equal(W.roadNear(x - T.tan[60][1] * 200, z + T.tan[60][0] * 200, 20) === null || W.roadNear(x - T.tan[60][1] * 200, z + T.tan[60][0] * 200, 20).road !== T, true);
  assert.equal(W.roadClear(4500, -4500, 30), true);
  // a deck over water stands over it; one over no water stands over the ground (plan v8 has no bridge over water: a road's own short decks)
  for (const D of W.decks) {
    const rd = W.roads[D.ri];
    let wet = 0;
    for (let i = D.i0; i <= D.i1; i++) {
      const level = W.waterAt(rd.pts[i][0], rd.pts[i][1]);
      if (level === -Infinity || level < W.groundAt(rd.pts[i][0], rd.pts[i][1])) continue;
      wet++;
      assert.ok(rd.hs[i] > level + 1.5, `${rd.id}: its deck is ${(rd.hs[i] - level).toFixed(1)} m over the water at ${i}`);
    }
    assert.ok(wet || rd.hs[D.i0 + 1] - W.groundAt(rd.pts[D.i0 + 1][0], rd.pts[D.i0 + 1][1]) > 1, `${rd.id}: a deck over nothing at ${D.i0}`);
  }
  assert.ok(W.rivers.length === 0 && W.riverAt(x, z, 1e4) === null, 'the island has rivers');
});

// `node tools/island-test.js --times`: no test, the minutes of the plan's drives both ways, by the game's own driver
// (the drivers' rule: a road's speed, slower in its bends; she herself drives faster)
if (process.argv[2] === '--times') {
  for (const [name, route] of [['Тихая Гавань → Город Надежды', [['tract', 1]]], ['Город Надежды → Тихая Гавань', [['tract', -1]]], ['Город Надежды → Последний бастион, the west way', [['west', 1]]], ['Последний бастион → Город Надежды, the west way', [['west', -1]]], ['Город Надежды → Последний бастион, the east way', [['east', 1]]], ['Последний бастион → Город Надежды, the east way', [['east', -1]]], ['Последний бастион → МИД', [['gate', 1], ['bridge', 1], ['mid', 1]]]]) {
    let r;
    try { r = drive(route, { from: 1 }); } catch (e) { console.log(`${name}: ${e.message}`); continue; }
    console.log(`${name}: ${(r.total / 1000).toFixed(2)} km, ${((r.steps * TICK) / 60).toFixed(1)} min${r.arrived ? '' : ' (did not arrive: at ' + r.at + ')'}, ${((r.far / (r.steps * TICK)) * 3.6).toFixed(0)} km/h on the mean`);
  }
}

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
