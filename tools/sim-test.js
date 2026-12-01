// The game's checks, run in Node with no browser:  node tools/sim-test.js
// The Sim is plain code with fixed steps, so a test plays the game by handing it inputs and reading where things ended.
// They are played on the game's map, THE ISLAND (built once, shared by every test: a Sim only reads it), at places
// found on it by what they are (tools/lib/isle.js): a field, a house, a hill, a wall of rock, a bridge, a long wall.
// Nothing here uses luck: the only random is seeded. The streets' life, the drivers and the police, which the island
// has not yet, are played on the old world: tools/traffic-test.js.
import assert from 'node:assert/strict';
import { TICK, HERO, SLASH, DUMMY } from '../shared/config/core.js';
import { CARS, SLOPE } from '../shared/config/vehicles.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { carCircles, forwardSpeed, specOf } from '../shared/car.js';
import { W, test, run, input, play, FIELD, HOUSE, WALL, hill, rock, bridge } from './lib/isle.js';
import { driveKit, speed, wild } from './lib/drive.js';

const { inWall, carInWall, peace, quiet, stand, put, seat, onRunway, pair } = driveKit(W, FIELD);

// ---- the places of the map the tests are played at (found by what they are: tools/lib/isle.js) ----
// FIELD: the salt lake: 420 m of open level ground along x, 100 m across, nothing on it
// HOUSE: a house of a town, open level ground round it
// WALL: a long straight wall along x (the north face of МИД's spire), level ground before it
const HILL = hill(); // a hill to walk and drive: `up` is the way up it, the slope 0.3 .. 0.6 for 24 m down and 44 m up
const ROCK = rock(); // a wall of rock: gentle ground, then (from x, z on, up along ux, uz) 14 m of rock steeper than feet climb
const BRIDGE = bridge(); // a bridge: over the rift, its deck high over its dry level floor at point `mid`; `before`: the way onto it

test('the places the tests are played at are what they are taken for', () => {
  assert.ok(W.island && W.start, 'the tests are not on the island');
  assert.ok(FIELD, 'no field');
  for (let x = FIELD.x - 200; x <= FIELD.x + 200; x += 10)
    for (const dz of [-40, 0, 40]) assert.ok(!inWall(x, FIELD.z + dz) && W.slopeAt(x, FIELD.z + dz).s < 0.02 && W.waterAt(x, FIELD.z + dz) < W.groundAt(x, FIELD.z + dz), `the field is not level, dry and empty at ${x}`);
  assert.ok(HOUSE && inWall(HOUSE.x, HOUSE.z) && !inWall(HOUSE.x + HOUSE.w / 2 + 1, HOUSE.z) && !inWall(HOUSE.x, HOUSE.z + HOUSE.d / 2 + 1), 'no house where the wall test wants one');
  assert.ok(HILL && W.slopeAt(HILL.x, HILL.z).s > 0.3 && W.slopeAt(HILL.x, HILL.z).s < 0.7, 'the hill is not a hill');
  assert.ok(ROCK && W.slopeAt(ROCK.x + ROCK.ux * 3, ROCK.z + ROCK.uz * 3).s > SLOPE.walk && !inWall(ROCK.x + ROCK.ux * 3, ROCK.z + ROCK.uz * 3), 'the rock is not steep ground');
  assert.ok(W.slopeAt(ROCK.x - ROCK.ux * 5, ROCK.z - ROCK.uz * 5).s < 0.45, 'the ground before the rock is not gentle');
  assert.ok(BRIDGE && BRIDGE.rd.deck[BRIDGE.mid] && BRIDGE.h - W.groundAt(BRIDGE.x, BRIDGE.z) > 6, 'the bridge is not high over the ground');
  assert.ok(W.waterAt(BRIDGE.x, BRIDGE.z) < W.groundAt(BRIDGE.x, BRIDGE.z) && W.slopeAt(BRIDGE.x, BRIDGE.z).s < 0.2, 'the ground under the bridge is not dry and level');
  for (let x = WALL.x - WALL.half + 1; x <= WALL.x + WALL.half - 1; x += 3) {
    assert.ok(inWall(x, WALL.z + 0.5) && !inWall(x, WALL.z - 0.5), `no wall along x at ${x}`);
    for (let d = 3; d <= 36; d += 3) assert.ok(!inWall(x, WALL.z - d) && W.slopeAt(x, WALL.z - d).s < 0.05, `the ground before the wall is not level and empty ${d} m from it`);
  }
});

