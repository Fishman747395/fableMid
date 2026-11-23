// Warsaw's houses as they look: their walls' and roofs' colours, what they are made of, their roofs' shapes, from an
// OpenStreetMap export (tools/real-city/queries.md «The look of the houses»: osm/warsaw-look.json), laid over the map's
// own (shared/world/warsaw-data.js bc, roofs: an older export's, a third of these) → shared/world/warsaw-look.js.
//   node tools/real-city/osm-look.mjs
// A house of the map is found by its place: the export's building (or a part of one) whose middle is inside it and whose
// size is near its own. What the map already knows is kept where the export says nothing.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WARSAW_MAP as M } from '../../shared/world/warsaw-data.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.join(ROOT, 'tools/real-city/osm/warsaw-look.json'), OUT = path.join(ROOT, 'shared/world/warsaw-look.js');
const LAT0 = 52.239998, LON0 = 21.002299, R = 6378137; // (the map's own projection: equirectangular round its middle)
const SIZE = [0.6, 1.7]; // the share of a house's area the export's must be within to be taken for it
const CELL = 500; // dm: the grid the houses are looked up in
// what a wall is made of → the picture of a front it wears (client/real-city-facade.js FRONT_KINDS; -1: as the map says)
const MATS = ['plaster', 'brick', 'glass', 'concrete', 'stone', 'metal', 'wood'];
const MAT = { plaster: 'plaster', brick: 'brick', glass: 'glass', concrete: 'concrete', panel: 'concrete', reinforced_concrete: 'concrete', stone: 'stone', marble: 'stone', sandstone: 'stone', granite: 'stone', limestone: 'stone', metal: 'metal', aluminium: 'metal', steel: 'metal', wood: 'wood', timber_framing: 'wood' };
// a roof's shape → [the map's kind: 1 to a ridge, 2 rounded; the ridge: 'long' along the house, 'hip' shorter by its width, 'point' its middle]
const ROOF = { gabled: [1, 'long'], skillion: [1, 'long'], gambrel: [1, 'long'], saltbox: [1, 'long'], mansard: [1, 'hip'], hipped: [1, 'hip'], half_hipped: [1, 'hip'], side_hipped: [1, 'hip'], pyramidal: [1, 'point'], cone: [1, 'point'], dome: [2, 'point'], onion: [2, 'point'], round: [2, 'long'] };
// m: a roof's height where the export does not say it, a share of the house's width; never lower or higher than these
const RISE = { 1: 0.35, 2: 0.5 }, LOW = 1.2, HIGH = 14, LEVEL = 2.8; // (LEVEL: m a roof's storey is)
const CSS = { white: 0xffffff, black: 0x222222, gray: 0x808080, grey: 0x808080, darkgray: 0xa9a9a9, darkgrey: 0xa9a9a9, dimgray: 0x696969, lightgray: 0xd3d3d3, lightgrey: 0xd3d3d3, silver: 0xc0c0c0, ivory: 0xfffff0, beige: 0xf5f5dc, cream: 0xfffdd0, khaki: 0xf0e68c, wheat: 0xf5deb3, tan: 0xd2b48c, brown: 0x8b4513, maroon: 0x800000, red: 0xb03a2e, darkred: 0x8b0000, orange: 0xe0803a, yellow: 0xf2d16b, gold: 0xd4af37, green: 0x4e8a4e, darkgreen: 0x2e5e2e, olive: 0x808000, teal: 0x008080, blue: 0x3d6aa8, navy: 0x1f2f5a, lightblue: 0xaed6e6, pink: 0xf2b8c6, salmon: 0xfa8072, terracotta: 0xc0583a, sandybrown: 0xf4a460, peru: 0xcd853f, sienna: 0xa0522d, coral: 0xff7f50, lavender: 0xe6e6fa, linen: 0xfaf0e6, whitesmoke: 0xf5f5f5, gainsboro: 0xdcdcdc, slategray: 0x708090, darkslategray: 0x2f4f4f, burlywood: 0xdeb887, bisque: 0xffe4c4, antiquewhite: 0xfaebd7, seashell: 0xfff5ee, mintcream: 0xf5fffa, honeydew: 0xf0fff0, aquamarine: 0x7fffd4, turquoise: 0x40e0d0, cyan: 0x00ffff };

