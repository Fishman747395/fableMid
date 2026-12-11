// What the tests that play the Sim share, whatever map they are played on: the inputs, the play, and (kit) a game
// with nobody about, her, a creature and a pet put at a place of the map given. The maps and their places:
// tools/lib/isle.js (the island: the game's map), tools/lib/creatures.js (the old world, kept behind MAP=world).
import { TICK } from '../../shared/config/core.js';
import { floorAt } from '../../shared/map.js';
import { Sim, NO_INPUT } from '../../shared/sim.js';

export const input = over => ({ ...NO_INPUT, ...over });
/** Plays `seconds` of the game with the same input every step (or a function of the step's number). */
export function play(sim, seconds, inp = NO_INPUT) {
  const steps = Math.round(seconds / TICK);
  for (let i = 0; i < steps; i++) sim.step(typeof inp === 'function' ? inp(i) : inp);
}
/** Plays until `done()` says so, `most` s at most; returns whether it did. */
export function until(sim, most, done, inp = NO_INPUT) {
  for (let i = 0; i < most / TICK; i++) {
    if (done()) return true;
    sim.step(typeof inp === 'function' ? inp(i) : inp);
  }
  return done();
}
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** A creature put at a place, its home there. */
export const beast = (sim, kind, x, z, o = {}) => sim.monsters.add(kind, x, z, { home: { x, z }, ...o });
/** Walks (or runs) her along a way. */
export const go = (dx, dz, run = true) => input({ mx: dx, mz: dz, run });
/** Her blade at a creature, every swing it can make. */
export const cutAt = (sim, m) => () => input({ attack: true, aim: Math.atan2(m.x - sim.hero.x, m.z - sim.hero.z) });

/** The helpers that ask the map: for the map W. */
export function kit(W) {
  /** A game with no street life, no packs and no invasions: only what the test puts in it. */
  function alone() {
    const sim = new Sim(W);
    sim.life = Infinity;
    sim.monsters.packs = [];
    sim.raid.next = Infinity;
    sim.peace = false; // (nor the peace of a walled town, hope-wall.js: the tests of a fight stand her by a house of it; tools/hope-wall-test.js turns it on)
    return sim;
  }
  /** She stands at a place, on the floor there. */
  function stand(sim, x, z, yaw = 0) {
    Object.assign(sim.hero, { x, z, yaw, y: floorAt(W, x, z, Infinity), vx: 0, vz: 0, vy: 0, air: false, inCar: false });
    return sim.hero;
  }
  /** She has a pet of a kind and a level, by her. */
  function petOf(sim, kind, lvl = 1) {
    const h = sim.hero, p = (sim.pet.it = sim.pet.make(kind, { x: h.x - 2, y: h.y, z: h.z, yaw: 0 }));
    p.lvl = lvl;
    sim.pet.grow(p);
    p.hp = p.max;
    return p;
  }
  /** The ray of an order: from over her head down at a place on the ground. */
  function rayAt(sim, x, z) {
    const h = sim.hero, from = { x: h.x, y: h.y + 6, z: h.z }, dx = x - from.x, dy = W.groundAt(x, z) - from.y, dz = z - from.z, d = Math.hypot(dx, dy, dz);
    return { ...from, dx: dx / d, dy: dy / d, dz: dz / d };
  }
  return { alone, stand, petOf, rayAt };
}
