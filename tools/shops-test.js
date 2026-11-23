// The shops one goes into in Warsaw (shared/shops.js, the room under the city: shared/world/shop-room.js, its layout
// config/shop-room.js; what is under the land: shared/under.js), run in Node with no browser:
//   node tools/shops-test.js ["a part of a test's name"]
// No luck: the map is the same every time, the doors are taken in their order.
import assert from 'node:assert/strict';
import { SHOP_ROOM as R } from '../shared/config/shop-room.js';
import { HERO } from '../shared/config/core.js';
import { isFree } from '../shared/map.js';
import { W, test, run, input, play, alone, stand, flat } from './lib/creatures.js';

const S = W.shopRoom, D = W.shopDoors, F = input({ use: true });
const inRoom = h => Math.abs(h.y - S.y) < 0.05 && h.x > S.x - S.w / 2 && h.x < S.x + S.w / 2 && h.z > S.z && h.z < S.z + S.d;
// she stands at a street door, presses F once and lets go
const goIn = (sim, d) => (stand(sim, d.x, d.z, d.yaw), sim.step(F), play(sim, 0.1));

test('every Rzabka with a front has a door on the street, clear of the walls, a step out of its own wall', () => {
  assert.ok(D.length > 150, `${D.length} doors`);
  const shut = D.filter(d => !isFree(W, d.x, d.z, HERO.r, d.y));
  assert.ok(shut.length === 0, `${shut.length} doors stand in a wall: ${shut.slice(0, 3).map(d => `${d.x.toFixed(0)},${d.z.toFixed(0)}`).join(' ')}`);
  assert.ok(D.every(d => d.name === R.chain && Number.isFinite(d.y) && Math.abs(d.y - W.surfaceAt(d.x, d.z)) < 1.5), 'a door off the street');
});

test('the room is under the land: in it she stands on its floor, not on the street over it, and the land\'s slope is not hers', () => {
  assert.ok(W.surfaceAt(S.in.x, S.in.z) - S.y > R.h + 5, 'the room is not deep under the street');
  assert.ok(W.underAt(S.in.x, S.in.z, S.y + 1), 'its middle is not under the land');
  assert.equal(W.underAt(S.in.x, S.in.z, W.surfaceAt(S.in.x, S.in.z) + 1), null, 'the street over it is under the land');
  assert.equal(W.standAt(S.in.x, S.in.z, S.y + 0.4), S.y);
  assert.ok(Math.abs(W.standAt(S.in.x, S.in.z, W.surfaceAt(S.in.x, S.in.z) + 0.4) - W.surfaceAt(S.in.x, S.in.z)) < 0.01, 'the street over it is not stood on');
});

test('F at a Rzabka\'s door takes her into the room, at its glass door, looking in; F there takes her out of the same door', () => {
  const sim = alone(), h = sim.hero;
  for (const i of [0, Math.floor(D.length / 2), D.length - 1]) {
    goIn(sim, D[i]);
    assert.ok(inRoom(h), `door ${i}: she is not in the room (${h.x.toFixed(1)}, ${h.y.toFixed(1)}, ${h.z.toFixed(1)})`);
    assert.equal(sim.shops.came, i);
    assert.ok(sim.events.some(e => e.kind === 'shopIn'), 'her coming in is not told');
    assert.ok(sim.shops.near() && sim.shops.near().out, 'by the glass door F does not take her out');
    sim.step(F);
    assert.ok(flat(h, D[i]) < 0.5 && Math.abs(h.y - W.surfaceAt(h.x, h.z)) < 0.5, `door ${i}: she came out at ${h.x.toFixed(1)}, ${h.z.toFixed(1)}, not at her door`);
    assert.equal(sim.shops.came, -1);
  }
});

test('in the room she walks on its floor, its walls and its fridges hold her, a jump does not take her through its ceiling', () => {
  const sim = alone(), h = sim.hero;
  goIn(sim, D[0]);
  play(sim, 4, input({ mz: 1, run: true })); // (straight in, to the back wall: the fridges there)
  assert.ok(inRoom(h), `she walked out of the room: ${h.x.toFixed(1)}, ${h.y.toFixed(1)}, ${h.z.toFixed(1)}`);
  assert.ok(h.z < S.z + 10.3 - HERO.r + 0.05, `she walked into the fridges: z ${(h.z - S.z).toFixed(2)} into the room`);
  play(sim, 3, input({ mx: -1, run: true })); // (left, to the wall)
  assert.ok(inRoom(h) && h.x > S.x - S.w / 2, 'the left wall let her through');
  let top = h.y;
  play(sim, 1.2, i => input({ jump: i % 20 === 0 }));
  for (let i = 0; i < 60; i++) (sim.step(input({ jump: i === 0 || i === 20 })), (top = Math.max(top, h.y)));
  play(sim, 2);
  assert.ok(top + HERO.h <= S.y + R.h + 0.15, `her head went through the ceiling: ${(top + HERO.h - S.y).toFixed(2)} m over the floor`);
  // (she may land on a fridge: what stands in the room is stood on, grid.js `top`)
  assert.ok(h.y >= S.y - 0.05 && h.y + HERO.h <= S.y + R.h + 0.15 && Math.abs(h.x - S.x) < S.w / 2 && h.z > S.z && h.z < S.z + S.d, `after the jumps she is not in the room: ${h.x.toFixed(1)}, ${(h.y - S.y).toFixed(2)}, ${h.z.toFixed(1)}`);
});

test('every door leads in and back out to itself', () => {
  const sim = alone(), h = sim.hero, bad = [];
  D.forEach((d, i) => {
    goIn(sim, d);
    const inside = inRoom(h);
    sim.step(F);
    if (!inside || flat(h, d) > 0.5) bad.push(i);
  });
  assert.deepEqual(bad, [], `${bad.length} doors do not lead in and out`);
});

run();
