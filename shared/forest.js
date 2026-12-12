// The forest: tall trees over the forest land of the map, so thick that one drives along a road as along a corridor
// of trunks. A layer of its own over the map's plants (world/vegetation.js has a short pine every fifteen metres
// there): these trees are added when the map is built (old-map.js buildMap), and after that the map is only read, as ever.
//   W.vegCell(ix, iz)       the map's own plants of a cell, as before, but under the tall trees its short pines and
//                           oaks are bushes (no trunk to hit), the deeper in the forest the more of them: a green
//                           cone among golden trunks is another forest. Its rocks stay
//   W.forest.cell(ix, iz)   the trees of a 64 m cell (the cells of the map's own plants, W.VC), made when asked for,
//                           the same from the same seed in any order: the Sim collides with them, the page draws them
//   W.forest.depth(x, z)    how deep in the forest a place is, 0..1: the trees thin out to its edge by it, and the
//                           page's haze and light thicken by it, so there is no line anywhere
//   W.forest.open(x, z, pad)  is this the forest's open ground, `pad` m clear of a road (the page's fallen leaves)
//   W.col                   answers with these trunks too: to her and to a car a trunk is a wall as high as the sky,
//                           a creature goes through it as through every trunk and post (`small`: monster-walk.js outOfWalls)
// No tree stands on a road or within a car's width of its edge, in a village, an arena, a camp, a lot by the road,
// a river, on a cliff, or nearer to a wall or to one of the map's own trees than she needs to pass.
// Plain functions of the world: no DOM, no three.js, no Math.random, no clock.
import { Collision } from './grid.js';
import { hash2, rng } from './noise.js';
import { FOREST } from './config/core.js';

const SALT = 0x2f6e2b1d; // the forest's own stream of numbers: nothing else of the game draws from it

/** How deep in the forest a place is: 0 out of it and at its very edge, 1 deep inside. */
export function forestDepth(W, x, z) {
  if (Math.abs(x) > W.edge || Math.abs(z) > W.edge) return 0; // (past the world's edge: the dungeons, the real cities)
  const d = (W.biomeW(x, z).forest - 0.5) / FOREST.deep;
  return d < 0 ? 0 : d > 1 ? 1 : d;
}

/**
 * Grows the forest on a map just built: W.forest, and its trunks into W.col.
 * A tree: {x, z, r: its trunk's radius at the ground m, h: its height m, k: 0..1, its own number for the picture,
 * kind: 'gold'} (the form every tree of the map has: trees.js).
 */
