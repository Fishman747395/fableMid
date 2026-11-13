// Warsaw: 5 x 5 km of the real city (shared/world/warsaw-data.js, from OpenStreetMap) — Wola in the west as far as aleja Prymasa
// Tysiąclecia, the north of Ochota, the centre with the Palace of Culture and the Central station, Muranów, the Old Town, the
// Vistula with its bridges and the edge of Praga beyond it — laid past the west edge of the world, west of Minsk (a real city:
// shared/world/real-city.js): a portal by the airfield takes one there, the portal on the square before the Palace of Culture
// takes one back.
// Units: metres.
export const WARSAW = {
  id: 'warsaw_city', // its zone (ZONES in config/world.js) and its portals' names
  key: 'warsaw', // its short word: its streets' ids in W.roads (warsaw12), its map's files (tools/real-city/cities.json)
  name: 'Варшава',
  sub: 'центр · Дворец культуры · безопасно',
  x: -21000, // where the map's middle (the Grzybowski square) lies in the world: west of Minsk, the two squares 6 km apart
  z: 0,
  y: 2, // the lowest ground (the Vistula's bed): the bank and the scarp rise from it
  cell: 2, // m: buildings' walls are cut into boxes on this grid (a wall stands within cell/2 of where it is drawn)
  near: 300, // m past the square that still counts as Warsaw (the edge holds one inside it)
  portal: { x: 2810, z: 1088, at: 'Аэродром' }, // the portal in the world: by Minsk's and the dungeon's by the airfield (at: the place's name, over the portal back)
  pavement: 2.5, // m each side of a street with cars (a bridge's deck has it too: the parapet stands at its outer edge)
  peds: 140, // people walking the pavements round the heroes (shared/world/real-city.js walks)
  arrive: { x: 402, y: -913 }, // m from the map's middle (x east, y north), where one steps out: plac Defilad, before the Palace of Culture
};
