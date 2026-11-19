// What the island's roads are made of, for the two that draw them: the stage (client/island-roads.js) and the map on
// M (client/world-map.js), so that they say the same. In the first zone's lands (ISLE.roads.look.lands) a country
// road: packed earth and gravel, cobbles (setts) in its towns and villages and for a way before them; asphalt
// everywhere else, and on every bridge. The Sim drives every road alike (a car's grip is the car's: config/vehicles.js),
// and asks none of this: it lives in shared/ because two drawers read it and a test asks it in Node.
//   roadLook(W)   per road of W.roads (in their order), a number a point: {dirt, setts, ends}
//                   dirt   0..1: how much a country road it is there (1 wholly; between: where its asphalt ends, over
//                          `blend` m of road; 0 on a bridge's deck, and out of the zone)
//                   setts  0..1: how much of it is cobbled (by a place: whole up to `setts[0]` m past its lot's edge,
//                          none from `setts[1]` on; the drawer lays them only where it is a country road)
//                   ends   m along the road to the nearer of its ends that meets another road (WIDE: none): there
//                          the ruts and the grassy crown are worn away, and the cobbles run into the other road's
//   roadRuns(W)   the country roads as the map paints them: [{pts, w, kind: 'dirt' | 'setts'}], a stretch each
// Plain functions of the map: no DOM, no three.js, no luck, no clock. Asked once a map (kept by it, never written to it).
import { ISLE } from './config/island.js';
import { LANDS } from './config/worldgen.js';

const LOOK = ISLE.roads.look;
/** m: what `ends` says of a road none of whose ends meets another (a number the video card takes, not Infinity). */
export const WIDE = 9999;
const smooth = (a, b, v) => {
  const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a);
  return t * t * (3 - 2 * t);
};

/** @type {WeakMap<object, {dirt: Float32Array[], setts: Float32Array[], ends: Float32Array[]}>} */
const made = new WeakMap();

/**
 * What every road of a map is made of, point by point (see the head of this file).
 * @param W  the island (shared/island.js buildIsland)
 * @returns {{dirt: Float32Array[], setts: Float32Array[], ends: Float32Array[]}}
 */
export function roadLook(W) {
  let l = made.get(W);
  if (!l) made.set(W, (l = make(W)));
  return l;
}

