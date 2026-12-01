// What the ground of an island is (island.js buildIsland, noob-island.js): a kind of the page's colours a cell, the
// forest's share of a place, the places kept clear of it, and what a place is to the game:
//   W.placeBy(x, z)   m to the edge of the nearest place kept clear (0 and less: inside it); Infinity: none near
//   W.biomeW(x, z)    the shares of the ground's kinds round a place ({forest, fields, ...})
//   W.biomeAt(x, z)   the kind there ('sea', 'forest', or the land's own)
//   W.zoneAt(x, z)    'water', 'village' (a place kept clear) or the kind
//   bareIsle(seed, G, edge)   the map before anything is laid on it
// Plain functions of the generated world: no DOM, no three.js, no Math.random, no clock.
import { LAND, LANDS, BIOME } from './config/worldgen.js';
import { ISLE } from './config/island.js';

// The ground's kinds the page has colours for (client/terrain.js LAND), and which of them each land of the island is:
// on its plain ground, and on its upland. (Each land's own look is a task of its own: this is the nearest there is.)
const KINDS = ['fields', 'hills', 'forest', 'swamp', 'steppe', 'mountains', 'taiga', 'canyon', 'desert', 'coast'];
const OF_LAND = {
  sea: ['coast', 'coast'], hope: ['fields', 'hills'], meadows: ['fields', 'hills'], desert: ['desert', 'canyon'], woods: ['taiga', 'taiga'],
  tundra: ['steppe', 'steppe'], ice: ['mountains', 'mountains'], swamps: ['swamp', 'hills'], pass: ['mountains', 'mountains'], crags: ['hills', 'mountains'],
  isle: ['fields', 'hills'], heart: ['canyon', 'canyon'], rim: ['mountains', 'mountains'], peak: ['mountains', 'mountains'], rift: ['mountains', 'mountains'], ridge: ['mountains', 'mountains'],
};
// what the ground is whatever its land (the generator's BIOME). Under the forest the ground is its land's own: how
// much of a place is forest is not a kind of a cell but the generator's forest map, read smoothly (W.biomeW below).
const OF_BIOME = { [BIOME.beach]: 'coast', [BIOME.wet]: 'swamp', [BIOME.rock]: 'mountains', [BIOME.snow]: 'mountains', [BIOME.salt]: 'desert' };

/**
 * A map of the game with nothing on it yet but what every island answers «none» to (the old world's cities, rivers,
 * stations...). @param {number} seed @param G  the generated world (its grids) @param {number} edge  m from the middle each way: the world's edge
 * @returns {any}
 */
export function bareIsle(seed, G, edge) {
  const W = {
    seed, island: G, edge, VC: 64,
    cityR: 0, // (no city square round the middle)
    inner: 1, // (the old map's «new lands» begin this far out: there a beach and a canyon's wall have their colours, client/terrain.js. Here: everywhere)
    mountain: { snow: ISLE.snow }, // (the snow's line, for the ground's colours)
    // what the old map has and the island has not: none of each
    cities: [], villages: [], camps: [], ponds: [], arenas: [], urb: [], lamps: [], houses: [], stations: [], wrecks: [], tires: [], stones: [],
    deadTrees: [], fires: [], safeSpots: [], portals: [], dungeons: [], realCities: [], shops: [], buildings: [], blocks: [], parks: [], noVeg: [], rivers: [],
    cityAt: () => null, realCityAt: () => null, dunAt: () => null, inCity: () => false, riverAt: () => null,
  };
  W.clearVeg = a => W.noVeg.push(a);
  return W;
}

/**
 * Gives the map W what its ground is, from the generated world G (after its ground, water and the places' lots).
 * @param W @param G @param {{x:number, z:number, r:number}[]} clear  the places no forest grows in and no creature is put in
 */
