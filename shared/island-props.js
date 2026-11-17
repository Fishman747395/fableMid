// The lands' own things (island.js buildIsland): what each land of the island is known by, stood in groups on its
// open ground: the canyons' hoodoos, the moon forest's glowing mushrooms, the waste's crystals, the steppe's giant
// skulls, the swamps' dead trees, the ash fields' burnt ones, the sky ruins' rings of columns, the heart's obsidian,
// wrecked boats on the beaches, boulders in the first lands (numbers: ISLE.props; models: tools/hf/props.py;
// the picture: client/island-props.js).
//   W.props.list            every thing of the map: {x, z, kind, s: its size m (its largest side), yaw, k: 0..1, its
//                           own number for the picture, land: its land's key}
//   W.props.cell(ix, iz)    the things of a square of ISLE.props.cell m (the page draws a square's things together)
//   wallOf(W, p)            a thing's wall (a box of W.solids), or null: a body goes through it
// A thing is stood where the land as it is now lets it: in its own land, on dry open ground, not on a road or its
// shoulder, not in a place nor by the start, a pack's home or a point of the plan, under the rim's cliffs, on a
// slope its foot can take, clear of every wall and of the other things. One that has a wall is a box of W.solids
// along the map's axes, as a house is: to her, to a car and to a creature (a dead tree's is its trunk: none to a
// creature). They are made once, with the map (a wall wider than the plants' squares cannot be made when asked
// for: grid.js Collision looks 2 m past a square); after that the map is only read, as ever.
// The same from the same seed: a square of a rule has its own stream of numbers (the forest's way), so one rule
// changed moves no other's things. Plain functions of the generated world: no DOM, no three.js, no Math.random, no
// clock; only + - * / and square roots (and the generator's own sin, cos) go into a thing's place.
import { ISLE } from './config/island.js';
import { LAND, LANDS } from './config/worldgen.js';
import { Collision } from './grid.js';
import { hash2, rng } from './noise.js';
import { at } from './worldgen/grid.js';
import { sin, cos, TAU, PI } from './worldgen/det.js';

const P = ISLE.props;
const SALT = 0x5d3a71c9; // the things' own stream of numbers: nothing else of the game draws from it
const HASH = 32; // m: the squares the things stood so far are looked for in (wider than two of the biggest stand apart)

/** Has a thing a wall? (One of a kind with a foot, not smaller than its kind's `least`.) */
const walled = (K, s) => !!K.foot && s >= (K.least || 0);

/**
 * A thing's wall: {minX, maxX, minZ, maxZ, small, top?} as W.solids keeps it, or null (a body goes through it).
 * @param W  the island @param {{x:number, z:number, kind:string, s:number, yaw:number}} p
 */

export function wallOf(W, p) {
  const K = P.kinds[p.kind];
  if (!walled(K, p.s)) return null;
  // (a long thing lies along one of the map's axes: its length along x at yaw 0, along z a quarter turn on)
  const along = K.foot * p.s, across = (K.long || K.foot) * p.s, turned = !!K.long && Math.round(p.yaw / (PI / 2)) % 2 === 1;
  const hx = turned ? across : along, hz = turned ? along : across;
  const b = /** @type {any} */ ({ minX: p.x - hx, maxX: p.x + hx, minZ: p.z - hz, maxZ: p.z + hz, small: !!K.trunk });
  if (K.top) b.top = W.heightAt(p.x, p.z) + K.top * p.s;
  return b;
}

