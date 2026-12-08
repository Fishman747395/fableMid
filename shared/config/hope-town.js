// Город Надежды, the neon city's centre (shared/hope-town.js lays it, client/hope-town-view.js draws it): a main
// street with shops, a square with the town hall, two cross streets and two back streets, blocks of houses of three
// to twelve storeys round their yards, lamps, benches, trees in beds, a bus stop, parked cars. Units: metres.
// The town's own frame: `a` along its main street (from the end nearer the road it is reached by), `b` across it.
// Its grid lies along the map's axes (a house is one box of the Sim's along them: island-places.js says why), so
// its main street runs along the axis nearest the yaw it is given.
export const HOPE_TOWN = {
  key: 'hope', // the place it is (W.sites, W.cities): the start's town
  name: 'Город Надежды',
  // Where it stands when the world does not say (no W.cities.hope): `r` m round its middle, its round `gap` m from
  // the edge of the road its place stands by, its main street from that road inwards
  fallback: { r: 96, gap: 8 },
  // its lot levelled at the mean height of the land under it (when the land there spans `most` m at most), meeting
  // the land over `fade` m past its round; `sample`: m between two heights read
  level: { most: 6, fade: 28, sample: 8 },
  // ---- the streets: half a carriageway (`road`) and a pavement's width (`walk`) of the main street, the cross
  // streets and the back streets; the cross streets' middles `cross` m along the main street from the town's middle,
  // the back streets' `back` m across it; `park`: m of the main street's carriageway on each side its parked cars take
  main: { road: 5.5, walk: 4 }, cross: { at: 40, road: 4, walk: 3 }, back: { at: 52, road: 3.5, walk: 2.5 }, park: 2.1,
  // ---- the square: `w` m along the main street, on its left, from the pavement in to the town hall; the hall `hw` m
  // wide, `hd` m deep, `hn` storeys, its tower `tw` m a side and `tn` storeys more; the elder stands `elder` m along
  // the main street from the hall's middle (beside the fountain, not behind it)
  square: { w: 48, hw: 28, hd: 10, hn: 3, tw: 6, tn: 2, elder: 10 },
  // ---- the houses: a row along each street a block faces, each house `w` m wide [least, most] and `d` m deep by
  // the street it faces; `alley`: m of a gap into the yard, after a house by `gaps`; `n`: storeys [least, most];
  // `storey`: m floor to floor; `roof`: m of parapet over a flat roof, a pitched roof's `pitch` m high; `edge`: m a
  // house keeps inside the town's round; `road`: m from any road of the map's
  house: { w: [11, 16], d: { main: 12, cross: 11, back: 10, out: 10 }, alley: 4, gaps: 0.25, least: 8, n: { main: [7, 12], cross: [5, 8], back: [4, 6], out: [3, 4] }, storey: 3.3, roof: 0.5, pitch: 3.2, edge: 2, road: 3 },
  // the share of houses that have a pitched roof, by the street they face (a house of two storeys mostly)
  pitched: { main: 0.15, cross: 0.35, back: 0.7, out: 0.8 },
  // ---- the park by the way in: its café, a pavilion `w` by `d` m of one storey, `off` m [along, across] from the
  // park's middle, `room` m of open lawn round it (no tree, no bench: the tests' house with room round it)
  pavilion: { w: 7, d: 7, off: [-4, 2], room: 10 },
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
