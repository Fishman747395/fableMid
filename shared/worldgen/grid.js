// The generator's grids and the few tools every layer needs: a heap, a blur, a distance from marked cells, a sample
// between cells. A grid is n x n numbers in a typed array, row by row from the north-west corner; `Grid` says where a
// cell lies in the world. No luck and no clock here.
import { GEN } from '../config/worldgen.js';

/**
 * A square grid over the island. n: cells a side; cell: m; x of a column ix is ix * cell - half (z the same by iz).
 * @typedef {{n:number, cell:number, half:number}} Grid
 */
/** The heights' grid, or one `k` times as coarse (its cells lie on every k-th of the fine one's). @returns {Grid} */
export const gridOf = (k = 1) => ({ n: Math.round(GEN.size / (GEN.cell * k)) + 1, cell: GEN.cell * k, half: GEN.size / 2 });

/** The eight neighbours of a cell: dx, dz and how far each is, in cells. */
export const NEAR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, -1, Math.SQRT2]];
/** The same for a grid of n cells a side, as numbers to add to a cell's own (for a cell not on the grid's edge). */
export const nearOf = n => Int32Array.from(NEAR, q => q[0] + q[1] * n);
export const NEAR_FAR = Float64Array.from(NEAR, q => q[2]);

/** A heap of numbered things, the least key first. (Things with equal keys come out in an order that depends only on
 *  the order they were pushed in: the same on every machine.) */
export class Heap {
  constructor(room = 1024) {
    this.keys = new Float64Array(room);
    this.vals = new Int32Array(room);
    this.size = 0;
    this.key = 0; // the key of what pop() gave last
  }
  push(key, val) {
    if (this.size === this.keys.length) {
      const k = new Float64Array(this.size * 2), v = new Int32Array(this.size * 2);
      k.set(this.keys);
      v.set(this.vals);
      this.keys = k;
      this.vals = v;
    }
    const { keys, vals } = this;
    let i = this.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= key) break;
      keys[i] = keys[p];
      vals[i] = vals[p];
      i = p;
    }
    keys[i] = key;
    vals[i] = val;
  }
  pop() {
    const { keys, vals } = this, top = vals[0], n = --this.size;
    this.key = keys[0];
    const key = keys[n], val = vals[n];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && keys[c + 1] < keys[c]) c++;
      if (key <= keys[c]) break;
      keys[i] = keys[c];
      vals[i] = vals[c];
      i = c;
    }
    keys[i] = key;
    vals[i] = val;
    return top;
  }
}

/** A grid's number between its cells: fx, fz are places in cells (not whole), kept inside the grid. */
export function sample(a, n, fx, fz) {
  if (fx < 0) fx = 0;
  else if (fx > n - 1) fx = n - 1;
  if (fz < 0) fz = 0;
  else if (fz > n - 1) fz = n - 1;
  let ix = Math.floor(fx), iz = Math.floor(fz);
  if (ix > n - 2) ix = n - 2;
  if (iz > n - 2) iz = n - 2;
  const tx = fx - ix, tz = fz - iz, i = ix + iz * n;
  return (a[i] * (1 - tx) + a[i + 1] * tx) * (1 - tz) + (a[i + n] * (1 - tx) + a[i + n + 1] * tx) * tz;
}
/** A grid's number at a place of the world, m. @param {Grid} g */
export const at = (a, g, x, z) => sample(a, g.n, (x + g.half) / g.cell, (z + g.half) / g.cell);
/** The cell a place of the world lies in (the nearest one, kept inside). @param {Grid} g */
export function cellAt(g, x, z) {
  const ix = Math.round((x + g.half) / g.cell), iz = Math.round((z + g.half) / g.cell);
  return Math.max(0, Math.min(g.n - 1, ix)) + Math.max(0, Math.min(g.n - 1, iz)) * g.n;
}

/** A grid blurred: every cell the mean of the square `r` cells round it, `passes` times (twice is nearly a bell). */
export function blur(src, n, r, passes = 2) {
  let a = Float32Array.from(src), b = new Float32Array(n * n);
  for (let p = 0; p < passes; p++) {
    for (let turn = 0; turn < 2; turn++) { // along x, then along z
      const step = turn ? n : 1, line = turn ? 1 : n;
      for (let l = 0; l < n; l++) {
        const o = l * line;
        let sum = 0;
        for (let k = -r; k <= r; k++) sum += a[o + Math.max(0, Math.min(n - 1, k)) * step];
        for (let k = 0; k < n; k++) {
          b[o + k * step] = sum / (2 * r + 1);
          sum += a[o + Math.min(n - 1, k + r + 1) * step] - a[o + Math.max(0, k - r) * step];
        }
      }
      [a, b] = [b, a];
    }
  }
  return a;
}

/** How far each cell is from the nearest marked one, m (the grid is changed in place: 0 where marked, Infinity elsewhere
 *  when it comes; a way along cells and diagonals, a few percent longer than the straight one). */
export function spread(d, n, cell) {
  const s = cell, q = cell * Math.SQRT2;
  for (let turn = 0; turn < 2; turn++) {
    const from = turn ? n - 1 : 0, to = turn ? -1 : n, by = turn ? -1 : 1;
    for (let iz = from; iz !== to; iz += by) {
      const up = iz - by;
      for (let ix = from; ix !== to; ix += by) {
        const i = ix + iz * n, left = ix - by;
        let v = d[i];
        if (left >= 0 && left < n && d[i - by] + s < v) v = d[i - by] + s;
        if (up >= 0 && up < n) {
          const j = ix + up * n;
          if (d[j] + s < v) v = d[j] + s;
          if (left >= 0 && left < n && d[j - by] + q < v) v = d[j - by] + q;
          if (ix + by >= 0 && ix + by < n && d[j + by] + q < v) v = d[j + by] + q;
        }
        d[i] = v;
      }
    }
  }
  return d;
}

/** A coarse grid (nc a side) made `k` times finer: the numbers between its cells are drawn straight. */
export function finer(src, nc, k) {
  const n = (nc - 1) * k + 1, out = new Float32Array(n * n);
  for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) out[ix + iz * n] = sample(src, nc, ix / k, iz / k);
  return out;
}

/** A line of points rounded off (Chaikin's corner cutting, `times` over); its two ends stay where they are. */
export function rounded(pts, times = 2) {
  for (let t = 0; t < times && pts.length > 2; t++) {
    const q = [pts[0]];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      q.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
    }
    q.push(pts[pts.length - 1]);
    pts = q;
  }
  return pts;
}
/** A line of points walked in steps of about `step` m: [x, z] every step, the two ends among them. */
export function walked(pts, step) {
  const out = [pts[0]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], d = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])), k = d ? Math.max(1, Math.round(d / step)) : 0;
    for (let j = 1; j <= k; j++) out.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
  }
  return out;
}
