// Город Надежды, the neon city's centre (shared/hope-town.js lays it, client/hope-town-view.js draws it): a main
// street with shops, a square with the town hall, cross streets and back streets, blocks of houses of three
// to fifteen storeys round their yards (the tall ones of the main street stand over the wall: seen from the Tract), lamps, benches, trees in beds, a bus stop, parked cars. Units: metres.
// The town's own frame: `a` along its main street (from the end nearer the road it is reached by), `b` across it.
// Its grid lies along the map's axes (a house is one box of the Sim's along them: island-places.js says why), so
// its main street runs along the axis nearest the yaw it is given. The town is walled (HOPE_WALL below): one gate, where
// the Tract comes in; a court of the portals to the other worlds inside it, by the gate.
export const HOPE_TOWN = {
  key: 'hope', // the place it is (W.sites, W.cities): the start's town
  name: 'Город Надежды',
  round: 180, // m: the town's own round on the island (the plan's place of it is the old village's, smaller: island.js)
  // Where it stands when the world does not say (no W.cities.hope): `r` m round its middle, its round `gap` m from
  // the edge of the road its place stands by, its main street from that road inwards
  fallback: { r: 96, gap: 8 },
  // its lot levelled at the mean height of the land under it (when the land there spans `most` m at most), meeting
  // the land over `fade` m past its round; `sample`: m between two heights read
  level: { most: 6, fade: 28, sample: 8 },
  // ---- the streets: half a carriageway (`road`) and a pavement's width (`walk`) of the main street, the cross
  // streets and the back streets; the cross streets' middles `cross` m along the main street from the town's middle,
  // the back streets' `back` m across it; `park`: m of the main street's carriageway on each side its parked cars take
  // (`at`: one such street each side of the town's middle at each of these)
  main: { road: 5.5, walk: 4 }, cross: { at: [40, 110], road: 4, walk: 3 }, back: { at: [52, 118], road: 3.5, walk: 2.5 }, park: 2.1,
  // ---- the square: `w` m along the main street, on its left, from the pavement in to the town hall; the hall `hw` m
  // wide, `hd` m deep, `hn` storeys, its tower `tw` m a side and `tn` storeys more; the elder stands `elder` m along
  // the main street from the hall's middle (beside the fountain, not behind it)
  square: { w: 48, hw: 28, hd: 10, hn: 3, tw: 6, tn: 2, elder: 10 },
  // ---- the houses: a row along each street a block faces, each house `w` m wide [least, most] and `d` m deep by
  // the street it faces; `alley`: m of a gap into the yard, after a house by `gaps`; `n`: storeys [least, most];
  // `storey`: m floor to floor; `roof`: m of parapet over a flat roof, a pitched roof's `pitch` m high; `edge`: m a
  // house keeps inside the town's round; `road`: m from any road of the map's
  house: { w: [11, 16], d: { main: 12, cross: 11, back: 10, out: 10 }, alley: 4, gaps: 0.25, least: 8, n: { main: [9, 15], cross: [6, 9], back: [4, 6], out: [3, 4] }, storey: 3.3, roof: 0.5, pitch: 3.2, edge: 2, road: 3 },
  // the share of houses that have a pitched roof, by the street they face (a house of two storeys mostly)
  pitched: { main: 0.15, cross: 0.35, back: 0.7, out: 0.8 },
  // ---- the park by the way in: its café, a pavilion `w` by `d` m of one storey, `off` m [along, across] from the
  // park's middle, `room` m of open lawn round it (no tree, no bench: the tests' house with room round it)
  pavilion: { w: 7, d: 7, off: [-4, 2], room: 10 },
  // ---- the court of the portals (shared/map-ways.js islandWays): the block by the way in on the square's side, paved,
  // between the gate's road and the main street; the rings' line `in` m in from the main street's building line, its
  // middle `along` m from the block's end nearer the town's middle; no house on it. The park is across the main street
  court: { in: 8, along: 37 },
  // ---- what stands in the streets: a lamp every `lamp` m along a pavement, `kerb` m from its kerb; a tree in its
  // bed every `tree` m between them (its bed `bed` m a side); a bench by every other tree; the bus stop on the
  // main street; `keep`: m off where the game begins and where her car waits; `road`: m off the surface of a road of
  // the map (one that crosses the town) that none of them stands nearer
  lamp: 18, kerb: 0.6, tree: 18, bed: 1.6, keep: 12, road: 1,
  rise: 5, // m round where one who fell by the town rises (on its square) that nothing stands in
  // ---- the neon streets' small things, each a small wall of the Sim `h` m high: a bin halfway between two lamps of
  // the main street and the back streets (`r` m round); in an alley (a gap of `alley` m [least, most] between two
  // houses of a row) a row of `n` vending machines against one house's side, `in` m in from the building line, each
  // `w` m wide and `d` m deep, and a dumpster against the other's, `in` m in, `w` by `d` m. Off the pavements: the
  // townsfolk's rounds keep their line
  bin: { r: 0.3, h: 0.95 },
  alley: [3, 6],
  vending: { n: 2, w: 1, d: 0.8, h: 1.9, in: 0.3 },
  dumpster: { w: 1.9, d: 1.1, h: 1.25, in: 2.8 },
  // ---- the parked cars: at the main street's kerbs, its places `every` m apart, `most` of them taken (a car is some
  // ten draws of the video card with its shadow); `walk`: m off the line where a townsfolk's round crosses the main
  // street that no car stands nearer (half a car, and room for her); `road`: m off a road of the map's surface; their kinds and paints, in turn
  cars: { every: 7, most: 5, walk: 4, road: 3, types: ['sedan', 'taxi', 'sedan', 'sport', 'truck'], colors: [0x8a8f98, 0x2f6fb0, 0xd9d4c7, 0x7a3b2e, 0x3d4a3a, 0xb8862e, 0x1d1f24] },
};

