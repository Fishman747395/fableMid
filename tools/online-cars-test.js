// The checks of the cars online, run in Node with no browser and no socket:  node tools/online-cars-test.js
// C calls her car (shared/garage.js), she drives it in her own game (the page foresees it), the others see it, the
// cars crash by their weights, a car hurts whom it runs over. The room and the pages' ends are played as in
// tools/online-test.js (tools/lib/online.js): seeded, the same every run.
import assert from 'node:assert/strict';
import { TICK, HERO, NET, PVP, RIDE, MASS, SEAT } from '../shared/config/core.js';
import { FIGHT } from '../shared/config/bestiary.js';
import { CORE_CAR } from '../shared/config/vehicles.js';
import { NO_INPUT } from '../shared/sim.js';
import { floorAt, isFree } from '../shared/map.js';
import { carCircles } from '../shared/car.js';
import { packRide, rideAt } from '../shared/protocol.js';
import { pvpOf } from '../shared/rivals.js';
import { W, test, input, run, alone, stand, play, X0, Z0, HOUSE } from './lib/creatures.js';
import { EAST, put, roomOf, steps, duel } from './lib/online.js';

const SIDE = CORE_CAR.width / 2 + HERO.r + RIDE.gap; // m from her to her car's middle as it comes
const WAIT = Math.round(RIDE.wait / TICK);
// keys: at her step `on` C, three steps later F, then the pedals of `drive(i)`
const ride = (aim, drive = () => ({}), on = 0) => i => input({ aim, swap: i === on, use: i === on + 3, ...(i > on + 5 ? drive(i) : {}) });
const speed = c => Math.hypot(c.vx, c.vz);
const inWall = c => carCircles(c).some(k => !isFree(W, k.x, k.z, k.r, c.y));

test('online C calls her car to her side: on a free floor of her level, its nose where she looks, standing; she is told; too soon again it does not come; later the same car is brought', () => {
  const { room, ps } = roomOf(1), p = ps[0], sim = p.sim, h = sim.hero;
  put(h, X0, Z0);
  steps(room, ps, 1, () => input({ swap: true, aim: EAST }));
  const c = sim.car;
  assert.ok(c && sim.cars.length === 1 && sim.cars[0] === c && c.hers && c.type === RIDE.type && MASS[c.type], 'no car came, or not hers');
  // (by her right: looking east, her right is the south)
  assert.ok(Math.abs(c.x - X0) < 1e-3 && Math.abs(c.z - (Z0 + SIDE)) < 1e-3 && Math.abs(c.yaw - EAST) < 1e-3 && !speed(c), `the car is not by her right, along her look: ${(c.x - X0).toFixed(2)}, ${(c.z - Z0).toFixed(2)}`);
  assert.ok(Math.abs(c.y - floorAt(W, c.x, c.z, h.y)) < 1e-6 && Math.abs(c.y - h.y) < SEAT.level && !inWall(c), 'the car is not on her floor, or in a wall');
  assert.ok(sim.events.at(-1).kind === 'ride' && h.cls === 'archer', 'she was not told, or C changed her class');
  // (she walks off and calls again too soon: told how long to wait, the car stays)
  steps(room, ps, 60, (j, i) => input({ mx: -1, run: true, swap: i === 59, aim: EAST }));
  assert.ok(sim.events.at(-1).kind === 'rideWait' && sim.events.at(-1).s === Math.ceil(RIDE.wait - 60 * TICK) && Math.abs(c.x - X0) < 1e-3, 'the car came again too soon, or she was not told to wait');
  steps(room, ps, WAIT, (j, i) => input({ swap: i === WAIT - 1, aim: 0 }));
  assert.ok(sim.car === c && sim.cars.length === 1 && Math.hypot(c.x - h.x, c.z - h.z) < SIDE + 1e-6 && Math.abs(c.yaw) < 1e-3 && !speed(c), 'the same car was not brought to her');
  // (in the air it does not come)
  steps(room, ps, WAIT + 20, (j, i) => input({ jump: i === WAIT, swap: i === WAIT + 10, aim: EAST }));
  assert.ok(Math.abs(c.yaw) < 1e-3, 'the car came to her in the air');
});

