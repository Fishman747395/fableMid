// The old world's streets, checked in Node with no browser:  node tools/traffic-test.js
// What the island has not yet (W.street === false there: no drivers, so no crimes and no police): the street's life,
// the drivers, the police, and the two things only the old city has to drive and walk on, a kerb and a stunt ramp.
// Played on THE OLD MAP (shared/old-map.js buildMap: kept behind MAP=world), on its own traffic the drivers were tuned on.
// The game's rules themselves (her moves, a car, a crash, a hill, a bridge) are tools/sim-test.js, on the island.
// Nothing here uses luck: the only random is seeded.
import assert from 'node:assert/strict';
import { TICK, DRIVERS, POLICE } from '../shared/config/core.js';
import { CARS, RAMP } from '../shared/config/vehicles.js';
import { buildMap } from '../shared/old-map.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { forwardSpeed, specOf } from '../shared/car.js';
import { roadsOf } from '../shared/roads.js';
import { newDriver, lanePt, speedOf } from '../shared/traffic.js';
import { test, run } from './lib/run.js';
import { input, play } from './lib/kit.js';
import { driveKit, speed, touching, wild } from './lib/drive.js';

const W = buildMap();
const X = roadsOf(W);
// ---- the places of the map the tests are played at ----
const FIELD = W.decor.airfield; // the runway: 300 m of flat tarmac along x, nothing on it
const HOUSE = W.urb.find(o => o.t === 'b' && Math.abs(o.x + 180) < 1 && Math.abs(o.z + 210) < 1); // a house of the city, 25 m square
const RAMP0 = W.decor.ramps[0]; // a stunt ramp: x, z is the middle of its lip, ux, uz the way up it
const { inWall, carInWall, peace, quiet, empty, stand, put, seat, onRunway, pair } = driveKit(W, FIELD);
/**
 * She and her car are put at Mid-City's own start (the game itself begins at the airfield, where no street is near):
 * the tests of the city's streets and of the police are played there.
 */
function inCity(sim) {
  const car = W.cars.find(p => p.starter);
  stand(sim, W.spawn.x, W.spawn.z, W.spawn.yaw);
  put(sim.car, car.x, car.z, car.yaw);
  return sim;
}
/** One more car with a driver of its own, in its lane at point i of road ri. */
function driver(sim, ri, i, dir, type = 'sedan') {
  const [x, z] = lanePt(W, ri, i, dir), t = W.roads[ri].tan[i];
  const c = sim.addCar({ type, color: 0xffffff, x, z, yaw: Math.atan2(t[0] * dir, t[1] * dir) });
  c.driver = newDriver(ri, i, dir);
  return c;
}
// how far a place is from a road's middle line, m
function offRoad(ri, x, z) {
  const P = W.roads[ri].pts;
  let best = Infinity;
  for (let i = 0; i < P.length - 1; i++) {
    const sx = P[i + 1][0] - P[i][0], sz = P[i + 1][1] - P[i][1], l2 = sx * sx + sz * sz || 1;
    const t = Math.max(0, Math.min(1, ((x - P[i][0]) * sx + (z - P[i][1]) * sz) / l2));
    best = Math.min(best, Math.hypot(x - P[i][0] - sx * t, z - P[i][1] - sz * t));
  }
  return best;
}
const roadBy = id => W.roads.findIndex(r => r.id === id);

test('the places the tests are played at are what they are taken for', () => {
  assert.ok(HOUSE && inWall(HOUSE.x, HOUSE.z), 'no house where the wall test wants one');
  assert.ok(Math.abs(W.rampAt(RAMP0.x - RAMP0.ux * 0.2, RAMP0.z - RAMP0.uz * 0.2) - RAMP.h) < 0.2, 'the ramp has no lip here');
  for (let x = FIELD.x - 140; x <= FIELD.x + 60; x += 10) assert.ok(!inWall(x, FIELD.z) && W.slopeAt(x, FIELD.z).s < 0.06, `the runway is not flat and empty at ${x}`);
});

