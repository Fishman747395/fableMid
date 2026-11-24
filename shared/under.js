// What is under the land: rooms dug into it (a shop's room under Warsaw: world/shop-room.js; later the metro's halls and
// tunnels). A space is a box of air under the ground, {x0, x1, z0, z1, y0 (its floor), y1 (its ceiling)}, heights the
// world's. In it the land over it is not there: one standing in it stands on its floor (and on what stands on that: the
// walls, the stairs and the ceiling are the map's solids, grid.js, each with its `base`), and the land's slope is not
// hers. Over a space, up to its roof, she is still in it (she cannot jump out through its ceiling: the ceiling is a
// solid, grid.js roof; the roof keeps a body that is pushed up never put onto the street over it). A space's own `roof`
// (m) is for one near the street (a passage under it: its roof must end under the street's floor). Spaces may lie one
// over another (the levels of a station): a point is in the one whose floor is the highest under it. A `stair` space is
// a metre of a stair: its floor is reached from any height under it (a stair of a station climbs a level in a few
// metres, steeper than a step: she goes up it as on an escalator: its own `below`, m, reaches down to the level it
// climbs from), and from over it she comes down to it.
//   W.under.add(space)   a space more (while the map is built)
//   W.underAt(x, z, y)   the space a point is in, or null (both maps: the island has none yet)
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { UNDER } from './config/core.js';

/** The map's spaces under the land, made empty the first time it is asked (a builder that digs one calls it). */
export function underOf(W) {
  if (W.under) return W.under;
  const cells = new Map(), C = UNDER.cell, key = (/** @type {number} */ i, /** @type {number} */ j) => i * 100003 + j;
  /** @type {{x0:number, x1:number, z0:number, z1:number, y0:number, y1:number, roof?:number, below?:number, stair?:boolean}[]} */
  const list = [];
  W.under = {
    list,
    /** @param {{x0:number, x1:number, z0:number, z1:number, y0:number, y1:number, roof?:number, below?:number, stair?:boolean}} s */
    add(s) {
      const n = list.push(s) - 1;
      for (let i = Math.floor(s.x0 / C); i <= Math.floor(s.x1 / C); i++)
        for (let j = Math.floor(s.z0 / C); j <= Math.floor(s.z1 / C); j++) {
          const k = key(i, j);
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push(n);
        }
      return s;
    },
    /** @param {number} x @param {number} z @param {number} y */
    at(x, z, y) {
      const l = list.length ? cells.get(key(Math.floor(x / C), Math.floor(z / C))) : null;
      let best = null;
      if (l)
        for (const n of l) {
          const s = list[n];
          if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && y >= s.y0 - (s.below ?? UNDER.below) && y <= s.y1 + (s.roof ?? UNDER.roof) && (!best || s.y0 > best.y0)) best = s;
        }
      return best;
    },
  };
  return W.under;
}

/**
 * Last, when every builder has dug its spaces (old-map.js buildMap, island.js buildIsland): the map's floor and stand
 * under the land are a space's floor, not the land over it. Both maps have W.underAt (an empty one answers null).
 */
export function digUnder(W) {
  const U = underOf(W);
  W.underAt = U.at;
  if (!U.list.length) return;
  for (const name of ['standAt', 'floorAt']) {
    const was = W[name];
    W[name] = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ y) => {
      const s = y === undefined ? null : U.at(x, z, y);
      return !s ? was(x, z, y) : s.stair ? Math.min(s.y0, y) : s.y0;
    };
  }
}
