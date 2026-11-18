// What the tests of THE OLD WORLD share (the map kept behind MAP=world: its cities, its show, its invasions, Warsaw,
// its forest and trees): the map, built once; a game with nobody about; her, a creature and a pet put at a place;
// the places the tests are played at; the list of tests and its run. The game's own map is the island: the tests of
// the game's rules are played there, with the same helpers (tools/lib/isle.js).
import { buildMap } from '../../shared/old-map.js';
import { kit } from './kit.js';

export { test, run } from './run.js';
export { input, play, until, flat, beast, go, cutAt } from './kit.js';
export const W = buildMap();
const K = kit(W);
export const alone = K.alone, stand = K.stand, petOf = K.petOf, rayAt = K.rayAt;
/** She is put at Mid-City's own start (the game itself begins at the airfield): the tests of the invasions are played there. */
export const inCity = sim => (stand(sim, W.spawn.x, W.spawn.z, W.spawn.yaw), sim);

// ---- the places ----
export const FIELD = W.decor.airfield; // the runway: flat tarmac along x; the tests use its east half, x0..x0 + 130
export const X0 = FIELD.x + 15, Z0 = FIELD.z;
export const HOUSE = W.urb.find(o => o.t === 'b' && Math.abs(o.x + 180) < 1 && Math.abs(o.z + 210) < 1); // a house of the city, 25 m square
