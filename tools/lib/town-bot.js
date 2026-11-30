// A bot that walks the town (shared/town.js) by her keys alone, as a player would: a way is found on a grid of the
// ground she can stand on (asked of the map's own walls: map.js isFree), then run along it by the Sim's step; where
// she gets no nearer for a while, she is stuck there (the test says where). And a way up a house: in at its door, up
// its flights to its roof (town-parts.js frameOf says where they are). Deterministic: no luck.
import { HERO, TICK } from '../../shared/config/core.js';
import { TOWN } from '../../shared/config/town.js';
import { isFree, floorAt } from '../../shared/map.js';
import { frameOf, flightLen, floorOf, roofed, doorOf } from '../../shared/town-parts.js';
import { input } from './kit.js';

/**
 * A way over the ground from one place to another: points `cell` m apart (a body as wide as hers, a little more, has
 * room at each, on the ground's own floor), or null: none within the rect round the two (`pad` m more each side).
 * @param W @param {{x:number, z:number}} a @param {{x:number, z:number}} b
 */
export function wayOver(W, a, b, cell = 1, pad = 40) {
  const x0 = Math.min(a.x, b.x) - pad, z0 = Math.min(a.z, b.z) - pad, nx = Math.ceil((Math.abs(a.x - b.x) + 2 * pad) / cell), nz = Math.ceil((Math.abs(a.z - b.z) + 2 * pad) / cell);
  const id = (i, k) => i + k * nx, free = new Int8Array(nx * nz).fill(-1); // (-1: not asked yet)
  const ok = (i, k) => {
    if (i < 0 || k < 0 || i >= nx || k >= nz) return false;
    const c = id(i, k);
    if (free[c] < 0) {
      const x = x0 + (i + 0.5) * cell, z = z0 + (k + 0.5) * cell, y = W.surfaceAt(x, z);
      free[c] = isFree(W, x, z, HERO.r + 0.2, floorAt(W, x, z, y)) && W.waterAt(x, z) < y + 0.3 ? 1 : 0;
    }
    return free[c] === 1;
  };
  const cellOf = p => [Math.floor((p.x - x0) / cell), Math.floor((p.z - z0) / cell)];
  const [ai, ak] = cellOf(a), [bi, bk] = cellOf(b), from = new Int32Array(nx * nz).fill(-1), q = [id(ai, ak)];
  from[id(ai, ak)] = id(ai, ak);
  for (let h = 0; h < q.length; h++) {
    const c = q[h], i = c % nx, k = (c - i) / nx;
    if (i === bi && k === bk) break;
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const n = id(i + di, k + dk);
      if (from[n] >= 0 || !ok(i + di, k + dk) || (di && dk && (!ok(i + di, k) || !ok(i, k + dk)))) continue;
      from[n] = c;
      q.push(n);
    }
  }
  if (from[id(bi, bk)] < 0) return null;
  const out = [];
  for (let c = id(bi, bk); ; c = from[c]) {
    const i = c % nx, k = (c - i) / nx;
    out.push({ x: x0 + (i + 0.5) * cell, z: z0 + (k + 0.5) * cell });
    if (from[c] === c) break;
  }
  return out.reverse();
}

/**
 * Runs her along points by her keys (each in turn, till she is within `near` m of it). {ok, at: where she was when
 * she got no nearer for `stuck` s, secs}.
 * @param {import('../../shared/sim.js').Sim} sim @param {{x:number, z:number}[]} pts
 */
export function follow(sim, pts, { near = 0.9, stuck = 2.5, run = true } = {}) {
  const h = sim.hero;
  let secs = 0;
  for (const p of pts) {
    let best = Infinity, since = 0;
    for (;;) {
      const d = Math.hypot(p.x - h.x, p.z - h.z);
      if (d < near) break;
      if (d < best - 0.05) (best = d), (since = 0);
      else if ((since += TICK) > stuck) return { ok: false, at: { x: h.x, y: h.y, z: h.z }, to: p, secs };
      sim.step(input({ mx: p.x - h.x, mz: p.z - h.z, run, aim: Math.atan2(p.x - h.x, p.z - h.z) }));
      secs += TICK;
    }
  }
  return { ok: true, at: { x: h.x, y: h.y, z: h.z }, secs };
}

/** The points of the way up a house from outside its front door to the middle of its top (its roof, or a ruin's top floor). */
export function wayUp(h) {
  const F = frameOf(h), [[ix, iz], [ox, oz]] = doorOf(h), S = TOWN.stair, len = flightLen(), mid = l => (l[0] + l[1]) / 2;
  const pt = (u, v) => (h.along === 'x' ? { x: h.x0 + u, z: h.z0 + v } : { x: h.x0 + v, z: h.z0 + u });
  const pts = [{ x: ox, z: oz }, { x: ix, z: iz }], up = roofed(h) ? h.n : h.n - 1;
  // (to the landing before the first flight, then each flight from its foot past its head onto the landing there)
  const lane = F.lanes[0];
  pts.push(pt(F.ua - S.w / 2, mid(F.lanes[1]) + (F.back ? -1 : 1) * 1.2), pt(F.ua - S.w / 2, mid(lane)));
  for (let k = 0; k < up; k++) {
    const l = F.lanes[k % 2], other = F.lanes[(k + 1) % 2];
    if (k % 2 === 0) pts.push(pt(F.ua + 0.3, mid(l)), pt(F.ua + len + S.w / 2, mid(l)), pt(F.ua + len + S.w / 2, mid(other)));
    else pts.push(pt(F.ua + len - 0.3, mid(l)), pt(F.ua - S.w / 2, mid(l)), pt(F.ua - S.w / 2, mid(other)));
  }
  // (off the last flight: from its landing straight to the face's side, past the lanes and the hole it came up through; then to the top's middle)
  const last = pts.pop(), v = F.front ? F.D - 2 : 2, [lu] = h.along === 'x' ? [last.x - h.x0] : [last.z - h.z0];
  pts.push(pt(lu, v), pt(F.L / 2, v));
  return { pts, y: floorOf(up) };
}