test('the start is free: she, her car and the dummies stand in nothing; her car waits by her', () => {
  const sim = quiet(), h = sim.hero;
  assert.ok(!inWall(h.x, h.z), 'she starts in a wall');
  assert.ok(sim.car && sim.car.hers && Math.hypot(sim.car.x - h.x, sim.car.z - h.z) < 30, 'her car is not by her');
  assert.ok(!carInWall(sim.car), 'her car starts in a wall');
  for (const d of sim.dummies) assert.ok(!inWall(d.x, d.z) && Math.hypot(d.x - h.x, d.z - h.z) > 2 && W.roadClear(d.x, d.z, 1), 'a dummy stands in a wall, in her or on the road');
  assert.ok(sim.cars.length > 500 && sim.cars.every(c => CARS[c.type] && Number.isFinite(c.y)), 'the cars of the map are not all there');
});

test('a kerb: from the street onto a block she steps up, and down again, never off her feet', () => {
  const sim = quiet(), h = stand(sim, 4, -190);
  assert.equal(h.y, 0);
  let flew = false;
  play(sim, 2.5, () => ((flew ||= h.air), input({ mx: 1 })));
  assert.ok(h.x > 9.5 && Math.abs(h.y - 0.25) < 1e-9 && !flew, `on the block she stands at ${h.y} (x ${h.x.toFixed(1)})`);
  play(sim, 2.5, () => ((flew ||= h.air), input({ mx: -1 })));
  assert.ok(h.x < 8.5 && h.y === 0 && !flew, 'back on the street she is not at its height, or she fell off the kerb');
});

test('a ramp: at speed the car flies off the lip, higher than the lip, and lands on its wheels driving on', () => {
  const sim = quiet(), r = RAMP0, yaw = Math.atan2(r.ux, r.uz), c = seat(sim, r.x - r.ux * 70, r.z - r.uz * 70, yaw);
  let top = -Infinity, flew = 0;
  play(sim, 7, () => ((top = Math.max(top, c.y)), (flew += c.air ? TICK : 0), assert.ok(!carInWall(c), 'the car is in a wall'), input({ throttle: 1 })));
  assert.ok(top > r.y + RAMP.h + 0.5 && flew > 0.5, `it rose to ${(top - r.y).toFixed(1)} m over the ramp's foot, ${flew.toFixed(2)} s in the air`);
  assert.ok(!c.air && speed(c) > 15 && (c.x - r.x) * r.ux + (c.z - r.z) * r.uz > 30, 'it did not land driving on past the ramp');
});

// ---- the roads and the drivers of the street ----
const NORTH = roadBy('N'); // the northern highway: two lanes, open land

test('the roads: streets that cross are one junction; roads at two heights never meet; a street going on as another is no crossing', () => {
  const mid = X.junctions.filter(J => Math.hypot(J.x, J.z) < 5);
  assert.ok(mid.length === 1 && mid[0].real && mid[0].at.length === 2, 'the crossing in the middle of the city is not one junction of two streets');
  for (const J of X.junctions) {
    const hs = J.at.map(([ri, i]) => W.roads[ri].hs && W.roads[ri].hs[i]).filter(h => h != null);
    assert.ok(!hs.length || Math.max(...hs) - Math.min(...hs) < 5, 'a junction joins a bridge and the road under it'); // (a square on a slope is a few m from end to end)
    for (const [ri, i] of J.at) assert.equal(X.junctions[X.at[ri][i]], J, 'a road does not know its junction');
  }
  const joints = X.junctions.filter(J => !J.real);
  assert.ok(joints.length > 100 && joints.every(J => J.at.length === 2 && J.at.every(([ri, i]) => i === 0 || i === W.roads[ri].pts.length - 1)), 'a joint of two road ends is taken for a crossing, or the other way round');
});

