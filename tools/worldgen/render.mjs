// Pictures of the generated world from above, for the owner to decide on (stage 1 of the generator: shared/worldgen):
// the map with the same view and legend as the plan's world-plan-v6.jpg (tools/worldgen/plan-map.py), and the heights
// with a cut through the pass and МИД. For each seed:  world-gen-<seed>.svg, world-heights-<seed>.svg
//   node tools/worldgen/render.mjs [folder] [seed...]       (the folder: tools/headless/out/worldgen; the seeds: GEN.seeds)
// An .svg opens in any browser. With Playwright at hand (as tools/headless/*: it is not a dependency of the game) each
// is also written as a .jpg beside the plan's:
//   PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/worldgen/render.mjs
// The colours and the labels' places are the picture's own (the plan's); every number of the world is the generator's.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeNoise } from '../../shared/noise.js';
import { SPECIES } from '../../shared/config/bestiary.js';
import { GEN, LAND, LANDS, BIOME, WAYS, POI, PASS, RIM, PEAK, SALT, p as planPt, polar } from '../../shared/config/worldgen.js';
import { generate, printOf, riftAt, heightAt, gloomAt } from '../../shared/worldgen/index.js';
import { sample, rounded } from '../../shared/worldgen/grid.js';
import { sin, cos, RAD } from '../../shared/worldgen/det.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2), OUT = path.resolve(args.find(a => !/^\d+$/.test(a)) || path.join(ROOT, 'tools/headless/out/worldgen'));
const SEEDS = args.filter(a => /^\d+$/.test(a)).map(Number);
const S = 2000, PANEL = 800, PX = S / GEN.size; // the map's side and the legend's width, px; px a metre
const X = x => (x + GEN.size / 2) * PX, f1 = v => v.toFixed(1);

// ---------------------------------------------------------------- the colours (the plan's)
const LAND_RGB = [[66, 126, 178], [150, 205, 112], [182, 210, 104], [196, 204, 132], [214, 150, 96], [58, 122, 106], [224, 190, 98], [86, 132, 112], [190, 176, 150],
  [150, 190, 214], [128, 108, 132], [196, 160, 214], [92, 54, 128], [150, 146, 152], [150, 146, 152], [150, 146, 152], [50, 30, 72], [26, 8, 44]];
const CANOPY = { 1: [46, 124, 66], 2: [62, 132, 54], 3: [74, 134, 62], 4: [104, 104, 52], 5: [20, 80, 74], 6: [124, 128, 46], 7: [34, 92, 80], 10: [70, 56, 82], 11: [122, 92, 164] };
const WATER = [74, 140, 196], TIER = { D: '#ececec', C: '#60d660', B: '#4aa3ff', A: '#c46cff', S: '#ff9a2e' };
const ROAD = { tract: [10, '#ffd678'], old: [9, '#ffb078'], side: [5, '#f6f0e2'], tunnel: [5, '#d6d6d6'] };
const ICON = { quest: ['#ffd640', '!', '#1e180a'], boss: ['#d63030', '☠', '#fff'], race: ['#3c78e6', '⚑', '#fff'], mark: ['#fafafa', '★', '#96641e'], farm: ['#b0e078', '✿', '#285a1e'],
  ghost: ['#808084', '⌂', '#fff'], odd: ['#aa5aff', '✦', '#fff'], fall: ['#82cdff', '≋', '#143c78'], spring: ['#82cdff', '♨', '#143c78'] };
// where a place's name stands by its sign: [dx, dz in km, where it is held: l/m/r and a (top) / m / d (bottom)]
const NAME_AT = { hope: [0, 0.42, 'ma'], port: [0, -0.3, 'md'], ford: [0, 0.2, 'ma'], yar: [0, 0.2, 'ma'], hamlet: [0, 0.2, 'ma'], post: [0, -0.2, 'md'], refuge: [-0.2, 0.05, 'rm'], fishers: [0.2, 0, 'lm'],
  oaks: [0, 0.2, 'ma'], gates: [-0.2, 0, 'rm'], miners: [0.2, 0, 'lm'], pier: [0, 0.2, 'ma'], cedars: [0, -0.2, 'md'], reeds: [0, 0.2, 'ma'], shard: [0.2, -0.15, 'lm'], west: [0.2, 0, 'lm'], south: [0, 0.2, 'ma'], fire: [0.2, 0, 'lm'] };
const LAND_LABEL = { 1: [3.6, 14.1], 2: [11.8, 16.6], 4: [17.45, 11.6], 5: [17.5, 2.5], 6: [12.9, 3.3], 7: [3.4, 6.0], 9: [7.0, 11.2], 10: [9.6, 13.2], 11: [10.9, 6.6] };
const kindsOf = L => L.kinds.map(([k, where]) => SPECIES[k].name + (where === 'coast' ? ' (у моря)' : where === 'foot' ? ' (в предгорьях)' : '')).join(', ');
const lv = L => `${L.lv[0]}–${L.lv[1]}`;

// ---------------------------------------------------------------- a .png with no library
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
function png(rgb, w, h) {
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 'ascii');
    data.copy(out, 8);
    let c = -1;
    for (let i = 4; i < 8 + data.length; i++) c = CRC[(c ^ out[i]) & 255] ^ (c >>> 8);
    out.writeUInt32BE((c ^ -1) >>> 0, 8 + data.length);
    return out;
  };
  const raw = Buffer.alloc((w * 3 + 1) * h), head = Buffer.alloc(13);
  for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------------------------------------------------------------- the ground, painted
