// Город Надежды's wall (config/hope-town.js HOPE_WALL; drawn by client/hope-wall-view.js): the town is safe behind a
// ring of high wall with one gate. Two steps of island.js buildIsland:
//   hopeWall    after the town's houses (hope-town.js hopeWalls), before the packs: the ring's corners, its gate where
//               the road of the map that comes into the town (the Tract) crosses it, square to that road; every
//               stretch and tower a wall of W.solids of any height (nobody climbs it, no creature walks through it,
//               a spell does not fly over it); the checkpoint before the gate; the defenders' posts
//   W.hopeWall  {x, z, y, r: m from the middle to the wall's line (its stretches' middles), out: to its outer side at
//               a corner, keep: m everything laid by rule keeps off; t, h; pts: [[x, z]...] its corners in turn, the
//               gate's two pylons among them; edges: [{a, b: [x, z], gate?: true}]; towers: [{x, z, r, h}] at the
//               corners; gate: {x, z, y, yaw (looking out of the town), ox, oz (out), rx, rz (the right of one who
//               looks out), w, h, in: {x, z}, out: {x, z}: a place just inside and one just outside, pylons: [{x, z}, {x, z}]};
//               booths, barriers, lamps: [{x, z, y, yaw}] before the gate; guards: [{cls, x, y, z, yaw, up}] the
//               defenders' posts (hope-guards.js)}
//   inWall(W, x, z)   is a place inside the ring (the safe town)?
//   keepSafe(sim)     the safe town's rule, a step of her game
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock; no luck at all.
import { HOPE_WALL as K } from './config/hope-town.js';
import { TICK } from './config/core.js';
import { atan2, hypot, sin, cos, PI } from './worldgen/det.js';