test('the street lives round her: cars come on a road out of her sight, rolling in their lane, and are gone when she is far', () => {
  const sim = inCity(new Sim(W)), h = sim.hero, seen = new Set(sim.cars);
  play(sim, 25, () => {
    for (const c of sim.cars) {
      if (seen.has(c)) continue;
      seen.add(c);
      const d = c.driver, off = offRoad(d.ri, c.x, c.z);
      assert.ok(c.tmp && Math.hypot(c.x - h.x, c.z - h.z) > DRIVERS.near[0] * 0.8 && !carInWall(c), 'a car of the street came near her or in a wall');
      assert.ok(off < W.roads[d.ri].w / 2 && speed(c) > 3, `a new car stands ${off.toFixed(1)} m off its road's middle, at ${speed(c).toFixed(1)} m/s`);
    }
    return NO_INPUT;
  });
  const n = sim.cars.filter(c => c.driver).length;
  assert.ok(n >= 12 && n <= DRIVERS.max, `${n} drivers round her in the city`);
  stand(sim, FIELD.x, FIELD.z); // (kilometres away)
  play(sim, 1, NO_INPUT);
  assert.ok(sim.cars.every(c => !c.driver || Math.hypot(c.x - h.x, c.z - h.z) < DRIVERS.far), 'the cars of the street she left are still there');
  assert.ok([...sim.crossings.values()].every(id => sim.cars.some(c => c.id === id)), 'a car that is gone still holds a junction');
  assert.ok(sim.car && sim.cars.includes(sim.car), 'her own car is gone with them');
});

test('a driver keeps its lane at the road\'s speed', () => {
  const sim = empty(), c = driver(sim, NORTH, 40, 1), road = speedOf(W.roads[NORTH]);
  play(sim, 8, NO_INPUT);
  const from = { x: c.x, z: c.z };
  let way = 0;
  play(sim, 15, () => {
    const off = offRoad(NORTH, c.x, c.z);
    assert.ok(Math.abs(off - DRIVERS.lane) < 1.2, `it drives ${off.toFixed(2)} m from the road's middle, its lane is at ${DRIVERS.lane}`);
    assert.ok(forwardSpeed(c) < road + 1, `on a road of ${road} m/s it goes ${forwardSpeed(c).toFixed(1)}`);
    way += Math.hypot(c.x - from.x, c.z - from.z);
    Object.assign(from, { x: c.x, z: c.z });
    return NO_INPUT;
  });
  assert.ok(way / 15 > road * 0.8, `on a road of ${road} m/s it went ${(way / 15).toFixed(1)} m/s on average`);
});

test('a driver stays on the mountain road through its hairpins', () => {
  const ri = roadBy('M'), rd = W.roads[ri], sim = empty(), c = driver(sim, ri, 4, 1), from = { x: c.x, z: c.z };
  let far = 0;
  play(sim, 120, i => {
    const off = offRoad(ri, c.x, c.z);
    assert.ok(off < rd.w / 2 + 0.7, `${(i * TICK).toFixed(0)} s in, it is ${off.toFixed(1)} m from the road's middle (the road is ${rd.w} m wide)`);
    far = Math.max(far, Math.hypot(c.x - from.x, c.z - from.z));
    return NO_INPUT;
  });
  assert.ok(far > 250, `it got ${far.toFixed(0)} m away`);
});

test('a driver slows for a corner: turning at a junction of the city it comes round into its lane of the other street', () => {
  const J = X.junctions.find(q => Math.hypot(q.x, q.z) < 5), [[ri, i], [rj, j]] = J.at, sim = empty(), c = driver(sim, ri, i - 9, 1);
  c.driver.seen.push(X.at[ri][i]); // (its mind is made up for it: right here, onto the other street)
  c.driver.turn = { ri, i, to: [rj, j, 1] };
  let slowest = Infinity;
  play(sim, 3, NO_INPUT);
  play(sim, 13, () => ((slowest = Math.min(slowest, forwardSpeed(c))), assert.ok(!carInWall(c), 'it is in a wall'), NO_INPUT));
  assert.ok(slowest < 8 && slowest > 1.5, `through the corner its slowest was ${slowest.toFixed(1)} m/s (the street's speed is ${speedOf(W.roads[ri])})`);
  assert.ok(c.driver.ri === rj && Math.abs(offRoad(rj, c.x, c.z) - DRIVERS.lane) < 1.2 && offRoad(ri, c.x, c.z) > 15, `after the corner it is ${offRoad(rj, c.x, c.z).toFixed(1)} m from the other street's middle`);
});