/** Gives the island W its lands' own things: W.props, and their walls into W.solids. Last of all (after the places, the packs, the forest). */
export function props(W, G) {
  const { g } = G, n = g.n, last = n - 1, list = [], made = [], stood = new Map(), start = W.start;
  const cellOf = (x, z) => Math.max(0, Math.min(last, Math.round((x + g.half) / g.cell))) + Math.max(0, Math.min(last, Math.round((z + g.half) / g.cell))) * n;
  // how steep the generator's land is about a place, m a metre (its own grid: cheap, where the mesh is not made yet)
  const steepAt = (x, z) => {
    const c = cellOf(x, z), i = c % n, j = (c - i) / n, H = G.h, e = (a, b) => H[Math.max(0, Math.min(last, a)) + Math.max(0, Math.min(last, b)) * n];
    const sx = (e(i + 1, j) - e(i - 1, j)) / (2 * g.cell), sz = (e(i, j + 1) - e(i, j - 1)) / (2 * g.cell);
    return Math.sqrt(sx * sx + sz * sz);
  };
  const walls = new Collision(W.solids, { cell: W.VC, get: W.vegCell }); // (the map's walls and the cliffs' rock; a tree's trunk is kept clear of by the forest's own rule, `wood`)
  // the packs' homes and the plan's points, in squares, to keep clear of
  const marks = new Map(), mark = (x, z, r) => {
    const key = Math.floor(x / 64) * 4096 + Math.floor(z / 64);
    (marks.get(key) || marks.set(key, []).get(key)).push({ x, z, r });
  };
  for (const p of W.packs) mark(p.x, p.z, P.pack);
  for (const p of G.pois) mark(p.x, p.z, P.poi);
  for (const c of W.cars) mark(c.x, c.z, P.pack);
  const marked = (x, z, pad) => {
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const l = marks.get((Math.floor(x / 64) + a) * 4096 + Math.floor(z / 64) + b);
        if (l) for (const m of l) if ((m.x - x) * (m.x - x) + (m.z - z) * (m.z - z) < (m.r + pad) * (m.r + pad)) return true;
      }
    return false;
  };
  // is another thing nearer than the two stand apart (w: this one's wall, if it has one: is another's wall nearer than P.room to it)?
  const crowded = (x, z, s, w) => {
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const l = stood.get((Math.floor(x / HASH) + a) * 4096 + Math.floor(z / HASH) + b);
        if (!l) continue;
        for (const q of l) {
          if (!w && (q.p.x - x) * (q.p.x - x) + (q.p.z - z) * (q.p.z - z) < (q.p.s + s) * (q.p.s + s) * P.gap * P.gap) return true;
          if (w && q.w && w.minX - q.w.maxX < P.room && q.w.minX - w.maxX < P.room && w.minZ - q.w.maxZ < P.room && q.w.minZ - w.maxZ < P.room) return true;
        }
      }
    return false;
  };
  const wooded = (x, z) => W.forest.depth(x, z) > 0;
  const top = ISLE.cliff.from - P.under, off = ISLE.roads.shoulder + P.road;

  // is this open land for a rule's things (in or by the forest for a 'wood' rule; `pad` m out of it for the others)?
  const open = (x, z, where, pad) =>
    where === 'beach' ||
    (where === 'wood'
      ? wooded(x, z) || wooded(x + P.by, z) || wooded(x - P.by, z) || wooded(x, z + P.by) || wooded(x, z - P.by)
      : !(wooded(x, z) || wooded(x + pad, z) || wooded(x - pad, z) || wooded(x, z + pad) || wooded(x, z - pad)));
  // is a tree within r m of (x, z)? (the kits' trees: a copse, a hedgerow, a lone tree on the meadow, laid before these)
  const treeNear = (x, z, r) => {
    for (let a = Math.floor((x - r) / W.VC); a <= Math.floor((x + r) / W.VC); a++)
      for (let b = Math.floor((z - r) / W.VC); b <= Math.floor((z + r) / W.VC); b++)
        for (const t of W.trees.cell(a, b).trees) if ((t.x - x) * (t.x - x) + (t.z - z) * (t.z - z) < r * r) return true;
    return false;
  };
  // may a thing of a kind, s m big, stand at (x, z) in the land of a rule? (What is asked cheaply and says no most often, first.)
  const free = (x, z, kind, s, land, where, yaw) => {
    const K = P.kinds[kind], b = K.base * s;
    if (Math.abs(x) > W.edge - P.edge || Math.abs(z) > W.edge - P.edge || G.land[cellOf(x, z)] !== land) return false;
    if ((x - start.x) * (x - start.x) + (z - start.z) * (z - start.z) < P.start * P.start || W.placeBy(x, z) < P.place || crowded(x, z, s, null)) return false;
    if (!open(x, z, where, P.wood + b) || !W.roadClear(x, z, off + b) || W.dress.by(x, z, b + 1.5) < b + 1.5) return false; // (nor on a kit's field, path or yard: island-kits.js)
    if (where !== 'wood' && treeNear(x, z, b + P.tree)) return false;
    const h = W.heightAt(x, z);
    if (h > top || W.seaAt(x, z)) return false;
    if (where === 'beach') {
      const sea = at(G.shore, g, x, z);
      if (sea < b || sea > P.beach[0] || h > P.beach[1]) return false;
    }
    // the land under it: dry (over the water there is by it), and no steeper than its foot can take
    const dry = W.waterAt(x, z) + P.water;
    if (h < dry) return false;
    for (const [ex, ez] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ph = W.heightAt(x + ex * b, z + ez * b);
      if (Math.abs(ph - h) > K.slope * b || ph < dry) return false;
    }
    if (!walled(K, s)) return true;
    const w = wallOf(W, { x, z, kind, s, yaw });
    return !marked(x, z, K.foot * s) && !crowded(x, z, s, w) && !walls.near(w.minX - P.room, w.minZ - P.room, w.maxX + P.room, w.maxZ + P.room, b => b.maxX > w.minX - P.room && b.minX < w.maxX + P.room && b.maxZ > w.minZ - P.room && b.minZ < w.maxZ + P.room);
  };
  const stand = (x, z, kind, s, yaw, k, land) => {
    const p = { x, z, kind, s, yaw, k, land: LANDS[land].key }, w = wallOf(W, p), key = Math.floor(x / HASH) * 4096 + Math.floor(z / HASH);
    (stood.get(key) || stood.set(key, []).get(key)).push({ p, w });
    if (w) made.push(w);
    list.push(p);
  };

  // where each land lies (the squares of a rule are looked through only there)
  const box = new Map();
  for (let c = 0; c < n * n; c++) {
    const l = G.land[c], ix = c % n, iz = (c - ix) / n, b = box.get(l);
    if (!b) box.set(l, [ix, iz, ix, iz]);
    else (b[0] = Math.min(b[0], ix)), (b[1] = Math.min(b[1], iz)), (b[2] = Math.max(b[2], ix)), (b[3] = Math.max(b[3], iz));
  }
  // the rules: each land's, numbered in turn, then the outcrops of the slopes (numbered apart: a rule added there
  // moves no other rule's things)
  const rules = [];
  let ruled = 0;
  for (const key in P.lands) for (const r of P.lands[key]) rules.push([key, ++ruled, ...r]);
  P.steep.forEach((r, i) => rules.push([r[0], 500 + i, ...r.slice(1)]));
  for (const [key, rule, kind, every, chance, count, r, where] of rules) {
    const land = LAND[key], b = box.get(land);
    if (!b) continue;
    const K = P.kinds[kind];
    for (let i = Math.floor((b[0] * g.cell - g.half) / every); i <= Math.floor((b[2] * g.cell - g.half) / every); i++)
      for (let j = Math.floor((b[1] * g.cell - g.half) / every); j <= Math.floor((b[3] * g.cell - g.half) / every); j++) {
        if (G.land[cellOf((i + 0.5) * every, (j + 0.5) * every)] !== land && where !== 'beach') continue; // (most of a land's box is not the land)
        const R = rng(((hash2(i, j, W.seed * 31 + 40 + rule) * 4294967296) | 0) ^ SALT);
        if (R() >= chance) continue;
        // the group's middle: in its square, a little off its edges; a beach's: where the square has sand
        let cx = 0, cz = 0, found = false;
        for (let t = 0; t < P.tries && !found; t++) {
          cx = (i + 0.15 + 0.7 * R()) * every;
          cz = (j + 0.15 + 0.7 * R()) * every;
          found = where === 'beach' ? free(cx, cz, kind, K.size[0], land, where, 0) : G.land[cellOf(cx, cz)] === land && open(cx, cz, where, P.wood) && (where !== 'steep' || steepAt(cx, cz) > P.slope);
        }
        if (!found) continue;
        const many = count[0] + Math.floor(R() * (count[1] - count[0] + 1)), turn = R() * TAU;
        for (let m = 0; m < many; m++)
          for (let t = 0; t < P.tries; t++) {
            // (the first stands in the middle; a ring's stand round it, evenly, each a little off its place)
            const a = where === 'ring' ? turn + ((m + (R() - 0.5) * 0.4) / many) * TAU : R() * TAU, d = where === 'ring' ? r * (0.9 + 0.2 * R()) : m ? r * Math.sqrt(R()) : 0;
            const x = cx + sin(a) * d, z = cz + cos(a) * d, s = K.size[0] + (K.size[1] - K.size[0]) * (where === 'steep' ? 0.4 + 0.6 * R() : R()), k = R(); // (an outcrop's are the bigger ones)
            const yaw = K.long ? Math.floor(R() * 4) * (PI / 2) : R() * TAU;
            if (!free(x, z, kind, s, land, where, yaw)) continue;
            stand(x, z, kind, s, yaw, k, land);
            break;
          }
      }
  }

  for (const w of made) W.solids.add(w); // (all at once, when all are stood: the map's walls are looked through as they were meanwhile)
  // the things in the squares the page draws them by
  const C = P.cell, cells = new Map(), NONE = Object.freeze([]);
  for (const p of list) {
    const key = Math.floor(p.x / C) * 4096 + Math.floor(p.z / C);
    (cells.get(key) || cells.set(key, []).get(key)).push(p);
  }
  W.props = { list, cell: (ix, iz) => cells.get(ix * 4096 + iz) || NONE };
}
