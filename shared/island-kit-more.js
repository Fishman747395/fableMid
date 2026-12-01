// The zone's second filling (agent FILL2; its numbers: shared/config/kits-more.js MORE): kits where the first ones
// left the land empty. island-kit-plans.js layKits calls layMore once, after the beaches' strands and before the
// trails and the open land's copses (a trail goes round these walls; a copse keeps off these kits).
//   the forest's inside   a glade with a stump and flowers, fallen trunks in ferns and mushrooms, a ring of
//                         toadstools, mossy boulders, a woodcutter's camp (his hut, woodpiles, a sawhorse, an axe in a
//                         stump, a felled trunk, his fire's smoke over the trees), a hunter's hut with hides on frames,
//                         a hidden shrine (a mossy idol among bushes, deep in the forest, no path to it)
//   the shores            a fishing hamlet (a jetty, huts on stilts, boats on the sand, nets, fish drying, a fire),
//                         reeds along the bay's still water, a lighthouse on a cape (seen from afar)
//   the meadows' stories  a broken cart with its load spilt and a dead horse's bones, a shepherd's hut and its fold,
//                         beehives by a flower meadow, a lone grave with a sword in it, a bandits' lookout, boundary
//                         stones, the stump of a watch tower
//   the crests            the ruin of a castle, an old oak in a ring of stones: landmarks seen from afar
// A plan is a little story told in a kit's own frame (a: to its right, b: to its front, m: island-kits.js Kit), laid
// whole or not at all, by rule from the seed: its own numbers (MORE's), its own luck (a kit's number of its own here).
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock; only + - * / and square roots (and the
// generator's own sin, cos, atan2) go into a thing's place.
import { KITS } from './config/kits.js';
import { MORE } from './config/kits-more.js';
import { ISLE } from './config/island.js';
import { LAND } from './config/worldgen.js';
import { hypot, sin, cos, PI, TAU } from './worldgen/det.js';
import { quarterTo } from './island-places.js';
import { openTreeOf, treeOf } from './island-kit-places.js';
import { reachOf } from './island-kits.js';

// the kits' own numbers: far above those of island-kit-plans.js (a kit's luck is its number's)
const N = { wood: 300000, meadow: 330000, hamlet: 360000, reeds: 370000, light: 440000, castle: 460000, oak: 480000, luck: 0x1000000 };
/**
 * The clearings in the forest a kit has just made (island-kits.js lays one round each of its walls and patches,
 * W.clearVeg): one that lies inside another of them clears no tree more, and the page asks the list one by one
 * (the fallen leaves, the grass): it goes. W.noVeg from `from` on.
 */
function thinClearings(W, from) {
  const mine = W.noVeg.splice(from), inside = (a, b) => b.minX <= a.minX && b.maxX >= a.maxX && b.minZ <= a.minZ && b.maxZ >= a.maxZ;
  mine.forEach((a, i) => mine.some((b, j) => j !== i && inside(a, b) && (j < i || !inside(b, a))) || W.noVeg.push(a));
}
/**
 * A forest kit's one clearing: ground of a kind under all of it (laid first: what the kit lays itself is laid over it),
 * as wide as the clearings round its walls reach (island-kits.js clears the forest 3.5 m past each wall's reach), so
 * that theirs lie inside it and go (thinClearings).
 */
function cover(k, kind) {
  let r = 0;
  for (const p of k.parts) if (KITS.things[p.kind].w) r = Math.max(r, Math.abs(p.x - k.x) + reachOf(p) + 3.5, Math.abs(p.z - k.z) + reachOf(p) + 3.5);
  for (const q of k.patches) if (q.t === 'disc') r = Math.max(r, Math.abs(q.x - k.x) + q.r, Math.abs(q.z - k.z) + q.r);
  if (!r || !k.env.dry(k.x, k.z)) return;
  k.patches.unshift({ t: 'disc', kind, x: k.x, z: k.z, r: r + 0.1 });
  k.far = Math.max(k.far, r);
}
const pick = (mix, roll) => {
  let left = roll * mix.reduce((m, q) => m + q[1], 0);
  for (const [kind, share] of mix) if ((left -= share) < 0) return kind;
  return mix[mix.length - 1][0];
};

// ---------------------------------------------------------------- the forest's inside
/** A glade: flowers in a clearing, a stump or two, a log to sit on, toadstools along its edge. */
function glade(k) {
  const r = k.luck(9, 13);
  if (!k.put('stump', 0, 0, { must: true, s: k.luck(1, 1.45) })) return;
  k.disc('glade', 0, 0, r);
  if (k.R() < 0.6) k.put('stump', k.luck(-r, r) * 0.55, k.luck(-r, r) * 0.55, { s: k.luck(0.75, 1.1) });
  k.put('log', k.luck(2.2, 3.6) * (k.R() < 0.5 ? 1 : -1), k.luck(-2.5, 2.5), { yaw: k.luck(0, TAU), s: k.luck(0.9, 1.25) });
  for (let i = 0, n = 3 + Math.floor(k.R() * 4); i < n; i++) {
    const a = k.luck(0, TAU), d = r * k.luck(0.75, 0.95);
    k.put('toadstool', sin(a) * d, cos(a) * d, { s: k.luck(0.8, 1.5) });
  }
  if (k.R() < 0.35) k.put('rock', k.luck(-r, r) * 0.6, k.luck(-r, r) * 0.6, { s: k.luck(0.4, 0.75), slope: 0.5 });
}
/** Fallen trunks: one along the kit's front, another across beyond its top; ferns and mushrooms round them. */
function fallen(k) {
  const m = k.R() < 0.5 ? 1 : -1;
  if (!k.put('trunk', 0, 0, { must: true, turn: 0, s: k.luck(0.85, 1.15) })) return;
  k.disc('shroom', 0, 0, k.luck(6.5, 8.5));
  if (k.R() < 0.65) k.put('trunk', m * k.luck(6.5, 7.5), k.luck(2.5, 4), { turn: 1, s: k.luck(0.7, 0.95) });
  for (let i = 0, n = 2 + Math.floor(k.R() * 4); i < n; i++) k.put('toadstool', k.luck(-4, 4), k.luck(0.9, 2.2) * (k.R() < 0.5 ? 1 : -1), { s: k.luck(0.6, 1.2) });
  if (k.R() < 0.5) k.put('stump', -m * k.luck(5.5, 7), k.luck(-4, 4), { s: k.luck(0.9, 1.3) });
  if (k.R() < 0.4) k.put('rock', m * k.luck(-3, 3), k.luck(-6, -4), { s: k.luck(0.5, 0.9), slope: 0.5 });
}
/** A ring of toadstools in a clearing, ferns round it, a stone in its middle now and then. */
function ring(k) {
  const r = k.luck(2.3, 3.4), n = 9 + Math.floor(k.R() * 6), a0 = k.luck(0, TAU);
  k.disc('glade', 0, 0, r + 4);
  k.disc('shroom', 0, 0, r + 1.2);
  let stood = 0;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU + k.luck(-0.08, 0.08), d = r + k.luck(-0.25, 0.25);
    if (k.put('toadstool', sin(a) * d, cos(a) * d, { s: k.luck(0.75, 1.35), room: 0.6 })) stood++;
  }
  if (stood < 6) return void (k.failed = true);
  if (k.R() < 0.45) k.put('cairn', 0, 0, { s: k.luck(0.5, 0.7) });
}
/** Mossy boulders under the trees, ferns between them, a toadstool or two. */
function mossy(k) {
  const n = 2 + Math.floor(k.R() * 3), a0 = k.luck(0, TAU);
  let stood = 0;
  for (let i = 0; i < n; i++) {
    const a = a0 + i * 2.2 + k.luck(-0.3, 0.3), d = i ? k.luck(3, 5) : 0;
    if (k.put(i % 2 ? 'rock' : 'boulder', sin(a) * d, cos(a) * d, { s: i % 2 ? k.luck(0.6, 1.1) : k.luck(1.5, 2.5), slope: 0.5 })) stood++;
  }
  if (!stood) return void (k.failed = true);
  k.disc('shroom', 0, 0, k.luck(6, 8));
  for (let i = 0; i < 1 + Math.floor(k.R() * 3); i++) k.put('toadstool', k.luck(-6, 6), k.luck(-6, 6), { s: k.luck(0.7, 1.3) });
}
/**
 * A woodcutter's camp (its front looks at the nearest road): his hut, woodpiles by it, a sawhorse with a log on it, his
 * axe in a stump, a felled trunk, logs, the stumps of what he has felled, his fire smoking over the trees, a track to the road.
 */
