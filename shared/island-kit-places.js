// The dress of a place (island-kits.js lays it as a kit of its own, the place's lot its ground): what makes a town,
// a village and the start look lived in, as the owner's pictures of Город Надежды show it.
//   the square     trodden earth (a town's: setts) round the lot's middle, no wider than the houses' doors; the way
//                  from it to the road; a doorstep path from every door; bare earth at the walls' feet
//   the houses     flowers under the windows either side of a door and along a side wall; by a door a few of what
//                  stands by a door (a barrel, a bench, a crate, a lamp); a wagon and hay by a barn; a garden of a
//                  few rows behind some houses, a fence on its far side
//   the hall       a place's big house. The start's stands in its own garden (ISLE's tests walk and drive round
//                  that house: nothing with a wall stands within its yard, so its yard is rows, flowers and what
//                  has no wall: bags, crates of the harvest, a bucket)
//   the middle     the elder's, and hers to rise in: kept free; the well beside it; a market's stalls in a town;
//                  the dummies where the would-be heroes train
//   the trees      the land's own, between and behind the houses (never on the square, by a door or in a yard),
//                  and round the lot
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock; only + - * / and square roots (and the
// generator's own sin, cos).
import { KITS, HOUSES } from './config/kits.js';
import { ISLE } from './config/island.js';
import { LANDS } from './config/worldgen.js';
import { hypot, sin, cos, TAU } from './worldgen/det.js';
import { quarterTo } from './island-places.js';
import { dressFace } from './settle-dress.js';
import { dressHope } from './hope-dress.js';

const D = KITS.dress, C = KITS.clear;
/** A land's own trees (TREES.kinds). */
export const TREES = { hope: ['oak', 'birch', 'birch'], meadows: ['oak', 'oak', 'birch'], woods: ['pine', 'birch', 'pine'] };
/** A land's trees of the open meadow (a copse, a hedgerow, a lone tree): round-crowned oaks the most, as the concept's meadows. */
export const OPEN_TREES = { hope: ['oak', 'birch', 'oak'], meadows: ['oak', 'oak', 'birch'], woods: ['pine', 'birch', 'pine'] };
export const landKey = (env, x, z) => LANDS[env.landAt(x, z)].key;
/** A tree of the land a kit stands in: one of its three, by the kit's luck. */
export const treeOf = (k, env, i = 0) => (TREES[landKey(env, k.x, k.z)] || TREES.hope)[(i + Math.floor(k.R() * 3)) % 3];
/** A tree of the open meadow of the land a kit stands in. */
export const openTreeOf = (k, env, i = 0) => (OPEN_TREES[landKey(env, k.x, k.z)] || OPEN_TREES.hope)[(i + Math.floor(k.R() * 3)) % 3];
// what stands by a door: in a town, in a village
const BY_DOOR = {
  town: ['barrel', 'crate', 'bench', 'barrel', 'vase', 'pot', 'lamp-post', 'barrel-apples', 'bag', 'bench'],
  village: ['barrel', 'bench', 'crate', 'bucket', 'bag', 'barrel', 'crate-farm', 'crate-apples', 'hay-bale', 'bench'],
};
const NO_WALL = ['bag', 'crate-apples', 'crate-carrots', 'bucket', 'crate-farm', 'pot', 'bag']; // (what may lie in a yard that is kept free of walls)

/** Dresses the place `s` (a site of W.sites) with the kit `k`. */
export function dressPlace(env, k, s) {
  const P = KITS.sites[s.kind], town = s.kind === 'hub' || s.kind === 'town', ground = town ? 'cobble' : 'earth', land = landKey(env, s.x, s.z);
  const square = Math.max(C.mid + 3.4, P.ring - D.strip); // m: the trodden square's reach from the middle
  const patch = p => k.patches.push(p);
  // (no walled thing in a hall's yard, nor on her way from the square's middle to the road)
  const halls = s.houses.filter(b => b.yard > ISLE.sites.gap);
  const inYard = (x, z, pad) => halls.some(b => x > b.box[0] - b.yard - pad && x < b.box[2] + b.yard + pad && z > b.box[1] - b.yard - pad && z < b.box[3] + b.yard + pad);
  const onWay = (x, z, pad) => {
    const dx = s.qx - s.x, dz = s.qz - s.z, l = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - s.x) * dx + (z - s.z) * dz) / l));
    return hypot(x - s.x - dx * t, z - s.z - dz * t) <= 2.4 + pad;
  };
  // (nor a walled thing on a garden or a bed laid before it: a haystack by a barn is not stacked on the next house's rows)
  const onBed = (x, z, pad) => k.patches.some(p => p.t === 'rect' && p.kind !== 'earth' && x > p.x0 - pad && x < p.x1 + pad && z > p.z0 - pad && z < p.z1 + pad);
  const put = (kind, x, z, o = {}) => {
    const K = KITS.things[kind], [a, b] = k.own(x, z), pad = K.w ? hypot(K.w[0], K.w[1]) : 0;
    return K.w && (inYard(x, z, pad) || onWay(x, z, pad) || (!K.small && onBed(x, z, pad * 0.5))) ? null : k.put(kind, a, b, { room: 0.5, ...o });
  };
  // a rectangle of the map as a patch of ground (x0 < x1, z0 < z1 whichever way it was given)
  const rect = (kind, xa, za, xb, zb, more = {}) => patch({ t: 'rect', kind, x0: Math.min(xa, xb), z0: Math.min(za, zb), x1: Math.max(xa, xb), z1: Math.max(za, zb), ...more });

  // its houses: drawn as the kits' things are (their walls are the place's: island-places.js settleSites); which hearths smoke is the place's own luck
  for (const b of s.houses) {
    const p = { x: b.x, z: b.z, kind: b.kind, yaw: b.yaw, q: b.q, s: b.s, k: b.k };
    if (HOUSES[b.kind].chimney && (k.R() < 0.75 || s.kind === 'start')) p.lit = 1; // (the start: every hearth, as the concept)
    k.parts.push(p);
  }
  // the square and the way to the road
  k.disc(ground, 0, 0, square);
  patch({ t: 'path', kind: ground, pts: [[s.x, s.z], [s.qx - s.nx * (s.half - 0.5), s.qz - s.nz * (s.half - 0.5)]], w: town ? 6.5 : 4.6 });
  // every house: bare earth at its walls' feet, flowers under its windows, its doorstep's path to the square
  const beds = [], along = new Map(), steps = [];
  s.houses.forEach(b => {
    const d = b.door, tx = -d.nz, tz = d.nx, far = hypot(d.x - s.x, d.z - s.z);
    for (const w of b.walls) rect('earth', w[0] - D.foot, w[1] - D.foot, w[2] + D.foot, w[3] + D.foot);
    // (along its door's wall, from the door: how far the wall goes each way)
    const wall = b.walls.find(w => d.x >= w[0] - 0.01 && d.x <= w[2] + 0.01 && d.z >= w[1] - 0.01 && d.z <= w[3] + 0.01) || b.box;
    const lo = tx ? (tx > 0 ? wall[0] - d.x : d.x - wall[2]) : tz > 0 ? wall[1] - d.z : d.z - wall[3], hi = tx ? (tx > 0 ? wall[2] - d.x : d.x - wall[0]) : tz > 0 ? wall[3] - d.z : d.z - wall[1];
    along.set(b, [lo, hi]); // (kept for the props below)
    const front = k.R() < 0.85, sideBed = k.R() < 0.55 ? (k.R() < 0.5 ? 1 : -1) : 0;
    if (front) {
      if (-1.0 - lo > 0.9) beds.push([d.x + tx * (lo - 0.3) + d.nx * 0.1, d.z + tz * (lo - 0.3) + d.nz * 0.1, d.x - tx * 1.0 + d.nx * D.bed, d.z - tz * 1.0 + d.nz * D.bed]);
      if (hi - 1.0 > 0.9) beds.push([d.x + tx * 1.0 + d.nx * 0.1, d.z + tz * 1.0 + d.nz * 0.1, d.x + tx * (hi + 0.3) + d.nx * D.bed, d.z + tz * (hi + 0.3) + d.nz * D.bed]);
    }
    if (sideBed) {
      // (its side wall, the box's: from its front corner back along the house)
      const e = sideBed, half = (Math.abs(tx) ? b.w : b.d) / 2, deep = Math.abs(tx) ? b.d : b.w;
      beds.push([b.x + tx * e * (half + 0.1) + d.nx * (deep / 2), b.z + tz * e * (half + 0.1) + d.nz * (deep / 2), b.x + tx * e * (half + D.bed) - d.nx * (deep / 2), b.z + tz * e * (half + D.bed) - d.nz * (deep / 2)]);
    }
    // its doorstep: from the door to the square's edge (a house of the second ring: between the first ring's)
    const reach = Math.max(0, far - square + 1.2), ex = s.x + ((d.x - s.x) / far) * (square - 1.2), ez = s.z + ((d.z - s.z) / far) * (square - 1.2);
    if (reach > 0.5) steps.push([[d.x + d.nx * 0.3, d.z + d.nz * 0.3], [d.x + d.nx * Math.min(2.6, reach), d.z + d.nz * Math.min(2.6, reach)], [ex, ez]]);
  });
  for (const [xa, za, xb, zb] of beds) rect('bloom', xa, za, xb, zb);
  for (const pts of steps) patch({ t: 'path', kind: ground, pts, w: D.door });

  // a hall in its own garden (the start's): rows either side of it, flowers behind it, the harvest by its door
  for (const b of halls) {
    const d = b.door, tx = -d.nz, tz = d.nx, half = (Math.abs(tx) ? b.w : b.d) / 2, deep = (Math.abs(tx) ? b.d : b.w) / 2, wide = b.yard - 2.4;
    for (const e of [-1, 1]) {
      const xa = b.x + tx * e * (half + 1.4) - d.nx * (deep + 1.5), za = b.z + tz * e * (half + 1.4) - d.nz * (deep + 1.5), xb = b.x + tx * e * (half + 1.4 + wide) + d.nx * (deep + 0.5), zb = b.z + tz * e * (half + 1.4 + wide) + d.nz * (deep + 0.5);
      if (env.fit(k, Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb), 0.25)) rect(e > 0 ? 'crop' : k.R() < 0.5 ? 'tilled' : 'crop', xa, za, xb, zb, { rows: Math.abs(d.nx) ? 'x' : 'z' });
    }
    rect('bloom', b.x - tx * (half + 0.5) - d.nx * (deep + 0.4), b.z - tz * (half + 0.5) - d.nz * (deep + 0.4), b.x + tx * (half + 0.5) - d.nx * (deep + 4.5), b.z + tz * (half + 0.5) - d.nz * (deep + 4.5));
    for (let i = 0; i < 5; i++) {
      const at = [-3.4, -2.5, 1.6, 2.6, 3.5][i], out = 0.7 + k.R() * 1.3;
      if (at > along.get(b)[0] + 0.3 && at < along.get(b)[1] - 0.3) put(NO_WALL[Math.floor(k.R() * NO_WALL.length)], d.x + tx * at + d.nx * out, d.z + tz * at + d.nz * out);
    }
  }

  // by the doors: a few of what stands by a door, along the door's wall (close to it: they are the house's own)
  const BY = BY_DOOR[town ? 'town' : 'village'];
  s.houses.forEach((b, i) => {
    const d = b.door, tx = -d.nz, tz = d.nx, [lo, hi] = along.get(b);
    const many = 2 + Math.floor(k.R() * 3), spots = [-3.3, -2.3, -1.5, 1.5, 2.3, 3.3].filter(v => v > lo + 0.5 && v < hi - 0.5);
    for (let n = 0; n < many && spots.length; n++) {
      const at = spots.splice(Math.floor(k.R() * spots.length), 1)[0], kind = BY[Math.floor(k.R() * BY.length)], K = KITS.things[kind];
      const out = kind === 'bench' ? 0.5 : kind === 'lamp-post' ? 0.45 : K.w ? K.w[1] + 0.22 : 0.5;
      put(kind, d.x + tx * at + d.nx * out, d.z + tz * at + d.nz * out, kind === 'bench' ? { q: quarterTo(d.nx, d.nz), room: 0.1 } : { room: 0.1 });
    }
    if (b.hall && !halls.includes(b)) put('banner', d.x + tx * 1.5 + d.nx * 0.5, d.z + tz * 1.5 + d.nz * 0.5, { yaw: 0, room: 0.1 });
    // a wagon by a barn's door, hay behind it
    if (b.kind === 'barn') {
      put('wagon', d.x + tx * 3.4 + d.nx * 3.2, d.z + tz * 3.4 + d.nz * 3.2, { q: quarterTo(tx, tz) });
      put('haystack', b.x - d.nx * (b.d / 2 + b.w / 2) * 0.62 + tx * 5.5, b.z - d.nz * (b.d / 2 + b.w / 2) * 0.62 + tz * 5.5, { out: 8 });
      put('hay-bale', d.x - tx * 2.4 + d.nx * 1.1, d.z - tz * 2.4 + d.nz * 1.1);
    }
    // a garden behind some houses: a few rows, fenced on its far side
    if (!town && !b.hall && i % 2 === 1) {
      const back = (Math.abs(d.nx) ? b.w : b.d) / 2 + 1.6, wide = (Math.abs(d.nx) ? b.d : b.w) / 2 + 1, deep = 7 + Math.floor(k.R() * 4);
      const cx = b.x - d.nx * (back + deep / 2), cz = b.z - d.nz * (back + deep / 2), hx = Math.abs(d.nx) ? deep / 2 : wide, hz = Math.abs(d.nx) ? wide : deep / 2;
      const [a0, b0] = k.own(cx - hx, cz - hz), [a1, b1] = k.own(cx + hx, cz + hz);
      if (hypot(cx - s.x, cz - s.z) < s.r + 6 && k.rect(k.R() < 0.6 ? 'crop' : 'tilled', Math.min(a0, a1), Math.min(b0, b1), Math.max(a0, a1), Math.max(b0, b1), { slope: 0.25 })) {
        const [fa, fb] = k.own(b.x - d.nx * (back + deep + 0.4) - tx * wide, b.z - d.nz * (back + deep + 0.4) - tz * wide), [ga, gb] = k.own(b.x - d.nx * (back + deep + 0.4) + tx * wide, b.z - d.nz * (back + deep + 0.4) + tz * wide);
        k.fence(fa, fb, ga, gb);
      }
    }
  });

  // the well by the square's middle (the middle itself is the elder's, and hers to rise in), a signpost where the way meets the road
  const side = k.R() < 0.5 ? 1 : -1, wr = C.mid + 1.8;
  put('well', s.x + s.tx * side * wr * 0.95 + s.nx * wr * 0.31, s.z + s.tz * side * wr * 0.95 + s.nz * wr * 0.31, { s: 1 }) || put('well', s.x - s.tx * side * wr * 0.95 + s.nx * wr * 0.31, s.z - s.tz * side * wr * 0.95 + s.nz * wr * 0.31, { s: 1 });
  put('signpost', s.qx + s.nx * (s.half + 3) + s.tx * 4.5, s.qz + s.nz * (s.half + 3) + s.tz * 4.5, { road: 2 });
  for (const e of town ? [-1, 1] : []) put('lamp-post', s.qx + s.nx * (s.half + 3.4) + s.tx * e * 6.5, s.qz + s.nz * (s.half + 3.4) + s.tz * e * 6.5, { road: 2, face: k.own(s.x, s.z) });
  // a market: stalls on the square, looking at its middle, with what they sell beside them
  const stalls = { hub: 4, town: 2, start: 1 }[s.kind] || 0;
  for (let n = 0, tries = 0; n < stalls && tries < 40; tries++) {
    const a = k.luck(-P.arc / 2, P.arc / 2), sr = k.luck(C.mid + 1.7, square - 1.2), c = cos(a), g = sin(a), x = s.x + (s.nx * c + s.tx * g) * sr, z = s.z + (s.nz * c + s.tz * g) * sr;
    if (s.houses.some(b => hypot(b.door.x + b.door.nx * 3 - x, b.door.z + b.door.nz * 3 - z) < 3.6)) continue; // (not before a door)
    const q = quarterTo(s.x - x, s.z - z), kind = k.R() < 0.5 ? 'stall' : 'stall-cart';
    if (!put(kind, x, z, { q })) continue;
    n++;
    const ux = [0, 1, 0, -1][q], uz = [1, 0, -1, 0][q]; // (the way the stall looks; its side: (uz, -ux))
    put(k.R() < 0.5 ? 'crate-apples' : 'crate-carrots', x + ux * 0.9 + uz * 0.4, z + uz * 0.9 - ux * 0.4, { yaw: k.luck(0, TAU) });
    put(k.R() < 0.5 ? 'barrel-apples' : 'barrel', x + uz * 2.1, z - ux * 2.1, { room: 0.2 });
    put(k.R() < 0.5 ? 'bag' : 'vase', x - uz * 2.0 + ux * 0.3, z + ux * 2.0 + uz * 0.3);
  }
  // where the would-be heroes train (LORE.md): the start's dummies and a rack of weapons
  // (the first place by the square's edge that has room for them, on the luck's side first: a lane or a yard may lie
  // on one; with nowhere free there are none)
  if (s.kind === 'start' || s.kind === 'camp') {
    for (const [sd, back] of [[side, 2], [side, 6], [-side, 2], [-side, 6]]) {
      const x = s.x - s.tx * sd * (square - 1.6) - s.nx * back, z = s.z - s.tz * sd * (square - 1.6) - s.nz * back;
      if (!put('dummy', x, z, { face: k.own(s.x, s.z) })) continue;
      put('dummy', x + s.nx * 2.6, z + s.nz * 2.6, { face: k.own(s.x, s.z) });
      put('weapons', x - s.nx * 2.8, z - s.nz * 2.8);
      break;
    }
  }
  // a settlement's own face (settle-dress.js): before the trees, which keep off what it puts
  if (s.face) dressFace(env, k, s);
  // the land's trees, in the lands that are dressed: between and behind the houses, and round the lot
  if (TREES[land]) {
    const kinds = TREES[land], laid = (x, z) => k.patches.some(p => p.kind !== 'bloom' && (p.t === 'disc' ? hypot(x - p.x, z - p.z) < p.r + 2.5 : p.t === 'rect' ? x > p.x0 - 2.2 && x < p.x1 + 2.2 && z > p.z0 - 2.2 && z < p.z1 + 2.2 : p.pts.some(q => hypot(x - q[0], z - q[1]) < p.w / 2 + 2.6)));
    const before = (x, z) => s.houses.some(b => hypot(b.door.x + b.door.nx * 3.5 - x, b.door.z + b.door.nz * 3.5 - z) < 5); // (not before a door)
    for (let n = 0, tries = 0; n < D.trees[town ? 1 : 0] && tries < 90; tries++) {
      const a = k.luck(0, TAU), r = k.luck(square + 5, s.r - 2), x = s.x + sin(a) * r, z = s.z + cos(a) * r;
      if (inYard(x, z, 1.5) || onWay(x, z, 4) || laid(x, z) || before(x, z)) continue;
      const [ta, tb] = k.own(x, z);
      if (k.tree(kinds[Math.floor(k.R() * 3)], ta, tb, k.luck(0.25, 0.8))) n++;
    }
    for (let a = k.luck(0, 0.5); a < TAU; a += k.luck(0.42, 0.8)) {
      const r = s.r + k.luck(3.5, 13), [ta, tb] = k.own(s.x + sin(a) * r, s.z + cos(a) * r);
      k.tree(kinds[Math.floor(k.R() * 3)], ta, tb);
    }
  }
  // a fire on the start's square, three logs round it: where its would-be heroes stand of an evening (shared/hope-village.js);
  // 3 m from what stands there, off her way from the road, out of a yard and a bed: tried round the middle, the far
  // half (the way is on the near one) and 7 m out first. Last: nothing laid before it moves
  if (s.kind === 'start') {
    const spots = [];
    for (let i = 0; i < 24; i++)
      for (let r = 4.5; r <= square + 1; r += 0.5) spots.push([sin((i * TAU) / 24), cos((i * TAU) / 24), r, Math.abs(r - 7) + (cos((i * TAU) / 24) < 0 ? 6 : 0)]);
    spots.sort((p, q) => p[3] - q[3]);
    for (const [ft, fn, fr] of spots) {
      const x = s.x + (s.tx * ft + s.nx * fn) * fr, z = s.z + (s.tz * ft + s.nz * fn) * fr;
      const clear = k.parts.every(p => hypot(p.x - x, p.z - z) > 3.2) && k.walls.every(w => Math.max(w.minX - x, 0, x - w.maxX) ** 2 + Math.max(w.minZ - z, 0, z - w.maxZ) ** 2 > 9);
      if (!clear || onWay(x, z, 2.5) || inYard(x, z, 2) || k.patches.some(p => p.t === 'rect' && p.kind !== 'earth' && x > p.x0 - 2 && x < p.x1 + 2 && z > p.z0 - 2 && z < p.z1 + 2) || !put('campfire', x, z, { lit: 1 })) continue;
      for (const a of [0.6, 2.7, 4.8]) put('log', x + sin(a) * 2, z + cos(a) * 2, { face: k.own(x + sin(a + TAU / 4) * 4, z + cos(a + TAU / 4) * 4), s: 0.85, room: 0.1 });
      break;
    }
    // last: the start's own dress (the concept's market street, smithy, tavern, fields, mill: shared/hope-dress.js)
    dressHope(env, k, s, { put, rect, patch, onWay, square });
  }
}
