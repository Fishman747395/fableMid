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
  // a heavy one. By its place in the chain: its blow ×, its whole swing s, its reach ×, s it keeps the struck from
  // striking (a leader stands and strikes on). The heavy one throws them up (KNOCK, config/bestiary.js)
  chain: 0.55, dmgK: [1, 1.15, 1.9], casts: [0.42, 0.42, 0.56], reach: [1, 1, 1.25], stun: [0, 0, 0.8],
  // her step into a cut (close-in.js): a swing begun with a creature within the blow's reach and `far` m more, and
  // ±`wide` × the blow's arc of her aim, turns her to it and carries her to `keep` m from its edge by the share `by`
  // of the swing (by then the cut is let go: client/cut-curve.js), so that her blade is seen to meet it
  close: { far: 3, wide: 1.2, keep: 0.5, by: 0.4 },
};

// her plunge (aerial.js), every class's: her blow begun in the air as she falls (no faster up than `rise` m/s), `high`
// m or more over the floor, is a dive at `v` m/s down, keeping `keep` of her speed across; as she lands, all within
// `r` m (of their edge) on her level take her blade's blow × `dmg` (and are thrown up: KNOCK)
export const PLUNGE = { rise: 0, high: 1.2, v: 24, keep: 0.3, r: 3.2, dmg: 1.8 };

// the dash (Q): m/s for s, the way she goes (or looks, standing); s nothing hurts her from its start; s until the next
export const DASH = { speed: 24, time: 0.2, safe: 0.32, cd: 1.1 };