function woodcutter(k) {
  if (!k.put('hut', 0, -3, { must: true, turn: 0, s: k.luck(1, 1.1) })) return;
  k.disc('glade', 0, 0, 16);
  k.disc('earth', 0, 2.8, 7.5);
  k.put('woodpile', -4.9, -2.7, { turn: 1 });
  k.put('woodpile', 4.8, -3.2, { turn: 1, s: 0.9 });
  k.put('stump-axe', 2.6, 3.4);
  k.put('sawhorse', -3.2, 4, { turn: k.R() < 0.5 ? 0 : 1 });
  k.put('trunk', k.luck(-1.5, 1.5), 10.5, { turn: 0, s: k.luck(0.75, 0.95) });
  for (let i = 0; i < 3; i++) k.put('log', 6.2 + i * 0.5, 6 + i * 0.9, { yaw: PI / 2 + k.luck(-0.1, 0.1), s: k.luck(0.8, 1) });
  for (let i = 0; i < 2 + Math.floor(k.R() * 3); i++) k.put('stump', k.luck(-12, 12), k.luck(-13, -8) * (k.R() < 0.5 ? 1 : -1), { s: k.luck(0.9, 1.4) });
  k.put('campfire', -5.6, 7.6, { lit: 1, s: 0.8 });
  k.put('barrel', 2.8, -0.3);
  k.pathToRoad('earth', 0, 7, MORE.forest.track);
}
/** A hunter's hut: hides stretched on frames before it, bones, his spears in a rack, a cold fire, a track to the road. */
function hunter(k) {
  if (!k.put('hut', 0, -3, { must: true, turn: 0 })) return;
  k.disc('glade', 0, 0, 14);
  k.disc('trod', 0, 2.5, 7);
  k.put('hide-frame', -4.6, 1.8, { turn: 1, s: k.luck(0.9, 1.1) });
  if (k.R() < 0.7) k.put('hide-frame', 4.8, 2.4, { turn: 1, s: k.luck(0.85, 1) });
  k.put('bones', 1.8, 5.6, { s: k.luck(0.6, 0.85) });
  k.put('weapons', 3.4, -0.4, { yaw: k.luck(-0.3, 0.3) });
  k.put('barrel', -2.9, -0.2);
  k.put('campfire', -1.5, 5.2, { s: 0.75 });
  k.put('log', -3.6, 6.4, { yaw: k.luck(-0.4, 0.4), s: 0.9 });
  if (k.R() < 0.5) k.put('stump', 5.5, -6, { s: 1.1 });
  k.pathToRoad('trod', 0, 6, MORE.forest.track, 2.2);
}
/** A hidden shrine, deep in the forest: a mossy idol between two stones, an altar stone before it, offerings, bushes round it. No path leads there. */
function hiddenShrine(k) {
  if (!k.put('idol', 0, 0, { must: true, yaw: 0, s: k.luck(0.95, 1.15) })) return;
  k.disc('glade', 0, 1.5, 7.5);
  k.disc('shroom', 0, -1.5, 4);
  k.put('menhir-b', -2.3, -0.5, { s: k.luck(0.45, 0.58) });
  k.put('menhir-b', 2.3, -0.3, { s: k.luck(0.45, 0.58) });
  k.put('slab', 0, 2.5, { turn: 1, s: 0.5 });
  k.put('pot', 0.55, 2.1);
  k.put('vase', -0.6, 2.25, { s: 0.65 });
  for (let i = 0; i < 6; i++) {
    const a = PI * 0.35 + (i / 6) * PI * 1.3 + k.luck(-0.15, 0.15), d = k.luck(4.6, 6.2);
    k.put('bush', sin(a) * d, -cos(a) * d, { s: k.luck(1.6, 2.6) });
  }
  k.put('toadstool', k.luck(-3, 3), k.luck(-3.5, -2), { s: 1 });
}
const FOREST_KITS = { glade, fallen, ring, mossy, woodcutter, hunter, 'hidden-shrine': hiddenShrine };

