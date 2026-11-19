// What the forest wears in a land (shared/config/core.js TREES.wear): the Sim's forest is one kind of tree
// everywhere (`gold`: shared/forest.js), and the page dresses it by the land a tree stands in: the first zone's
// forest is a summer one, of limes, oaks, birches and pines. The picture's alone: the colour of leaves is nothing
// to the Sim. It decides nothing: a tree's dress is counted from its place and its own number, the same at every
// visit. And where the forest's rim is (`rimOf`): the trees by the open land carry their crowns low.
import { TREES } from '../shared/config/core.js';
import { LANDS } from '../shared/config/worldgen.js';
import { hash2 } from '../shared/noise.js';

// rim: the forest's edge is looked for on a grid of `grid` m; a tree within `near` m of the open land stands at the
// rim (1), one `far` m in or more is deep in the forest (0); keep: so many of the grid's points are remembered
const RIM = { grid: 12, near: 16, far: 38, keep: 60000 };
const GROVE = { size: 75, share: 0.65 }; // m: trees of a dress stand in groves about this wide; how much of a tree's choice is its grove's (the rest its own)
const ease = k => k * k * (3 - 2 * k);
// a number 0..1 that changes smoothly over the land, a grove at a time
function grove(x, z) {
  const u = x / GROVE.size, v = z / GROVE.size, i = Math.floor(u), j = Math.floor(v), a = ease(u - i), b = ease(v - j);
  const at = (p, q) => hash2(p, q, 911);
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}

/**
 * The forest's dress on a map: (x, z) => the land's list of TREES.wear ([[a look of trees.js LOOK, its share], …]),
 * or null where the forest is as the Sim made it (the golden one): another map, a land with no line.
 */
export function wearOf(W) {
  const G = W.island, lists = LANDS.map(l => TREES.wear[l.key] || null);
  if (!G || !G.land || !lists.some(Boolean)) return () => null;
  const { n, cell, half } = G.g, at = v => Math.max(0, Math.min(n - 1, Math.round((v + half) / cell)));
  return (x, z) => lists[G.land[at(x) + at(z) * n]];
}
/** The look a tree wears of a land's list: by the grove it stands in and by its own number `k`. */
export function dressOf(list, t) {
  let all = 0;
  for (const [, share] of list) all += share;
  // (a grove's number is seldom near 0 or 1: spread, so that the first and the last of the list get their shares)
  let at = Math.min(0.9999, Math.max(0, (grove(t.x, t.z) - 0.5) * 1.7 + 0.5) * GROVE.share + ((t.k * 7919) % 1) * (1 - GROVE.share)) * all;
  for (const [look, share] of list) if ((at -= share) < 0) return look;
  return list[list.length - 1][0];
}

/**
 * How near the forest's rim a place is, in metres and not in the forest's own depth (which on an island is full a
 * few steps in): (x, z) => 1 by the open land … 0 deep in the forest. The open land is looked for on a grid, each
 * point asked once; between the grid's points the answer is smooth.
 */
export function rimOf(W) {
  const { grid, near, far, keep } = RIM, n = Math.ceil(far / grid), open = new Map(), rims = new Map();
  if (!W.forest) return () => 1;
  const isOpen = (i, j) => {
    const key = i * 65536 + j;
    let v = open.get(key);
    if (v === undefined) open.set(key, (v = W.forest.depth(i * grid, j * grid) <= 0));
    return v;
  };
  // (a point of the grid: by the nearest open point round it)
  const at = (i, j) => {
    const key = i * 65536 + j;
    let v = rims.get(key);
    if (v !== undefined) return v;
    let best = Infinity;
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) if (a * a + b * b < best && isOpen(i + a, j + b)) best = a * a + b * b;
    if (rims.size > keep) rims.clear(), open.clear();
    rims.set(key, (v = Math.min(1, Math.max(0, (far - Math.sqrt(best) * grid) / (far - near)))));
    return v;
  };
  return (x, z) => {
    const u = x / grid, v = z / grid, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
}
