// Where her arrows go up or down: the slope from her chest to the point the middle of the screen looks at.
// The camera's ray is walked on from where it passes her until it meets the land, a wall or a creature (or goes past
// any bow's reach); the slope to that point goes with her keys (Input.tilt) and the Sim flies her arrows along it
// (shared/archer.js). The page only says where she looks, as it does with the yaw: what an arrow meets is the Sim's.
// (Why the point and not the camera's own pitch: the camera is behind her and higher, so its look and her bow's are
// two lines; aimed by the camera's pitch, an arrow would pass under or over what the dot in the middle covers.)
import { ARCHER } from '../shared/config/classes.js';
import { floorAt } from '../shared/map.js';

export const AIM = {
  step: 0.5, // m: the ray is tried this often
  far: 90, // m past her at most (further than any arrow of hers flies: the sniper's pierce)
};

/**
 * @param {any} W  the map
 * @param {{x:number, y:number, z:number}} h  her feet
 * @param {readonly {x:number, y:number, z:number, r:number, h:number, dead?:any, gone?:boolean, lift?:number}[]} near  the creatures about her (sim.monsters.near)
 * @param {{x:number, y:number, z:number, dx:number, dy:number, dz:number}} ray  from the camera through the middle of the screen, its way a unit
 * @returns {number} rad up from level (down: below 0)
 */
export function tiltOf(W, h, near, ray) {
  const chest = h.y + ARCHER.arrow.chest;
  // (where the ray passes her: what is between the camera and her is not what she aims at)
  const from = Math.max(0, (h.x - ray.x) * ray.dx + (chest - ray.y) * ray.dy + (h.z - ray.z) * ray.dz);
  const hits = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) =>
    W.col.blocked(x, z, true, y) || floorAt(W, x, z, y) > y ||
    near.some(m => !m.dead && !m.gone && Math.hypot(m.x - x, m.z - z) < m.r && y >= m.y + (m.lift || 0) && y <= m.y + (m.lift || 0) + m.h);
  let x = 0, y = 0, z = 0;
  for (let s = from; s <= from + AIM.far; s += AIM.step) {
    (x = ray.x + ray.dx * s), (y = ray.y + ray.dy * s), (z = ray.z + ray.dz * s);
    if (hits(x, y, z)) break;
  }
  return Math.atan2(y - chest, Math.hypot(x - h.x, z - h.z));
}