// ---------------------------------------------------------------- the meadows' small stories
/** A broken cart in the grass: its load spilt, sacks and a crate about it, the bones of the horse that drew it. */
function cartWreck(k) {
  if (!k.put('cart-broken', 0, 0, { must: true, turn: Math.floor(k.R() * 4) })) return;
  for (let i = 0, n = 3 + Math.floor(k.R() * 3); i < n; i++) {
    const a = k.luck(0, TAU), d = k.luck(2.6, 5);
    k.put('bag', sin(a) * d, cos(a) * d, { s: k.luck(0.85, 1.1) });
  }
  k.put('crate', k.luck(2.5, 3.5), k.luck(-3, -2), { s: 0.85 });
  if (k.R() < 0.6) k.put('barrel', k.luck(-4, -3), k.luck(-2, 2));
  k.put('bones', k.luck(-1, 1), k.luck(4.5, 5.5), { s: 1.05 });
  if (k.R() < 0.5) k.put('crate-apples', k.luck(-2, 2), k.luck(-4.5, -3.5));
}
/** A shepherd's hut, his fold beside it (a fence round it, a gateway towards the hut), hay in it, a bench, a tree, a path to the road. */
function shepherd(k, env) {
  const m = k.R() < 0.5 ? 1 : -1;
  if (!k.put('hut', 0, -4, { must: true, turn: 0 })) return;
  k.disc('earth', 0, 0.6, 3.5);
  const a0 = m > 0 ? 4.5 : -18.5, a1 = m > 0 ? 18.5 : -4.5;
  k.disc('trod', (a0 + a1) / 2, 0, 6.5);
  k.fence(a0, -6, a1, -6);
  k.fence(a0, 6, a1, 6);
  k.fence(m > 0 ? a1 : a0, -6, m > 0 ? a1 : a0, 6);
  k.fence(m > 0 ? a0 : a1, -6, m > 0 ? a0 : a1, 6, [[4.4, 7.6]]);
  k.put('hay-bale', (a0 + a1) / 2 + k.luck(-3, 3), k.luck(-3, 3));
  k.put('bucket', (a0 + a1) / 2 + k.luck(-4, 4), k.luck(-3, 3));
  k.put('bench', -m * 3.6, -1.1, { turn: 0, room: 0.4 });
  k.tree(openTreeOf(k, env), -m * 8, -9, k.luck(0.6, 1));
  k.pathToRoad('trod', 0, 2, 320, 2.1);
}
/** Beehives in a row by a meadow in flower, a bench before them, honey pots, a tree for shade. */
function hives(k, env) {
  const n = 4 + Math.floor(k.R() * 4);
  let stood = 0;
  for (let i = 0; i < n; i++) if (k.put('beehive', (i - (n - 1) / 2) * 1.9 + k.luck(-0.2, 0.2), k.luck(-0.3, 0.3), { must: !i, yaw: k.luck(-0.2, 0.2) })) stood++;
  if (stood < 3) return void (k.failed = true);
  k.disc('glade', 0, -6, 15);
  k.disc('bloom', k.luck(-4, 4), -7, 5.5);
  k.put('bench', k.luck(-1, 1), 3.4, { turn: 2 });
  k.put('pot', 2.1, 3.2);
  k.put('pot', 2.5, 3.5, { s: 0.8 });
  k.put('crate', -2.6, 3.3, { s: 0.8 });
  k.tree(openTreeOf(k, env), k.luck(-5, 5), k.luck(-14, -11), k.luck(0.5, 0.9));
}
/** A lone grave: a mound with a sword driven into it, a stone at its head, flowers on it, a tree over it. */
function grave(k, env) {
  if (!k.put('grave', 0, 0, { must: true, turn: 0 })) return;
  k.disc('bloom', 0, 0, 2.6);
  for (let i = 0, n = 3 + Math.floor(k.R() * 3); i < n; i++) {
    const a = k.luck(0, TAU), d = k.luck(1.4, 2.3);
    k.put(['bed-red', 'bed-blue', 'bed-gold'][i % 3], sin(a) * d, cos(a) * d, { s: k.luck(0.75, 1.1) });
  }
  if (!k.tree(k.R() < 0.5 ? 'birch' : treeOf(k, env), k.luck(-1.5, 1.5), k.luck(-7, -5.5), k.luck(0.5, 0.9))) k.tree(openTreeOf(k, env), 4.5, -5, 0.6);
}
/** A bandits' lookout: a platform on poles over the meadow, their fire gone cold, crates and sacks, spears, stakes behind it. */
function lookout(k) {
  if (!k.put('lookout', 0, 0, { must: true, turn: 0 })) return;
  k.disc('trod', 0, 2.5, 7);
  k.put('campfire', -2.6, 4.6, { s: 0.8 });
  k.put('log', -4.2, 5.5, { yaw: k.luck(-0.5, 0.5), s: 0.85 });
  k.put('crate', 2.9, 2.4);
  k.put('barrel', 3.6, 1.2);
  k.put('bag', 2.2, 3.8);
  k.put('weapons', -3.4, 1.0, { yaw: k.luck(-0.4, 0.4) });
  k.put('bones', 1.2, 6.4, { s: 0.65 });
  for (let a = 2.2; a < 4.1; a += 0.32) if (k.R() > 0.2) k.put('stakes', sin(a) * 7.6, cos(a) * 7.6, { face: [0, 0], s: k.luck(0.85, 1.15) });
}
/** Boundary stones: three to five short stones in a line across the meadow, a cairn at its end. */
function bounds(k) {
  const n = 3 + Math.floor(k.R() * 3), step = k.luck(17, 24), a = k.luck(0, PI), ca = cos(a), sa = sin(a);
  let stood = 0;
  for (let i = 0; i < n; i++) {
    const t = (i - (n - 1) / 2) * step;
    if (k.put('menhir-b', t * ca, t * sa, { s: k.luck(0.33, 0.44), slope: 0.45 })) {
      stood++;
      k.disc('glade', t * ca, t * sa, 2.4);
    }
  }
  if (stood < 3) return void (k.failed = true);
  const end = ((n - 1) / 2) * step + 4;
  k.put('cairn', end * ca, end * sa, { s: 0.7 });
}
/** The stump of a watch tower: its broken round, stones fallen from it, a stretch of its wall, a dead tree, a path down to the road. */
function towerRuin(k) {
  if (!k.put('tower-ruin', 0, 0, { must: true, yaw: k.luck(0, TAU), s: k.luck(0.9, 1.12) })) return;
  k.disc('trod', 0, 0, 8);
  for (let i = 0; i < 3; i++) {
    const a = k.luck(0, TAU), d = k.luck(5, 7);
    k.put('rock', sin(a) * d, cos(a) * d, { s: k.luck(0.34, 0.58), slope: 0.5 });
  }
  k.put('wall-ruin', k.luck(5.5, 6.5) * (k.R() < 0.5 ? 1 : -1), k.luck(-1, 1), { turn: 1, s: k.luck(0.55, 0.7) });
  if (k.R() < 0.6) k.put('slab', k.luck(-5, 5), k.luck(4.5, 6), { turn: Math.floor(k.R() * 4), s: 0.7 });
  k.tree('dead', k.luck(-12, -9), k.luck(-6, 6));
  k.pathToRoad('trod', 0, 6, 300, 2.2);
}
const MEADOW_KITS = { 'cart-wreck': cartWreck, shepherd, hives, grave, lookout, bounds, 'tower-ruin': towerRuin };

