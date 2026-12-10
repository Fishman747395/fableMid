// The starting world of Grapelz, its first quarter (shared/grapelz-map.js, config/grapelz.js): the map built the same
// from its seed, what she sees as the game begins, the Tract from her car to the shut gate (paved, whole, no steeper
// than a road may be), the city's wall (no way in), the wolves outside it, the rings between it and the island, and
// the drive itself: a driver at the pedals from her car to the gate, timed beat by beat.
// node tools/grapelz-test.js ["a part of a test's name"]
import assert from 'node:assert/strict';
import { Sim } from '../shared/sim.js';
import { GRAPELZ as N } from '../shared/config/grapelz.js';
import { MAP_WAYS } from '../shared/config/map-ways.js';
import { BRIDGE } from '../shared/config/world.js';
import { HERO, TICK } from '../shared/config/core.js';
import { CARS, CORE_CAR } from '../shared/config/vehicles.js';
import { buildGrapelz, tractLine } from '../shared/grapelz-map.js';
import { loadMap, MAPS, ALONE } from '../shared/island.js';
import { roadsPrint } from '../shared/island-roads.js';
import { arrivalOf, wayName } from '../shared/map-ways.js';
import { isFree, floorAt } from '../shared/map.js';
import { opens } from '../shared/progress.js';
import { W as ISLE, test, run, input, until, go, flat } from './lib/isle.js';

const W = buildGrapelz(), P = W.grapelz, C = P.city, line = tractLine(), spot = line.spot, rd = W.roads[0];
const turn = (a, b) => {
  const d = b - a;
  return d - 2 * Math.PI * Math.round(d / (2 * Math.PI));
};
// the way from a to b as she sees it: [rad to her right of where she looks (minus: left), m]
const seen = (a, yaw, b) => [-turn(yaw, Math.atan2(b.x - a.x, b.z - a.z)), flat(a, b)];
const put = (h, x, z, yaw = h.yaw) => Object.assign(h, { x, z, yaw, y: floorAt(W, x, z, W.groundAt(x, z) + 1), vx: 0, vz: 0, vy: 0, air: false, inCar: false });
const inWall = (x, z, pad = 0) => x > C.x0 - pad && x < C.x1 + pad && z > C.z0 - pad && z < C.z1 + pad;
const DEG = Math.PI / 180;

test('the map is built by its name, the same from the same seed, played alone, its sky at night; the island\'s own answers are all there', async () => {
  assert.ok(MAPS.includes(N.key) && ALONE.includes(N.key), 'the map has no name, or is played online');
  const again = await loadMap(N.key);
  assert.equal(JSON.stringify(again.grapelz), JSON.stringify(P), 'the same seed built another world');
  assert.equal(roadsPrint(again), roadsPrint(W), 'the same seed built another road');
  assert.equal(JSON.stringify(again.packs), JSON.stringify(W.packs));
  assert.equal(JSON.stringify(again.cars), JSON.stringify(W.cars));
  for (const [x, z] of [[0, 2000], [-300, 950], [950, -700], [700, 100], [-1500, -1500]]) assert.equal(again.groundAt(x, z), W.groundAt(x, z), `the ground at ${x}, ${z} is not the same`);
  assert.equal(W.hour, N.hour);
  assert.ok(W.island && W.roads.length === 1 && W.roadNotes.length === 0 && W.seaAt(600, 1500) && !W.seaAt(-600, 1500), 'the land, the bay or the road is not what it is taken for');
  console.log(`      (${(rd.len[rd.len.length - 1] / 1000).toFixed(2)} km of road, ${P.tract.len} m of it from where she starts to the gate; ${P.lamps.length} lamps, ${P.signs.length} signs, ${C.towers.length} towers, ${W.packs.length} packs)`);
});

