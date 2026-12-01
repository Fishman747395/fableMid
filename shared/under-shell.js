// The shell of a map under the ground (the mine's: mine-map.js; the deep dungeons': deep-map.js): an island's map with
// a small flat land deep under it, never seen, so that the island's layers answer every question the big island's are
// asked, and a map's own rock and floor are laid over it (inside its boxes the ground is their floor). Of a land the
// first zone does not dress: no plants grow round her feet (island-flora.js), no kits (island-kits.js).
//   underShell(seed, edge, deep)   the map before anything is laid on it, and the generator's grids it is made of
//   bareRest(W, G)                 what its drawers and systems ask of an island, all of it none here: after the map's
//                                  own walls are laid (the forest and the trees keep clear of them)
// Plain functions of a seed: no DOM, no three.js, no Math.random, no clock.
import { LAND, BIOME } from './config/worldgen.js';
import { bareIsle, cover } from './island-cover.js';
import { land } from './island-land.js';
import { water } from './island-water.js';
import { roads } from './island-roads.js';
import { growForest } from './forest.js';
import { growTrees } from './trees.js';
import { kits } from './island-kits.js';

const NONE = Object.freeze([]);

/**
 * The generator's grids of such a land (worldgen/index.js), flat and dry, `deep` m high: cells of 100 m over the
 * world's square of `edge` m each way and a skirt; their count less one a multiple of 20, as the page takes it
 * (client/island.js: the far land every 2nd point in 5 pieces a side, the water every 4th).
 */
function generate(seed, edge, deep) {
  const cell = 100, n = 20 * Math.ceil((2 * edge + 400) / cell / 20) + 1, N = n * n, h = new Float32Array(N).fill(deep);
  return /** @type {any} */ ({
    seed, g: { n, cell, half: ((n - 1) * cell) / 2 }, h, shore: new Float32Array(N).fill(1e4), land: new Uint8Array(N).fill(LAND.canyons), biome: new Uint8Array(N).fill(BIOME.rock),
    forest: new Uint8Array(N), lake: new Uint8Array(N), level: new Float32Array(N), lakes: [], places: [], pois: [], wrecks: [], knolls: [], stops: [], issues: [], ways: [],
  });
}

/**
 * The shell: a map of `edge` m each way from its middle, its land `deep` m high (nobody gets there: it answers where a
 * map lays nothing), a body kept inside its square. @param {number} seed @param {number} edge @param {number} deep
 * @returns {{W: any, G: any}}
 */
export function underShell(seed, edge, deep) {
  const G = generate(seed, edge, deep), W = /** @type {any} */ (bareIsle(seed, G, edge));
  land(W, G);
  roads(W, G);
  water(W, G);
  cover(W, G, []);
  const wade = W.clampEdge;
  W.clampEdge = p => {
    p.x = Math.max(-edge, Math.min(edge, p.x));
    p.z = Math.max(-edge, Math.min(edge, p.z));
    wade(p);
  };
  return { W, G };
}

/** The island's shell's other answers: none of each (packs, places, villas, stops, props...), the forest and the trees grown (none on this land). */
export function bareRest(W, G) {
  W.packs = [];
  W.packsLeft = 0;
  W.sites = [];
  W.drill = { list: [] };
  W.bossName = () => null;
  growForest(W);
  growTrees(W);
  kits(W, G, () => {});
  Object.assign(W, { villas: [], glens: [], nooks: [], town: null, hope: null, stops: [], stopLinks: {}, settlements: [], questPlaces: [], course: null, dailyStone: null, dailyArenas: [] });
  W.props = { list: [], cell: () => NONE };
  W.underAt = () => null;
}
