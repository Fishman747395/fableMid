// The ways through a villa (config/villa.js; shared/villas.js W.wayTo): a creature goes straight at its foe and slides
// along a wall (monster-walk.js goTo), which finds no door and no stair. So the villa's own ground is known here as
// squares: where a body can stand in and round it, on each of its floors and on every tread of its stairs (asked of
// the very boxes the Sim walks between: villa-parts.js), and which square is a step from which. From the square a
// goal is in, how far every other square is (a flood over the squares, kept for the last few goals: every creature
// after one player asks the same); a body's next place is a few squares on along the way that gets nearer.
// The villa's own frame (one design: made once, the same for every villa); plain numbers: no DOM, no three.js, no
// Math.random, no clock.
import { VILLA } from './config/villa.js';
import { HERO } from './config/core.js';
import { partsOf } from './villa-parts.js';

// (the ways' own numbers) cell: m, a square; r: m, the body the squares are free for; out: m round the rooms that
// is known too (the lawn by the walls: one that comes round the house is led to the door); up: m: a step up is taken
// only where a body this thin, still on the lower place's height, has room on the higher one (a tread is stepped onto
// from the tread before it, not from the floor beside the flight); ahead: squares on along
// the way a body is sent; keep: the goals whose floods are kept
const WAYS = { cell: 0.5, r: 0.55, up: 0.3, out: 8, ahead: 2, keep: 6, head: 1.25 };
const LAYERS = 4; // the heights a square may have a place at, one over another (the storeys, a tread under a floor)

let G = null;
function graph() {
  if (G) return G;
  const parts = partsOf().filter(p => p.of !== 'lamp'), C = WAYS.cell;
  const rooms = VILLA.storeys.flatMap(s => [s.rect, ...(s.more || [])]);
  const x0 = Math.min(...rooms.map(r => r[0])) - WAYS.out, z0 = Math.min(...rooms.map(r => r[1])) - WAYS.out, x1 = Math.max(...rooms.map(r => r[2])) + WAYS.out, z1 = Math.max(...rooms.map(r => r[3])) + WAYS.out;
  const nx = Math.ceil((x1 - x0) / C), nz = Math.ceil((z1 - z0) / C), ys = new Float32Array(nx * nz * LAYERS).fill(NaN);
  // can a body stand at (x, z) with its feet at y? (grid.js Collision.resolve's rule, a circle against each box)
  const free = (x, z, y, r = WAYS.r) => {
    for (const p of parts) {
      if (p.y1 <= y + HERO.step || (p.y0 > 0 && p.y0 >= y + HERO.step + WAYS.head)) continue;
      const dx = x - Math.max(p.x0, Math.min(x, p.x1)), dz = z - Math.max(p.z0, Math.min(z, p.z1));
      if (dx * dx + dz * dz < r * r) return false;
    }
    return true;
  };
  for (let k = 0; k < nz; k++)
    for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * C, z = z0 + (k + 0.5) * C, tops = [0];
      for (const p of parts) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && p.kind !== 'wall' && p.kind !== 'rail' && p.kind !== 'post') tops.push(p.y1);
      tops.sort((a, b) => a - b);
      let n = 0;
      for (let t = 0; t < tops.length && n < LAYERS; t++) {
        const y = tops[t];
        if (t && y - tops[t - 1] < 0.01) continue;
        // (a place: nothing in the body's way there, and no top within a step over it: that one would be the floor)
        if (free(x, z, y) && !tops.some(o => o > y + 0.01 && o <= y + HERO.step)) ys[(i + k * nx) * LAYERS + n++] = y;
      }
    }
  // the steps from a place: to a neighbour's place within a step up or down (a corner: only past two free sides)
  const at = (i, k, y, strict = false) => {
    if (i < 0 || k < 0 || i >= nx || k >= nz) return -1;
    const b = (i + k * nx) * LAYERS;
    for (let n = 0; n < LAYERS; n++)
      if (Math.abs(ys[b + n] - y) <= HERO.step + 0.01) return !strict || ys[b + n] <= y + 0.01 || free(x0 + (i + 0.5) * C, z0 + (k + 0.5) * C, y, WAYS.up) ? b + n : -1;
    return -1;
  };
  const step = (i, k, y) => at(i, k, y, true);
  const next = new Int32Array(nx * nz * LAYERS * 8).fill(-1);
  for (let k = 0; k < nz; k++)
    for (let i = 0; i < nx; i++)
      for (let n = 0; n < LAYERS; n++) {
        const id = (i + k * nx) * LAYERS + n, y = ys[id];
        if (y !== y) continue;
        const E = step(i + 1, k, y), Wt = step(i - 1, k, y), S = step(i, k + 1, y), N = step(i, k - 1, y);
        next.set([E, Wt, S, N, E >= 0 && S >= 0 ? step(i + 1, k + 1, y) : -1, E >= 0 && N >= 0 ? step(i + 1, k - 1, y) : -1, Wt >= 0 && S >= 0 ? step(i - 1, k + 1, y) : -1, Wt >= 0 && N >= 0 ? step(i - 1, k - 1, y) : -1], id * 8);
      }
  return (G = { x0, z0, x1, z1, nx, nz, ys, next, at, floods: new Map() });
}

