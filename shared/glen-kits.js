// What a glen and a quiet nook wear (shared/glens.js found them and dug them: W.glens, W.nooks; config/glens.js): kits
// of the zone's own things (island-kits.js), laid with the zone's dress after the stops and before everything laid by
// rule, so that a copse or a farm's field keeps off them.
//   a glen    a kit every few steps of its line: the bed's pebbles (ground 'creek': the page lays the stream over it),
//             its banks' lush green ('glen': tall grass, ferns and flowers grow there, island-flora.js), mossy boulders
//             and rocks at the banks' feet, reeds by the water, logs and driftwood in it, toadstools, big trees and
//             stumps along its rims; once a ruin on a bank, once a broken cart on the bed, a cairn at each end, a
//             trodden path from its end by the road to that road. The bed's middle and a group's place stay free: she
//             runs it, and the chests' rule (shared/chests.js) finds room there.
//   a nook    one kit: a ravine's dead end (an idol between two stones), a pond (reeds, a boat, a bench), a hut in the
//             wood, a lone oak with a bench under it, a spring by a wayside shrine.
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock; a kit's luck is its own stream.
import { GLENS } from './config/glens.js';
import { troughAt } from './glens.js';
import { treeOf } from './island-kit-places.js';
import { hypot, sin, cos, TAU } from './worldgen/det.js';

const EACH = 4; // a glen's kit dresses this many stretches of its line (GLENS.seg m each)
const ANY = 9; // (a thing in a trough stands on its banks as they are: no slope is too steep for it)

// A kit's own frame from the map's (the kits are laid unturned: its right is the map's -x, its front +z)
const A = (k, x) => k.x - x, B = (k, z) => z - k.z;
const put = (k, kind, x, z, o = {}) => k.put(kind, A(k, x), B(k, z), { slope: ANY, ...o });
// the point `d` m off a line's stretch i (t along it) on a side (1: its right as it runs)
const beside = (line, i, t, side, d) => {
  const a = line[i], b = line[Math.min(line.length - 1, i + 1)], sx = b.x - a.x || 1e-9, sz = b.z - a.z, l = hypot(sx, sz);
  return [a.x + sx * t - (sz / l) * side * d, a.z + sz * t + (sx / l) * side * d];
};
// (the quarter turn that lays a long thing along the line there, or -1: the line runs askew of both axes)
const alongQ = (line, i) => {
  const a = line[i], b = line[Math.min(line.length - 1, i + 1)], sx = Math.abs(b.x - a.x), sz = Math.abs(b.z - a.z);
  return sx > 2.2 * sz ? 0 : sz > 2.2 * sx ? 1 : -1;
};

/**
 * The ground a trough wears, laid before its things (and before the next kit's: the last laid ground is the one that
 * lies): its banks and rims a lush green all along, then its bed's pebbles, a piece every few stretches (the bed's
 * width changes along it).
 */
function ground(env, line) {
  const far = Math.max(...line.map(p => p.b + (p.wl + p.wr) / 2));
  env.ground({ t: 'path', kind: 'glen', pts: line.map(p => [p.x, p.z]), w: 2 * far + 7 });
  for (let i = 0; i < line.length - 1; i += EACH) {
    const pts = line.slice(i, i + EACH + 1);
    env.ground({ t: 'path', kind: 'creek', pts: pts.map(p => [p.x, p.z]), w: 2 * 0.94 * Math.min(...pts.map(p => p.b)) });
  }
}

