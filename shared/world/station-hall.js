// The hall of Warsaw's Central station (its layout: config/station-hall.js) and the street doors that lead into it.
//   stationHall(C, m)   digs the hall under the city m (shared/under.js), its walls, ceiling and things as the map's solids;
//                       W.stationHall {x, z, y, w, d, h, use, leave, down, exit, in, stairs, trains}, W.stationDoors [{x, z, y, yaw}]
// The street doors: where the station's walls end, out from its middle, before open ground. The way down to the trains: the foot of the city's underground entrance nearest the station
// (world/under-build.js: the passages under it).
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { STATION_HALL as R } from '../config/station-hall.js';
import { HERO } from '../config/core.js';
import { underOf } from '../under.js';
import { isFree } from '../map.js';

/** @param {any} C the world's builder @param {any} m the real city (world/real-city.js) */
export function stationHall(C, m) {
  const { W, solids } = C;
  W.stationDoors = [];
  const sx = m.x + R.at[0], sz = m.z - R.at[1];
  // the street doors: from the station's middle out along each of `R.ways` directions, where its walls end (the Sim's walls
  // of a station are its every piece carried down to the ground: wider than the drawn pavilions) and open ground begins
  // (`R.open` m of it before the door), facing back in; at most R.doors of them, no two nearer than 10 m
  for (let k = 0; k < R.ways && W.stationDoors.length < R.doors; k++) {
    const a = (k * 2 * Math.PI) / R.ways, nx = Math.sin(a), nz = Math.cos(a);
    let inside = false;
    for (let s = 0; s < R.near; s += 0.5) {
      const x = sx + nx * s, z = sz + nz * s, y = W.groundAt(x, z), free = isFree(W, x, z, HERO.r, y);
      if (!free) inside = true;
      else if (inside && W.col.ray(x, z, nx, nz, R.open) >= R.open) {
        const ox = x + nx * R.out, oz = z + nz * R.out;
        if (!W.stationDoors.some(d => Math.hypot(d.x - ox, d.z - oz) < 10)) W.stationDoors.push({ x: ox, z: oz, y: W.groundAt(ox, oz), yaw: Math.atan2(nx, nz) });
        break;
      }
    }
  }
  // the hall: its doors' wall at z0, the hall towards +z; deep under the land at its place
  const hx = m.x + R.off[0], z0 = m.z + R.off[1], x0 = hx - R.w / 2, x1 = hx + R.w / 2, z1 = z0 + R.d, y0 = W.groundAt(hx, z0 + R.d / 2) - R.deep, y1 = y0 + R.h, t = R.thick;
  underOf(W).add({ x0: x0 - t, x1: x1 + t, z0: z0 - t, z1: z1 + t, y0, y1 });
  const box = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c, /** @type {number} */ d, /** @type {number} */ base, /** @type {number} */ top) =>
    solids.add({ minX: a, maxX: c, minZ: b, maxZ: d, small: false, base, top });
  box(x0 - t, z0 - t, x1 + t, z0, y0, y1); // the front, its glass doors too (shut: she goes out with F)
  box(x0 - t, z1, x1 + t, z1 + t, y0, y1); // the back
  box(x0 - t, z0, x0, z1, y0, y1); // the left
  box(x1, z0, x1 + t, z1, y0, y1); // the right
  box(x0 - t, z0 - t, x1 + t, z1 + t, y1, y1 + t); // the ceiling
  for (const [a, b, c, d, h] of R.things) box(hx + /** @type {number} */ (a), z0 + /** @type {number} */ (b), hx + /** @type {number} */ (c), z0 + /** @type {number} */ (d), y0, y0 + /** @type {number} */ (h));
  // the way down to the trains: the underground entrance's foot nearest the station
  const feet = (W.underDoors || []).map((/** @type {any} */ d) => ({ d, far: Math.hypot(d.x - sx, d.z - sz) })).sort((p, q) => p.far - q.far);
  const foot = feet.length ? feet[0].d : null;
  const [s0, sz0, s1, sz1] = R.stairs;
  W.stationHall = {
    x: hx, z: z0, y: y0, w: R.w, d: R.d, h: R.h, use: R.use, leave: R.leave, down: R.down, name: R.name,
    exit: { x: hx, z: z0 + 0.2 }, in: { x: hx, z: z0 + R.in, yaw: 0 }, stairs: { x: hx + (s0 + s1) / 2, z: z0 + (sz0 + sz1) / 2 },
    trains: foot ? { x: foot.ux, z: foot.uz, y: foot.uy, yaw: Math.atan2(foot.ux - foot.x, foot.uz - foot.z) } : null,
  };
}
