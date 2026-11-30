// A villa's parts (config/villa.js VILLA), in its own frame: every wall, floor, step, rail and thing as a box. The
// Sim's walls and floors are these boxes (shared/villas.js puts them into W.solids); the model is drawn from the very
// same list (tools/blender/villa.py asks `node tools/blender/villa-parts.mjs`): what is walked is what is seen.
//   a part   {kind: 'wall' | 'slab' | 'step' | 'rail' | 'thing' | 'post' | 'kerb', of: what it is made of, storey,
//             x0, z0, x1, z1: its rect; y0, y1: its foot and its top, m over the lot's level}
// How a body meets a part (grid.js Collision): it walks under one whose foot (`base`) is over its head, onto one
// whose top is within a step of its feet, and is stopped by any other. So a floor is a box as thick as a slab, a
// stair a row of boxes each a step higher, a rail a box a metre high; nothing here is a special case.
// Plain functions of the layout: no DOM, no three.js, no Math.random, no clock.
import { VILLA } from './config/villa.js';

const V = VILLA;
/** A storey's floor, m over the lot. */
export const floorOf = k => k * V.h;

/** A rect less another: the rects left of it (at most four). @param {number[]} r @param {number[]} hole */
export function less(r, hole) {
  const [x0, z0, x1, z1] = r, hx0 = Math.max(x0, hole[0]), hz0 = Math.max(z0, hole[1]), hx1 = Math.min(x1, hole[2]), hz1 = Math.min(z1, hole[3]);
  if (hx0 >= hx1 || hz0 >= hz1) return [r];
  const out = [];
  if (z0 < hz0) out.push([x0, z0, x1, hz0]);
  if (hz1 < z1) out.push([x0, hz1, x1, z1]);
  if (x0 < hx0) out.push([x0, hz0, hx0, hz1]);
  if (hx1 < x1) out.push([hx1, hz0, x1, hz1]);
  return out;
}
/** A flight's rect: [x0, z0, x1, z1]. */
export function flightOf(s) {
  const [ax, az] = s.from, [bx, bz] = s.to, along = Math.abs(bx - ax) > Math.abs(bz - az);
  return along ? [Math.min(ax, bx), az - s.w / 2, Math.max(ax, bx), az + s.w / 2] : [ax - s.w / 2, Math.min(az, bz), ax + s.w / 2, Math.max(az, bz)];
}
// is a point within a rect (its edges not counted, by `e`)?
const within = (r, x, z, e = 0.01) => x > r[0] + e && x < r[2] - e && z > r[1] + e && z < r[3] - e;

