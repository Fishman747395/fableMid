// The dress of the beach where the game begins (shared/beach-scatter.js, config/beach.js; drawn by client/beach-dress.js):
// the same every time, all of it on the sand of the coast and out of the water, none of it where she rises, by her car,
// at the waystone, on a road, a kit or the laid ground; her car's tracks run from it to the nearest road; the signpost
// there points to Hope and to the harbour's village.
// node tools/beach-test.js ["a part of a test's name"]
import assert from 'node:assert/strict';
import { BEACH } from '../shared/config/beach.js';
import { beachScatter } from '../shared/beach-scatter.js';
import { stonesOf } from '../shared/waystones.js';
import { W, test, run, flat } from './lib/isle.js';

const D = beachScatter(W), S = W.begin, car = W.beginCar;
const all = () => [...D.grass, ...D.bits, ...D.rocks, ...D.wood].map(([x, z]) => ({ x, z }));

test('the beach is dressed round where the game begins, the same every time: grass, shells and seaweed, stones, driftwood', () => {
  assert.ok(D, 'no dress where the game begins');
  assert.equal(JSON.stringify(beachScatter(W)), JSON.stringify(D), 'the dress changed from one making to the next');
  assert.ok(D.grass.length > 300 && D.grass.length < 3000, `${D.grass.length} tufts of grass`);
  assert.ok(D.bits.length > 200 && D.bits.length < 3000, `${D.bits.length} shells, pebbles and seaweed`);
  assert.ok(D.rocks.length >= 10 && D.wood.length >= 8, `${D.rocks.length} stones, ${D.wood.length} pieces of driftwood`);
  console.log(`      (${D.grass.length} tufts, ${D.bits.length} bits, ${D.rocks.length} stones, ${D.wood.length} driftwood, tracks of ${D.track.length ? D.track[0].length : 0} pieces)`);
});

test('every piece lies on the coast\'s sand, out of the water, within reach of where the game begins', () => {
  for (const p of all()) {
    const g = W.groundAt(p.x, p.z), wet = W.waterAt(p.x, p.z);
    assert.ok(flat(p, S) <= BEACH.r + 2, `a piece ${flat(p, S).toFixed(0)} m away`);
    assert.equal(W.biomeAt(p.x, p.z), 'coast', `a piece off the beach at (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`);
    assert.ok(g - W.sea >= BEACH.bits.h0 - 1e-6 && !(wet != null && wet > g), `a piece in the water at (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`);
  }
  for (const [x, z] of D.grass) assert.ok(W.groundAt(x, z) - W.sea >= BEACH.grass.h[0] - 1e-6, 'grass on the wet sand');
});

test('nothing lies where she rises, by her car, at the waystone, on a road, a kit, the laid ground, or her car\'s tracks', () => {
  const K = BEACH.keep, stones = stonesOf(W), kits = W.kits.list.filter(k => flat(k, S) < BEACH.r + 20);
  for (const p of all()) {
    assert.ok(flat(p, S) >= K.spawn && flat(p, car) >= K.car, 'a piece where she rises or by her car');
    assert.ok(stones.every(s => flat(p, s) >= K.stone), 'a piece at the waystone');
    assert.ok(kits.every(k => flat(p, k) >= K.kit + 1.5), `a piece on a kit's thing at (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`);
    assert.ok(W.roadClear(p.x, p.z, K.road) && !W.col.blocked(p.x, p.z), 'a piece on a road or in a wall');
    assert.ok(D.track.every(r => r.every(([x, z]) => Math.hypot(x - p.x, z - p.z) >= K.track)), 'a piece on her car\'s tracks');
  }
});

test('her car\'s tracks run from where it waits to the nearest road; the signpost there points to Hope and to the harbour\'s village (by the ruined port her car stands on its quay road: no tracks, no signpost, and nothing of the beach on the paving)', () => {
  if (W.harbour) {
    assert.ok(D.track.length === 0 && D.sign === null, 'tracks or a signpost though her car stands on the port\'s road');
    assert.ok(W.harbour.paved(car.x, car.z) && W.harbour.paved(S.x, S.z), 'she or her car is off the port\'s paving');
    for (const p of all()) assert.ok(!W.harbour.paved(p.x, p.z, BEACH.keep.laid - 1e-6), `a piece of the beach on the port's paving at (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`);
    return;
  }
  assert.equal(D.track.length, 2, 'not two ruts');
  const way = W.roadNear(car.x, car.z, 250);
  for (const r of D.track) {
    assert.ok(flat({ x: r[0][0], z: r[0][1] }, car) < BEACH.track.apart, 'a rut does not begin at the car');
    const end = { x: r[r.length - 1][0], z: r[r.length - 1][1] };
    assert.ok(flat(end, way) < way.road.w / 2 + BEACH.track.every + BEACH.track.apart, `a rut ends ${flat(end, way).toFixed(1)} m from the road's middle`);
  }
  assert.ok(D.sign && flat(D.sign, way) < BEACH.sign.back + BEACH.sign.side + way.road.w, 'no signpost where the tracks meet the road');
  assert.deepEqual(D.sign.to.map(t => t.name), ['hope', 'harbour'].map(k => W.sites.find(s => s.key === k).name), 'the signpost does not point to Hope and the harbour');
  for (const t of D.sign.to) {
    const s = W.sites.find(q => q.name === t.name), at = Math.atan2(s.x - D.sign.x, s.z - D.sign.z);
    assert.ok(Math.abs(Math.atan2(Math.sin(t.yaw - at), Math.cos(t.yaw - at))) < 0.01, `its arm to ${t.name} points elsewhere`);
  }
});

await run();
