// Part of the world builder (shared/world.js): life along the roads: farms, motels, diners, gas stations, poles and power lines.
// Each step reads what the steps before it made from the context C and adds what the steps after it need.
import { VILLAGE_R } from '../config.js';
import { Collision } from '../grid.js';
import { buildRoadside } from '../roadside.js';

// ================= life along the roads: farms, motels, diners, gas stations, poles and power lines (shared/roadside.js) =================
export function roadside(C) {
  const { VC, W, addFeat, box, gcache, solids, vcache } = C;
  {
    const cars = [];
    buildRoadside(W, { box, addFeat, VILLAGE_R, cars });
    W.cars.push(...cars);
    // Their people: somebody about the door of a farm, a motel, a diner... (they walk a little round it)
    let n = 0;
    for (const l of W.lots)
      if (l.door && !['cabin', 'house'].includes(l.kind)) {
        W.pedLoops.push({ group: 'rural', cx: l.door.x, cz: l.door.z, o: 3.5, y: l.y });
        n++;
      }
    if (n) W.peds.rural = Math.min(110, Math.round(n * 0.9));
    gcache.clear(); // (the lots levelled their ground: the heights and the plants are worked out again)
    // the parked cars: not more than the simulation likes to carry (every other one away, by a fixed rule, where too many)
    const parked = W.cars.filter(c => c.park), keep = Math.min(1, 560 / Math.max(1, parked.length));
    if (keep < 1) W.cars = W.cars.filter(c => !c.park || ((Math.abs(c.x * 12.9898 + c.z * 78.233) * 43.7585) % 1) < keep);
    vcache.clear();
  }
  W.col = new Collision(solids, { cell: VC, get: W.vegCell });
  W.solids = solids;
}