// ---------------------------------------------------------------- the shores
/** The point of the shore where the land meets the water along (fx, fz) from (x, z), m along it (null: none within reach). */
function waterline(W, x, z, fx, fz, from = -40, to = 40) {
  let e = from;
  while (e < to && W.heightAt(x + fx * e, z + fz * e) > W.sea + 0.02) e += 0.5;
  return e <= from || e >= to ? null : e;
}
/**
 * A fishing hamlet on a beach, its front looking at the sea: a jetty out over the shallows (as a place's pier:
 * island-kit-plans.js pier), huts on stilts along the sand, boats pulled up, nets and fish drying, a fire with its
 * pot, barrels and crates by the jetty's foot, reeds at its ends, a path to the road. c: a point of the shore, the sea towards (dx, dz).
 */
function hamlet(env, kit, c, n) {
  const W = env.W, P = KITS.pier, H = MORE.shore.hamlet, half = KITS.things.pier.w[1], q = quarterTo(c.dx, c.dz), fx = [0, 1, 0, -1][q], fz = [1, 0, -1, 0][q];
  for (const side of [0, 30, -30, 60, -60]) {
    const sx = c.x - fz * side, sz = c.z + fx * side, e = waterline(W, sx, sz, fx, fz, -60, 60);
    if (e === null) continue;
    const mid = e - P.reach + half, end = W.sea - W.heightAt(sx + fx * (mid + half), sz + fz * (mid + half)), land = W.heightAt(sx + fx * (e - P.reach), sz + fz * (e - P.reach)) - W.sea;
    if (end > ISLE.wade - 0.25 || end < 0.15 || land < P.over - 0.42 || land > P.over + 0.3) continue;
    const back = 14, k = kit('hamlet', sx + fx * (e - P.reach - back), sz + fz * (e - P.reach - back), q, N.hamlet * 64 + n * 8 + (side === 0 ? 0 : 1 + Math.abs(side) / 15 + (side < 0 ? 1 : 0)));
    if (!k.put('pier', 0, back + half, { turn: 0, s: 1, must: true, road: 0 })) continue;
    const sand = { low: H.low }, foot = back - 2;
    // the huts on stilts along the beach, either side of the jetty's foot
    let huts = 0;
    for (const a of [-10.5, 10.5, -21, 21]) if (k.put('stilt-hut', a + k.luck(-1, 1), foot - k.luck(3, 6), { turn: 0, ...sand })) huts++;
    if (huts < 2) continue;
    k.disc('trod', 0, foot - 7, 9);
    k.put('rowboat', -5.5, foot - 1, { turn: 1, ...sand });
    k.put('rowboat', 6, foot - 0.5, { turn: 0, ...sand });
    if (k.R() < 0.6) k.put('rowboat', -15.5, foot + 0.5, { turn: 1, ...sand });
    k.put('net-rack', -6, foot - 13, { turn: 0, ...sand });
    k.put('fish-rack', 6.5, foot - 13, { turn: 0, ...sand });
    k.put('fish-rack', 11, foot - 15, { turn: 0, ...sand });
    // the fire in the middle of it, its smoke seen from afar (no hamlet without it), a pot on it, logs round it
    const fire = [[0, foot - 9], [0, foot - 12], [-4, foot - 10], [4, foot - 10.5], [0, foot - 6.5]].find(([a, b]) => k.put('campfire', a, b, { lit: 1, s: 0.85 }));
    if (!fire) continue;
    k.put('cauldron', fire[0] + 1.6, fire[1] - 0.6, { room: 0.2 });
    k.put('log', fire[0] - 2.4, fire[1] + 1, { yaw: 0.3, s: 0.9 });
    k.put('log', fire[0] + 1.2, fire[1] + 2.4, { yaw: -1.2, s: 0.85 });
    k.put('barrel', 2.6, foot, sand);
    k.put('barrel', 3.4, foot - 0.7, sand);
    k.put('crate', -2.8, foot + 0.2, sand);
    k.put('crate-farm', -3.4, foot - 1, sand);
    k.put('rope', 1.6, foot + 0.9, sand);
    k.put('lamp-post', -2.9, back - 0.8, { yaw: PI, ...sand });
    k.put('signpost', -1.5, foot - 16, sand);
    // reeds at its ends, where the beach meets the water
    for (const a of [-30, -34, -38, 30, 34, 38]) {
      const [rx, rz] = k.at(a, 0), w = waterline(W, rx, rz, fx, fz, -10, 40);
      if (w !== null) k.put('reeds', a + k.luck(-1, 1), w - k.luck(0.4, 1.4), { low: 0.02, s: k.luck(0.9, 1.3) });
    }
    k.pathToRoad('earth', 0, foot - 16, H.road);
    const set = k.commit();
    if (set) return set;
  }
  return null;
}
/** A reedbed: clumps of reeds along a stretch of still water's edge, a stone, a piece of driftwood. c: a point of the shore. */
function reedbed(env, kit, c, n) {
  const W = env.W, q = quarterTo(c.dx, c.dz), fx = [0, 1, 0, -1][q], fz = [1, 0, -1, 0][q], k = kit('reeds', c.x, c.z, q, N.reeds * 64 + n);
  let stood = 0;
  for (let a = -MORE.shore.reeds.along; a <= MORE.shore.reeds.along; a += k.luck(3, 6)) {
    const [rx, rz] = k.at(a, 0), w = waterline(W, rx, rz, fx, fz, -25, 25);
    if (w === null) continue;
    for (let j = 0; j < 1 + Math.floor(k.R() * 2); j++) if (k.put('reeds', a + k.luck(-1.2, 1.2), w - k.luck(0.3, 2.2), { low: 0.02, s: k.luck(0.8, 1.35), room: 0.5 })) stood++;
  }
  if (stood < 4) return null;
  if (k.R() < 0.4) k.put('driftwood', k.luck(-10, 10), -k.luck(3, 6), { low: 0.05, s: k.luck(0.8, 1.2) });
  if (k.R() < 0.4) k.put('rock', k.luck(-12, 12), -k.luck(4, 8), { low: 0.05, s: k.luck(0.4, 0.7), slope: 0.5 });
  return k.commit();
}
/** A lighthouse on a cape (its front looks at the sea): its keeper's cottage behind it, a bench looking at the sea, rocks on the shore, barrels, a path to the road. */
function lighthouse(k) {
  if (!k.put('lighthouse', 0, 0, { must: true, yaw: 0, s: k.luck(1, 1.08) })) return;
  k.disc('earth', 0, -4.5, 6.5);
  const m = k.R() < 0.5 ? 1 : -1;
  k.put('cottage', m * 9, -9, { turn: m > 0 ? 3 : 1, lit: 1 });
  k.put('bench', -m * 3.5, 4.6, { turn: 0 });
  k.put('barrel', -m * 4, -2.6);
  k.put('crate', -m * 4.6, -3.6, { s: 0.85 });
  k.put('rope', -m * 2.6, -4.4);
  for (let i = 0; i < 3; i++) k.put(i ? 'rock' : 'boulder', k.luck(-9, 9), k.luck(5, 9), { s: i ? k.luck(0.45, 0.8) : k.luck(1.2, 1.8), slope: 0.6, low: 0.1 });
  k.pathToRoad('earth', 0, -8, MORE.shore.lighthouse.road);
}

