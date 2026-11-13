// Minsk: the real centre of the city round the Nemiga metro (shared/world/minsk-data.js, from OpenStreetMap), laid past the west
// edge of the world (±6900) like a dungeon (a real city: shared/world/real-city.js): a portal in the world takes one there, the portal by Nemiga takes one back.
// Units: metres.
export const MINSK = {
  id: 'minsk_city', // its zone (ZONES in config/world.js) and its portals' names
  key: 'minsk', // its short word: its streets' ids in W.roads (minsk12), its map's files (tools/real-city/cities.json)
  name: 'Минск',
  sub: 'центр · метро «Немига» · безопасно',
  x: -11000, // where the Nemiga metro lies in the world (the map's 3 x 3 km square is round it)
  z: 0,
  y: 2, // the lowest ground (the river's bed): the valley and the hills rise from it
  cell: 2, // m: buildings' walls are cut into boxes on this grid (a wall stands within cell/2 of where it is drawn)
  near: 300, // m past the square that still counts as Minsk (the edge holds one inside it)
  portal: { x: 2790, z: 1060, at: 'Аэродром' }, // the portal in the world: by the dungeon's one in the fields by the airfield, where new heroes come in (at: the place's name, over the portal back)
  pavement: 2.5, // m each side of a street with cars (a bridge's deck has it too: the parapet stands at its outer edge)
  peds: 140, // people walking the pavements (shared/world/real-city.js walks)
  arrive: { x: 0, y: -100 }, // m from Nemiga (x east, y north), where one steps out: on Pobediteley avenue, south of the flyover by the metro
};
