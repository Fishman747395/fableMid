// The places of Warsaw (its shops, cafés, banks, hotels, offices…) from an OpenStreetMap export, as the game's signs
// (client/real-city-signs.js): each on the wall of the house it is in or by, facing out of it, its chain's name the
// game's (brands.mjs).
//   node tools/real-city/osm-places.mjs        reads tools/real-city/osm/warsaw-places.json (queries.md fetches it),
//                                             writes shared/world/warsaw-places.js
// The map's own houses (shared/world/warsaw-data.js) are the walls; a place with no wall of a house near it (a stall in
// a park, a kiosk on a square) has no sign.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WARSAW_MAP as M } from '../../shared/world/warsaw-data.js';
import { BRANDS } from './brands.mjs';
import { floorsOf } from '../../shared/floors.js';

// (the houses as the game stands them: a tower's pieces carried down to the ground are walls there: shared/floors.js)
floorsOf(M);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const IN = path.join(ROOT, 'tools/real-city/osm/warsaw-places.json'), OUT = path.join(ROOT, 'shared/world/warsaw-places.js');
// where the map's middle lies on the Earth: fitted to the 243 places the map had of one name each (their signs within
// 7 m of OpenStreetMap's points, the width of a pavement), in metres east and north of it as below
const ORIGIN = { lat: 52.239998, lon: 21.002299 }, R = 6378137;
const WALL = 25; // m: a place further than this from every wall of a house has no sign
const APART = 3; // m: a sign this near one already on a wall is left out (the one of more worth is kept: KINDS' order)
// m: a shop's front under its sign (client/real-city-fronts.js) is at most `most` wide (a small shop's front in Warsaw is
// 6–10 m: narrower, a car beside it looks a lorry), keeps `gap` from its wall's corner and from the next front on the wall;
// narrower than `least`, the place has its sign only (its canvas cell must hold `most`: client/real-city-fronts.js FRONTS.cell)
const FRONT = { most: 8, least: 1.8, gap: 0.3, kinds: ['shop', 'eat', 'health', 'bank'], tall: 3.6 };
// (kinds: the places that have a shop's front; tall: m a house is at least, from the ground, to have one)

// the kind of a place (the map's kinds: M.placeKinds), by its tags; the first that fits, in the order its sign is worth
const KINDS = [
  ['shop', t => !!t.shop && t.shop !== 'vacant'],
  ['eat', t => /^(restaurant|cafe|fast_food|bar|pub|ice_cream|biergarten|food_court)$/.test(t.amenity)],
  ['health', t => /^(pharmacy|clinic|doctors|dentist|hospital)$/.test(t.amenity)],
  ['bank', t => /^(bank|bureau_de_change)$/.test(t.amenity)],
  ['fuel', t => t.amenity === 'fuel'],
  ['fun', t => /^(cinema|theatre|nightclub|arts_centre|library|casino)$/.test(t.amenity)],
  ['hotel', t => /^(hotel|hostel|guest_house|apartment|motel)$/.test(t.tourism)],
  ['sight', t => /^(museum|gallery)$/.test(t.tourism)],
  ['office', t => !!t.office || !!t.craft || t.amenity === 'post_office'],
  ['school', t => /^(school|university|college)$/.test(t.amenity)],
  ['church', t => t.amenity === 'place_of_worship'],
];

const at = e => (e.lat !== undefined ? e : e.center || null);
const toMap = ({ lat, lon }) => [((lon - ORIGIN.lon) * Math.PI) / 180 * R * Math.cos((ORIGIN.lat * Math.PI) / 180), ((lat - ORIGIN.lat) * Math.PI) / 180 * R];

// ---- the walls: every edge of every house's rings, in squares of CELL m, with the way out of the house; and the houses
// by the squares they cover (a wall two houses share, the one built against the other, is no wall a sign is seen on)
const CELL = 20, cells = new Map(), housesIn = new Map(), key = (i, j) => i * 100000 + j;
const push = (map, k, v) => (map.get(k) || map.set(k, []).get(k)).push(v);
const inRing = (ring, x, y) => {
  let c = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i] / 10, yi = ring[i + 1] / 10, xj = ring[j] / 10, yj = ring[j + 1] / 10;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const inHouse = (x, y) => (housesIn.get(key(Math.floor(x / CELL), Math.floor(y / CELL))) || []).some(b => inRing(b[3], x, y) && !b.slice(4).some(r => inRing(r, x, y)));
