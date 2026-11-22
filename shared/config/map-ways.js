// The portals between the game's two maps (shared/map-ways.js): two stand by Город Надежды on the island, to Minsk and
// to Warsaw of the old world (MAP=world); in each of those cities one stands back to Город Надежды. Going through one,
// the page loads the game on the other map (client/map-way.js): alone only, online the room is one map.
// Units: metres.
export const MAP_WAYS = {
  // the island's two, from her left to her right as she looks from the start; key: the real city's (config/minsk.js, warsaw.js)
  cities: [
    { key: 'minsk', name: 'Портал в Минск' },
    { key: 'warsaw', name: 'Портал в Варшаву' },
  ],
  home: 'Портал в Город Надежды', // the name over the old world's ones
  r: 2.2, // m: the round one steps into (as the dungeons' portals: config/dungeon.js DUNGEON.r)
  ahead: [16, 70], // m ahead of where she starts, along her look, where the pair is looked for (nearest first)
  side: [-11, -14, -17, -20, 11, 14], // m to her right of the pair's middle (less than 0: her left; her car and the dummies are on her right), tried in turn
  path: 5, // m either side of the line she looks along from the start kept clear: she runs straight ahead as the game begins, and a portal there would take her to the other map by chance
  apart: 9, // m between the two rings' middles
  room: 4, // m round a ring kept clear of walls, of a road's edge, of the things of the village
  keep: 7, // m from where she starts, her car, the dummies, the village's board and signpost
  level: 1.2, // m: the ground under the two may differ this much at most
  out: 6, // m in front of a ring where one who comes through it stands, looking away from it
  use: 4.5, // m from a ring's middle within which F takes her through it (as a step into it does)
};
