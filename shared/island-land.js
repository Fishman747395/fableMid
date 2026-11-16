// The island's ground (island.js buildIsland): the generator's heights, a number every 20 m, made the ground of the
// game. Between the generator's cells a height is a smooth curve through them (straight lines between cells 20 m
// apart would be a crease every 20 m, and a cell's own height held flat a step at every fourth metre); the rim gets
// its belt of cliffs (ISLE.cliff), whose rock is a wall (W.vegCell's boxes); the rivers' beds are cut into it
// (island-rivers.js W.riverCut), then the roads' beds are cut and banked into it (island-roads.js W.bedAt); and the ground itself is the triangles of the 4 m mesh the page draws
// (client/terrain.js), so that nobody floats over it or sinks into it:
//   W.heightAt(x, z)      the height of the land anywhere, m over the sea
//   W.meshHeightAt(x, z)  the same, as the mesh takes it at its points
//   W.groundAt(x, z)      the ground: the mesh's own triangle there
//   W.slopeAt(x, z)       {sx, sz: its rise a metre along x and z; s: how steep it is}
//   W.surfaceAt           the same ground: the island has no kerb (the bridges' decks: island-roads.js floorAt, standAt)
//   W.vegCell(ix, iz)     the walls of a 64 m cell that are the land's own: the cliffs' rock ({objs: none, boxes})
// Plain functions of the generated world: no DOM, no three.js, no Math.random, no clock.
import { MESH_STEP } from './world/util.js';
import { ISLE } from './config/island.js';
import { LAND } from './config/worldgen.js';
import { sin, cos } from './worldgen/det.js';

const SQ = 64; // the mesh's points a side of a kept square (256 m: the squares the page loads the land in)

// a smooth curve through b and c (a before them, d after), at t of the way from b to c (Catmull-Rom)
const curve = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

/** A height of the generator's as it is on the island: on the rim's belt of cliffs (ISLE.cliff) the upper ledge over the face, the lower one under it. */
export function ledged(b) {
  const C = ISLE.cliff;
  if (b <= C.from || b >= C.to) return b;
  return b > C.at ? C.to - (C.to - b) * C.ledge : C.from + (b - C.from) * C.ledge;
}

