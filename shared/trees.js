// The trees of the map: ONE place where a tree is a tree, whatever put it there. Every source hands over its points
// and gets tall trees for them: the Sim finds them here, the page draws them from here (client/trees.js), and a new
// map only has to hand over a list (W.trees.plant, below).
//   W.trees.cell(ix, iz)   the trees of a 64 m cell (the cells of the map's own plants, W.VC), made when asked for,
//                          the same from the same seed in any order
//   W.trees.plant(list)    more trees, while the map is being built (old-map.js buildMap): [{x, z, kind, s?, y?, own?}]
// A tree: {x, z, r: its trunk's radius at the ground m (its wall: a square of side 2r), h: its height m, k: 0..1,
// its own number for the picture, kind: a key of TREES.kinds, c: m from its trunk to the edge of its crown,
// y: the height it stands at, only where that is not the ground's (a pavement)}.
// The sources:
//   the forest               forest.js: its own generator, its trunks' walls are its own (W.col.veg)
//   the map's own plants     W.vegCell (world/vegetation.js): the oaks, pines, birches, palms and dead trees keep
//                            their places and their trunks' walls (but one by a bridge's deck or inside a wall:
//                            it stays the map's short tree); W.vegCell goes on giving the bushes, the reeds,
//                            the rocks and the cacti, which is all the copied terrain.js draws of it now
//   the cities' trees        W.urb's trees (metro.js, roadside.js, world/city.js), the port's palms, the dead
//                            trees round a pool: taken out of those lists (their old drawers draw none), their
//                            walls stay in W.solids as the map made them
// The map's builders are left as they are: the trees are taken out of their data when the map is built, and after
// that the map is only read, as ever. Trunks are walls to her and to a car and nothing to a creature (`small`).
// Plain functions of the world: no DOM, no three.js, no Math.random, no clock.
import { hash2 } from './noise.js';
import { TREES } from './config/core.js';

const KINDS = TREES.kinds;
const mix = (a, b, k) => a + (b - a) * (k < 0 ? 0 : k > 1 ? 1 : k);

/** Gathers the trees of a map just built (after the forest has grown): W.trees. */
export function growTrees(W) {
  const T = TREES, VC = W.VC, cells = new Map(), planted = new Map(), plants = W.vegCell;
  const keyOf = (ix, iz) => ix * 4096 + iz;

  // m from a place to the nearest wall that stands up into a crown (not a post, a trunk, a fence or a low shed),
  // T.room at most
  const roomAt = (x, z) => {
    let best = T.room, over;
    W.solids.near(x - best, z - best, x + best, z + best, b => {
      if (b.small) return;
      const d = Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
      if (d >= best) return;
      // (the ground's height is asked only where a wall is this near: on an island it is dear, and most trees stand in the open)
      if (over === undefined) over = W.groundAt(x, z) + T.under;
      if (b.top <= over) return;
      best = d;
    });
    return best;
  };
  // a tree of a kind at a place: `size` 0..1 is how big its source made it among its own; its crown by the room there
  const tree = (x, z, r, kind, size, y) => {
    const K = KINDS[kind], k = hash2(Math.round(x * 8), Math.round(z * 8), W.seed * 31 + 17);
    const c = Math.max(T.slim, Math.min(K.crown, roomAt(x, z) - T.wall));
    const h = Math.max(T.least, mix(K.h[0], K.h[1], 0.7 * size + 0.3 * k) * mix(T.low, 1, (c - T.slim) / (K.crown - T.slim)));
    const t = { x, z, r, h, k, kind, c };
    if (y !== undefined) t.y = y;
    return t;
  };
  // is this plant of the map one of the trees taken over? Not one by a bridge's deck (TREES.deck), nor one the map
  // put inside a wall (a few stand in a house or a rock: tall, they would stand out of its roof)
  const taken = o => KINDS[o.k] !== undefined && !W.deckAt(o.x, o.z, Infinity, 0, T.deck) && !W.col.blocked(o.x, o.z, true);

  const cell = (ix, iz) => {
    const key = keyOf(ix, iz);
    let c = cells.get(key);
    if (c) return c;
    const trees = W.forest ? [...W.forest.cell(ix, iz).trees] : [];
    // (0.3·s: the half of its trunk's box, 0.8..1.5: its sizes, world/vegetation.js)
    for (const o of plants(ix, iz).objs) if (taken(o)) trees.push(tree(o.x, o.z, 0.3 * o.s, o.k, (o.s - 0.8) / 0.7));
    for (const t of planted.get(key) || []) trees.push(t);
    if (cells.size > T.keep) cells.clear();
    cells.set(key, (c = { trees }));
    return c;
  };
  const plant = list => {
    for (const o of list) {
      const s = o.s === undefined ? 1 : o.s, r = o.r === undefined ? T.trunk * s : o.r, key = keyOf(Math.floor(o.x / VC), Math.floor(o.z / VC));
      // (a tree with no wall of its own yet gets one: a trunk, as high as the sky, no wall to a creature)
      if (!o.own) W.solids.add({ minX: o.x - r, maxX: o.x + r, minZ: o.z - r, maxZ: o.z + r, small: true });
      (planted.get(key) || planted.set(key, []).get(key)).push(tree(o.x, o.z, r, o.kind, o.size === undefined ? 0.5 : o.size, o.y));
    }
    cells.clear();
  };
  W.trees = { cell, plant };

  // the map's own plants, as the page draws them from now on: no tree among them
  W.vegCell = (ix, iz) => {
    const c = plants(ix, iz);
    return c.objs.some(taken) ? { objs: c.objs.filter(o => !taken(o)), boxes: c.boxes } : c;
  };
  // the cities' trees: out of the lists the copied drawers read, into this one. Their walls are in W.solids already
  // (a box of 0.6·s a tree: metro.js, roadside.js; 0.6 a palm of the port and 0.7 a dead tree: world/*.js)
  // (one the map put inside a house is drawn by nobody: it was hidden in it, and a tall one would stand out of its roof)
  const own = [], inWall = o => W.col.blocked(o.x, o.z, true);
  let n = 0;
  for (const o of W.urb) {
    if (o.t === 'tree' && KINDS[o.k]) inWall(o) || own.push({ x: o.x, z: o.z, y: o.y, kind: o.k, s: o.s, size: (o.s - 0.75) / 0.55, own: true });
    else W.urb[n++] = o;
  }
  W.urb.length = n;
  for (const c of W.cities) {
    for (const t of c.trees || []) inWall(t) || own.push({ x: t.x, z: t.z, y: c.y + 0.25, kind: t.k, own: true });
    if (c.trees) c.trees.length = 0;
  }
  for (const d of W.deadTrees) inWall(d) || own.push({ x: d.x, z: d.z, y: d.y, kind: 'dead', r: 0.35, size: (d.s - 1) / 0.6, own: true });
  W.deadTrees.length = 0;
  plant(own);
}
