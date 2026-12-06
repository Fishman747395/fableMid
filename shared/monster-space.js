// Where the creatures are to each other and to who wakes them, worked out quickly (shared/monsters.js asks it every
// step: a full room among the island's 6 000 packs was most of its time). Nothing here is the game's state: the
// grids and lists are scratch, made once for a list of packs or reused each step.
import { MON } from './config/bestiary.js';
import { outOfWalls } from './monster-walk.js';

const GRIDS = new WeakMap(); // (a list of packs → its grid, nearPacks(): made once, not the game's state)
const cellKey = (x, z) => x * 65536 + z;
const BY_X = [], PAIRS = []; // (apartAll()'s scratch, made once: not the game's state)
const APART_SLACK = 1; // m: a pair of creatures this much further than their reach is still looked at by apartAll() (its own pushes move them a share of an overlap)

// The packs within a wake of somebody who wakes them, this step: a mark by each one's place in `packs` (the rest, not
// waiting to be back, are not looked at: a full room among the island's 6 000 packs asked each of them of each
// of 16 players every step). A grid of cells as wide as the widest wake, made once for a list of packs; the cells
// round each who wakes them: a pack nearer than its wake is in them.
export function nearPacks(P, eyes) {
  let G = GRIDS.get(P);
  if (!G || G.n !== P.length) {
    let size = MON.wake;
    for (const p of P) if (p.wake > size) size = p.wake;
    const cells = new Map();
    P.forEach((p, i) => {
      const k = cellKey(Math.floor(p.x / size), Math.floor(p.z / size));
      (cells.get(k) || cells.set(k, []).get(k)).push(i);
    });
    GRIDS.set(P, (G = { n: P.length, size, cells, mark: new Uint8Array(P.length), set: [] }));
  }
  for (const i of G.set) G.mark[i] = 0;
  G.set.length = 0;
  for (const e of eyes) {
    const cx = Math.floor(e.x / G.size), cz = Math.floor(e.z / G.size);
    for (let x = cx - 1; x <= cx + 1; x++)
      for (let z = cz - 1; z <= cz + 1; z++) for (const i of G.cells.get(cellKey(x, z)) || []) if (!G.mark[i]) (G.mark[i] = 1), G.set.push(i);
  }
  return G.mark;
}

// No two creatures stand in one place: those that overlap move apart, pair by pair in the order of `near` (i < j).
// Only the pairs that may touch are looked at: the creatures sorted along x, a pair within its reach and APART_SLACK m
// more on both axes (a pair further off would need this pass's own pushes to bring it a metre nearer: they are a
// share of an overlap). Every pair of all of them was 85 000 a step in a full room among the island's packs, the most
// of a room's step; these are a few hundred.
export function apartAll(L, W) {
  const n = L.length;
  if (n < 2) return;
  let rMax = 0;
  for (const m of L) if (m.r > rMax) rMax = m.r;
  const by = BY_X;
  by.length = 0;
  for (let i = 0; i < n; i++) if (!L[i].dead) by.push(i);
  by.sort((i, j) => L[i].x - L[j].x || i - j);
  const pairs = PAIRS;
  pairs.length = 0;
  for (let s = 0; s < by.length; s++) {
    const a = L[by[s]];
    for (let t = s + 1; t < by.length; t++) {
      const b = L[by[t]];
      if (b.x - a.x > (a.r + rMax) * 0.8 + APART_SLACK) break;
      const near = (a.r + b.r) * 0.8 + APART_SLACK;
      if (b.x - a.x <= near && Math.abs(a.z - b.z) <= near) pairs.push(by[s] < by[t] ? by[s] * n + by[t] : by[t] * n + by[s]);
    }
  }
  pairs.sort((p, q) => p - q);
  for (const pq of pairs) {
    const i = Math.floor(pq / n), j = pq - i * n;
    const a = L[i], b = L[j], reach = (a.r + b.r) * 0.8;
    if (a.dead || b.dead || Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    if (d >= reach || d < 1e-6) continue;
    const push = (reach - d) / 2 / d;
    a.x -= dx * push;
    a.z -= dz * push;
    b.x += dx * push;
    b.z += dz * push;
    outOfWalls(W, a); // (never into a wall)
    outOfWalls(W, b);
  }
}