test('a driver stops behind a car left in its lane, waits, and goes round it without touching', () => {
  const sim = empty(), c = driver(sim, NORTH, 40, 1), [px, pz] = lanePt(W, NORTH, 52, 1);
  const left = put(sim.addCar({ type: 'sedan', color: 0, x: px, z: pz, yaw: c.yaw }), px, pz, Math.atan2(W.roads[NORTH].tan[52][0], W.roads[NORTH].tan[52][1]));
  const t = W.roads[NORTH].tan[52], past = () => (c.x - px) * t[0] + (c.z - pz) * t[1];
  let stood = 0;
  for (let i = 0; i < 40 / TICK && past() < 25; i++) {
    sim.step(NO_INPUT);
    assert.ok(!touching(c, left), 'it touched the car left in its lane');
    if (speed(c) < 0.3 && past() < 0) stood += TICK;
  }
  assert.ok(stood > DRIVERS.patience * 0.5, `it waited ${stood.toFixed(1)} s behind the car`);
  assert.ok(past() >= 25 && speed(left) === 0, `it did not get round the car (${past().toFixed(0)} m past it)`);
  play(sim, 6, NO_INPUT);
  assert.ok(Math.abs(offRoad(NORTH, c.x, c.z) - DRIVERS.lane) < 1, 'past the car it did not come back to its lane');
});

test('a driver stops for her standing in its lane, and drives on when she steps aside', () => {
  const sim = empty(), c = driver(sim, NORTH, 40, 1), [hx, hz] = lanePt(W, NORTH, 50, 1), h = stand(sim, hx, hz);
  play(sim, 14, NO_INPUT);
  const gap = Math.hypot(c.x - h.x, c.z - h.z) - specOf(c).len / 2;
  assert.ok(speed(c) < 0.2 && gap > 1 && gap < 9, `it stands ${gap.toFixed(1)} m from her at ${speed(c).toFixed(1)} m/s`);
  assert.ok(h.x === hx && h.z === hz, 'it pushed her');
  stand(sim, hx + 30, hz);
  play(sim, 6, NO_INPUT);
  assert.ok(speed(c) > 8, 'with her out of its way it does not drive on');
});

test('two drivers come to one junction together: one waits for the other, they never touch, both get through', () => {
  const J = X.junctions.find(q => Math.hypot(q.x, q.z) < 5), sim = empty();
  const cars = J.at.map(([ri, i]) => driver(sim, ri, i - 9, 1));
  const near = cars.map(() => Infinity), slowest = cars.map(() => Infinity), done = cars.map(() => false);
  play(sim, 30, () => {
    assert.ok(!touching(cars[0], cars[1]), 'they touched');
    const d = cars.map(c => Math.hypot(c.x - J.x, c.z - J.z));
    assert.ok(!(d[0] < J.r && d[1] < J.r), 'both are in the junction at once');
    cars.forEach((c, k) => {
      if (near[k] > J.r && d[k] < 40) slowest[k] = Math.min(slowest[k], speed(c)); // (on its way in)
      near[k] = Math.min(near[k], d[k]);
      if (near[k] < J.r && d[k] > 30) done[k] = true;
    });
    return NO_INPUT;
  });
  assert.ok(done[0] && done[1], 'one of them did not get through the junction');
  assert.ok(Math.min(...slowest) < 4 && Math.max(...slowest) > 8, `on the way in their slowest were ${slowest.map(v => v.toFixed(1)).join(' and ')} m/s: one gives way, one drives through`);
});

test('a driver shoved off its way, turned round on the roadside, finds its lane again', () => {
  const sim = empty(), c = driver(sim, NORTH, 40, 1), t = W.roads[NORTH].tan[46];
  play(sim, 5, NO_INPUT);
  Object.assign(c, { x: c.x - t[1] * 9, z: c.z + t[0] * 9, yaw: c.yaw + 2.6, vx: 0, vz: 0 }); // (off the road to its right, facing back)
  c.y = W.groundAt(c.x, c.z);
  play(sim, 25, NO_INPUT);
  assert.ok(Math.abs(offRoad(NORTH, c.x, c.z) - DRIVERS.lane) < 1 && forwardSpeed(c) > 10, `it is ${offRoad(NORTH, c.x, c.z).toFixed(1)} m from the road's middle at ${forwardSpeed(c).toFixed(1)} m/s`);
});