function make(W) {
  const G = W.island, roads = W.roads || [], out = { dirt: [], setts: [], ends: [] };
  const zone = new Set(LOOK.lands);
  // (what land a place is: the generator's cell it lies in)
  const inZone = G && G.g // (a made-up island of a test has no generator's grid: no zone, all its roads as they are)
    ? (x, z) => {
        const { n, cell, half } = G.g, i = Math.max(0, Math.min(n - 1, Math.round((x + half) / cell))), j = Math.max(0, Math.min(n - 1, Math.round((z + half) / cell)));
        return zone.has(LANDS[G.land[i + j * n]].key);
      }
    : () => false;
  // the places of the zone whose roads are cobbled: their lots
  const lots = (W.sites || []).filter(s => inZone(s.x, s.z));
  roads.forEach((rd, ri) => {
    const n = rd.pts.length, dirt = new Float32Array(n), setts = new Float32Array(n), ends = new Float32Array(n).fill(WIDE);
    out.dirt.push(dirt), out.setts.push(setts), out.ends.push(ends);
    if (rd.rail || !G) return; // (the railway is its own: ballast, sleepers, rails; a map with no zone has no country road)
    // ---- the zone, along the road: in it or not, a point; a stretch of either shorter than `least` m between two of
    // the other is of theirs (the shortest first, until none is left)
    const own = rd.pts.map(p => (inZone(p[0], p[1]) ? 1 : 0)), len = rd.len, half = LOOK.blend / 2;
    const runs = []; // [in the zone or not, its first point, the next one's first point]
    own.forEach((k, i) => (runs.length && runs[runs.length - 1][0] === k ? (runs[runs.length - 1][2] = i + 1) : runs.push([k, i, i + 1])));
    const long = r => len[Math.min(n - 1, r[2])] - len[r[1]];
    for (;;) {
      let k = -1;
      for (let j = 1; j + 1 < runs.length; j++) if (long(runs[j]) < LOOK.least && (k < 0 || long(runs[j]) < long(runs[k]))) k = j;
      if (k < 0) break;
      runs.splice(k - 1, 3, [runs[k - 1][0], runs[k - 1][1], runs[k + 1][2]]);
    }
    for (const [k, a, b] of runs) own.fill(k, a, b);
    // the share of the `blend` m round a point that lies in the zone (a stretch counts by its middle)
    const run = [0]; // (how much of the road up to a point lies in the zone, m)
    for (let i = 1; i < n; i++) run.push(run[i - 1] + ((own[i - 1] + own[i]) / 2) * (len[i] - len[i - 1]));
    const upTo = s => {
      if (s <= 0) return 0;
      if (s >= len[n - 1]) return run[n - 1];
      let a = 0, b = n - 1;
      while (b - a > 1) {
        const m = (a + b) >> 1;
        if (len[m] <= s) a = m;
        else b = m;
      }
      return run[a] + ((own[a] + own[b]) / 2) * (s - len[a]);
    };
    for (let i = 0; i < n; i++) {
      const s0 = Math.max(0, len[i] - half), s1 = Math.min(len[n - 1], len[i] + half);
      const share = s1 > s0 ? (upTo(s1) - upTo(s0)) / (s1 - s0) : own[i];
      dirt[i] = rd.deck && rd.deck[i] ? 0 : smooth(0, 1, share); // (a bridge stays as it is)
      // ---- the cobbles: by the nearest place of the zone
      let c = 0;
      for (const s of lots) c = Math.max(c, 1 - smooth(LOOK.setts[0], LOOK.setts[1], Math.hypot(rd.pts[i][0] - s.x, rd.pts[i][1] - s.z) - s.r));
      setts[i] = c;
    }
    // ---- its ends that meet another road: m along it to the nearer one
    for (const [e, sign] of [[0, 1], [n - 1, -1]]) {
      const [x, z] = rd.pts[e];
      if (!roads.some((o, k) => k !== ri && !o.rail && nearLine(o, x, z, o.w / 2 + LOOK.meet))) continue;
      for (let i = 0; i < n; i++) ends[i] = Math.min(ends[i], Math.min(WIDE, sign * (len[i] - len[e])));
    }
  });
  return out;
}

// is a road's line within r m of a place
function nearLine(rd, x, z, r) {
  const p = rd.pts;
  for (let i = 0; i + 1 < p.length; i++) {
    const ax = p[i][0], az = p[i][1], sx = p[i + 1][0] - ax, sz = p[i + 1][1] - az;
    if (Math.min(ax, ax + sx) - r > x || Math.max(ax, ax + sx) + r < x || Math.min(az, az + sz) - r > z || Math.max(az, az + sz) + r < z) continue;
    const ll = sx * sx + sz * sz || 1, t = Math.max(0, Math.min(1, ((x - ax) * sx + (z - az) * sz) / ll));
    if (Math.hypot(x - ax - sx * t, z - az - sz * t) <= r) return true;
  }
  return false;
}

/**
 * The country roads as the map paints them: each stretch of a road that is mostly a country road, cobbled or not.
 * @param W  the island
 * @returns {{pts: number[][], w: number, kind: 'dirt' | 'setts'}[]}  a stretch's points (it shares its first and last with its neighbours), its width, m
 */
export function roadRuns(W) {
  const L = roadLook(W), runs = [];
  W.roads.forEach((rd, ri) => {
    const kindAt = i => (L.dirt[ri][i] < 0.5 ? null : L.setts[ri][i] < 0.5 ? 'dirt' : 'setts');
    let cur = null;
    for (let i = 0; i < rd.pts.length; i++) {
      const k = kindAt(i);
      if (cur && cur.kind === k) {
        cur.pts.push(rd.pts[i]);
        continue;
      }
      if (cur) cur.pts.push(rd.pts[i]); // (a stretch ends on the next one's first point: no gap on the map)
      cur = k ? { pts: [rd.pts[i]], w: rd.w, kind: k } : null;
      if (cur) runs.push(cur);
    }
  });
  return runs.filter(r => r.pts.length > 1);
}
