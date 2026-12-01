// The portals between the game's two maps (numbers: config/map-ways.js). On the island two stand by Город Надежды, to
// Minsk and to Warsaw of the old world; in each of those cities (world/real-city.js) one stands back to Город Надежды.
// Each is a ring of W.portals with `map` (the map it leads to) and `key` (its twin's there: the city's short word); the
// Sim does not move her through it (the other map is another world): she is told `mapWay` (shared/dungeons.js) and the
// page loads the game on that map, standing her before the twin (client/map-way.js, arrivalOf).
//   islandWays(W)      the island's two, by where the game begins: after the village of Hope's board (island.js)
//   homeWay(W, key, at, to)   one ring back to Город Надежды, where the old world's city `key` puts it
//   arrivalOf(W, key)  where one who came from the other map through the twin of `key` stands, or null
//                      (the ship from the trainee island, `ship`, has no twin: she stands where the game begins)
//   wayName(map, key)  the name over the portal one came to `map` by (the page's flight says it)
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { MAP_WAYS as M } from './config/map-ways.js';
import { DUMMY } from './config/core.js';
import { NOOB } from './config/noob.js';
import { isFree } from './map.js';
import { atan2, sin, cos } from './worldgen/det.js';

const SHIP = 'ship'; // the word of the way by sea from the trainee island (noob.js tells it; the page's address carries it: ?at=ship): it leads to where the game begins on the big island
// a ring: its id ends in `_in` as a way out of the world (the page puts a beam of light over it: client/dungeon-scene.js)
const ring = (key, map, name, x, z, y, yaw, to) => ({ id: `${key}_${map}_in`, key, map, name, x, z, y, r: M.r, yaw, to });

/** The island's two portals by Город Надежды (to Minsk, to Warsaw): ahead of where she starts, off the road, clear of all that stands there. */
export function islandWays(W) {
  const S = W.start, fx = sin(S.yaw), fz = cos(S.yaw), rx = -cos(S.yaw), rz = sin(S.yaw); // (her look; her right)
  const at = (r, f) => ({ x: S.x + rx * r + fx * f, z: S.z + rz * r + fz * f });
  const keep = [at(0, 0), W.carStart, ...DUMMY.at.map(([r, f]) => at(r, f))];
  if (W.hope) for (const t of [W.hope.board, W.hope.post]) if (t) keep.push(t);
  const things = W.kits ? W.kits.list : [];
  const fits = (x, z) => {
    const g = W.groundAt(x, z);
    return isFree(W, x, z, M.room, g) && W.roadClear(x, z, M.room) && !(W.waterAt(x, z) > g - 0.5) &&
      keep.every(p => Math.hypot(p.x - x, p.z - z) > M.keep) && things.every(p => Math.hypot(p.x - x, p.z - z) > M.room);
  };
  for (let f = M.ahead[0]; f <= M.ahead[1]; f += 2)
    for (const s of M.side) {
      const side = M.cities.map((c, i) => s + (i - (M.cities.length - 1) / 2) * M.apart), pair = side.map(r => at(r, f));
      if (side.some(r => Math.abs(r) < M.path + M.r) || !pair.every(p => fits(p.x, p.z))) continue;
      const ys = pair.map(p => W.groundAt(p.x, p.z));
      if (Math.max(...ys) - Math.min(...ys) > M.level) continue;
      M.cities.forEach((c, i) => {
        const { x, z } = pair[i], y = ys[i], yaw = atan2(S.x - x, S.z - z); // (it looks at where she starts)
        W.portals.push(ring(c.key, 'world', c.name, x, z, y, yaw, { x: x + sin(yaw) * M.out, z: z + cos(yaw) * M.out, yaw }));
        W.clearVeg({ minX: x - M.room * 2, maxX: x + M.room * 2, minZ: z - M.room * 2, maxZ: z + M.room * 2 });
      });
      return;
    }
  throw new Error('no room for the portals to the old world by ' + S.name);
}

/**
 * The old world's ring back to Город Надежды in the real city `key`, standing at `at` (its y the ground's), looking at
 * `to`: where one who comes from the island through its twin stands, looking away from it.
 */
export function homeWay(W, key, at, to) {
  const yaw = atan2(to.x - at.x, to.z - at.z);
  W.portals.push(ring(key, 'island', M.home, at.x, at.z, at.y, yaw, { x: to.x, z: to.z, yaw }));
}

/** The name of the portal one comes to `map` by, at the twin of `key` there (the name over the one she stepped into). */
export const wayName = (map, key) => (key === SHIP ? NOOB.ship.name : map === 'island' ? M.home : (M.cities.find(c => c.key === key) || { name: M.home }).name);

/** Where one who came from the other map through the twin of `key` stands ({x, z, yaw}), or null: no such ring on this map. */
export const arrivalOf = (W, key) => {
  const p = key ? (W.portals || []).find(q => q.map && q.key === key) : null;
  return p ? p.to : null;
};
