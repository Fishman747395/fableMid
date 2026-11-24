// What stands on Warsaw's streets, from OpenStreetMap exports (tools/real-city/queries.md): benches, litter bins, post
// boxes, fountains, the city's bikes' stations, kiosks, the advertising columns, the stops' shelters, the metro's
// entrances, and the memorial plaques on the walls → shared/world/warsaw-props.js (client/real-city-props.js draws them).
//   node tools/real-city/osm-props.mjs
// A thing on the street turns to the nearest street (a bench's seat looks at it); a plaque goes on the nearest open wall.
// Nothing is put inside a house; a thing the export has twice (two exports) is kept once.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WARSAW_MAP as M } from '../../shared/world/warsaw-data.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), OSM = path.join(ROOT, 'tools/real-city/osm');
const OUT = path.join(ROOT, 'shared/world/warsaw-props.js');
const LAT0 = 52.239998, LON0 = 21.002299, R = 6378137;
const CELL = 300; // dm
const ROAD = 250; // dm: a thing turns to a street this near it (else it keeps north)
const WALL = 60; // dm: a plaque is put on a wall this near its point
const SAME = 15; // dm: two of a kind this near are one
// the kinds, and which of OpenStreetMap's tags make each
export const KINDS = ['bench', 'bin', 'postbox', 'fountain', 'bikes', 'kiosk', 'column', 'shelter', 'metro', 'plaque'];
const kindOf = t => {
  if (t.amenity === 'bench') return 'bench';
  if (t.amenity === 'waste_basket') return 'bin';
  if (t.amenity === 'post_box') return 'postbox';
  if (t.amenity === 'fountain') return 'fountain';
  if (t.amenity === 'bicycle_rental') return 'bikes';
  if (t.shop === 'kiosk') return 'kiosk';
  if (t.advertising === 'column') return 'column';
  if ((t.highway === 'bus_stop' || t.railway === 'tram_stop' || t.public_transport === 'platform') && t.shelter === 'yes') return 'shelter';
  if (t.railway === 'subway_entrance') return 'metro';
  if (t.memorial === 'plaque') return 'plaque';
  return null;
};
const xy = p => [(p.lon - LON0) * (Math.PI / 180) * R * Math.cos((LAT0 * Math.PI) / 180) * 10, (p.lat - LAT0) * (Math.PI / 180) * R * 10];
const key = (i, j) => i * 100003 + j;
const grid = () => {
  const g = new Map();
  return {
    put(x0, y0, x1, y1, v) {
      for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let c = Math.floor(y0 / CELL); c <= Math.floor(y1 / CELL); c++) (g.get(key(a, c)) || g.set(key(a, c), []).get(key(a, c))).push(v);
    },
    near(x, y, r) {
      const out = new Set();
      for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let c = Math.floor((y - r) / CELL); c <= Math.floor((y + r) / CELL); c++) for (const v of g.get(key(a, c)) || []) out.add(v);
      return out;
    },
  };
};
const inside = (r, x, y) => {
  let hit = false;
  for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < r[i] + ((y - r[i + 1]) / (r[j + 1] - r[i + 1])) * (r[j] - r[i])) hit = !hit;
  return hit;
};
const onPiece = (ax, ay, bx, by, px, py) => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l));
  const x = ax + dx * t, y = ay + dy * t;
  return { x, y, t, d: Math.hypot(px - x, py - y) };
};

