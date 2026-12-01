// The world generator: from a seed, the same continent on every machine (plan v8, «Хребет со льдом»: the numbers and
// the plan's shapes are config/worldgen.js; its shapes as questions: plan.js). The game plays it (shared/island.js); tools/worldgen/render.mjs draws it and
// tools/worldgen-test.js holds it to the plan.
//   const W = generate(seed)
// W.g: the grid (n cells a side of g.cell m; a cell's x is ix * cell - half); W.h: heights, m over the sea;
// W.land: LAND of each cell; W.biome: BIOME; W.forest: 0..255; W.level: the water's level; W.lake, W.lakes;
// W.ways; W.places, W.pois, W.wrecks, W.packs; W.knolls, W.stops (the first zone's hills and its stops: knolls.js, stops.js); W.issues: what of the plan could not be kept (none, if all is well).
// Metres, x east, z south, the world's square round 0, 0; МИД at config/worldgen.js MID.
import { buildTerrain, rollHills, raiseRim, raiseRidge, levelSalt } from './terrain.js';
import { knolls } from './knolls.js';
import { erode, digLakes, runWater } from './water.js';
import { cover } from './cover.js';
import { settle, scatter } from './places.js';
import { buildRoads } from './roads.js';

export { gloomAt, viewAt } from './cover.js';
export { reachOf } from './roads.js';
export { heightAt, tractOf } from './places.js';
export { riftAt } from './terrain.js';

/** The layers after the terrain, in their order. Each reads what the ones before it made, and its own stream of the seed. */
export const LAYERS = [
  { name: 'erosion', make: W => (erode(W), levelSalt(W)) },
  { name: 'water', make: (W, seed) => (digLakes(W, seed), runWater(W)) },
  { name: 'rolling hills', make: (W, seed) => rollHills(W, seed) },
  { name: 'knolls', make: (W, seed) => knolls(W, seed) },
  { name: 'mountains', make: (W, seed) => (raiseRim(W, seed), raiseRidge(W, seed)) },
  { name: 'cover', make: (W, seed) => cover(W, seed) },
  { name: 'places', make: W => settle(W) },
  { name: 'ways', make: W => buildRoads(W) },
  { name: 'side places', make: (W, seed) => scatter(W, seed) },
];
/** The world of a seed. `told(name)` is called as each layer is done (a tool times them: nothing here reads a clock). */
export function generate(seed, told = name => {}) {
  const W = Object.assign(buildTerrain(seed), { seed, issues: [] });
  told('terrain');
  for (const layer of LAYERS) {
    layer.make(W, seed);
    told(layer.name);
  }
  return W;
}

/** A print of a world: two worlds with the same print are the same world (a page and its server can compare them). */
export function printOf(W) {
  let a = 0x811c9dc5, b = 0x01000193;
  const eat = bytes => {
    for (let i = 0; i < bytes.length; i++) {
      a = Math.imul(a ^ bytes[i], 0x01000193);
      b = Math.imul(b + bytes[i], 0x85ebca6b) ^ (b >>> 13);
    }
  };
  for (const arr of [W.h, W.land, W.biome, W.forest, W.lake, W.level]) eat(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength));
  const text = JSON.stringify([W.lakes, W.ways.map(w => [w.id, w.parts.map(p => [p.cells, p.y])]), W.places, W.pois, W.wrecks, W.packs, W.issues, W.stops]);
  eat(Array.from(text, ch => ch.charCodeAt(0) & 255));
  return ((a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0'));
}
