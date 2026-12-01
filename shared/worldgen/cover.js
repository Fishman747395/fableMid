// What lies on the land: how wet the ground is, what it is by its height and wetness inside its land (BIOME), where
// the thick forests stand; and the darkness by the distance to МИД, for the look to read later.
import { GEN, STREAM, ISLAND, LAND, LANDS, BIOME, GROUND, FOREST, GLOOM, PLACES, MID, fromMid } from '../config/worldgen.js';
import { hypot, clamp } from './det.js';
import { sample, spread } from './grid.js';
import { waves, onSalt } from './terrain.js';

/** How dark the world is at a place, 0 (the day of Город Надежды) .. 1 (МИД's night): by how far МИД is, and by nothing else. */
export function gloomAt(x, z) {
  const r = fromMid(x, z);
  for (let i = 1; i < GLOOM.length; i++) if (r < GLOOM[i][0]) return GLOOM[i - 1][1] + ((GLOOM[i][1] - GLOOM[i - 1][1]) * (r - GLOOM[i - 1][0])) / (GLOOM[i][0] - GLOOM[i - 1][0]);
  return GLOOM[GLOOM.length - 1][1];
}

const BARE = new Set([LAND.rim, LAND.pass, LAND.rift, LAND.ridge]); // rock whatever grows elsewhere

// the view from the start (FOREST.view): its line from the place towards МИД
const V = FOREST.view, [VX, VZ] = PLACES.find(q => q.key === V.from).at, VL = hypot(MID[0] - VX, MID[1] - VZ), VU = [(MID[0] - VX) / VL, (MID[1] - VZ) / VL];
/**
 * How far into the view from the start a point lies (FOREST.view): 1 and more on its line, 0 at its edge (its plain
 * edge, not wandering), below 0 outside it (in its own widths). Nothing tall stands where this is over 0.
 */
export function viewAt(x, z) {
  const t = (x - VX) * VU[0] + (z - VZ) * VU[1];
  if (t < 0 || t > V.len) return -Infinity;
  const half = V.w[0] + V.w[1] * t;
  return 1 - Math.abs((x - VX) * VU[1] - (z - VZ) * VU[0]) / half;
}

/** W.slope (how steep each cell is, m a metre), W.wet (0..1), W.biome (BIOME), W.forest (0: none .. 255: the thickest). */
export function cover(W, seed) {
  const { g, gc, h, land, shore } = W, n = g.n, N = n * n;
  const slope = (W.slope = new Float32Array(N)), wet = (W.wet = new Float32Array(N).fill(Infinity)), biome = (W.biome = new Uint8Array(N)), forest = (W.forest = new Uint8Array(N));
  for (let iz = 0; iz < n; iz++)
    for (let ix = 0; ix < n; ix++) {
      const i = ix + iz * n, x0 = ix > 0 ? i - 1 : i, x1 = ix < n - 1 ? i + 1 : i, z0 = iz > 0 ? i - n : i, z1 = iz < n - 1 ? i + n : i;
      slope[i] = hypot((h[x1] - h[x0]) / ((x1 - x0) * g.cell), (h[z1] - h[z0]) / (((z1 - z0) / n) * g.cell));
      if (W.lake[i]) wet[i] = 0;
    }
  spread(wet, n, g.cell); // (now: m to the nearest lake)
  // the forest likes a noise of its own, wet ground and level ground; in each land the cells it likes best are forest,
  // as many of them as the plan's share of that land
  const liking = new Float32Array(N), patches = waves(seed ^ STREAM.forest, FOREST.wave, FOREST.octaves), nc = gc.n, coarse = new Float32Array(nc * nc);
  for (let iz = 0; iz < nc; iz++) for (let ix = 0; ix < nc; ix++) coarse[ix + iz * nc] = patches(ix * gc.cell - gc.half, iz * gc.cell - gc.half);
  const BINS = 4096, LOW = -2, WIDTH = 4 / BINS, counts = LANDS.map(() => new Int32Array(BINS)), cells = new Int32Array(LANDS.length);
  for (let iz = 0; iz < n; iz++)
    for (let ix = 0; ix < n; ix++) {
      const i = ix + iz * n, l = land[i], L = LANDS[l];
      if (l === LAND.sea) continue;
      cells[l]++;
      wet[i] = (L.damp || 0) + (1 - (L.damp || 0)) * clamp(1 - wet[i] / GROUND.reach, 0, 1);
      let b = BIOME.plain;
      if (onSalt(ix * g.cell - g.half, iz * g.cell - g.half)) b = BIOME.salt;
      else if (h[i] >= GROUND.snow) b = BIOME.snow;
      else if (BARE.has(l) || slope[i] >= GROUND.rock) b = BIOME.rock;
      else if (shore[i] < ISLAND.beach.w && h[i] < ISLAND.beach.h) b = BIOME.beach;
      else if (L.snow) b = BIOME.snow; // (a land under snow: its firs grow in it)
      else if (wet[i] >= GROUND.wet) b = BIOME.wet;
      else if (h[i] >= L.high) b = BIOME.high;
      biome[i] = b;
      if (!L.forest || W.lake[i] || slope[i] > FOREST.none || (b !== BIOME.plain && b !== BIOME.wet && b !== BIOME.high && !(L.snow && b === BIOME.snow))) continue;
      liking[i] = sample(coarse, nc, ix / GEN.coarse, iz / GEN.coarse) + FOREST.wet * wet[i] - FOREST.steep * slope[i] + 2; // (above 0: it may grow here)
      counts[l][clamp(Math.floor((liking[i] - 2 - LOW) / WIDTH), 0, BINS - 1)]++;
    }
  const least = LANDS.map((L, l) => { // the least liking that is still forest, in each land
    let want = Math.round((L.forest || 0) * cells[l]), bin = BINS;
    while (bin > 0 && want > 0) want -= counts[l][--bin];
    return LOW + bin * WIDTH;
  });
  for (let i = 0; i < N; i++) {
    if (!liking[i] || liking[i] - 2 < least[land[i]]) continue;
    // the view from the start: none in it, thinner by it (its edge wanders by the forests' own noise). Taken out after
    // the forests are chosen: the forest elsewhere is as it was, the land a little less wooded
    const x = (i % n) * g.cell - g.half, z = Math.floor(i / n) * g.cell - g.half, t = (x - VX) * VU[0] + (z - VZ) * VU[1];
    if (t >= 0 && t <= V.len) {
      const half = V.w[0] + V.w[1] * t, p = sample(coarse, nc, (i % n) / GEN.coarse, Math.floor(i / n) / GEN.coarse);
      const past = Math.abs((x - VX) * VU[1] - (z - VZ) * VU[0]) - half * (1 + V.wander * 2 * p); // (m past its wandering edge)
      if (past < 0 || liking[i] - 2 - least[land[i]] < clamp(1 - past / V.soft, 0, 1) * FOREST.edge * 2) continue;
    }
    forest[i] = Math.round(255 * (0.35 + 0.65 * clamp((liking[i] - 2 - least[land[i]]) / FOREST.edge, 0, 1)));
    if (!LANDS[land[i]].snow) biome[i] = BIOME.forest; // (under a snow land's firs the ground is snow still)
  }
}