export function cover(W, G, clear) {
  const { g } = G, n = g.n;
  // ---- what the ground is: a kind of KINDS a cell
  const kind = new Uint8Array(n * n);
  for (let c = 0; c < n * n; c++) {
    const b = G.biome[c], name = OF_BIOME[b] || OF_LAND[LANDS[G.land[c]].key][b === BIOME.high ? 1 : 0];
    kind[c] = KINDS.indexOf(name);
  }
  const last = n - 1, inside = v => (v < 0 ? 0 : v > last ? last : v);
  // The shares of the kinds round a place, by the four cells round it: the ground's colours run into each other.
  // The forest's share is the generator's forest map (0..255 a cell: how thick), smooth between its cells: under
  // ISLE.forest.edge of it less than a half (the game's forest begins at a half: forest.js forestDepth), from
  // there up to all of it; the rest is the land's own kinds.
  // In a place of the plan (a town, a village, a camp, a door: ISLE.places.clear m round it, by its kind) there is
  // no forest: its share falls to nothing over the last ISLE.places.fade m outside the place.
  const FE = ISLE.forest.edge, F = G.forest, PL = ISLE.places, PC = 512, placed = new Map();
  for (const p of clear)
    for (let ix = Math.floor((p.x - p.r - PL.fade) / PC); ix <= Math.floor((p.x + p.r + PL.fade) / PC); ix++)
      for (let iz = Math.floor((p.z - p.r - PL.fade) / PC); iz <= Math.floor((p.z + p.r + PL.fade) / PC); iz++) {
        const key = ix * 4096 + iz;
        (placed.get(key) || placed.set(key, []).get(key)).push(p);
      }
  /** m from a place to the edge of the nearest place of the plan it is in or by (0 and less: inside it); Infinity: none near. */
  const placeBy = (x, z) => {
    const l = placed.get(Math.floor(x / PC) * 4096 + Math.floor(z / PC));
    let by = Infinity;
    if (l) for (const p of l) by = Math.min(by, Math.sqrt((x - p.x) * (x - p.x) + (z - p.z) * (z - p.z)) - p.r);
    return by;
  };
  W.placeBy = placeBy; // (island-props.js keeps its things clear of the places)
  W.biomeW = (x, z) => {
    const fx = inside((x + g.half) / g.cell), fz = inside((z + g.half) / g.cell), ix = Math.min(last - 1, Math.floor(fx)), iz = Math.min(last - 1, Math.floor(fz));
    const tx = fx - ix, tz = fz - iz, c = ix + iz * n;
    const s = ((F[c] * (1 - tx) + F[c + 1] * tx) * (1 - tz) + (F[c + n] * (1 - tx) + F[c + n + 1] * tx) * tz) / 255;
    const by = s > 0 ? placeBy(x, z) : Infinity, k = by >= PL.fade ? 1 : by <= 0 ? 0 : by / PL.fade;
    const forest = (s <= 0 ? 0 : s < FE ? (0.5 * s) / FE : 0.5 + (0.5 * (s - FE)) / (1 - FE)) * k, rest = 1 - forest, w = { forest };
    const add = (cell, share) => share > 0 && (w[KINDS[kind[cell]]] = (w[KINDS[kind[cell]]] || 0) + share);
    add(c, (1 - tx) * (1 - tz) * rest);
    add(c + 1, tx * (1 - tz) * rest);
    add(c + n, (1 - tx) * tz * rest);
    add(c + n + 1, tx * tz * rest);
    return w;
  };
  W.biomeAt = (x, z) => {
    const c = inside(Math.round((x + g.half) / g.cell)) + inside(Math.round((z + g.half) / g.cell)) * n;
    return G.land[c] === LAND.sea ? 'sea' : W.biomeW(x, z).forest > 0.5 ? 'forest' : KINDS[kind[c]];
  };
  // What a place is: under water (the sea, a lake) 'water'; within a place of the plan 'village'; else its land. The forest grows only where
  // this says 'forest' (forest.js), and no creature is put in a 'village' (monsters.js place): the places themselves
  // (their houses, their names here) are the next slice's. (A lot to keep clear of trees besides: W.clearVeg.)
  W.zoneAt = (x, z) => (W.waterAt(x, z) > W.groundAt(x, z) ? 'water' : placeBy(x, z) < 0 ? 'village' : W.biomeAt(x, z));
}
