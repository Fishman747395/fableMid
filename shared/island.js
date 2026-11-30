// The island as a map of the game: the generator's world (worldgen/index.js generate: an island 20 x 20 km by plan
// v7, fallen МИД on a peak at the top in the middle, behind a half-ring of mountains with one pass, the start in
// Город Надежды in the south-west) made to answer what the game asks a map (map.js: the hero's and a car's
// questions; the Sim's systems; the page's drawers), as the old map does (world.js). The game's map: the default of
// the switch (loadMap); the old one is kept behind it (MAP=world), fetched only when it is asked for (old-map.js).
//   W.island             the generated world itself (its grids, lakes, ways, places): the page's far mesh and
//                        water are drawn from it (client/island*.js); the old map has none
//   W.start, W.carStart  where the game begins and her car waits (map.js startOf): in Город Надежды
//   W.roads, W.decks, W.street   its roads and bridges (island-roads.js)
//   W.kits, W.dress      the first zone's dress: kits of things laid as little stories (a farm, a camp, a pier), and
//                        the ground they wear: fields, paths, trodden earth (island-kits.js)
//   W.props              the lands' own things, stood in groups: rocks, bones, dead trees, ruins (island-props.js)
//   W.forest, W.trees    the game's forest and trees (forest.js, trees.js), grown where the generator's forest map
//                        (G.forest) says, as thick as it says: W.biomeW(x, z).forest follows it smoothly
// Its roads are the generator's ways laid into the land (island-roads.js). What the island has not (cities, rivers,
// traffic, the police's station, Warsaw) it answers with «none»: an empty list, a null. The systems that ask for more
// than a list are told so where they ask (`W.home`, `W.decor`: monsters.js place, traffic.js parkedLife).
// Plain functions of a seed: no DOM, no three.js, no Math.random, no clock. The same island on every machine.
import { generate } from './worldgen/index.js';
import { atan2, sin, cos } from './worldgen/det.js';
import { LAND, LANDS, BIOME } from './config/worldgen.js';
import { SparseGrid, Collision } from './grid.js';
import { freeSpot } from './map.js';
import { growForest } from './forest.js';
import { growTrees } from './trees.js';
import { land } from './island-land.js';
import { water } from './island-water.js';
import { roads } from './island-roads.js';
import { sites, settleSites } from './island-places.js';
import { doors } from './island-doors.js';
import { islandWays } from './map-ways.js';
import { drillLine } from './island-drill.js';
import { testPacks } from './island-test-packs.js';
import { courseBy } from './island-course.js';
import { dailyPlaces } from './daily-arena.js';
import { packs, zonePacks, elites } from './island-packs.js';
import { settleHope } from './hope-village.js';
import { settleData } from './settle-places.js';
import { stopPacks, stopData } from './island-stops.js';
import { villaLots, villaWalls, villaTrees, villaPacks } from './villas.js';
import { VILLAS } from './config/villa.js';
import { glenLots, glenPacks } from './glens.js';
import { townLot, townWalls, townPacks } from './town.js';
import { props } from './island-props.js';
import { kits } from './island-kits.js';
import { ISLE } from './config/island.js';
import { DUMMY } from './config/core.js';

// The ground's kinds the page has colours for (client/terrain.js LAND), and which of them each land of the island is:
// on its plain ground, and on its upland. (Each land's own look is a task of its own: this is the nearest there is.)
const KINDS = ['fields', 'hills', 'forest', 'swamp', 'steppe', 'mountains', 'taiga', 'canyon', 'desert', 'coast'];
const OF_LAND = {
  sea: ['coast', 'coast'], hope: ['fields', 'hills'], meadows: ['fields', 'hills'], bay: ['coast', 'hills'], canyons: ['canyon', 'canyon'], moon: ['taiga', 'taiga'],
  steppe: ['steppe', 'steppe'], swamps: ['swamp', 'hills'], pass: ['mountains', 'mountains'], crystal: ['desert', 'desert'], ash: ['mountains', 'mountains'],
  sky: ['hills', 'hills'], heart: ['canyon', 'canyon'], rim: ['mountains', 'mountains'], peak: ['mountains', 'mountains'], rift: ['mountains', 'mountains'],
};
// what the ground is whatever its land (the generator's BIOME). Under the forest the ground is its land's own: how
// much of a place is forest is not a kind of a cell but the generator's forest map, read smoothly (W.biomeW below).
const OF_BIOME = { [BIOME.beach]: 'coast', [BIOME.wet]: 'swamp', [BIOME.rock]: 'mountains', [BIOME.snow]: 'mountains', [BIOME.salt]: 'desert' };

