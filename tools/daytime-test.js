// The day's clock (shared/daytime.js, client/day-clock.js):  node tools/daytime-test.js
// The hour comes from a count of steps and from nothing else: the same step gives the same hour at both ends (the
// room and every page in it), a whole day goes round in DAYTIME.cycle s of steps, and the night is the shorter part.
// What the picture makes of an hour is for the eyes: tools/headless/daynight-shots.mjs.
import assert from 'node:assert/strict';
import { TICK, DAYTIME } from '../shared/config/core.js';
import { hourAt, stepOf, phaseOf, hourOfPhase } from '../shared/daytime.js';
import { DayClock, DEV } from '../client/day-clock.js';
import { test, run } from './lib/run.js';
import { roomOf, steps } from './lib/online.js';

const DAY = DAYTIME.cycle / TICK; // steps a whole day
const FULL = { ...DAYTIME, loop: null }; // (the whole day going round: the clock's own rule, under the night's loop)
const hourOf = s => hourAt(s, FULL), stepFull = h => stepOf(h, FULL);
const same = (a, b, eps = 1e-9) => {
  const d = (((a - b) % 24) + 24) % 24; // (two hours on the clock's round)
  return Math.min(d, 24 - d) < eps;
};

test('the whole day (no loop): the same step gives the same hour, every time and from any beginning; a day later the same again', () => {
  const at = [0, 1, 59.5, 777, 12345, 86400, 1e7 + 0.25, 3e8];
  const first = at.map(hourOf), again = at.map(hourOf);
  assert.deepEqual(first, again, 'one step gave two hours');
  for (const s of at) assert.ok(same(hourOf(s), hourOf(s + DAY), 1e-6), `the step ${s} and a day later show ${hourOf(s)} and ${hourOf(s + DAY)}`);
  assert.ok(Math.abs(hourOf(0) - DAYTIME.start) < 1e-9, `the clock does not begin at ${DAYTIME.start} h`);
  for (const h of [0, 5.5, 6, 12, 15.3, 18.5, 20.5, 21, 23.9]) assert.ok(same(hourOf(stepFull(h)), h, 1e-6), `the step of ${h} h shows ${hourOf(stepFull(h))}`);
  for (let p = -1; p < 2; p += 0.01) {
    const d = (((phaseOf(hourOfPhase(p, FULL), FULL) - p) % 1) + 1) % 1;
    assert.ok(Math.min(d, 1 - d) < 1e-9, `the hour and its place in the day do not answer each other at ${p}`);
  }
});

test('the whole day (no loop): the clock goes forward all the time, a day in DAYTIME.cycle s, the night shorter than the day', () => {
  let was = hourOf(0), round = 0;
  for (let s = 1; s <= DAY; s += 7) {
    const h = hourOf(s), d = (h - was + 24) % 24;
    assert.ok(d > 0 && d < 1, `from the step ${s - 7} to ${s} the clock went ${d} h`);
    round += d;
    was = h;
  }
  assert.ok(Math.abs(round + ((hourOf(DAY) - was + 24) % 24) - 24) < 1e-6, 'a cycle is not one whole day');
  const night = (stepFull(DAYTIME.dawn) - stepFull(DAYTIME.dusk) + DAY) % DAY, light = DAY - night;
  assert.ok(night < light && Math.abs(light / DAY - DAYTIME.day) < 1e-9, `the night lasts ${((night * TICK) / 60).toFixed(1)} min, the day ${((light * TICK) / 60).toFixed(1)}`);
  console.log(`      a day ${(DAYTIME.cycle / 60).toFixed(0)} min: from ${DAYTIME.dawn} to ${DAYTIME.dusk} h ${((light * TICK) / 60).toFixed(1)} min, the night ${((night * TICK) / 60).toFixed(1)} min`);
});

test('the loop (the owner: «циклируем ночь», «день от 15:30 до 20:30, примерно 1/5 всего геймплея»): from its afternoon to its evening, on through the night to its last hour and back, never the morning, never a jump; the day DAYTIME.loop.share of the time', () => {
  const L = /** @type {{day:[number, number], to:number, share:number}} */ (DAYTIME.loop), [from, eve] = L.day, to = L.to;
  const lit = h => h >= from - 1e-9 && h <= eve + 1e-9, inLoop = h => h >= from - 1e-9 || h <= to + 1e-9;
  assert.ok(same(hourAt(0), from, 1e-9), `the clock does not begin at ${from} h`);
  const end = stepOf(to), dusk = stepOf(eve);
  assert.ok(dusk > 0 && end > dusk && same(hourAt(end), to, 1e-6) && same(hourAt(2 * end), from, 1e-6), `the way to the night's end (${end} steps) and back`);
  let was = hourAt(0), most = 0, day = 0, all = 0;
  for (let s = 1; s <= 4 * end; s += 5) {
    const h = hourAt(s), d = (((h - was) % 24) + 24) % 24;
    assert.ok(inLoop(h), `the step ${s} shows ${h.toFixed(2)} h: the morning`);
    most = Math.max(most, Math.min(d, 24 - d));
    (day += lit(h) ? 1 : 0), all++;
    was = h;
  }
  assert.ok(most < 0.1, `a jump of ${most.toFixed(3)} h between two looks 5 steps apart`);
  assert.ok(Math.abs(day / all - L.share) < 0.01, `the day is ${((100 * day) / all).toFixed(1)} % of the time, not ${100 * L.share} %`);
  for (const h of [from, 18, eve, 22, 0, 3, to]) assert.ok(same(hourAt(stepOf(h)), h, 1e-6), `the step of ${h} h shows ${hourAt(stepOf(h))}`);
  assert.ok(stepOf(12) === -1 && stepOf(8) === -1, 'the morning or noon is shown in the loop');
  // (the night at the clock's own pace: the whole day's from its evening to the loop's last hour)
  assert.ok(Math.abs(end - dusk - ((stepFull(to) - stepFull(eve) + DAY) % DAY)) < 1e-6, 'the night goes at another pace than the day\'s clock');
  console.log(`      the loop: ${from} → ${eve} h in ${((dusk * TICK) / 60).toFixed(1)} min, → ${to} h in ${(((end - dusk) * TICK) / 60).toFixed(1)} min more, and back: the day ${((100 * day) / all).toFixed(0)} % of the time`);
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
  const said = on.key(DEV.key, stepOf(22));
  assert.ok(same(on.hour(stepOf(22)), 22 + DEV.step, 1e-6) && said === 'Время суток: 23:00', `the developer's key: ${said}`);
  assert.equal(on.key('KeyW', 0), '');
});

run();