test('as the game begins: the waystone near to her left and ahead, her red car to her right along the road, the ferry\'s wreck at the shore to her right, the gate far ahead in her sight over the bay, nothing before it', () => {
  const S = W.start, eye = HERO.h || 1.7;
  assert.ok(isFree(W, S.x, S.z, 1, W.groundAt(S.x, S.z)) && W.roadNear(S.x, S.z, 5).edge < 0 && Math.abs(turn(S.yaw, spot(0).yaw)) < 0.05, 'she does not begin on the road, looking along it');
  const [sa, sd] = seen(S, S.yaw, P.stone);
  assert.ok(sa < -15 * DEG && sa > -50 * DEG && sd > 6 && sd < 16, `the waystone: ${(sa / DEG).toFixed(0)} deg, ${sd.toFixed(1)} m`);
  assert.ok(!isFree(W, P.stone.x, P.stone.z, 0.5, P.stone.y) && W.roadClear(P.stone.x, P.stone.z, P.stone.r), 'the waystone is no wall, or stands on the road');
  const car = W.cars.find(c => c.starter), [ca, cd] = seen(S, S.yaw, car);
  assert.ok(car.type === 'sport' && car.color === 0xd93025 && ca > 20 * DEG && ca < 70 * DEG && cd > 5 && cd < 12, `her car: ${(ca / DEG).toFixed(0)} deg, ${cd.toFixed(1)} m`);
  assert.ok(Math.abs(turn(car.yaw, spot(0).yaw)) < 0.25 && W.roadNear(car.x, car.z, 6).edge < 0 && isFree(W, car.x, car.z, 1.5, W.groundAt(car.x, car.z)), 'her car does not stand on the road along it');
  const [fa, fd] = seen(S, S.yaw, P.ferry);
  assert.ok(fa > 12 * DEG && fa < 40 * DEG && fd < 220 && W.seaAt(P.ferry.x + 20, P.ferry.z) && !isFree(W, P.ferry.x, P.ferry.z, 1, 0), `the ferry: ${(fa / DEG).toFixed(0)} deg, ${fd.toFixed(0)} m, or it is not at the shore, or no wall`);
  const gate = { x: C.gate.x, z: C.gate.z }, [ga, gd] = seen(S, S.yaw, gate);
  assert.ok(Math.abs(ga) < 30 * DEG && gd > 2000, `the gate: ${(ga / DEG).toFixed(0)} deg, ${gd.toFixed(0)} m`);
  // (her sight to the gate's arch and to the landmark's top: the land never stands over the line, the ferry and the port's houses stand off it)
  const mega = C.towers.find(t => t.mega);
  for (const [to, top] of [[gate, C.y + C.gate.arch[1] * 0.5], [{ x: (mega.x0 + mega.x1) / 2, z: (mega.z0 + mega.z1) / 2 }, C.y + mega.h]]) {
    const y0 = W.groundAt(S.x, S.z) + eye, d = flat(S, to);
    for (let a = 10; a < d - 30; a += 10) {
      const x = S.x + ((to.x - S.x) * a) / d, z = S.z + ((to.z - S.z) * a) / d;
      assert.ok(W.groundAt(x, z) < y0 + ((top - y0) * a) / d, `the land hides it ${a} m from her (at ${x.toFixed(0)}, ${z.toFixed(0)})`);
      if (a < 400) assert.ok(!W.col.blocked(x, z, true), `a wall stands before it ${a} m from her`); // (the ferry, a house, the overpass's pier)
    }
  }
  assert.ok(W.packs.every(p => flat(p, S) >= N.wild), 'a pack by where the game begins');
  console.log(`      (the waystone ${sd.toFixed(1)} m at ${(sa / DEG).toFixed(0)} deg, her car ${cd.toFixed(1)} m at ${(ca / DEG).toFixed(0)} deg, the ferry ${fd.toFixed(0)} m at ${(fa / DEG).toFixed(0)} deg, the gate ${gd.toFixed(0)} m at ${(ga / DEG).toFixed(0)} deg)`);
});