// the roll (Ctrl with A or D): m to her left or her right (across where the camera looks) in s; s nothing hurts her
// from its start (a way out of another player's shot, and of a creature's blow); s until the next
export const ROLL = { far: 4.5, time: 0.35, safe: 0.4, cd: 1.5 };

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
export const MASS = { sport: 1, sedan: 1.2, taxi: 1.2, police: 1.35, super: 1.05, truck: 2.3, armor: 3.2, bus: 6 };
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
    lime: { h: [16, 24], crown: 6 }, // (a real city's street linden: config/city-trees.js)
    palm: { h: [13, 19], crown: 4.5 },
    dead: { h: [12, 18], crown: 3.5 },
  },
  // What the forest wears in a land (the picture's alone: client/tree-wear.js; the Sim's forest tree is `gold`
  // everywhere). A land (config/worldgen.js LANDS' key): the looks its forest's trees are drawn with (client/trees.js
  // LOOK) and the share of each; a land with no line keeps the golden autumn forest, its floor and its air.
  // The first zone's forest is a summer one. Back to the golden forest everywhere: `wear: {}`.
  wear: {
    hope: [['lime', 5], ['oak', 3], ['birch', 2]],
    meadows: [['oak', 5], ['birch', 2], ['dead', 1]], // (the meadows' woods are older and barer than Hope's: towards МИД, darker)
    bay: [['pine', 4], ['birch', 3], ['lime', 3]],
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

// Where the game is played (shared/home.js): a real city of the map, 1:1 from OpenStreetMap (config/warsaw.js), not the
// old world's small towns. The game finds its places there by what they are, when the map is built.
export const HOME = {
  city: 'warsaw', // the real city's key (W.realCities)
  tower: 300, // m round the city's own safe place (its hub: the square one steps out to): the tallest house there is the tower she starts by, looking at it
  room: 3, // m round where she starts with no wall (and round each of the creatures' show)
  car: 5, // m from her to where her own car waits, by her side, its nose her way
  // The cars parked along its streets (on the pavement's edge, as Warsaw parks: a driver's lane stays free), of the
  // drivers' kinds and paints. kinds: the streets they stand in (OpenStreetMap's classes: no avenue, no footway);
  // step: m, a car stands this many m along its street, times a whole number (the page plants a street's tree every
  // 13 m from 6.5 m on: client/real-city-scene.js; a car stands between two); every: one car in this many steps;
  // off: m from the asphalt's edge to the car's middle; ends: m of a street's two ends left free (a corner).
  // Thousands stand about the city: only those within `near` m of her (a square) are cars of the game, and one she
  // has left `far` m behind is gone (traffic.js parkedLife); cell: m, the grid they are looked up in
  parked: { kinds: ['residential', 'living_street', 'unclassified', 'service'], step: 13, every: 3, off: 1.1, ends: 12, near: 420, far: 520, cell: 210 },
};

// The Defenders' headquarters in МИД (Mid-City), where the game begins (shared/hq.js): the tallest tower of the city's
// old middle; she comes into the world on the square before it (the old middle's park nearest to it), facing it.
// edge: m from the park's edge she stands (the dummies stand 6 m before her: on the lawn, off the street); near: m to
// the tower at most (right across the street); car: m from her to her own car, by her right side, at the kerb of the
// street between her and the tower; kerb: m from the street's edge to the car's middle; room: m of free ground round her
export const HQ = { name: 'Штаб Defenders', edge: 10, near: 70, car: 5, kerb: 2.6, room: 2, spawn: 'airfield' };
// spawn: where she comes into the world and rises after a fall: 'airfield' (by the show of every creature in a row, the
// owner's choice while the creatures are being looked at) or 'hq' (the Defenders' HQ in МИД)

// The lower floors of the real city's towers (shared/floors.js): OpenStreetMap draws a tower by its pieces, and where
// they do not reach the ground the tower hung in the air. A raised piece with nothing under it is carried down.
export const FLOORS = {
  min: 3, // m: a piece whose base is this high or more is a raised one (lower: a step, a plinth, it stands)
  gap: 1.5, // m: it rests on a house under it whose roof comes this near its base
  rest: 0.5, // the share of its footprint that must rest for it to stay where it is
  thin: 5, // m: a floating piece this thick or less is a slab (a skyway, a cornice, a canopy): left in the air
  step: 2, // m: the grid its footprint is looked under at (the houses' walls are cut on the same)
};

// What is dug under the land (shared/under.js): rooms, later the metro. cell: m of the grid a space is looked up in;
// below: m under a space's floor a point is still in it; roof: m over its ceiling (the earth over it: she is never put
// onto the street over a room, whatever pushes her up)
export const UNDER = { cell: 64, below: 2, roof: 8 };
// A real city's underground (shared/world/under-build.js, under-ways.js): level: m between two levels' floors; high: m
// to a ceiling; slab: m a ceiling is thick; wall: m a wall is; pass: m two floors side by side may differ and be one
// floor (a stair's end meets its level); roof: m over a ceiling a space holds at most, street: m it keeps under the street;
// use: m from an entrance's end (the street's or the foot's) F takes her through; clear: m an entrance's street end may move
export const UNDER_CITY = { level: 5, high: 3.6, slab: 0.4, wall: 0.3, pass: 0.9, roof: 3, street: 0.5, use: 2.2, clear: 8 };
// The metro's trains standing at the stations (world/under-build.js) and the rides in them (metro-ride.js):
// half: half a train's width (m), high: its height (m), slice: a piece of its body as a box (m; a train at a slant is
// its slices' boxes), stand: how far from its side she stands to board (m); board: how near its side F takes her in
// (m); ride: how long a ride to the next station lasts (s; the city's own trains take a minute or two: a game's ride is
// a short dark wait, not a trip to sit through); pit: how far its rails lie under the platform (m: its floor is then the
// platform's); island: at most how far apart two trains of a station are with one platform between them (m); posts:
// between the island platform's columns (m), post: half a column's side (m); side: a side platform's middle line past
// where she stands by its train (m); clear: the room a column keeps round it (m: from a pit's edge, a wall, a stair)
export const TRAIN = { half: 1.4, high: 3.5, slice: 2, stand: 0.6, board: 3, ride: 6, pit: 1, island: 16, posts: 9, post: 0.35, side: 1.2, clear: 2 };

// The game online (rivals.js; server/room.js; client/link.js). Every player has her own game on the server, stepped
// TICK by TICK by her keys; the page steps it at once by the same keys (prediction) and puts it right by what the
// server sends (reconciliation); the others it draws `behind` steps in the past, between two snapshots (interpolation).
export const NET = {
  snap: 3, // steps between two snapshots the server sends (20 a second)
  behind: 6, // steps the others are drawn in the past (100 ms: two snapshots, so that one may come late or be lost)
  // her keys waiting on the server: more than `most` steps of them and the oldest are dropped (she would lag further
  // and further behind her own hands); the page keeps about `aim` there, stepping by `k` faster for each step of keys
  // too few there (slower for each too many), by `most` at most
  queue: { most: 30, aim: 2 },
  pace: { k: 0.01, most: 0.05, ease: 0.1 }, // ease: the share of a new snapshot's word taken at once (a mean, not a jerk)
  // Her keys late: her game waits for them up to `hold` steps (it is not stepped by keys she never pressed: what the
  // page foresaw stays true), then takes them `catchUp` steps a step more than one until it has caught up with the
  // room's time. Later than that, she stands meanwhile (a hidden tab, a lost line) and her page is put right.
  hold: 6,
  catchUp: 1,
  // Her blows meet the others where her page drew them (it draws them in the past: `behind`, and her keys reach the
  // server later still): the server puts the others back to that moment for her steps, `rewind` steps at most (a page
  // further behind must aim ahead). So she hits what she saw, and what her page foresaw comes true.
  rewind: 20,
  // The creatures online are the room's, one world for everybody (shared/herd.js). She is sent, and her blows meet,
  // those within `sight` m of her (under MON.wake less a pack's spread and stroll: what she is sent lives), and of
  // those only what has changed since her last snapshot (a pack standing at home costs nothing)
  sight: 100,
  // The other players are hers the same way: she is sent them, and they are bodies in her game (their cars cars of it),
  // within `peers` m of her (over her longest arrow: CLASSES, 70); one sent stays hers until she is `peers + keep` m
  // away (one walking to and fro at the edge is not sent whole again and again). So a crowd in one town costs what a
  // crowd costs, and the room's players spread over the island cost each other nothing; how many are in the room
  // goes as a number (`n`).
  peers: 150,
  keep: 30,
  players: 16, // in the room at most
  entry: 1, // m between two players as they come into the world (over two bodies' radii): where one stands, the next comes in this far from her (server/room.js)
  classes: /** @type {const} */ (['archer']), // the classes of a game online: the others' blows do not know players yet
  size: 4096, // bytes: a message from a page is no longer
  rate: 120, // messages a second from a page at most (it sends one a step and a ping: 61); more, and it is shut out
  backlog: 1 << 20, // bytes waiting to go to a page that does not take them; more, and it is shut out
  // A slow line, or a page behind, is not shut out: her snapshots are skipped meanwhile (a snapshot carries all that
  // changed since the last she was sent: none is missed). She is sent the next only when what was sent has gone
  // (`slack` bytes waiting on her socket at most) and no more of them are in her line (sent, and her keys do not say
  // she has had them yet) than it has carried in her line's time there and back and `window` steps more: as many as
  // she has had in the last `span` steps, a share of them. So a line that carries less than 20 snapshots a second
  // holds no more than it carries in that time (sent all, they would wait in it, and come later and later). Her
  // line's time there and back is the least of the last `probes` snapshots sent into an empty line (none waited
  // before it): one is let empty for that as she comes in, and again when it is full and the last was `reprobe` steps ago
  slack: 64 << 10,
  window: 12,
  span: 60,
  probes: 5,
  reprobe: 300,
  owe: 40,
  perIp: 4, // pages from one address at once at most
  quiet: 10, // s: a page that has said nothing this long is gone
  idle: 3600, // s: a player who has pressed nothing this long gives her place in the room up (an hour: AFK is allowed, a forgotten tab is not)
  away: 86400, // s: her auto-battle on and her page hidden or gone, the room plays her this long at most (server/away.js; the owner: 24 h), then lets her go
  ping: 1, // s between two pings of the page (the time there and back)
  pingEase: 0.25, // the share of a new ping taken into the one shown (a mean of the last few: one late packet is no jump)
};

// A blow from one player to another (rivals.js): the share `dmg` of what it deals a creature (a creature's health is
// made for a chain of blows; hers is 500: a plain arrow takes ~5% of it, the aimed shot a quarter).
// Her PvP switch (P, online only; rivals.js stepPvp): off as she comes in, and then no player hurts her, nor she one;
// a blow between two players lands only if both have it on. On at once; off only `off` s after P (P again: it stays
// on), and a blow between her and a player in that time begins the wait anew: so P is no way out of a fight.
export const PVP = { dmg: 0.6, off: 10 };

// Her car (shared/garage.js): C calls it to her side, alone (the car that waited for her at the start) and online
// (made the first time). type: the kind of the one made online (a key of CARS and MASS); wait: s between two calls; gap: m between her and its side; colors: the paint of a player's car, by her number in turn (0xRRGGBB).
// The others' cars are in her game where they should be by now: as the newest snapshot has each, rolled on by its
// speed to the room's step her keys are stepped at, `lead` steps at most (a page further behind has them late).
// One of them that took a blow from hers is her game's own to move for `hold` steps (the two cars part by the
// crash's own rules; over `lead`: by then the snapshot she has of it is past the blow in its owner's game), then
// it is again where its owner's game has it.
export const RIDE = { type: 'sport', wait: 5, gap: 0.6, lead: 30, hold: 36, colors: [0xd93025, 0x1a73e8, 0xf9ab00, 0x1e8e3e, 0x9334e6, 0xe8710a, 0x12b5cb, 0xd01884] };

// The day's clock (shared/daytime.js): the hour comes from a count of steps both ends share (online the room's, alone
// the Sim's own), never from a clock, so every player in a room sees the same hour.
//   cycle: s of steps a whole day takes (24 min); day: the share of it from `dawn` to `dusk` (the night, the rest, is
//   shorter: 0.72 gives the day ~17 min and the night ~7); dawn, dusk: h; start: h at step 0 (alone: as the game
//   begins; online: as the room is made); 15.3 is the hour the looks of the picture stood at before the day went round
// loop: the game never comes to the morning (the owner: «циклируем ночь», «день от 15:30 до 20:30, примерно 1/5 всего
// геймплея»; shared/daytime.js): the clock goes from `day`'s afternoon to its evening in the share `share` of the time,
// through the night at its own pace to `to`, and back; null: the whole day goes round from `start`
export const DAYTIME = { cycle: 1440, day: 0.72, dawn: 5.5, dusk: 21, start: 15.3, loop: /** @type {{day:[number, number], to:number, share:number} | null} */ ({ day: [15.5, 20.5], to: 5, share: 0.2 }) };

// Parkour (shared/parkour.js): what she vaults, mantles, hangs from. A ledge is the top edge of a box of the map that
// has a top; what she can reach of it is all here (the owner's choice: any such box counts, a house's wall has no top).
// Heights are m over her feet. With JUMP as it is (a jump lifts her feet ~1.9 m) a plain jump reaches a top up to
// ~3.8 m over the floor, her second jump ~5.1 m; from the ground her hands reach `mantle.hi`.
export const PARKOUR = {
  on: false, // is the parkour in the game? Off: no move, no landing roll, no course (shared/island-course.js); its code waits for real clips of her moves (tools/parkour-test.js turns it on)
  hands: 1.85, // m over her feet: where her hands hold the ledge she hangs from
  over: 0.1, under: 0.3, // m: in the air she catches a ledge whose top is from `under` below her hands' height to `over` above it
  near: 0.35, // m from her body to a ledge's face: within it she catches it, or mantles it at a jump
  edge: 0.15, // m from her middle to each hand: both must find the ledge
  level: 0.15, // m: two tops no further apart in height are one ledge (a wall of several boxes)
  face: 0.5, // the cosine: she goes into a face (or along it, hanging) if her way is at least this much its
  fall: 14, // m/s: falling faster she catches nothing
  gap: 0.05, in: 0.1, // m: between her body and the face she hangs on; from the edge to where she stands once up
  // a vault, at a run: over a thing no higher than `hi` and no deeper than `deep`, found `near` m ahead of her body, at
  // `speed` m/s at least (her own, if more); she lands `past` m beyond it, her feet `clear` m over its top on the way;
  // the floor beyond may be `drop` m lower at most
  vault: { hi: 1.25, deep: 1.3, speed: 7, near: 0.5, past: 0.25, clear: 0.15, drop: 1.5 },
  // a mantle: a top up to `hi` over her feet, at a jump from the ground; it takes time[0] s and time[1] s more a metre
  // of rise; `to`: the share of it in which she comes to the face, `up`: the share at which she is up and goes in over the edge
  mantle: { hi: 2.2, time: [0.2, 0.22], to: 0.25, up: 0.7 },
  // a hang: `wait` s on the ledge before the key into the wall pulls her up; `off`: the cosine of the key's way to the
  // wall's that pulls her up or lets her go; `shimmy` m/s along the ledge
  hang: { wait: 0.15, off: 0.7, shimmy: 1.3 },
  // a leap from a hang to another ledge: one `min`..`up` m higher, or one beside whose end is within `side` m (looked
  // for every `pace` m) and whose top is within `dy` m of hers; its face up to `deep` m nearer or further than hers;
  // it takes `time` s, her feet `arc` m higher in the middle
  leap: { min: 0.3, up: 1.7, side: 2.6, pace: 0.2, dy: 0.6, deep: 0.7, time: 0.35, arc: 0.25 },
  off: { v: 5, up: 7 }, // m/s: a jump off the wall, away from it and up
  // the landing roll: landing at `v` m/s or faster (a fall of ~2.7 m) while going `speed` m/s or faster, she rolls
  // `far` m on in ROLL.time
  roll: { v: 11, far: 3, speed: 2 },
};
