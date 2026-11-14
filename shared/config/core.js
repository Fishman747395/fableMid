// The numbers of the game's own Sim (the Fable core's): the step, her on foot, the blade, the wheel, a car's weight, the
// drivers of the street. Units: metres, seconds, radians, m/s, m/s².
// A car's own numbers are in ./vehicles.js: its type (CARS), its feel (CORE_CAR), a blow (CORE_CRASH), a slope (SLOPE).
// Not gathered by ../config.js: that file still carries the old game's numbers of the same names (JUMP, HERO) for the
// parts of it that are copied and not rewritten yet. The Sim's code imports this file by its own name.

export const TICK = 1 / 60; // s: one step of the simulation (the page draws between two steps)

export const HERO = {
  r: 0.4, // m: her body's radius
  walk: 5.5, run: 10, // m/s
  step: 0.5, // m: a rise higher than this is a wall to her (the side of a ramp, a ledge), lower she steps onto (a kerb)
  acc: 50, airAcc: 10, // m/s² of picking up speed: on the ground, in the air
  turn: 14, // rad/s: how fast she turns to where she goes
  h: 1.8, // m: her height
  deck: 0.3, // m: standing this much over the ground she stands on a deck or a thing, not on the land (its slope is not hers)
};

// the jump: apex v²/2g ≈ 2 m, ~0.85 s in the air; again: in the air she may jump once more (v m/s up from where she
// is: apex 1.3 m more), so she can leap over a creature or out of its blow
// snap: walking down, her feet follow a floor this much lower; more is a fall (the lip of a ramp, the edge of a roof)
// fall: m/s, the fastest she falls
export const JUMP = { v: 9.4, again: 7.5, g: 22, cd: 0.15, snap: 0.45, fall: 55 }; // take-off m/s, gravity m/s², s on the ground before the next one

// the blade (LMB): a cut in front of her
export const SLASH = {
  cast: 0.42, // s: the whole swing
  at: 0.55, // the blow lands at this share of the swing
  cd: 0.7, // s from one swing's start to the next
  range: 3.4, arc: 1.05, // everything within range m and ±arc rad of where she looks
  dmg: 64,
  move: 0.3, // she moves at this share of her speed while swinging
  // the chain: a swing begun within `chain` s of when the last one could be followed is the next of three, the third
  // a heavy one. By its place in the chain: its blow ×, its whole swing s, its reach ×, m it shoves the struck back
  // and s it keeps them from striking (a leader stands and strikes on)
  chain: 0.55, dmgK: [1, 1.15, 1.9], casts: [0.42, 0.42, 0.56], reach: [1, 1, 1.25], shove: [0, 0, 3.5], stun: [0, 0, 0.8],
};

// the dash (Q): m/s for s, the way she goes (or looks, standing); s nothing hurts her from its start; s until the next
export const DASH = { speed: 24, time: 0.2, safe: 0.32, cd: 1.1 };

// her mana: the most, and what comes back a second
export const MANA = { max: 100, regen: 7 };

// Her spells (spells.js). mp: what it costs; cd: s until it can be cast again; dmg: × her blade's blow.
export const SPELLS = {
  // the lunge (the right button): she flies `far` m along her aim in `time` s, unhurt, and cuts everything within `wide` m of her way
  lunge: { mp: 25, cd: 5, far: 9, time: 0.22, wide: 1.7, dmg: 2.2 },
  // the storm (E): for `time` s her blade goes round: every `every` s all within r m take a blow; she walks as she likes
  storm: { mp: 35, cd: 9, time: 1.2, every: 0.3, r: 4, dmg: 0.8 },
  // the phantom rush (R): up to `hits` blows, one every `every` s, each on a creature within r m: she is by it at once, unhurt all the while
  phantom: { mp: 60, cd: 22, r: 13, hits: 6, every: 0.13, dmg: 1.6 },
};

// a training dummy by the start: radius m, strength (3 cuts), s it shows a hit, s it lies
// at: where the three stand from the start, [m to her right, m ahead]
export const DUMMY = { r: 0.35, hp: 190, flash: 0.18, respawn: 4, at: [[5, 6], [7.5, 6], [10, 6]] };