test('the start is free: she, her car and the dummies stand in nothing; her car waits by her', () => {
  const sim = quiet(), h = sim.hero;
  assert.ok(!inWall(h.x, h.z), 'she starts in a wall');
  assert.ok(sim.car && sim.car.hers && Math.hypot(sim.car.x - h.x, sim.car.z - h.z) < 30, 'her car is not by her');
  assert.ok(!carInWall(sim.car), 'her car starts in a wall');
  for (const d of sim.dummies) assert.ok(!inWall(d.x, d.z) && Math.hypot(d.x - h.x, d.z - h.z) > 2 && W.roadClear(d.x, d.z, 1), 'a dummy stands in a wall, in her or on the road');
  // (her own and one waiting by every other place: island-places.js; the street's cars are not on the island yet)
  assert.ok(sim.cars.length === W.cars.length && sim.cars.length >= W.sites.length && sim.cars.every(c => CARS[c.type] && Number.isFinite(c.y) && !carInWall(c)), 'the cars of the map are not all there');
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

test('a wall stops her: running at a house she never gets inside', () => {
  // (from 8 m east of its east wall, by the wall's south end: she comes to the wall and slides north along it, not past its end)
  const sim = quiet(), h = stand(sim, HOUSE.x + HOUSE.w / 2 + 8, HOUSE.z + HOUSE.d / 2 - 0.5);
  play(sim, 2, () => (assert.ok(!inWall(h.x, h.z), 'she is in the house'), input({ mx: -1, mz: -0.3, run: true })));
  assert.ok(h.x < HOUSE.x + HOUSE.w / 2 + HERO.r + 0.01 && h.x >= HOUSE.x + HOUSE.w / 2 + HERO.r - 1e-6, `she stopped ${(h.x - HOUSE.x - HOUSE.w / 2).toFixed(2)} m from the wall`);
  assert.ok(h.z < HOUSE.z + HOUSE.d / 2 - 2 && h.z > HOUSE.z - HOUSE.d / 2, 'she did not slide along the wall, or slid past its end');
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
  const sim = quiet(), h = stand(sim, ROCK.x - ROCK.ux * 8, ROCK.z - ROCK.uz * 8), y0 = W.groundAt(ROCK.x, ROCK.z); // (the ground before the rock rises too, gently: how far up she went is counted from the rock's foot)
  play(sim, 4, input({ mx: ROCK.ux, mz: ROCK.uz, run: true }));
  assert.ok(h.y - y0 < 2.5 && W.slopeAt(h.x, h.z).s <= SLOPE.walk + 1e-9, `she went ${(h.y - y0).toFixed(1)} m up the rock`);
  stand(sim, ROCK.x + ROCK.ux * 7, ROCK.z + ROCK.uz * 7); // (7 m up the face: more than 5 m of height over its foot)
  const high = h.y;
  sim.step(NO_INPUT);
  assert.ok(h.slide, 'she stands on rock too steep to stand on');
  play(sim, 3, input({ mx: ROCK.ux, mz: ROCK.uz, run: true })); // (the keys do not hold her)
  assert.ok(high - h.y > 5 && !h.slide && !h.air, `she slid ${(high - h.y).toFixed(1)} m and ${h.slide ? 'still slides' : 'stands'}`);
});

test('a bridge: she walks onto its deck from the road; under it she stays on the ground; off its side she falls and lands', () => {
  const { h: deck, x, z, tx, tz, before: a } = BRIDGE, sim = quiet();
  // from the road before the deck, along the road onto it
  const h = stand(sim, a[0], a[1], 0, a[2] + 1);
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
// her car on the field, its nose along it: onRunway (tools/lib/drive.js)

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

test('a handbrake turn is short: from speed, full lock and the handbrake, it swings round and stops within seconds', () => {
  const sim = quiet(), c = onRunway(sim, -200);
  play(sim, 8, input({ throttle: 1 }));
  const v0 = speed(c), yaw = c.yaw;
  let t = 0;
  while (speed(c) > 1 && t < 20) (sim.step(input({ steer: -1, handbrake: true })), (t += TICK));
  assert.ok(v0 > 45, `it reached only ${v0.toFixed(0)} m/s`);
  assert.ok(t < 4, `from ${v0.toFixed(0)} m/s it slid for ${t.toFixed(1)} s`); // (on a field with nothing on it: 3.75 s from 54 m/s; under 3.5 s it stopped only against a tree that stood on the old world's flat)
  assert.ok(Math.abs(c.yaw - yaw) > 1.2, `it turned only ${(((c.yaw - yaw) * 180) / Math.PI).toFixed(0)} degrees`);
});

test('a wall stops the car: head on it loses its speed and stays outside; a glancing blow sends it on along the wall', () => {
  const H = WALL, wall = WALL.z; // (a long wall along x: she drives at it from the north)
  const sim = quiet(), c = seat(sim, H.x + 11, wall - 33, 0);
  play(sim, 4, () => (assert.ok(!carInWall(c), 'the car is in the wall'), input({ throttle: 1 })));
  assert.ok(c.z < wall && speed(c) < 12, `after the wall it still goes ${speed(c).toFixed(1)} m/s`);
  const s2 = quiet(), k = seat(s2, H.x - 30, wall - 7, Math.PI / 2 - 0.25);
  play(s2, 3, () => (assert.ok(!carInWall(k), 'the car is in the wall'), input({ throttle: 1 })));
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

test('a bridge: the car drives over it on the deck, the rails keep it on, and a car under it is not touched', () => {
  const { rd, from, to, x, z, h: deck, tx, tz, before: a } = BRIDGE, sim = quiet();
  const under = put(sim.addCar({ type: 'truck', color: 0, x, z, yaw: 0 }), x, z, 0);
  assert.ok(deck - under.y > 6);
  const c = seat(sim, a[0], a[1], Math.atan2(tx, tz), a[2] + 0.5);
  let high = 0;
  play(sim, (rd.len[to] - rd.len[from] + 30) / 22 + 6, i => { // (as long as the bridge takes at its 22 m/s, and the start)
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

// two cars on the field, b 14 m ahead of a: pair (tools/lib/drive.js)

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

// ---- the whole game ----
/** From the start: she runs to her car, takes the wheel and drives wild for `seconds` (seeded keys). */
function drive(seed, seconds, each = () => {}) {
  const sim = peace(new Sim(W)), keys = wild(seed);
  stand(sim, sim.car.x + 2.2, sim.car.z);
  sim.step(input({ use: true }));
  assert.ok(sim.hero.inCar, 'she did not take the wheel of her car');
  play(sim, seconds, i => (each(sim, i), keys(i)));
  return sim;
}

test('the same inputs give the same game (what a server and a replay need)', () => {
  const game = () => {
    const sim = drive(11, 40);
    return JSON.stringify([sim.hero, sim.cars.map(c => [c.id, c.x, c.z, c.yaw, c.vx, c.vz, c.y]), sim.monsters.near.length]);
  };
  assert.equal(game(), game());
});

test('five minutes of wild driving from the start over the island: never in a wall, never off the map, never a NaN', () => {
  for (const seed of [5, 7, 9]) {
    const sim = drive(seed, 100, (s, i) => {
      const c = s.car;
      assert.ok(Number.isFinite(c.x + c.z + c.y + c.yaw + c.vx + c.vz + c.spin), `a NaN after ${(i * TICK).toFixed(1)} s`);
      assert.ok(!carInWall(c), `in a wall after ${(i * TICK).toFixed(1)} s at ${Math.round(c.x)}, ${Math.round(c.z)}`);
      assert.ok(c.y >= W.groundAt(c.x, c.z) - 0.6 && speed(c) < specOf(c).maxSpeed * 1.3, `under the ground or too fast after ${(i * TICK).toFixed(1)} s`);
    });
    assert.ok(Math.abs(sim.car.x) < W.edge && Math.abs(sim.car.z) < W.edge);
  }
});

run();
