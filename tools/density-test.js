// The density measure (tools/lib/density.js: the road map's stage 2) on small maps made by hand, where the answer is
// known: a thing on open land, a wall to go round, water and a cliff she never stands on, a land she never reaches.
//   node tools/density-test.js
import assert from 'node:assert/strict';
import { density } from './lib/density.js';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const O = { half: 200, cell: 2, slope: 1, run: 10, most: 120 };
// a map: flat dry land unless told otherwise: ground(x, z), water(x, z), wall(x, z)
const map = ({ ground = () => 0, water = () => -1, wall = () => false } = {}) => ({ groundAt: ground, waterAt: water, col: { blocked: (x, z) => wall(x, z) } });
const secsAt = (D, x, z) => D.secs[Math.floor((z + D.half) / D.cell) * D.n + Math.floor((x + D.half) / D.cell)];
const reached = (D, x, z) => D.reach[Math.floor((z + D.half) / D.cell) * D.n + Math.floor((x + D.half) / D.cell)] === 1;

test('on open land the seconds are the way in a straight line at her run, from the edge of the thing', () => {
  const D = density(map(), [{ x: 0, z: 0, r: 10 }], { x: 0, z: 0 }, O);
  const s = secsAt(D, 110, 0);
  assert.ok(Math.abs(s - 10) < 0.6, `100 m from the thing's edge she runs ${s.toFixed(2)} s (10 at 10 m/s)`);
  assert.equal(secsAt(D, 5, 0), 0, 'inside the thing it is 0 s away');
});

test('a wall is gone round: behind it the way is longer than the straight line', () => {
  // a wall along x = 50, from z = -100 to 100: from (100, 0) the way runs round its end
  const wall = (x, z) => Math.abs(x - 50) < 2 && Math.abs(z) < 100;
  const D = density(map({ wall }), [{ x: 0, z: 0, r: 4 }], { x: 0, z: 0 }, O);
  const s = secsAt(D, 100, 0), straight = (100 - 4) / 10, round = (2 * Math.hypot(50, 100) - 4) / 10;
  assert.ok(s > straight * 1.8 && s < round * 1.15, `behind the wall ${s.toFixed(1)} s (straight ${straight.toFixed(1)}, round its end ${round.toFixed(1)})`);
});

test('water and a cliff are no way: a land behind them is not reached, and a far thing is no thing (Infinity)', () => {
  // water across the map at x > 100; a cliff (a 30 m step) at z > 100
  const water = x => (x > 100 ? 5 : -1), ground = (x, z) => (z > 100 ? 30 : 0);
  const D = density(map({ water, ground }), [{ x: 0, z: 0, r: 4 }], { x: 0, z: 0 }, O);
  assert.ok(reached(D, 50, 50) && !reached(D, 150, 0) && !reached(D, 0, 150), 'the dry low land is reached, the water and the land over the cliff are not');
  const far = density(map(), [{ x: -190, z: -190, r: 2 }], { x: 0, z: 0 }, { ...O, most: 10 });
  assert.equal(secsAt(far, 190, 190), Infinity, 'past `most` seconds nothing is counted');
});

test('a gentle slope is run up; the same map gives the same numbers', () => {
  const ground = x => x * 0.5;
  const a = density(map({ ground }), [{ x: 0, z: 0, r: 4 }], { x: 0, z: 0 }, O), b = density(map({ ground }), [{ x: 0, z: 0, r: 4 }], { x: 0, z: 0 }, O);
  assert.ok(reached(a, 150, 0), 'a slope of 1 in 2 is run up');
  assert.deepEqual([...a.secs.slice(0, 5000)], [...b.secs.slice(0, 5000)], 'two measures of one map differ');
});

let failed = 0;
for (const t of tests) {
  try {
    t.fn();
    console.log('  ok  ' + t.name);
  } catch (e) {
    failed++;
    console.log('FAIL  ' + t.name + '\n      ' + e.message);
  }
}
console.log(failed ? `\n${failed} of ${tests.length} failed` : `\nall ${tests.length} passed`);
if (failed) process.exitCode = 1;