// the houses with walls; the streets a car drives (a thing turns to them)
const H = grid(), houses = [];
M.b.forEach((b, i) => {
  if (!b[2]) return;
  const r = b[3];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < r.length; k += 2) (x0 = Math.min(x0, r[k])), (x1 = Math.max(x1, r[k])), (y0 = Math.min(y0, r[k + 1])), (y1 = Math.max(y1, r[k + 1]));
  houses[i] = r;
  H.put(x0, y0, x1, y1, i);
});
const inHouse = (x, y) => [...H.near(x, y, 0)].some(i => inside(houses[i], x, y));
const S = grid(), DRIVE = /^(primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian)(_link)?$/;
M.r.forEach(([, k, l]) => {
  if (!DRIVE.test(M.roadKinds[k])) return;
  for (let i = 2; i < l.length; i += 2) S.put(Math.min(l[i - 2], l[i]), Math.min(l[i - 1], l[i + 1]), Math.max(l[i - 2], l[i]), Math.max(l[i - 1], l[i + 1]), [l[i - 2], l[i - 1], l[i], l[i + 1]]);
});
// the angle (degrees: 0 east, 90 north) from a point to the nearest street, or 90
const towardStreet = (x, y) => {
  let best = null;
  for (const [ax, ay, bx, by] of S.near(x, y, ROAD)) {
    const q = onPiece(ax, ay, bx, by, x, y);
    if (q.d < ROAD && (!best || q.d < best.d)) best = q;
  }
  return best && best.d > 1 ? Math.round((Math.atan2(best.y - y, best.x - x) * 180) / Math.PI) : 90;
};
// a plaque's wall: the nearest open wall's point and its outward angle, or null
const wallNear = (x, y) => {
  let best = null;
  for (const i of H.near(x, y, WALL)) {
    const r = houses[i];
    for (let k = 0; k < r.length; k += 2) {
      const ax = r[k], ay = r[k + 1], bx = r[(k + 2) % r.length], by = r[(k + 3) % r.length], l = Math.hypot(bx - ax, by - ay);
      if (l < 15) continue;
      const q = onPiece(ax, ay, bx, by, x, y);
      if (q.d > WALL || (best && q.d >= best.d)) continue;
      let nx = (by - ay) / l, ny = -(bx - ax) / l;
      if (inside(r, q.x + nx * 5, q.y + ny * 5)) (nx = -nx), (ny = -ny);
      if (inHouse(q.x + nx * 15, q.y + ny * 15)) continue; // (a wall between two houses: nobody's front)
      best = { x: q.x, y: q.y, d: q.d, deg: Math.round((Math.atan2(ny, nx) * 180) / Math.PI) };
    }
  }
  return best;
};

const props = [], P = grid(), count = {}, left = { house: 0, wall: 0, twice: 0 };
for (const f of ['warsaw-street.json', 'warsaw-streets2.json']) {
  if (!fs.existsSync(path.join(OSM, f))) continue;
  for (const e of JSON.parse(fs.readFileSync(path.join(OSM, f), 'utf8')).elements) {
    const t = e.tags || {}, kind = kindOf(t);
    if (!kind) continue;
    // its point: a node's own, a way's or an area's middle
    const pts = e.lat !== undefined ? [e] : e.geometry || (e.center ? [e.center] : null);
    if (!pts || !pts.length) continue;
    const ps = pts.map(xy), x = ps.reduce((a, p) => a + p[0], 0) / ps.length, y = ps.reduce((a, p) => a + p[1], 0) / ps.length;
    const k = KINDS.indexOf(kind);
    if ([...P.near(x, y, SAME)].some(([j, px, py]) => j === k && Math.hypot(px - x, py - y) < SAME)) {
      left.twice++;
      continue;
    }
    let item;
    if (kind === 'plaque') {
      const w = wallNear(x, y);
      if (!w) {
        left.wall++;
        continue;
      }
      item = [k, Math.round(w.x), Math.round(w.y), w.deg];
    } else {
      const rx = Math.round(x), ry = Math.round(y); // (looked at where it will stand: a decimetre's rounding may put it over a wall)
      if (inHouse(rx, ry)) {
        left.house++;
        continue;
      }
      item = [k, rx, ry, towardStreet(x, y)];
    }
    props.push(item);
    P.put(x, y, x, y, [k, x, y]);
    count[kind] = (count[kind] || 0) + 1;
  }
}
fs.writeFileSync(
  OUT,
  '// Made by tools/real-city/osm-props.mjs from OpenStreetMap exports (© OpenStreetMap contributors, ODbL). Do not edit.\n' +
    '// What stands on Warsaw\'s streets (client/real-city-props.js): props [kind (kinds), x, y (dm, x east, y north), the angle\n' +
    '// it faces (degrees: 0 east, 90 north: a bench towards its street, a plaque out of its wall)].\n' +
    `export const WARSAW_PROPS = ${JSON.stringify({ kinds: KINDS, props })};\n`,
);
console.log(`${props.length} things: ${JSON.stringify(count)}; left out: ${left.house} in a house, ${left.wall} plaques with no wall near, ${left.twice} twice`);
console.log(`${(fs.statSync(OUT).size / 1024).toFixed(0)} kB`);