const colourOf = s => {
  if (!s) return -1;
  const v = String(s).trim().toLowerCase().replace(/\s+/g, '');
  if (/^#[0-9a-f]{6}$/.test(v)) return parseInt(v.slice(1), 16);
  if (/^#[0-9a-f]{3}$/.test(v)) return parseInt([...v.slice(1)].map(c => c + c).join(''), 16);
  return CSS[v] ?? -1;
};
const xy = p => [Math.round((p.lon - LON0) * (Math.PI / 180) * R * Math.cos((LAT0 * Math.PI) / 180) * 10), Math.round((p.lat - LAT0) * (Math.PI / 180) * R * 10)];
const area = r => {
  let a = 0;
  for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) a += (r[j] - r[i]) * (r[j + 1] + r[i + 1]);
  return Math.abs(a / 2);
};
const middle = r => {
  let a = 0, x = 0, y = 0;
  for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) {
    const c = r[j] * r[i + 1] - r[i] * r[j + 1];
    (a += c), (x += (r[j] + r[i]) * c), (y += (r[j + 1] + r[i + 1]) * c);
  }
  return a ? [x / (3 * a), y / (3 * a)] : [r[0], r[1]];
};
const inside = (r, x, y) => {
  let hit = false;
  for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < r[i] + ((y - r[i + 1]) / (r[j + 1] - r[i + 1])) * (r[j] - r[i])) hit = !hit;
  return hit;
};

// ---- the map's houses in a grid
const grid = new Map(), key = (i, j) => i * 100003 + j;
M.b.forEach((b, i) => {
  const r = b[3];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < r.length; k += 2) (x0 = Math.min(x0, r[k])), (x1 = Math.max(x1, r[k])), (y0 = Math.min(y0, r[k + 1])), (y1 = Math.max(y1, r[k + 1]));
  for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++)
    for (let c = Math.floor(y0 / CELL); c <= Math.floor(y1 / CELL); c++) (grid.get(key(a, c)) || grid.set(key(a, c), []).get(key(a, c))).push(i);
});
const areas = M.b.map(b => area(b[3]));

// ---- the export's buildings and parts, each with its outline, matched to the house it is
const els = JSON.parse(fs.readFileSync(SRC, 'utf8')).elements;
const best = new Map(); // house → {e, off}: the export's one nearest its size
let seen = 0;
for (const e of els) {
  const t = e.tags || {};
  if (!(t.building || t['building:part'])) continue;
  const ring = e.geometry ? e.geometry : e.members ? (e.members.find(m => m.role === 'outer' && m.geometry) || {}).geometry : null;
  if (!ring || ring.length < 4) continue;
  seen++;
  const r = ring.flatMap(xy), [mx, my] = middle(r), a = area(r);
  for (const i of grid.get(key(Math.floor(mx / CELL), Math.floor(my / CELL))) || []) {
    if (!inside(M.b[i][3], mx, my)) continue;
    const share = a / (areas[i] || 1);
    if (share < SIZE[0] || share > SIZE[1]) continue;
    const off = Math.abs(Math.log(share)), was = best.get(i);
    if (!was || off < was.off) best.set(i, { e, off });
  }
}

