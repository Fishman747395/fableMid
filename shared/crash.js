// Car against car: every two cars that touch push each other apart. How two cars meet (their circles, the blow, the
// drag along their sides, the spin) is the engine's, core/crash.js; here it is given each car's body and weight by its
// type, and the walk over the pairs.
import { CORE_CRASH, HIT } from './config/vehicles.js';
import { CRASH, MASS } from './config/core.js';
import { meetCars, touch } from './core/crash.js';
import { specOf } from './car.js';

// The police's PIT, on top of the engine's blow. A car that goes, pushed from the side on its rear quarter, has its
// tyres at their limit: the push breaks its tail loose and it comes round, the tail with the push, the nose the other
// way, even from a gentle shove. (The engine's own blow turns a car by its lever only, a few degrees for a shove, and
// its tyres stop that at once: so anybody else's push does.) c: the car pushed; s: +1 if the touch's normal points
// to it, -1 if away; hit: where they touch (core/crash.js touch); v0: how fast it went before the blow.
function pit(c, s, hit, v0) {
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), half = specOf(c).len / 2;
  const going = Math.max(0, Math.min(1, (v0 - HIT.pitSpeed[0]) / (HIT.pitSpeed[1] - HIT.pitSpeed[0])));
  // where along the car the blow lands (-1: its tail, 1: its nose), and how much it is along the car (a rear-end is no PIT)
  const at = ((hit.px - c.x) * fx + (hit.pz - c.z) * fz) / half, along = Math.abs(hit.nx * fx + hit.nz * fz);
  const k = Math.max(0, Math.min(1, (-at - HIT.pitFrom) / 0.4)) * (1 - along * along) * going;
  const across = s * (hit.nx * fz - hit.nz * fx); // which way it is shoved across itself (+: to its right)
  if (!(k > 0) || !across) return;
  const want = -Math.sign(across) * HIT.pitMin * Math.sqrt(k); // (at least this fast round; never against a spin already going the other way)
  if (Math.abs(c.spin) < Math.abs(want) && (Math.sign(c.spin) === Math.sign(want) || Math.abs(c.spin) < 0.5)) c.spin = want;
  c.skid = Math.max(c.skid || 0, HIT.pitSkid * Math.sqrt(k));
}

/**
 * The cars that moved this step (`awake`) against every car near them. Returns the cars that were pushed: a push may
 * have put one into a wall, the caller shows them to the walls again.
 * (Hundreds of cars stand about the map and a few move: only a moving car can come to touch another, so the pairs
 * tried are those few against all, one subtraction each. A grid would be worth it from hundreds that move.)
 * @param {import('./car.js').Car[]} cars @param {Set<import('./car.js').Car>} awake
 * @param {(a:import('./car.js').Car, b:import('./car.js').Car, v:number, va:number, vb:number) => void} [met]  told of every
 *   blow: the two cars, how fast they closed, and how fast each went before it, m/s
 */
export function carsMeet(cars, awake, met) {
  const moved = new Set();
  for (const a of awake)
    for (const b of cars) {
      if (a === b || (b.id < a.id && awake.has(b))) continue; // (two that both moved: tried once)
      if (a.theirs && b.theirs) continue; // (online, two cars of other players: their own games move them, garage.js)
      if (Math.abs(a.x - b.x) > CRASH.reach || Math.abs(a.z - b.z) > CRASH.reach || Math.abs(a.y - b.y) > CRASH.over) continue;
      // (a police car on a chase: where they touch and how they went before the blow is kept for its PIT)
      const hit = a.cop || b.cop ? touch(a, specOf(a), b, specOf(b)) : null;
      const va = Math.hypot(a.vx, a.vz), vb = Math.hypot(b.vx, b.vz), sa = a.spin, sb = b.spin;
      const v = meetCars(a, specOf(a), b, specOf(b), CORE_CRASH, 1 / MASS[a.type], 1 / MASS[b.type]);
      if (v < 0) continue;
      moved.add(a).add(b);
      if (v === 0) continue;
      if (hit) {
        // already coming round in a slide: the touches of the car that did it, sliding along it, do not turn it back
        if (a.skid > 0 && Math.abs(sa) > 0.3 && Math.sign(a.spin - sa) !== Math.sign(sa)) a.spin = sa;
        if (b.skid > 0 && Math.abs(sb) > 0.3 && Math.sign(b.spin - sb) !== Math.sign(sb)) b.spin = sb;
        if (b.cop) pit(a, 1, hit, va);
        if (a.cop) pit(b, -1, hit, vb);
      }
      if (met) met(a, b, v, va, vb);
    }
  return moved;
}
