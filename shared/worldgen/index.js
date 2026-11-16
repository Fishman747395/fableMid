// The world generator, stage 1: from a seed, the same island on every machine (the plan: tools/worldgen/plan-map.py,
// the numbers: config/worldgen.js). The game does not read it yet; tools/worldgen/render.mjs draws it and
// tools/worldgen-test.js holds it to the plan.
//   const W = generate(seed)
// W.g: the grid (n cells a side of g.cell m; a cell's x is ix * cell - half); W.h: heights, m over the sea;
// W.land: LAND of each cell; W.biome: BIOME; W.forest: 0..255; W.level: the water's level; W.lake, W.lakes;
// W.stream, W.rivers; W.ways; W.places, W.pois, W.wrecks, W.packs; W.issues: what of the plan could not be kept
// (none, if all is well). Metres, x east, z south, МИД at 0, 0.
import { buildTerrain } from './terrain.js';
import { erode, digLakes, runWater } from './water.js';
import { cover } from './cover.js';
import { settle, scatter } from './places.js';
import { buildRoads } from './roads.js';

export { gloomAt } from './cover.js';
export { reachOf } from './roads.js';
export { heightAt } from './places.js';
export { riftAt } from './terrain.js';

/** The layers after the terrain, in their order. Each reads what the ones before it made, and its own stream of the seed. */
const LAYERS = [
  { name: 'erosion', make: W => erode(W) },
  { name: 'water', make: (W, seed) => (digLakes(W, seed), runWater(W)) },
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
  for (const arr of [W.h, W.land, W.biome, W.forest, W.lake, W.stream, W.level]) eat(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength));
  const text = JSON.stringify([W.lakes, W.rivers.map(r => [r.to, r.from, r.pts.length, r.pts[0]]), W.ways.map(w => [w.id, w.parts.map(p => [p.cells, p.y])]), W.places, W.pois, W.wrecks, W.packs, W.issues]);
  eat(Array.from(text, ch => ch.charCodeAt(0) & 255));
  return ((a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0'));
}
