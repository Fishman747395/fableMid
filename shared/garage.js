// Her car: C calls it to her side. Alone it is the car that waited for her at the start (`hers`: sim.js), wherever she
// left it; online a car of her own game made the first time (the first of sim.cars), so she gets in with F, drives it
// by the game alone's physics, and her page foresees it by the same code the server steps it by.
// The other players' cars are in her game too, as cars (`theirs`: their owner's number), put before every step
// (`meet`) where they should be by now: as the newest snapshot her page has carries each, rolled on to the room's
// step her keys are stepped at (protocol.js rideAt; not in the past, as the others on foot are: two cars closing
// fast would be through each other before either game saw them touch). So her car crashes into them by the game alone's crash (crash.js, by their weights), she
// cannot walk through them and cannot take them. Whose car is moved by a crash? Each game moves its own: hers takes
// her car's share, the other's game takes its car's share against her car as it sees it. Nothing of a crash goes from
// game to game, so what her page foresaw of her own car stays true.
// A car of another that took a blow from hers is `loose` for RIDE.hold steps: her game steps it itself (the two part
// as two cars of the game alone would; put back at once by a snapshot from before the blow, it would come on at her
// like a train, whatever it weighs), then it is again where its owner's game has it.
import { TICK, HERO, NET, RIDE, SEAT, CRASH } from './config/core.js';
import { floorAt, isFree } from './map.js';
import { newCar, carCircles, specOf } from './car.js';

const ID = 100; // another player's car in her game has this number and its owner's (her own: the game's first, 1)

/**
 * Another player's car, as her game is given it before a step: where it should be by now (protocol.js rideAt).
 * @typedef {{id:number, type:string, color:number, x:number, y:number, z:number, yaw:number, vx:number, vy:number,
 *   vz:number, spin:number, steer:number, air:boolean, pedals:import('./car.js').Pedals | null}} Ride
 *   id: its owner's number; pedals: what its owner presses, null: nobody is in it
 * What of her game's cars a snapshot carries (the page takes it as the truth): her own car, whole; when she may
 * call it again; the others' cars that are loose now, whole.
 * @typedef {{car:import('./car.js').Car | null, ready:number, loose:import('./car.js').Car[]}} Parked
 */

export class Garage {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    this.ready = 0; // the step of her game from which she may call her car again
    this.type = RIDE.type; // her car's kind
    this.color = RIDE.colors[0];
  }

  /**
   * C: her car is by her side, its nose where she looks (`aim`). Online the first time it is made; later (and alone
   * always) the same car is brought (standing, whatever it did). Not at the wheel, not in the air, not too soon after
   * the last call, and only where it has room: on a floor of her level, in no wall, no car and nobody. It is the car
   * she drove last from now (sim.car: the map's mark). She is told what came of it.
   * @param {number} aim
   */
  call(aim) {
    const sim = this.sim, h = sim.hero, W = sim.world;
    if (h.inCar || h.air) return;
    if (sim.tick < this.ready) return sim.tell('rideWait', { s: Math.ceil((this.ready - sim.tick) * TICK) });
    const mine = sim.cars.find(c => c.hers), type = mine ? mine.type : this.type;
    const S = specOf({ type }), side = S.width / 2 + HERO.r + RIDE.gap, sn = Math.sin(aim), cs = Math.cos(aim);
    // (by her right, then by her left: its door is by her either way)
    const at = [-1, 1].map(k => ({ x: h.x + cs * side * k, z: h.z - sn * side * k, yaw: aim, type })).find(p => this.room(p, mine));
    if (!at) return sim.tell('rideNoRoom');
    const c = mine || Object.assign(newCar({ ...at, color: this.color }, sim.nextId++, W), { hers: true });
    Object.assign(c, { x: at.x, z: at.z, yaw: aim, y: floorAt(W, at.x, at.z, h.y), vx: 0, vy: 0, vz: 0, spin: 0, steer: 0, skid: 0, air: false });
    if (!mine) sim.cars.unshift(c);
    sim.car = c;
    this.ready = sim.tick + Math.round(RIDE.wait / TICK);
    sim.tell('ride');
  }

  // Has a car of her kind room at a place (`at`: where, its yaw and kind)? Each circle of its body on a floor of her
  // level and in no wall; no other car's circle (her own, `mine`, is the one that comes) and nobody (a player, a
  // creature) in them.
  room(at, mine) {
    const sim = this.sim, h = sim.hero, W = sim.world;
    const hits = (k, o, r) => Math.hypot(k.x - o.x, k.z - o.z) < k.r + r;
    return carCircles(at).every(k => {
      if (Math.abs(floorAt(W, k.x, k.z, h.y) - h.y) > SEAT.level || !isFree(W, k.x, k.z, k.r, h.y)) return false;
      if (sim.monsters.near.some(m => !m.dead && (!m.gone || /** @type {any} */ (m).player) && Math.abs(m.y - h.y) < HERO.h && hits(k, m, m.r))) return false; // (a player with PvP off is gone to blows, not to a car)
      return sim.cars.every(o => o === mine || Math.abs(o.x - k.x) > CRASH.near || Math.abs(o.z - k.z) > CRASH.near || Math.abs(o.y - h.y) > CRASH.over || carCircles(o).every(q => !hits(k, q, q.r)));
    });
  }

  /**
   * Before every step: the other players' cars, where they should be by now. Those in her sight (NET.sight) are cars of
   * her game, in the order of their owners' numbers (the same game at both ends); one that is loose stays as her game
   * has it, a step less.
   * @param {Ride[]} rides
   */
  meet(rides) {
    const sim = this.sim, h = sim.hero, was = new Map();
    for (const c of sim.cars) if (c.theirs) was.set(c.theirs, c);
    const cars = sim.car ? [sim.car] : [];
    for (const b of [...rides].sort((p, q) => p.id - q.id)) {
      if (Math.abs(b.x - h.x) > NET.sight || Math.abs(b.z - h.z) > NET.sight) continue;
      let c = was.get(b.id);
      // (loose: only its owner's pedals are taken, as she presses them now)
      if (c && c.loose > 1) (c.loose--, (c.pedals = b.pedals));
      else {
        const { id, ...now } = b;
        c = Object.assign(c || { driver: null }, now, { id: ID + id, theirs: id, loose: 0 });
      }
      cars.push(c);
    }
    sim.cars = cars;
  }

  /** Two cars met with a blow (crash.js, in the police's place: the arena has none): another's car struck by hers, or striking it, is loose. */
  met(a, b) {
    const other = a === this.sim.car ? b : b === this.sim.car ? a : null;
    if (other && other.theirs && !other.loose) other.loose = RIDE.hold;
  }

  /** What a snapshot carries of her game's cars. @returns {Parked} */
  state() {
    return { car: this.sim.car, ready: this.ready, loose: this.sim.cars.filter(c => c.theirs && c.loose > 0) };
  }

  /** Her game's cars are what the server says (the page; her own car stays the same object: the page's picture and camera hold it). @param {Parked} g */
  load(g) {
    const sim = this.sim;
    let c = sim.car;
    if (g.car) {
      if (!c) c = /** @type {any} */ ({});
      for (const k of Object.keys(c)) delete c[k];
      Object.assign(c, g.car);
    } else c = null;
    sim.car = c;
    sim.cars = [...(c ? [c] : []), ...g.loose.map(o => ({ ...o }))];
    this.ready = g.ready;
  }
}