/** The light on each cell (about 0.6..1.4: lit from the north-west), from the heights. */
function shadeOf(W, strength) {
  const { g, h } = W, n = g.n, out = new Float32Array(n * n);
  for (let iz = 0; iz < n; iz++)
    for (let ix = 0; ix < n; ix++) {
      const i = ix + iz * n, gx = h[Math.min(n - 1, ix + 1) + iz * n] - h[Math.max(0, ix - 1) + iz * n], gz = h[ix + Math.min(n - 1, iz + 1) * n] - h[ix + Math.max(0, iz - 1) * n];
      out[i] = 1 + Math.max(-0.42, Math.min(0.42, ((gx + gz) / (2 * g.cell)) * strength));
    }
  return out;
}
/** A picture S x S of the world: colour(i, cell's x, z) gives each cell's colour, drawn smooth between the cells; then `over(rgb, px, pz, fx, fz)` may repaint a pixel. */
function paint(W, colour, over) {
  const n = W.g.n, cells = new Float32Array(n * n * 3), rgb = new Uint8Array(S * S * 3), k = (n - 1) / S, c = [0, 0, 0];
  for (let i = 0; i < n * n; i++) cells.set(colour(i), i * 3);
  for (let pz = 0; pz < S; pz++)
    for (let px = 0; px < S; px++) {
      const fx = (px + 0.5) * k, fz = (pz + 0.5) * k, ix = Math.min(n - 2, Math.floor(fx)), iz = Math.min(n - 2, Math.floor(fz)), tx = fx - ix, tz = fz - iz, i = (ix + iz * n) * 3;
      for (let q = 0; q < 3; q++) c[q] = (cells[i + q] * (1 - tx) + cells[i + 3 + q] * tx) * (1 - tz) + (cells[i + n * 3 + q] * (1 - tx) + cells[i + n * 3 + 3 + q] * tx) * tz;
      if (over) over(c, px, pz, fx, fz);
      for (let q = 0; q < 3; q++) rgb[(px + pz * S) * 3 + q] = Math.max(0, Math.min(255, c[q]));
    }
  return rgb;
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function mapPicture(W) {
  const { land, biome, shore } = W, n = W.g.n, shade = shadeOf(W, 1.5), mottle = makeNoise(9), leaf = makeNoise(41);
  return paint(W, i => {
    const l = land[i];
    if (l === LAND.sea) return mix([104, 170, 206], [52, 104, 160], Math.min(1, -shore[i] / 1200));
    if (W.lake[i]) return WATER;
    let c = LAND_RGB[l];
    const b = biome[i];
    if (b === BIOME.beach) c = [228, 216, 172];
    else if (b === BIOME.salt) c = [244, 240, 228];
    else if (b === BIOME.snow) c = mix(c, [245, 245, 248], 0.75);
    else if (b === BIOME.rock && l < LAND.rim && l !== LAND.pass) c = mix(c, [150, 146, 152], 0.55);
    else if (b === BIOME.wet) c = mix(c, [70, 120, 110], 0.14);
    else if (b === BIOME.high) c = mix(c, [236, 226, 190], 0.2);
    const s = shade[i] * (l === LAND.rift ? 1 : 1 + 0.06 * mottle(i % n / 12, Math.floor(i / n) / 12));
    return [c[0] * s, c[1] * s, c[2] * s];
  }, (c, px, pz, fx, fz) => { // the forests' canopy, mottled, over the ground
    const i = Math.round(fx) + Math.round(fz) * n, can = CANOPY[land[i]];
    if (!can || land[i] === LAND.sea) return;
    const thick = sample(W.forest, n, fx, fz) / 255;
    if (thick < 0.05) return;
    const t = Math.min(0.92, thick * 1.25), m = (0.86 + 0.2 * leaf(px / 7, pz / 7)) * sample(shade, n, fx, fz);
    for (let q = 0; q < 3; q++) c[q] = c[q] * (1 - t) + can[q] * m * t;
  });
}
// the heights' colours: [m over the sea, colour]
const TINT = [[0, [110, 160, 96]], [25, [150, 190, 110]], [60, [206, 206, 130]], [110, [214, 176, 112]], [180, [186, 140, 100]], [260, [150, 118, 100]], [380, [156, 150, 150]], [480, [214, 212, 216]], [640, [252, 252, 255]]];
const tintOf = v => {
  if (v <= 0) return mix([120, 176, 208], [30, 62, 120], Math.min(1, -v / 60));
  for (let i = 1; i < TINT.length; i++) if (v < TINT[i][0]) return mix(TINT[i - 1][1], TINT[i][1], (v - TINT[i - 1][0]) / (TINT[i][0] - TINT[i - 1][0]));
  return TINT[TINT.length - 1][1];
};
function heightsPicture(W) {
  const { h, land } = W, n = W.g.n, shade = shadeOf(W, 2.2);
  return paint(W, i => (land[i] === LAND.rift ? [40, 12, 66] : W.lake[i] ? WATER : tintOf(h[i]).map(v => v * shade[i])), (c, px, pz, fx, fz) => { // a line every 50 m
    const v = sample(h, n, fx, fz), w = sample(h, n, fx + 0.5, fz), u = sample(h, n, fx, fz + 0.5);
    if (v > 0 && (Math.floor(v / 50) !== Math.floor(w / 50) || Math.floor(v / 50) !== Math.floor(u / 50))) for (let q = 0; q < 3; q++) c[q] *= 0.72;
  });
}

// ---------------------------------------------------------------- the signs over it (.svg)
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const line = pts => pts.map((q, i) => (i ? 'L' : 'M') + f1(X(q[0])) + ' ' + f1(X(q[1]))).join('');
/** A line drawn. dash: 'on off' in px (none: a whole line); cap: how its ends are cut ('butt': square at the end). */
const stroke = (d, w, colour, dash = '', cap = dash ? 'butt' : 'round') => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="${cap}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
/** Words at a place of the picture (px), line under line. held: l/m/r, then a (hung from the top), m (by the middle), d (standing on the bottom). */
function words(x, y, lines, held = 'mm') {
  const anchor = { l: 'start', m: 'middle', r: 'end' }[held[0]], total = lines.reduce((sum, l) => sum + l[1] * 1.22, 0);
  let top = held[1] === 'a' ? y : held[1] === 'm' ? y - lines[0][1] * 0.5 : y - total + lines[0][1] * 0.22, out = '';
  for (const [text, size, bold, colour] of lines)
    for (const part of String(text).split('\n')) {
      out += `<text x="${f1(x)}" y="${f1(top + size * 0.82)}" font-size="${size}" font-weight="${bold ? 700 : 400}" fill="${colour}" text-anchor="${anchor}" stroke="#141218" stroke-width="${Math.max(4, size / 4)}" paint-order="stroke" stroke-linejoin="round">${esc(part)}</text>`;
      top += size * 1.22;
    }
  return out;
}
const at = (x, z, lines, held) => words(X(x), X(z), lines, held);
const icon = (x, y, kind, r = 14) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="${ICON[kind][0]}" stroke="#101010" stroke-width="3"/><text x="${f1(x)}" y="${f1(y + r * 0.47)}" font-size="${(r * 1.35).toFixed(0)}" font-weight="700" fill="${ICON[kind][2]}" text-anchor="middle">${ICON[kind][1]}</text>`;
const wreck = (x, y) => `<rect x="${f1(x - 6)}" y="${f1(y - 4)}" width="12" height="8" fill="#9c4c28" stroke="#140e0a" stroke-width="2"/>`;
const diamond = (x, y, r, fill, text) => `<path d="M${f1(x)} ${f1(y - r)}L${f1(x + r)} ${f1(y)}L${f1(x)} ${f1(y + r)}L${f1(x - r)} ${f1(y)}Z" fill="${fill}" stroke="#fff" stroke-width="${r > 20 ? 4 : 2}"/><text x="${f1(x)}" y="${f1(y + r * 0.38)}" font-size="${r > 20 ? 26 : 18}" font-weight="700" fill="#fff" text-anchor="middle">${text}</text>`;
const mouth = (x, y) => `<path d="M${f1(x - 16)} ${f1(y)}A16 16 0 0 1 ${f1(x + 16)} ${f1(y)}Z" fill="#181418" stroke="#e6e6e6" stroke-width="3"/><path d="M${f1(x - 9)} ${f1(y - 12)}L${f1(x + 9)} ${f1(y - 2)}M${f1(x + 9)} ${f1(y - 12)}L${f1(x - 9)} ${f1(y - 2)}" stroke="#ff5a5a" stroke-width="3"/>`;
const placeSign = (x, y, kind) => kind === 'camp' ? `<path d="M${f1(x)} ${f1(y - 14)}L${f1(x + 13)} ${f1(y + 10)}L${f1(x - 13)} ${f1(y + 10)}Z" fill="#5aaaff" stroke="#0a0a0a" stroke-width="3"/>`
  : kind === 'town' ? `<rect x="${f1(x - 12)}" y="${f1(y - 12)}" width="24" height="24" fill="#ff9646" stroke="#0a0a0a" stroke-width="4"/>`
  : `<circle cx="${f1(x)}" cy="${f1(y)}" r="${kind === 'start' ? 20 : kind === 'hub' ? 16 : 11}" fill="${kind === 'village' ? '#ffe260' : '#fff'}" stroke="#0a0a0a" stroke-width="4"/>`;
/** The runs of a way's part that are of a kind of deck (1: a bridge, 2: a ford), as lines of points. */
function runs(part, deck) {
  const out = [];
  for (let i = 0, from = -1; i <= part.pts.length; i++) {
    if (i < part.pts.length && part.deck[i] === deck) from = from < 0 ? i : from;
    else if (from >= 0) (out.push(part.pts.slice(Math.max(0, from - 1), i + 1)), (from = -1));
  }
  return out;
}

/** What the picture says of a world in numbers (the same count the plan's script prints of its own). */
function countOf(W) {
  const things = [...W.places, ...W.pois], tract = W.ways.find(w => w.id === 'tract'), len = kind => W.ways.filter(w => !kind || w.kind === kind).reduce((sum, w) => sum + w.parts.reduce((s, q) => s + q.len, 0), 0);
  let near = 0, all = 0;
  for (const part of tract.parts) for (const q of part.pts) (all++, things.some(t => Math.hypot(t.x - q[0], t.z - q[1]) < POI.near) && near++);
  const land = new Int32Array(LANDS.length), wood = new Int32Array(LANDS.length);
  for (let i = 0; i < W.land.length; i++) (land[W.land[i]]++, W.forest[i] && wood[W.land[i]]++);
  return { tract: len('tract') / 1000, roads: (len() - len('rail')) / 1000, rail: len('rail') / 1000, near: near / all, land, wood,
    forest: wood.reduce((a, b) => a + b, 0) / (W.land.length - land[LAND.sea]), poi: kind => W.pois.filter(q => q.kind === kind).length };
}

function mapSvg(W, base, C, ms) {
  const o = [], add = s => o.push(s), smooth = pts => rounded(pts, 2);
  add(`<image href="data:image/png;base64,${base.toString('base64')}" x="0" y="0" width="${S}" height="${S}"/>`);
  // the rivers
  for (const r of W.rivers) {
    const w = 3 + (9 * (Math.max(...r.w) - 6)) / 40, d = line(smooth(r.pts.filter((_, i) => i % 3 === 0 || i === r.pts.length - 1)));
    add(stroke(d, w + 3, 'rgba(40,80,130,0.8)') + stroke(d, w, 'rgb(74,140,196)'));
  }
  for (const lk of W.lakes) if (lk.name) add(at(lk.x, lk.z + Math.sqrt(lk.area / Math.PI) + 60, [[lk.name, 18, false, '#d6eeff']], 'ma'));
  add(at(SALT.at[0], SALT.at[1], [['Солончак', 18, false, '#5a503c']]));
  // the ways: tracks, the railway, side roads, tunnels, the old roads, the Tract; then the bridges over them
  const parts = kind => W.ways.filter(w => w.kind === kind && !w.straight).flatMap(w => w.parts.map(q => line(q.pts)));
  for (const d of parts('dirt')) add(stroke(d, 7, '#3c2c1e', '9 7') + stroke(d, 3, '#cea068', '9 7'));
  for (const d of parts('rail')) add(stroke(d, 8, '#282422') + stroke(d, 4, '#ece8dc', '9 9'));
  for (const kind of ['side', 'old', 'tract']) {
    for (const d of parts(kind)) add(stroke(d, ROAD[kind][0] + 5, 'rgba(40,34,30,0.86)'));
    for (const d of parts(kind)) add(stroke(d, ROAD[kind][0], ROAD[kind][1]));
  }
  for (const w of W.ways) {
    if (w.straight === 'tunnel') {
      const d = line(w.parts[0].pts), a = w.parts[0].pts[0], left = (a[0] < 0 && Math.abs(a[1]) > Math.abs(a[0])) || a[0] > Math.abs(a[1]), up = a[0] > Math.abs(a[1]) ? 56 : 12; // (the east one's words stand over the rim: the gorge's bridge is on its right)
      add(stroke(d, 9, 'rgba(40,34,30,0.86)', '16 12') + stroke(d, 5, '#d6d6d6', '16 12') + mouth(X(a[0]), X(a[1])));
      add(words(X(a[0]) + (left ? -25 : 25), X(a[1]) - up, [[w.name, 18, false, '#ebebeb'], ['(завален)', 18, false, '#ebebeb']], left ? 'ra' : 'la'));
    }
    if (w.straight === 'bridge' && w.id !== 'bridge') add(stroke(line(w.parts[0].pts), 15, '#fff', '', 'butt') + stroke(line(w.parts[0].pts), 9, '#5a5048', '', 'butt') + at((w.parts[0].pts[0][0] + w.parts[0].pts.at(-1)[0]) / 2, w.parts[0].pts[0][1] + 110, [['мост через ущелье', 17, false, '#ffe2c8']], 'ma'));
    if (w.straight || w.kind === 'rail') continue;
    for (const part of w.parts) {
      for (const run of runs(part, 1)) if (W.stream[cellOf(W, run[1])] || W.lake[cellOf(W, run[1])]) add(stroke(line(run), (ROAD[w.kind] || [5])[0] + 10, '#fff', '', 'butt') + stroke(line(run), (ROAD[w.kind] || [5])[0] + 4, '#5a5048', '', 'butt'));
      for (const run of runs(part, 2)) add(`<circle cx="${f1(X(run[1][0]))}" cy="${f1(X(run[1][1]))}" r="6" fill="#82cdff" stroke="#143c78" stroke-width="2"/>`);
    }
  }
  // the rift round the peak
  const rift = [];
  for (let a = 0; a <= 360; a += 2) rift.push([riftAt(a) * cos(a * RAD), -riftAt(a) * sin(a * RAD)]);
  add(stroke(line(rift), 16, '#1a082c') + stroke(line(rift), 5, '#d660ff'));
  const bridge = W.ways.find(w => w.id === 'bridge').parts[0].pts;
  add(stroke(line(bridge), 14, 'rgba(40,34,30,0.9)') + stroke(line(bridge), 9, '#ffb078'));
  // the packs, the wrecks, the side places
  for (const q of W.packs) add(`<circle cx="${f1(X(q.x))}" cy="${f1(X(q.z))}" r="6" fill="${TIER[q.tier]}" stroke="#141414" stroke-width="2"/>`);
  for (const q of W.wrecks) add(wreck(X(q.x), X(q.z)));
  for (const q of W.pois) add(icon(X(q.x), X(q.z), q.kind));
  const station = W.places.find(q => q.kind === 'station');
  add(`<rect x="${f1(X(station.x) - 11)}" y="${f1(X(station.z) - 11)}" width="22" height="22" fill="#282422" stroke="#ece8dc" stroke-width="4"/>` + at(station.x - 200, station.z, [['Вокзал МИДа', 18, false, '#ece8dc']], 'rm'));
  // МИД on the peak
  for (const [r, a] of [[1500, 0.1], [1100, 0.13], [700, 0.18]]) add(`<circle cx="${X(0)}" cy="${X(0)}" r="${r * PX}" fill="rgba(255,220,255,${a})"/>`);
  add(`<path d="M${X(0)} ${X(-400)}L${X(450)} ${X(350)}L${X(-450)} ${X(350)}Z" fill="#2c1a42" stroke="#fff0ff" stroke-width="4"/>` + at(0, -780, [['МИД', 54, true, '#ffecff']]));
  const heart = LANDS[LAND.heart];
  add(at(0, -1880, [['12 ' + heart.name, 26, true, '#fff'], [`ур. ${lv(heart)} · ранг ${heart.tier}`, 21, true, TIER[heart.tier]], [kindsOf(heart), 19, false, '#fff']]));
  // the places, the dungeons' doors, the portal
  for (const q of W.places) {
    if (!NAME_AT[q.key]) continue;
    const [dx, dz, held] = NAME_AT[q.key], big = q.kind === 'start' ? 30 : q.kind === 'hub' ? 26 : 21;
    add(placeSign(X(q.x), X(q.z), q.kind) + at(q.x + dx * 1000, q.z + dz * 1000, [[q.kind === 'start' || q.kind === 'hub' ? q.name.toUpperCase() : q.name, big, true, q.kind === 'town' ? '#ffd6aa' : '#fff'], ...(q.kind === 'start' ? [['старт · штаб Defenders', 21, true, '#ffec96']] : [])], held));
  }
  for (const q of W.places.filter(q => q.kind === 'door')) add(diamond(X(q.x), X(q.z), 24, '#963cdc', q.n) + at(q.x, q.z + 300, [[q.name, 21, true, '#f0d6ff'], ['ур. ' + q.lv.join('–'), 20, true, '#f0d6ff']], 'ma'));
  const portal = W.places.find(q => q.kind === 'portal');
  add(diamond(X(portal.x), X(portal.z), 26, '#dc466e', 'В') + at(portal.x, portal.z + 320, [['Портал в Варшаву', 21, true, '#ffd6e2'], [`ур. ${portal.lv.join('–')} · фарм, можно на машине`, 19, false, '#ffd6e2']], 'ma'));
  // the lands' names
  for (const [id, [kx, kz]] of Object.entries(LAND_LABEL)) {
    const L = LANDS[id], narrow = id === '4' || id === '9', [x, z] = planPt(kx, kz), name = `${id} ${L.name}`;
    add(at(x, z, [[narrow ? name.replace(/ (\S+)$/, '\n$1') : name, 30, true, '#fff'], [`ур. ${lv(L)} · ранг ${L.tier}`, 23, true, TIER[L.tier]], [narrow ? kindsOf(L).replace(/, /g, ',\n') : kindsOf(L).split(' (')[0], 21, false, '#fff']]));
  }
  const bay = LANDS[LAND.bay];
  add(at(...planPt(14.3, 17.5), [['3 ' + bay.name, 28, true, '#fff'], [`ур. ${lv(bay)} · хаб ранга C`, 22, true, TIER.D]]));
  add(at(...planPt(3.2, 9.9), [['Западные утёсы', 24, true, '#f0f0f0'], ['горы обрываются в море,', 19, false, '#f0f0f0'], ['прохода нет', 19, false, '#f0f0f0']]));
  add(at(...planPt(4.4, 7.75), [['8 Перевал', 24, true, '#ffec96'], ['единственный вход', 19, false, '#fff']]));
  add(at(bridge[0][0] + 150, bridge[0][1] - 150, [['мост', 18, false, '#fff']], 'lm'));
  const railW = W.ways.find(w => w.id === 'rail-w').parts.at(-1).pts.at(-1), railE = W.ways.find(w => w.id === 'rail-e').parts[0].pts[0];
  add(at((railW[0] + railE[0]) / 2, (railW[1] + railE[1]) / 2 + 150, [['ж/д мост рухнул', 16, false, '#ece8dc']], 'ma'));
  for (const issue of W.issues) add(`<circle cx="${f1(X(issue.at[0]))}" cy="${f1(X(issue.at[1]))}" r="34" fill="none" stroke="#ff2020" stroke-width="7"/>`);
  // a 5 km grid, north
  for (const v of [5, 10, 15]) add(`<path d="M${v * 100} 0V${S}M0 ${v * 100}H${S}" stroke="rgba(255,255,255,0.16)" stroke-width="1"/><text x="${v * 100 + 6}" y="24" font-size="18" fill="rgba(255,255,255,0.75)">${v} км</text><text x="6" y="${v * 100 + 22}" font-size="18" fill="rgba(255,255,255,0.75)">${v} км</text>`);
  add(words(S - 20, 30, [['С ↑', 34, true, '#fff']], 'ra'));

  // ---- the legend
  const x = S + 34, Wt = '#eeeeee', M = '#b0b6be';
  let y = 30;
  const row = (t, size = 22, bold = false, colour = Wt, gap = 1.34) => (add(`<text x="${x}" y="${f1(y + size * 0.82)}" font-size="${size}" font-weight="${bold ? 700 : 400}" fill="${colour}">${esc(t)}</text>`), (y += size * gap));
  row(`Мир GtaMidFable: генератор, сид ${W.seed}`, 36, true);
  row('Построен кодом по плану v6. 20 × 20 км, остров, север сверху.', 20, false, M);
  row('Путь: от Города Надежды против часовой стрелки вокруг', 20, false, M);
  row('кратера, через перевал внутрь и по кольцу к МИДу.', 20, false, M);
  row(`Собран за ${(ms / 1000).toFixed(1)} с · реки по стоку воды · уклон дорог ≤ ${Math.round(WAYS.tract.grade * 100)}%`, 20, false, '#ffc896', 1.7);
  row('Земли по порядку пути', 27, true, Wt, 1.5);
  for (const id of [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12]) {
    const L = LANDS[id];
    add(`<rect x="${x}" y="${y + 3}" width="30" height="30" fill="rgb(${LAND_RGB[id]})" stroke="${Wt}" stroke-width="2"/><text x="${x + 44}" y="${y + 20}" font-size="23" font-weight="700" fill="${Wt}">${id}  ${L.name}</text><text x="${x + PANEL - 70}" y="${y + 20}" font-size="22" font-weight="700" fill="${TIER[L.tier]}" text-anchor="end">ур. ${lv(L)}</text>`);
    y += 30;
    add(`<text x="${x + 44}" y="${y + 16}" font-size="19" fill="${M}">${esc(id === 3 ? 'портовый город-хаб ранга C; вокруг старшие D' : kindsOf(L))}${CANOPY[id] ? ` · лес ${Math.round((100 * C.wood[id]) / C.land[id])}%` : ''}</text>`);
    y += 34;
    if (id === 7) (add(`<text x="${x + 44}" y="${y + 20}" font-size="23" font-weight="700" fill="#ffec96">8  Перевал: единственный вход в кратер</text>`), (y += 44));
  }
  y += 6;
  row('Шесть подземелий: вход в самой земле', 27, true, Wt, 1.5);
  for (const q of W.places.filter(q => q.kind === 'door')) {
    add(diamond(x + 15, y + 15, 15, '#963cdc', q.n) + `<text x="${x + 44}" y="${y + 21}" font-size="22" fill="${Wt}">${q.name}</text><text x="${x + PANEL - 70}" y="${y + 21}" font-size="22" font-weight="700" fill="#f0d6ff" text-anchor="end">ур. ${q.lv.join('–')}</text>`);
    y += 35;
  }
  add(diamond(x + 15, y + 15, 15, '#dc466e', 'В') + `<text x="${x + 44}" y="${y + 21}" font-size="22" fill="${Wt}">Портал в Варшаву (город за разломом)</text><text x="${x + PANEL - 70}" y="${y + 21}" font-size="22" font-weight="700" fill="#ffd6e2" text-anchor="end">ур. ${portal.lv.join('–')}</text>`);
  y += 43;
  row('Знаки', 27, true, Wt, 1.5);
  const road = (colour, w, dash) => (a, b) => stroke(`M${a} ${b}H${a + 60}`, w + 5, '#28221e', dash ? '13 9' : '') + stroke(`M${a} ${b}H${a + 60}`, w, colour, dash ? '13 9' : '');
  const box = colour => (a, b) => `<rect x="${a}" y="${b - 11}" width="60" height="22" fill="${colour}" stroke="${Wt}" stroke-width="2"/>`;
  const signs = [
    [road('#ffd678', 10), `Тракт: путь игрока, ${C.tract.toFixed(0)} км`], [road('#ffb078', 9), 'Старые дороги МИДа'], [road('#f6f0e2', 5), 'Боковые дороги'], [road('#cea068', 3, true), 'Грунтовка, брод'],
    [road('#d6d6d6', 5, true), 'Тоннель (завален)'], [(a, b) => stroke(`M${a} ${b}H${a + 60}`, 8, '#282422') + stroke(`M${a} ${b}H${a + 60}`, 4, '#ece8dc', '9 9'), `Заброшенная ж/д, ${C.rail.toFixed(0)} км`],
    [(a, b) => stroke(`M${a} ${b}H${a + 60}`, 9, 'rgb(74,140,196)'), `Река, озеро: ${W.rivers.length} и ${W.lakes.length}`], [box('#14504a'), `Густой лес: ${Math.round(C.forest * 100)}% суши`],
    [box('#96929a'), 'Горы, отроги, холмы'], [(a, b) => stroke(`M${a + 14} ${b}H${a + 46}`, 15, '#fff', '', 'butt') + stroke(`M${a + 14} ${b}H${a + 46}`, 9, '#5a5048', '', 'butt'), 'Мост через реку'],
    [(a, b) => placeSign(a + 30, b, 'village'), 'Деревня: безопасно'], [(a, b) => placeSign(a + 30, b, 'town'), 'Городок: квесты, торговля'],
    [(a, b) => placeSign(a + 30, b, 'camp'), 'Лагерь Defenders'], [(a, b) => icon(a + 30, b, 'ghost', 13), `Покинутый посёлок: ${C.poi('ghost')}`],
    [(a, b) => icon(a + 30, b, 'farm', 13), `Поля и ветряки: ${C.poi('farm')}`], [(a, b) => icon(a + 30, b, 'quest', 13), `Сайд-квест: ${C.poi('quest')}`],
    [(a, b) => icon(a + 30, b, 'boss', 13), `Мировой босс: ${C.poi('boss')}`], [(a, b) => icon(a + 30, b, 'race', 13), `Гонка, трюк, трамплин: ${C.poi('race')}`],
    [(a, b) => icon(a + 30, b, 'mark', 13), `Руины, ориентир: ${C.poi('mark')}`], [(a, b) => icon(a + 30, b, 'fall', 13), `Водопад, источник: ${C.poi('fall') + C.poi('spring')}`],
    [(a, b) => icon(a + 30, b, 'odd', 13), `Странность разлома: ${C.poi('odd')}`], [(a, b) => wreck(a + 30, b), `Брошенные машины: ${W.wrecks.length}`],
    [(a, b) => 'DCBAS'.split('').map((t, k) => `<circle cx="${a + 6 + k * 12}" cy="${b}" r="6" fill="${TIER[t]}" stroke="#141414" stroke-width="2"/>`).join(''), `Стаи по рангам: ${W.packs.length}`],
    [(a, b) => `<circle cx="${a + 30}" cy="${b}" r="11" fill="none" stroke="#ff2020" stroke-width="5"/>`, `Не сошлось с планом: ${W.issues.length}`],
  ];
  signs.forEach(([draw, text], k) => add(draw(x + (k % 2) * 385, y + Math.floor(k / 2) * 33 + 13) + `<text x="${x + (k % 2) * 385 + 72}" y="${y + Math.floor(k / 2) * 33 + 20}" font-size="19" fill="${Wt}">${esc(text)}</text>`));
  y += Math.ceil(signs.length / 2) * 33 + 10;
  add(`<rect x="${x}" y="${y}" width="${5000 * PX}" height="12" fill="${Wt}"/><text x="${x + 5000 * PX + 14}" y="${y + 13}" font-size="22" font-weight="700" fill="${Wt}">5 км</text>`);
  y += 30;
  row(`Дорог ${C.roads.toFixed(0)} км. На Тракте ${Math.round(C.near * 100)}% пути в 1 км от интересного места (план: 95%).`, 18, false, M);
  row(`Отпечаток ${printOf(W)}: один сид даёт один мир на любой машине.`, 18, false, M);
  return o.join('\n');
}
const cellOf = (W, q) => Math.round((q[0] + W.g.half) / W.g.cell) + Math.round((q[1] + W.g.half) / W.g.cell) * W.g.n;

function heightsSvg(W, base, C, times) {
  const o = [], add = s => o.push(s);
  add(`<image href="data:image/png;base64,${base.toString('base64')}" x="0" y="0" width="${S}" height="${S}"/>`);
  for (const r of W.rivers) add(stroke(line(r.pts.filter((_, i) => i % 3 === 0 || i === r.pts.length - 1)), 2 + Math.max(...r.w) / 14, 'rgb(40,100,190)'));
  for (const w of W.ways) for (const part of w.parts) add(stroke(line(part.pts), w.kind === 'tract' ? 4 : 2, w.kind === 'rail' ? '#222' : w.kind === 'dirt' ? '#7a5a36' : w.kind === 'tract' ? '#fff3c0' : '#f4f0e6', w.straight === 'tunnel' ? '8 8' : ''));
  for (const q of W.places) add(`<circle cx="${f1(X(q.x))}" cy="${f1(X(q.z))}" r="6" fill="#fff" stroke="#111" stroke-width="2"/>` + (NAME_AT[q.key] ? at(q.x, q.z + 110, [[`${q.name} · ${q.y.toFixed(0)} м`, 17, false, '#fff']], 'ma') : ''));
  // the cut: from the north-west shore through the pass and МИД to the south-east shore
  const ux = cos(PASS.at * RAD), uz = -sin(PASS.at * RAD), cut = [];
  for (let s = -GEN.size / 2; s <= GEN.size / 2; s += 20) {
    const x = -ux * s, z = -uz * s; // (s below 0: the pass's side)
    if (Math.abs(x) < GEN.size / 2 && Math.abs(z) < GEN.size / 2) cut.push([s, heightAt(W, x, z)]);
  }
  add(stroke(`M${f1(X(-ux * cut[0][0]))} ${f1(X(-uz * cut[0][0]))}L${f1(X(-ux * cut.at(-1)[0]))} ${f1(X(-uz * cut.at(-1)[0]))}`, 3, '#ff4060', '14 10'));
  add(at(...polar(8.6, PASS.at), [['разрез А', 22, true, '#ff8098']]) + at(...polar(8.6, PASS.at + 180), [['Б', 22, true, '#ff8098']]));
  for (const v of [5, 10, 15]) add(`<path d="M${v * 100} 0V${S}M0 ${v * 100}H${S}" stroke="rgba(0,0,0,0.25)" stroke-width="1"/>`);
  // ---- the panel
  const x = S + 34, Wt = '#eeeeee', M = '#b0b6be';
  let y = 30;
  const row = (t, size = 22, bold = false, colour = Wt, gap = 1.34) => (add(`<text x="${x}" y="${f1(y + size * 0.82)}" font-size="${size}" font-weight="${bold ? 700 : 400}" fill="${colour}">${esc(t)}</text>`), (y += size * gap));
  row(`Высоты, сид ${W.seed}`, 36, true);
  row('Цвет: высота над морем; линии каждые 50 м; свет с северо-запада.', 20, false, M, 1.8);
  for (let i = 0; i < 220; i++) add(`<rect x="${x + i * 3}" y="${y}" width="3.5" height="26" fill="rgb(${tintOf(-60 + i * 3.3).map(Math.round)})"/>`);
  y += 30;
  for (const v of [0, 100, 200, 300, 400, 500, 600]) add(`<text x="${x + ((v + 60) / 3.3) * 3}" y="${y + 16}" font-size="17" fill="${M}" text-anchor="middle">${v} м</text>`);
  y += 44;
  // the heights that hold the plan's promise «the crater is not seen from outside»
  const { h, land } = W, inside = new Set([LAND.crystal, LAND.ash, LAND.sky, LAND.heart]);
  let out = 0, crestLow = Infinity, crestHigh = 0, floor = 0, floorN = 0, saddle = Infinity;
  for (let i = 0; i < h.length; i++) {
    if (land[i] >= LAND.hope && land[i] <= LAND.swamps) out = Math.max(out, h[i]);
    if (inside.has(land[i])) (floor += h[i]), floorN++;
  }
  for (let a = 0; a < 360; a += 0.5) { // along each bearing, the highest point of the rim: its crest there
    let top = 0;
    for (let r = RIM.in - 400; r < RIM.out + 400; r += 20) top = Math.max(top, heightAt(W, r * cos(a * RAD), -r * sin(a * RAD)));
    if (Math.abs(a - PASS.at) < PASS.half) saddle = Math.min(saddle, top);
    else if (Math.abs(a - PASS.at) > PASS.half + PASS.shoulder) (crestLow = Math.min(crestLow, top)), (crestHigh = Math.max(crestHigh, top));
  }
  row('Что держит «кратер не виден снаружи»', 27, true, Wt, 1.5);
  for (const [name, v, note] of [['Гребень кольца гор', `${crestLow.toFixed(0)}–${crestHigh.toFixed(0)} м`, 'выше всего остального'], ['Седло перевала', `${saddle.toFixed(0)} м`, 'самое низкое место гребня'],
    ['Высшая точка земель снаружи', `${out.toFixed(0)} м`, 'ниже седла: взгляд идёт вверх'], ['Плато МИДа', `${heightAt(W, 0, 0).toFixed(0)} м`, `ниже гребня: виден с перевала`], ['Дно кратера (среднее)', `${(floor / floorN).toFixed(0)} м`, 'ниже земель снаружи']]) {
    add(`<text x="${x}" y="${y + 20}" font-size="21" fill="${Wt}">${name}</text><text x="${x + 455}" y="${y + 20}" font-size="21" font-weight="700" fill="#ffec96" text-anchor="end">${v}</text><text x="${x + 470}" y="${y + 20}" font-size="17" fill="${M}">${note}</text>`);
    y += 32;
  }
  y += 16;
  row('Разрез А–Б: берег → перевал → МИД → берег', 27, true, Wt, 1.4);
  const cw = PANEL - 80, ch = 300, top = 700, sx = s => x + ((s - cut[0][0]) / (cut.at(-1)[0] - cut[0][0])) * cw, sy = v => y + ch - ((v + 170) / (top + 170)) * ch;
  add(`<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="#12161c" stroke="#3a4048"/>`);
  for (const v of [0, 200, 400, 600]) add(`<path d="M${x} ${f1(sy(v))}H${x + cw}" stroke="${v ? '#2c323a' : '#3c78c8'}" stroke-width="1"/><text x="${x + cw + 6}" y="${f1(sy(v) + 6)}" font-size="16" fill="${M}">${v} м</text>`);
  add(`<path d="M${f1(sx(cut[0][0]))} ${f1(sy(-170))}${cut.map(([s, v]) => `L${f1(sx(s))} ${f1(sy(v))}`).join('')}L${f1(sx(cut.at(-1)[0]))} ${f1(sy(-170))}Z" fill="#8a7a66" stroke="#e8dcc8" stroke-width="2"/>`);
  const eye = cut.find(([s]) => s > -RIM.crest - PASS.out - 600), ridge = cut.reduce((a, b) => (Math.abs(b[0] + RIM.crest) < Math.abs(a[0] + RIM.crest) ? b : a)); // a look from the last village's side over the saddle
  const slope = (ridge[1] - eye[1] - 2) / (ridge[0] - eye[0]), end = Math.min(4000, eye[0] + (top - 20 - eye[1]) / slope); // (drawn until it leaves the box)
  add(stroke(`M${f1(sx(eye[0]))} ${f1(sy(eye[1] + 2))}L${f1(sx(end))} ${f1(sy(eye[1] + 2 + slope * (end - eye[0])))}`, 2, '#ffec96', '7 6'));
  add(`<text x="${f1(sx(-RIM.crest))}" y="${f1(sy(ridge[1]) - 12)}" font-size="16" fill="#ffec96" text-anchor="middle">перевал</text><text x="${f1(sx(0))}" y="${f1(sy(PEAK.h) - 12)}" font-size="16" fill="#ffecff" text-anchor="middle">МИД</text><text x="${f1(sx(RIM.crest))}" y="${f1(sy(crestLow) - 34)}" font-size="16" fill="${M}" text-anchor="middle">гребень</text>`);
  add(`<text x="${x + 4}" y="${y + ch + 22}" font-size="16" fill="${M}">А (северо-запад)</text><text x="${x + cw - 4}" y="${y + ch + 22}" font-size="16" fill="${M}" text-anchor="end">Б (юго-восток)</text>`);
  y += ch + 40;
  row('Жёлтый пунктир: взгляд от подножия перевала поверх седла. Он идёт', 18, false, M);
  row('выше МИДа и дна: до седла игрок видит только горы и свечение.', 18, false, M, 2);
  row('Сборка мира по слоям', 27, true, Wt, 1.4);
  const NAMES = { terrain: 'рельеф', erosion: 'эрозия', water: 'реки и озёра', cover: 'биомы и лес', places: 'места плана', ways: 'дороги', 'side places': 'побочные места' };
  for (const [name, ms] of times) (add(`<text x="${x}" y="${y + 18}" font-size="20" fill="${Wt}">${NAMES[name]}</text><text x="${x + 330}" y="${y + 18}" font-size="20" fill="#ffec96" text-anchor="end">${ms.toFixed(0)} мс</text>`), (y += 27));
  add(`<text x="${x}" y="${y + 22}" font-size="22" font-weight="700" fill="${Wt}">всего</text><text x="${x + 330}" y="${y + 22}" font-size="22" font-weight="700" fill="#ffec96" text-anchor="end">${(times.reduce((s, t) => s + t[1], 0) / 1000).toFixed(2)} с</text>`);
  y += 48;
  row('Темнота по расстоянию до МИДа: gloomAt, 0 день .. 1 ночь', 22, true, Wt, 1.4);
  for (let i = 0; i < 200; i++) add(`<rect x="${x + i * 3.4}" y="${y}" width="3.9" height="22" fill="rgb(${mix([255, 236, 170], [28, 14, 60], gloomAt(i * 50, 0)).map(Math.round)})"/>`);
  y += 26;
  for (const [r, name] of [[0, 'МИД'], [2300, 'разлом'], [5300, 'кольцо гор'], [9900, 'Город Надежды']]) add(`<text x="${x + (r / 50) * 3.4}" y="${y + 16}" font-size="16" fill="${M}" text-anchor="${r ? (r > 9000 ? 'end' : 'middle') : 'start'}">${name} ${gloomAt(r, 0).toFixed(2)}</text>`);
  return o.join('\n');
}
const sheet = body => `<svg xmlns="http://www.w3.org/2000/svg" width="${S + PANEL}" height="${S}" viewBox="0 0 ${S + PANEL} ${S}" font-family="DejaVu Sans, Segoe UI, Arial, sans-serif"><rect width="${S + PANEL}" height="${S}" fill="#1a1e24"/>\n${body}\n</svg>`;

// ---------------------------------------------------------------- the run
fs.mkdirSync(OUT, { recursive: true });
const files = [];
for (const seed of SEEDS.length ? SEEDS : GEN.seeds) {
  const times = [];
  let t = performance.now();
  const W = generate(seed, name => {
    const now = performance.now();
    times.push([name, now - t]);
    t = now;
  });
  const ms = times.reduce((s, q) => s + q[1], 0), C = countOf(W);
  for (const [name, body] of [['world-gen', mapSvg(W, png(mapPicture(W), S, S), C, ms)], ['world-heights', heightsSvg(W, png(heightsPicture(W), S, S), C, times)]]) {
    files.push(path.join(OUT, `${name}-${seed}.svg`));
    fs.writeFileSync(files.at(-1), sheet(body));
  }
  console.log(`seed ${seed}: built in ${(ms / 1000).toFixed(2)} s (${times.map(q => `${q[0]} ${q[1].toFixed(0)}`).join(', ')} ms), print ${printOf(W)}`);
  console.log(`  rivers ${W.rivers.length}, lakes ${W.lakes.length}; ways ${C.roads.toFixed(1)} km, the Tract ${C.tract.toFixed(1)} km, rail ${C.rail.toFixed(1)} km; places ${W.places.length}, side places ${W.pois.length}, wrecks ${W.wrecks.length}, packs ${W.packs.length}`);
  console.log(`  the Tract: ${Math.round(C.near * 100)}% of it within ${POI.near} m of a place worth stopping for; forest ${Math.round(C.forest * 100)}% of the land; issues ${W.issues.length}${W.issues.map(i => '\n    ' + i.what).join('')}`);
}
if (process.env.PLAYWRIGHT) { // the same pictures as .jpg, drawn by a headless Chrome
  const { chromium } = await import(process.env.PLAYWRIGHT);
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: S + PANEL, height: S } });
  for (const file of files) {
    await page.goto(pathToFileURL(file).href);
    await page.screenshot({ path: file.replace(/\.svg$/, '.jpg'), type: 'jpeg', quality: 88 });
  }
  await browser.close();
  console.log(`${files.length} pictures as .svg and .jpg in ${OUT}`);
} else console.log(`${files.length} pictures as .svg in ${OUT} (set PLAYWRIGHT for .jpg too)`);
