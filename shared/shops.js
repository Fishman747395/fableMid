// Going into a shop and out of it (the room: world/shop-room.js; its numbers config/shop-room.js, `use` brought by W.shopRoom). F by a Rzabka's door
// on the street takes her in: she stands inside its glass door, looking in. F by that glass takes her out of the door she
// came in by (another's game online goes out of its own: each game keeps its own). A door she has not come in by (a game
// saved inside, a test): the first one.
// The Sim's own: no DOM, no three.js, no Math.random, no clock.

export class Shops {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** The street door she came in by (an index of W.shopDoors), or -1 */
    this.came = -1;
  }

  /** The way she may take with F where she stands: {out: false, door} by a street door, {out: true} by the room's glass; or null. */
  near() {
    const h = this.sim.hero, W = this.sim.world, r = W.shopRoom;
    if (!r || h.inCar || h.dead || h.air) return null;
    const R = r.use;
    if (Math.abs(h.y - r.y) < 1 && Math.hypot(h.x - r.exit.x, h.z - r.exit.z) < r.leave) return { out: true, door: Math.max(0, this.came) };
    const ds = W.shopDoors;
    for (let i = 0; i < ds.length; i++) {
      const d = ds[i];
      if (Math.abs(d.x - h.x) < R && Math.abs(d.z - h.z) < R && Math.abs(d.y - h.y) < 1.5 && Math.hypot(d.x - h.x, d.z - h.z) < R) return { out: false, door: i };
    }
    return null;
  }

  /** F: in or out, if she is by a way; false if she is not (F goes on to her car: sim.js). */
  use() {
    const way = this.near();
    if (!way) return false;
    const sim = this.sim, h = sim.hero, W = sim.world, r = W.shopRoom, d = W.shopDoors[way.door];
    if (way.out) {
      h.x = d.x;
      h.z = d.z;
      h.y = W.surfaceAt(d.x, d.z);
      h.yaw = d.yaw;
      this.came = -1;
    } else {
      h.x = r.in.x;
      h.z = r.in.z;
      h.y = r.y;
      h.yaw = r.in.yaw;
      this.came = way.door;
    }
    h.vx = h.vz = h.vy = 0;
    h.air = false;
    h.rush = null;
    sim.tell(way.out ? 'shopOut' : 'shopIn', { name: d.name });
    return true;
  }
}