// the wheel: F takes the nearest car from enterR m, slower than exitSpeed m/s (and lets her out only that slow);
// doorGap: m between the car's side and her when she gets out; level: m of height between her and a car she can reach,
// or a place she can get out to (a car under the bridge she stands on is not near her)
export const SEAT = { enterR: 3.2, exitSpeed: 5, doorGap: 0.35, level: 1.2 };

// a car's weight by its type (a sport car is 1): in a crash each takes of the push and of the blow by 1 / its weight
export const MASS = { sport: 1, sedan: 1.2, taxi: 1.2, police: 1.35, super: 1.05, truck: 2.3, armor: 3.2 };
// over: m of height between two cars from which they do not touch (one flies over the other, or drives on the bridge above it)
// reach: m between two cars' middles: further apart they cannot touch (the longest car, and a little)
// near: m round her on foot: the cars nearer than this are the ones she can bump into
export const CRASH = { over: 1.4, reach: 6, near: 8 };

// The drivers of the street (traffic.js). They keep to the right.
export const DRIVERS = {
  // how many drive round her: on the open road, in a city, in the whole world at most
  perHero: 7, perCity: 15, max: 70,
  near: [140, 300], // m from her: a new one appears on a road this far away (out of sight)
  far: 430, // m from her: further than this it is gone
  every: 0.5, // s between two looks at who is to go and who is to come
  apart: 14, // m from every other car where a new one appears
  speed: { city: 13, road: 21, mount: 11, motorway: 29 }, // m/s along a street, a road, the mountain's serpentine, a motorway
  start: 0.6, // a new one rolls at this share of its road's speed
  types: ['sedan', 'sedan', 'taxi', 'truck', 'sport', 'sedan', 'taxi'], // (as often as listed)
  patrol: 0.12, // this share of them are police patrols: a crime in their sight, and they are after her at once
  colors: [0x3c6e9e, 0xa83232, 0x2e9e5b, 0xeeeeee, 0x555c66, 0x8a3fd1, 0xd8d0c0, 0x1b1b1b, 0x9c6b3a],
  lane: 3, edge: 1.2, // m from a road's middle line to the middle of its lane; m kept from the road's edge on a narrow one
  look: 8, steer: 2, // m ahead on its lane it steers at; how hard (full lock at 1 / steer rad off)
  gas: 0.6, // the pedal it pulls away with (the player's is 1)
  brake: 4, // m/s²: the braking it plans its stops by
  bend: 4, // m/s²: the pull across it in a bend it plans its speed by (its tyres hold 14 and more)
  turn: 0.3, // at a crossing it leaves its road for the other this often (at its road's end: always)
  // A junction takes one car at a time. m from the edge of its widest road (roads.js Junction.r): where a driver
  // asks for it; where its middle waits for it, short of that edge; how far past that edge, the junction behind it,
  // it has left it. giveUp: s at the line after which it goes anyway (two that wait for each other would wait for ever)
  reserve: 15, stopLine: 3.5, clear: 3, giveUp: 6,
  gap: 3, side: 2.14, // m it stops behind a thing; a thing nearer than this to its lane's line is in its way
  room: 9, // m it stops behind a car nobody drives: the room it needs to steer round it
  hero: 1.6, // m: she is in its way this near to its lane's line
  patience: 3, passFor: 4, // s behind a standing car before it goes round it; s it then keeps to the middle of the road
  jam: 10, // s behind a car that stands though somebody drives it, before it goes round that one too (two that block each other)
  stuck: 2, backFor: 1.3, // s not moving with nothing in its way before it backs up; s it backs up
  flip: 4, // s between two turns back of a driver that is after a place behind it (the police)
};