for (const b of M.b) {
  if (!b[2]) continue; // (a house the map draws no walls of: under the ground, a roof on posts; shared/world/real-city.js)
  const r0 = b[3];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < r0.length; i += 2) (x0 = Math.min(x0, r0[i] / 10)), (x1 = Math.max(x1, r0[i] / 10)), (y0 = Math.min(y0, r0[i + 1] / 10)), (y1 = Math.max(y1, r0[i + 1] / 10));
  for (let ci = Math.floor(x0 / CELL); ci <= Math.floor(x1 / CELL); ci++) for (let cj = Math.floor(y0 / CELL); cj <= Math.floor(y1 / CELL); cj++) push(housesIn, key(ci, cj), b);
  b.slice(3).forEach((ring, r) => {
    let area = 0;
    for (let i = 0; i < ring.length; i += 2) {
      const j = (i + 2) % ring.length;
      area += ring[i] * ring[j + 1] - ring[j] * ring[i + 1];
    }
    // (out of the house: right of the edge for an outer ring drawn anticlockwise, left for one drawn clockwise; a
    // courtyard's ring the other way round)
    const out = (area > 0) === (r === 0) ? 1 : -1;
    for (let i = 0; i < ring.length; i += 2) {
      const j = (i + 2) % ring.length, ax = ring[i] / 10, ay = ring[i + 1] / 10, bx = ring[j] / 10, by = ring[j + 1] / 10;
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 0.5) continue;
      const e = { b, ax, ay, bx, by, nx: (out * (by - ay)) / len, ny: (-out * (bx - ax)) / len };
      for (let ci = Math.floor(Math.min(ax, bx) / CELL); ci <= Math.floor(Math.max(ax, bx) / CELL); ci++)
        for (let cj = Math.floor(Math.min(ay, by) / CELL); cj <= Math.floor(Math.max(ay, by) / CELL); cj++) (cells.get(key(ci, cj)) || cells.set(key(ci, cj), []).get(key(ci, cj))).push(e);
    }
  });
}
const CLEAR = 1.5; // m: out of a wall a sign is on, nobody's house may stand (else the wall is one two houses share)
// the point of the nearest wall to (x, y) with the street before it, and the way out there, or null
function wallBy(x, y) {
  let best = null, bd = WALL;
  for (let ci = Math.floor((x - WALL) / CELL); ci <= Math.floor((x + WALL) / CELL); ci++)
    for (let cj = Math.floor((y - WALL) / CELL); cj <= Math.floor((y + WALL) / CELL); cj++)
      for (const e of cells.get(key(ci, cj)) || []) {
        const dx = e.bx - e.ax, dy = e.by - e.ay, t = Math.max(0.1, Math.min(0.9, ((x - e.ax) * dx + (y - e.ay) * dy) / (dx * dx + dy * dy)));
        const px = e.ax + dx * t, py = e.ay + dy * t, d = Math.hypot(x - px, y - py);
        if (d < bd && !inHouse(px + e.nx * CLEAR, py + e.ny * CLEAR)) (bd = d), (best = { x: px, y: py, e, deg: (Math.atan2(e.ny, e.nx) * 180) / Math.PI });
      }
  return best;
}

