// The roads as the drivers ask them. The map's roads are lines of points (W.roads[ri].pts[i], with the tangent `tan`,
// the width `w`, `oneway`, `closed`: a ring, `hs`: heights where it is a bridge). This file finds what the points do
// not say: which points are near a place, and where roads meet (a junction). Made once for a world, the same on
// every machine.
//
// A junction is where two roads' lines really cross, or where a road's end comes up to another road. (Not «a point of
// another road is near»: two carriageways side by side are near each other all along and never meet.) Junctions a few
// metres apart are one: three streets meeting in a square are one place to give way at, not three.

const CELL = 24; // m: the grid the points are kept in
const MEET = 11; // m: a road's end this near to another road's line is a way onto it
const JOIN = 8; // m: two meeting places nearer than this are one junction
const LEVEL = 3; // m of height between two roads from which they do not meet (a flyover over a street)

/**
 * @typedef {[number, number]} At  a road's number and a point's number on it
 * @typedef {{x:number, z:number, h:number|null, r:number, at:At[], real:boolean}} Junction
 *   h: its height where its roads are bridges (null: on the ground); r: m from its middle to the edge of its widest road
 *   at: for each road that meets here, its point nearest to the place; real: ways cross here (false: one road going on
 *   as another, end to end: nobody gives way)
 * @typedef {Object} Roads
 * @property {(x:number, z:number, r:number, fn:(ri:number, i:number) => void) => void} near  every road point within r m
 * @property {(x:number, z:number, r:number) => At | null} nearest  the nearest road point within r m
 * @property {Junction[]} junctions
 * @property {Int32Array[]} at  at[ri][i]: the junction at this point of this road (its number), or -1
 */

const INDEX = new WeakMap();
/** @returns {Roads} */
export function roadsOf(W) {
  let X = INDEX.get(W);
  if (!X) INDEX.set(W, (X = index(W)));
  return X;
}

// where the segments a→b and c→d cross: [how far along a→b, how far along c→d] in 0..1, or null
function crossing(a, b, c, d) {
  const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null; // (side by side)
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}
// how far along a→b (0..1) the point of it nearest to p is
function along(p, a, b) {
  const sx = b[0] - a[0], sz = b[1] - a[1], l2 = sx * sx + sz * sz;
  return l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * sx + (p[1] - a[1]) * sz) / l2));
}