test('her car never comes into a wall: a house by her right, it comes by her left; no room on either side, none comes and she is told', () => {
  const { room, ps } = roomOf(1), p = ps[0], sim = p.sim, h = sim.hero, east = HOUSE.x + HOUSE.w / 2;
  // (the house's east wall a metre to her right as she looks south)
  put(h, east + 1, HOUSE.z, 0);
  assert.ok(!isFree(W, h.x - SIDE, h.z, CORE_CAR.width / 2, h.y) && isFree(W, h.x, h.z, HERO.r, h.y), 'the place is not what it is taken for: a wall by her right');
  steps(room, ps, 1, () => input({ swap: true, aim: 0 }));
  const c = sim.car;
  assert.ok(c && c.x > h.x && !inWall(c), 'the car did not come by her left, or came into the wall');
  // (another player stands where it would come, and the wall is on the other side: no room)
  const two = roomOf(2), [a, b] = two.ps;
  put(a.sim.hero, east + 1, HOUSE.z, 0);
  put(b.sim.hero, east + 1 + SIDE, HOUSE.z, 0);
  steps(two.room, two.ps, 2, (j, i) => input({ swap: j === 0 && i === 1, aim: 0 }));
  assert.ok(!a.sim.car && a.sim.events.at(-1).kind === 'rideNoRoom', 'a car came where there is no room, or she was not told');
});

test('F takes her into her car and out; she drives it by the game alone\'s physics (the same car, the same keys: the same way); another\'s car she cannot take', () => {
  const { room, ps } = roomOf(2), [a, b] = ps, h = a.sim.hero;
  put(h, X0, Z0);
  put(b.sim.hero, X0 + 4, Z0 - 6);
  const drive = i => ({ throttle: 1, steer: i > 120 && i < 150 ? 1 : 0, handbrake: i > 170 });
  steps(room, ps, 1, (j, i) => (j ? ride(EAST)(i) : ride(EAST, drive)(i)));
  const first = { ...a.sim.car };
  for (let i = 1; i < 240; i++) steps(room, ps, 1, j => (j ? ride(EAST)(i) : ride(EAST, drive)(i)));
  const c = a.sim.car;
  assert.ok(h.inCar && h.x === c.x && h.z === c.z && c.x - X0 > 30, 'she is not at the wheel, or the car did not go');
  // (the game alone, the same car at the same place, the same pedals)
  const sim = alone();
  stand(sim, 0, 0);
  sim.cars = [];
  const twin = (sim.car = sim.addCar({ x: X0, z: Z0 + SIDE, yaw: EAST, type: RIDE.type, color: 0 }));
  Object.assign(twin, { x: first.x, z: first.z, yaw: first.yaw }); // (her look comes through the wire rounded: the very place it came at)
  stand(sim, X0, Z0, EAST);
  for (let i = 3; i < 240; i++) sim.step(input({ aim: EAST, use: i === 3, ...(i > 5 ? drive(i) : {}) }));
  assert.ok(Math.abs(twin.x - c.x) < 1e-9 && Math.abs(twin.z - c.z) < 1e-9 && Math.abs(twin.yaw - c.yaw) < 1e-9, `her car online went another way than alone: ${(twin.x - c.x).toFixed(3)}, ${(twin.z - c.z).toFixed(3)}`);
  // (she stops and gets out by its door; then she goes to the other's car: F does nothing there)
  steps(room, ps, 200, (j, i) => (j ? NO_INPUT : input({ aim: EAST, handbrake: true, use: i === 199 })));
  assert.ok(!h.inCar && Math.hypot(h.x - c.x, h.z - c.z) < 3 && !speed(c), 'she did not get out');
  const other = b.sim.car;
  put(h, other.x, other.z - SIDE);
  steps(room, ps, 4, (j, i) => (j ? NO_INPUT : input({ use: i === 3 })));
  assert.ok(a.sim.cars.some(o => o.theirs === b.id) && !h.inCar && a.sim.canUse() === null, 'the other\'s car is not in her game, or she took it');
});

