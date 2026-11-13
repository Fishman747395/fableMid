// What the creatures' tests share (tools/monsters-test.js, tools/pet-test.js): the map, built once; a game with nobody
// about; her, a creature and a pet put at a place; the places the tests are played at; the list of tests and its run.
import { TICK } from '../../shared/config/core.js';
import { buildMap, floorAt } from '../../shared/map.js';
import { Sim, NO_INPUT } from '../../shared/sim.js';

export const W = buildMap();
const tests = [];
export const test = (name, fn) => tests.push({ name, fn });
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
/** A game with no street life, no packs and no invasions: only what the test puts in it. */
export function alone() {
  const sim = new Sim(W);
  sim.life = Infinity;
  sim.monsters.packs = [];
  sim.raid.next = Infinity;
  return sim;
}
/** She stands at a place, on the floor there. */
export function stand(sim, x, z, yaw = 0) {
  Object.assign(sim.hero, { x, z, yaw, y: floorAt(W, x, z, Infinity), vx: 0, vz: 0, vy: 0, air: false, inCar: false });
  return sim.hero;
}
/** She is put at Mid-City's own start (the game itself begins at the airfield): the tests of the invasions are played there. */
export const inCity = sim => (stand(sim, W.spawn.x, W.spawn.z, W.spawn.yaw), sim);
/** A creature put at a place, its home there. */
export const beast = (sim, kind, x, z, o = {}) => sim.monsters.add(kind, x, z, { home: { x, z }, ...o });
/** Walks (or runs) her along a way. */
export const go = (dx, dz, run = true) => input({ mx: dx, mz: dz, run });
/** Her blade at a creature, every swing it can make. */
export const cutAt = (sim, m) => () => input({ attack: true, aim: Math.atan2(m.x - sim.hero.x, m.z - sim.hero.z) });

// ---- the places ----
export const FIELD = W.decor.airfield; // the runway: flat tarmac along x; the tests use its east half, x0..x0 + 130
export const X0 = FIELD.x + 15, Z0 = FIELD.z;
export const HOUSE = W.urb.find(o => o.t === 'b' && Math.abs(o.x + 180) < 1 && Math.abs(o.z + 210) < 1); // a house of the city, 25 m square

/** She has a pet of a kind and a level, by her. */
export function petOf(sim, kind, lvl = 1) {
  const h = sim.hero, p = (sim.pet.it = sim.pet.make(kind, { x: h.x - 2, y: h.y, z: h.z, yaw: 0 }));
  p.lvl = lvl;
  sim.pet.grow(p);
  p.hp = p.max;
  return p;
}
/** The ray of an order: from over her head down at a place on the ground. */
export function rayAt(sim, x, z) {
  const h = sim.hero, from = { x: h.x, y: h.y + 6, z: h.z }, dx = x - from.x, dy = W.groundAt(x, z) - from.y, dz = z - from.z, d = Math.hypot(dx, dy, dz);
  return { ...from, dx: dx / d, dy: dy / d, dz: dz / d };
}

/** Runs the tests (or those whose name carries the word given on the command line) and ends the process. */
export function run() {
  let failed = 0;
  const only = process.argv[2]; // (a part of a test's name: only the tests that carry it)
  for (const { name, fn } of tests) {
    if (only && !name.includes(only)) continue;
    try {
      fn();
      console.log('  ok  ' + name);
    } catch (e) {
      failed++;
      console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0]);
    }
  }
  console.log(failed ? `\n${failed} of ${tests.length} failed` : `\nall ${only ? 'chosen' : tests.length} passed`);
  process.exit(failed ? 1 : 0);
}
