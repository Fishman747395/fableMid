// Warsaw's places (shared/world/warsaw-places.js, made by tools/real-city/osm-places.mjs from OpenStreetMap), run in Node:
//   node tools/real-city-places-test.js
// Every shop, café, bank… OpenStreetMap has in the map's square, each sign on the wall of a house with the street before
// it (not on the wall two houses share), the chains named the game's way and drawn in their own colours.
import assert from 'node:assert/strict';
import { WARSAW_MAP as M } from '../shared/world/warsaw-data.js';
import { WARSAW_PLACES as P } from '../shared/world/warsaw-places.js';
import { WARSAW_LOOK as LOOK } from '../shared/world/warsaw-look.js';
import { WARSAW_PLATES as PL } from '../shared/world/warsaw-plates.js';
import { WARSAW_PAVING as PAVE } from '../shared/world/warsaw-paving.js';
import { WARSAW_PROPS as PROPS } from '../shared/world/warsaw-props.js';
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
// bank's, from 1.8 to 8 m; and no two of one wall cover each other
const FRONTED = ['shop', 'eat', 'health', 'bank'], wide = P.wide;
assert.equal(wide.length, L.length, 'a width for every place');
assert.ok(wide.every((w, i) => w === 0 || (Number.isInteger(w) && w >= 18 && w <= 80 && FRONTED.includes(M.placeKinds[L[i][3]]))), 'a front of no form, or of a place that has none');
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
// the houses' look (shared/world/warsaw-look.js, made by tools/real-city/osm-look.mjs): of houses of the map, of a known
// form; a roof is a ridge or a dome no higher than the house
const looks = Object.entries(LOOK.bc), roofs = Object.entries(LOOK.roofs);
assert.ok(looks.length > 2000 && roofs.length > 500, `${looks.length} houses' looks, ${roofs.length} roofs: the export was not read`);
assert.ok(looks.every(([i, c]) => M.b[+i] && c.length === 4 && c.slice(0, 2).every(v => Number.isInteger(v) && v >= -1 && v <= 0xffffff) && (c[2] === 0 || c[2] === 1) && c[3] >= -1 && c[3] < LOOK.mats.length), 'a house\'s look of no form');
assert.ok(roofs.every(([i, r]) => M.b[+i] && (r[0] === 1 || r[0] === 2) && r[1] > 0 && r[1] <= M.b[+i][0] && r.slice(2).every(Number.isInteger)), 'a roof of no form, or higher than its house');
console.log(`  ok  Warsaw's houses: ${looks.length} wear their own look (${looks.filter(([, c]) => c[3] >= 0).length} by what they are made of), ${roofs.length} their own roof`);
// the plates (shared/world/warsaw-plates.js, made by tools/real-city/osm-plates.mjs): an address's names its street and
// its number; a street plate its street; each on a wall (an angle), of a known area or none
const named = (st, a) => Number.isInteger(st) && PL.names[st] && (a === -1 || PL.areas[a]);
assert.ok(PL.plates.length > 4000 && PL.streets.length > 800, `${PL.plates.length} address plates, ${PL.streets.length} street plates: the exports were not read`);
assert.ok(PL.plates.every(p => p.length === 7 && Number.isInteger(p[0]) && Number.isInteger(p[1]) && Number.isInteger(p[2]) && named(p[3], p[5]) && p[4] && (p[6] === 0 || p[6] === 1)), 'an address plate of no form');
assert.ok(PL.streets.every(p => p.length === 6 && Number.isInteger(p[2]) && named(p[3], p[4]) && (p[5] === 0 || p[5] === 1)), 'a street plate of no form');
assert.ok(PL.plates.some(p => p[6] === 1) && PL.plates.some(p => PL.names[p[3]] === 'Marszałkowska'), 'no brown plate (the Royal Route), or none on Marszałkowska');
console.log(`  ok  Warsaw's plates: ${PL.plates.length} addresses' and ${PL.streets.length} streets' on ${PL.names.length} streets, ${PL.plates.filter(p => p[6]).length} brown, ${PL.plates.filter(p => p[5] >= 0).length} with their area's name`);
// the streets of setts (warsaw-paving.js): streets of the map a car drives, the Old Town's among them
assert.ok(PAVE.sett.length > 1000 && PAVE.sett.every(i => Number.isInteger(i) && M.r[i] && !/^(footway|path|steps|cycleway|crossing)$/.test(M.roadKinds[M.r[i][1]])), 'a paved street of no form, or a footway (its paving is the pavement\'s)');
// what stands on the streets (warsaw-props.js): of a known kind, at a point, turned somewhere; none in a house
assert.ok(PROPS.props.length > 6000 && PROPS.props.every(([k, x, y, d]) => PROPS.kinds[k] && Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(d) && d >= -180 && d <= 180), 'a thing of no form');
const housed = PROPS.props.filter(([k, x, y]) => PROPS.kinds[k] !== 'plaque' && inHouse(x / 10, y / 10));
assert.equal(housed.length, 0, `${housed.length} things stand in a house`);
const by = {};
for (const [k] of PROPS.props) by[PROPS.kinds[k]] = (by[PROPS.kinds[k]] || 0) + 1;
console.log(`  ok  Warsaw's streets: ${PAVE.sett.length} of setts; what stands on them: ${JSON.stringify(by)}`);
console.log(`  ok  Warsaw's places: ${wide.filter(Boolean).length} of them have a shop front, none covering another`);
console.log(`  ok  Warsaw's places: ${L.length} signs, ${names.filter(n => n === 'Rzabka').length} Rzabkas among ${P.brands.length} chains, ${blind.length} in a gap between two houses`);