test('the Tract from her car to the gate: one paved road, whole, no steeper than a road may be, its bed in the land, nothing standing on it but the barrier before the gate; the signs tell the true distance', () => {
  assert.ok(rd.paved && rd.kind === 'tract' && !rd.deck.some(Boolean));
  let steep = 0, gap = 0;
  for (let i = 1; i < rd.pts.length; i++) {
    const l = rd.len[i] - rd.len[i - 1];
    gap = Math.max(gap, l);
    steep = Math.max(steep, Math.abs(rd.hs[i] - rd.hs[i - 1]) / l);
    assert.ok(Math.abs(W.groundAt(rd.pts[i][0], rd.pts[i][1]) - rd.hs[i]) < 0.35, `the road's bed is not in the land ${rd.len[i].toFixed(0)} m along it`);
  }
  assert.ok(gap <= N.tract.step + 1e-6 && steep <= BRIDGE.grade, `a gap of ${gap.toFixed(1)} m, or a grade of ${steep.toFixed(3)}`);
  const car = W.carStart, end = rd.pts[rd.pts.length - 1], bar = P.tract.len - N.city.gate.bar;
  assert.ok(W.roadNear(car.x, car.z, 6).edge < 0 && Math.abs(end[0] - C.gate.x) < 0.01 && Math.abs(end[1] - C.gate.z) < 0.01 && Math.abs(rd.hs[rd.hs.length - 1] - C.y) < 0.01, 'the road does not run from her car to the gate');
  for (let s = 12; s < bar - 6; s += 6) for (const off of [-2.5, 2.5]) {
    const q = spot(s, off);
    assert.ok(isFree(W, q.x, q.z, 1.3, W.groundAt(q.x, q.z)) && !W.seaAt(q.x, q.z), `a wall, or the sea, on the road ${s} m along it`);
  }
  // (across the road and its shoulders the ground is level: a car's four wheels on one plane)
  let tilt = 0;
  for (let s = 0; s < P.tract.len; s += 20) tilt = Math.max(tilt, Math.abs(W.groundAt(spot(s, 4).x, spot(s, 4).z) - W.groundAt(spot(s, -4).x, spot(s, -4).z)));
  assert.ok(tilt < 0.4, `the road leans ${tilt.toFixed(2)} m across`);
  for (const s of P.signs.filter(q => q.km != null)) {
    const along = N.signs.find(q => Math.hypot(spot(q[0], q[1]).x - s.x, spot(q[0], q[1]).z - s.z) < 0.01)[0];
    assert.ok(Math.abs(s.km * 1000 - (P.tract.len - along)) <= 50, `a sign ${along} m along the road says ${s.km} km`);
  }
  assert.ok(Math.abs(P.over.km * 1000 - (P.tract.len - N.frames.tract)) <= 50 && P.signs.filter(q => q.km != null).length >= 4);
  // (the diner looks at the road across its lot, the road running straight by it; its wrecks are cars of the map in the lot)
  const D = P.diner, dq = spot(N.diner.at);
  assert.ok(Math.abs(Math.abs(turn(0, dq.yaw)) - Math.PI) < 0.12 && D.front === 'e' && D.x1 < dq.x - 20 && !isFree(W, (D.x0 + D.x1) / 2, (D.z0 + D.z1) / 2, 1, D.y), 'the diner does not stand left of the road, looking at it');
  assert.equal(W.cars.filter(c => !c.starter && c.x > D.x1 && c.x < dq.x - 6 && Math.abs(c.z - dq.z) < 30).length, N.diner.wrecks.length);
  console.log(`      (steepest ${(steep * 100).toFixed(1)} %, the road leans ${tilt.toFixed(2)} m at most; the overpass sign: HOPE CITY ${P.over.km.toFixed(1)} KM)`);
});