// ---------------------------------------------------------------- the crests
/** The ruin of a castle on a crest: towers' stumps at its corners, broken curtain walls between them, its gate an arch, the keep's stump, rubble, a path down to the road. */
function castle(k) {
  const h = k.luck(14.5, 17.5);
  let towers = 0, walls = 0;
  for (const [a, b] of [[-h, -h], [h, -h], [-h, h], [h, h]]) if (k.R() < 0.85 && k.put('tower-ruin', a, b, { yaw: k.luck(0, TAU), s: k.luck(0.82, 0.98) })) towers++;
  if (towers < 2) return void (k.failed = true);
  if (!k.put('arch', 0, h, { turn: 0, s: 1.15 })) return void (k.failed = true);
  k.disc('trod', 0, 0, h + 5);
  k.disc('glade', 0, -2, h - 3);
  // the curtain walls: stretches along each side, some fallen away; none across the gate
  for (let t = -h + 5.2; t <= h - 5.2; t += 5.5) {
    for (const [a, b, turn] of [[t, -h, 0], [-h, t, 1], [h, t, 1], [t, h, 0]]) {
      if (turn === 0 && b > 0 && Math.abs(a) < 4.5) continue;
      if (k.R() < 0.78 && k.put('wall-ruin', a, b, { turn, s: k.luck(0.85, 1.05), slope: 0.45 })) walls++;
    }
  }
  if (walls < 6) return void (k.failed = true);
  k.put('tower-ruin', k.luck(-3, 3), -h * 0.38, { yaw: k.luck(0, TAU), s: k.luck(1.35, 1.5) }); // the keep
  for (let i = 0; i < 5; i++) k.put('rock', k.luck(-h + 4, h - 4), k.luck(-h + 4, h - 4), { s: k.luck(0.35, 0.65), slope: 0.5 });
  k.put('slab', k.luck(-6, 6), k.luck(2, 7), { turn: Math.floor(k.R() * 4), s: 0.85 });
  k.put('bones', k.luck(-4, 4), k.luck(0, 5));
  k.put('banner', 3.4, h + 2.2, { yaw: 0 });
  k.tree('dead', -h - k.luck(5, 8), k.luck(-h, h));
  k.tree('dead', h + k.luck(5, 8), k.luck(-h, h));
  k.pathToRoad('trod', 0, h + 3, 1100, 2.4);
}
/** An old oak on a crest: the biggest of its kind, a ring of small stones round it, flowers, a bench in its shade, a path down to the road. */
function oak(k) {
  if (!k.tree('oak', 0, 0, 1)) return void (k.failed = true);
  k.disc('glade', 0, 0, 13);
  k.disc('bloom', 0, 0, 4.5);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + k.luck(-0.1, 0.1);
    k.put('menhir-b', sin(a) * 8.5, cos(a) * 8.5, { s: k.luck(0.32, 0.4), slope: 0.45 });
  }
  k.put('bench', 0, 5.4, { turn: 2 });
  for (const t of [2.2, -2.3]) k.tree('oak', sin(t) * 16, cos(t) * 16, k.luck(0.55, 0.8));
  k.pathToRoad('trod', 0, 9, 900, 2.0);
}

