// The game's checks, run in Node with no browser:  node tools/sim-test.js
// The Sim is plain code with fixed steps, so a test plays the game by handing it inputs and reading where things ended.
// They are played on the real map (built once, shared by every test: a Sim only reads it), at places found on it by
// what they are: a bridge, a hill, a wall of rock, a stunt ramp. Nothing here uses luck: the only random is seeded.
import assert from 'node:assert/strict';
import { TICK, HERO, SLASH, DUMMY, DRIVERS, POLICE } from '../shared/config/core.js';
import { CARS, RAMP, SLOPE } from '../shared/config/vehicles.js';
import { buildMap, floorAt, carLand } from '../shared/map.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { carCircles, forwardSpeed, specOf } from '../shared/car.js';
import { roadsOf } from '../shared/roads.js';
import { newDriver, lanePt, speedOf } from '../shared/traffic.js';

const W = buildMap();
const X = roadsOf(W);
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const input = over => ({ ...NO_INPUT, ...over });
/** Plays `seconds` of the game with the same input every step (or a function of the step's number). */
function play(sim, seconds, inp) {
  const steps = Math.round(seconds / TICK);
  for (let i = 0; i < steps; i++) sim.step(typeof inp === 'function' ? inp(i) : inp);
}
const speed = c => Math.hypot(c.vx, c.vz);
const inWall = (x, z, y = -Infinity) => W.col.blocked(x, z, false, y);
const carInWall = c => carCircles(c).some(k => inWall(k.x, k.z, c.air ? c.y : -Infinity));
/** No creatures and no invasions: a test of the cars has nobody else about (the creatures' own tests: tools/monsters-test.js). */
function peace(sim) {
  sim.monsters.packs = [];
  sim.raid.next = Infinity;
  return sim;
}
/** A game with no street life: the cars of the street never come (a test of one thing has nobody else about). */
function quiet() {
  const sim = peace(new Sim(W));
  sim.life = Infinity;
  return sim;
}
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
/** And no car standing about the map either, but her own (a test of one driver on an empty road). */
function empty() {
  const sim = quiet();
  sim.cars = [sim.car];
  return sim;
}
/** She stands at a place, on the floor there (y: about how high: under a bridge or on it). */
function stand(sim, x, z, yaw = 0, y = Infinity) {
  Object.assign(sim.hero, { x, z, yaw, y: floorAt(W, x, z, y), vx: 0, vz: 0, vy: 0, air: false, inCar: false });
  return sim.hero;
}
/** A car put at a place, at rest, on the ground or on the deck at about y. */
function put(c, x, z, yaw, y = undefined) {
  Object.assign(c, { x, z, yaw, y: y === undefined ? W.groundAt(x, z) : carLand(W).landAt(x, z, y), vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
  return c;
}
/** Her car at a place with her at the wheel. */
function seat(sim, x, z, yaw, y) {
  put(sim.car, x, z, yaw, y);
  Object.assign(sim.hero, { inCar: true, x, z });
  return sim.car;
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

// ---- the places of the map the tests are played at ----
const FIELD = W.decor.airfield; // the runway: 300 m of flat tarmac along x, nothing on it
const HOUSE = W.urb.find(o => o.t === 'b' && Math.abs(o.x + 180) < 1 && Math.abs(o.z + 210) < 1); // a house of the city, 25 m square
// a hill to walk and drive: `up` is the way up it, the slope ~0.4 for 20 m each way
const HILL = { x: 300, z: 2671, ux: 0.8232808141681648, uz: 0.5676343021898903 };
// a wall of rock: gentle ground, then (from x, z on, up along ux, uz) 12 m of rock steeper than feet climb
const ROCK = { x: 62, z: 2981, ux: 0.9931881673994144, uz: 0.11652151791747642 };
// a bridge: the motorway M1 over a valley, its deck 8 m over the ground at point MID
const BRIDGE = (() => {
  const ri = roadBy('M1'), rd = W.roads[ri], from = rd.deck.indexOf(true), to = rd.deck.lastIndexOf(true), mid = (from + to) >> 1;
  return { ri, rd, from, to, mid, x: rd.pts[mid][0], z: rd.pts[mid][1], h: rd.hs[mid], tx: rd.tan[mid][0], tz: rd.tan[mid][1] };
})();
const RAMP0 = W.decor.ramps[0]; // a stunt ramp: x, z is the middle of its lip, ux, uz the way up it

test('the places the tests are played at are what they are taken for', () => {
  assert.ok(HOUSE && inWall(HOUSE.x, HOUSE.z), 'no house where the wall test wants one');
  assert.ok(W.slopeAt(HILL.x, HILL.z).s > 0.3 && W.slopeAt(HILL.x, HILL.z).s < 0.7, 'the hill is not a hill');
  assert.ok(W.slopeAt(ROCK.x + ROCK.ux * 3, ROCK.z + ROCK.uz * 3).s > SLOPE.walk, 'the rock is not steep');
  assert.ok(BRIDGE.h - W.groundAt(BRIDGE.x, BRIDGE.z) > 6, 'the bridge is not high over the ground');
  assert.ok(Math.abs(W.rampAt(RAMP0.x - RAMP0.ux * 0.2, RAMP0.z - RAMP0.uz * 0.2) - RAMP.h) < 0.2, 'the ramp has no lip here');
});

test('the start is free: she, her car and the dummies stand in nothing; her car waits by her', () => {
  const sim = quiet(), h = sim.hero;
  assert.ok(!inWall(h.x, h.z), 'she starts in a wall');
  assert.ok(sim.car && sim.car.hers && Math.hypot(sim.car.x - h.x, sim.car.z - h.z) < 30, 'her car is not by her');
  assert.ok(!carInWall(sim.car), 'her car starts in a wall');
  for (const d of sim.dummies) assert.ok(!inWall(d.x, d.z) && Math.hypot(d.x - h.x, d.z - h.z) > 2 && W.roadClear(d.x, d.z, 1), 'a dummy stands in a wall, in her or on the road');
  assert.ok(sim.cars.length > 500 && sim.cars.every(c => CARS[c.type] && Number.isFinite(c.y)), 'the cars of the map are not all there');
});

test('she walks and runs at her speeds', () => {
  for (const [run, top] of [[false, HERO.walk], [true, HERO.run]]) {
    const sim = quiet(), h = stand(sim, FIELD.x - 100, FIELD.z);
    play(sim, 3, input({ mx: 1, run }));
    const went = top * 3 - (top * top) / (2 * HERO.acc); // (from standing: she picks her speed up first)
    assert.ok(Math.abs(h.x - (FIELD.x - 100) - went) < 0.3, `in 3 s she went ${(h.x - FIELD.x + 100).toFixed(2)} m, not ${went.toFixed(2)}`);
    assert.ok(Math.abs(h.z - FIELD.z) < 1e-6 && !h.air && Math.abs(h.y - W.surfaceAt(h.x, h.z)) < 1e-6, 'she left her line or the ground');
  }
});

test('the jump rises ~2 m and lands', () => {
  const sim = quiet(), h = stand(sim, FIELD.x, FIELD.z), y0 = h.y;
  let top = 0, airSteps = 0;
  play(sim, 1.5, i => {
    top = Math.max(top, h.y - y0);
    if (h.air) airSteps++;
    return input({ jump: i === 0 });
  });
  assert.ok(top > 1.9 && top < 2.1, `the jump rose ${top.toFixed(2)} m`);
  assert.ok(!h.air && h.y === y0 && airSteps * TICK > 0.75 && airSteps * TICK < 0.95, `in the air ${(airSteps * TICK).toFixed(2)} s`);
});

test('in the air she jumps once more, and only once, till she lands', () => {
  const sim = quiet(), h = stand(sim, FIELD.x, FIELD.z), y0 = h.y, top = presses => {
    let most = 0;
    play(sim, 3, i => ((most = Math.max(most, h.y - y0)), input({ jump: presses.includes(i) })));
    return most;
  };
  const once = top([0]), twice = top([0, 26]), thrice = top([0, 26, 40, 60]); // (26 steps: at the top of the first)
  assert.ok(twice > once + 1 && Math.abs(thrice - twice) < 0.05, `one jump ${once.toFixed(2)} m, two ${twice.toFixed(2)}, four presses ${thrice.toFixed(2)}`);
  assert.ok(!h.air && h.y === y0 && h.again === 1, 'she did not land, or landed with no jump in the air for the next time');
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

test('a wall stops her: running at a house she never gets inside', () => {
  const sim = quiet(), h = stand(sim, HOUSE.x + HOUSE.w / 2 + 12, HOUSE.z + 3);
  play(sim, 4, () => (assert.ok(!inWall(h.x, h.z), 'she is in the house'), input({ mx: -1, mz: -0.3, run: true })));
  assert.ok(h.x < HOUSE.x + HOUSE.w / 2 + HERO.r + 0.01 && h.x >= HOUSE.x + HOUSE.w / 2 + HERO.r - 1e-6, `she stopped ${(h.x - HOUSE.x - HOUSE.w / 2).toFixed(2)} m from the wall`);
  assert.ok(h.z < HOUSE.z + 1, 'she did not slide along the wall');
});

test('a hill: she walks up it and down it with her feet on the land all the way', () => {
  const sim = quiet(), h = stand(sim, HILL.x - HILL.ux * 15, HILL.z - HILL.uz * 15), y0 = h.y;
  play(sim, 4, () => (assert.ok(!h.air && Math.abs(h.y - W.surfaceAt(h.x, h.z)) < 1e-9, 'she left the land going up'), input({ mx: HILL.ux, mz: HILL.uz, run: true })));
  assert.ok(h.y - y0 > 8, `she climbed only ${(h.y - y0).toFixed(1)} m`);
  const top = h.y;
  play(sim, 4, () => (assert.ok(!h.air, 'she left the land going down'), input({ mx: -HILL.ux, mz: -HILL.uz, run: true })));
  assert.ok(top - h.y > 8 && !h.slide, 'she did not come down, or slid on a slope she can stand on');
});

test('rock too steep to climb is a wall going up; put on it, she slides down to where she can stand', () => {
  const sim = quiet(), h = stand(sim, ROCK.x - ROCK.ux * 8, ROCK.z - ROCK.uz * 8), y0 = h.y;
  play(sim, 4, input({ mx: ROCK.ux, mz: ROCK.uz, run: true }));
  assert.ok(h.y - y0 < 2.5 && W.slopeAt(h.x, h.z).s <= SLOPE.walk + 1e-9, `she went ${(h.y - y0).toFixed(1)} m up the rock`);
  stand(sim, ROCK.x + ROCK.ux * 4, ROCK.z + ROCK.uz * 4);
  const high = h.y;
  sim.step(NO_INPUT);
  assert.ok(h.slide, 'she stands on rock too steep to stand on');
  play(sim, 3, input({ mx: ROCK.ux, mz: ROCK.uz, run: true })); // (the keys do not hold her)
  assert.ok(high - h.y > 5 && !h.slide && !h.air, `she slid ${(high - h.y).toFixed(1)} m and ${h.slide ? 'still slides' : 'stands'}`);
});

test('a bridge: she walks onto its deck from the road; under it she stays on the ground; off its side she falls and lands', () => {
  const { rd, from, h: deck, x, z, tx, tz } = BRIDGE, sim = quiet();
  // from the road before the deck, along the road onto it
  const a = rd.pts[from - 3], h = stand(sim, a[0], a[1], 0, rd.hs[from - 3] + 1);
  play(sim, 190 / HERO.run, () => input({ mx: tx, mz: tz, run: true })); // (190 m along the road)
  const on = W.deckAt(h.x, h.z, h.y + 0.1, 0);
  assert.ok(on && Math.abs(h.y - on.h) < 1e-6 && h.y - W.groundAt(h.x, h.z) > 4 && !h.air, `on the bridge she is at ${h.y.toFixed(1)}, the ground ${W.groundAt(h.x, h.z).toFixed(1)}`);
  // under the same deck: on the ground, and a jump does not put her on the deck
  stand(sim, x, z, 0, W.groundAt(x, z) + 1);
  assert.equal(h.y, W.surfaceAt(x, z));
  play(sim, 2, i => input({ jump: i === 0, mx: tx, mz: tz }));
  assert.ok(Math.abs(h.y - W.surfaceAt(h.x, h.z)) < 1e-6 && deck - h.y > 4, 'under the bridge she is not on the ground');
  // on the deck, off its side: a fall to the ground
  stand(sim, x, z, 0, deck + 1);
  assert.ok(Math.abs(h.y - deck) < 0.5, 'she was not put on the deck');
  let fell = false;
  play(sim, 6, () => ((fell ||= h.air), input({ mx: -tz, mz: tx, run: true })));
  assert.ok(fell && !h.air && Math.abs(h.y - W.surfaceAt(h.x, h.z)) < 1e-6 && deck - h.y > 4, 'off the side of the deck she did not fall to the ground');
});

test('the blade hurts the dummy in front of her, not the one behind; three cuts fell it; it stands up again', () => {
  // (she stands 1.2 m from the first dummy, across the row they stand in, looking at it)
  const sim = quiet(), [a, b] = sim.dummies, row = Math.hypot(b.x - a.x, b.z - a.z), nx = (b.z - a.z) / row, nz = -(b.x - a.x) / row;
  const at = Math.atan2(-nx, -nz), h = stand(sim, a.x + nx * 1.2, a.z + nz * 1.2, at);
  const cutOnce = aim => play(sim, SLASH.cd + 0.05, i => input({ attack: i === 0, aim }));
  cutOnce(at);
  assert.equal(a.hp, DUMMY.hp - SLASH.dmg);
  assert.equal(b.hp, DUMMY.hp, 'the blade reached a dummy 2.5 m aside');
  cutOnce(at + Math.PI);
  assert.equal(a.hp, DUMMY.hp - SLASH.dmg, 'a cut away from the dummy hurt it');
  cutOnce(at);
  cutOnce(at);
  assert.ok(a.down > 0, 'three cuts did not fell it');
  h.x += nx * 3;
  h.z += nz * 3;
  play(sim, DUMMY.respawn + 0.1, NO_INPUT);
  assert.ok(a.down === 0 && a.hp === DUMMY.hp, 'it did not stand up whole');
});

test('F takes the wheel only near a car, and lets her out beside it, in nothing', () => {
  const sim = quiet(), h = sim.hero, c = sim.car;
  stand(sim, c.x + 12, c.z);
  assert.equal(sim.canUse(), null);
  sim.step(input({ use: true }));
  assert.ok(!h.inCar, 'she took the wheel from 12 m away');
  stand(sim, c.x + 2.2, c.z);
  assert.equal(sim.canUse(), 'enter');
  sim.step(input({ use: true }));
  assert.ok(h.inCar && sim.car === c);
  play(sim, 1, input({ throttle: 1 }));
  assert.ok(h.x === c.x && h.z === c.z && h.y === c.y, 'she does not ride with the car');
  play(sim, 3, input({ handbrake: true }));
  assert.equal(sim.canUse(), 'exit');
  sim.step(input({ use: true }));
  const d = Math.hypot(h.x - c.x, h.z - c.z);
  assert.ok(!h.inCar && d > 1 && d < 3 && !inWall(h.x, h.z), `she got out ${d.toFixed(2)} m from the car`);
  assert.ok(carCircles(c).every(k => Math.hypot(k.x - h.x, k.z - h.z) >= k.r + HERO.r - 1e-9), 'she got out into the car');
});

test('on a bridge she gets out onto the deck, and does not reach a car under it', () => {
  const { x, z, h: deck, tx, tz } = BRIDGE, sim = quiet(), h = sim.hero;
  const c = seat(sim, x, z, Math.atan2(tx, tz), deck);
  assert.ok(Math.abs(c.y - deck) < 0.5, 'the car was not put on the deck');
  sim.step(input({ use: true }));
  assert.ok(!h.inCar && Math.abs(h.y - c.y) < 0.5 && !h.air, `out of the car on the bridge she stands at ${h.y.toFixed(1)}, the deck at ${deck.toFixed(1)}`);
  stand(sim, x + 1.5, z, 0, W.groundAt(x, z) + 1);
  assert.equal(sim.canUse(), null, 'from under the bridge she reaches the car on it');
  const y = h.y;
  play(sim, 0.5, NO_INPUT);
  assert.ok(h.x === x + 1.5 && h.y === y, 'the car on the bridge pushed her, under it');
});

// ---- the cars ----
// her car on the runway, its nose along it
const onRunway = (sim, at = -140) => seat(sim, FIELD.x + at, FIELD.z, Math.PI / 2);

test('her car: 0 to 100 km/h in under 4 s, straight; a sedan takes longer; a truck is slower still', () => {
  const times = {};
  for (const type of ['sport', 'sedan', 'truck']) {
    const sim = quiet(), c = onRunway(sim);
    c.type = type;
    let t = 0;
    while (speed(c) < 100 / 3.6 && t < 12) (sim.step(input({ throttle: 1 })), (t += TICK));
    times[type] = t;
    assert.ok(Math.abs(c.z - FIELD.z) < 0.05 && Math.abs(c.yaw - Math.PI / 2) < 0.01, `a ${type} with the wheel straight left its line`);
  }
  assert.ok(times.sport < 4 && times.sport > 1.5, `the sport car took ${times.sport.toFixed(1)} s`);
  assert.ok(times.sedan > times.sport * 1.2 && times.truck > times.sedan * 1.2, `sedan ${times.sedan.toFixed(1)} s, truck ${times.truck.toFixed(1)} s`);
});

test('the car brakes, coasts to a stop, and backs up no faster than its reverse speed', () => {
  const sim = quiet(), c = onRunway(sim);
  play(sim, 2.5, input({ throttle: 1 }));
  const v = forwardSpeed(c), x = c.x;
  play(sim, 1.5, input({ throttle: -1 }));
  assert.ok(c.x - x < (v * v) / (2 * specOf(c).brake) + 6 && forwardSpeed(c) < 0, `braking from ${v.toFixed(0)} m/s took ${(c.x - x).toFixed(0)} m`);
  play(sim, 5, input({ throttle: -1 }));
  assert.ok(forwardSpeed(c) < -8 && forwardSpeed(c) >= -specOf(c).maxReverse - 0.5, `backing up at ${forwardSpeed(c).toFixed(1)} m/s`);
  play(sim, 16, NO_INPUT);
  assert.ok(speed(c) === 0, 'left alone it did not come to rest');
});

test('a bend at speed holds; the handbrake breaks the grip and it slides sideways', () => {
  const side = c => Math.abs(c.vx * Math.cos(c.yaw) - c.vz * Math.sin(c.yaw));
  const sim = quiet(), c = onRunway(sim);
  play(sim, 2, input({ throttle: 1 }));
  let worst = 0;
  play(sim, 1, () => ((worst = Math.max(worst, side(c))), input({ throttle: 1, steer: 1 })));
  assert.ok(worst < 1.5 && Math.abs(c.yaw - Math.PI / 2) > 0.3, `in a bend it slid at ${worst.toFixed(2)} m/s`);
  const s2 = quiet(), k = onRunway(s2);
  play(s2, 2, input({ throttle: 1 }));
  worst = 0;
  play(s2, 1, () => ((worst = Math.max(worst, side(k))), input({ steer: 1, handbrake: true })));
  assert.ok(worst > 4, `on the handbrake it slid at only ${worst.toFixed(2)} m/s`);
});

test('a wall stops the car: head on it loses its speed and stays outside; a glancing blow sends it on along the wall', () => {
  const H = FIELD.hangar, wall = H.z - H.d / 2; // (its south wall, along x; a plane stands before its middle)
  const sim = quiet(), c = seat(sim, H.x + 11, wall - 33, 0);
  play(sim, 4, () => (assert.ok(!carInWall(c), 'the car is in the hangar'), input({ throttle: 1 })));
  assert.ok(c.z < wall && speed(c) < 12, `after the wall it still goes ${speed(c).toFixed(1)} m/s`);
  const s2 = quiet(), k = seat(s2, H.x - 30, wall - 7, Math.PI / 2 - 0.25);
  play(s2, 3, () => (assert.ok(!carInWall(k), 'the car is in the hangar'), input({ throttle: 1 })));
  assert.ok(k.x > H.x - 5 && speed(k) > 8 && k.z < wall, `after a glancing blow it stands at x ${(k.x - H.x).toFixed(0)}, ${speed(k).toFixed(1)} m/s`);
});

test('a hill: the car climbs it on the land, rolls back down by itself, and the handbrake holds it', () => {
  const sim = quiet(), yaw = Math.atan2(HILL.ux, HILL.uz), c = seat(sim, HILL.x - HILL.ux * 18, HILL.z - HILL.uz * 18, yaw), y0 = c.y;
  play(sim, 2.5, () => input({ throttle: 1 }));
  assert.ok(c.y - y0 > 6 && !c.air && Math.abs(c.y - W.groundAt(c.x, c.z)) < 1e-6, `it climbed ${(c.y - y0).toFixed(1)} m`);
  play(sim, 2, input({ handbrake: true }));
  const held = { x: c.x, z: c.z };
  play(sim, 2, input({ handbrake: true }));
  assert.ok(Math.hypot(c.x - held.x, c.z - held.z) < 0.01, 'the handbrake does not hold it on the hill');
  play(sim, 3, NO_INPUT);
  assert.ok(forwardSpeed(c) < -2, `let go on the hill it rolls at ${forwardSpeed(c).toFixed(1)} m/s`);
});

test('a ramp: at speed the car flies off the lip, higher than the lip, and lands on its wheels driving on', () => {
  const sim = quiet(), r = RAMP0, yaw = Math.atan2(r.ux, r.uz), c = seat(sim, r.x - r.ux * 70, r.z - r.uz * 70, yaw);
  let top = -Infinity, flew = 0;
  play(sim, 7, () => ((top = Math.max(top, c.y)), (flew += c.air ? TICK : 0), assert.ok(!carInWall(c), 'the car is in a wall'), input({ throttle: 1 })));
  assert.ok(top > r.y + RAMP.h + 0.5 && flew > 0.5, `it rose to ${(top - r.y).toFixed(1)} m over the ramp's foot, ${flew.toFixed(2)} s in the air`);
  assert.ok(!c.air && speed(c) > 15 && (c.x - r.x) * r.ux + (c.z - r.z) * r.uz > 30, 'it did not land driving on past the ramp');
});

test('a bridge: the car drives over it on the deck, the rails keep it on, and a car under it is not touched', () => {
  const { rd, from, to, x, z, h: deck, tx, tz } = BRIDGE, sim = quiet();
  const under = put(sim.addCar({ type: 'truck', color: 0, x, z, yaw: 0 }), x, z, 0);
  assert.ok(deck - under.y > 6);
  const a = rd.pts[from - 4], c = seat(sim, a[0], a[1], Math.atan2(tx, tz), rd.hs[from - 4] + 0.5);
  let high = 0;
  play(sim, 18, i => {
    const dk = W.deckAt(c.x, c.z, c.y + 1.2, 0);
    if (dk) (high = Math.max(high, c.y - W.groundAt(c.x, c.z))), assert.ok(Math.abs(dk.off) < dk.half + 0.5, 'the car is past the rail');
    assert.ok(!c.air || c.y - W.groundAt(c.x, c.z) < 3, 'the car fell off the bridge');
    // (straight onto the bridge, then weaving: the wheel over towards a rail, then towards the other)
    return input({ throttle: forwardSpeed(c) < 22 ? 1 : 0, steer: high > 3 ? (Math.floor(i / 90) % 2 ? 1 : -1) * 0.5 : 0 });
  });
  const e = rd.pts[to];
  assert.ok(high > 6, `on the bridge it was ${high.toFixed(1)} m over the ground`);
  assert.ok((c.x - e[0]) * tx + (c.z - e[1]) * tz > -60, 'it did not get across the bridge');
  assert.ok(under.x === x && under.z === z && speed(under) === 0, 'the car under the bridge was moved');
});

// two cars on the runway: b stands 14 m ahead of a
function pair(sim, typeA, typeB, dz = 0, yawB = Math.PI / 2) {
  const a = onRunway(sim, -100), b = put(sim.addCar({ type: typeB, color: 0, x: 0, z: 0, yaw: 0 }), FIELD.x - 86, FIELD.z + dz, yawB);
  a.type = typeA;
  return [a, b];
}

test('a ram from behind shoves the standing car on; they part, and no speed comes from nowhere', () => {
  const sim = quiet(), [a, b] = pair(sim, 'sport', 'sport');
  let most = 0;
  play(sim, 2.2, () => ((most = Math.max(most, speed(a) + speed(b))), input({ throttle: 1 })));
  const before = most;
  play(sim, 0.2, NO_INPUT);
  assert.ok(speed(b) > 5 && b.x > FIELD.x - 86 + 1, `the rammed car goes ${speed(b).toFixed(1)} m/s`);
  assert.ok(speed(a) + speed(b) <= before + 1e-6, 'the two cars have more speed after the blow than before it');
  assert.ok(carCircles(a).every(p => carCircles(b).every(q => Math.hypot(p.x - q.x, p.z - q.z) >= p.r + q.r - 0.05)), 'they are still in each other');
});

test('weight: a truck shoves a sport car away and barely slows; a sport car bounces off a truck', () => {
  const run = (typeA, typeB) => {
    const sim = quiet(), [a, b] = pair(sim, typeA, typeB);
    Object.assign(a, { x: b.x - 6, vx: 15 }); // (the same closing speed for both pairs)
    play(sim, 0.3, NO_INPUT);
    return { hit: forwardSpeed(a), stood: forwardSpeed(b) };
  };
  const truck = run('truck', 'sport'), sport = run('sport', 'truck');
  assert.ok(truck.stood > sport.stood * 2 && truck.hit > 6, `a truck's ram: the sport car goes ${truck.stood.toFixed(1)}, the truck still ${truck.hit.toFixed(1)}`);
  assert.ok(sport.stood < 6 && sport.hit < 3, `a sport car's ram: the truck goes ${sport.stood.toFixed(1)}, the sport car still ${sport.hit.toFixed(1)}`);
});

test('a blow to the tail from the side turns the car round; a blow to its middle only moves it', () => {
  const turned = dx => {
    const sim = quiet(), [, b] = pair(sim, 'sport', 'sport', 0, 0); // (b stands across the runway)
    b.z = FIELD.z + dx; // its middle `dx` m aside of her line: she hits it `dx` m from its middle
    play(sim, 3, input({ throttle: 1 }));
    return Math.abs(b.yaw);
  };
  const tail = turned(1.6), middle = turned(0);
  assert.ok(tail > 0.5 && middle < 0.15, `hit on the tail it turned ${tail.toFixed(2)} rad, on the middle ${middle.toFixed(2)}`);
});

test('the cars of the map sleep: only what moves is stepped; a shoved car wakes, stops, and sleeps again', () => {
  const sim = quiet(), [, b] = pair(sim, 'sport', 'sedan');
  Object.assign(sim.hero, { inCar: false });
  play(sim, 1, NO_INPUT);
  assert.equal(sim.awake.size, 0, 'cars are stepped with nobody driving and nothing moving');
  b.vx = 6;
  sim.step(NO_INPUT);
  assert.ok(sim.awake.has(b) && sim.awake.size === 1);
  play(sim, 4, NO_INPUT);
  assert.ok(sim.awake.size === 0 && speed(b) === 0 && b.x > FIELD.x - 86 + 1, 'the shoved car did not roll, stop and sleep');
});

// ---- the roads and the drivers of the street ----
const touching = (a, b) => carCircles(a).some(p => carCircles(b).some(q => Math.hypot(p.x - q.x, p.z - q.z) < p.r + q.r - 0.02));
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

// the same seeded numbers for the keys of a wild drive
function wild(seed) {
  let a = seed >>> 0;
  const rnd = () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296);
  let inp = NO_INPUT;
  return i => (i % 45 ? inp : (inp = input({ throttle: rnd() < 0.8 ? 1 : -1, steer: Math.floor(rnd() * 3) - 1, handbrake: rnd() < 0.15 })));
}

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

let failed = 0;
const only = process.argv[2]; // (a part of a test's name: only the tests that carry it)
for (const { name, fn } of tests) {
  if (only && !name.includes(only)) continue;
  try {
    fn();
    console.log('  ok  ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0]);
  }
}
console.log(failed ? `\n${failed} of ${tests.length} failed` : `\nall ${only ? 'chosen' : tests.length} passed`);
process.exit(failed ? 1 : 0);