/** Gives the map W its ground, from the generated world G (worldgen/index.js generate). */
export function land(W, G) {
  const { g, h } = G, n = g.n, C = ISLE.cliff, S = MESH_STEP;
  // the generator's height at a cell (past the grid: its edge's, the sea's bottom)
  const cell = (ix, iz) => h[(ix < 0 ? 0 : ix >= n ? n - 1 : ix) + (iz < 0 ? 0 : iz >= n ? n - 1 : iz) * n];
  const row = (ix, iz, t) => curve(cell(ix - 1, iz), cell(ix, iz), cell(ix + 1, iz), cell(ix + 2, iz), t);
  /** The generator's land, smooth between its cells. */
  const smooth = (x, z) => {
    const fx = (x + g.half) / g.cell, fz = (z + g.half) / g.cell, ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix;
    return curve(row(ix, iz - 1, tx), row(ix, iz, tx), row(ix, iz + 1, tx), row(ix, iz + 2, tx), fz - iz);
  };
  // ---- the west wall (ISLE.wall): a fin of rock from the rim's face across the west cliffs and out into the sea,
  // along one bearing from МИД (the plan's degrees: 0 east, anticlockwise). Its sides are sheer, and sheer rock by
  // it is a wall (W.vegCell below), as the rim's face is: by the slope's rules alone the cliffs stop nobody.
  const WL = ISLE.wall, ux = cos((WL.at * Math.PI) / 180), uz = -sin((WL.at * Math.PI) / 180), reach = WL.top + WL.h / WL.slope;
  let w1 = g.half, w0;
  while (w1 > 0 && smooth(ux * w1, uz * w1) <= 0) w1 -= 10; // (the shore on that bearing)
  for (w0 = w1; w0 > 0 && smooth(ux * w0, uz * w0) < C.at + WL.past; ) w0 -= 10; // (inside the rim's face)
  w1 += WL.sea;
  W.wall = { x0: ux * w0, z0: uz * w0, x1: ux * w1, z1: uz * w1, reach }; // (its line, for the tests and the map)
  const fin = (x, z) => {
    const across = Math.abs(z * ux - x * uz), along = x * ux + z * uz;
    if (across >= reach || along < w0 - reach || along > w1 + reach) return 0;
    const out = along < w0 ? w0 - along : along > w1 ? along - w1 : 0, d = out ? Math.sqrt(out * out + across * across) : across; // (round ends)
    return d <= WL.top ? WL.h : d >= reach ? 0 : WL.h - (d - WL.top) * WL.slope;
  };
  // ---- the sea's bottom under the west cliffs falls steeply: nobody wades along their foot. foot: 0..1 a cell, 1
  // at the cliffs' shore, fading to none WL.near m from it (slower than the bottom itself falls: no bar off the shore)
  const foot = new Float32Array(n * n), nearCells = Math.round(WL.near / g.cell);
  for (let c = 0; c < n * n; c++) {
    if (G.land[c] !== LAND.cliffs) continue;
    const ix = c % n, iz = (c - ix) / n;
    if (cell(ix - 1, iz) > 0 && cell(ix + 1, iz) > 0 && cell(ix, iz - 1) > 0 && cell(ix, iz + 1) > 0) continue; // (not on the shore)
    for (let b = -nearCells; b <= nearCells; b++)
      for (let a = -nearCells; a <= nearCells; a++) {
        const jx = ix + a, jz = iz + b, k = 1 - Math.sqrt(a * a + b * b) / (nearCells + 1);
        if (jx >= 0 && jz >= 0 && jx < n && jz < n && k > foot[jx + jz * n]) foot[jx + jz * n] = k;
      }
  }
  const deepen = (x, z, b) => {
    const fx = (x + g.half) / g.cell, fz = (z + g.half) / g.cell, ix = Math.floor(fx), iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix >= n - 1 || iz >= n - 1) return b;
    const tx = fx - ix, tz = fz - iz, c = ix + iz * n, k = (foot[c] * (1 - tx) + foot[c + 1] * tx) * (1 - tz) + (foot[c + n] * (1 - tx) + foot[c + n + 1] * tx) * tz;
    return b - WL.deep * k * Math.min(1, -b / WL.lip);
  };
  // (the belt of cliffs, then the rivers' beds: island-rivers.js gave W.riverCut before this; then the west wall; then the places' lots)
  const bare = (x, z) => {
    const b = smooth(x, z);
    const cut = W.riverCut(x, z, b < 0 ? deepen(x, z, b) : ledged(b)) + fin(x, z);
    return W.lotCut ? W.lotCut(x, z, cut) : cut; // (the places' lots, levelled into it once they are found: island-places.js)
  };
  // (the roads' beds are cut and banked into it once the roads are laid: island-roads.js gives W.bedAt)
  W.heightAt = (x, z) => (W.bedAt ? W.bedAt(x, z, bare(x, z)) : bare(x, z));

  // The mesh's heights, kept by squares of SQ points a side (asked for again and again: every step of every body).
  // A square is made when first asked for; the map stays the same whatever was asked and forgotten.
  const squares = new Map();
  let lastKey = NaN, last = null;
  const point = (i, j) => {
    const ci = Math.floor(i / SQ), cj = Math.floor(j / SQ), key = ci * 8192 + cj;
    if (key !== lastKey) {
      let sq = squares.get(key);
      if (!sq) {
        if (squares.size >= ISLE.keep) squares.clear();
        sq = new Float32Array(SQ * SQ);
        for (let b = 0; b < SQ; b++) for (let a = 0; a < SQ; a++) sq[b * SQ + a] = W.heightAt((ci * SQ + a) * S, (cj * SQ + b) * S);
        squares.set(key, sq);
      }
      lastKey = key;
      last = sq;
    }
    return last[(j - cj * SQ) * SQ + (i - ci * SQ)];
  };
  // the mesh's triangle over a place: its height there and its rise along x and z (two triangles a cell, as the mesh)
  const tri = (x, z) => {
    const gx = x / S, gz = z / S, i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
    if (fx + fz <= 1) {
      const h00 = point(i, j), sx = (point(i + 1, j) - h00) / S, sz = (point(i, j + 1) - h00) / S;
      return { h: h00 + sx * S * fx + sz * S * fz, sx, sz };
    }
    const h11 = point(i + 1, j + 1), sx = (h11 - point(i, j + 1)) / S, sz = (h11 - point(i + 1, j)) / S;
    return { h: h11 - sx * S * (1 - fx) - sz * S * (1 - fz), sx, sz };
  };
  W.meshHeightAt = (x, z) => point(Math.round(x / S), Math.round(z / S));
  W.groundAt = (x, z) => tri(x, z).h;
  W.slopeAt = (x, z) => {
    const { sx, sz } = tri(x, z);
    return { sx, sz, s: Math.sqrt(sx * sx + sz * sz) }; // (a square root is the same on every machine: the page and its server build one map)
  };
  W.surfaceAt = W.groundAt;

  // ---- the cliffs' rock: every cell of the mesh the face runs through is a wall (a box of W.col), found when its
  // 64 m cell is first asked for, as the old map's plants are (W.vegCell: {objs, boxes}); most of the island has none
  const VC = W.VC, per = VC / S, top = C.from + (C.at - C.from) * C.ledge, cells = new Map(); // top: the lower ledge is nowhere higher
  const NONE = Object.freeze({ objs: Object.freeze([]), boxes: Object.freeze([]) });
  const belt = (x, z) => {
    const v = cell(Math.round((x + g.half) / g.cell), Math.round((z + g.half) / g.cell));
    return v > C.from - C.near && v < C.to + C.near;
  };
  W.vegCell = (ix, iz) => {
    const x0 = ix * VC, z0 = iz * VC;
    // (the generator's cells in and round this one: none of them near the belt's heights, no face)
    let any = false;
    for (let a = -g.cell; a <= VC + g.cell && !any; a += g.cell) for (let b = -g.cell; b <= VC + g.cell && !any; b += g.cell) any = belt(x0 + a, z0 + b);
    // (by the west wall: there every sheer cell is rock)
    const cx = x0 + VC / 2, cz = z0 + VC / 2, along = cx * ux + cz * uz, sheer = Math.abs(cz * ux - cx * uz) < reach + VC && along > w0 - reach - VC && along < w1 + reach + VC;
    if (!any && !sheer) return NONE;
    const key = ix * 4096 + iz;
    let c = cells.get(key);
    if (c) return c;
    const boxes = [], i0 = ix * per, j0 = iz * per;
    for (let b = 0; b < per; b++)
      for (let a = 0; a < per; a++) {
        const h00 = point(i0 + a, j0 + b), h10 = point(i0 + a + 1, j0 + b), h01 = point(i0 + a, j0 + b + 1), h11 = point(i0 + a + 1, j0 + b + 1);
        const low = Math.min(h00, h10, h01, h11), high = Math.max(h00, h10, h01, h11);
        if ((low <= top && high > top + 1) || (sheer && high - low > WL.steep * S)) boxes.push({ minX: (i0 + a) * S, maxX: (i0 + a + 1) * S, minZ: (j0 + b) * S, maxZ: (j0 + b + 1) * S, small: false });
      }
    c = boxes.length ? { objs: NONE.objs, boxes } : NONE;
    if (cells.size >= ISLE.keep) cells.clear();
    cells.set(key, c);
    return c;
  };
}
