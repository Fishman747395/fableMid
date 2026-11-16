---
paths:
  - "shared/**"
---
# shared/: the game itself

- **No DOM, no three.js, no Node APIs** here: the page runs it now, a server will.
- **Determinism.** No `Math.random()`, no clock. Random comes from `sim.random()` (seeded). `tools/sim-test.js` has «the same inputs give the same game».
- **The map is ours** (`world.js`, `world/*`, `grid.js`, `noise.js`, `metro.js`, `mountain.js`, `roadside.js`, `gta/decor.js`, `config.js`, `config/*` came from GTA MID): fix it here, then `node tools/world-same-test.js` names what changed in the map (meant: `--save`, and say so). Never copy a file from GTAMID over ours: it undoes our fixes.
- **The engine (`core/`) knows no world and no car of its own.** What the map has and a car needs goes into `map.js` (the questions a car and the hero ask the map) or `car.js` (the binding), not into `core/`.
- **Ask the map with a height.** A bridge and the ground under it are the same x, z: `floorAt(W, x, z, y)`, `carLand(W).landAt(x, z, y)`.
- **Tuning numbers** go in `config/core.js` (a car's: `config/vehicles.js`), with the unit and meaning in a comment; the code reads them by name. Small tolerances (`0.1`, `1e-6`) may stay inline.

```js
// shared/config/core.js: a number has its unit and its meaning beside it
export const SEAT = { enterR: 3.2, exitSpeed: 5, doorGap: 0.35, level: 1.2 }; // m: F takes the nearest car from this near ...
```