/** Dresses the stretches i0..i1 of a trough's line. o: trees: its rims' trees; calm: fewer things (a ravine). */
function dressLine(k, env, line, i0, i1, o = {}) {
  for (let i = i0; i < i1; i++) {
    const p = line[i];
    for (const side of [1, -1]) {
      const w = side > 0 ? p.wr : p.wl, t = k.R();
      // at the bank's foot: a mossy boulder or a rock; reeds by the water
      if (k.R() < (o.calm ? 0.4 : 0.6)) {
        const big = k.R() < 0.34, s = big ? k.luck(1.25, 2.2) : k.luck(0.55, 1.15), [x, z] = beside(line, i, t, side, p.b + s * 0.55 + k.luck(0.1, 1.3));
        put(k, big ? 'boulder' : 'rock', x, z, { s, room: 0.4 });
      }
      if (k.R() < 0.55) put(k, 'reeds', ...beside(line, i, k.R(), side, p.b - k.luck(0.3, 1.1)), { s: k.luck(0.8, 1.3) });
      if (k.R() < 0.3) put(k, 'toadstool', ...beside(line, i, k.R(), side, p.b + k.luck(0.5, w)), { s: k.luck(0.7, 1.4) });
      // on its rim: a big tree, or a stump, a bush
      if (o.trees !== false) {
        const roll = k.R(), [x, z] = beside(line, i, k.R(), side, p.b + w + k.luck(1.5, 5.5));
        if (roll < 0.62) k.tree(treeOf(k, env, i + (side > 0 ? 0 : 1)), A(k, x), B(k, z), k.luck(0.55, 1));
        else if (roll < 0.74) put(k, 'stump', x, z, { s: k.luck(0.9, 1.4) });
        else if (roll < 0.9) put(k, 'bush', x, z, { s: k.luck(0.9, 1.5) });
        if (k.R() < 0.3) {
          const [x2, z2] = beside(line, i, k.R(), side, p.b + w + k.luck(8, 14));
          k.tree(treeOf(k, env, i + 2), A(k, x2), B(k, z2), k.luck(0.4, 0.9));
        }
      }
    }
    // in the water: a log across it, driftwood, old bones now and then (no wall: she runs through)
    const roll = k.R(), [x, z] = beside(line, i, k.R(), k.R() < 0.5 ? 1 : -1, k.luck(0, p.b * 0.6));
    if (roll < 0.22) put(k, 'log', x, z, { s: k.luck(0.9, 1.35) });
    else if (roll < 0.4) put(k, 'driftwood', x, z, { s: k.luck(0.8, 1.3) });
    else if (roll < 0.46) put(k, 'bones', x, z, { s: k.luck(0.6, 0.9) });
    // a fallen trunk along a bank's foot, where the line runs along one of the map's axes
    const q = alongQ(line, i);
    if (!o.calm && q >= 0 && k.R() < 0.16) {
      const side = k.R() < 0.5 ? 1 : -1;
      put(k, 'trunk', ...beside(line, i, 0.5, side, p.b + 0.2), { q, s: k.luck(0.6, 0.85), room: 0.3 });
    }
  }
}

// the ruin on a bank: broken walls and an arch on the rim, a slab and a stone at its foot
function ruin(k, line, i) {
  const side = line[i].wr > line[i].wl ? -1 : 1, p = line[i], w = side > 0 ? p.wr : p.wl, q = alongQ(line, i);
  const rim = d => beside(line, i, 0.5, side, p.b + w + d);
  if (q >= 0) {
    const [x, z] = rim(3.5), ux = q === 0 ? 1 : 0, uz = q === 0 ? 0 : 1;
    put(k, 'wall-ruin', x - ux * 3.2, z - uz * 3.2, { q, s: k.luck(0.9, 1.1) });
    put(k, 'wall-ruin', x + ux * 3.4, z + uz * 3.4, { q, s: k.luck(0.7, 0.9) });
    put(k, 'arch', ...rim(9), { q, s: 1.1 });
  }
  put(k, 'tower-ruin', ...rim(q >= 0 ? 16 : 7), { s: k.luck(0.85, 1), room: 0.6 });
  put(k, 'slab', ...beside(line, i, 0.2, side, p.b + 0.4), { q: Math.max(0, q), s: 0.75 });
  put(k, 'menhir', ...beside(line, i, 0.9, side, p.b + 0.8), { s: k.luck(0.6, 0.8) });
  put(k, 'menhir-b', ...beside(line, i, 0.6, -side, p.b + 0.9), { s: k.luck(0.5, 0.7) });
  put(k, 'cairn', ...beside(line, i, 0.4, -side, p.b - 0.4), { s: 0.8 });
}
// the broken cart on the bed, its load about it
function wreck(k, line, i) {
  const side = k.R() < 0.5 ? 1 : -1, p = line[i], at = (t, d) => beside(line, i, t, side, d);
  put(k, 'cart-broken', ...at(0.5, p.b - 1.5), { q: Math.floor(k.R() * 4), room: 0.3 });
  put(k, 'crate', ...at(0.1, p.b - 0.8), { s: 0.85, room: 0.2 });
  put(k, 'barrel', ...at(0.9, p.b - 0.7), { room: 0.2 });
  put(k, 'bag', ...at(0.3, p.b - 2.6));
  put(k, 'bag', ...at(0.75, p.b - 2.9));
  put(k, 'bones', ...at(0.6, p.b - 3.2), { s: 0.9 });
}

