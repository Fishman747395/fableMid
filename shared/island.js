// The island as a map of the game: the generator's world (worldgen/index.js generate: a continent in 10 x 10 km by
// plan v8, a ridge with two passes down its middle, fallen МИД in a crater in the north behind a half-ring of mountains
// with one pass; she arrives by ship at Тихая Гавань on the south coast, Город Надежды the next town inland) made to
// answer what the game asks a map (map.js: the hero's and a car's
// questions; the Sim's systems; the page's drawers), as the old map does (world.js). The game's map: the default of
// the switch (loadMap); the old one is kept behind it (MAP=world), fetched only when it is asked for (old-map.js).
//   W.island             the generated world itself (its grids, lakes, ways, places): the page's far mesh and
//                        water are drawn from it (client/island*.js); the old map has none
//   W.start, W.carStart  where the game begins and her car waits (map.js startOf): by Тихая Гавань's road (the spawn
//                        itself, W.begin, is on its quay: island-drill.js)
//   W.cities             the plan's two cities by name, for those who build them: W.cities.harbour, W.cities.hope, each
//                        {key, name, x, z, r, yaw} (its middle; r: m of level ground free of all that is laid by rule;
//                        yaw: its main street's direction; keep: a walled town's own). The list itself is empty, as the old map's cities are none here
//   W.mine               {x, z, y, yaw, name}: the mine's door by Тихая Гавань (where she stands to enter, facing the rock);
//                        the mine is a map of its own
//   W.dunDoors           {bobr, wars, minsk, msk, kiev, throne}: each {x, z, y, yaw}, where she stands before a dungeon's
//                        door of the plan, facing it (island-doors.js)
//   W.byHope             {portals, arena}: the plan's places by Город Надежды of the portals to the old world and of
//                        the daily boss's stone, each {x, z, yaw} (looking at the town)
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
import { SparseGrid, Collision } from './grid.js';
import { freeSpot } from './map.js';
import { growForest } from './forest.js';
import { growTrees } from './trees.js';
import { land } from './island-land.js';
import { bareIsle, cover } from './island-cover.js';
import { water } from './island-water.js';
import { roads } from './island-roads.js';
import { sites, settleSites } from './island-places.js';
import { doors } from './island-doors.js';
import { islandWays, mineWay, deepWays } from './map-ways.js';
import { drillLine } from './island-drill.js';
import { harbour } from './island-harbour.js';
import { testPacks } from './island-test-packs.js';
import { courseBy } from './island-course.js';
import { dailyPlaces } from './daily-arena.js';
import { packs, zonePacks, evenLevels, elites, crowds } from './island-packs.js';
import { settleHope } from './hope-village.js';
import { settleData } from './settle-places.js';
import { stopPacks, stopData } from './island-stops.js';
import { villaLots, villaWalls, villaTrees, villaPacks } from './villas.js';
import { VILLAS } from './config/villa.js';
import { glenLots, glenPacks } from './glens.js';
import { townLot, townWalls, townPacks } from './town.js';
import { hopeLot, hopeWalls, hopeTrees } from './hope-town.js';
import { hopeWall } from './hope-wall.js';
import { atownLot, atownWalls, atownPacks } from './atown.js';
import { infraLots, infra } from './infra.js';
import { props } from './island-props.js';
import { kits } from './island-kits.js';
import { ISLE } from './config/island.js';
import { BY_HOPE } from './config/worldgen.js';
import { HOPE_TOWN, HOPE_WALL } from './config/hope-town.js';
import { DUMMY } from './config/core.js';