test('a driver with its nose in a wall backs out and drives on', () => {
  // (a street of the city beside the house: the car across its lane, its nose at the house's wall)
  const ri = W.roads.findIndex(r => r.city && !r.real && r.pts.some(p => Math.abs(p[0] + 156) < 1 && Math.abs(p[1] + 210) < 5));
  const i = W.roads[ri].pts.findIndex(p => Math.abs(p[1] + 210) < 5), sim = empty(), c = driver(sim, ri, i, 1);
  put(c, HOUSE.x + HOUSE.w / 2 + 1 + specOf(c).len / 2, HOUSE.z, -Math.PI / 2);
  let hit = false;
  play(sim, 25, () => ((hit ||= c.x - specOf(c).len / 2 < HOUSE.x + HOUSE.w / 2 + 1.05), assert.ok(!carInWall(c), 'it is in the house'), NO_INPUT));
  assert.ok(forwardSpeed(c) > 6 && Math.hypot(c.x - HOUSE.x, c.z - HOUSE.z) > 40, `it stands ${Math.hypot(c.x - HOUSE.x, c.z - HOUSE.z).toFixed(0)} m from the house at ${forwardSpeed(c).toFixed(1)} m/s`);
});

test('three minutes of the city\'s streets: every driver gets on, none ends in a wall, hardly any touch', () => {
  const sim = inCity(peace(new Sim(W))), still = new Map(), went = new Map(), was = new Map(), born = new Map();
  let worst = 0, touches = 0, pairs = new Set();
  play(sim, 180, i => {
    const drv = sim.cars.filter(c => c.driver);
    for (const c of drv) {
      const p = was.get(c);
      if (!p) born.set(c, i);
      if (p) went.set(c, (went.get(c) || 0) + Math.hypot(c.x - p.x, c.z - p.z));
      was.set(c, { x: c.x, z: c.z });
      still.set(c, speed(c) < 0.3 ? (still.get(c) || 0) + TICK : 0);
      worst = Math.max(worst, still.get(c));
      assert.ok(Number.isFinite(c.x + c.z + c.y + c.yaw), 'a NaN');
      if (i % 20 === 0) assert.ok(!carInWall(c), `a driver is in a wall at ${Math.round(c.x)}, ${Math.round(c.z)}`);
    }
    if (i % 6 === 0)
      for (const a of drv) for (const b of sim.cars) if (a !== b && Math.abs(a.x - b.x) < 6 && Math.abs(a.z - b.z) < 6 && Math.abs(a.y - b.y) < 1.4 && touching(a, b) && !pairs.has(a.id * 1e6 + b.id)) (pairs.add(a.id * 1e6 + b.id), pairs.add(b.id * 1e6 + a.id), touches++);
    return NO_INPUT;
  });
  const long = [...went].filter(([c]) => sim.cars.includes(c) && c.driver);
  assert.ok(long.length >= 10, `only ${long.length} drivers at the end`);
  assert.ok(worst < 25, `a driver stood for ${worst.toFixed(0)} s`);
  assert.ok(touches <= 3, `${touches} pairs of cars touched`);
  const slow = [...went].filter(([c, m]) => (sim.tick - born.get(c)) * TICK > 60 && m < 150).map(([c, m]) => `${c.id} at ${Math.round(c.x)}, ${Math.round(c.z)}: ${Math.round(m)} m`);
  assert.ok(!slow.length, `in a minute and more these went less than 150 m: ${slow.join('; ')} (the longest stop ${worst.toFixed(0)} s, ${touches} touches)`);
});


// ---- the police ----
const from = (c, h) => Math.hypot(c.x - h.x, c.z - h.z);