/** The island of a seed, as a map of the game: the same from the same seed. */
export function buildIsland(seed = ISLE.seed) {
  const G = /** @type {any} */ (generate(seed)), { g } = G, n = g.n; // (every layer of the generator adds its own to the world it is given)
  const W = {
    seed, island: G, edge: ISLE.edge, VC: 64,
    cityR: 0, // (no city square round the middle)
    inner: 1, // (the old map's «new lands» begin this far out: there a beach and a canyon's wall have their colours, client/terrain.js. Here: everywhere)
    mountain: { snow: ISLE.snow }, // (the snow's line, for the ground's colours)
    // what the old map has and the island has not: none of each
    cities: [], villages: [], camps: [], ponds: [], arenas: [], urb: [], lamps: [], houses: [], stations: [], wrecks: [], tires: [], stones: [],
    deadTrees: [], fires: [], safeSpots: [], portals: [], dungeons: [], realCities: [], shops: [], buildings: [], blocks: [], parks: [], noVeg: [], rivers: [],
    cityAt: () => null, realCityAt: () => null, dunAt: () => null, inCity: () => false, riverAt: () => null,
  };
  W.clearVeg = a => W.noVeg.push(a);
  land(W, G);
  roads(W, G); // (before the first height is asked of the mesh: the roads' beds are in the land)
  water(W, G);
  sites(W, G); // (the places' lots, levelled into the land: before the first height is asked of the mesh)
  villaLots(W, G); // (the villas' lots at their lanes' ends, the same: villas.js)
  glenLots(W, G); // (the glens' troughs and the nooks' hollows by the start's place, dug into the land the same way: glens.js)
  townLot(W, G); // (the half-abandoned town by the start's village: its place and plan, its lot levelled the same way: town.js)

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
  const clear = G.places.map(p => ({ x: p.x, z: p.z, r: PL.clear[p.kind] || 0 })).concat(W.sites.map(s => ({ x: s.x, z: s.z, r: s.r + ISLE.sites.zone })), W.villas.map(v => ({ x: v.x, z: v.z, r: VILLAS.grounds })), W.town ? [W.town] : []); // (and a place's lot, wherever by its road it was laid)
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

  // ---- the walls: the cliffs' rock (island-land.js: W.vegCell), and what is added later (a place's houses, the forest's trunks)
  W.solids = new SparseGrid(16);
  W.col = new Collision(W.solids, { cell: W.VC, get: W.vegCell });

  // ---- МИД's spire (client/island-spire.js draws it): its foot is a wall of any height. A round of ISLE.spire.r as
  // strips across it, cut at even angles: thin at the round's two ends, so that no corner stands far off it
  const SP = ISLE.spire;
  for (let k = 0; k < SP.walls; k++) {
    const a0 = (k / SP.walls) * Math.PI, a1 = ((k + 1) / SP.walls) * Math.PI, half = SP.r * sin((a0 + a1) / 2);
    W.solids.add({ minX: SP.x - half, maxX: SP.x + half, minZ: SP.z - SP.r * cos(a0), maxZ: SP.z - SP.r * cos(a1), small: false });
  }

  // ---- where the game begins: by the generator's place, beside the Tract (which begins at the place itself), on
  // the side away from the town's lot where there is room (she, her car on her right and the dummies by it, sim.js
  // DUMMY, all off every road: by the place another road may leave the Tract, so the room is looked for along it too),
  // looking along the Tract
  const S = ISLE.start, place = G.places.find(p => p.key === S.place), tract = G.ways.find(w => w.id === 'tract').parts[0].pts, lot = W.sites.find(s => s.key === S.place);
  let near = 0;
  tract.forEach((p, i) => ((p[0] - place.x) ** 2 + (p[1] - place.z) ** 2 < (tract[near][0] - place.x) ** 2 + (tract[near][1] - place.z) ** 2 ? (near = i) : 0));
  const look = (x, z, from) => {
    let to = from;
    while (to < tract.length - 1 && (tract[to][0] - x) ** 2 + (tract[to][1] - z) ** 2 < S.look * S.look) to++;
    return atan2(tract[to][0] - x, tract[to][1] - z);
  };
  // (a body's right at yaw y is (−cos y, sin y); what stands by her: [m to her right, m ahead])
  const by = [[0, 0], [S.car, 0], ...DUMMY.at], q0 = look(tract[near][0], tract[near][1], near);
  const away = lot && (lot.x - tract[near][0]) * -cos(q0) + (lot.z - tract[near][1]) * sin(q0) > 0 ? -1 : 1;
  let at = null, from = near;
  for (const side of [away, -away])
    for (let k = near; !at && k < tract.length && Math.hypot(tract[k][0] - tract[near][0], tract[k][1] - tract[near][1]) <= S.along; k++) {
      const [qx, qz] = tract[k], q = look(qx, qz, k);
      for (let off = ISLE.roads.w.tract / 2 + S.side; !at && off <= S.far; off += S.room * 2) {
        const x = qx - cos(q) * off * side, z = qz + sin(q) * off * side, y = look(x, z, k), spot = freeSpot(W, x, z, S.room, place.y, 4);
        if (spot && by.every(([r, f]) => W.roadClear(spot.x - cos(y) * r + sin(y) * f, spot.z + sin(y) * r + cos(y) * f, S.clear))) (at = spot), (from = k);
      }
    }
  if (!at) throw new Error('no room for the start by ' + place.name);
  const yaw = look(at.x, at.z, from);
  W.start = { x: at.x, z: at.z, yaw, name: place.name };
  const car = freeSpot(W, at.x - cos(yaw) * S.car, at.z + sin(yaw) * S.car, S.room, place.y, 30) || at;
  W.carStart = { x: car.x, z: car.z, yaw };
  W.cars = [{ type: 'sport', color: 0xd93025, x: car.x, z: car.z, yaw, starter: true }];
  settleSites(W); // (the places' houses, boards and waiting cars: before the forest, which keeps clear of them)
  villaWalls(W); // (the villas' walls, floors and stairs: before anything looks for free ground)
  townWalls(W); // (the town's the same)
  packs(W, G); // (the packs by their lands' tiers, where the land as it is now lets them stand)
  stopPacks(W, G); // (the bandits' camps at the first zone's stops: island-stops.js)
  doors(W, G); // (the six dungeons past the east edge, their doors at the plan's places)

  // ---- the game's own layers over a map, as on the old one (old-map.js buildMap): the forest (tall trees where the
  // generator's forest map says: never on a way, in water, on rock, on a wall) and the trees
  growForest(W);
  growTrees(W);
  villaTrees(W); // (the palms of the villas' gardens)
  kits(W, G); // (the zone's dress: the places' props, farms, camps, dens, ruins, piers, what stands by the roads: their walls, ground and trees)
  props(W, G); // (the lands' own things: hoodoos, crystals, skulls, dead trees, columns: clear of all the rest, so last)
  settleHope(W); // (the village of Hope's notice board and signpost: clear of its dress, so after it)
  islandWays(W); // (the portals to Minsk and Warsaw of the old world, by where she starts: clear of the board, so after it)
  dailyPlaces(W); // (the challenge stone in the portals' row, the arenas over the sea: daily-arena.js)
  zonePacks(W, G); // (the first zone's own packs, round the village and between the generator's: no camp at their homes, so after the dress; the fields along its ways)
  elites(W); // (a share of the packs laid so far led by a seasoned one: the hunt's peaks)
  villaPacks(W, G); // (the villas' crowds, their rooms' packs and bosses: last of the packs, villas.js)
  townPacks(W, G); // (the town's outer blocks' packs, in its streets and houses: after the villas', town.js)
  glenPacks(W, G); // (the glens' small groups along their beds, the nooks' one or two: after every older pack, glens.js)
  settleData(W); // (the settlements and the quest places as the quests name them: config/settlements.js; last, the packs' levels known)
  stopData(W); // (the first zone's stops as the quests name them: island-stops.js)
  drillLine(W); // (the dummies of every kind, and where the game begins: it moves nothing laid before it)
  testPacks(W); // (the developer's test field past the drill line: config/test-packs.js, off before players come)
  courseBy(W); // (the obstacle course by where the game begins: on free ground clear of all the rest, so after it)
  W.underAt = () => null; // (nothing is dug under the island yet: asked as on the old world, shared/under.js)
  return W;
}

/** The names of the maps the game may be played on; the first is the default. */
export const MAPS = ['island', 'world'];
/**
 * The map of a name (MAPS; any other word: the default), built: the page and its server build the same one. The old
 * world's code and its real cities' maps (7.6 MB) are fetched only when it is asked for: never by the island's page.
 */
export const loadMap = async (name, seed) => (name === 'world' ? (await import('./old-map.js')).buildMap(seed) : buildIsland(seed));