/** The island of a seed, as a map of the game: the same from the same seed. */
export function buildIsland(seed = ISLE.seed) {
  const G = /** @type {any} */ (generate(seed)); // (every layer of the generator adds its own to the world it is given)
  const W = bareIsle(seed, G, ISLE.edge);
  land(W, G);
  roads(W, G); // (before the first height is asked of the mesh: the roads' beds are in the land)
  water(W, G);
  // ---- the plan's cities, as the builders of each name them, and the plan's places by Город Надежды
  for (const key of ISLE.cities) {
    const p = G.places.find(q => q.key === key), by = W.roadNear(p.x, p.z, p.town);
    const walled = key === HOPE_TOWN.key, r = walled ? HOPE_TOWN.round : p.town; // (Город Надежды has grown past the plan's round of it, and is walled: hope-wall.js)
    W.cities[key] = { key, name: p.name, x: p.x, z: p.z, r, yaw: by ? atan2(by.tx, by.tz) : 0, ...(walled ? { keep: r + HOPE_WALL.keep } : {}) }; // (keep: a walled town: m from its middle all that is laid by rule keeps off)
  }
  const hope = W.cities[ISLE.home];
  W.byHope = Object.fromEntries(Object.entries(BY_HOPE).map(([k, q]) => [k, { x: q[0], z: q[1], yaw: atan2(hope.x - q[0], hope.z - q[1]) }]));
  sites(W, G); // (the places' lots, levelled into the land: before the first height is asked of the mesh)
  villaLots(W, G); // (the villas' lots at their lanes' ends, the same: villas.js)
  glenLots(W, G); // (the glens' troughs and the nooks' hollows by the start's place, dug into the land the same way: glens.js)
  townLot(W, G); // (the half-abandoned town by the start's village: its place and plan, its lot levelled the same way: town.js)
  hopeLot(W); // (Город Надежды, the elder's town: at the plan's W.cities.hope, its lot levelled the same way; the old village's lot is its: hope-town.js)
  atownLot(W); // (the abandoned town by the Tract: atown.js)
  infraLots(W); // (the gas station's and the checkpoint's ground on the Tract: infra.js)

  cover(W, G, G.places.map(p => ({ x: p.x, z: p.z, r: ISLE.places.clear[p.kind] || 0 })).concat(W.sites.map(q => ({ x: q.x, z: q.z, r: q.r + ISLE.sites.zone })), W.villas.map(v => ({ x: v.x, z: v.z, r: VILLAS.grounds })), W.town ? [W.town] : [], W.hopeTown ? [{ x: W.hopeTown.x, z: W.hopeTown.z, r: W.hopeTown.keep }] : [])); // (what the ground is, the forest's share, the places kept clear: island-cover.js)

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

  // ---- the mine's door, as the mine's builder names it
  const pit = G.places.find(q => q.kind === 'pit'), up = (dx, dz) => W.heightAt(pit.x + dx, pit.z + dz);
  W.mine = { x: pit.x, z: pit.z, y: W.groundAt(pit.x, pit.z), yaw: atan2(up(12, 0) - up(-12, 0), up(0, 12) - up(0, -12)), name: pit.name }; // (she looks up the hillside: the rock's face)
  W.clearVeg({ minX: pit.x - 12, maxX: pit.x + 12, minZ: pit.z - 12, maxZ: pit.z + 12 });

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
  hopeWalls(W); // (Город Надежды's houses, its street's things and its parked cars: hope-town.js)
  hopeWall(W); // (its wall, its one gate where the Tract comes in, the checkpoint and the defenders' posts: hope-wall.js)
  if (W.hopeTown && W.hopeTown.court) W.byHope.portals = W.hopeTown.court; // (the portals stand inside the wall, in their court by the gate)
  packs(W, G); // (the packs by their lands' tiers, where the land as it is now lets them stand)
  stopPacks(W, G); // (the bandits' camps at the first zone's stops: island-stops.js)
  doors(W, G); // (the portal to Warsaw's stone at the plan's place; the six dungeons are the deep map's: their doors last, deepWays)

  // ---- the game's own layers over a map, as on the old one (old-map.js buildMap): the forest (tall trees where the
  // generator's forest map says: never on a way, in water, on rock, on a wall) and the trees
  growForest(W);
  growTrees(W);
  villaTrees(W); // (the palms of the villas' gardens)
  hopeTrees(W); // (Город Надежды's street trees and its park's)
  kits(W, G); // (the zone's dress: the places' props, farms, camps, dens, ruins, piers, what stands by the roads: their walls, ground and trees)
  props(W, G); // (the lands' own things: hoodoos, crystals, skulls, dead trees, columns: clear of all the rest, so last)
  settleHope(W); // (the village of Hope's notice board and signpost: clear of its dress, so after it)
  islandWays(W); // (the portals to Minsk and Warsaw of the old world, at the plan's place by Город Надежды: clear of the dress, so after it)
  dailyPlaces(W); // (the daily boss's stone at its place by Город Надежды, the arenas over the sea: daily-arena.js)
  zonePacks(W, G); // (the first zone's own packs, round the village and between the generator's: no camp at their homes, so after the dress; the fields along its ways)
  evenLevels(W); // (the crater's packs' levels, spread evenly over them: no band of levels with nothing to hunt)
  elites(W); // (a share of the packs laid so far led by a seasoned one: the hunt's peaks)
  crowds(W); // (how many stand in each and when it is back: the hunt's pace)
  villaPacks(W, G); // (the villas' crowds, their rooms' packs and bosses: last of the packs, villas.js)
  townPacks(W, G); // (the town's outer blocks' packs, in its streets and houses: after the villas', town.js)
  glenPacks(W, G); // (the glens' small groups along their beds, the nooks' one or two: after every older pack, glens.js)
  settleData(W); // (the settlements and the quest places as the quests name them: config/settlements.js; last, the packs' levels known)
  stopData(W); // (the first zone's stops as the quests name them: island-stops.js)
  drillLine(W); // (the dummies of every kind, and where the game begins: it moves nothing laid before it)
  harbour(W); // (the ruined port where the game begins: the quay road, the waystone, the hall, the wreck; it sets where she begins on the quay anew: island-harbour.js)
  testPacks(W); // (the developer's test field past the drill line: config/test-packs.js, off before players come)
  courseBy(W); // (the obstacle course by where the game begins: on free ground clear of all the rest, so after it)
  mineWay(W); // (the mine's door: where the map's plan puts it, W.mine; else a stand-in by the start, clear of all the rest, so last)
  deepWays(W); // (the deep dungeons' six doors: where the map's plan puts them, W.dunDoors; else stand-ins in a row by the start, clear of the mine's door too)
  atownWalls(W), atownPacks(W, G); // (last: nothing of the land's moves for it)
  infra(W); // (the roadside's sites, the farms and the yards round Город Надежды: over the island as it stands, infra.js)
  W.underAt = () => null; // (nothing is dug under the island yet: asked as on the old world, shared/under.js)
  return W;
}