/** The town's wall, its gate and what stands before it: once the town's houses stand. */
export function hopeWall(W) {
  W.hopeWall = null;
  const t = W.hopeTown;
  if (!t || !t.streets) return;
  const N = K.sides, rv = t.r + K.gap, rm = rv * cos(PI / N); // (to a corner; to a stretch's middle)
  // ---- the gate: where a road of the map comes through the ring (the first that does: the Tract), square to it
  let G = null;
  for (const rd of W.roads) {
    if (rd.rail || G) continue;
    for (let i = 0; i + 1 < rd.pts.length && !G; i++) {
      const a = rd.pts[i], b = rd.pts[i + 1], da = hypot(a[0] - t.x, a[1] - t.z), db = hypot(b[0] - t.x, b[1] - t.z);
      if (da >= rm === db >= rm) continue;
      const k = (rm - da) / (db - da), x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k, s = da > db ? -1 : 1; // (s: the road's own way leads out of the town)
      const p = rd.pts[Math.max(0, Math.min(rd.pts.length - 1, i + (s > 0 ? 3 : -2)))], l = hypot(p[0] - x, p[1] - z) || 1;
      G = { x, z, ox: (p[0] - x) / l, oz: (p[1] - z) / l, road: rd.id };
    }
  }
  if (!G) G = { x: t.x - t.U[0] * rm, z: t.z - t.U[1] * rm, ox: -t.U[0], oz: -t.U[1], road: '' }; // (no road: at the main street's near end)
  const rx = -G.oz, rz = G.ox, gy = W.groundAt(G.x, G.z), half = K.gate.w / 2 + K.gate.tower / 2; // (the right of one who looks out: yaw's right is (-cos, sin))
  const yaw = atan2(G.ox, G.oz);
  const gate = { x: G.x, z: G.z, y: gy, yaw, ox: G.ox, oz: G.oz, rx, rz, w: K.gate.w, h: K.gate.h, road: G.road,
    in: { x: G.x - G.ox * (K.gate.deep + 6), z: G.z - G.oz * (K.gate.deep + 6) }, out: { x: G.x + G.ox * (K.gate.deep + 6), z: G.z + G.oz * (K.gate.deep + 6) },
    pylons: [-1, 1].map(e => ({ x: G.x + rx * e * half, z: G.z + rz * e * half })) };
  // ---- the ring's corners: even round the middle, the gate's stretch between two of them; in its place the two pylons
  const ag = atan2(G.z - t.z, G.x - t.x), corner = k => [t.x + cos(ag + ((k + 0.5) * 2 * PI) / N) * rv, t.z + sin(ag + ((k + 0.5) * 2 * PI) / N) * rv];
  const first = corner(0), ps = gate.pylons.map(p => [p.x, p.z]).sort((p, q) => hypot(p[0] - first[0], p[1] - first[1]) - hypot(q[0] - first[0], q[1] - first[1]));
  // (from the pylon nearer the first corner, round, back to the other pylon; the gate's own stretch last)
  const pts = [ps[0]];
  for (let k = 0; k < N; k++) pts.push(corner(k));
  pts.push(ps[1]);
  const edges = pts.map((a, i) => ({ a, b: pts[(i + 1) % pts.length], ...(i === pts.length - 1 ? { gate: true } : {}) }));
  const towers = pts.slice(1, -1).map(([x, z]) => ({ x, z, r: K.tower.r, h: K.tower.h }));

  // ---- the walls. A stretch askew to the map's axes is a row of boxes along it, each no further than `slice` m out
  // of its true face (so fine that a body slides along it as along a wall askew); a tower is a square within its round;
  // a pylon of the gate is a stretch as thick as it is long
  const wall = (minX, minZ, maxX, maxZ, more = {}) => W.solids.add({ minX, maxX, minZ, maxZ, small: false, ...more });
  // (a stretch from a to b, `thick` m across: its own four corners, cut into bands across the axis it runs along, each
  // band the box of what of the stretch lies in it)
  const strip = (ax, az, bx, bz, thick) => {
    const dx = bx - ax, dz = bz - az, len = hypot(dx, dz), nx = (-dz / len) * (thick / 2), nz = (dx / len) * (thick / 2);
    const P = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]], u = Math.abs(dx) >= Math.abs(dz) ? 0 : 1, v = 1 - u;
    const lo = Math.min(...P.map(p => p[u])), hi = Math.max(...P.map(p => p[u])), run = Math.abs(u ? dz : dx), rise = Math.abs(u ? dx : dz);
    const n = Math.max(1, Math.ceil((hi - lo) / Math.max(K.slice, Math.min(8, (K.slice * run) / (rise || 1e-9)))));
    for (let i = 0; i < n; i++) {
      const u0 = lo + ((hi - lo) * i) / n, u1 = lo + ((hi - lo) * (i + 1)) / n;
      let v0 = Infinity, v1 = -Infinity;
      const see = q => ((v0 = Math.min(v0, q)), (v1 = Math.max(v1, q)));
      P.forEach((p, k) => {
        const q = P[(k + 1) % 4];
        if (p[u] >= u0 && p[u] <= u1) see(p[v]);
        for (const c of [u0, u1]) if (p[u] < c !== q[u] < c) see(p[v] + ((q[v] - p[v]) * (c - p[u])) / (q[u] - p[u]));
      });
      if (v1 > v0) u ? wall(v0, u0, v1, u1) : wall(u0, v0, u1, v1);
    }
  };
  for (const e of edges) if (!e.gate) strip(e.a[0], e.a[1], e.b[0], e.b[1], K.t);
  for (const w of towers) wall(w.x - w.r * 0.75, w.z - w.r * 0.75, w.x + w.r * 0.75, w.z + w.r * 0.75);
  for (const p of gate.pylons) strip(p.x - rx * (K.gate.tower / 2), p.z - rz * (K.gate.tower / 2), p.x + rx * (K.gate.tower / 2), p.z + rz * (K.gate.tower / 2), K.gate.tower);

  // ---- before the gate: a thing of the gate's own frame ([m to the right of one who looks out, m out from the wall's
  // outer face]) in the map, looking out
  const face = K.t / 2, at = (/** @type {number[]} */ [r, f]) => {
    const x = G.x + rx * r + G.ox * (face + f), z = G.z + rz * r + G.oz * (face + f);
    return { x, z, y: W.groundAt(x, z), yaw };
  };
  // (a thing `w` m across the road's way and `d` m along it, turned as the gate is: its box along the map's axes)
  const box = (p, w, d, h, small) => {
    const hx = (Math.abs(rx) * w + Math.abs(G.ox) * d) / 2, hz = (Math.abs(rz) * w + Math.abs(G.oz) * d) / 2;
    wall(p.x - hx, p.z - hz, p.x + hx, p.z + hz, { small, top: p.y + h });
  };
  const booths = K.booths.at.map(at), barriers = K.barriers.at.map(at), lamps = K.lamps.at.map(at);
  for (const p of booths) box(p, K.booths.w, K.booths.d, K.booths.h, false);
  for (const p of barriers) box(p, K.barriers.w, K.barriers.len, K.barriers.h, true);
  for (const p of lamps) wall(p.x - 0.14, p.z - 0.14, p.x + 0.14, p.z + 0.14, { small: true });
  const guards = K.posts.map(g => ({ cls: g.cls, ...at(g.at), up: g.up || 0 })).map(g => ({ ...g, y: g.y + g.up }));

  const round = W.clearVeg ? { minX: t.x - rv - 8, maxX: t.x + rv + 8, minZ: t.z - rv - 8, maxZ: t.z + rv + 8 } : null;
  if (round) W.clearVeg(round); // (no plant of the map under the wall or before the gate)
  W.hopeWall = { x: t.x, z: t.z, y: t.y, r: rm, out: rv + K.tower.r, keep: t.r + K.keep, t: K.t, h: K.h, pts, edges, towers, gate, booths, barriers, lamps, guards };
}

/** Is a place inside the town's wall (the safe town)? False on a map with no walled town. */
export function inWall(W, x, z) {
  const H = W.hopeWall;
  if (!H) return false;
  const dx = x - H.x, dz = z - H.z;
  if (dx * dx + dz * dz > H.out * H.out) return false;
  let inside = false;
  for (let i = 0, P = H.pts, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i], b = P[j];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

/**
 * The safe town, a step of her game (sim.js): inside the wall nothing goes for her and nothing hurts her. Her `safe`
 * (hero.js: as one just risen) is kept up while she is inside and strikes nobody (no blow of hers wound up, no spell).
 * A rule of her own game by where she stands: the same alone and online (the room asks her `safe` as ever: herd.js),
 * nothing of it is sent. After her life's step, before the creatures'.
 */
export function keepSafe(sim) {
  const h = sim.hero;
  if (sim.peace && sim.world.hopeWall && !h.dead && h.swing < 0 && !h.spell && inWall(sim.world, h.x, h.z)) h.safe = Math.max(h.safe, 2 * TICK);
}