test('a crime makes her wanted: a car taken from its driver is a star, and a patrol that saw it is after her at once', () => {
  const sim = empty(), h = sim.hero, P = sim.police;
  const c = driver(sim, NORTH, 40, 1), patrol = driver(sim, NORTH, 46, 1, 'police'), far = driver(sim, NORTH, 120, 1, 'police');
  patrol.patrol = far.patrol = true;
  stand(sim, c.x + 2.2, c.z);
  sim.step(input({ use: true }));
  assert.ok(h.inCar && sim.car === c && !c.driver, 'she did not take the car');
  assert.ok(P.stars === 1 && P.news.kind === 'wanted', `after taking a car from its driver she has ${P.stars} stars`);
  assert.ok(patrol.cop && !patrol.patrol && !far.cop, 'the patrol beside her is not after her, or the one 600 m away is');
  // her own car, and a car nobody drives, are no crime
  const s2 = quiet();
  stand(s2, s2.car.x + 2.2, s2.car.z);
  s2.step(input({ use: true }));
  assert.ok(s2.hero.inCar && s2.police.stars === 0, 'taking a car nobody drives made her wanted');
});

test('police cars come for her on a road out of her sight, as many as her stars; they find her, hold her, and she is arrested', () => {
  const sim = inCity(empty()), h = sim.hero, P = sim.police, known = new Set(sim.cars), at = { x: h.x, z: h.z };
  P.crime('jack');
  P.crime('ram');
  assert.equal(P.stars, 2);
  let most = 0, nearest = Infinity, t = 0;
  for (; t < 60 && P.stars; t += TICK) {
    sim.step(NO_INPUT);
    for (const c of sim.cars) {
      if (known.has(c)) continue;
      known.add(c);
      assert.ok(c.cop && c.type === 'police' && from(c, h) > POLICE.spawnR[0] * 0.8 && !carInWall(c), 'a police car came beside her, or in a wall');
    }
    const cops = P.cars;
    most = Math.max(most, cops.length);
    for (const c of cops) (nearest = Math.min(nearest, from(c, h))), assert.ok(!carInWall(c), 'a police car is in a wall');
    if (P.stars) assert.ok(h.x === at.x && h.z === at.z, 'a police car pushed her off her place');
  }
  assert.ok(most === POLICE.cars[2], `${most} police cars came for two stars`);
  assert.ok(nearest < POLICE.bustR && t < 45, `the nearest police car came to ${nearest.toFixed(0)} m of her in ${t.toFixed(0)} s`);
  const door = W.decor.police;
  assert.ok(P.stars === 0 && P.news.kind === 'busted' && Math.hypot(h.x - door.x, h.z - door.z) < POLICE.doorstep + 1, 'held by a police car she was not taken to the station');
  assert.ok(!inWall(h.x, h.z) && !h.inCar && !h.air && P.cars.length === 0, 'after the arrest she stands in a wall, or is still chased');
});

test('out of their sight long enough her stars are gone, and the police cars go back to their round', () => {
  const sim = inCity(empty()), P = sim.police;
  P.crime('jack');
  play(sim, 6, NO_INPUT);
  assert.ok(P.cars.length === 1, 'no police car came');
  const cop = P.cars[0];
  stand(sim, FIELD.x, FIELD.z); // (kilometres away)
  play(sim, POLICE.lose[1] - 1, NO_INPUT);
  assert.ok(P.stars === 1, 'the star went too soon');
  play(sim, 1.5, NO_INPUT);
  assert.ok(P.stars === 0 && P.news.kind === 'lost' && P.cars.length === 0, 'out of sight for long she is still wanted');
  assert.ok(!sim.cars.includes(cop) || (cop.patrol && !cop.driver.rush && !cop.driver.goal), 'the police car is still after her');
});

