// The old world's own drawers (the server started with MAP=world): its city blocks and roadsides (city-chunks.js), the
// mountain on its horizon, its stadium, its decor (the sign on the hill, the pier, the airfield, the stunt ramps), the
// HQ's sign, the real cities (Minsk, Warsaw) and their landmarks. One module, imported by game.js only on the old map,
// so that the island's page never fetches them (tools/load-test.js), as it never fetches the old map itself
// (shared/old-map.js).
export { CityChunks, cityUniforms } from './city-chunks.js';
export { farMountain } from './farmountain.js';
export { buildStadium } from './stadium.js';
export { buildGtaScene } from './gta-scene.js';
export { buildHq } from './hq-view.js';
export { buildRealCities } from './real-city-scene.js';
export { buildLandmarks } from './landmarks.js';