test('the wall: from outside no place inside it is reached (the gate is shut); she runs at the gate, at the barrier and at the wall, and stays out', () => {
  // (a flood over the map's walls from the road before the gate, in squares of 4 m: the wall is 12 m thick)
  const step = 4, n = Math.floor((2 * N.edge) / step), seenAt = new Uint8Array(n * n), at = i => -N.edge + (i + 0.5) * step;
  const from = spot(P.tract.len - 40), q0 = [Math.floor((from.x + N.edge) / step), Math.floor((from.z + N.edge) / step)], queue = [q0[0] + q0[1] * n];
  seenAt[queue[0]] = 1;
  let reached = 0, inside = 0;
  for (let k = 0; k < queue.length; k++) {
    const c = queue[k], ix = c % n, iz = (c - ix) / n;
    reached++;
    if (inWall(at(ix), at(iz), -N.city.wall.t)) inside++;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const jx = ix + a, jz = iz + b, j = jx + jz * n;
      if (jx < 0 || jz < 0 || jx >= n || jz >= n || seenAt[j]) continue;
      seenAt[j] = 1;
      if (!W.col.blocked(at(jx), at(jz))) queue.push(j);
    }
  }
  assert.ok(reached > 100000, `the flood went nowhere: ${reached} squares`);
  assert.equal(inside, 0, `${inside} squares inside the wall are reached from outside`);
  const sim = new Sim(W), h = sim.hero;
  for (const [x, z, dx, dz] of [[C.gate.x, C.gate.z + 30, 0, -1], [C.gate.x + 20, C.gate.z + 30, -0.2, -1], [C.x0 - 30, (C.z0 + C.z1) / 2, 1, 0], [C.x0 + 200, C.z1 + 30, 0, -1]]) {
    put(h, x, z);
    until(sim, 9, () => false, () => go(dx, dz));
    assert.ok(!inWall(h.x, h.z), `she got through the wall: (${h.x.toFixed(0)}, ${h.z.toFixed(0)})`);
    assert.ok(Math.hypot(h.x - x, h.z - z) > 8, 'she did not even come up to it');
  }
  assert.ok(P.city.bars.every(b => !isFree(W, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 0.4, C.y)) && C.towers.every(t => inWall(t.x0, t.z0, -N.city.wall.t) && inWall(t.x1, t.z1, -N.city.wall.t)), 'the barrier is no wall, or a tower stands in the wall');
  const mega = C.towers.filter(t => t.mega);
  assert.ok(mega.length === 1 && C.towers.every(t => t.mega || t.h < mega[0].h) && Math.abs((mega[0].x0 + mega[0].x1) / 2 - C.gate.x) < 1, 'the landmark is not the tallest, or not behind the gate');
  // (the city's ground is level under the wall and before the gate)
  let rough = 0;
  for (let x = C.x0 - 40; x <= C.x1 + 40; x += 40) for (let z = C.z0 - 40; z <= C.z1 + 40; z += 40) rough = Math.max(rough, Math.abs(W.groundAt(x, z) - C.y));
  assert.ok(rough < 0.3, `the city's ground is ${rough.toFixed(2)} m off its level`);
  console.log(`      (${reached} squares of 4 m reached from the road, none inside the wall)`);
});

