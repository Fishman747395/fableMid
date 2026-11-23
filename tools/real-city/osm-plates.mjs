// Warsaw's plates on its houses (the city's own system, MSI: white letters on blue, the area's name on a red band under
// them; brown instead of blue in the Old Town and along the Royal Route), from OpenStreetMap exports (tools/real-city/
// queries.md): every address's plate (its street and its number) on the wall of its house that looks at its street; a
// pair of street plates on a corner house of every crossing of two named streets → shared/world/warsaw-plates.js.
//   node tools/real-city/osm-plates.mjs
// Reads osm/warsaw-look.json (the addresses), osm/warsaw-streets2.json (the named streets) and, if it is there,
// osm/warsaw-areas.json (the districts and their areas: the band's name; without it the band is blank).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WARSAW_MAP as M } from '../../shared/world/warsaw-data.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), OSM = path.join(ROOT, 'tools/real-city/osm');
const OUT = path.join(ROOT, 'shared/world/warsaw-plates.js');
const LAT0 = 52.239998, LON0 = 21.002299, R = 6378137;
const CELL = 500; // dm: the grid houses and streets are looked up in
const NEAR = 30; // dm: an address outside every house (a door's point) is the nearest house's, this near
const STREET = 900; // dm: an address's street is looked for this far from it
const EDGE = 15; // dm: a plate keeps this far from its wall's ends
const FACE = 0.3; // the cosine a wall's outward side must make with the way to its street, at least
const CORNER = 220; // dm: a crossing's corner wall is this near it
const ALONG = 0.75; // the cosine a street plate's wall must make with its street (it runs along it)
const CLEAR = 15; // dm: out of a wall the street side must be open (a wall between two houses is nobody's front)
// the Royal Route's streets: their plates are brown, as the Old Town's are
const ROYAL = new Set(['Krakowskie Przedmieście', 'Nowy Świat', 'Aleje Ujazdowskie', 'Plac Zamkowy', 'Plac Trzech Krzyży', 'Belwederska']);
const BROWN = /Stare Miasto|Starówka/;

const xy = p => [Math.round((p.lon - LON0) * (Math.PI / 180) * R * Math.cos((LAT0 * Math.PI) / 180) * 10), Math.round((p.lat - LAT0) * (Math.PI / 180) * R * 10)];
const read = f => (fs.existsSync(path.join(OSM, f)) ? JSON.parse(fs.readFileSync(path.join(OSM, f), 'utf8')).elements : null);
const key = (i, j) => i * 100003 + j;
const grid = () => {
  const g = new Map();
  return {
    put(x0, y0, x1, y1, v) {
      for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let c = Math.floor(y0 / CELL); c <= Math.floor(y1 / CELL); c++) (g.get(key(a, c)) || g.set(key(a, c), []).get(key(a, c))).push(v);
    },
    near(x, y, r = 1) {
      const out = new Set();
      for (let a = Math.floor(x / CELL) - r; a <= Math.floor(x / CELL) + r; a++) for (let c = Math.floor(y / CELL) - r; c <= Math.floor(y / CELL) + r; c++) for (const v of g.get(key(a, c)) || []) out.add(v);
      return out;
    },
  };
};
const inside = (r, x, y) => {
  let hit = false;
  for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < r[i] + ((y - r[i + 1]) / (r[j + 1] - r[i + 1])) * (r[j] - r[i])) hit = !hit;
  return hit;
};
// the nearest point of the piece a–b to p, how far along it (0…1) and how far from p
const onPiece = (ax, ay, bx, by, px, py) => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l));
  const x = ax + dx * t, y = ay + dy * t;
  return { x, y, t, d: Math.hypot(px - x, py - y) };
};

