// How a creature (or any body) walks: a step along a way, stopped by the walls of the land and pushed out of them,
// its feet on the floor; towards a place, going round what is in its way (shared/monsters.js steps the creatures;
// knock.js throws them; pet.js walks her pet).
import { HERO } from './config/core.js';
import { MON } from './config/bestiary.js';
import { floorAt, footWall } from './map.js';
import { turnTo } from './hero.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// A creature out of the walls. What is small (a post, a lamp, a trunk) is no wall to it: it goes through. With them
// as walls a crowd wedges itself in the gap between a lamp and a house's corner and stands there for good.
export function outOfWalls(W, m) {
  W.col.resolve(m, m.r, m.y + HERO.step, true);
  W.clampEdge(m);
}

/**
 * One step of a body's walk along (dx, dz) (a unit way), `step` m: stopped by a wall of the land (it slides along it
 * if it can), pushed out of the walls (outOfWalls), its feet on the floor. Returns how far it got.
 * @param W  the map @param {{x:number, y:number, z:number, r:number, yaw:number}} m
 */
export function walk(W, m, dx, dz, step, turn) {
  const ox = m.x, oz = m.z;
  m.yaw += clamp(turnTo(m.yaw, Math.atan2(dx, dz)), -turn, turn);
  m.x += dx * step;
  m.z += dz * step;
  const wall = (x, z) => footWall(W, ox, oz, x, z, m.y, false);
  if (wall(m.x, m.z)) {
    if (!wall(m.x, oz)) m.z = oz;
    else if (!wall(ox, m.z)) m.x = ox;
    else (m.x = ox), (m.z = oz);
  }
  outOfWalls(W, m);
  if (wall(m.x, m.z)) (m.x = ox), (m.z = oz);
  m.y = floorAt(W, m.x, m.z, m.y);
  return Math.hypot(m.x - ox, m.z - oz);
}

// is a creature's way along (dx, dz) free of walls for `far` m? (What is small, or low enough to step onto, is no wall to it.)
function clearWay(W, m, dx, dz, far) {
  for (let s = 0.5; s <= far; s += 0.5) if (W.col.blocked(m.x + dx * s, m.z + dz * s, true, m.y + HERO.step)) return false;
  return true;
}

/**
 * A body goes towards a place at v m/s. Getting no nearer to it for a moment (a wall in its way, a crowd wedged in a
 * gap), it goes round: aside of its way, one way round, sliding along the wall, until the way to the place is clear
 * for a few metres; that way round not doing in `detour` s, the other way.
 * @param W  the map @param {{x:number, y:number, z:number, r:number, yaw:number, stuck:number, gain:number, detour:number, side:number, moving:boolean}} m
 */
export function goTo(W, m, tx, tz, v, dt) {
  let dx = tx - m.x, dz = tz - m.z;
  const d = Math.hypot(dx, dz) || 1e-6, step = Math.min(d, v * dt), look = Math.min(d, MON.look);
  dx /= d;
  dz /= d;
  if (m.detour > 0) {
    m.gain = Infinity;
    if ((m.detour -= dt) <= 0) m.side = -m.side;
    else if (clearWay(W, m, dx, dz, look)) m.detour = 0;
    else {
      const c = Math.cos(MON.round * m.side), s = Math.sin(MON.round * m.side);
      [dx, dz] = [dx * c - dz * s, dx * s + dz * c];
    }
  } else if (d < m.gain - 0.1) (m.gain = d), (m.stuck = 0);
  else if ((m.stuck += dt) > MON.stuck) (m.detour = MON.detour), (m.stuck = 0);
  walk(W, m, dx, dz, step, MON.turn * dt);
  m.moving = true;
}