test('in the game alone C brings the car that waited for her at the start: no car is made, her class stays', () => {
  const sim = alone(), cars = sim.cars.length, h = stand(sim, X0, Z0), mine = sim.cars.find(c => c.hers);
  sim.step(input({ swap: true, aim: EAST }));
  assert.ok(h.cls === 'blade' && sim.events.at(-1).kind === 'ride' && sim.cars.length === cars && Math.hypot(mine.x - h.x, mine.z - h.z) < 4, 'C did not bring her car, or made one, or changed her class');
  play(sim, 1);
  assert.equal(sim.cars.length, cars);
});

test('a car on the wire is short and comes out the same: standing, six numbers; going, twelve, with its driver\'s pedals; rolled on by its speed', () => {
  const { room, ps } = roomOf(1), sim = ps[0].sim;
  put(sim.hero, X0, Z0);
  steps(room, ps, 2, (j, i) => input({ swap: !i, aim: EAST }));
  const still = packRide(sim.car, null);
  assert.ok(still.length === 6 && JSON.stringify(still).length < 50, `a standing car is ${JSON.stringify(still).length} bytes`);
  const s = rideAt(9, still, 5);
  assert.ok(s.id === 9 && s.type === RIDE.type && s.color === sim.car.color && Math.abs(s.x - sim.car.x) < 0.01 && Math.abs(s.yaw - EAST) < 1e-3 && s.pedals === null && !s.air && !s.vx, 'a standing car is read back another');
  steps(room, ps, 90, (j, i) => input({ aim: EAST, use: !i, throttle: 1, steer: i > 60 ? -1 : 0, handbrake: i > 85 }));
  const c = sim.car, a = packRide(c, ps[0].last), r = rideAt(9, a, 3);
  assert.ok(a.length === 12 && JSON.stringify(a).length < 90, `a going car is ${JSON.stringify(a).length} bytes`);
  assert.deepEqual(r.pedals, { throttle: 1, steer: -1, handbrake: true });
  assert.ok(Math.abs(r.vx - rideAt(9, a, 0).vx) > 0.01 && Math.abs(r.steer - c.steer) < 1e-3 && r.steer < 0, 'a going car is not rolled on round its bend');
  // (where it is three steps on, the gas held: rolled on, it is there to a few centimetres)
  steps(room, ps, 3, () => input({ aim: EAST, throttle: 1, steer: -1, handbrake: true }));
  assert.ok(Math.hypot(r.x - c.x, r.z - c.z) < 0.05 && Math.abs(r.yaw - c.yaw) < 0.05, `rolled on three steps, the car is ${Math.hypot(r.x - c.x, r.z - c.z).toFixed(3)} m off where it went`);
  assert.equal(rideAt(9, a, 1e9).x, rideAt(9, a, RIDE.lead).x, 'a car is rolled on further than RIDE.lead');
});

// ---- the pages ----
// keys: the first page calls her car, gets in and drives about the runway (to and fro, turning, braking by hand
// now and then); the second stands and looks
const cruise = (me, other, t, first, link) => {
  if (!first) return input({ aim: -EAST });
  const i = link.seq, turn = Math.floor(i / 90) % 4;
  return ride(EAST, () => ({ throttle: turn === 3 ? -1 : turn === 2 ? 0 : 1, steer: turn === 0 ? 0 : 1, handbrake: i % 400 > 380 }), 30)(i);
};

test('over a fair network her page foresees her car exactly: not one correction in 20 s of driving; the other page has her car where the room had it, and her in it', () => {
  const { pages } = duel(20, { base: 40, jitter: 10 }, cruise);
  const [a, b] = pages, c = a.p.sim.car, mine = a.link.sim.car;
  assert.ok(c && a.p.sim.hero.inCar && mine && a.link.sim.hero.inCar && speed(c) > 3, 'she does not drive, in the room or on her page');
  assert.equal(a.link.stats.fixes + b.link.stats.fixes, 0, `the server put a page right ${a.link.stats.fixes + b.link.stats.fixes} times (by ${Math.max(a.link.stats.fixMax, b.link.stats.fixMax).toFixed(2)} m at most)`);
  // (the other page: her car is a car of its game, of her colour; she is at its wheel, so her model is not drawn)
  const seen = b.link.sim.cars.find(o => o.theirs === a.link.id), her = b.link.others.get(a.link.id);
  assert.ok(seen && seen.color === c.color && seen.type === c.type && !b.link.sim.car && her.view.hero.inCar, 'the other page has no car of hers, or not her at its wheel');
  const worst = Math.max(...b.rode), mean = b.rode.reduce((s, d) => s + d, 0) / b.rode.length;
  console.log(`      (her car on the other page, from where the room had it at that step: ${mean.toFixed(3)} m on the mean, ${worst.toFixed(2)} m at worst)`);
  assert.ok(b.rode.length > 1000 && mean < 0.35 && worst < 1.2, `her car is off where the room had it: ${mean.toFixed(2)} m on the mean, ${worst.toFixed(2)} m at worst`);
});

