// The road map's stage 2 (pillar 2, «hunt, don't commute»): from every place of the island she can reach, how many
// seconds she runs to the nearest thing worth stopping for — a pack of creatures, a chest, a place with people, a stop,
// a kit worth a look (a farm, a ruin, a camp: tools/lib/road-fill.js BIG and MID). The aim: on GOAL.share of the land she
// reaches, something within GOAL.secs. This is the «before»: it changes nothing in the game.
//   node tools/density-bot.js [--png <file>] [--json <file>]   (and <file>-bare.png: the same without the chests)
// Prints the share within GOAL.secs, by land and in all; the longest run to anything; the worst places. The picture: the
// island seen from above, a cell a pixel: green within 15 s, yellow 30, orange 60, red further, grey where she never
// comes, white dots the things. Deterministic: the same island, the same numbers (~1 min of the machine).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIsland } from '../shared/island.js';
import { HERO } from '../shared/config/core.js';
import { LANDS } from '../shared/config/worldgen.js';
import { chestAt, keyAt } from '../shared/chests.js';
import { CHESTS } from '../shared/config/chests.js';
import { BIG, MID, landOf } from './lib/road-fill.js';
import { density } from './lib/density.js';
import { png } from './lib/png.js';

export const GOAL = { secs: 15, share: 0.9 }; // s on foot; the share of the land she reaches (the road map's proof)
const GRID = { cell: 10, slope: 1, most: 120 }; // m a cell; the steepest rise per metre she runs up; s past which nothing is counted
const R = { pack: 25, chest: 6, stop: 20, place: 15 }; // m round a thing within which she is at it (a set's, a site's: its own r)
const ROADS = { near: 60, step: 10 }; // m: a pack this near the road counts (beyond its aggro: seen from the road, a step aside); m between two samples
const BANDS = [[15, [70, 170, 80]], [30, [225, 205, 60]], [60, [235, 135, 50]], [Infinity, [200, 55, 50]]]; // s → colour

const arg = name => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? null : process.argv[i + 1];
};

/** What is worth stopping for on the island: [{x, z, r, kind}]. */
export function worthStopping(W) {
  const out = [];
  for (const p of W.packs) if (p.layer !== 'drill' && p.layer !== 'test') out.push({ x: p.x, z: p.z, r: R.pack, kind: 'pack' }); // (the drill's dummies teach, they are no hunt)
  for (const s of W.sites) out.push({ x: s.x, z: s.z, r: s.r || R.place, kind: 'site' });
  for (const q of W.questPlaces || []) out.push({ x: q.x, z: q.z, r: q.r || R.place, kind: 'quest' });
  for (const s of W.stops || []) out.push({ x: s.x, z: s.z, r: R.stop, kind: 'stop' });
  for (const s of W.kits.sets) if (BIG.has(s.kind) || MID.has(s.kind)) out.push({ x: s.x, z: s.z, r: s.r, kind: s.kind });
  // a chest: the one alive in each square of the map (its first: the one a fresh world has)
  const half = W.island.g.half, seen = new Set();
  for (let x = -half; x < half; x += CHESTS.cell)
    for (let z = -half; z < half; z += CHESTS.cell) {
      const key = keyAt(x + 1, z + 1);
      if (seen.has(key)) continue;
      seen.add(key);
      const c = chestAt(W, key, 0);
      if (c) out.push({ x: c.x, z: c.z, r: R.chest, kind: 'chest' });
    }
  return out;
}

/** The measure (`skip`: kinds of things left out): {D, things, all: {share, cells}, lands: [{key, name, lv, share, cells}], longest, worst: [{x, z, secs, land}]}. */
export function measure(W, skip = []) {
  const things = worthStopping(W).filter(t => !skip.includes(t.kind)), half = W.island.g.half;
  const D = density(W, things, W.begin || W.start, { half, cell: GRID.cell, slope: GRID.slope, run: HERO.run, most: GRID.most });
  const by = new Map(), all = { near: 0, cells: 0 }, worst = [];
  let longest = 0;
  for (let c = 0; c < D.secs.length; c++) {
    if (!D.reach[c]) continue;
    const i = c % D.n, j = (c - i) / D.n, x = -half + (i + 0.5) * D.cell, z = -half + (j + 0.5) * D.cell, key = landOf(W, x, z), s = D.secs[c];
    const b = by.get(key) || by.set(key, { near: 0, cells: 0 }).get(key);
    b.cells++;
    all.cells++;
    if (s <= GOAL.secs) (b.near++, all.near++);
    longest = Math.max(longest, s);
    if (s > GOAL.secs * 4) worst.push({ x: Math.round(x), z: Math.round(z), secs: s, land: key });
  }
  // (the worst places, one a 500 m square: not the same gap twenty times)
  const squares = new Set(), sq = w => `${Math.floor(w.x / 500)},${Math.floor(w.z / 500)}`;
  const far = worst.sort((a, b) => b.secs - a.secs).filter(w => !squares.has(sq(w)) && squares.add(sq(w))).slice(0, 12);
  const lands = LANDS.filter(l => by.has(l.key)).map(l => ({ key: l.key, name: l.name, lv: l.lv, cells: by.get(l.key).cells, share: by.get(l.key).near / by.get(l.key).cells }));
  return { D, things, all: { cells: all.cells, share: all.near / Math.max(1, all.cells) }, lands, longest, worst: far };
}

