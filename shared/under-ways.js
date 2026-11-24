// Going down into a city's underground and up out of it (its entrances: W.underDoors, world/under-build.js): F at an
// entrance's end on the street takes her down to its foot underground; F at an entrance's foot takes her up to its end
// on the street. (A stair of the underground is walked: under.js; only the stairs to the street are F's, as the land
// over the underground has no hole in it.)
// The Sim's own: no DOM, no three.js, no Math.random, no clock.
import { UNDER_CITY as K } from './config/core.js';
import { atan2 } from './worldgen/det.js';

export class UnderWays {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
  }

  /** The way she may take with F where she stands: {down: true|false, door: index}, or null. */
  near() {
    const h = this.sim.hero, ds = this.sim.world.underDoors;
    if (!ds || !ds.length || h.inCar || h.dead || h.air) return null;
    let best = null, bd = K.use;
    for (let i = 0; i < ds.length; i++) {
      const d = ds[i];
      for (const down of [true, false]) {
        const x = down ? d.x : d.ux, z = down ? d.z : d.uz, y = down ? d.y : d.uy;
        if (Math.abs(x - h.x) > bd || Math.abs(z - h.z) > bd || Math.abs(y - h.y) > 1.5) continue;
        const dist = Math.hypot(x - h.x, z - h.z);
        if (dist < bd) (bd = dist), (best = { down, door: i });
      }
    }
    return best;
  }

  /** F: down or up, if she is by an entrance's end; false if she is not (F goes on: sim.js). */
  use() {
    const way = this.near();
    if (!way) return false;
    const sim = this.sim, h = sim.hero, d = sim.world.underDoors[way.door];
    // (she arrives looking away from the end she left: down, from the street end towards the foot; up, the other way)
    const yaw = atan2(d.ux - d.x, d.uz - d.z);
    if (way.down) Object.assign(h, { x: d.ux, z: d.uz, y: d.uy, yaw });
    else Object.assign(h, { x: d.x, z: d.z, y: sim.world.surfaceAt(d.x, d.z), yaw: yaw + Math.PI });
    h.vx = h.vz = h.vy = 0;
    h.air = false;
    h.rush = null;
    sim.tell(way.down ? 'underDown' : 'underUp', { level: d.level });
    return true;
  }
}