// keys: both call their cars, get in and drive at each other along the runway; after `rest` ms they stand on the brake
const joust = rest => (me, other, t, first, link) => ride(first ? EAST : -EAST, () => (t < rest ? { throttle: 1 } : { handbrake: true }), 30)(link.seq);
// (face to face, 80 m apart, each car coming on the same line: by her right)
const lists = (A, B) => (put(A, X0, Z0), put(B, X0 + 80, Z0 + 2 * SIDE, -EAST));
// the first drives a truck: said to her game at both ends, as the room would say it
const truck = c => c.hz === 60 && (c.p.sim.garage.type = c.link.sim.garage.type = 'truck');

test('two players\' cars crash head-on: in the room each is pushed by its weight (the sport car is thrown back, the truck barely slowed: their changes of speed as their weights), and neither goes through the other', () => {
  const { room, ps } = roomOf(2), [a, b] = ps;
  a.sim.garage.type = 'truck';
  lists(a.sim.hero, b.sim.hero);
  let before = null, after = null, least = Infinity;
  for (let i = 0; i < 400 && !after; i++) {
    const was = a.sim.car && b.sim.car && { a: a.sim.car.vx, b: b.sim.car.vx };
    steps(room, ps, 1, j => ride(j ? -EAST : EAST, () => ({ throttle: 1 }))(i));
    if (was && a.sim.car.vx < was.a - 1) (before = was), (after = { a: a.sim.car.vx, b: b.sim.car.vx });
  }
  assert.ok(before && before.a > 10 && before.b < -15, 'the two cars did not meet at speed');
  const da = after.a - before.a, db = after.b - before.b;
  assert.ok(da < 0 && db > 0 && after.b > 0 && Math.abs(db / -da - MASS.truck / MASS.sport) < 0.3, `the blow is not shared by their weights: the truck ${da.toFixed(1)} m/s, the sport car ${db.toFixed(1)} m/s`);
  // (they go on pressing the gas into each other for 3 s: never one inside the other)
  for (let i = 0; i < 180; i++) {
    steps(room, ps, 1, () => input({ throttle: 1 }));
    least = Math.min(least, b.sim.car.x - a.sim.car.x);
  }
  const len = (a.sim.garage.type === 'truck' ? 1 : 0) + 4; // (two half lengths, less what a circle's round nose gives)
  assert.ok(least > len - 1.5, `the cars went into each other: their middles ${least.toFixed(2)} m apart`);
});

