// Warsaw's places (shared/world/warsaw-places.js, made by tools/real-city/osm-places.mjs from OpenStreetMap), run in Node:
//   node tools/real-city-places-test.js
// Every shop, café, bank… OpenStreetMap has in the map's square, each sign on the wall of a house with the street before
// it (not on the wall two houses share), the chains named the game's way and drawn in their own colours.
import assert from 'node:assert/strict';
import { WARSAW_MAP as M } from '../shared/world/warsaw-data.js';
import { WARSAW_PLACES as P } from '../shared/world/warsaw-places.js';
import { BRANDS } from './real-city/brands.mjs';

const CELL = 20, grid = new Map(), key = (i, j) => i * 100000 + j;
const inRing = (ring, x, y) => {
  let c = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i] / 10, yi = ring[i + 1] / 10, xj = ring[j] / 10, yj = ring[j + 1] / 10;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
for (const b of M.b) {
  if (!b[2]) continue;
  const r = b[3];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < r.length; i += 2) (x0 = Math.min(x0, r[i] / 10)), (x1 = Math.max(x1, r[i] / 10)), (y0 = Math.min(y0, r[i + 1] / 10)), (y1 = Math.max(y1, r[i + 1] / 10));
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) (grid.get(key(i, j)) || grid.set(key(i, j), []).get(key(i, j))).push(b);
}
const inHouse = (x, y) => (grid.get(key(Math.floor(x / CELL), Math.floor(y / CELL))) || []).some(b => inRing(b[3], x, y) && !b.slice(4).some(r => inRing(r, x, y)));

const L = P.places, names = L.map(p => p[4]);
assert.ok(L.length > 7000, `${L.length} places: not OpenStreetMap's all`);
assert.ok(L.every(p => p.length >= 5 && Number.isInteger(p[0]) && Number.isInteger(p[1]) && Math.abs(p[0]) < M.half * 10 && Math.abs(p[1]) < M.half * 10 && M.placeKinds[p[3]] && typeof p[4] === 'string' && p[4]), 'a place of no form, or out of the square');
// (a chain is never by its real name: the game's, in the colours of its board)
const real = Object.keys(BRANDS).filter(k => names.includes(k));
assert.deepEqual(real, [], `chains by their real names: ${real.join(', ')}`);
assert.ok(names.filter(n => n === 'Rzabka').length > 150, 'Warsaw has not its Rzabkas');
assert.ok(L.filter(p => p.length > 5).every(p => P.brands[p[5]] && /^#[0-9a-f]{6}$/i.test(P.brands[p[5]].board) && Object.values(BRANDS).some(b => b.name === p[4] && b.board === P.brands[p[5]].board)), 'a chain\'s sign is not in its colours');
// (each on a wall with the street before it: a house behind it, none 1.5 m before it; a few in gaps of centimetres between two houses' outlines may stand)
const blind = L.filter(p => {
  const a = (p[2] * Math.PI) / 180, x = p[0] / 10, y = p[1] / 10;
  return inHouse(x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.5);
});
assert.ok(blind.length < L.length * 0.005, `${blind.length} signs face into a house (on a wall two houses share)`);
// the shop fronts under the signs (client/real-city-fronts.js): one width a place, only a shop's, a café's, a chemist's, a
// bank's, from 1.8 to 5 m; and no two of one wall cover each other
const FRONTED = ['shop', 'eat', 'health', 'bank'], wide = P.wide;
assert.equal(wide.length, L.length, 'a width for every place');
assert.ok(wide.every((w, i) => w === 0 || (Number.isInteger(w) && w >= 18 && w <= 50 && FRONTED.includes(M.placeKinds[L[i][3]]))), 'a front of no form, or of a place that has none');
assert.ok(wide.filter(Boolean).length > 3000, `${wide.filter(Boolean).length} fronts: too few`);
const cell = new Map();
L.forEach((p, i) => wide[i] && (cell.get(key(Math.floor(p[0] / 100), Math.floor(p[1] / 100))) || cell.set(key(Math.floor(p[0] / 100), Math.floor(p[1] / 100)), []).get(key(Math.floor(p[0] / 100), Math.floor(p[1] / 100)))).push(i));
let over = 0;
L.forEach((p, i) => {
  if (!wide[i]) return;
  const a = (p[2] * Math.PI) / 180, tx = -Math.sin(a), ty = Math.cos(a);
  for (let ci = Math.floor(p[0] / 100) - 1; ci <= Math.floor(p[0] / 100) + 1; ci++)
    for (let cj = Math.floor(p[1] / 100) - 1; cj <= Math.floor(p[1] / 100) + 1; cj++)
      for (const j of cell.get(key(ci, cj)) || []) {
        const q = L[j], dx = (q[0] - p[0]) / 10, dy = (q[1] - p[1]) / 10;
        if (j <= i || Math.abs(q[2] - p[2]) > 1 || Math.abs(dx * ty - dy * tx) > 0.3) continue; // (another wall)
        if (Math.abs(dx * tx + dy * ty) < (wide[i] + wide[j]) / 20 - 0.15) over++;
      }
});
assert.equal(over, 0, `${over} fronts cover the next one on their wall`);
console.log(`  ok  Warsaw's places: ${wide.filter(Boolean).length} of them have a shop front, none covering another`);
console.log(`  ok  Warsaw's places: ${L.length} signs, ${names.filter(n => n === 'Rzabka').length} Rzabkas among ${P.brands.length} chains, ${blind.length} in a gap between two houses`);