let made = null;
/** Every part of the villa (made once). */
export function partsOf() {
  if (made) return made;
  const out = [], n = V.storeys.length, t = V.wall;
  const add = (kind, of, storey, x0, z0, x1, z1, y0, y1) => out.push({ kind, of, storey, x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), y0, y1 });
  // what is floor at each level: level k's floor is storey k - 1's rect and what is hung out past it
  const floors = k => (k === 0 ? [] : [V.storeys[k - 1].rect, ...(V.storeys[k].more || [])]);
  for (let k = 0; k < n; k++) {
    const S = V.storeys[k], [x0, z0, x1, z1] = S.rect, y = floorOf(k), top = y + V.h - (k === n - 1 ? 0 : V.slab);
    // ---- its walls: inwards from its rect; a side's corners belong to the front and the back
    for (const [a, b, of] of S.walls.s || []) add('wall', of, k, a, z1 - t, b, z1, y, top);
    for (const [a, b, of] of S.walls.n || []) add('wall', of, k, a, z0, b, z0 + t, y, top);
    for (const [a, b, of] of S.walls.w || []) add('wall', of, k, x0, a, x0 + t, b, y, top);
    for (const [a, b, of] of S.walls.e || []) add('wall', of, k, x1 - t, a, x1, b, y, top);
    // ---- its floor (the ground floor is the lot itself): open over the flight that comes up to it
    if (k > 0) {
      const hole = flightOf(V.stairs.find(s => s.storey === k - 1));
      for (const r of floors(k)) for (const q of less(r, hole)) add('slab', 'floor', k, q[0], q[1], q[2], q[3], y - V.slab, y);
    }
  }
  // the top storey's roof, and its rim; the glass box on it
  const T = V.storeys[n - 1].rect, ty = floorOf(n);
  add('slab', 'concrete', n, T[0] - 0.4, T[1] - 0.4, T[2] + 0.4, T[3] + 0.4, ty - V.slab, ty);
  // ---- the stairs: a step a box, from its storey's floor up to its own tread
  for (const s of V.stairs) {
    const y = floorOf(s.storey), [ax, az] = s.from, [bx, bz] = s.to, rise = V.h / s.steps;
    for (let i = 0; i < s.steps; i++) {
      const u0 = i / s.steps, u1 = (i + 1) / s.steps, cx0 = ax + (bx - ax) * u0, cx1 = ax + (bx - ax) * u1, cz0 = az + (bz - az) * u0, cz1 = az + (bz - az) * u1;
      const along = Math.abs(bx - ax) > Math.abs(bz - az);
      if (along) add('step', 'wood', s.storey, cx0, az - s.w / 2, cx1, az + s.w / 2, y, y + rise * (i + 1));
      else add('step', 'wood', s.storey, ax - s.w / 2, cz0, ax + s.w / 2, cz1, y, y + rise * (i + 1));
    }
  }
  // ---- the rails: along every edge of a level's floor past which there is neither floor nor wall, and round the
  // open flights (but at a flight's two ends)
  const R = V.rail;
  for (let k = 1; k <= n - 1; k++) {
    const y = floorOf(k), mine = floors(k), S = V.storeys[k].rect;
    const isFloor = (x, z) => mine.some(r => within(r, x, z, -0.01));
    const edge = (x0, z0, x1, z1, nx, nz) => {
      // (walked in pieces of half a metre: a rail where the far side has no floor and this edge is outside the rooms)
      const len = Math.hypot(x1 - x0, z1 - z0), m = Math.round(len / 0.5);
      let from = -1;
      for (let i = 0; i <= m; i++) {
        const u = (i + 0.5) / m, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u;
        const open = i < m && !isFloor(x + nx * 0.2, z + nz * 0.2) && !within(S, x - nx * 0.2, z - nz * 0.2, -0.01) && !within(S, x + nx * 0.2, z + nz * 0.2);
        if (open && from < 0) from = i;
        if (!open && from >= 0) {
          const a = from / m, b = i / m, px0 = x0 + (x1 - x0) * a, pz0 = z0 + (z1 - z0) * a, px1 = x0 + (x1 - x0) * b, pz1 = z0 + (z1 - z0) * b;
          add('rail', 'glass', k, px0 - (nx ? nx * R.w : 0), pz0 - (nz ? nz * R.w : 0), px1, pz1, y, y + R.h);
          from = -1;
        }
      }
    };
    for (const r of mine) {
      edge(r[0], r[3], r[2], r[3], 0, 1);
      edge(r[0], r[1], r[2], r[1], 0, -1);
      edge(r[0], r[1], r[0], r[3], -1, 0);
      edge(r[2], r[1], r[2], r[3], 1, 0);
    }
    // round the flight that comes up to this level: its two long sides and its foot's end (over the foot she would fall in)
    const s = V.stairs.find(q => q.storey === k - 1), f = flightOf(s), along = Math.abs(s.to[0] - s.from[0]) > Math.abs(s.to[1] - s.from[1]);
    const inRooms = (x, z) => within(S, x, z) || mine.some(r => within(r, x, z));
    const put = (x0, z0, x1, z1) => inRooms((x0 + x1) / 2, (z0 + z1) / 2) && add('rail', 'glass', k, x0, z0, x1, z1, y, y + R.h);
    if (along) {
      put(f[0], f[1] - R.w, f[2], f[1]);
      put(f[0], f[3], f[2], f[3] + R.w);
      s.from[0] > s.to[0] ? put(f[2], f[1], f[2] + R.w, f[3]) : put(f[0] - R.w, f[1], f[0], f[3]);
    } else {
      put(f[0] - R.w, f[1], f[0], f[3]);
      put(f[2], f[1], f[2] + R.w, f[3]);
      s.from[1] > s.to[1] ? put(f[0], f[3], f[2], f[3] + R.w) : put(f[0], f[1] - R.w, f[2], f[1]);
    }
  }
  // ---- what stands inside
  for (const [k, r, h, of] of V.things) add('thing', of, k, r[0], r[1], r[2], r[3], floorOf(k), floorOf(k) + h);
  // ---- outside: the pool's kerb, the gate's posts and low walls, the lamps' posts
  const P = V.pool.rect, kb = 0.4;
  add('kerb', 'stone', 0, P[0] - kb, P[1] - kb, P[2] + kb, P[1], 0, V.pool.kerb);
  add('kerb', 'stone', 0, P[0] - kb, P[3], P[2] + kb, P[3] + kb, 0, V.pool.kerb);
  add('kerb', 'stone', 0, P[0] - kb, P[1], P[0], P[3], 0, V.pool.kerb);
  add('kerb', 'stone', 0, P[2], P[1], P[2] + kb, P[3], 0, V.pool.kerb);
  const G = V.gate;
  for (const s of [-1, 1]) {
    add('post', 'concrete', 0, s * G.half, G.z - G.post[0] / 2, s * (G.half + G.post[0]), G.z + G.post[0] / 2, 0, G.post[1]);
    add('post', 'stone', 0, s * (G.half + G.post[0]), G.z - 0.2, s * (G.half + G.post[0] + G.wing), G.z + 0.2, 0, G.wall);
  }
  for (const [x, z] of V.lamps) add('post', 'lamp', 0, x - 0.06, z - 0.06, x + 0.06, z + 0.06, 0, 2.6);
  return (made = out);
}

/** Where a flight begins and ends, and how high: {storey, foot: [x, z], head: [x, z], y0, y1, w}. */
export const flights = () => V.stairs.map(s => ({ storey: s.storey, foot: s.from, head: s.to, y0: floorOf(s.storey), y1: floorOf(s.storey + 1), w: s.w }));
