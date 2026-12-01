// The plan's shapes as questions about a point: how far inland of the continent's shore it lies (the plan's coast,
// its corners rounded, and the isles across the water), which region of the plan it is in (a land's polygon, or the
// nearest one), and where it lies by the ridge (how far from its line, how far along it, by which pass). Every shape
// is a number of config/worldgen.js (ISLAND, LANDS, RIDGE); nothing here knows a seed: the noise that makes a shore
// or a border wander is the terrain's (terrain.js). Only + - * / and square roots (det.js): the same on every machine.
import { ISLAND, LANDS, RIDGE } from '../config/worldgen.js';
import { sin, cos, TAU, hypot, clamp } from './det.js';
import { smooth } from '../noise.js';

/** A closed line through `pts` made smooth (Catmull-Rom's curve), `k` points for each of the plan's. */
export function smoothLoop(pts, k) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], d = pts[(i + 2) % n];
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
    }
  }
  return out;
}

/** An isle's shore: a round whose radius wanders with a few waves of its own (the plan's blob), as a closed line. */
function blob(I, n = 48) {
  const waves = [2, 3, 4, 5, 6, 7].map(k => [k, (I.amp / Math.sqrt(k)) * (0.6 + 0.4 * sin(I.seed * 12.9898 + k * 78.233) * sin(I.seed * 12.9898 + k * 78.233)), I.seed * 37.719 + k * 2.311]);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n, r = I.r * (1 + waves.reduce((sum, w) => sum + w[1] * sin(w[0] * a + w[2]), 0));
    out.push([I.at[0] + r * cos(a) * I.stretch[0], I.at[1] + r * sin(a) * I.stretch[1]]);
  }
  return out;
}

// a closed line as flat numbers for the inner loop, and its box
function loopOf(pts) {
  const n = pts.length, a = new Float64Array(n * 4);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    a.set([p[0], p[1], q[0] - p[0], q[1] - p[1]], i * 4);
    (x0 = Math.min(x0, p[0])), (x1 = Math.max(x1, p[0])), (z0 = Math.min(z0, p[1])), (z1 = Math.max(z1, p[1]));
  }
  return { a, n, x0, x1, z0, z1 };
}
/** How far inside a closed line a point lies, m (below 0: outside it, so far from it). */
function inside(L, x, z) {
  const { a, n } = L;
  let best = Infinity, odd = false;
  for (let i = 0; i < n; i++) {
    const ax = a[i * 4], az = a[i * 4 + 1], dx = a[i * 4 + 2], dz = a[i * 4 + 3], px = x - ax, pz = z - az;
    const t = clamp((px * dx + pz * dz) / (dx * dx + dz * dz || 1), 0, 1), ex = px - dx * t, ez = pz - dz * t, d = ex * ex + ez * ez;
    if (d < best) best = d;
    if (az > z !== az + dz > z && x < ax + (dx * (z - az)) / dz) odd = !odd;
  }
  return odd ? Math.sqrt(best) : -Math.sqrt(best);
}

const MAIN = loopOf(smoothLoop(ISLAND.coast, ISLAND.round)), ISLES = ISLAND.isles.map(I => loopOf(blob(I)));
/**
 * How far inland of the plan's shore a point lies, m (below 0: at sea, so far from the land), before the shore
 * wanders; `isle`: whether the land nearest to it is an isle's, not the continent's.
 * @returns {{d: number, isle: boolean}} (one object, written over at every call)
 */
export function shoreAt(x, z) {
  let d = inside(MAIN, x, z), isle = false;
  for (const L of ISLES) {
    if (d > 0) break; // (on the continent: no isle touches it)
    // (an isle further than the continent's shore is not asked: its box says so)
    if (x < L.x0 + d || x > L.x1 - d || z < L.z0 + d || z > L.z1 - d) continue;
    const q = inside(L, x, z);
    if (q > d) (d = q), (isle = true);
  }
  SHORE.d = d;
  SHORE.isle = isle;
  return SHORE;
}
const SHORE = { d: 0, isle: false };

const REGIONS = LANDS.map((L, id) => ({ id, loop: L.where ? loopOf(L.where.pts) : null })).filter(q => q.loop);
/** The land of the plan a point of the continent lies in: the region it is in, or the one nearest to it. */
export function regionAt(x, z) {
  let best = REGIONS[0].id, bd = -Infinity;
  for (const R of REGIONS) {
    const d = inside(R.loop, x, z);
    if (d >= 0) return R.id;
    if (d > bd) (bd = d), (best = R.id);
  }
  return best;
}

// the ridge's line, its lengths, and where its passes lie along it
const RP = RIDGE.pts, RLEN = [0];
for (let i = 1; i < RP.length; i++) RLEN.push(RLEN[i - 1] + hypot(RP[i][0] - RP[i - 1][0], RP[i][1] - RP[i - 1][1]));
/** The ridge's length, m. */
export const RIDGE_LEN = RLEN[RLEN.length - 1];
const along = (x, z) => {
  let bd = Infinity, bs = 0, side = 1;
  for (let i = 1; i < RP.length; i++) {
    const [ax, az] = RP[i - 1], dx = RP[i][0] - ax, dz = RP[i][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = hypot(x - ax - dx * t, z - az - dz * t);
    if (d < bd) (bd = d), (bs = RLEN[i - 1] + t * (RLEN[i] - RLEN[i - 1])), (side = dx * (z - az) - dz * (x - ax) < 0 ? 1 : -1);
  }
  return [bd * side, bs];
};
/** Where each pass lies along the ridge, m from its north end. */
export const PASS_AT = RIDGE.passes.map(q => along(q.at[0], q.at[1])[1]);
/**
 * Where a point lies by the ridge. d: m from its line (east of it: above 0, west: below); s: m along it from its north end; end: 0 at an end of the
 * ridge .. 1 from RIDGE.ends m into it (it runs out into the land); open: 0 in a pass .. 1 away from every pass;
 * pass: the pass nearest along the ridge (its place in RIDGE.passes).
 * @returns {{d: number, s: number, end: number, open: number, pass: number}} (one object, written over at every call)
 */
export function ridgeAt(x, z) {
  const [d, s] = along(x, z);
  let open = 1, pass = 0, near = Infinity;
  RIDGE.passes.forEach((q, i) => {
    const off = Math.abs(s - PASS_AT[i]);
    if (off < near) (near = off), (pass = i), (open = smooth(q.half, q.half + q.shoulder, off));
  });
  RIDGE_AT.d = d;
  RIDGE_AT.s = s;
  RIDGE_AT.end = smooth(0, RIDGE.ends, Math.min(s, RIDGE_LEN - s));
  RIDGE_AT.open = open;
  RIDGE_AT.pass = pass;
  return RIDGE_AT;
}
const RIDGE_AT = { d: 0, s: 0, end: 0, open: 1, pass: 0 };
