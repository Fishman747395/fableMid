// The police. A crime gives her stars; police cars come for her, as many as her stars, find her along the roads and
// go straight at her when they see her; out of their sight long enough, the stars are gone; held still by one of them
// long enough, she is arrested and taken to the station.
// A police car is a car of the street with a driver (traffic.js) that is after a place (her, or where she was last
// seen) and in a hurry. Near her, with nothing between them, it leaves the road and drives at her itself. It presses
// pedals like everybody: it can be rammed, outrun, turned round. Its push on a going car's rear quarter spins that car
// (the PIT: crash.js).
// What there is no part of the game for yet is not here: policemen on foot and their guns, the helicopter, crimes
// against people, the paint shop.
import { POLICE as P, DRIVERS } from './config/core.js';
import { forwardSpeed } from './car.js';
import { turnTo } from './hero.js';
import { floorAt } from './map.js';
import { roadsOf } from './roads.js';
import { driverPedals, letGo, newDriver, roadPlace } from './traffic.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export class Police {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    this.stars = 0; // how wanted she is, 0..POLICE.maxStars
    this.lost = 0; // s since a police car last saw her
    /** Where she was last seen (the police cars go there). @type {{x:number, z:number} | null} */
    this.seen = null;
    this.look = 0; // s until it is looked at again whether one more car is due
    this.ramT = 0; // s until another ram of a police car counts
    this.held = 0; // s she has been held: slow, a police car by her
    /** The last thing that happened, for the page to tell her: its kind and the step it happened on. @type {{kind:'wanted' | 'lost' | 'busted', tick:number} | null} */
    this.news = null;
  }

  /** The police cars that are after her. */
  get cars() {
    return this.sim.cars.filter(c => c.cop);
  }

  /** She has done something: more stars, and every patrol that saw it is after her at once. @param {'jack' | 'ram'} kind */
  crime(kind) {
    const sim = this.sim, h = sim.hero, [add, least] = P.crime[kind];
    this.stars = Math.min(P.maxStars, Math.max(this.stars + add, least));
    this.lost = 0;
    this.seen = { x: h.x, z: h.z };
    this.news = { kind: 'wanted', tick: sim.tick };
    for (const c of sim.cars) if (c.patrol && c.driver && Math.hypot(c.x - h.x, c.z - h.z) < P.seeR) this.chase(c);
  }

  // a police car with a driver goes after her
  chase(c) {
    letGo(this.sim, c); // (in a hurry it asks for no junction: the one it held is free)
    c.patrol = false;
    c.cop = true;
    c.driver.rush = P.speed;
    c.driver.goal = this.seen;
  }

  // the stars are gone: the cars that were after her go back to their round (and leave with the street's cars)
  clear(kind) {
    for (const c of this.cars) {
      c.cop = false;
      c.patrol = true;
      c.driver.rush = 0;
      c.driver.goal = null;
    }
    this.stars = this.lost = this.held = 0;
    this.news = { kind, tick: this.sim.tick };
  }

  /**
   * Two cars met at v m/s; before the blow a went at va, b at vb (crash.js). Her ram of a police car is a crime; a
   * police car's ram of her is not: the one that went faster into the blow is the one that rammed.
   */
  met(a, b, v, va, vb) {
    const sim = this.sim, mine = a === sim.car, other = mine ? b : b === sim.car ? a : null;
    if (!other || !sim.hero.inCar || v < P.ramFrom || this.ramT > 0 || !other.driver || !(other.cop || other.patrol)) return;
    if (mine ? va <= vb : vb <= va) return;
    this.ramT = P.ramEvery;
    this.crime('ram');
  }

  /** One step: is she seen, is one more car due, is she held. */
  step(dt) {
    this.ramT = Math.max(0, this.ramT - dt);
    if (!this.stars) return;
    const sim = this.sim, h = sim.hero, cops = this.cars, from = c => Math.hypot(c.x - h.x, c.z - h.z);
    if (cops.some(c => from(c) < P.seeR)) {
      this.lost = 0;
      this.seen.x = h.x;
      this.seen.z = h.z;
    } else if ((this.lost += dt) > P.lose[this.stars]) return this.clear('lost');
    if ((this.look -= dt) <= 0) {
      this.look = P.every;
      if (cops.length < P.cars[this.stars]) this.send();
    }
    // the arrest
    const speed = h.inCar ? Math.hypot(sim.car.vx, sim.car.vz) : Math.hypot(h.vx, h.vz);
    this.held = speed < P.bustSpeed && cops.some(c => from(c) < P.bustR && Math.abs(c.y - h.y) < 3) ? this.held + dt : 0;
    if (this.held > P.bust) this.bust();
  }

  // one more police car, on a road out of her sight, after her from its first step
  send() {
    const sim = this.sim, at = roadPlace(sim, this.seen.x, this.seen.z, P.spawnR[0], P.spawnR[1]);
    if (!at) return;
    // (in a real city, of long blocks and one-way streets, a car that sets off away from her does not find her in
    // time: there it comes on a street that leads to her, or is looked for again)
    if (sim.world.roads[at.ri].real && Math.sin(at.yaw) * (this.seen.x - at.x) + Math.cos(at.yaw) * (this.seen.z - at.z) < 0) return;
    const c = sim.addCar({ type: 'police', color: P.color, x: at.x, z: at.z, yaw: at.yaw });
    c.tmp = true;
    c.driver = newDriver(at.ri, at.i, at.dir);
    this.chase(c);
  }

  // arrested: out of her car, to the doorstep of the police station, the stars gone. (In a real city, where the game
  // is played, there is no station yet: she is let go where she came into the world, not carried off to the old world's)
  bust() {
    const sim = this.sim, h = sim.hero, W = sim.world, home = W.realCityAt(h.x, h.z) && W.home.start, at = home || W.decor.police, off = home ? 0 : P.doorstep;
    h.inCar = false;
    h.x = at.x + Math.sin(at.yaw) * off;
    h.z = at.z + Math.cos(at.yaw) * off;
    h.y = floorAt(W, h.x, h.z, W.surfaceAt(h.x, h.z));
    h.yaw = at.yaw;
    h.vx = h.vz = h.vy = 0;
    h.air = false;
    this.clear('busted');
  }

  /**
   * The pedals of a police car that is after her, for this step.
   * @param {import('./car.js').Car} c @returns {import('./car.js').Pedals}
   */
  pedals(c, dt) {
    const sim = this.sim, W = sim.world, h = sim.hero, d = c.driver, her = h.inCar ? sim.car : h;
    const dx = h.x - c.x, dz = h.z - c.z, far = Math.hypot(dx, dz) || 1e-6;
    // straight at her: near, on her level, no wall between them
    const sees = far < P.near && Math.abs(h.y - c.y) < 3 && W.col.ray(c.x, c.z, dx / far, dz / far, far) >= far;
    if (!sees) {
      // along the roads. (It has been off them, going at her: it takes the road up again where it is now)
      if (c.offRoad) {
        const near = roadsOf(W).nearest(c.x, c.z, P.near);
        if (near) {
          const t = W.roads[near[0]].tan[near[1]], one = W.roads[near[0]].oneway;
          Object.assign(d, { ri: near[0], i: near[1], dir: one || (t[0] * Math.sin(c.yaw) + t[1] * Math.cos(c.yaw) >= 0 ? 1 : -1), turn: null, own: -1, leaving: -1 });
          d.seen.length = 0;
          c.offRoad = false;
        }
      }
      if (!c.offRoad) return driverPedals(sim, c, dt);
    }
    c.offRoad = true;
    const v = forwardSpeed(c), hers = Math.hypot(her.vx, her.vz);
    // (she stands and it is by her: it stands too, and holds her)
    if (far < P.bustR - 1 && hers < P.bustSpeed) return { throttle: v > 0.5 ? -1 : 0, steer: 0, handbrake: Math.abs(v) < 1 };
    // at where she will be in a moment, a little faster than she goes, and no faster than it can stop by her if she stands
    const off = turnTo(c.yaw, Math.atan2(dx + her.vx * P.lead, dz + her.vz * P.lead)), steer = clamp(off * P.steer, -1, 1);
    const want = Math.min(P.speed, Math.max(P.least, hers + P.over), hers + Math.sqrt(2 * DRIVERS.brake * Math.max(0, far - P.bustR + 2)));
    // not moving though it wants to (its nose in a wall): it backs up a little, the wheels the other way
    d.stuck = want > 1 && Math.abs(v) < 0.3 && d.back <= 0 ? d.stuck + dt : 0;
    if (d.stuck > DRIVERS.stuck) (d.back = DRIVERS.backFor), (d.stuck = 0);
    if (d.back > 0) {
      d.back -= dt;
      return { throttle: -1, steer: -steer, handbrake: false };
    }
    return { throttle: v < want - 0.5 ? 1 : v > want + 2 && v > 0.2 ? -0.5 : 0, steer, handbrake: false };
  }
}