// ---------------------------------------------------------------- where they are laid
/** Lays the second filling's kits (island-kit-plans.js layKits: env, kit as it gives them). */
export function layMore(env, kit) {
  const { W, G } = env, zone = (x, z) => env.dressed.has(env.landAt(x, z));
  // a plan tried at a point and a little off it, its front first to the road (or the way `front` says) and then the other ways
  const lay = (name, plan, x, z, n, spots = [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]], ground = null, front = null) => {
    const by = W.roadNear(x, z, 620), q0 = front !== null ? front : by && by.d > 1 ? quarterTo(by.x - x, by.z - z) : n & 3;
    let t = 0;
    for (const [dx, dz] of spots)
      for (const turn of [0, 1, 3, 2]) {
        const k = kit(name, x + dx, z + dz, q0 + turn, n * 64 + t++), from = W.noVeg.length;
        plan(k, env);
        if (ground && !k.failed) cover(k, ground);
        const set = k.commit();
        if (set) return thinClearings(W, from), set;
      }
    return null;
  };
  const luckOf = (a, b, c) => kit('more', 0, 0, 0, N.luck + ((Math.imul(a, 977) + Math.imul(b, 131) + c) & 0xfffff)).R;

  // ---- the crests: a castle's ruin, old oaks (first: the heights are few)
  const L = MORE.landmarks, tops = [];
  for (let gi = -Math.ceil(W.edge / L.every); gi < W.edge / L.every; gi++)
    for (let gj = -Math.ceil(W.edge / L.every); gj < W.edge / L.every; gj++) {
      const cx = (gi + 0.5) * L.every, cz = (gj + 0.5) * L.every;
      if (!zone(cx, cz)) continue;
      let top = null;
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++) {
          const x = cx + a * L.every * 0.2, z = cz + b * L.every * 0.2;
          if (!zone(x, z) || !env.dry(x, z, 2) || W.forest.depth(x, z) > 0) continue;
          const h = W.heightAt(x, z);
          if (!top || h > top.h) top = { x, z, h };
        }
      if (!top || !W.roadClear(top.x, top.z, L.road)) continue;
      let low = Infinity;
      for (let a = 0; a < 8; a++) low = Math.min(low, top.h - W.heightAt(top.x + sin((a / 8) * TAU) * L.round, top.z + cos((a / 8) * TAU) * L.round));
      if (low >= L.rise) tops.push({ ...top, low, n: (gi + 64) * 128 + gj + 64 });
    }
  tops.sort((p, q) => q.h + 3 * q.low - (p.h + 3 * p.low) || p.n - q.n);
  const seenFrom = t => {
    const by = W.roadNear(t.x, t.z, L.see);
    return !!by && !by.road.rail;
  };
  tops.splice(0, tops.length, ...tops.filter(seenFrom), ...tops.filter(t => !seenFrom(t)));
  const marks = [];
  const crest = (name, plan, base, count) => {
    for (const t of tops) {
      if (marks.filter(m => m.kind === name).length >= count) break;
      if (marks.some(m => hypot(m.x - t.x, m.z - t.z) < L.far) || env.taken(t.x, t.z, L.apart, 120)) continue;
      const set = lay(name, plan, t.x, t.z, base + t.n, [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10], [18, 18], [-18, -18]]);
      if (set) marks.push(set);
    }
  };
  crest('castle', castle, N.castle, L.castles);
  crest('old-oak', oak, N.oak, L.oaks);

  // ---- the shores: the zone's coast, a point of it every cell of the generator's grid (its sea towards the nearest sea)
  const g = G.g, coast = [];
  for (let iz = 0; iz < g.n; iz += 2)
    for (let ix = 0; ix < g.n; ix += 2) {
      const c = ix + iz * g.n, s = G.shore[c];
      if (s < 6 || s > 26 || !env.dressed.has(G.land[c])) continue;
      const x = ix * g.cell - g.half, z = iz * g.cell - g.half;
      let best = null;
      for (let a = 0; a < 16; a++)
        for (const d of [20, 40, 70]) {
          if (!W.seaAt(x + sin((a / 16) * TAU) * d, z + cos((a / 16) * TAU) * d)) continue;
          if (!best || d < best.d) best = { d, dx: sin((a / 16) * TAU), dz: cos((a / 16) * TAU) };
          break;
        }
      if (best) coast.push({ x, z, dx: best.dx, dz: best.dz, c, land: G.land[c] });
    }
  // a lighthouse on each of the most open capes, a road within reach of its keeper
  const S = MORE.shore, LH = S.lighthouse, capes = [];
  for (const p of coast) {
    if (Math.abs(p.x) > W.edge - 260 || Math.abs(p.z) > W.edge - 260 || W.placeBy(p.x, p.z) < LH.place) continue;
    let sea = 0;
    for (let a = 0; a < 24; a++) for (const d of LH.look) if (W.seaAt(p.x + sin((a / 24) * TAU) * d, p.z + cos((a / 24) * TAU) * d)) sea++;
    const by = W.roadNear(p.x, p.z, LH.road);
    if (by && !by.road.rail) capes.push({ ...p, score: sea - by.d / 120 });
  }
  capes.sort((p, q) => q.score - p.score || p.c - q.c);
  const lights = [];
  for (const p of capes) {
    if (lights.length >= LH.count) break;
    if (lights.some(l => hypot(l.x - p.x, l.z - p.z) < LH.apart) || env.taken(p.x, p.z, 60, LH.place)) continue;
    // (on the cape, a little inland of the shore: where the land is high enough to stand on)
    const x = p.x - p.dx * 6, z = p.z - p.dz * 6, set = lay('lighthouse', lighthouse, x, z, N.light + lights.length * 4096 + (p.c & 4095), [[0, 0], [-p.dx * 8, -p.dz * 8], [p.dz * 10, -p.dx * 10], [-p.dz * 10, p.dx * 10], [-p.dx * 16, -p.dz * 16]], null, quarterTo(p.dx, p.dz));
    if (set) lights.push(set);
  }
  // the fishing hamlets: on the most sheltered beaches by a road (the bay's first), off the places and their piers
  const H = S.hamlet, beaches = [];
  for (const p of coast) {
    const by = W.placeBy(p.x, p.z) > H.place && W.roadNear(p.x, p.z, H.road);
    if (by && !by.road.rail) beaches.push({ ...p, road: by.d });
  }
  beaches.sort((p, q) => (p.land === LAND.meadows ? 0 : 1) - (q.land === LAND.meadows ? 0 : 1) || p.road - q.road || p.c - q.c);
  const hamlets = [];
  for (const p of beaches) {
    if (hamlets.length >= H.count) break;
    if (hamlets.some(s => hypot(s.x - p.x, s.z - p.z) < H.apart) || env.sets.some(s => (s.kind === 'pier' || s.kind === 'hamlet' ? H.pier : s.kind === 'lighthouse' ? H.light : 0) > hypot(s.x - p.x, s.z - p.z)) || env.taken(p.x, p.z, 70, H.place)) continue;
    const set = hamlet(env, kit, p, hamlets.length * 512 + (p.c & 511));
    if (set) hamlets.push(set);
  }
  // reeds along the bay's still water, where the beach is low
  const RB = S.reeds;
  const bay = coast.filter(p => p.land === LAND.meadows && W.heightAt(p.x, p.z) < W.sea + RB.low);
  const done = new Set();
  bay.forEach((p, i) => {
    const key = Math.floor(p.x / RB.every) * 4096 + Math.floor(p.z / RB.every);
    if (done.has(key)) return;
    done.add(key);
    if (luckOf(Math.floor(p.x / RB.every), Math.floor(p.z / RB.every), 7)() > RB.share || env.taken(p.x, p.z, 45, 120)) return;
    reedbed(env, kit, p, i);
  });

  // ---- the forest's inside
  const F = MORE.forest;
  for (let gi = -Math.ceil(W.edge / F.every); gi < W.edge / F.every; gi++)
    for (let gj = -Math.ceil(W.edge / F.every); gj < W.edge / F.every; gj++) {
      const luck = luckOf(gi, gj, 1), x = (gi + 0.15 + 0.7 * luck()) * F.every, z = (gj + 0.15 + 0.7 * luck()) * F.every, roll = luck(), which = luck();
      if (roll > F.share || !zone(x, z) || W.forest.depth(x, z) < F.depth || !env.dry(x, z, 0.5) || !W.roadClear(x, z, F.road) || env.taken(x, z, F.apart, F.place)) continue;
      let name = pick(F.mix, which);
      if (name === 'hidden-shrine' && W.forest.depth(x, z) < F.deep) name = 'glade';
      if ((name === 'woodcutter' || name === 'hunter') && !W.roadNear(x, z, F.track)) name = 'fallen';
      lay(name, FOREST_KITS[name], x, z, N.wood + (gi + 80) * 160 + gj + 80, undefined, name === 'fallen' || name === 'mossy' ? 'shroom' : 'glade');
    }

  // ---- the meadows' small stories
  const M = MORE.meadow;
  for (let gi = -Math.ceil(W.edge / M.every); gi < W.edge / M.every; gi++)
    for (let gj = -Math.ceil(W.edge / M.every); gj < W.edge / M.every; gj++) {
      const luck = luckOf(gi, gj, 2), x = (gi + 0.15 + 0.7 * luck()) * M.every, z = (gj + 0.15 + 0.7 * luck()) * M.every, roll = luck(), which = luck();
      if (roll > M.share || !zone(x, z) || !env.dry(x, z, 1) || !W.roadClear(x, z, M.road) || env.taken(x, z, M.apart, M.place)) continue;
      if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => W.forest.depth(x + a * M.wood, z + b * M.wood) > 0)) continue;
      if (Math.abs(W.heightAt(x + 8, z) - W.heightAt(x - 8, z)) > M.slope * 16 || Math.abs(W.heightAt(x, z + 8) - W.heightAt(x, z - 8)) > M.slope * 16) continue;
      const name = pick(M.mix, which);
      lay(name, MEADOW_KITS[name], x, z, N.meadow + (gi + 50) * 100 + gj + 50);
    }
}