test('a police car she drives away from follows her round the corners of the city and keeps her in sight', () => {
  const sim = inCity(empty()), P = sim.police, c = sim.car, keys = wild(3);
  Object.assign(sim.hero, { inCar: true });
  P.crime('jack');
  let seen = 0, steps = 0;
  play(sim, 40, i => {
    if (P.stars && i > 600) (steps++, (seen += P.cars.some(k => from(k, c) < POLICE.seeR) ? 1 : 0));
    for (const k of P.cars) if (i % 20 === 0) assert.ok(!carInWall(k), 'a police car is in a wall');
    // (she drives as a careful driver would: half the gas, the wheel now and then)
    return { ...keys(i), throttle: 0.45, handbrake: false };
  });
  assert.ok(steps === 0 || seen / steps > 0.5, `the police had her in sight ${Math.round((100 * seen) / Math.max(1, steps))}% of the chase`);
});

test('the PIT: a police car\'s push on the rear quarter of a going car brings it round; the same push by any other car does not', () => {
  const turned = cop => {
    const sim = quiet(), a = onRunway(sim, -100), b = put(sim.addCar({ type: 'police', color: 0, x: 0, z: 0, yaw: 0 }), a.x - 2.6, a.z - 1.97, Math.PI / 2);
    Object.assign(a, { vx: 12 });
    Object.assign(b, { vx: 12, vz: 3, cop }); // (beside her tail, going her way and into her side)
    play(sim, 2, input({ throttle: 0.3 }));
    return Math.abs(a.yaw - Math.PI / 2);
  };
  const byCop = turned(true), byOther = turned(false);
  assert.ok(byCop > 1.2 && byOther < 0.5, `pushed by a police car she turned ${byCop.toFixed(2)} rad, by another car ${byOther.toFixed(2)}`);
});

test('her ram of a police car is a star, one in a while; a police car\'s ram of her is none', () => {
  const sim = quiet(), P = sim.police, [a, b] = pair(sim, 'sport', 'police');
  b.patrol = true;
  b.driver = newDriver(NORTH, 40, 1);
  Object.assign(a, { x: b.x - 6, vx: 15 });
  play(sim, 0.3, NO_INPUT);
  assert.equal(P.stars, 1, 'ramming a patrol car did not make her wanted');
  Object.assign(a, { x: b.x - 6, z: b.z, yaw: Math.PI / 2, vx: 15, vz: 0 });
  play(sim, 0.3, NO_INPUT);
  assert.equal(P.stars, 1, 'two rams in a second are two stars');
  const s2 = quiet(), [me, cop] = pair(s2, 'sport', 'police');
  cop.patrol = true;
  cop.driver = newDriver(NORTH, 40, 1);
  Object.assign(cop, { x: me.x + 6, vx: -15 });
  play(s2, 0.3, NO_INPUT);
  assert.equal(s2.police.stars, 0, 'rammed by a patrol car, she is the one wanted');
});

// ---- the whole game ----
test('the same inputs give the same game (what a server and a replay need)', () => {
  const run = () => {
    const sim = inCity(new Sim(W)), keys = wild(11);
    play(sim, 2, input({ mx: -1, mz: -1, run: true }));
    stand(sim, sim.car.x + 2.2, sim.car.z);
    sim.step(input({ use: true }));
    play(sim, 40, keys);
    return JSON.stringify([sim.hero, sim.cars.map(c => [c.id, c.x, c.z, c.yaw, c.vx, c.vz, c.y])]);
  };
  assert.equal(run(), run());
});

test('five minutes of wild driving through the city and its traffic: never in a wall, never off the map, never a NaN', () => {
  const sim = inCity(peace(new Sim(W))), c = sim.car, keys = wild(5);
  Object.assign(sim.hero, { inCar: true });
  play(sim, 300, i => {
    assert.ok(Number.isFinite(c.x + c.z + c.y + c.yaw + c.vx + c.vz + c.spin), `a NaN after ${(i * TICK).toFixed(1)} s`);
    assert.ok(!carInWall(c), `in a wall after ${(i * TICK).toFixed(1)} s at ${Math.round(c.x)}, ${Math.round(c.z)}`);
    assert.ok(c.y >= W.groundAt(c.x, c.z) - 0.6 && speed(c) < specOf(c).maxSpeed * 1.3, `under the ground or too fast after ${(i * TICK).toFixed(1)} s`);
    return keys(i);
  });
  assert.ok(Math.abs(c.x) < W.edge && Math.abs(c.z) < W.edge);
});

run();
