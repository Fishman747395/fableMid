// The shop room under Warsaw (its layout: config/shop-room.js) and the street doors that lead into it: every Rzabka's
// door, on its front under its sign (client/real-city-fronts.js draws the door where frontDoor puts it).
//   shopRoom(C, m)        digs the room under the city m (shared/under.js), its walls, ceiling and things as the map's
//                         solids; W.shopRoom {x, z, y, w, d, h, use, leave, exit: {x, z}, in: {x, z, yaw}}; W.shopDoors [{x, z, y, yaw, name}]
//   clearDoors(W)         when the map is built: each street door stood out of the walls in front of it (the Sim's
//                         walls of a house are a little wider than its drawn ones: grid.js)
//   frontDoor(px, py, w)  where a front's door is: m to the right of its place's point (as one looks at the front), its side
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { SHOP_ROOM as R } from '../config/shop-room.js';
import { underOf } from '../under.js';
import { sin, cos, atan2 } from '../worldgen/det.js';
import { isFree } from '../map.js';
import { HERO } from '../config/core.js';

const JAMB = 0.125, DOOR = 1; // m: the frame at a front's edge; a front's door's width (client/real-city-fronts.js FRONTS.door)

/** A front's door (w: its width, m): at its left or right end, as a number of its place (px, py: dm) says; s: m right of the place's point. */
export function frontDoor(px, py, w) {
  const right = hash(px, py) >= 0.5, s = w / 2 - JAMB - DOOR / 2;
  return { right, s: right ? s : -s };
}

/** @param {any} C the world's builder @param {any} m the real city (world/real-city.js) */
export function shopRoom(C, m) {
  const { W, solids } = C, one = m.places.find((/** @type {any[]} */ p) => p.length > 5 && p[4] === R.chain);
  W.shopDoors = [];
  if (!one) return;
  const chain = one[5];
  // the doors: the front of every place of the chain that has one, a step out of its wall, looking out
  m.places.forEach((/** @type {any[]} */ p, /** @type {number} */ i) => {
    const w = (m.wide[i] || 0) / 10;
    if (p[5] !== chain || !w) return;
    const a = (p[2] * Math.PI) / 180, nx = cos(a), nz = -sin(a), rx = nz, rz = -nx, { s } = frontDoor(p[0], p[1], w);
    const x = m.x + p[0] / 10 + rx * s + nx * R.out, z = m.z - p[1] / 10 + rz * s + nz * R.out;
    W.shopDoors.push({ x, z, y: m.y + m.hAt(p[0] / 10, p[1] / 10), yaw: atan2(nx, nz), name: R.chain });
  });
  // the room: its door's wall at z0, the room towards +z; under the land at the city's middle
  const x0 = m.x - R.w / 2, x1 = m.x + R.w / 2, z0 = m.z, z1 = m.z + R.d, y0 = m.y + m.hAt(0, 0) - R.deep, y1 = y0 + R.h, t = R.wall;
  underOf(W).add({ x0: x0 - t, x1: x1 + t, z0: z0 - t, z1: z1 + t, y0, y1 });
  const box = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c, /** @type {number} */ d, /** @type {number} */ base, /** @type {number} */ top) =>
    solids.add({ minX: a, maxX: c, minZ: b, maxZ: d, small: false, base, top });
  box(x0 - t, z0 - t, x1 + t, z0, y0, y1); // the front, its glass door too (shut: she goes out with F)
  box(x0 - t, z1, x1 + t, z1 + t, y0, y1); // the back
  box(x0 - t, z0, x0, z1, y0, y1); // the left
  box(x1, z0, x1 + t, z1, y0, y1); // the right
  box(x0 - t, z0 - t, x1 + t, z1 + t, y1, y1 + t); // the ceiling
  for (const [a, b, c, d, h] of R.things) box(m.x + /** @type {number} */ (a), z0 + /** @type {number} */ (b), m.x + /** @type {number} */ (c), z0 + /** @type {number} */ (d), y0, y0 + /** @type {number} */ (h));
  W.shopRoom = { x: m.x, z: z0, y: y0, w: R.w, d: R.d, h: R.h, use: R.use, leave: R.leave, exit: { x: m.x, z: z0 + 0.2 }, in: { x: m.x, z: z0 + R.in, yaw: 0 } };
}

/** Each street door a step further out, a quarter of a metre at a time, until she can stand there (at most R.clear m more). */
export function clearDoors(W) {
  for (const d of W.shopDoors || []) {
    const nx = sin(d.yaw), nz = cos(d.yaw);
    for (let k = 0; k <= R.clear / 0.25 && !isFree(W, d.x, d.z, HERO.r, d.y); k++) {
      d.x += nx * 0.25;
      d.z += nz * 0.25;
      d.y = W.surfaceAt(d.x, d.z);
    }
  }
}

// 0…1 of two whole numbers, the same every time
function hash(/** @type {number} */ a, /** @type {number} */ b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