// ---- the places
const raw = JSON.parse(fs.readFileSync(IN, 'utf8')).elements, half = M.half;
const brands = [], brandOf = new Map();
const found = [];
for (const e of raw) {
  const t = e.tags || {}, p = at(e);
  if (!p) continue;
  const k = KINDS.findIndex(([, fits]) => fits(t));
  if (k < 0) continue;
  const chain = BRANDS[t.brand] || BRANDS[t.name];
  const name = chain ? chain.name : t.name || t.brand;
  if (!name) continue;
  const [x, y] = toMap(p);
  if (Math.abs(x) > half - 5 || Math.abs(y) > half - 5) continue;
  found.push({ k, x, y, name, chain });
}
found.sort((a, b) => a.k - b.k || (b.chain ? 1 : 0) - (a.chain ? 1 : 0)); // (the worthier first: a shop before an office on one wall)
const places = [], walls = [], taken = new Map(), names = new Set();
const near = (x, y) => {
  for (let i = Math.floor(x / APART) - 1; i <= Math.floor(x / APART) + 1; i++)
    for (let j = Math.floor(y / APART) - 1; j <= Math.floor(y / APART) + 1; j++) for (const s of taken.get(key(i, j)) || []) if (Math.hypot(s.x - x, s.y - y) < APART) return true;
  return false;
};
let noWall = 0, crowded = 0;
for (const f of found) {
  const w = wallBy(f.x, f.y);
  if (!w) {
    noWall++;
    continue;
  }
  if (near(w.x, w.y)) {
    crowded++;
    continue;
  }
  (taken.get(key(Math.floor(w.x / APART), Math.floor(w.y / APART))) || taken.set(key(Math.floor(w.x / APART), Math.floor(w.y / APART)), []).get(key(Math.floor(w.x / APART), Math.floor(w.y / APART)))).push(w);
  const kind = M.placeKinds.indexOf(KINDS[f.k][0]);
  const place = [Math.round(w.x * 10), Math.round(w.y * 10), Math.round(w.deg), kind, f.name];
  if (f.chain) {
    if (!brandOf.has(f.chain.name)) brandOf.set(f.chain.name, brands.push({ board: f.chain.board, text: f.chain.text }) - 1);
    place.push(brandOf.get(f.chain.name));
  }
  places.push(place);
  walls.push(w);
  names.add(f.name);
}
// (the map's own places of before that OpenStreetMap has not by their name now: a church, a school the export left out)
let kept = 0;
for (const p of M.places) {
  if (names.has(p[4]) || near(p[0] / 10, p[1] / 10)) continue;
  const chain = BRANDS[p[4]]; // (a chain's, as the map had it, by the game's name too)
  const w = wallBy(p[0] / 10, p[1] / 10);
  walls.push(w && Math.hypot(w.x - p[0] / 10, w.y - p[1] / 10) < 1 ? w : null);
  if (!chain) places.push(p);
  else {
    if (!brandOf.has(chain.name)) brandOf.set(chain.name, brands.push({ board: chain.board, text: chain.text }) - 1);
    places.push([p[0], p[1], p[2], p[3], chain.name, brandOf.get(chain.name)]);
  }
  kept++;
}

// ---- the fronts' widths: the room along its own wall to the wall's ends and halfway to the next place on it
const onWall = new Map();
walls.forEach((w, i) => w && push(onWall, w.e, i));
const wide = walls.map((w, i) => {
  if (!w || !FRONT.kinds.includes(M.placeKinds[places[i][3]]) || w.e.b[1] > 5 || w.e.b[0] < FRONT.tall * 10) return 0;
  const { e } = w, len = Math.hypot(e.bx - e.ax, e.by - e.ay), along = q => ((q.x - e.ax) * (e.bx - e.ax) + (q.y - e.ay) * (e.by - e.ay)) / len;
  const u = along(w);
  let room = Math.min(u, len - u) - FRONT.gap;
  for (const j of onWall.get(e)) if (j !== i) room = Math.min(room, Math.abs(along(walls[j]) - u) / 2 - FRONT.gap / 2);
  const width = Math.min(FRONT.most, 2 * room);
  return width >= FRONT.least ? Math.round(width * 10) : 0;
});

fs.writeFileSync(
  OUT,
  `// Made by tools/real-city/osm-places.mjs from an OpenStreetMap export (© OpenStreetMap contributors, ODbL). Do not edit.\n` +
    `// Warsaw's places as the game's signs (client/real-city-signs.js): [x, y (decimetres, x east, y north), the angle its wall faces (degrees: 0 east, 90 north), kind (WARSAW_MAP.placeKinds), name, its chain (brands; none: a place of its own)];\n` +
    `// wide[i]: how wide the i-th one's front is under its sign, dm (0: no front, its sign only: client/real-city-fronts.js).\n` +
    `export const WARSAW_PLACES = ${JSON.stringify({ brands, places, wide })};\n`,
);
const by = {};
for (const p of places) by[M.placeKinds[p[3]]] = (by[M.placeKinds[p[3]]] || 0) + 1;
console.log(`${places.length} places (${places.filter(p => p.length > 5).length} of ${brands.length} chains, ${kept} of the map's own kept); left out: ${noWall} with no wall near, ${crowded} too near another`);
console.log(Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', '));
console.log(`fronts: ${wide.filter(Boolean).length}, ${(wide.filter(Boolean).reduce((a, b) => a + b, 0) / 10 / Math.max(1, wide.filter(Boolean).length)).toFixed(1)} m wide on average`);
console.log(`${(fs.statSync(OUT).size / 1024).toFixed(0)} kB`);
