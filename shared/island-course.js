// The obstacle course by Город Надежды (numbers and its parts: config/course.js): a level floor and, on it, boxes to
// vault and to mantle, a gap, a wall with planks for ledges, a tower to drop from (shared/parkour.js is what she does
// there). Its boxes lie along the map's axes, she runs it along +x.
//   courseBy(W)   once, as the island is built, after everything else (it moves nothing laid before it: it looks for
//                 the nearest free, level, dry ground by where the game begins, clear of all that stands there):
//                 W.course   {x, z: its north-west corner; y: its floor's top; len, wide; parts: [{id, minX, maxX,
//                            minZ, maxZ, top, base?}]: the floor first ('floor'), then what stands on it}, or null:
//                            no room was found (the game goes on without it; tools/parkour-test.js says so)
//                 W.solids   + every part: a box with a top (stood on, vaulted, climbed), a plank with a base (it hangs)
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { COURSE as C } from './config/course.js';
import { PARKOUR } from './config/core.js';
import { isFree, startOf, carStartOf } from './map.js';
import { sin, cos } from './worldgen/det.js';

/** The course's parts at a north-west corner (x, z), the floor's top at y. */
export const partsAt = (x, z, y) => [
  { id: 'floor', minX: x, maxX: x + C.len, minZ: z, maxZ: z + C.wide, top: y },
  ...C.parts.map(([id, u0, u1, v0, v1, top, thick]) => ({ id, minX: x + u0, maxX: x + u1, minZ: z + v0, maxZ: z + v1, top: y + top, ...(thick ? { base: y + top - thick } : {}) })),
];

/** Lays the course on the island W. */
export function courseBy(W) {
  if (!PARKOUR.on) return void (W.course = null); // (the parkour is off: no course)
  const S = startOf(W), keep = [S, carStartOf(W), ...(W.drill ? W.drill.list : []), ...(W.portals || []), ...(W.kits ? W.kits.list : []), ...(W.packs || [])];
  if (W.hope) for (const t of [W.hope.board, W.hope.post]) if (t) keep.push(t);
  // the ground under a floor at (x, z): its lowest and highest, or null if something is in the way
  const ground = (x, z) => {
    if (keep.some(p => p.x > x - C.keep && p.x < x + C.len + C.keep && p.z > z - C.keep && p.z < z + C.wide + C.keep)) return null;
    let lo = Infinity, hi = -Infinity;
    for (let px = x - 2; px <= x + C.len + 2; px += 2)
      for (let pz = z - 2; pz <= z + C.wide + 2; pz += 2) {
        const g = W.groundAt(px, pz);
        (lo = Math.min(lo, g)), (hi = Math.max(hi, g));
        if (hi - lo > C.level || W.waterAt(px, pz) > g - 0.3 || !W.roadClear(px, pz, C.road) || !isFree(W, px, pz, 1.5, g) || W.zoneAt(px, pz) === 'village' || W.biomeW(px, pz).forest > 0.3) return null;
      }
    return hi;
  };
  W.course = null;
  for (let d = C.from[0]; d <= C.from[1]; d += C.pace)
    for (let k = 0; k < C.turns; k++) {
      const a = (k / C.turns) * 2 * Math.PI, x = Math.round(S.x + sin(a) * d - C.len / 2), z = Math.round(S.z + cos(a) * d - C.wide / 2), top = ground(x, z);
      if (top === null) continue;
      const y = Math.ceil((top + C.lift) * 100) / 100, parts = partsAt(x, z, y);
      for (const p of parts) W.solids.add(p);
      W.clearVeg({ minX: x - 2, maxX: x + C.len + 2, minZ: z - 2, maxZ: z + C.wide + 2 });
      W.course = { x, z, y, len: C.len, wide: C.wide, parts };
      return;
    }
}