test('over a network the crash is the same on both pages as in the room: each page foresaw its own car\'s share (put right by little, if at all), and both end where the room has them', () => {
  const { pages } = duel(8, { base: 40, jitter: 10 }, joust(5000), 7, truck, undefined, lists);
  const [a, b] = pages;
  for (const c of pages) {
    const room = c.p.sim.car, page = c.link.sim.car, off = Math.hypot(room.x - page.x, room.z - page.z);
    assert.ok(off < 0.01 && speed(room) < 1e-6, `a page's car stays ${off.toFixed(2)} m off the room's, or still goes`);
  }
  // (they met: the truck is past the middle of the lists, the sport car was thrown back from it)
  const A = a.p.sim.car, B = b.p.sim.car;
  assert.ok(A.type === 'truck' && B.x - A.x > 3 && B.x - A.x < 40 && A.x > X0 + 25, `they did not meet: the truck at ${(A.x - X0).toFixed(1)} m, the sport car at ${(B.x - X0).toFixed(1)} m`);
  // (each page has the other's car where the other's game has it)
  for (const [c, o] of [[a, b], [b, a]]) {
    const seen = c.link.sim.cars.find(q => q.theirs === o.link.id), off = Math.hypot(seen.x - o.p.sim.car.x, seen.z - o.p.sim.car.z);
    assert.ok(off < 0.05, `a page has the other's car ${off.toFixed(2)} m off`);
  }
  const fixes = a.link.stats.fixes + b.link.stats.fixes, most = Math.max(a.link.stats.fixMax, b.link.stats.fixMax);
  console.log(`      (a head-on crash at 40 ms: the pages put right ${fixes} times, by ${most.toFixed(2)} m at most)`);
  assert.ok(fixes <= 6 && most < 0.5, `the pages were put right ${fixes} times, by ${most.toFixed(2)} m at most`);
  // (a bad network: more, but still by little)
  const bad = duel(8, { base: 120, jitter: 60, stall: 0.02 }, joust(5000), 7, truck, undefined, lists);
  const n = bad.pages[0].link.stats.fixes + bad.pages[1].link.stats.fixes, m = Math.max(...bad.pages.map(c => c.link.stats.fixMax));
  console.log(`      (the same over 120 ms with stalls: ${n} times, by ${m.toFixed(2)} m at most)`);
  assert.ok(n < 40 && m < 3, `over a bad network the pages were put right ${n} times, by ${m.toFixed(2)} m at most`);
});

test('the same keys over the same network give the same crash (seeded, no clock)', () => {
  const game = () => {
    const { pages } = duel(6, { base: 80, jitter: 40, stall: 0.03 }, joust(4000), 11, truck, undefined, lists);
    return JSON.stringify(pages.map(c => [c.p.sim.car, c.p.sim.hero, c.link.sim.car, c.link.sim.cars, c.link.stats]));
  };
  assert.equal(game(), game());
});

test('a car hits a player on foot: she is hurt by its speed (a player\'s share: PVP.dmg), once in a while, told to both pages as a blow; she is not left inside the car; one just risen is not hurt', () => {
  const { room, ps, got } = roomOf(2), [a, b] = ps, B = b.sim.hero;
  ps.forEach(p => (pvpOf(p.sim).on = true)); // (a car hurts a player only if both have PvP on: online-test.js)
  put(a.sim.hero, X0, Z0 - SIDE);
  put(B, X0 + 40, Z0);
  let v = 0;
  for (let i = 0; i < 300 && B.hp === b.sim.loot.hpMax; i++) (v = a.sim.car ? speed(a.sim.car) : 0), steps(room, ps, 1, j => (j ? NO_INPUT : ride(EAST, () => ({ throttle: 1 }))(i)));
  const took = b.sim.loot.hpMax - B.hp, want = v * FIGHT.runOver.dmg * PVP.dmg;
  assert.ok(v > 10 && took > want * 0.9 && took < want * 1.1, `at ${v.toFixed(1)} m/s she took ${took.toFixed(0)}, not ~${want.toFixed(0)}`);
  steps(room, ps, 3);
  const hit = got[1].filter(m => m.t === 's').flatMap(m => m.hits).find(x => x.kind === 'car');
  assert.ok(hit && hit.who === a.id && a.sim.monsters.hits.some(x => x.kind === 'car'), 'the blow was not told to the pages');
  // (the car goes on over where she stood: she is pushed out of it, and not hurt again at once)
  steps(room, ps, 20, j => (j ? NO_INPUT : input({ throttle: 1 })));
  assert.ok(carCircles(a.sim.car).every(k => Math.hypot(k.x - B.x, k.z - B.z) > k.r) && b.sim.loot.hpMax - B.hp === took, 'she is left inside the car, or was hurt twice by one blow');
  // (a creature of the room in its way is hurt too: the room's own, one for everybody)
  const wolf = room.herd.add('wolf', a.sim.car.x + 25, a.sim.car.z, { home: { x: a.sim.car.x + 25, z: a.sim.car.z } }), whole = wolf.hp;
  steps(room, ps, 90, j => (j ? NO_INPUT : input({ throttle: 1 })));
  assert.ok(wolf.hp < whole, 'the wolf in the car\'s way was not hurt');
  // (one just come is safe: the car goes through her place and takes nothing)
  const safe = roomOf(2), [c, d] = safe.ps;
  put(c.sim.hero, X0, Z0 - SIDE);
  put(d.sim.hero, X0 + 40, Z0);
  d.sim.hero.safe = FIGHT.safe;
  steps(safe.room, safe.ps, 300, (j, i) => (j ? NO_INPUT : ride(EAST, () => ({ throttle: 1 }))(i)));
  assert.ok(c.sim.car.x > X0 + 60 && d.sim.hero.hp === d.sim.loot.hpMax, 'one who is safe was hurt by a car');
});