/** The names of the maps the game may be played on; the first is the default. */
export const MAPS = ['island', 'world', 'noob', 'mine', 'deep', 'neon', 'grapelz'];
/** The maps played alone only: the server builds no room of them (serve.js), online their portals lead nowhere (client/map-way.js). */
export const ALONE = ['neon', 'grapelz'];
/**
 * The map of a name (MAPS; any other word: the default), built: the page and its server build the same one. The old
 * world's code and its real cities' maps (7.6 MB) are fetched only when it is asked for: never by the island's page;
 * so are the trainee island's builder (noob-island.js): only a new heroine's page needs it; the mine's (mine-map.js)
 * and the deep dungeons' (deep-map.js, with MID's plans): only a page that went in through their doors; Neon City's
 * (neon-map.js) and the starting world of Grapelz's (grapelz-map.js): only a page that went in through its portal.
 */
export const loadMap = async (name, seed) =>
  name === 'world' ? (await import('./old-map.js')).buildMap(seed) : name === 'noob' ? (await import('./noob-island.js')).buildNoob(seed) : name === 'mine' ? (await import('./mine-map.js')).buildMine(seed) : name === 'deep' ? (await import('./deep-map.js')).buildDeep(seed) : name === 'neon' ? (await import('./neon-map.js')).buildNeon(seed) : name === 'grapelz' ? (await import('./grapelz-map.js')).buildGrapelz(seed) : buildIsland(seed);
