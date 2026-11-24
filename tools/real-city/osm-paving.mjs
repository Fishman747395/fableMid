// Warsaw's paved streets: the map's streets that OpenStreetMap says are of setts or of paving stones (the Old Town's,
// the New Town's, the courtyards' and the lanes'), from an export (tools/real-city/queries.md «The streets' own things»:
// osm/warsaw-streets2.json) → shared/world/warsaw-paving.js; the page draws them with setts, not asphalt.
//   node tools/real-city/osm-paving.mjs
// A street of the map is the export's paved one if most of its length runs along one (near it and the same way).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WARSAW_MAP as M } from '../../shared/world/warsaw-data.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.join(ROOT, 'tools/real-city/osm/warsaw-streets2.json'), OUT = path.join(ROOT, 'shared/world/warsaw-paving.js');
const LAT0 = 52.239998, LON0 = 21.002299, R = 6378137;
const PAVED = /^(sett|cobblestone|unhewn_cobblestone|paving_stones)$/;
const NEAR = 25; // dm: a street's point is on a paved way this near it (the two middle lines are the same street's)
// the ways a car may drive: a footway's paving is the pavement's (the page draws its slabs already)
const DRIVE = /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian)(_link)?$/;
const SAME = 0.8; // the cosine between the two ways' directions, at least
const SHARE = 0.6; // of a street's points, at least this share on paved ways
const STEP = 50; // dm: a street is looked at a point every this far
const CELL = 300; // dm

const xy = p => [(p.lon - LON0) * (Math.PI / 180) * R * Math.cos((LAT0 * Math.PI) / 180) * 10, (p.lat - LAT0) * (Math.PI / 180) * R * 10];
const key = (i, j) => i * 100003 + j, grid = new Map();
let ways = 0;
for (const e of JSON.parse(fs.readFileSync(SRC, 'utf8')).elements) {
  const t = e.tags || {};
  if (!t.highway || !DRIVE.test(t.highway) || !PAVED.test(t.surface || '') || !e.geometry) continue;
  ways++;
  const p = e.geometry.map(xy);
  for (let k = 1; k < p.length; k++) {
    const s = [...p[k - 1], ...p[k]], seen = new Set();
    for (let a = Math.floor(Math.min(s[0], s[2]) / CELL); a <= Math.floor(Math.max(s[0], s[2]) / CELL); a++)
      for (let c = Math.floor(Math.min(s[1], s[3]) / CELL); c <= Math.floor(Math.max(s[1], s[3]) / CELL); c++) {
        const q = key(a, c);
        if (seen.has(q)) continue;
        seen.add(q);
        (grid.get(q) || grid.set(q, []).get(q)).push(s);
      }
  }
}
// is the point (x, y), going (ux, uy), on a paved way: near one that runs the same way
const paved = (x, y, ux, uy, near) => {
  for (let a = Math.floor((x - near) / CELL); a <= Math.floor((x + near) / CELL); a++)
    for (let c = Math.floor((y - near) / CELL); c <= Math.floor((y + near) / CELL); c++)
      for (const [ax, ay, bx, by] of grid.get(key(a, c)) || []) {
        const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (l * l)));
        if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < near && Math.abs((dx * ux + dy * uy) / l) >= SAME) return true;
      }
  return false;
};
const sett = [];
M.r.forEach(([, k, l], i) => {
  if (!DRIVE.test(M.roadKinds[k])) return;
  let all = 0, on = 0;
  for (let k = 2; k < l.length; k += 2) {
    const ax = l[k - 2], ay = l[k - 1], bx = l[k], by = l[k + 1], len = Math.hypot(bx - ax, by - ay);
    if (!len) continue;
    for (let s = STEP / 2; s < len; s += STEP) {
      all++;
      on += paved(ax + ((bx - ax) * s) / len, ay + ((by - ay) * s) / len, (bx - ax) / len, (by - ay) / len, NEAR);
    }
  }
  if (all && on / all >= SHARE) sett.push(i);
});
fs.writeFileSync(
  OUT,
  '// Made by tools/real-city/osm-paving.mjs from an OpenStreetMap export (© OpenStreetMap contributors, ODbL). Do not edit.\n' +
    '// Warsaw\'s streets of setts or paving stones: their numbers in WARSAW_MAP.r (client/real-city-scene.js draws them with setts).\n' +
    `export const WARSAW_PAVING = ${JSON.stringify({ sett })};\n`,
);
const kinds = {};
for (const i of sett) kinds[M.roadKinds[M.r[i][1]]] = (kinds[M.roadKinds[M.r[i][1]]] || 0) + 1;
console.log(`${ways} paved ways in the export; ${sett.length} of the map's ${M.r.length} streets are paved: ${JSON.stringify(kinds)}`);
