// The game's cars: the engine (core/car.js: one pure step that knows no world and no car of its own) bound to the map
// and to a car's type. The engine asks a world three questions (its Land): the map answers them in map.js.
// What the map has and the engine has not is added here: the rails of a bridge, the edge of the map.
import { CARS, CORE_CAR } from './config/vehicles.js';
import * as engine from './core/car.js';
import { carLand, rails } from './map.js';

export { forwardSpeed } from './core/car.js';
/** @typedef {import('./core/car.js').Pedals} Pedals */
/**
 * @typedef {import('./core/car.js').Car & {id:number, type:string, color:number, hers?:boolean, tmp?:boolean,
 *   patrol?:boolean, cop?:boolean, offRoad?:boolean, driver:import('./traffic.js').Driver | null,
 *   theirs?:number, loose?:number, pedals?:Pedals | null, lot?:number}} Car
 *   type: a key of CARS; color: its paint, 0xRRGGBB; hers: the car she starts with; tmp: a car of the street (it goes
 *   when she is far from it); patrol: a police car on its round; cop: a police car after her, offRoad: one that has left the road to go straight at her (police.js); driver: who
 *   drives it by itself, or null; lot: a car parked in the city the game is played in, its number in W.home.cars (traffic.js parkedLife)
 *   online (garage.js): theirs: another player's car in her game, its owner's number; loose: steps her game still
 *   moves it itself after a blow; pedals: what its owner presses, null: nobody is in it
 */

/**
 * A car standing on the ground at a place.
 * @param {{x:number, z:number, yaw:number, type:string, color:number}} at @returns {Car}
 */
export const newCar = (at, id, W) => ({ ...engine.newCar({ ...at, y: W.groundAt(at.x, at.z) }), id, type: CARS[at.type] ? at.type : 'sedan', color: at.color, driver: null });

// A car's numbers: its type's top speed, engine, length and grip (CARS), the rest of its feel the same for all (CORE_CAR)
const SPECS = new Map();
/** @param {{type:string}} c @returns {import('./core/car.js').Spec} */
export function specOf(c) {
  let S = SPECS.get(c.type);
  if (!S) {
    const T = CARS[c.type];
    SPECS.set(c.type, (S = { ...CORE_CAR, len: T.len, width: T.width || CORE_CAR.width, maxSpeed: T.maxSpeed, accel: T.accel, wheelbase: T.len * CORE_CAR.wheelbase,
      grip: (CORE_CAR.grip * T.grip) / CARS.sport.grip, rough: true }));
  }
  return S;
}

/** The three circles of its body, where they are now. @param {Car} c */
export const carCircles = c => engine.carCircles(c, specOf(c));

/**
 * One step of a car. Returns what the step did to it (the wall it hit and how fast, a landing), or nothing.
 * @param {Car} c @param {Pedals} p @param W  the map
 */
export function stepCar(c, p, W, dt) {
  const S = specOf(c), oy = c.y;
  const blows = engine.stepCar(c, p, carLand(W), S, dt);
  W.clampEdge(c);
  if (!c.air) rails(c, W, S, oy);
  return blows;
}

/** A car a push has moved is shown to the walls again (sim.js, after the cars have met). @param {Car} c */
export const hitWalls = (c, W) => engine.hitWalls(c, carLand(W), specOf(c));
