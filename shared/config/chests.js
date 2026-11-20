// The chests of the island (shared/chests.js): small wooden chests lying in hidden places off the roads, one alive a
// square of the map; she opens one with F and what is in it is hers at once. Units: metres, seconds.
// A chest is everybody's to see and each player's own to open, once (no fight over one): opened first by anybody, it
// stays where it is for the others for `wait` s, then it is gone and the square's next chest lies in another of the
// square's places. Alone the one who opens it is the only one: it is gone at once, and back elsewhere after the wait.
export const CHESTS = {
  cell: 256, // m: the side of a square of the map; a square with a place for one has one chest alive
  pool: 6, // the places of a square at most (its chest lies in one of them, the next in another)
  sight: 100, // m: the chests this near her are in her game (online: NET.sight, the same)
  look: 30, // steps between two looks for the chests near her (alone)
  reach: 2.6, // m: F opens a chest this near her feet (a thing on the ground: DROPS.reach)
  up: 2.5, // m of height between her feet and a chest she still reaches
  slack: 0.6, // m more the room allows her reach (her page drew her a few steps ahead of the room)
  r: 0.55, // m: the room a chest needs on the ground (its body's half length)
  wait: [300, 600], // s from a chest's first opening until it is gone and the next lies elsewhere (each chest its own, by the seed)
  // where a place may be: m from a road's edge at least; the steepest ground; m from where the game begins; m from a
  // stop's yard (a lane's end: STOP) and from a place of the plan; m between two places of a square; m from the map's edge
  spot: { road: 9, slope: 0.4, start: 45, stop: 6, apart: 40, edge: 80, tries: 16 },
  // a place by a thing (a rock, a ruin, a big tree): m from the thing's middle the first free ground is looked for, in
  // steps of `step` m; a tree at least `tree` m tall; by the water: dry ground with water within `water` m
  by: { from: 0.5, to: 6, step: 0.5, tree: 16, water: 9, each: 2, least: 3 }, // each: places of one sort a square at first (then more by its things and trees); least: in the open only up to so many places a square
  // the rarity of a chest, 0..3 (common, uncommon, rare, epic): its share by the tier of its land's creatures, a row D..S
  rare: [
    [0.7, 0.22, 0.07, 0.01],
    [0.64, 0.25, 0.09, 0.02],
    [0.57, 0.28, 0.12, 0.03],
    [0.5, 0.3, 0.15, 0.05],
    [0.42, 0.32, 0.19, 0.07],
  ],
  // What is in a chest, by its rarity (0..3):
  //   xp      times the experience of a kill of a creature of the chest's level and its land's tier (progress.js killXp:
  //           by her own level, so a chest of a land she has outgrown gives next to none)
  //   things  how many things to wear (loot.js): the whole part surely, the rest as a chance of one more
  //   colors  the share of each colour of a thing or a cube, 1..5 (white, green, blue, red, gold: LOOT.colors), a row a rarity
  //   cubes   how many cubes of enchanting (enchant.js), counted as the things are; only in the game alone
  //   card    the chance of a card of a creature of the chest's land (pet.js); only in the game alone
  xp: [2, 3, 5, 9],
  things: [0.5, 1, 1.5, 2],
  cubes: [1, 1.5, 2.5, 4],
  card: [0.04, 0.08, 0.16, 0.35],
  colors: [
    [0.82, 0.17, 0.01, 0, 0],
    [0.3, 0.58, 0.11, 0.01, 0],
    [0, 0.35, 0.52, 0.12, 0.01],
    [0, 0, 0.45, 0.43, 0.12],
  ],
  paint: [1, 2, 3, 5], // a rarity's colour, as a thing's tier (LOOT.colors): white, green, blue, gold
};