test('the wolves live outside the wall: a pack by the coastal exit and by the diner, none in the port, none in the city; each of a tier open to a heroine of level 5, standing free off the road', () => {
  assert.ok(W.packs.length >= 4 && W.packs.every(p => p.kind === 'wolf' && opens(5, p.tier) && p.lv >= 5), 'not wolves a heroine of level 5 meets');
  for (const p of W.packs) {
    assert.ok(!inWall(p.x, p.z, 60) && W.zoneAt(p.x, p.z) !== 'village' && W.zoneAt(p.x, p.z) !== 'water', `a pack in the city, in the port or in the water (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`);
    const near = W.roadNear(p.x, p.z, 120);
    assert.ok(isFree(W, p.x, p.z, 1, W.groundAt(p.x, p.z)) && near && near.edge > 12 && near.edge < 70, `a pack not free, on the road or far off it (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`);
  }
  const by = s => W.packs.filter(p => flat(p, spot(s)) < 90).length;
  assert.ok(by(N.packs.at[0][0]) >= 1 && by(N.diner.at) >= 1 && flat(W.packs[0], spot(N.rail.from + 240)) < 60, 'no pack by the coastal exit, or none by the diner');
  // (they stand there in a game with levels, for a heroine of level 5)
  const sim = new Sim(W);
  sim.levels = true;
  sim.hero.lvl = 5;
  const q = spot(N.diner.at, 3);
  put(sim.hero, q.x, q.z);
  until(sim, 2, () => false);
  const wolves = sim.monsters.near.filter(m => m.kind === 'wolf' && !m.dead && flat(m, q) < 120);
  assert.ok(wolves.length >= N.packs.at[1][2], `${wolves.length} wolves by the diner`);
  put(sim.hero, W.start.x, W.start.z);
  until(sim, 2, () => false);
  assert.ok(sim.monsters.near.every(m => m.dead || flat(m, W.start) > N.wild - 30), 'a creature in the port');
});

test('the rings: on the island one to Grapelz on the line of its portals by Город Надежды, beside the others, free; its twin stands by where the game begins here and leads back; stepping into either, she is told where it leads', () => {
  const key = `${N.key}-hope`, p = ISLE.portals.find(q => q.map === N.key), pair = ISLE.portals.filter(q => q.map === 'world'), others = ISLE.portals.filter(q => q.map && !q.door && q !== p);
  assert.ok(p && p.key === key && p.name === N.portal && p.name === 'Портал в Grapelz', 'no ring to Grapelz on the island');
  // (on the pair's line: no further off it than a step; beside the others, a ring's place apart)
  const ux = (pair[1].x - pair[0].x) / flat(pair[0], pair[1]), uz = (pair[1].z - pair[0].z) / flat(pair[0], pair[1]), off = Math.abs((p.x - pair[0].x) * uz - (p.z - pair[0].z) * ux);
  const near = Math.min(...others.map(q => flat(q, p)));
  assert.ok(off <= 4 + 1e-6 && near >= MAP_WAYS.apart - 1e-6 && near <= MAP_WAYS.apart + 4.5 && others.length === 3, `it stands ${off.toFixed(1)} m off the line, ${near.toFixed(1)} m from the nearest ring`);
  assert.ok(Math.abs(p.yaw - pair[0].yaw) < 1e-9 && Math.abs(p.y - pair[0].y) <= MAP_WAYS.level, 'it does not look at the town as the pair does, or stands higher');
  const to = arrivalOf(ISLE, key), back = W.portals.find(q => q.key === key), there = arrivalOf(W, key);
  assert.ok(isFree(ISLE, p.x, p.z, MAP_WAYS.room, ISLE.groundAt(p.x, p.z)) && ISLE.roadClear(p.x, p.z, MAP_WAYS.room) && isFree(ISLE, to.x, to.z, HERO.r, ISLE.surfaceAt(to.x, to.z)), 'it, or where one comes back to, is not free');
  assert.ok(back && back.map === 'island' && back.name === MAP_WAYS.home && W.portals.filter(q => q.map).length === 1, 'no ring back to Город Надежды here, or more than one');
  assert.ok(flat(back, W.start) < 30 && flat(back, W.start) > 8 && isFree(W, there.x, there.z, HERO.r, W.groundAt(there.x, there.z)) && W.roadClear(back.x, back.z, MAP_WAYS.r) && flat(there, W.carStart) > 4, 'the ring back is not by where the game begins, or one who comes stands in a wall or by her car');
  assert.ok(Math.abs(turn(there.yaw, W.start.yaw)) < 0.01, 'one who comes through does not look along the road');
  assert.equal(wayName(N.key, key), N.portal);
  assert.equal(wayName('island', key), MAP_WAYS.home);
  for (const [map, ring, want] of [[ISLE, p, N.key], [W, back, 'island']]) {
    const sim = new Sim(map), h = sim.hero, at = { x: ring.x + Math.sin(ring.yaw) * 4, z: ring.z + Math.cos(ring.yaw) * 4 };
    Object.assign(h, { x: at.x, z: at.z, yaw: ring.yaw + Math.PI, y: floorAt(map, at.x, at.z, Infinity), vx: 0, vz: 0, vy: 0, air: false, inCar: false });
    until(sim, 2, () => flat(h, at) > 7, input({ mx: (ring.x - at.x) / 4, mz: (ring.z - at.z) / 4 }));
    const e = sim.events.filter(q => q.kind === 'mapWay');
    assert.ok(e.length === 1 && e[0].map === want && e[0].key === key, `the ring to ${want}: told ${e.length} times`);
  }
  console.log(`      (the island's ring ${near.toFixed(1)} m from the nearest of the others, ${off.toFixed(1)} m off their line; here the ring back ${flat(back, W.start).toFixed(1)} m from where she starts)`);
});

