// Pictures of the generated world from above (shared/worldgen), in the plan's own view (plan v8, «Хребет со льдом»:
// a square of 1000 x 1000, 10 m a pixel, north up): the lands in their colours with the relief's shade, the forests,
// the water, the ways, the places with their names, the doors, the field bosses, the packs. For each seed:
//   world-gen-<seed>.svg (and .png, where rsvg-convert is at hand), world-heights-<seed>.png (the heights alone)
//   node tools/worldgen/render.mjs [folder] [seed...]       (the folder: tools/headless/out/worldgen; the seeds: GEN.seeds)
// The colours are the picture's own; every number of the world is the generator's.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { GEN, LAND, LANDS, BIOME, RIDGE, FERRY, BY_HOPE, MID } from '../../shared/config/worldgen.js';
import { generate, printOf } from '../../shared/worldgen/index.js';
import { png } from '../lib/png.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2), OUT = path.resolve(args.find(a => !/^\d+$/.test(a)) || path.join(ROOT, 'tools/headless/out/worldgen'));
const SEEDS = args.filter(a => /^\d+$/.test(a)).map(Number);
const S = 2000, PX = S / GEN.size, X = x => ((x + GEN.size / 2) * PX).toFixed(1); // the picture's side, px; px a metre

const LAND_RGB = { sea: [120, 170, 198], hope: [176, 208, 128], meadows: [196, 212, 124], desert: [232, 204, 132], woods: [150, 190, 122], tundra: [196, 206, 180], ice: [232, 240, 246],
  swamps: [142, 168, 140], pass: [186, 174, 150], crags: [182, 174, 196], isle: [200, 196, 160], heart: [104, 84, 110], rim: [140, 134, 140], peak: [60, 40, 80], rift: [30, 12, 48], ridge: [150, 142, 136] };
const CANOPY = { hope: [66, 136, 74], meadows: [74, 140, 66], desert: [140, 150, 70], woods: [40, 104, 64], tundra: [96, 128, 100], ice: [120, 150, 150], swamps: [48, 98, 84], crags: [92, 100, 110], isle: [70, 130, 80] };
const TIER = { D: '#ffffff', C: '#58d058', B: '#4aa3ff', A: '#c46cff', S: '#ff9a2e' };
const ROAD = { tract: [5, '#7a4a1e'], side: [3.4, '#8a6a4a'], lane: [1.6, '#a08460'], rail: [1.6, '#555'] };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function raster(W, heightsOnly) {
  const { g, h, land, biome, forest, lake } = W, n = g.n, rgb = new Uint8Array(S * S * 3);
  for (let py = 0; py < S; py++)
    for (let px = 0; px < S; px++) {
      const fx = (px / S) * (n - 1), fz = (py / S) * (n - 1), ix = Math.min(n - 2, Math.floor(fx)), iz = Math.min(n - 2, Math.floor(fz)), i = Math.round(fx) + Math.round(fz) * n, j = ix + iz * n;
      const tx = fx - ix, tz = fz - iz, y = (h[j] * (1 - tx) + h[j + 1] * tx) * (1 - tz) + (h[j + n] * (1 - tx) + h[j + n + 1] * tx) * tz;
      // the relief's shade: the light from the north-west
      const sx = (h[j + 1] - h[j]) / g.cell, sz = (h[j + n] - h[j]) / g.cell, shade = Math.max(0.45, Math.min(1.35, 1 + 1.6 * (sx + sz) * (land[i] === LAND.sea ? 0.3 : 1)));
      let c;
      if (heightsOnly) c = land[i] === LAND.sea ? [60, 90, 130] : y < 60 ? [90 + y * 2, 150 + y, 90] : y < 300 ? [210 - (y - 60) / 4, 200 - (y - 60) / 3, 120] : [150 + Math.min(105, (y - 300) / 4), 150 + Math.min(105, (y - 300) / 4), 160 + Math.min(95, (y - 300) / 4)];
      else {
        const key = LANDS[land[i]].key;
        c = LAND_RGB[key];
        if (land[i] === LAND.sea) c = y < -20 ? [96, 150, 184] : c;
        else if (lake[i]) c = [116, 168, 204];
        else if (biome[i] === BIOME.salt) c = [206, 228, 242];
        else if (biome[i] === BIOME.beach) c = [226, 214, 170];
        else if (biome[i] === BIOME.snow && key !== 'ice') c = [244, 246, 250];
        else if (biome[i] === BIOME.rock) c = [134, 128, 124];
        if (forest[i] > 76 && CANOPY[key] && !lake[i]) c = c.map((v, k) => v + (CANOPY[key][k] - v) * 0.8);
      }
      const o = (px + py * S) * 3;
      for (let k = 0; k < 3; k++) rgb[o + k] = Math.max(0, Math.min(255, c[k] * shade));
    }
  return png(rgb, S, S);
}

