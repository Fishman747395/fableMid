// The island's water (island.js buildIsland): the sea round it, its lakes, its rivers, and the world's edge, which is
// the water: nobody walks or drives out into the sea or down into a lake.
//   W.sea                the sea's level, m
//   W.seaAt(x, z)        is this the sea (past the shore)?
//   W.waterAt(x, z)      the level of the water over a place (the sea's, a lake's, a river's in its bed), m;
//                        -Infinity: none (the ground there may still stand over that level: a shore)
//   W.clampEdge(p)       a body kept in the world: inside its square, out of water deeper than ISLE.wade (but on a
//                        bridge's deck over it)
// (The rivers themselves, W.rivers and W.riverAt: island-rivers.js.)
// Plain functions of the generated world: no DOM, no three.js, no Math.random, no clock.
import { at } from './worldgen/grid.js';
import { ISLE } from './config/island.js';

/** Gives the map W its water, from the generated world G (after its ground: island-land.js). */
export function water(W, G) {
  const { g } = G, n = g.n, last = n - 1;
  W.sea = 0;
  W.seaAt = (x, z) => at(G.shore, g, x, z) < 0;
  // a lake's water reaches past its own cells to where the ground comes up to its level: a place takes the level
  // of a lake at any of the four cells round it
  W.waterAt = (x, z) => {
    // (the sea's level counts a little way inland too: the land's smooth curve dips under it by the shore, and the page lays the sea's water as far)
    let level = at(G.shore, g, x, z) < ISLE.shore ? W.sea : -Infinity;
    const fx = (x + g.half) / g.cell, fz = (z + g.half) / g.cell;
    const ix = fx < 0 ? 0 : fx >= last ? last - 1 : Math.floor(fx), iz = fz < 0 ? 0 : fz >= last ? last - 1 : Math.floor(fz);
    for (let k = 0; k < 4; k++) {
      const id = G.lake[ix + (k & 1) + (iz + (k >> 1)) * n];
      if (id && G.lakes[id - 1].level > level) level = G.lakes[id - 1].level;
    }
    const r = W.riverAt(x, z, ISLE.river.bank); // (in a river's bed: out to where the bed comes up to its water)
    return r && r.wl > level ? r.wl : level;
  };

  // ---- the world's edge
  // A body in water deeper than it may wade goes back up the bottom's slope to where it may (the bottom falls a few
  // centimetres a metre from every shore: it never comes far in a step).
  W.clampEdge = p => {
    const e = ISLE.edge;
    if (p.x < -e) p.x = -e;
    else if (p.x > e) p.x = e;
    if (p.z < -e) p.z = -e;
    else if (p.z > e) p.z = e;
    for (let tries = 0; tries < 4; tries++) {
      const level = W.waterAt(p.x, p.z);
      if (level === -Infinity || (p.y !== undefined && W.deckAt(p.x, p.z, p.y))) return; // (dry; or on a bridge over the water)
      const over = level - W.groundAt(p.x, p.z) - ISLE.wade;
      if (!(over > 0)) return;
      const s = W.slopeAt(p.x, p.z);
      if (s.s < 0.005) return; // (a level bottom: far from every shore, where nobody comes on foot)
      const d = Math.min(over / s.s + 0.01, 4);
      p.x += (s.sx / s.s) * d;
      p.z += (s.sz / s.s) * d;
      if (p.y < W.groundAt(p.x, p.z)) p.y = W.groundAt(p.x, p.z); // (moved up the bottom, it stands on it)
    }
  };
}