// The driver: a hand on the pedals and no more (it never moves the car). It aims at the road's right lane a little
// way ahead, further the faster it goes, turns the wheel as far as the way to that point asks (of the lock the tyres
// hold at its speed: core/car.js), and takes each bend at the speed its curve lets a car hold.
const DRIVER = { lane: 2.4, ahead: [9, 0.55], pull: 5.5, brake: 9, stop: 26, coast: 1.5 }; // m to the road's right of its middle; m and s ahead it aims; m/s² across it lets a bend pull (the sport car's tyres hold 7); m/s² it counts on to slow; m before the barrier it stops; m/s over its speed it lets off
function drive(sim, stops = []) {
  const c = sim.car, total = P.tract.len, end = total - N.city.gate.bar - DRIVER.stop, top = CARS.sport.maxSpeed, base = CORE_CAR.wheelbase * CARS.sport.len;
  let s = 0;
  // the speed a bend lets: by the road's turn over 30 m round a place
  const bend = at => {
    const k = Math.abs(turn(spot(at - 15).yaw, spot(at + 15).yaw)) / 30;
    return k < 1e-4 ? top : Math.min(top, Math.sqrt(DRIVER.pull / k));
  };
  return () => {
    // (where it is along the road: the nearest point at or ahead of the last one)
    let best = Infinity;
    for (let a = s - 5; a < s + 40; a += 1) {
      const q = spot(a), d = Math.hypot(q.x - c.x, q.z - c.z);
      if (d < best) (best = d), (s = a);
    }
    const v = Math.hypot(c.vx, c.vz), aim = spot(s + DRIVER.ahead[0] + DRIVER.ahead[1] * v, DRIVER.lane), err = turn(c.yaw, Math.atan2(aim.x - c.x, aim.z - c.z));
    let want = top;
    for (let d = 0; d < 260; d += 10) want = Math.min(want, Math.sqrt(bend(s + d) ** 2 + 2 * DRIVER.brake * d));
    for (const stop of [...stops, end]) if (stop > s - 1) want = Math.min(want, Math.sqrt(2 * DRIVER.brake * Math.max(0, stop - s)));
    const throttle = s >= end ? (v > 0.3 ? -1 : 0) : v < want ? 1 : v > want + DRIVER.coast ? -1 : 0;
    const lock = Math.min(CORE_CAR.steerMax, Math.atan((base * CARS.sport.grip) / Math.max(v * v, 1e-6))), ask = Math.atan((base * 2 * Math.sin(err)) / Math.max(6, Math.hypot(aim.x - c.x, aim.z - c.z)));
    return { s, off: best, pedals: input({ throttle, steer: Math.max(-1, Math.min(1, ask / lock)), handbrake: s >= end && v < 0.5 }) };
  };
}