// ---- each house's look
const bc = {}, roofs = {}, n = { wall: 0, roof: 0, mat: 0, shape: 0 };
for (const [i, { e }] of best) {
  const t = e.tags, was = M.bc[i] || [-1, -1, 0];
  const wall = colourOf(t['building:colour']), top = colourOf(t['roof:colour']), m = MAT[t['building:material']], mi = m ? MATS.indexOf(m) : -1;
  if (wall >= 0 || top >= 0 || mi >= 0) {
    bc[i] = [wall >= 0 ? wall : was[0], top >= 0 ? top : was[1], m === 'glass' ? 1 : m ? 0 : was[2], mi];
    (n.wall += wall >= 0), (n.roof += top >= 0), (n.mat += mi >= 0);
  }
  const shape = ROOF[t['roof:shape']];
  if (shape) {
    const rf = roofOf(M.b[i][3], shape, t, M.b[i][0] - M.b[i][1]);
    if (rf) (roofs[i] = rf), n.shape++;
  }
}

// a roof over the outline r (dm) of a house h dm tall: [kind, height dm, the ridge's ends (dm)]; null if too flat to be one
function roofOf(r, [kind, ridge], t, h) {
  // the house's long way: the direction of its longest side; its extent along it and across it
  let L = 0, ux = 1, uy = 0;
  for (let i = 0, k = r.length; i < k; i += 2) {
    const dx = r[(i + 2) % k] - r[i], dy = r[(i + 3) % k] - r[i + 1], l = Math.hypot(dx, dy);
    if (l > L) (L = l), (ux = dx / l), (uy = dy / l);
  }
  const [cx, cy] = middle(r);
  let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
  for (let i = 0; i < r.length; i += 2) {
    const a = (r[i] - cx) * ux + (r[i + 1] - cy) * uy, b = -(r[i] - cx) * uy + (r[i + 1] - cy) * ux;
    (a0 = Math.min(a0, a)), (a1 = Math.max(a1, a)), (b0 = Math.min(b0, b)), (b1 = Math.max(b1, b));
  }
  const wide = b1 - b0, along = (a0 + a1) / 2, across = (b0 + b1) / 2, mx = cx + ux * along - uy * across, my = cy + uy * along + ux * across;
  const said = parseFloat(t['roof:height']) || (parseFloat(t['roof:levels']) || 0) * LEVEL;
  const rise = Math.round(Math.min(said || ((RISE[kind] * wide) / 10), HIGH, (h / 10) * 0.6) * 10);
  if (rise < LOW * 10) return null;
  const half = ridge === 'point' ? 0 : Math.max(0, (a1 - a0) / 2 - (ridge === 'hip' ? wide / 2 : 0));
  return [kind, rise, Math.round(mx - ux * half), Math.round(my - uy * half), Math.round(mx + ux * half), Math.round(my + uy * half)];
}

fs.writeFileSync(
  OUT,
  '// Made by tools/real-city/osm-look.mjs from an OpenStreetMap export (© OpenStreetMap contributors, ODbL). Do not edit.\n' +
    '// Warsaw\'s houses as they look, by their number in WARSAW_MAP.b: bc[i] [the walls\' colour, the roof\'s (-1: the map\'s), glass (1),\n' +
    `// what the walls are made of (an index of mats; -1: not said)]; roofs[i] [kind (1 to a ridge, 2 rounded), height dm, the ridge's ends dm].\n` +
    `export const WARSAW_LOOK = ${JSON.stringify({ mats: MATS, bc, roofs })};\n`,
);
console.log(`${seen} buildings and parts of the export; ${best.size} houses of the map found (of ${M.b.length}): ${n.wall} walls' colours, ${n.roof} roofs', ${n.mat} materials, ${n.shape} roofs' shapes`);
console.log(`the map knew: ${M.bc.filter(c => c[0] >= 0).length} walls' colours, ${Object.keys(M.roofs).length} roofs' shapes; now: ${new Set([...M.bc.map((c, i) => (c[0] >= 0 ? i : -1)).filter(i => i >= 0), ...Object.entries(bc).filter(([, c]) => c[0] >= 0).map(([i]) => +i)]).size} and ${new Set([...Object.keys(M.roofs), ...Object.keys(roofs)]).size}`);
