// The island's rivers (island.js buildIsland): the generator's rivers, lines from cell to cell with the water's level
// and width at each point, made rivers of the game: their corners rounded, their beds cut into the land.
//   W.rivers             the rivers as lines: {pts: [x, z], wl: the water's level at each, ws: its width at each,
//                        w: its mean width, to: where it ends ('sea', 'lake', 'river', 'rift')}
//   W.riverAt(x, z, R)   the river whose water is within R m of a place: {d: m from its middle, wl: the water's level
//                        there, r: {w: its width there}, half: m from its middle to its bed's edge, side: 1 on
//                        its left bank (looking down it), -1 on its right}; null: none
//   W.riverCut(x, z, h)  the land's height h with the rivers' beds in it (island-land.js asks it, before the roads'
//                        beds: a road's bed lies over a river's, as a ford; a bridge leaves it alone)
// A bed: across it a bowl, deepest in the middle (ISLE.river.deep by its width: deeper than one wades, so a river is
// crossed by a bridge or a ford and nowhere else), up to the water's level `bank` m past the water's own width; from
// there the bank rises, steeper and steeper, and the land is cut down to it where it stood higher. At a river's head
// the bed is shallow: one walks round it there.
// Plain functions of the generated world: no DOM, no three.js, no Math.random, no clock; only + - * / and square roots.
import { ISLE } from './config/island.js';
import { ledged } from './island-land.js';

const RC = 32; // m: the squares the rivers' stretches are kept in

/** Gives the map W its rivers, from the generated world G (before its ground: island-land.js land asks W.riverCut). */
export function rivers(W, G) {
  const R = ISLE.river, V = R.levee, mean = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);
  // ---- the lines: the generator's, their corners cut (they run from cell to cell). A river's level on the rim's
  // belt of cliffs is the belt's (the land there is moved: island-land.js); one that ends in the sea ends at the sea's level
  W.rivers = G.rivers.map(r => {
    let line = r.pts.map((p, i) => [p[0], p[1], r.to === 'sea' ? Math.max(0, ledged(r.y[i])) : ledged(r.y[i]), r.w[i]]);
    for (let t = 0; t < R.round && line.length > 2; t++) {
      const out = [line[0]];
      for (let i = 0; i + 1 < line.length; i++) {
        const a = line[i], b = line[i + 1];
        out.push(a.map((v, q) => v * 0.75 + b[q] * 0.25), a.map((v, q) => v * 0.25 + b[q] * 0.75));
      }
      out.push(line[line.length - 1]);
      line = out;
    }
    const ws = line.map(p => p[3]);
    return { pts: line.map(p => [p[0], p[1]]), wl: line.map(p => p[2]), ws, w: mean(ws), to: r.to };
  });

  // ---- the stretches, by squares: every stretch whose bed or bank may reach a square
  // a stretch's numbers, eleven in a row: ax, az, sx, sz, 1 / its length², the level, the width and the depth at its two ends
  const S = [], grid = new Map(), far = R.bank + R.reach;
  const depth = (w, along) => {
    const t = along >= R.head[1] ? 1 : along / R.head[1];
    return Math.min(R.deep[2], R.deep[0] + R.deep[1] * w) * (R.head[0] + (1 - R.head[0]) * t * t * (3 - 2 * t));
  };
  for (const r of W.rivers) {
    let along = 0;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const a = r.pts[i], b = r.pts[i + 1], sx = b[0] - a[0], sz = b[1] - a[1], ll = sx * sx + sz * sz, len = Math.sqrt(ll);
      if (!(ll > 0)) continue;
      const e = S.length / 11, pad = Math.max(r.ws[i], r.ws[i + 1]) / 2 + far;
      S.push(a[0], a[1], sx, sz, 1 / ll, r.wl[i], r.wl[i + 1], r.ws[i], r.ws[i + 1], depth(r.ws[i], along), depth(r.ws[i + 1], along + len));
      along += len;
      for (let ix = Math.floor((Math.min(a[0], b[0]) - pad) / RC); ix <= Math.floor((Math.max(a[0], b[0]) + pad) / RC); ix++)
        for (let iz = Math.floor((Math.min(a[1], b[1]) - pad) / RC); iz <= Math.floor((Math.max(a[1], b[1]) + pad) / RC); iz++) {
          const key = ix * 4096 + iz;
          let l = grid.get(key);
          if (!l) grid.set(key, (l = []));
          l.push(e * 11);
        }
    }
  }
  const N = new Float64Array(S);

  W.riverCut = (x, z, h) => {
    const l = grid.get(Math.floor(x / RC) * 4096 + Math.floor(z / RC));
    if (!l) return h;
    let out = h, by = Infinity, level = 0; // by: m to the nearest bed's edge; level: its water's
    for (const e of l) {
      const px = x - N[e], pz = z - N[e + 1], q = (px * N[e + 2] + pz * N[e + 3]) * N[e + 4], t = q < 0 ? 0 : q > 1 ? 1 : q;
      const dx = px - N[e + 2] * t, dz = pz - N[e + 3] * t, d = Math.sqrt(dx * dx + dz * dz);
      const half = (N[e + 7] + (N[e + 8] - N[e + 7]) * t) / 2 + R.bank, over = d - half;
      if (over >= R.reach) continue;
      const wl = N[e + 5] + (N[e + 6] - N[e + 5]) * t;
      if (over < by) (by = over), (level = wl);
      let y;
      if (over < 0) {
        const k = d / half;
        y = wl - (N[e + 9] + (N[e + 10] - N[e + 9]) * t) * (1 - k * k);
      } else y = wl + over * (R.slope + over * R.curve);
      if (y < out) out = y;
    }
    // the levee: low land by the bed comes up to the water (else the water's edge would hang over it)
    const lack = level + V[0] - out;
    if (by >= 0 && by < V[2] && lack > 0 && lack < V[3]) out += lack * (by <= V[1] ? 1 : (V[2] - by) / (V[2] - V[1])) * Math.min(1, (V[3] - lack) / (V[3] * 0.25));
    return out;
  };

  // (a stretch is in every square within `far` + its half width of it: one square answers for R up to `far`)
  W.riverAt = (x, z, R0 = 0) => {
    let best = null;
    const ring = R0 <= far ? 0 : Math.ceil((R0 - far) / RC), ix0 = Math.floor(x / RC), iz0 = Math.floor(z / RC);
    for (let ix = ix0 - ring; ix <= ix0 + ring; ix++)
      for (let iz = iz0 - ring; iz <= iz0 + ring; iz++) {
        const l = grid.get(ix * 4096 + iz);
        if (!l) continue;
        for (const e of l) {
          const px = x - N[e], pz = z - N[e + 1], q = (px * N[e + 2] + pz * N[e + 3]) * N[e + 4], t = q < 0 ? 0 : q > 1 ? 1 : q;
          const dx = px - N[e + 2] * t, dz = pz - N[e + 3] * t, d = Math.sqrt(dx * dx + dz * dz), w = N[e + 7] + (N[e + 8] - N[e + 7]) * t;
          if (d < R0 + w / 2 && (!best || d < best.d)) best = { d, wl: N[e + 5] + (N[e + 6] - N[e + 5]) * t, r: { w }, half: w / 2 + R.bank, side: px * N[e + 3] - pz * N[e + 2] < 0 ? -1 : 1 };
        }
      }
    return best;
  };
}