// ---- the nooks. A kit's frame is the map's own (unturned): its things by the map's x and z from its middle.
function pond(k, env, q) {
  const r = q.pond.r, at = (a, d) => [q.x + sin(a) * d, q.z + cos(a) * d], a0 = k.luck(0, TAU);
  k.disc('glen', 0, 0, r + 11);
  k.disc('creek', 0, 0, r * 1.02);
  for (let i = 0; i < 14; i++) put(k, 'reeds', ...at(a0 + (i / 14) * TAU + k.luck(-0.15, 0.15), r * k.luck(0.72, 0.95)), { s: k.luck(0.9, 1.5) });
  if (!put(k, 'rowboat', ...at(a0 + 0.4, r * 0.55), { q: Math.floor(k.R() * 4), room: 0.2 })) put(k, 'driftwood', ...at(a0 + 0.4, r * 0.5));
  put(k, 'bench', ...at(a0 + 2.2, r + 3.6), { q: Math.floor(k.R() * 4) });
  for (let i = 0; i < 4; i++) put(k, i % 2 ? 'rock' : 'boulder', ...at(a0 + 3.3 + i * 0.5, r + k.luck(0.5, 2.5)), { s: i % 2 ? k.luck(0.6, 1) : k.luck(1.2, 1.9), room: 0.4 });
  put(k, 'driftwood', ...at(a0 + 5, r * 0.8));
  put(k, 'log', ...at(a0 + 1.3, r + 2), { s: 1.1 });
  for (let i = 0; i < 6; i++) put(k, 'toadstool', ...at(k.luck(0, TAU), r + k.luck(2, 8)), { s: k.luck(0.7, 1.4) });
  let stood = 0;
  for (let i = 0; i < 7; i++) {
    const [x, z] = at(a0 + 0.9 + i * 0.83 + k.luck(-0.2, 0.2), r + k.luck(6, 13));
    if (k.tree(i % 3 ? 'birch' : treeOf(k, env, i), A(k, x), B(k, z), k.luck(0.5, 1))) stood++;
  }
  if (stood < 2) k.failed = true;
}
function oak(k, env, q) {
  if (!k.tree('oak', 0, 0, 1)) return void (k.failed = true);
  k.disc('glade', 0, 0, 14);
  k.disc('buttercups', 3, 2, 6.5);
  const a0 = k.luck(0, TAU), at = (a, d) => [q.x + sin(a) * d, q.z + cos(a) * d];
  put(k, 'bench', ...at(a0, 4.6), { q: Math.floor(k.R() * 4) });
  put(k, 'cairn', ...at(a0 + 2, 6.5), { s: 0.8 });
  put(k, 'slab', ...at(a0 + 3.6, 7.5), { q: 0, s: 0.6 });
  for (let i = 0; i < 7; i++) put(k, ['bed-blue', 'bed-gold', 'bed-red'][i % 3], ...at(a0 + i * 0.9, k.luck(5, 11)), { s: k.luck(0.8, 1.2) });
  put(k, 'rock', ...at(a0 + 4.6, 9), { s: k.luck(0.5, 0.8) });
}
function shed(k, env, q) {
  if (!k.put('hut', 0, -3, { must: true, turn: 0, slope: 0.3 })) return;
  k.disc('shroom', 0, 0, 13);
  k.disc('trod', 0, 2.6, 5);
  k.put('woodpile', -4.9, -2.7, { turn: 1 });
  k.put('cart-broken', 6.2, 3.6, { turn: 1 });
  k.put('stump-axe', 2.8, 3.6);
  k.put('trunk', -7.5, 6, { turn: 1, s: 0.8, slope: 0.5 });
  k.put('barrel', -2.9, -0.2);
  k.put('crate', 3.3, -0.6, { s: 0.85 });
  k.put('campfire', -1.6, 5.4, { s: 0.75 });
  k.put('log', -3.8, 6.4, { s: 0.9 });
  k.put('bones', 1.8, 7, { s: 0.7 });
  k.put('wall-ruin', 0, -10, { turn: 0, s: 0.7 });
  for (let i = 0; i < 5; i++) k.put('toadstool', k.luck(-9, 9), k.luck(-9, 9), { s: k.luck(0.8, 1.5) });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + k.luck(-0.2, 0.2), d = k.luck(11, 17);
    k.tree(treeOf(k, env, i), sin(a) * d, cos(a) * d, k.luck(0.5, 1));
  }
  void q;
}
function ravine(k, env, q) {
  ground(env, q.line);
  dressLine(k, env, q.line, 0, q.line.length - 1, { calm: true });
  const p = q.line[1], n = q.line[2], ux = (n.x - p.x) / GLENS.seg, uz = (n.z - p.z) / GLENS.seg;
  if (!put(k, 'idol', p.x, p.z, { s: 1.15, must: true, near: true, room: 0.2 })) return;
  put(k, 'menhir-b', p.x - uz * 2.3, p.z + ux * 2.3, { s: 0.58, room: 0.2 });
  put(k, 'menhir-b', p.x + uz * 2.3, p.z - ux * 2.3, { s: 0.58, room: 0.2 });
  put(k, 'slab', p.x + ux * 2.6, p.z + uz * 2.6, { q: Math.abs(ux) > Math.abs(uz) ? 1 : 0, s: 0.5, room: 0.2 });
  put(k, 'pot', p.x + ux * 2.2 + uz * 0.6, p.z + uz * 2.2 - ux * 0.6);
  put(k, 'vase', p.x + ux * 2.2 - uz * 0.7, p.z + uz * 2.2 + ux * 0.7);
  for (let i = 0; i < 6; i++) put(k, 'toadstool', p.x + k.luck(-3.5, 3.5), p.z + k.luck(-3.5, 3.5), { s: k.luck(0.8, 1.5) });
}
function spring(k, env, q) {
  const a0 = k.luck(0, TAU), at = (a, d) => [q.x + sin(a) * d, q.z + cos(a) * d], r = q.pond.r;
  if (!put(k, 'wayside-shrine', ...at(a0, r + 2.2), { s: 1.5, must: true, room: 0.3, yaw: a0 + Math.PI })) return;
  k.disc('glen', 0, 0, 13);
  k.disc('creek', 0, 0, r * 1.05);
  for (let i = 0; i < 6; i++) put(k, 'reeds', ...at(a0 + 1 + i * 0.8, r * k.luck(0.75, 1)), { s: k.luck(0.8, 1.2) });
  put(k, 'cairn', ...at(a0 + 0.9, r + 2.4), { s: 0.9 });
  put(k, 'cairn', ...at(a0 - 0.9, r + 2.6), { s: 0.7 });
  put(k, 'bench', ...at(a0 + Math.PI, r + 3.4), { q: Math.floor(k.R() * 4) });
  put(k, 'rock', ...at(a0 + 2.2, r + 1.2), { s: k.luck(0.6, 0.9), room: 0.3 });
  for (let i = 0; i < 5; i++) put(k, ['bed-blue', 'bed-gold'][i % 2], ...at(a0 + i * 1.2, r + k.luck(2, 6)), { s: k.luck(0.8, 1.2) });
  for (let i = 0; i < 4; i++) {
    const [x, z] = at(a0 + 0.6 + i * 1.5, r + k.luck(7, 11));
    k.tree(i % 2 ? 'birch' : treeOf(k, env, i), A(k, x), B(k, z), k.luck(0.5, 0.95));
  }
}
const NOOK_PLANS = { pond, oak, shed, ravine, spring };

