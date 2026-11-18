// What keeps a farm's beasts and marks its land (the owner's words: fences along the roads by the farms, a gate where
// a path leaves; pens with a shelter; animals in the fields). Parts of the kits (island-kit-plans.js farm, homestead,
// pasture), laid by island-kits.js's Kit as the rest of a kit's things.
//   roadFence   a wooden fence along the road before a farm, on its side, at the shoulder's outer edge, following the
//               road's bends (a panel turned any way: KITS.things 'road-fence'); a gate in it where the farm's path
//               comes out, none where another road meets this one
//   pen         a fenced square of the kit's frame, a gateway in one side, a lean-to shelter in a back corner, a trough,
//               hay; its beasts' places in it
//   beasts      a kind of animal and how many, standing about a pen or a pasture: W.kits.animals, the page's to draw
//               (they decide nothing: they idle and graze where they stand, within `r` m of it)
// Numbers: config/kits.js KITS.fence, KITS.pen, KITS.animals. Plain functions of the map: no DOM, no three.js, no
// Math.random, no clock; only + - * / and square roots (and the generator's own atan2, sin, cos).
import { KITS } from './config/kits.js';
import { ISLE } from './config/island.js';
import { atan2, hypot, TAU } from './worldgen/det.js';
import { along } from './island-places.js';

const F = KITS.fence, P = KITS.pen, A = KITS.animals;

/**
 * A fence along a road by the kit, on the kit's side: where the kit's own path to a road comes out (within `far` m of
 * its point (a, b) of the kit's frame), `F.reach` m either way of it, a gate where the path comes through; with no
 * such path, along the road nearest the point, `F.reach` m either way of its nearest point. Returns how many panels.
 */
export function roadFence(k, env, a, b, far) {
  const W = env.W, [x, z] = k.at(a, b), on = (rd, s) => along(rd, Math.max(0, Math.min(rd.len[rd.len.length - 1], s)));
  // (how far along its road a point of the road is: by the stretch it lies on)
  const sOf = (rd, q) => {
    let best = Infinity, s = 0;
    for (let i = 1; i < rd.pts.length; i++) {
      const a = rd.pts[i - 1], sx = rd.pts[i][0] - a[0], sz = rd.pts[i][1] - a[1], l = hypot(sx, sz) || 1, t = Math.max(0, Math.min(l, ((q.x - a[0]) * sx + (q.z - a[1]) * sz) / l)), d = hypot(a[0] + (sx * t) / l - q.x, a[1] + (sz * t) / l - q.z);
      if (d < best) (best = d), (s = rd.len[i - 1] + t);
    }
    return s;
  };
  let by = null, gate = null, from = [x, z]; // (from: where the kit's side of the road is told by: its path's last bend)
  for (const p of k.patches) {
    if (p.t !== 'path' || p.pts.length < 2) continue;
    const e = p.pts[p.pts.length - 1], q = hypot(e[0] - x, e[1] - z) < far && W.roadNear(e[0], e[1], 8);
    if (q && !q.road.rail) (by = q), (gate = sOf(q.road, q)), (from = p.pts[p.pts.length - 2]);
  }
  by ||= W.roadNear(x, z, far);
  if (!by || by.road.rail) return 0;
  const rd = by.road, total = rd.len[rd.len.length - 1], s0 = gate ?? sOf(rd, by), off = rd.w / 2 + ISLE.roads.shoulder + F.out;
  const side = -by.tz * (from[0] - by.x) + by.tx * (from[1] - by.z) > 0 ? 1 : -1;
  // the panels: along the road's line at `off` m from its middle, each between two points a panel's length apart
  const lineAt = s => {
    const q = on(rd, s);
    return [q.x - q.tz * side * off, q.z + q.tx * side * off];
  };
  let n = 0;
  for (let s = s0 - F.reach; s < s0 + F.reach; s += F.panel) {
    if (s < 20 || s + F.panel > total - 20) continue;
    const m = s + F.panel / 2;
    if (gate !== null && Math.abs(m - gate) < F.gate / 2 + F.panel / 2) continue;
    const [x0, z0] = lineAt(s), [x1, z1] = lineAt(s + F.panel), px = (x0 + x1) / 2, pz = (z0 + z1) / 2;
    // (none where another road comes by: a meeting, a fork)
    const near = W.roadNear(px, pz, off + 4);
    if (near && near.road !== rd) continue;
    const [pa, pb] = k.own(px, pz), p = k.put('road-fence', pa, pb, { yaw: atan2(-(z1 - z0), x1 - x0) - k.yaw, s: 1, road: off - rd.w / 2 - 0.8, room: 0.3, wall: false });
    if (p) (n++, k.walls.push(...env.boxes(p)));
  }
  if (gate !== null && n) {
    const [gx, gz] = lineAt(gate), [hx, hz] = lineAt(gate + 1), [ga, gb] = k.own(gx, gz);
    const p = k.put('farm-gate', ga, gb, { yaw: atan2(-(hz - gz), hx - gx) - k.yaw, s: 1, road: off - rd.w / 2 - 0.8, room: 0.3, wall: false });
    if (p) k.walls.push(...env.boxes(p));
  }
  return n;
}