// ---- the houses with walls: their outlines' edges long enough for a plate, each with its outward side
const H = grid(), houses = new Map();
M.b.forEach((b, i) => {
  if (!b[2]) return;
  const r = b[3];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < r.length; k += 2) (x0 = Math.min(x0, r[k])), (x1 = Math.max(x1, r[k])), (y0 = Math.min(y0, r[k + 1])), (y1 = Math.max(y1, r[k + 1]));
  houses.set(i, { r, base: b[1], edges: null });
  H.put(x0, y0, x1, y1, i);
});
const inHouse = (x, y, but) => [...H.near(x, y, 0)].some(j => j !== but && inside(houses.get(j).r, x, y));
function edgesOf(i) {
  const h = houses.get(i);
  if (h.edges) return h.edges;
  const r = h.r;
  h.edges = [];
  for (let k = 0; k < r.length; k += 2) {
    const ax = r[k], ay = r[k + 1], bx = r[(k + 2) % r.length], by = r[(k + 3) % r.length], l = Math.hypot(bx - ax, by - ay);
    if (l < 2 * EDGE + 6) continue;
    const ux = (bx - ax) / l, uy = (by - ay) / l, mx = (ax + bx) / 2, my = (ay + by) / 2;
    let nx = uy, ny = -ux;
    if (inside(r, mx + nx * CLEAR, my + ny * CLEAR)) (nx = -nx), (ny = -ny); // (its outward side: out of its own house)
    h.edges.push({ ax, ay, bx, by, l, ux, uy, nx, ny, open: !inHouse(mx + nx * CLEAR, my + ny * CLEAR, i) });
  }
  return h.edges;
}
const houseAt = (x, y) => {
  let best = -1, bd = NEAR;
  for (const i of H.near(x, y)) {
    const h = houses.get(i);
    if (h.base > 5) continue; // (a piece in the air: a plate is on the ground floor)
    if (inside(h.r, x, y)) return i;
    for (const e of edgesOf(i)) {
      const d = onPiece(e.ax, e.ay, e.bx, e.by, x, y).d;
      if (d < bd) (bd = d), (best = i);
    }
  }
  return best;
};

// ---- the named streets: their pieces in a grid, by name; their crossings
const streetEls = read('warsaw-streets2.json') || [];
const S = grid(), names = [], nameOf = new Map(), nodeNames = new Map();
const nameIdx = n => (nameOf.has(n) ? nameOf.get(n) : (nameOf.set(n, names.length), names.push(n), names.length - 1));
for (const e of streetEls) {
  const t = e.tags || {};
  if (!t.highway || !t.name || !e.geometry || /^(footway|path|steps|cycleway|service|platform|corridor|bridleway|track)$/.test(t.highway)) continue;
  const s = nameIdx(t.name), p = e.geometry.map(xy);
  for (let k = 1; k < p.length; k++) S.put(Math.min(p[k - 1][0], p[k][0]), Math.min(p[k - 1][1], p[k][1]), Math.max(p[k - 1][0], p[k][0]), Math.max(p[k - 1][1], p[k][1]), [s, ...p[k - 1], ...p[k]]);
  for (const q of p) {
    const k = q[0] + ',' + q[1];
    (nodeNames.get(k) || nodeNames.set(k, new Set()).get(k)).add(s);
  }
}
// the nearest point of street s to p (dm), or null
const streetNear = (s, x, y, far = STREET) => {
  let best = null;
  for (const [n, ax, ay, bx, by] of S.near(x, y, Math.ceil(far / CELL))) {
    if (n !== s) continue;
    const q = onPiece(ax, ay, bx, by, x, y);
    if (q.d < far && (!best || q.d < best.d)) best = { ...q, ux: (bx - ax) / (Math.hypot(bx - ax, by - ay) || 1), uy: (by - ay) / (Math.hypot(bx - ax, by - ay) || 1) };
  }
  return best;
};

// ---- the areas (the band's name): the smallest that holds a point
const areaEls = read('warsaw-areas.json') || [];
const areas = [];
for (const e of areaEls) {
  const t = e.tags || {};
  if (!t.name || e.type === 'node') continue;
  const rings = e.geometry ? [e.geometry.map(xy).flat()] : (e.members || []).filter(m => m.role === 'outer' && m.geometry).map(m => m.geometry.map(xy).flat());
  if (!rings.length) continue;
  let a = 0;
  for (const r of rings) for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) a += (r[j] - r[i]) * (r[j + 1] + r[i + 1]);
  areas.push({ name: t.name, rings, size: Math.abs(a / 2) });
}
areas.sort((a, b) => a.size - b.size);
const areaNames = [], areaOf = (x, y) => {
  const a = areas.find(q => q.rings.some(r => inside(r, x, y)));
  if (!a) return -1;
  let i = areaNames.indexOf(a.name);
  if (i < 0) i = areaNames.push(a.name) - 1;
  return i;
};
const brown = (street, area) => (ROYAL.has(names[street]) || (area >= 0 && BROWN.test(areaNames[area])) ? 1 : 0);