// the place a point (the villa's own x, z; y over its lot) is at, or the nearest one to it: one at its own height
// before one a step over or under it (a body by a flight's side is on the floor, not on the tread beside it); -1: none near
function placeOf(g, a, b, y) {
  const C = WAYS.cell, i0 = Math.max(0, Math.min(g.nx - 1, Math.floor((a - g.x0) / C))), k0 = Math.max(0, Math.min(g.nz - 1, Math.floor((b - g.z0) / C)));
  let best = -1, bd = Infinity;
  for (let dk = -3; dk <= 3; dk++)
    for (let di = -3; di <= 3; di++) {
      const id = g.at(i0 + di, k0 + dk, y);
      if (id < 0) continue;
      const dx = g.x0 + (i0 + di + 0.5) * C - a, dz = g.z0 + (k0 + dk + 0.5) * C - b, d = dx * dx + dz * dz + (Math.abs(g.ys[id] - y) > 0.1 ? 4 : 0);
      if (d < bd) (bd = d), (best = id);
    }
  return best;
}
// how far (in steps) every place is from a goal's place: a flood over the places
function flood(g, goal) {
  let f = g.floods.get(goal);
  if (f) return f;
  f = new Int16Array(g.ys.length).fill(-1);
  const q = new Int32Array(g.ys.length);
  let head = 0, tail = 0;
  f[goal] = 0;
  q[tail++] = goal;
  while (head < tail) {
    const c = q[head++];
    for (let e = 0; e < 8; e++) {
      const n = g.next[c * 8 + e];
      if (n >= 0 && f[n] < 0) (f[n] = f[c] + 1), (q[tail++] = n);
    }
  }
  if (g.floods.size >= WAYS.keep) g.floods.delete(g.floods.keys().next().value);
  g.floods.set(goal, f);
  return f;
}

/** Is a point of the villa's own frame within what the ways know (its rooms and the lawn by its walls)? */
export const known = (a, b) => {
  const g = graph();
  return a > g.x0 && a < g.x1 && b > g.z0 && b < g.z1;
};

/**
 * Where a body at (a, b), its feet y m over the lot, goes next on its way to a goal at (ta, tb, ty): [x, z] of the
 * villa's own frame; null: straight at it (it is near, or no way is known: a wall is slid along, as ever).
 */
export function nextOn(a, b, y, ta, tb, ty) {
  const g = graph(), from = placeOf(g, a, b, y), to = placeOf(g, ta, tb, ty);
  if (from < 0 || to < 0) return null;
  const f = flood(g, to);
  if (f[from] < 0 || f[from] <= WAYS.ahead) return null;
  let c = from;
  for (let s = 0; s < WAYS.ahead; s++) {
    let best = -1;
    for (let e = 0; e < 8; e++) {
      const n = g.next[c * 8 + e];
      if (n >= 0 && f[n] >= 0 && f[n] < f[c] && (best < 0 || f[n] < f[best] || (f[n] === f[best] && e < 4))) best = n;
    }
    if (best < 0) break;
    c = best;
  }
  const cell = Math.floor(c / LAYERS), i = cell % g.nx, k = (cell - i) / g.nx;
  return [g.x0 + (i + 0.5) * WAYS.cell, g.z0 + (k + 0.5) * WAYS.cell];
}

/** How many squares' steps the way from one place to another is (as nextOn's); -1: no way is known. */
export function stepsOn(a, b, y, ta, tb, ty) {
  const g = graph(), from = placeOf(g, a, b, y), to = placeOf(g, ta, tb, ty);
  return from < 0 || to < 0 ? -1 : flood(g, to)[from];
}