test('the drive: she walks to her car, takes the wheel and a driver at the pedals brings her along the Tract to the shut gate, in its lane, hitting nothing; timed beat by beat', () => {
  const sim = new Sim(W), h = sim.hero, c = sim.car, B = P.beats, marks = [];
  // the creatures are out of this count (a wolf under the wheels is another test's): the road's own time
  sim.monsters.packs = [];
  const walked = until(sim, 20, () => flat(h, c) < 2.6, () => go(c.x - h.x, c.z - h.z));
  sim.step(input({ use: true }));
  assert.ok(walked && h.inCar, `she did not get to her car and into it (${flat(h, c).toFixed(1)} m from it)`);
  const tCar = sim.tick * TICK, beats = [['coastal exit (guardrail begins)', B.exit], ['wolf pack on the rocks', B.pack], ['sign HOPE CITY km', B.sign], ['overpass THE TRACT', B.over], ['diner', B.diner], ['the gate fills the view (300 m before it)', B.gate - 300], ['the shut gate (barrier)', B.gate - N.city.gate.bar - DRIVER.stop]];
  const next = drive(sim);
  let was = 0, lost = 0, where = 0, wide = 0, fastest = 0, at = 0, s = 0;
  const there = until(sim, 400, () => {
    const v = Math.hypot(c.vx, c.vz);
    if (was - v > lost) (lost = was - v), (where = s);
    was = v;
    fastest = Math.max(fastest, v);
    while (at < beats.length && s >= beats[at][1] - 0.5) marks.push([beats[at][0], beats[at][1], sim.tick * TICK, v]), at++;
    return at >= beats.length && v < 0.3;
  }, () => {
    const d = next();
    s = d.s;
    wide = Math.max(wide, d.off);
    return d.pedals;
  });
  const t = sim.tick * TICK, gone = P.tract.len - N.city.gate.bar - DRIVER.stop;
  assert.ok(there, `the driver did not bring her to the gate: ${s.toFixed(0)} m along the road after ${t.toFixed(0)} s`);
  assert.ok(lost < 2.5, `the car lost ${lost.toFixed(1)} m/s in a step ${where.toFixed(0)} m along the road: it hit something`);
  assert.ok(wide < 4.1, `the car went ${wide.toFixed(1)} m off the road's middle (the carriageway is ${rd.w / 2} m either side)`);
  assert.ok(flat(c, { x: C.gate.x, z: C.gate.z }) < N.city.gate.bar + DRIVER.stop + 12 && !inWall(c.x, c.z), 'the car does not stand before the gate');
  assert.ok(t - tCar > 60 && t - tCar < 240, `the drive took ${(t - tCar).toFixed(0)} s`);
  console.log(`      the beats (m along the Tract from where she starts; s from the game's first step; km/h there):`);
  console.log(`        ${'start: the waystone, the ferry, the city\'s lights'.padEnd(46)} ${'0'.padStart(5)} m ${'0.0'.padStart(6)} s`);
  console.log(`        ${'at the wheel of her car'.padEnd(46)} ${'~9'.padStart(5)} m ${tCar.toFixed(1).padStart(6)} s`);
  for (const [name, m, time, v] of marks) console.log(`        ${name.padEnd(46)} ${String(Math.round(m)).padStart(5)} m ${time.toFixed(1).padStart(6)} s ${(v * 3.6).toFixed(0).padStart(4)} km/h`);
  console.log(`      the drive: ${gone.toFixed(0)} m in ${(t - tCar).toFixed(1)} s at the wheel, ${((gone / (t - tCar)) * 3.6).toFixed(0)} km/h on the mean (${(gone / (t - tCar)).toFixed(1)} m/s), ${(fastest * 3.6).toFixed(0)} km/h at the fastest; ${wide.toFixed(1)} m off the road's middle at most`);
});

await run();