export function growForest(W) {
  const F = FOREST, VC = W.VC, N = Math.round(VC / F.bucket);
  const cells = new Map(), plants = new Map(), plain = W.vegCell;
  // The map's own plants of a cell, as the forest leaves them: a short tree is a bush (of the same share of a bush's
  // size as it had of a tree's: world/vegetation.js), and its trunk is gone, where its own number is under the
  // forest's depth there times `bush`. A cell with no forest is the map's own, untouched. (Kept: the map forgets
  // its own cells and makes them again, the same.)
  const under = (ix, iz) => {
    const key = ix * 4096 + iz;
    let p = plants.get(key);
    if (p) return p;
    const c = plain(ix, iz);
    const tree = o => o.k !== 'rock' && o.k !== 'shrub' && o.k !== 'reed';
    const out = c.objs.filter(o => tree(o) && hash2(Math.round(o.x * 8), Math.round(o.z * 8), W.seed * 31 + 13) < forestDepth(W, o.x, o.z) * F.bush);
    p = !out.length ? c : {
      objs: c.objs.map(o => (out.includes(o) ? { ...o, k: 'shrub', s: 0.6 + ((o.s - 0.8) / 0.7) * 0.6 } : o)),
      boxes: c.boxes.filter(b => !(b.small && b.top === undefined && out.some(o => Math.abs((b.minX + b.maxX) / 2 - o.x) < 1e-6 && Math.abs((b.minZ + b.maxZ) / 2 - o.z) < 1e-6))),
    };
    if (plants.size > F.keep) plants.clear();
    plants.set(key, p);
    return p;
  };
  W.vegCell = under;
  const old = { cell: VC, get: under }, before = new Collision(W.solids, old); // the map as it is without the tall trees: its walls, its rocks, what is left of its trees
  const near = (list, x0, z0, pad) => list.filter(o => o.x > x0 - pad && o.x < x0 + VC + pad && o.z > z0 - pad && o.z < z0 + VC + pad);
  const within = (list, x, z, r) => list.some(o => (o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) < r * r);

  // may a tree of radius r stand at (x, z)?
  const free = (x, z, r, holes) => {
    if (Math.abs(x) > W.edge - 4 || Math.abs(z) > W.edge - 4 || W.zoneAt(x, z) !== 'forest') return false; // (a village, an arena, the airfield: not the forest)
    if (!W.roadClear(x, z, F.road + r) || W.slopeAt(x, z).s > F.slope || W.riverAt(x, z, F.river)) return false;
    for (const a of holes.lots) if (x > a.minX && x < a.maxX && z > a.minZ && z < a.maxZ) return false;
    if (within(holes.camps, x, z, F.camp) || within(holes.cars, x, z, F.car) || holes.ponds.some(p => Math.hypot(p.x - x, p.z - z) < p.wr + F.pond)) return false;
    return !before.near(x - F.room, z - F.room, x + F.room, z + F.room, () => true);
  };

  const make = (ix, iz) => {
    const x0 = ix * VC, z0 = iz * VC, trees = [];
    const buckets = Array.from({ length: N * N }, () => ({ boxes: [] }));
    const put = b => buckets[Math.min(N - 1, Math.max(0, Math.floor(((b.minX + b.maxX) / 2 - x0) / F.bucket))) * N + Math.min(N - 1, Math.max(0, Math.floor(((b.minZ + b.maxZ) / 2 - z0) / F.bucket)))].boxes.push(b);
    for (const b of old.get(ix, iz).boxes) put(b);
    // (a cell with no forest at its corners, its sides' middles and its own has none: most of the map)
    let any = false;
    for (let a = 0; a <= 2 && !any; a++) for (let b = 0; b <= 2 && !any; b++) any = forestDepth(W, x0 + (a * VC) / 2, z0 + (b * VC) / 2) > 0;
    if (any) {
      const holes = {
        lots: W.noVeg.filter(a => a.maxX > x0 && a.minX < x0 + VC && a.maxZ > z0 && a.minZ < z0 + VC),
        camps: near(W.camps, x0, z0, F.camp), cars: near(W.cars, x0, z0, F.car), ponds: near(W.ponds, x0, z0, 80),
      };
      const edge = 0.05; // m: a tree stays this far inside its cell, so that its trunk is kept in a square of this very cell
      for (let i = Math.ceil(x0 / F.step - 0.5); (i + 0.5) * F.step < x0 + VC; i++)
        for (let j = Math.ceil(z0 / F.step - 0.5); (j + 0.5) * F.step < z0 + VC; j++) {
          // (a point's numbers are its own, whatever cell asks: the same forest in any order)
          const R = rng(((hash2(i, j, W.seed * 31 + 11) * 4294967296) | 0) ^ SALT);
          const x = Math.min(x0 + VC - edge, Math.max(x0 + edge, (i + 0.5) * F.step + (R() * 2 - 1) * F.jitter));
          const z = Math.min(z0 + VC - edge, Math.max(z0 + edge, (j + 0.5) * F.step + (R() * 2 - 1) * F.jitter));
          const roll = R(), tall = R(), k = R(), deep = forestDepth(W, x, z);
          if (deep <= 0 || roll >= F.thin + (F.fill - F.thin) * deep) continue;
          const r = F.r[0] + (F.r[1] - F.r[0]) * (0.65 * tall + 0.35 * k);
          if (!free(x, z, r, holes)) continue;
          trees.push({ x, z, r, h: F.h[0] + (F.h[1] - F.h[0]) * tall, k, kind: 'gold' });
          put({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, small: true }); // a trunk: as high as the sky, no wall to a creature
        }
    }
    return { trees, buckets };
  };
  const cell = (ix, iz) => {
    const key = ix * 4096 + iz;
    let c = cells.get(key);
    if (!c) {
      if (cells.size > F.keep) cells.clear();
      cells.set(key, (c = make(ix, iz)));
    }
    return c;
  };
  // is this the forest's open ground, `pad` m clear of a road: no village, no lot by the road, no water (where the
  // page lays the fallen leaves)
  const open = (x, z, pad) =>
    forestDepth(W, x, z) > 0 && W.zoneAt(x, z) === 'forest' && W.roadClear(x, z, pad) && !W.riverAt(x, z, 2) && !W.noVeg.some(a => x > a.minX && x < a.maxX && z > a.minZ && z < a.maxZ);
  // (forget: the cells made so far are made anew when asked for: for a builder that lays walls or lots once the forest has grown)
  W.forest = { cell, open, depth: (x, z) => forestDepth(W, x, z), forget: () => cells.clear() };
  // the collisions' plants from now on: the map's own and the forest's, in squares small enough to look through
  W.col.veg = {
    cell: F.bucket,
    get(bx, bz) {
      const ix = Math.floor(bx / N), iz = Math.floor(bz / N);
      return cell(ix, iz).buckets[(bx - ix * N) * N + (bz - iz * N)];
    },
  };
}