// The police (police.js): the stars of a wanted hero, the cars that come for her, the end of a chase.
export const POLICE = {
  maxStars: 5,
  // crimes: [the stars one adds, the least it leaves]. jack: a car of the street taken from its driver; ram: a police car rammed
  crime: { jack: [1, 1], ram: [1, 1] },
  ramFrom: 8, ramEvery: 4, // m/s: a blow to a police car at least this hard is a ram; s: no more than one ram is counted in this long
  lose: [0, 12, 16, 22, 30, 40], // s out of every police car's sight after which the stars are gone, by the stars
  seeR: 85, // m: a police car sees her this near
  cars: [0, 1, 2, 3, 4, 5], // police cars after her, by the stars
  spawnR: [150, 230], every: 1, // m from her: a police car comes on a road this far away; s between two looks at whether one more is due
  color: 0x1b1b1b, // a police car's paint
  speed: 38, // m/s: how fast a police car chases along the roads
  // near her and with nothing between them a police car leaves the road and goes straight at her: from `near` m, at
  // where she will be in `lead` s, `over` m/s faster than she goes (`least` at least); steer: how hard it turns to that point
  near: 60, lead: 0.6, over: 6, least: 18, steer: 2.4,
  // the arrest: slower than bustSpeed m/s with a police car within bustR m for `bust` s, she is taken to the station
  bustR: 7, bustSpeed: 2, bust: 3,
  doorstep: 4, // m in front of the station's door: where she stands after an arrest
};

// The forest (forest.js): tall trees over the map's forest land, this game's own layer over the copied map. Its trunks
// are walls to her and to a car; a creature goes through them, as through every trunk and post.
export const FOREST = {
  step: 5, // m: the trees stand about the points of a grid of this step
  jitter: 1.6, // m: each is moved off its point by at most this, each way: two trunks' middles are never nearer than step - 2·jitter
  fill: 0.92, thin: 0.12, // the share of the grid's points that carry a tree: deep in the forest, and at its very edge
  deep: 0.35, // the forest is at its deepest where its share of the land (W.biomeW) is this much over one half
  r: [0.22, 0.42], // m: a trunk's radius at the ground, the least and the most
  h: [20, 31], // m: a tree's height
  road: 3, // m from a road's edge to a trunk's bark: a car's width and a little more
  room: 1.6, // m from a trunk's middle to anything solid of the map (a house, a pole, the map's own tree or rock): she passes between
  camp: 14, river: 6, car: 5, pond: 3, // m kept clear: round a camp's fire, from a river's bank, round a car that stands about the map, from a pond's water
  slope: 0.7, // no tree on ground steeper than this (rise over run)
  bush: 2, // the map's own short trees give way to bushes under the tall ones: all of them where the forest's depth times this is 1
  bucket: 16, // m: the squares the trunks are kept in for the collisions (a cell of the map's own plants is 64 m: too many to look through)
  keep: 3000, // cells of 64 m remembered at most; more, and all are forgotten and made again when asked for
};

// The trees of the map (trees.js): every tree of every source is one kind of thing, and a tall one. A tree keeps the
// trunk's wall its source gave it; these numbers are its height and the room its crown may take.
export const TREES = {
  // a kind: h: m, its height, the least and the most; crown: m from its trunk to the edge of its crown, at most
  // (gold: the forest's own autumn trees: forest.js gives them their sizes, FOREST.h)
  kinds: {
    gold: { h: [20, 31], crown: 5 },
    oak: { h: [18, 28], crown: 7 },
    pine: { h: [20, 30], crown: 4.2 },
    birch: { h: [16, 25], crown: 4.5 },
    palm: { h: [13, 19], crown: 4.5 },
    dead: { h: [12, 18], crown: 3.5 },
  },
  least: 12, // m: no tree is lower than this, whatever its place
  // a crown does not cut into a house: it reaches no nearer than `wall` m to the nearest wall (looked for up to
  // `room` m away), and is never slimmer than `slim` m; a tree with a crown that slim is `low` of its kind's height;
  // under: a wall no higher than this over the ground is under every crown
  room: 9, wall: 0.5, slim: 1.6, low: 0.7, under: 5,
  kerb: 0.5, // m: a city's street trees stand beside the street where the map put them, their bark at least this far from its edge
  deck: 8, // m: a tree of the map this near to a bridge's deck (or under it) stays the map's own short tree: a tall one would stand through the road
  trunk: 0.3, // m: a trunk's radius at the ground, of a tree handed over with no size of its own (times its `s`)
  keep: 3000, // cells of 64 m remembered at most; more, and all are forgotten and made again when asked for
};