function svgOf(W, seed, img) {
  const out = [`<svg xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink' width='${S}' height='${S}' viewBox='0 0 ${S} ${S}' font-family='DejaVu Sans, Arial, sans-serif'>`,
    `<image width='${S}' height='${S}' xlink:href='data:image/png;base64,${img.toString('base64')}'/>`];
  const text = (x, z, s, size = 22, fill = '#1e160f', anchor = 'middle', weight = 700) =>
    out.push(`<text x='${X(x)}' y='${X(z)}' font-size='${size}' font-weight='${weight}' fill='${fill}' text-anchor='${anchor}' stroke='#fff' stroke-width='${size / 6}' paint-order='stroke'>${esc(s)}</text>`);
  // the ways
  for (const kind of ['lane', 'rail', 'side', 'tract'])
    for (const way of W.ways) {
      if (way.kind !== kind) continue;
      const [w, col] = ROAD[kind];
      for (const part of way.parts) {
        const d = part.pts.map((q, i) => (i ? 'L' : 'M') + X(q[0]) + ',' + X(q[1])).join('');
        out.push(`<path d='${d}' fill='none' stroke='#fff8e6' stroke-width='${w + 2.4}' stroke-linecap='round' stroke-linejoin='round'/><path d='${d}' fill='none' stroke='${way.straight ? '#222' : col}' stroke-width='${w}' stroke-linecap='round' stroke-linejoin='round'${way.hamlet ? " stroke-dasharray='8 5'" : ''}/>`);
      }
    }
  out.push(`<path d='M${X(FERRY.at[0])},${X(FERRY.at[1])}L${X(FERRY.to[0])},${X(FERRY.to[1])}' stroke='#1f4660' stroke-width='3' stroke-dasharray='3 9' stroke-linecap='round'/>`);
  // the packs by their tiers, the stops, the side places
  for (const q of W.packs) out.push(`<circle cx='${X(q.x)}' cy='${X(q.z)}' r='3.2' fill='${TIER[q.tier]}' stroke='#222' stroke-width='0.8'/>`);
  for (const q of W.stops || []) out.push(`<rect x='${X(q.x) - 4}' y='${X(q.z) - 4}' width='8' height='8' fill='${q.kind === 'villa' ? '#e0508c' : '#f0c040'}' stroke='#222' stroke-width='1'/>`);
  for (const q of W.pois) {
    if (q.kind === 'boss') out.push(`<circle cx='${X(q.x)}' cy='${X(q.z)}' r='13' fill='#c62828' stroke='#fff' stroke-width='3'/><text x='${X(q.x)}' y='${+X(q.z) + 7}' font-size='20' text-anchor='middle' fill='#fff'>♛</text>`);
    else out.push(`<circle cx='${X(q.x)}' cy='${X(q.z)}' r='4.5' fill='${{ quest: '#ffd640', race: '#3c78e6', mark: '#fafafa', farm: '#b0e078', ghost: '#808084', odd: '#aa5aff', spring: '#82cdff' }[q.kind]}' stroke='#222' stroke-width='1'/>`);
  }
  for (const q of W.hamlets || []) (out.push(`<circle cx='${X(q.x)}' cy='${X(q.z)}' r='7' fill='#fff' stroke='#7a4a1e' stroke-width='3'/>`), text(q.x, q.z - 80, q.name, 15, '#3d3125', 'middle', 400));
  // the places of the plan
  for (const q of W.places) {
    const big = q.kind === 'hub' || q.kind === 'start', town = big || q.kind === 'town';
    if (q.kind === 'door') out.push(`<rect x='${X(q.x) - 9}' y='${X(q.z) - 9}' width='18' height='18' rx='4' fill='#fff8e6' stroke='#3a2a3a' stroke-width='3'/>`), text(q.x + 110, q.z + 35, `${q.name} · ${q.lv[0]}–${q.lv[1]}`, 16, '#1e160f', 'start');
    else if (q.kind === 'pit') out.push(`<circle cx='${X(q.x)}' cy='${X(q.z)}' r='10' fill='#fff8e6' stroke='#3a2a3a' stroke-width='3'/>`), text(q.x + 110, q.z + 35, q.name, 18, '#1e160f', 'start');
    else {
      out.push(`<circle cx='${X(q.x)}' cy='${X(q.z)}' r='${big ? 15 : town ? 11 : 7}' fill='${q.key === 'harbour' || q.key === 'hope' ? '#c62828' : town ? '#1e160f' : '#fff'}' stroke='${town ? '#fff' : '#1e160f'}' stroke-width='3'/>`);
      text(q.x, q.z - (town ? 120 : 80), q.name, town ? 26 : 17, '#1e160f', 'middle', town ? 700 : 400);
    }
  }
  for (const [key, q] of Object.entries(BY_HOPE)) text(q[0], q[1], key === 'portals' ? '◎ порталы' : '✕ арена дня', 15, '#4a2a8a');
  for (const q of RIDGE.passes) text(q.at[0], q.at[1] + 130, q.name, 15, '#3d3125', 'middle', 400);
  text(MID[0], MID[1] - 60, 'МИД', 26, '#fff');
  for (const q of W.issues) (out.push(`<circle cx='${X(q.at[0])}' cy='${X(q.at[1])}' r='18' fill='none' stroke='#f0f' stroke-width='4'/>`), text(q.at[0], q.at[1] + 160, q.what, 14, '#a000a0'));
  // the lands' names and levels, the scale
  const mid = LANDS.map(() => [0, 0, 0]);
  for (let i = 0; i < W.land.length; i += 7) (mid[W.land[i]][0] += (i % W.g.n) * W.g.cell - W.g.half), (mid[W.land[i]][1] += Math.floor(i / W.g.n) * W.g.cell - W.g.half), mid[W.land[i]][2]++;
  LANDS.forEach((L, id) => L.lv && mid[id][2] && text(mid[id][0] / mid[id][2], mid[id][1] / mid[id][2] + 260, `${L.name} · ${L.tier} ${L.lv[0]}–${L.lv[1]}`, 20, '#3a2a4a'));
  out.push(`<rect x='60' y='${S - 70}' width='${1000 * PX}' height='8' fill='#1e160f'/>`);
  text(-GEN.size / 2 + 300 + 500, GEN.size / 2 - 400, '1 км', 20);
  text(-GEN.size / 2 + 1500, -GEN.size / 2 + 250, `seed ${seed} · ${printOf(W)}`, 20, '#1e160f');
  out.push('</svg>');
  return out.join('\n');
}

fs.mkdirSync(OUT, { recursive: true });
for (const seed of SEEDS.length ? SEEDS : GEN.seeds) {
  const W = generate(seed), file = path.join(OUT, `world-gen-${seed}.svg`);
  fs.writeFileSync(file, svgOf(W, seed, raster(W, false)));
  fs.writeFileSync(path.join(OUT, `world-heights-${seed}.png`), raster(W, true));
  try {
    execFileSync('rsvg-convert', ['-o', file.replace(/\.svg$/, '.png'), file]);
  } catch { /* (no rsvg-convert here: the .svg opens in any browser) */ }
  console.log(`seed ${seed}: ${file}${W.issues.length ? ' · issues: ' + W.issues.map(q => q.what).join('; ') : ''}`);
}