// ---- the address plates
const plates = [], seen = new Set(), left = { house: 0, street: 0, wall: 0 };
const deg = e => Math.round((Math.atan2(e.ny, e.nx) * 180) / Math.PI);
for (const e of read('warsaw-look.json') || []) {
  const t = e.tags || {}, num = t['addr:housenumber'], st = t['addr:street'];
  if (!num || !st) continue;
  const c = e.center || (e.lat !== undefined ? e : null);
  if (!c) continue;
  const [px, py] = xy(c), i = houseAt(px, py);
  if (i < 0) {
    left.house++;
    continue;
  }
  const s = nameOf.get(st), q = s === undefined ? null : streetNear(s, px, py);
  if (!q) {
    left.street++;
    continue;
  }
  // its wall: open, looking at the street, the nearest to it
  let best = null;
  for (const w of edgesOf(i)) {
    if (!w.open) continue;
    const p = onPiece(w.ax, w.ay, w.bx, w.by, q.x, q.y), dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
    if ((dx * w.nx + dy * w.ny) / d < FACE) continue;
    if (!best || d < best.d) best = { w, p, d };
  }
  if (!best) {
    left.wall++;
    continue;
  }
  const { w } = best, along = Math.max(EDGE, Math.min(w.l - EDGE, best.p.t * w.l)), x = Math.round(w.ax + w.ux * along), y = Math.round(w.ay + w.uy * along);
  const k = `${i}:${st}:${num}`;
  if (seen.has(k)) continue;
  seen.add(k);
  const area = areaOf(x, y);
  plates.push([x, y, deg(w), s, String(num), area, brown(s, area)]);
}

// ---- the street plates: at a crossing of two named streets, on a corner house's walls that run along each
const signs = [], done = new Set();
for (const [k, set] of nodeNames) {
  if (set.size < 2) continue;
  const [cx, cy] = k.split(',').map(Number);
  for (const s of set) {
    const q = streetNear(s, cx, cy, 300);
    if (!q) continue;
    let best = null;
    for (const i of H.near(cx, cy))
      for (const w of edgesOf(i)) {
        if (!w.open || houses.get(i).base > 5 || Math.abs(w.ux * q.ux + w.uy * q.uy) < ALONG) continue;
        // its end nearer the crossing; the wall must look at this street (the street's line is on its outer side)
        const e0 = Math.hypot(w.ax - cx, w.ay - cy) < Math.hypot(w.bx - cx, w.by - cy), ex = e0 ? w.ax : w.bx, ey = e0 ? w.ay : w.by, d = Math.hypot(ex - cx, ey - cy);
        const side = (q.x - ex) * w.nx + (q.y - ey) * w.ny;
        if (d > CORNER || side <= 0 || (best && d >= best.d)) continue;
        best = { w, e0, d };
      }
    if (!best) continue;
    const { w, e0 } = best, x = Math.round(e0 ? w.ax + w.ux * EDGE : w.bx - w.ux * EDGE), y = Math.round(e0 ? w.ay + w.uy * EDGE : w.by - w.uy * EDGE);
    const id = `${s}:${Math.round(x / 50)}:${Math.round(y / 50)}`;
    if (done.has(id)) continue;
    done.add(id);
    const area = areaOf(x, y);
    signs.push([x, y, deg(w), s, area, brown(s, area)]);
  }
}

fs.writeFileSync(
  OUT,
  '// Made by tools/real-city/osm-plates.mjs from OpenStreetMap exports (© OpenStreetMap contributors, ODbL). Do not edit.\n' +
    '// Warsaw\'s plates (client/real-city-plates.js draws them): plates [x, y (dm, x east, y north), the angle its wall faces\n' +
    '// (degrees: 0 east, 90 north), its street (names), its number, its area (areas; -1: none known), brown (1: the Old Town,\n' +
    '// the Royal Route)]; streets [x, y, deg, street, area, brown]: a street\'s plate at a crossing.\n' +
    `export const WARSAW_PLATES = ${JSON.stringify({ names, areas: areaNames, plates, streets: signs })};\n`,
);
console.log(`${plates.length} address plates, ${signs.length} street plates at crossings; ${names.length} streets, ${areaNames.length} areas named${areas.length ? '' : ' (no areas export: the bands are blank)'}`);
console.log(`left out: ${left.house} addresses in no house, ${left.street} with no street of their name near, ${left.wall} with no open wall towards it`);
console.log(`${(fs.statSync(OUT).size / 1024).toFixed(0)} kB`);
