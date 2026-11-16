// The day's clock (shared/daytime.js, client/day-clock.js):  node tools/daytime-test.js
// The hour comes from a count of steps and from nothing else: the same step gives the same hour at both ends (the
// room and every page in it), a whole day goes round in DAYTIME.cycle s of steps, and the night is the shorter part.
// What the picture makes of an hour is for the eyes: tools/headless/daynight-shots.mjs.
import assert from 'node:assert/strict';
import { TICK, DAYTIME } from '../shared/config/core.js';
import { hourAt, stepOf, phaseOf, hourOfPhase } from '../shared/daytime.js';
import { DayClock, DEV } from '../client/day-clock.js';
import { test, run } from './lib/creatures.js';
import { roomOf, steps } from './lib/online.js';

const DAY = DAYTIME.cycle / TICK; // steps a whole day
const same = (a, b, eps = 1e-9) => {
  const d = (((a - b) % 24) + 24) % 24; // (two hours on the clock's round)
  return Math.min(d, 24 - d) < eps;
};

test('the same step gives the same hour, every time and from any beginning; a day later the same again', () => {
  const at = [0, 1, 59.5, 777, 12345, 86400, 1e7 + 0.25, 3e8];
  const first = at.map(hourAt), again = at.map(hourAt);
  assert.deepEqual(first, again, 'one step gave two hours');
  for (const s of at) assert.ok(same(hourAt(s), hourAt(s + DAY), 1e-6), `the step ${s} and a day later show ${hourAt(s)} and ${hourAt(s + DAY)}`);
  assert.ok(Math.abs(hourAt(0) - DAYTIME.start) < 1e-9, `the clock does not begin at ${DAYTIME.start} h`);
  for (const h of [0, 5.5, 6, 12, 15.3, 18.5, 20.5, 21, 23.9]) assert.ok(same(hourAt(stepOf(h)), h, 1e-6), `the step of ${h} h shows ${hourAt(stepOf(h))}`);
  for (let p = -1; p < 2; p += 0.01) {
    const d = (((phaseOf(hourOfPhase(p)) - p) % 1) + 1) % 1;
    assert.ok(Math.min(d, 1 - d) < 1e-9, `the hour and its place in the day do not answer each other at ${p}`);
  }
});

test('the clock goes forward all the time, a day in DAYTIME.cycle s, the night shorter than the day', () => {
  let was = hourAt(0), round = 0;
  for (let s = 1; s <= DAY; s += 7) {
    const h = hourAt(s), d = (h - was + 24) % 24;
    assert.ok(d > 0 && d < 1, `from the step ${s - 7} to ${s} the clock went ${d} h`);
    round += d;
    was = h;
  }
  assert.ok(Math.abs(round + ((hourAt(DAY) - was + 24) % 24) - 24) < 1e-6, 'a cycle is not one whole day');
  const night = (stepOf(DAYTIME.dawn) - stepOf(DAYTIME.dusk) + DAY) % DAY, light = DAY - night;
  assert.ok(night < light && Math.abs(light / DAY - DAYTIME.day) < 1e-9, `the night lasts ${((night * TICK) / 60).toFixed(1)} min, the day ${((light * TICK) / 60).toFixed(1)}`);
  console.log(`      a day ${(DAYTIME.cycle / 60).toFixed(0)} min: from ${DAYTIME.dawn} to ${DAYTIME.dusk} h ${((light * TICK) / 60).toFixed(1)} min, the night ${((night * TICK) / 60).toFixed(1)} min`);
});

test('online every player sees the hour of the room\'s step: two who came at different moments see the same hour', () => {
  const { room, ps, got } = roomOf(1);
  steps(room, ps, 300);
  const late = [];
  ps.push(room.join(m => late.push(JSON.parse(JSON.stringify(m)))));
  steps(room, ps, 120);
  const last = msgs => msgs.filter(m => m.t === 's').at(-1);
  const a = last(got[0]), b = last(late);
  assert.ok(a && b && a.k === b.k && a.k === room.tick, 'the two were not sent the room\'s step');
  assert.equal(hourAt(a.k), hourAt(b.k));
  assert.notEqual(ps[0].sim.tick, ps[1].sim.tick, 'the two games have stepped alike: the test proves nothing');
  assert.ok(!same(hourAt(ps[0].sim.tick), hourAt(ps[1].sim.tick), 1e-6), 'the games\' own steps would give one hour too: the test proves nothing');
});

test('the page\'s clock: the shared hour, or the address\'s (?time=), and the developer\'s key moves only her picture on', () => {
  const on = new DayClock(true, ''), fixed = new DayClock(true, '?look=high&time=21.5'), low = new DayClock(false, '?time=21.5');
  for (const s of [0, 1000.5, 99999]) assert.equal(on.hour(s), hourAt(s));
  assert.ok(fixed.hour(0) === 21.5 && fixed.hour(5e5) === 21.5, 'the address\'s hour does not stand');
  assert.ok(new DayClock(true, '?time=25').hour(0) === 1 && new DayClock(true, '?time=noon').fixed === null, 'a wrong hour in the address is not taken as it should be');
  assert.ok(low.fixed === null && !low.on, 'the look whose day stands takes the address\'s hour');
  assert.equal(on.key(DEV.key, 0), '', 'a player who is not the developer moved the day');
  on.dev = low.dev = true;
  assert.equal(low.key(DEV.key, 0), '', 'the developer moved the day of a look whose day stands');
  const said = on.key(DEV.key, stepOf(18));
  assert.ok(same(on.hour(stepOf(18)), 18 + DEV.step, 1e-6) && said === 'Время суток: 19:00', `the developer's key: ${said}`);
  assert.equal(on.key('KeyW', 0), '');
});

run();
