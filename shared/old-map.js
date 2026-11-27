// The old world as a map of the game (the server started with MAP=world): the copied world (world.js builds it from a seed:
// the land, the roads, the cities, the bridges, every wall) with its decor (gta/decor.js: the stunt ramps, the
// airfield, the pier), this game's own forest over its forest land (forest.js), every tree of it made a tall one
// (trees.js), and the places of the game in the real city it is played in (home.js); before it is built, the real
// cities' towers that hung in the air are stood on the ground in their maps (floors.js). The questions the Sim asks a
// map are map.js's, for this map and the island alike.
// A file of its own because the old world is big: its code and the real cities' maps (warsaw-data.js, minsk-data.js:
// 7.6 MB) are fetched by a page only when this map is asked for (island.js loadMap); the island's page never
// fetches them (tools/load-test.js). Node imports it as it is (the tests, the server).
// Plain functions of a seed: no DOM, no three.js, no Math.random, no clock.
import { digUnder } from './under.js';
import { clearDoors } from './world/shop-room.js';
import { clearUnderDoors } from './world/under-build.js';
import { buildWorld } from './world.js';
import { buildDecor } from './gta/decor.js';
import { growForest } from './forest.js';
import { growTrees } from './trees.js';
import { plantCityTrees } from './world/real-city-trees.js';
import { settle } from './home.js';
import { settleHq } from './hq.js';
import { groundFloors } from './floors.js';

/** The world the game is played in: the same from the same seed. */
export function buildMap(seed) {
  groundFloors(); // (first: the real cities' towers stand on the ground in the maps the world is built from)
  const W = buildWorld(seed);
  buildDecor(W, {});
  growForest(W); // (after the map: its trees keep clear of everything built before them)
  growTrees(W); // (every tree of the map, the forest's too, is one kind of thing from here on)
  plantCityTrees(W); // (the real cities' parks and streets: the map's trees too, drawn as every tree)
  settle(W); // (where the game is played in Warsaw, found in the map as it stands)
  settleHq(W); // (the Defenders' headquarters in МИД, where the game begins)
  digUnder(W); // (what is dug under the land is stood on, not the land over it)
  clearDoors(W); // (last: the shops' street doors where she can stand, after every wall and tree)
  clearUnderDoors(W); // (and the underground's entrances' ends on the street)
  return W;
}