// The town's wall (shared/hope-wall.js; drawn by client/hope-wall-view.js): a ring of `sides` straight stretches round
// the town, its corners `gap` m past the town's round, `t` m thick and `h` m high (a wall of the Sim of any height: nobody
// climbs it, no creature walks through it), a round tower `tower.r` m at each corner, `tower.h` m high, a pylon every
// `pylon` m of a stretch (the picture's; it stands `out` m out of the wall's face). One gate, where the road of the
// map that comes into the town (the Tract) crosses the ring, square to that road: an open way `gate.w` m wide and
// `gate.h` m high under its arch, a pylon `gate.tower` m a side and `gate.top` m high each side of it.
// `keep`: m past the town's round that everything laid by rule keeps off (a hamlet's lot, a camp, a tree).
// `slice`: m: a stretch askew to the map's axes is a row of boxes at most this far out of its true face.
export const HOPE_WALL = {
  sides: 16, gap: 22, t: 5, h: 16, slice: 0.12, keep: 32,
  // the roads (island-ways.js walled): `way`: the one that comes in through the gate; every other way that came into the
  // town begins on the round `road` m past the town's own, and the ring road `ring` leads to it along that round from
  // where the gate's way crosses it
  way: 'tract', road: 56, ring: { id: 'hope-ring', name: 'Объездная', kind: 'tract' },
  tower: { r: 6.5, h: 20 }, pylon: 26, out: 1.6,
  gate: { w: 14, h: 10.5, tower: 13, top: 27, deep: 9 },
  // ---- before the gate, outside (in the gate's own frame: m to the right of one who looks out of the gate, m out from
  // the wall's outer face): the checkpoint's two booths (`w` by `d` m, `h` high), concrete barriers along the
  // shoulders (each `len` m long: a low wall), the lamps of the last stretch of the road
  // (the ring road leaves the Tract to the left of one who looks out, some 38 m out: nothing stands in its mouth)
  booths: { at: [[-12.5, 19], [12.5, 23]], w: 4.2, d: 6, h: 3.4 },
  barriers: { at: [[-6.6, 13], [6.6, 13], [-6.6, 27], [6.6, 33], [6.8, 45], [-7, 52], [7, 57], [-7.2, 64]], len: 3, w: 0.8, h: 0.95 },
  lamps: { at: [[-8.4, 5], [8.4, 5], [-8.4, 24], [8.4, 28], [8.6, 51], [-9, 58], [9, 74], [-9.2, 80]], h: 7.5 },
  // the gate's defenders' posts (their fight: config/hope-guards.js): each of a class; `up`: m over the ground, on a
  // ledge of a gate pylon
  posts: [
    { cls: 'warlock', at: [-9, 7] }, { cls: 'healer', at: [9, 7] }, { cls: 'blade', at: [-9.6, 28] }, { cls: 'assassin', at: [9.6, 14.5] },
    { cls: 'archer', at: [-13.5, 5.3], up: 9 }, { cls: 'archer', at: [13.5, 5.3], up: 9 },
  ],
};
