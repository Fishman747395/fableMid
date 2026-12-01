// The mine, «Шахта» (shared/mine-map.js: the map `mine`; its door on the big island: shared/map-ways.js mineWay): an
// underground mine of its own, for levels 5–10, two levels joined by a ramp. Its creatures are a dungeon's (a den:
// made when somebody first comes in, stepped only while somebody is in: shared/dungeons.js); two elites hold the gate
// of the boss's hall shut, the boss holds the grate of the vault shut, and the vault's chest is a chest of the map
// (shared/chests.js: each player's own to open, once while it lies). The lore is not decided: plain names only.
// Units: metres, seconds, radians (yaw 0 looks along +z, south; x is east), levels.
export const MINE = {
  name: 'Шахта',
  key: 'entry', // the word of its way in and out (?map=mine&at=entry): the twin rings' `key` on both maps
  lv: [5, 10], // the levels it is for: said over its door and in its line on the screen (her level gates nothing yet)
  seed: 5,
  edge: 1200, // m each way from the middle: the world's square (rock past the mine's box: nobody gets there)
  deep: -40, // m: the land under the mine, never seen (the mine's floor lies over it): answered where there is no tunnel
  cell: 1, // m: the plan's cells (floor or rock: every cell of rock is a wall)
  wall: 7, // m of rock round the plan: the mine's box
  levels: [0, -12], // m: the upper level's floor, the lower's
  ramp: [-40, 20], // m of z: the ramp down from the one to the other (no other tunnel crosses this band: the floor's height there follows z)
  ease: 4, // m: the ramp's slope eases in and out over this much at each end (no crease in the floor)
  rough: { m: 0.9, wave: 4.5, seed: 0x5a11 }, // the rock's edge wanders up to m/2 in and out, over waves of `wave` m: the walls are rock, not a ruler's
  roof: { tunnel: 7, entry: 9, depot: 9, flood: 8, vein: 9, hall: 13, shaft: 11, vault: 7 }, // m from the floor to the ceiling (the camera is held under it: a hanging box, grid.js)
  roofCell: 4, // m: the ceiling's boxes are laid in squares of this side, each as low as its lowest floor wants
  // ---- the plan: the chambers (a box [x0, z0, x1, z1] or a round [x, z, r]) and the tunnels between them
  rooms: {
    entry: { box: [-152, -92, -100, -58] }, // the adit's hall: where she comes in, her car waits, the way out to daylight
    depot: { box: [-72, -92, -20, -58] }, // the cart depot: rails, carts, a loading platform
    flood: { box: [22, -98, 114, -70] }, // the flooded gallery: water stands in its middle
    shaft: { round: [-45, 42, 16] }, // the chamber of the collapsed shaft: a heap of rock under a hole up to daylight
    vein: { box: [-124, 25, -88, 61] }, // the ore vein: crystals in the rock
    hall: { round: [58, 46, 24] }, // the boss's hall, the deepest
    vault: { box: [87, 40, 99, 52] }, // the vault behind the grate: the chest, the lift up
  },
  // tunnels: points [x, z] and a width, m (`ramp`: the way down; its floor falls with z only)
  ways: [
    { pts: [[-100, -75], [-72, -75]], w: 7 }, // the entry's hall → the depot
    { pts: [[-20, -80], [22, -84]], w: 6 }, // the depot → the flooded gallery
    { pts: [[-45, -58], [-45, 30]], w: 7, ramp: true }, // the depot → down the ramp → the shaft's chamber
    { pts: [[-60, 43], [-88, 43]], w: 6 }, // the shaft's chamber → the vein
    { pts: [[-31, 46], [35, 46]], w: 7 }, // the shaft's chamber → the boss's hall (its gate at the end)
    { pts: [[81, 46], [88, 46]], w: 6 }, // the boss's hall → the vault (its grate)
  ],
  // the seals (shared/dungeons.js): a gate is the floor in its box; while one of its wardens stands (the creatures'
  // spots below with `warden`, by their order), nobody steps from before it into it
  gates: [
    { box: [29, 41, 33, 51], wardens: [0, 1] }, // the boss's hall: the two elites
    { box: [83, 42, 86, 50], wardens: [2] }, // the vault: the boss
  ],
  // the flooded gallery's water: its level, m; the floor under it falls `deep` m in its middle, along x within `x`, easing over `ease` m
  flood: { water: -0.15, deep: 0.65, x: [36, 104], ease: 8 },
  // the collapsed shaft: its hole in the chamber's ceiling, m; how high its rock rises to daylight; the heap of fallen
  // rock under it (a wall: r m round its middle, laid as boxes `rubble` m apart), its timbers lying about
  hole: { r: 4.5, up: 40 },
  rubble: { r: 3.2, step: 1.6 },
  // ---- the dress the page draws, laid here so that it is the same on every machine and the tests can count it
  sets: { every: 5, inset: 0.35, room: 8 }, // the timber sets across a tunnel: one every `every` m, its posts `inset` m off the rock; across a box of a chamber one every `room` m along it
  lamps: { every: 3, room: 14 }, // a lamp on every `every`-th set; in a chamber one every `room` m along its wall
  // the depot's rails: [x0, z0, x1, z1] lines, m (the page lays sleepers and two rails on each); its carts on them: [x, z, yaw]
  rails: [[-118, -74, -22, -74], [-66, -84, -24, -84], [-45, -74, -45, 28]],
  carts: [[-60, -74, 1.5708], [-52.5, -74, 1.5708], [-38, -84, 1.5708], [-30.5, -84, 1.5708], [-114, -74, 1.5708], [-121.5, -74, 1.5708]],
  cart: { half: [0.75, 1.1], top: 1.25 }, // m: a cart's half width and half length (its box: she may stand on it), its top over the floor
  crystals: { every: 2.2, from: 0.3 }, // the vein's crystals along its walls: one every `every` m, `from` m off the rock
  // ---- the ways out: the adit's mouth to daylight (the entry's hall's west end) and the lift in the vault, both back to
  // the door on the big island; where one comes in: before the adit's mouth, looking into the mine
  out: { name: 'Наверх', lift: 'Подъёмник', ahead: 6 }, // ahead: m from the mouth's ring to where one comes in
  // its door on the big island (shared/map-ways.js mineWay): a timber frame in a mound of rock; m: the mound's width
  // across and its depth behind the mouth, the mouth's width, how far its sides come out before the mouth, the back
  // wall's from the mouth; a stand-in (on a map whose plan puts it nowhere: W.mine) is looked for `from`..`to`
  // m from where the game begins in `ways` ways round it, `room` m of free level ground (`level` m of rise across it
  // at most, `slope` at most under it), `keep` m from every thing that stands there
  door: { wide: 9, deep: 7, mouth: 4, lip: 0.6, back: 3.2, from: 46, to: 220, step: 6, ways: 16, room: 6, level: 1, slope: 0.18, keep: 14 },
  mouth: [-148, -75], // the adit's mouth: its ring
  lift: [96, 49.5], // the lift: its ring
  car: [-147, -86, 0.6], // her car: x, z, yaw (it waits in the hall's north-west corner, its nose to the hall)
  chest: [93.5, 44.5, -1.5708], // the vault's chest: x, z, yaw (it looks at the grate)
  // the chest of the vault (shared/chests.js): epic (3), of the deepest level; it lies again `wait` s after it was first opened (not before the boss stands again)
  vault: { rare: 3, wait: [1800, 1800] },
  // ---- the creatures (a dungeon's: config/dungeon.js GRADES: 1 the dungeon's own, twice the open world's; 2 seasoned:
  // the elites; 4 the boss), each spot [kind, x, z, level, how many] and its words: lead (its first is seasoned),
  // warden (holds a gate: its place among the gates' wardens), way (a patrol: points it walks), still (stands)
  back: { mob: 300, elite: 1800, boss: 1800 }, // s after a pack fell until it stands again (out of everybody's sight; the elites as long as the boss: the hall stays open while it is fought)
  spots: [
    { kind: 'skeleton', at: [-86, -75], lv: 5, n: 3 }, // the adit: the dead miners
    { kind: 'skeleton', at: [-62, -80], lv: 5, n: 4 }, // the depot: the dead miners, and the raiders who came for its ore
    { kind: 'skeleton', at: [-50, -66], lv: 5, n: 4 },
    { kind: 'orc', at: [-30, -72], lv: 6, n: 4, lead: true },
    { kind: 'wispRed', at: [2, -82], lv: 6, n: 4 }, // the way to the gallery: the mine's gas burning
    { kind: 'kraken', at: [44, -88], lv: 6, n: 3 }, // the flooded gallery
    { kind: 'kraken', at: [62, -78], lv: 7, n: 3 },
    { kind: 'kraken', at: [82, -90], lv: 7, n: 3 },
    { kind: 'kraken', at: [104, -84], lv: 8, n: 4, lead: true, warden: true }, // the first elite: at the gallery's far end
    { kind: 'skeleton', at: [-45, -30], lv: 7, n: 4, way: [[-45, -30], [-45, 14]] }, // a patrol on the ramp
    { kind: 'orc', at: [-36, 32], lv: 7, n: 4 }, // the shaft's chamber
    { kind: 'orc', at: [-56, 36], lv: 8, n: 4 },
    { kind: 'yeti', at: [-50, 54], lv: 8, n: 3, lead: true },
    { kind: 'wispBlue', at: [-96, 33], lv: 8, n: 4 }, // the vein: lights among the crystals
    { kind: 'wispBlue', at: [-110, 30], lv: 9, n: 4 },
    { kind: 'orc', at: [-98, 55], lv: 9, n: 3 },
    { kind: 'skeleton', at: [-115, 52], lv: 9, n: 4, lead: true, warden: true }, // the second elite: in the vein's far corner
    { kind: 'yeti', at: [0, 46], lv: 9, n: 3 }, // the way to the hall
    { kind: 'yeti', at: [20, 46], lv: 9, n: 3 },
    { kind: 'orc', at: [44, 32], lv: 9, n: 3 }, // the boss's hall: its guards either side of the way in
    { kind: 'orc', at: [44, 60], lv: 9, n: 3 },
  ],

  // the boss: a leader (its guard, its blow on a circle, its rage: config/bestiary.js RAID), in the middle of its hall;
  // hp, dmg: × what a boss of a dungeon of its level has (GRADES[4])
  boss: { kind: 'yeti', at: [60, 46], lv: 10, name: 'Хозяин шахты', hp: 0.55, dmg: 0.42 },
};