test('a car standing with nobody in it is pushed by another player\'s car, in its owner\'s game (her page foresees it); pushed, it stops by its handbrake', () => {
  const { room, ps } = roomOf(2), [a, b] = ps;
  put(a.sim.hero, X0, Z0 - SIDE);
  put(b.sim.hero, X0 + 40, Z0 + SIDE, -EAST); // (her car comes by her right: on the way of the first one's)
  steps(room, ps, 4, (j, i) => (j ? input({ swap: i === 0, aim: -EAST }) : NO_INPUT));
  const parked = b.sim.car, at = parked.x;
  assert.ok(Math.abs(parked.z - Z0) < 1.5, 'the place is not what it is taken for: her car on the other\'s way');
  steps(room, ps, 200, (j, i) => (j ? NO_INPUT : ride(EAST, () => ({ throttle: i < 120 ? 1 : 0, handbrake: i >= 120 }))(i)));
  assert.ok(parked.x > at + 1 && a.sim.car.x < parked.x, `the standing car was not pushed: ${(parked.x - at).toFixed(2)} m`);
  steps(room, ps, 240);
  assert.ok(speed(parked) < 1e-6 && speed(a.sim.car) < 1e-6, 'the cars did not come to rest');
});

test('a full room (NET.players) all at the wheel, driving round each other and crashing: a step takes well under a step\'s time, a snapshot stays small', () => {
  const { room, ps, got } = roomOf(NET.players);
  ps.forEach((p, i) => put(p.sim.hero, X0 + 10 + (i % 4) * 9, Z0 - 14 + Math.floor(i / 4) * 9, (i * Math.PI) / 2));
  const keys = (j, i) => ride((j * Math.PI) / 2, () => ({ throttle: (i + j * 40) % 300 < 240 ? 1 : -1, steer: (i + j * 70) % 200 < 100 ? 1 : -1, handbrake: (i + j * 30) % 500 > 470 }))(i);
  steps(room, ps, 120, keys);
  assert.ok(ps.every(p => p.sim.hero.inCar && p.sim.cars.length === NET.players), 'not everybody is at the wheel, with everybody else\'s car in her game');
  got.forEach(list => (list.length = 0));
  let met = 0;
  for (const p of ps) {
    const told = p.sim.garage.met.bind(p.sim.garage);
    p.sim.garage.met = (x, y) => (met++, told(x, y));
  }
  const t0 = performance.now();
  for (let i = 120; i < 720; i++) steps(room, ps, 1, j => keys(j, i));
  const ms = (performance.now() - t0) / 600, snaps = got.flat().filter(m => m.t === 's');
  const size = snaps.reduce((s, m) => s + JSON.stringify(m).length, 0) / snaps.length, cars = snaps.reduce((s, m) => s + JSON.stringify([m.me.ride, m.them.map(o => o.car)]).length, 0) / snaps.length;
  console.log(`      (a step of ${NET.players} players all driving, ${met} blows between their cars in 10 s: ${ms.toFixed(2)} ms; a snapshot: ${size.toFixed(0)} bytes, ${cars.toFixed(0)} of them the cars)`);
  assert.ok(met > 20 && ms < 4 && cars < 2500, `a step takes ${ms.toFixed(2)} ms, the cars of a snapshot ${cars.toFixed(0)} bytes, ${met} blows`);
});

run();