function index(W) {
  const R = W.roads, grid = new Map();
  let longest = 0; // m: the longest stretch between two points of a road
  R.forEach((rd, ri) =>
    rd.pts.forEach((p, i) => {
      const k = Math.floor(p[0] / CELL) * 100003 + Math.floor(p[1] / CELL);
      let l = grid.get(k);
      if (!l) grid.set(k, (l = []));
      l.push([ri, i]);
      if (i) longest = Math.max(longest, Math.hypot(p[0] - rd.pts[i - 1][0], p[1] - rd.pts[i - 1][1]));
    }),
  );
  const near = (x, z, r, fn) => {
    for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++)
      for (let iz = Math.floor((z - r) / CELL); iz <= Math.floor((z + r) / CELL); iz++) {
        const l = grid.get(ix * 100003 + iz);
        if (!l) continue;
        for (const [ri, i] of l) {
          const p = R[ri].pts[i];
          if (Math.hypot(p[0] - x, p[1] - z) <= r) fn(ri, i);
        }
      }
  };
  const nearest = (x, z, r) => {
    let best = null, bd = Infinity;
    near(x, z, r, (ri, i) => {
      const p = R[ri].pts[i], d = Math.hypot(p[0] - x, p[1] - z);
      if (d < bd) (bd = d), (best = [ri, i]);
    });
    return best;
  };

  /** @type {Junction[]} */
  const junctions = [];
  const at = R.map(rd => new Int32Array(rd.pts.length).fill(-1));
  const isEnd = (ri, i) => !R[ri].closed && (i === 0 || i === R[ri].pts.length - 1);
  const heightOf = (rd, i) => (rd.hs && rd.hs[i] != null ? rd.hs[i] : null);
  const level = (ri, i, rj, j) => {
    const a = heightOf(R[ri], i), b = heightOf(R[rj], j);
    return a === null || b === null || Math.abs(a - b) <= LEVEL;
  };
  // (the junctions are looked up by place while they are found: kept by the grid's cell, a list would be walked 30 000 times)
  const byCell = new Map();
  // (h: a junction on a bridge and one under it are two places)
  const nearJ = (x, z, h) => {
    for (let ix = Math.floor((x - JOIN) / CELL); ix <= Math.floor((x + JOIN) / CELL); ix++)
      for (let iz = Math.floor((z - JOIN) / CELL); iz <= Math.floor((z + JOIN) / CELL); iz++)
        for (const J of byCell.get(ix * 100003 + iz) || [])
          if (Math.hypot(J.x - x, J.z - z) < JOIN && (h === null || J.h === null || Math.abs(J.h - h) <= LEVEL)) return J;
    return null;
  };
  // roads ri (at its point i) and rj (at j) meet at (x, z): a new junction, or one more road at a junction that is there
  const owner = new Map(); // a road's point (road × 100000 + point) → its junction: a point is of one junction only
  const meetAt = (x, z, ri, i, rj, j) => {
    const h = heightOf(R[ri], i) ?? heightOf(R[rj], j);
    let J = owner.get(ri * 100000 + i) || owner.get(rj * 100000 + j) || nearJ(x, z, h);
    if (!J) {
      junctions.push((J = { x, z, h, r: 0, at: [], real: false }));
      const k = Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);
      if (!byCell.has(k)) byCell.set(k, []);
      byCell.get(k).push(J);
    }
    for (const [r, k] of [[ri, i], [rj, j]]) {
      if (owner.has(r * 100000 + k) || J.at.some(q => q[0] === r)) continue;
      J.at.push([r, k]);
      owner.set(r * 100000 + k, J);
    }
  };

  // every stretch of another road that may touch the stretch from point i of road ri: fn(rj, j) for its stretch j → j + 1
  const stretches = (ri, i, pad, fn) => {
    const a = R[ri].pts[i], b = R[ri].pts[Math.min(i + 1, R[ri].pts.length - 1)], seen = new Set();
    near((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + longest + pad, (rj, j) => {
      if (rj === ri) return;
      for (const k of [j - 1, j]) {
        if (k < 0 || k >= R[rj].pts.length - 1 || seen.has(rj * 100000 + k)) continue;
        seen.add(rj * 100000 + k);
        fn(rj, k);
      }
    });
  };
  R.forEach((rd, ri) => {
    const P = rd.pts;
    // 1. its line crosses another road's line (each pair of roads once: from the lower number)
    for (let i = 0; i < P.length - 1; i++)
      stretches(ri, i, 0, (rj, j) => {
        if (rj < ri) return;
        const Q = R[rj].pts, hit = crossing(P[i], P[i + 1], Q[j], Q[j + 1]);
        if (!hit) return;
        const pi = hit[0] < 0.5 ? i : i + 1, pj = hit[1] < 0.5 ? j : j + 1;
        if (level(ri, pi, rj, pj)) meetAt(P[i][0] + (P[i + 1][0] - P[i][0]) * hit[0], P[i][1] + (P[i + 1][1] - P[i][1]) * hit[0], ri, pi, rj, pj);
      });
    // 2. its end comes up to another road
    if (rd.closed) return;
    for (const e of [0, P.length - 1])
      stretches(ri, e, MEET, (rj, j) => {
        const Q = R[rj].pts, t = along(P[e], Q[j], Q[j + 1]), x = Q[j][0] + (Q[j + 1][0] - Q[j][0]) * t, z = Q[j][1] + (Q[j + 1][1] - Q[j][1]) * t;
        const pj = t < 0.5 ? j : j + 1;
        if (Math.hypot(x - P[e][0], z - P[e][1]) <= MEET && level(ri, e, rj, pj)) meetAt(x, z, ri, e, rj, pj);
      });
  });
  // (a meeting place whose roads were all taken by the junctions beside it is no junction)
  for (let k = junctions.length - 1; k >= 0; k--) if (junctions[k].at.length < 2) junctions.splice(k, 1);
  junctions.forEach((J, id) => {
    J.real = J.at.length > 2 || J.at.some(([ri, i]) => !isEnd(ri, i));
    J.r = Math.max(...J.at.map(([ri]) => R[ri].w / 2));
    for (const [ri, i] of J.at) at[ri][i] = id;
  });
  return { near, nearest, junctions, at };
}