/**
 * Along the roads (pillar 2, «the road itself is the hunt»): the share of the length of the roads that are driven, by
 * land, that has a pack's home within `near` m (sampled every `step` m). @returns {{key:string, km:number, share:number}[]}
 */
export function alongRoads(W, near = ROADS.near, step = ROADS.step) {
  const cell = 64, grid = new Map(), key = (i, k) => i * 4096 + k;
  for (const p of W.packs) if (p.layer !== 'drill' && p.layer !== 'test') (grid.get(key(Math.floor(p.x / cell), Math.floor(p.z / cell))) || grid.set(key(Math.floor(p.x / cell), Math.floor(p.z / cell)), []).get(key(Math.floor(p.x / cell), Math.floor(p.z / cell)))).push(p);
  const by = new Map();
  for (const rd of W.roads) {
    if (rd.rail || rd.mouth) continue;
    for (let i = 1; i < rd.pts.length; i++) {
      const [ax, az] = rd.pts[i - 1], [bx, bz] = rd.pts[i], L = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < L; s += step) {
        const x = ax + ((bx - ax) * s) / L, z = az + ((bz - az) * s) / L, land = landOf(W, x, z), b = by.get(land) || by.set(land, { n: 0, near: 0 }).get(land);
        let hit = false;
        for (let gi = Math.floor((x - near) / cell); gi <= Math.floor((x + near) / cell) && !hit; gi++)
          for (let gk = Math.floor((z - near) / cell); gk <= Math.floor((z + near) / cell) && !hit; gk++) hit = (grid.get(key(gi, gk)) || []).some(p => Math.hypot(p.x - x, p.z - z) <= near);
        b.n++;
        if (hit) b.near++;
      }
    }
  }
  return LANDS.filter(l => by.has(l.key)).map(l => ({ key: l.key, km: (by.get(l.key).n * step) / 1000, share: by.get(l.key).near / by.get(l.key).n }));
}

/** The picture: a cell a pixel. */
export function picture(M) {
  const { D, things } = M, n = D.n, rgb = new Uint8Array(n * n * 3);
  for (let c = 0; c < n * n; c++) rgb.set(!D.reach[c] ? [60, 64, 70] : BANDS.find(b => D.secs[c] <= b[0])[1], c * 3);
  for (const t of things) {
    const i = Math.floor((t.x + D.half) / D.cell), j = Math.floor((t.z + D.half) / D.cell);
    if (i >= 0 && j >= 0 && i < n && j < n) rgb.set([255, 255, 255], (j * n + i) * 3);
  }
  return png(rgb, n, n);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const t0 = Date.now(), W = buildIsland(), M = measure(W), pct = v => (100 * v).toFixed(1) + ' %', km2 = cells => ((cells * GRID.cell * GRID.cell) / 1e6).toFixed(1);
  const kinds = {};
  for (const t of M.things) kinds[t.kind] = (kinds[t.kind] || 0) + 1;
  console.log(`things worth stopping for: ${M.things.length} (${Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')})`);
  console.log(`the land she reaches: ${km2(M.all.cells)} km²; within ${GOAL.secs} s of something: ${pct(M.all.share)} (the aim: ${pct(GOAL.share)})`);
  for (const l of M.lands) console.log(`  ${l.name.padEnd(22)} lv ${(l.lv || []).join('–').padEnd(6)} ${km2(l.cells).padStart(6)} km²  ${pct(l.share).padStart(8)}`);
  // (a chest lies in every square of the map, a small hidden thing: the land without them is what the hunt itself gives)
  const bare = measure(W, ['chest']);
  console.log(`without the chests (${bare.things.length} things): ${pct(bare.all.share)}; by land: ${bare.lands.map(l => `${l.key} ${pct(l.share)}`).join(', ')}`);
  console.log(`along the roads, a pack within ${ROADS.near} m: ${alongRoads(W).map(l => `${l.key} ${pct(l.share)} of ${l.km.toFixed(0)} km`).join(', ')}`);
  console.log(`the longest run to anything: ${Number.isFinite(M.longest) ? M.longest.toFixed(0) + ' s' : `over ${GRID.most} s`}`);
  console.log('the worst places (x, z: the land):');
  for (const w of M.worst) console.log(`  ${w.x}, ${w.z}  ${Number.isFinite(w.secs) ? w.secs.toFixed(0) + ' s' : `> ${GRID.most} s`}  ${w.land}`);
  const file = arg('png') || 'tools/headless/out/density/density.png';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, picture(M));
  if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify({ all: M.all, lands: M.lands, longest: M.longest, worst: M.worst, things: kinds, bare: { all: bare.all, lands: bare.lands } }, null, 1));
  fs.writeFileSync(file.replace(/\.png$/, '-bare.png'), picture(bare));
  console.log(`the picture: ${file}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
