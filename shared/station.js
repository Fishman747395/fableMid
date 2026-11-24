// Going into Warsaw's Central station and out of it, and down to its trains (the hall: world/station-hall.js; its numbers
// config/station-hall.js). F by one of its street doors takes her in: she stands inside the hall's glass doors, looking
// in. F by those doors takes her out of the street door she came in by (a door she has not come in by — a game saved
// inside, a test — : the first one). F by the stairs at the back takes her down to the passages under the station.
// The Sim's own: no DOM, no three.js, no Math.random, no clock.

export class Station {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** The street door she came in by (an index of W.stationDoors), or -1 */
    this.came = -1;
  }

  /** The way she may take with F where she stands: {to: 'in' | 'out' | 'trains', door}; or null. */
  near() {
    const h = this.sim.hero, W = this.sim.world, r = W.stationHall;
    if (!r || h.inCar || h.dead || h.air) return null;
    if (Math.abs(h.y - r.y) < 1) {
      if (Math.hypot(h.x - r.exit.x, h.z - r.exit.z) < r.leave) return { to: 'out', door: Math.max(0, this.came) };
      if (r.trains && Math.hypot(h.x - r.stairs.x, h.z - r.stairs.z) < r.down) return { to: 'trains', door: -1 };
    }
    const ds = W.stationDoors, R = r.use;
    for (let i = 0; i < ds.length; i++) {
      const d = ds[i];
      if (Math.abs(d.y - h.y) < 1.5 && Math.hypot(d.x - h.x, d.z - h.z) < R) return { to: 'in', door: i };
    }
    return null;
  }

  /** F: in, out or down, if she is by a way; false if she is not (F goes on: sim.js). */
  use() {
    const way = this.near();
    if (!way) return false;
    const sim = this.sim, h = sim.hero, W = sim.world, r = W.stationHall;
    if (way.to === 'out') {
      const d = W.stationDoors[way.door];
      Object.assign(h, { x: d.x, z: d.z, y: W.surfaceAt(d.x, d.z), yaw: d.yaw });
      this.came = -1;
    } else if (way.to === 'in') {
      Object.assign(h, { x: r.in.x, z: r.in.z, y: r.y, yaw: r.in.yaw });
      this.came = way.door;
    } else {
      Object.assign(h, { x: r.trains.x, z: r.trains.z, y: r.trains.y, yaw: r.trains.yaw });
      this.came = -1;
    }
    h.vx = h.vz = h.vy = 0;
    h.air = false;
    h.rush = null;
    sim.tell(way.to === 'in' ? 'stationIn' : way.to === 'out' ? 'stationOut' : 'platforms', { name: r.name });
    return true;
  }
}
