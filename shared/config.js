// GTAMID — gameplay numbers and the world layout. Pure data, no DOM and no Three.js: the same file runs in the browser now
// and on the Node server later (the server will own the simulation, the browser only draws it).
// Units: metres, seconds. x grows to the east, z to the south (north is -z). Hero numbers follow the 1x1 MID (mid1x1.js)
// where they make sense; there is no basic attack, every bit of damage comes from spells, so mana comes back much faster.
// The numbers live in shared/config/*.js by topic; this file gathers them, so `import { X } from './config.js'` works everywhere.
export * from './config/world.js';
export * from './config/vehicles.js';
export * from './config/heroes.js';
export * from './config/items.js';
export * from './config/monsters.js';
export * from './config/token.js';
export * from './config/dungeon.js';
export * from './config/minsk.js';
export * from './config/warsaw.js';
