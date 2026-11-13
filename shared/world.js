// The world layout, built the same way (same seed) on every machine: the browser draws it, the simulation
// (here now, the server later) collides with it. Pure data and pure functions, no DOM.
//   heightAt(x,z)  gentle hills; the city, villages, arenas and camps are levelled; ponds and the lake are basins; Лысая гора in
//                  the far south with its serpentine carved into the slope (shared/mountain.js) and the high grounds round its foot
//   groundAt(x,z)  the ground exactly as the terrain mesh draws it (the heights at its 4 m grid, the same triangles):
//                  what everybody stands and drives on, so nobody floats over or sinks into a cliff; slopeAt — its slope
//   biomeAt(x,z)   fields around the city, then forest (north), steppe (east), swamp (west), hills (south), the mountains (far south);
//                  past the old world (±WORLD.inner) the new lands: taiga (north), red canyons (east), desert (west), the coast and the
//                  sea (south)
//   zoneAt(x,z)    city / village / arena / land, for the HUD, the monsters and the rules
//   cities         Mid-City and the new ones (Порт-Мид by the sea, Песковегас in the desert): cityAt(x,z)
//   vegCell(ix,iz) trees and rocks of a 64 m cell, made on demand (the same everywhere)
//   col            collisions: fixed boxes + vegetation
//   dungeons       past the edge of the world, through a portal (shared/world/dungeon.js): dunAt(x,z), portals
//   realCities     the real centre of Minsk past the west edge, through a portal (shared/world/real-city.js): realCityAt(x,z)
import { WORLD } from './config.js';
import { rng } from './noise.js';
import { SparseGrid } from './grid.js';
import { lands } from './world/land.js';
import { metroPlan } from './world/metro-plan.js';
import { roads } from './world/roads.js';
import { villages, stadium, mesas, water, kurgans, camps } from './world/places.js';
import { city, metropolis, villageHouses, kiosk, stadiumFence, cityCars } from './world/city.js';
import { newLands, newRoadHeights, newCities } from './world/new-lands.js';
import { vegetation } from './world/vegetation.js';
import { ground } from './world/ground.js';
import { roadside } from './world/roadside.js';
import { dungeons } from './world/dungeon.js';
import { realCities } from './world/real-city.js';
export { MESH_STEP } from './world/util.js'; // the terrain mesh's grid (client/terrain.js)

export function buildWorld(seed = WORLD.seed) {
  const { BLOCK, ROAD, N, edge, inner, fieldsR } = WORLD;
  const CELL = BLOCK + ROAD, HALF = (N * CELL) / 2;
  const W = {
    seed, BLOCK, ROAD, N, CELL, HALF, edge, inner, fieldsR, sea: WORLD.sea,
    cityR: HALF + ROAD / 2, // the city square is |x|,|z| < cityR
    streets: [], // centre lines of the city streets: -HALF + k*CELL
    blocks: [], buildings: [], parks: [], lamps: [], cityTrees: [],
    villages: [], houses: [], stations: [], arenas: [], wrecks: [], tires: [], stones: [], deadTrees: [],
    ponds: [], mounds: [], camps: [], fires: [], cars: [], hubs: [], pedLoops: [], roads: [], shops: [], safeSpots: [],
    urb: [], // things to draw in the cities and by the roads (client/city-chunks.js), see shared/metro.js
  };
  const R = rng(seed * 7919 + 1);
  const solids = new SparseGrid(16);
  // top: the world height of the top of a low thing (one can jump over it and stand on it); none = a wall of any height
  const box = (x, z, w, d, small = false, top) => {
    const b = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, small };
    if (top !== undefined) b.top = top;
    return solids.add(b);
  };

  // the steps (shared/world/*.js), in order: each one reads from C what the steps before it made
  const C = { seed, BLOCK, ROAD, N, edge, inner, fieldsR, CELL, HALF, W, R, solids, box };
  lands(C);
  metroPlan(C);
  roads(C);
  villages(C);
  stadium(C);
  mesas(C);
  water(C);
  kurgans(C);
  camps(C);
  city(C);
  metropolis(C);
  villageHouses(C);
  kiosk(C);
  stadiumFence(C);
  cityCars(C);
  newLands(C);
  newRoadHeights(C);
  newCities(C);
  vegetation(C);
  ground(C);
  roadside(C);
  dungeons(C); // (it wraps the ground and the zones for the dungeons past the world's edge)
  realCities(C); // (last: it wraps them for the real cities, past the west edge)
  return W;
}
