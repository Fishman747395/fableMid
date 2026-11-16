// The checks of the lower floors of Warsaw's towers (shared/floors.js), run in Node with no browser:
//   node tools/floors-test.js
// OpenStreetMap draws a tower by its pieces; where they do not reach the ground the tower hung in the air, and she
// walked under it. The map the game is built from has them on the ground: drawn there (the page reads the same map)
// and a wall there (the Sim's). No luck: the map is the same every time.
import assert from 'node:assert/strict';
import { FLOORS, HERO } from '../shared/config/core.js';
import { floorsOf } from '../shared/floors.js';
import { floorAt } from '../shared/map.js';
import { W, test, input, play, alone, stand, flat, run } from './lib/creatures.js';

const CITY = W.home.city, D = CITY.map, F = floorsOf(D);
const inside = (rings, x, y) => {
  let hit = false;
  for (const r of rings)
    for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2)
      if (r[i + 1] > y !== r[j + 1] > y && x < r[i] + ((y - r[i + 1]) / (r[j + 1] - r[i + 1])) * (r[j] - r[i])) hit = !hit;
  return hit;
};
// a point well inside a house (dm): the middle of its longest run along the row through its box's middle
const heart = b => {
  const r0 = b[3];
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 1; i < r0.length; i += 2) (y0 = Math.min(y0, r0[i])), (y1 = Math.max(y1, r0[i]));
  const y = (y0 + y1) / 2 + 0.5, xs = [];
  for (const r of b.slice(3)) for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y) xs.push(r[i] + ((y - r[i + 1]) / (r[j + 1] - r[i + 1])) * (r[j] - r[i]));
  xs.sort((p, q) => p - q);
  let best = 0;
  for (let k = 2; k + 1 < xs.length; k += 2) if (xs[k + 1] - xs[k] > xs[best + 1] - xs[best]) best = k;
  return { x: (xs[best] + xs[best + 1]) / 2, y, w: (xs[best + 1] - xs[best]) / 10 };
};
const toWorld = p => ({ x: CITY.x + p.x / 10, z: CITY.z - p.y / 10 });
// the highest roof of another house under a point (dm) that is lower than `base`; 0: the ground
const roofUnder = (x, y, base, but) => D.b.reduce((top, q, j) => (j !== but && q[1] < base && q[0] > top && inside(q.slice(3), x, y) ? q[0] : top), 0);
// the InterContinental: the hotel's tower west of the Palace of Culture, by its place in OpenStreetMap (its glass
// pieces stand round local (11, -847)); its pieces: every house whose heart lies within 30 m of that
const HOTEL = D.b.map((b, i) => ({ b, i, p: heart(b) })).filter(q => Math.hypot(q.p.x / 10 - 11, q.p.y / 10 + 847) < 30);

test('the hotel the test is played at is what it is taken for: a glass tower of several pieces over 150 m high, some of them carried down by the pass', () => {
  assert.ok(HOTEL.length >= 4 && Math.max(...HOTEL.map(q => q.b[0])) > 1500, `${HOTEL.length} pieces, the highest ${Math.max(...HOTEL.map(q => q.b[0])) / 10} m`);
  assert.ok(HOTEL.filter(q => F.filled.includes(q.i)).length >= 2, 'none of its pieces was carried down');
  assert.ok(F.filled.length > 150 && F.street.length > 10, `${F.filled.length} carried down, ${F.street.length} left over a street`);
});

test('no tall piece hangs over open ground: every raised house of Warsaw rests on a house under it, but the slabs, the canopies and the passages over a street', () => {
  const kept = new Set([...F.thin, ...F.canopy, ...F.street]), hang = [];
  D.b.forEach((b, i) => {
    if (b[1] < FLOORS.min * 10 || kept.has(i)) return;
    const p = heart(b);
    if (roofUnder(p.x, p.y, b[1], i) < b[1] - FLOORS.gap * 10) hang.push(`${i} at (${Math.round(p.x / 10)}, ${Math.round(p.y / 10)}) from ${b[1] / 10} m`);
  });
  // (a house that rests by half of itself and more may have its heart past the roof it rests on: a tower's overhang)
  console.log(`      (${F.filled.length} carried down, ${F.rests} rest, left in the air: ${F.thin.length} slabs, ${F.canopy.length} canopies, ${F.street.length} over a street; ${hang.length} rest with their heart past the roof under them)`);
  assert.ok(hang.length < 25, `${hang.length} hang with nothing under their heart: ${hang.slice(0, 8).join('; ')}`);
  for (const i of F.filled) assert.ok(D.b[i][2] === 1 && D.b[i][1] < D.b[i][0], `house ${i} carried down is no wall, or has no height`);
  for (const i of kept) assert.ok(D.b[i][1] >= FLOORS.min * 10, `house ${i} left in the air is on the ground`);
});

