// What the tests of her moves and of the cars share (tools/sim-test.js on the island, tools/traffic-test.js on the
// old world's streets): a quiet game, her and a car put at a place, two cars on a field, the keys of a wild drive.
import { floorAt, carLand } from '../../shared/map.js';
import { Sim, NO_INPUT } from '../../shared/sim.js';
import { carCircles } from '../../shared/car.js';
import { input } from './kit.js';

export const speed = c => Math.hypot(c.vx, c.vz);
export const touching = (a, b) => carCircles(a).some(p => carCircles(b).some(q => Math.hypot(p.x - q.x, p.z - q.z) < p.r + q.r - 0.02));
/** The same seeded numbers for the keys of a wild drive. */
export function wild(seed) {
  let a = seed >>> 0;
  const rnd = () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296);
  let inp = NO_INPUT;
  return i => (i % 45 ? inp : (inp = input({ throttle: rnd() < 0.8 ? 1 : -1, steer: Math.floor(rnd() * 3) - 1, handbrake: rnd() < 0.15 })));
}

/** The helpers that ask the map: for the map W and its field (FIELD: x, z the middle of 300 m of open level ground along x). */
export function driveKit(W, FIELD) {
  const inWall = (x, z, y = -Infinity) => W.col.blocked(x, z, false, y);
  const carInWall = c => carCircles(c).some(k => inWall(k.x, k.z, c.air ? c.y : -Infinity));
  /** No creatures and no invasions: a test of the cars has nobody else about (the creatures' own tests: tools/monsters-test.js). */
  function peace(sim) {
    sim.monsters.packs = [];
    sim.raid.next = Infinity;
    return sim;
  }
  /** A game with no street life: the cars of the street never come (a test of one thing has nobody else about). */
  function quiet() {
    const sim = peace(new Sim(W));
    sim.life = Infinity;
    return sim;
  }
  /** And no car standing about the map either, but her own (a test of one driver on an empty road). */
  function empty() {
    const sim = quiet();
    sim.cars = [sim.car];
    return sim;
  }
  /** She stands at a place, on the floor there (y: about how high: under a bridge or on it). */
  function stand(sim, x, z, yaw = 0, y = Infinity) {
    Object.assign(sim.hero, { x, z, yaw, y: floorAt(W, x, z, y), vx: 0, vz: 0, vy: 0, air: false, inCar: false });
    return sim.hero;
  }
  /** A car put at a place, at rest, on the ground or on the deck at about y. */
  function put(c, x, z, yaw, y = undefined) {
    Object.assign(c, { x, z, yaw, y: y === undefined ? W.groundAt(x, z) : carLand(W).landAt(x, z, y), vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
    return c;
  }
  /** Her car at a place with her at the wheel. */
  function seat(sim, x, z, yaw, y) {
    put(sim.car, x, z, yaw, y);
    Object.assign(sim.hero, { inCar: true, x, z });
    return sim.car;
  }
  /** Her car on the field, its nose along it (+x). */
  const onRunway = (sim, at = -140) => seat(sim, FIELD.x + at, FIELD.z, Math.PI / 2);
  /** Two cars on the field: b stands 14 m ahead of a. */
  function pair(sim, typeA, typeB, dz = 0, yawB = Math.PI / 2) {
    const a = onRunway(sim, -100), b = put(sim.addCar({ type: typeB, color: 0, x: 0, z: 0, yaw: 0 }), FIELD.x - 86, FIELD.z + dz, yawB);
    a.type = typeA;
    return [a, b];
  }
  return { inWall, carInWall, peace, quiet, empty, stand, put, seat, onRunway, pair };
}