/** Lays the glens' and the nooks' kits. kit(kind, x, z, q, n, o): a kit to be laid (island-kits.js). After the stops', before everything laid by rule. */
export function layGlens(env, kit) {
  const W = env.W;
  (W.glens || []).forEach((g, gn) => {
    const line = g.line, last = line.length - 1, at = f => Math.max(1, Math.min(last - 2, Math.round(f * last)));
    const ruinAt = at(0.36 + 0.1 * ((gn * 7) % 3)), wreckAt = at(0.66 + 0.06 * ((gn * 5) % 3));
    ground(env, line);
    for (let i0 = 0, seg = 0; i0 < last; i0 += EACH, seg++) {
      const i1 = Math.min(last, i0 + EACH), m = line[Math.min(last, i0 + (EACH >> 1))];
      const k = kit('glen', m.x, m.z, 0, 130000 + gn * 512 + seg, { at: g.key });
      dressLine(k, env, line, i0, i1);
      if (ruinAt >= i0 && ruinAt < i1) ruin(k, line, ruinAt);
      if (wreckAt >= i0 && wreckAt < i1) wreck(k, line, wreckAt);
      // a cairn at each end; from the end by the road a trodden path to it
      for (const e of [0, last]) {
        if (e < i0 || e > i1) continue;
        const p = line[e], [x, z] = beside(line, Math.min(e, last - 1), e ? 1 : 0, 1, p.b + 1.5);
        put(k, 'cairn', x, z, { s: 1.1 });
        if (hypot(p.x - g.entry.x, p.z - g.entry.z) < 1) put(k, 'signpost', ...beside(line, Math.min(e, last - 1), e ? 1 : 0, -1, p.b + 1.8)), k.pathToRoad('trod', A(k, p.x), B(k, p.z), GLENS.reach + 40, 2.4);
      }
      k.commit();
    }
  });
  (W.nooks || []).forEach((q, n) => {
    const at = q.line ? q.line[q.line.length >> 1] : q, k = kit('nook', at.x, at.z, 0, 140000 + n, { at: q.key });
    NOOK_PLANS[q.kind](k, env, q);
    q.dressed = !!k.commit();
  });
}

/** Is a place on a glen's bed or a nook's ground (for whoever lays things by rule later: a chest's spot)? */
export const glenAt = (W, x, z) => (W.glens || []).find(g => hypot(g.x - x, g.z - z) < g.len && troughAt(g.line, x, z).d < 12) || null;