test('the InterContinental stands on the ground: its lowest pieces start at it, the others rest on them; it is a wall from the ground up, and she does not walk into it', () => {
  const low = HOTEL.filter(q => q.b[1] === 0);
  assert.ok(low.length >= 2 && low.some(q => q.b[0] > 800), 'no tall piece of it starts at the ground');
  for (const q of HOTEL) assert.ok(q.b[1] === 0 || roofUnder(q.p.x, q.p.y, q.b[1] + 1, q.i) >= q.b[1] - FLOORS.gap * 10, `its piece ${q.i} hangs from ${q.b[1] / 10} m`);
  const big = low.sort((a, b) => b.p.w - a.p.w)[0], at = toWorld(big.p);
  assert.ok(W.col.blocked(at.x, at.z), 'no wall at its heart');
  // she runs at it from the east, from free ground, and stays out
  let x = at.x;
  while (W.col.blocked(x, at.z)) x += 1;
  const sim = alone(), h = sim.hero;
  stand(sim, x + 6, at.z);
  assert.ok(!W.col.blocked(h.x, h.z), 'she does not start on free ground');
  play(sim, 4, () => (assert.ok(!W.col.blocked(h.x, h.z), 'she is in the hotel'), input({ mx: -1, mz: 0, run: true })));
  assert.ok(h.x > x - HERO.r - 0.5 && flat(h, { x: x + 6, z: at.z }) > 3, `she ran to ${(h.x - x).toFixed(1)} m of its wall`);
  assert.ok(Math.abs(h.y - floorAt(W, h.x, h.z, h.y)) < 1e-6, 'she is not on the ground before it');
});

test('a passage over a street stays one: a house left in the air over a street is no wall, and no street of the traffic runs into a house carried down (but where a street ends at its door)', () => {
  // no wall where a piece left over a street has nothing else under it
  let open = 0;
  for (const i of F.street) {
    const b = D.b[i], p = heart(b), at = toWorld(p);
    assert.ok(b[2] === 0, `house ${i} over a street is a wall`);
    if (!D.b.some((q, j) => j !== i && q[2] && inside(q.slice(3), p.x, p.y)) && !W.col.blocked(at.x, at.z)) open++;
  }
  assert.ok(open > F.street.length / 2, `under ${open} of ${F.street.length} one passes`);
  const filled = F.filled.map(i => D.b[i]);
  let shut = 0;
  for (const rd of W.roads) {
    if (rd.real !== CITY.id) continue;
    rd.pts.forEach((p, k) => {
      if (rd.deck[k] || k === 0 || k === rd.pts.length - 1 || !W.col.blocked(p[0], p[1])) return;
      const lx = (p[0] - CITY.x) * 10, ly = (CITY.z - p[1]) * 10;
      if (filled.some(b => inside(b.slice(3), lx, ly))) shut++;
    });
  }
  assert.equal(shut, 0, `${shut} points of the streets are in a house carried down`);
});

test('the game\'s places in Warsaw are in no house carried down: where she starts, her car, the show, the packs, the parked cars', () => {
  const free = (p, what) => assert.ok(!W.col.blocked(p.x, p.z), `${what} at (${p.x.toFixed(0)}, ${p.z.toFixed(0)}) is in a wall`);
  free(W.home.start, 'the start');
  free(W.home.car, 'her car');
  W.home.packs.forEach(p => free(p, 'a pack'));
  W.home.cars.forEach(c => free(c, 'a parked car'));
});

run();