/**
 * A pen: a fence round the rectangle (a0, b0)..(a1, b1) of the kit's frame (a gateway in its side towards `gate`: 'f',
 * 'k', 'l' or 'r', as island-kit-plans.js field), a shelter in its back corner, a trough by it, hay; `kind` beasts in it.
 * False, and only its fence laid, if there is no room for its shelter.
 */
export function pen(k, env, a0, b0, a1, b1, gate, kind) {
  if (!env.fit(k, ...box(k, a0, b0, a1, b1), P.slope)) return false;
  const g = len => [[len / 2 - P.gate / 2, len / 2 + P.gate / 2]]; // (a gateway in the middle of its side)
  k.fence(a0, b1, a1, b1, gate === 'f' ? g(a1 - a0) : []);
  k.fence(a0, b0, a1, b0, gate === 'k' ? g(a1 - a0) : []);
  k.fence(a0, b0, a0, b1, gate === 'l' ? g(b1 - b0) : []);
  k.fence(a1, b0, a1, b1, gate === 'r' ? g(b1 - b0) : []);
  // the shelter in the corner across from the gateway, open towards the pen's middle; the trough and hay by it
  const back = gate === 'f' ? 'k' : 'f', sa = gate === 'l' ? a1 - 3.2 : a0 + 3.2, sb = back === 'k' ? b0 + 2.2 : b1 - 2.2;
  if (!k.put('shelter', sa, sb, { turn: back === 'k' ? 0 : 2, s: 1, room: 0.2 })) return false;
  k.put('trough', sa + (gate === 'l' ? -4.6 : 4.6), sb + (back === 'k' ? 0.6 : -0.6), { turn: 0, room: 0.2 });
  k.put('hay-bale', sa + (gate === 'l' ? 1.6 : -1.6), sb + (back === 'k' ? 3.4 : -3.4), { room: 0.2 });
  k.disc('trod', (a0 + a1) / 2, (b0 + b1) / 2, Math.min(a1 - a0, b1 - b0) / 2);
  beasts(k, kind, (a0 + a1) / 2, (b0 + b1) / 2, (a1 - a0) / 2 - 1.5, (b1 - b0) / 2 - 1.5);
  return true;
}

/**
 * `kind` beasts standing about (a, b) of the kit's frame, within (ra, rb) m of it each way: KITS.animals.kinds
 * [least, most] of them, none by a wall of the kit (a pen's fence, its shelter) nor by another beast.
 */
export function beasts(k, kind, a, b, ra, rb) {
  const [lo, hi] = A.kinds[kind].n, n = lo + Math.floor(k.R() * (hi - lo + 1)), size = A.kinds[kind].size, mine = [];
  for (let i = 0, tries = 0; i < n && tries < 6 * n; tries++) {
    const [x, z] = k.at(a + k.luck(-ra, ra), b + k.luck(-rb, rb));
    if (!k.env.dry(x, z) || k.walls.some(w => x > w.minX - A.room && x < w.maxX + A.room && z > w.minZ - A.room && z < w.maxZ + A.room) || mine.some(q => hypot(q.x - x, q.z - z) < size)) continue;
    const beast = { x, z, yaw: k.luck(0, TAU), kind, k: k.R(), r: Math.max(0.5, Math.min(ra, rb) * 0.6) };
    mine.push(beast);
    k.animals.push(beast);
    i++;
  }
}
// a rectangle of the kit's frame as the map's [x0, z0, x1, z1]
function box(k, a0, b0, a1, b1) {
  const [xa, za] = k.at(a0, b0), [xb, zb] = k.at(a1, b1);
  return [Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb)];
}
/** A kind of beast, by the kit's own luck, of a list [kind, how likely] (KITS.animals.pen, .pasture). */
export function beastOf(k, list) {
  const sum = list.reduce((m, q) => m + q[1], 0);
  let roll = k.R() * sum;
  for (const [kind, share] of list) if ((roll -= share) < 0) return kind;
  return list[0][0];
}
