// The numbers of the first zone's dress (ROADMAP B5; tools/worldgen/ZONE1-TASK.md): the buildings of the places, the
// things a kit is made of, the kits and where they are laid, the ground they wear, and what grows round her feet.
// The Sim's side: shared/island-places.js (a place's houses), shared/island-kits.js (the kits, their walls),
// shared/island-flora.js (the near layer). The page's: client/island-kits.js, island-dress.js, island-flora.js.
// The models: tools/blender/zone-kit.py (assets/models/zone/). Units: metres, radians, shares of 1.

// The buildings (Quaternius' Medieval Village MegaKit, assembled by tools/blender/houses.py; the page wears them as
// tools/blender/zone-kit.py packs them: looking along +z). A building: walls: its walls' boxes [x0, z0, x1, z1] in its
// own frame (its door's side towards +z; assets/models/house/houses.json has the same, turned half round: its doors
// look along -z); top: m: its walls' height; high: its roof's top; door: [x, z] of its door's middle on its wall;
// chimney: [x, y, z] where its smoke rises (none: it has no hearth).
export const HOUSES = {
  cottage: { walls: [[-3, -2, 3, 2]], top: 3, high: 7.55, door: [0, 2], chimney: [1.67, 7.5, -0.79] },
  farmhouse: { walls: [[-4, -3, 4, 3]], top: 6, high: 11.88, door: [-1, 3], chimney: [-2.44, 11.8, -0.95] },
  townhouse: { walls: [[-2, -3, 2, 3]], top: 6, high: 11.18, door: [1, 3], chimney: [-1.14, 11.1, -1.85] },
  barn: { walls: [[-3, -5, 3, 5]], top: 4, high: 6.48, door: [0, 5] },
  corner: { walls: [[-3, 0, 3, 4], [-1, -4, 3, 0]], top: 6, high: 11.18, door: [0, 4], chimney: [-2.04, 11.1, 2.75] },
  tower: { walls: [[-2, -2, 2, 2]], top: 12, high: 18.74, door: [-1, 2] },
};

export const KITS = {
  seed: 0x6b175, // the kits' own stream of numbers (rng(seed ^ this ^ a kit's own number)): nothing else of the game draws from it
  lands: ['hope', 'meadows', 'woods'], // the lands that are dressed (the south coast and the forest by its lake: levels 5 - 30)
  cell: 192, // m: the squares the kits' things are kept in (the page draws a square's things together)
  // A place's houses (island-places.js): by the place's kind, what stands round its square. ring: m from the lot's
  // middle to the first houses' doors; rows: so many rings of houses, `row` m apart; arc: rad: the houses stand round
  // this much of the square (it is open to the road); kinds: [a building, how likely]; hall: the place's big house,
  // across the square from the road, with `yard` m of open ground on every side of it; s: a house is this much bigger
  // than its model [least, most]; step: rad: the places along a ring tried for a house. (How far two houses' walls
  // are apart, and a house from a road: ISLE.sites.gap, other.)
  sites: {
    start: { ring: 11, rows: 2, row: 13, arc: 4.5, hall: 'farmhouse', yard: 9.5, kinds: [['cottage', 4], ['farmhouse', 2], ['townhouse', 1], ['barn', 1]] },
    hub: { ring: 15, rows: 2, row: 13, arc: 4.6, hall: 'tower', yard: 3, kinds: [['townhouse', 4], ['corner', 3], ['farmhouse', 1], ['cottage', 1]] },
    town: { ring: 12.5, rows: 2, row: 12.5, arc: 4.5, hall: 'corner', yard: 3, kinds: [['townhouse', 3], ['corner', 2], ['cottage', 2], ['farmhouse', 1]] },
    village: { ring: 10.5, rows: 2, row: 12, arc: 4.3, hall: 'farmhouse', yard: 3, kinds: [['cottage', 4], ['barn', 1], ['farmhouse', 1]] },
    camp: { ring: 9.5, rows: 1, row: 10, arc: 3.6, hall: 'tower', yard: 3, kinds: [['barn', 2], ['cottage', 1]] },
    s: [1.0, 1.16], step: 0.09,
  },
  // The things a kit is made of. A kind: w: [half its width, half its depth] m at size 1: its wall's box (none: a
  // body goes through it); top: m: its wall is this high (a body higher than that passes over it, she may stand on
  // it; none, and for every small thing: a wall of any height); small: its wall stops her and a car, not a creature nor a spell (a post: a crowd
  // wedges itself between a post and a house); sq: its wall is that square whatever way it is turned (else it is turned
  // by quarters only: a wall askew would be a row of small boxes); slope: m a metre: the steepest land it stands on
  // (0.3 if none); house: it is a building of HOUSES (its walls are that building's); own: its model is a file of its
  // own with its own picture (assets/models/zone/<kind>.glb; `prop`: assets/models/prop/<kind>.glb); code: its shape
  // is made by code with the kit (client/zone-shapes.js: a plain shape no picture would make better).
  things: {
    cottage: { house: true, slope: 0.16 }, farmhouse: { house: true, slope: 0.14 }, townhouse: { house: true, slope: 0.16 }, barn: { house: true, slope: 0.14 },
    corner: { house: true, slope: 0.14 }, tower: { house: true, slope: 0.2 },
    fence: { w: [1.03, 0.12], top: 0.95, small: true }, 'fence-ext': { w: [1.03, 0.12], top: 0.95, small: true },
    wagon: { w: [0.95, 1.95], top: 1.3 }, crate: { w: [0.54, 0.54], top: 1.06, small: true, sq: true },
    barrel: { w: [0.34, 0.34], top: 0.9, small: true, sq: true }, 'barrel-apples': { w: [0.34, 0.34], top: 0.9, small: true, sq: true },
    bench: { w: [1.39, 0.27], top: 0.53, small: true }, stall: { w: [0.92, 0.47], small: true }, 'stall-cart': { w: [1.5, 0.53], small: true },
    table: { w: [1.42, 0.55], top: 0.81, small: true }, bag: {}, bucket: {}, 'crate-farm': {}, 'crate-apples': {}, 'crate-carrots': {},
    cauldron: { w: [0.45, 0.45], top: 0.82, small: true, sq: true }, chest: { w: [0.6, 0.4], top: 0.75, small: true, sq: true },
    weapons: { w: [0.6, 0.6], top: 1.1, small: true, sq: true }, shield: {}, dummy: { w: [0.25, 0.25], small: true, sq: true },
    anvil: { w: [0.4, 0.4], top: 1.07, small: true, sq: true }, workbench: { w: [1.01, 0.51], top: 0.89, small: true },
    vase: {}, pot: {}, rope: {}, banner: { w: [0.1, 0.1], small: true, sq: true },
    haystack: { w: [1.4, 1.4], top: 2.5, sq: true }, 'hay-bale': { w: [0.55, 0.55], top: 1.05, small: true, sq: true },
    well: { w: [1.05, 1.05], sq: true }, signpost: { w: [0.1, 0.1], small: true, sq: true }, 'lamp-post': { w: [0.1, 0.1], small: true, sq: true },
    campfire: {}, stakes: { w: [0.5, 0.5], small: true, sq: true }, bones: {}, cairn: { w: [0.5, 0.5], top: 1.3, small: true, sq: true },
    menhir: { w: [0.7, 0.7], sq: true, slope: 0.45 }, 'menhir-b': { w: [0.8, 0.8], sq: true, slope: 0.45 }, rock: { w: [1.2, 1.1], top: 1.7, sq: true, slope: 0.5 },
    pier: { w: [2.73, 7.49], top: 0, slope: 9 },
    windmill: { w: [2.7, 2.7], sq: true, own: true, slope: 0.2 }, tent: { w: [2.3, 2.3], sq: true, own: true, slope: 0.3 },
    arch: { w: [2.3, 0.9], own: true, slope: 0.3 }, slab: { w: [1.7, 0.78], top: 0.95, own: true, slope: 0.4 },
    boulder: { w: [1.0, 1.0], top: 1.5, sq: true, own: 'prop', slope: 0.5 }, 'boat-wreck': { w: [3.3, 1.3], top: 2.2, own: 'prop', slope: 0.4 },
    'tent-a': { w: [1.55, 1.55], top: 2.4, sq: true, code: true, slope: 0.3 }, 'tent-bell': { w: [2.3, 2.3], top: 3.6, sq: true, code: true, slope: 0.3 },
    totem: { w: [0.12, 0.12], small: true, sq: true, code: true }, log: { code: true }, woodpile: { w: [0.95, 0.5], top: 0.95, small: true, code: true },
    rowboat: { w: [0.7, 1.9], top: 0.8, small: true, code: true, slope: 0.4 }, 'net-rack': { w: [1.45, 0.1], small: true, code: true },
    'wayside-shrine': { w: [0.42, 0.42], small: true, sq: true, code: true }, 'wall-ruin': { w: [2.6, 0.36], top: 2.7, code: true, slope: 0.4 },
    driftwood: { code: true }, scarecrow: { w: [0.1, 0.1], small: true, sq: true, code: true },
    // a farm's fence along a road (the fence's model, turned any way: its line follows the road's bends), the gate in
    // it where a path comes out (its posts are its walls); a pen's shelter, a trough
    'road-fence': { foot: [[-1.03, -0.12, 1.03, 0.12]], small: true, model: 'fence', slope: 0.6 }, 'farm-gate': { foot: [[-2.2, -0.13, -1.86, 0.13], [1.86, -0.13, 2.2, 0.13]], small: true, code: true, slope: 0.6 },
    shelter: { w: [2.15, 1.5], top: 2.6, small: true, code: true, slope: 0.25 }, trough: { w: [1.05, 0.32], top: 0.55, small: true, code: true },
    // a town's wall and gate: turned any way (along the wall's line, across the road), their walls their `foot`
    'town-wall': { foot: [[-3.02, -0.9, 3.02, 0.9]], code: true, slope: 0.45 }, 'gate-tower': { foot: [[-2.5, -2.5, 2.5, 2.5]], code: true, slope: 0.55 },
    'gate-arch': { foot: [[-10, -2.2, -7.2, 2.2], [7.2, -2.2, 10, 2.2]], code: true, slope: 0.3 },
  },
  // m: a thing turned any way (`foot`: [x0, z0, x1, z1] rectangles of its own frame, m at size 1, a wall of any
  // height; `model`: drawn with that thing's model) is a wall of strips this wide along the map's axes
  // (shared/island-kits.js footOf)
  strip: 0.5,
  // A farm's fence along a road (shared/island-fences.js roadFence): where the farm's path comes out on a road (a
  // homestead's: when its road passes within `near` m), `reach` m of it either way, `out` m past the road's
  // shoulder; a panel `panel` m; the gateway where the path comes out `gate` m wide
  fence: { near: 110, reach: 36, out: 1.4, panel: 2.06, gate: 4.4 },
  // A pen (island-fences.js pen): on land no steeper than `slope`, a gateway of `gate` m in one side
  pen: { slope: 0.2, gate: 3.4 },
  // The beasts (the page draws them: client/island-animals.js; the Sim has only their places, W.kits.animals): a
  // kind: n: [least, most] in a pen or a pasture; size: m, its length (the model is fitted to it). pen: which a
  // farm keeps in its pen [kind, how likely]; pasture: which graze a pasture by the road, and a mown field's plot
  animals: {
    kinds: { cow: { n: [2, 4], size: 2.3 }, horse: { n: [2, 3], size: 2.4 }, sheep: { n: [3, 6], size: 1.25 }, pig: { n: [2, 4], size: 1.35 }, llama: { n: [2, 3], size: 1.8 }, pug: { n: [1, 1], size: 0.55 } },
    pen: [['sheep', 3], ['pig', 2.5], ['cow', 1.5], ['horse', 1], ['llama', 0.8]],
    pasture: [['cow', 3], ['horse', 2], ['sheep', 2.5], ['llama', 0.6]],
    pug: 0.35, // the share of the farms whose dog lies by the door
    room: 0.9, // m: a beast stands this far from a wall of its kit at least (a pen's fence, its shelter)
  },
  // A town's gate and its wall (the concept's Southern Gates; shared/island-gate.js): `at` the places that have them.
  // The gate stands across the place's road `before` m past its lot's edge on the side the road comes from (the Tract:
  // from the start), or `step` m further on, up to `tries` times, then past the lot; its towers' middles `tower` m
  // from the road's middle (the arch's piers stand on the shoulders: the carriageway is free). The wall runs from the
  // tower on the lot's side out past the lot's far edge by `back` m, along it, and back to the road, a corner tower
  // `corner` times a gate tower's size at each corner; on the road's other side a stretch of `stub` m ends in one.
  // piece: m: a stretch of wall (its shape: client/zone-shapes.js townWall); road: m from a carriageway's edge the
  // wall keeps (it ends there, by a corner tower)
  gate: { at: ['gates'], before: 14, step: 8, tries: 6, tower: 12.75, back: 9, stub: 30, piece: 6, corner: 0.8, road: 8 },
  s: [0.9, 1.12], // a thing is this much smaller .. bigger than its model
  // Where a kit's thing may stand: road: m from a road's carriageway; start: m from where the game begins; pack: m
  // from a pack's home to a wall (a pack's spread and stroll: MON.clear); mid: m round a place's middle kept free (the
  // elder stands there, and she rises there); room: m between two things' walls that do not belong together (she
  // passes between them); water: m: its land lies this high over the water at least; edge: m from the world's edge;
  // under: m under the rim's belt of cliffs
  clear: { road: 2.6, start: 26, pack: 9, mid: 5.2, room: 1.3, water: 0.4, edge: 120, under: 25 },
  pier: { over: 0.45, reach: 4 }, // m: a pier's deck lies this high over the sea; its landward end stands this far inland of the water's edge
  // The kits along the roads: one about every `every` m of a road ([least, most]: the next one's place is drawn between
  // them), `off` m from the carriageway [least, most], none within `apart` m of another kit's middle or `place` m of a
  // place's edge; tries: places tried for one
  // gap: m of a road with no kit within `sight` m of it: something small is laid by its middle
  road: { every: [75, 150], off: [9, 34], apart: 75, place: 50, tries: 5, gap: 160, sight: 70 },
  // The meadow's own ground (no kit): in about `share` of the squares of `every` m of open land a disc of r m [least,
  // most] of one of `kinds` [its kind, how likely]: a sward of a deeper green (lush), of a sunnier one (sun), a drift
  // of buttercups or of daisies (half as wide). The page draws the swards' colour (client/island-dress.js); what grows
  // on each: shared/island-flora.js
  meadow: { every: 70, share: 0.75, r: [12, 30], kinds: [['lush', 4], ['sun', 3], ['buttercups', 2], ['daisies', 1.5]] },
  // The rises of the zone (a ring of standing stones, the ruin of a keep): the highest point of each square of `every`
  // m is looked at; a top it is if the land `round` m about it lies `rise` m lower everywhere; `road` m off a road's
  // carriageway, `apart` m from another kit's middle at least
  tops: { every: 260, round: 90, rise: 2, road: 30, apart: 220 },
  // The beaches: a strand (driftwood, a boat, nets) in about `share` of the squares of `every` m that have sand by the sea
  strand: { every: 300, share: 0.6 },
  // A trail: from a kit to its nearest neighbour worth walking to, `near` .. `far` m away, across the open land
  trail: { near: 60, far: 320 },
  // The open land: a copse of a few trees in about `share` of the squares of `every` m of the dressed lands, `off` m
  // from a road's carriageway, `apart` m from another kit's middle and `place` m from a place's edge at least, on
  // land no steeper than `slope` and `over` m over the water
  // mix: the shares of a copse, a lone tree and a hedgerow among them
  open: { every: 125, share: 0.8, mix: [0.5, 0.2, 0.3], off: 22, apart: 60, place: 35, slope: 0.28, over: 1.2 },
  // A field lies on land no steeper than `field` m a metre (a patchwork's plots: `patch`; a windmill's wheat: `mill`);
  // a farm that finds no room for two such fields, on land no steeper than `steep`. (The hills are 1.3 times as steep
  // as they were at first, ROLL: so are these, and as much of the meadow is a field's slope as then.)
  // far: m: a farm with no windmill this near has one built on the highest open ground by it; lane: m: its lane runs
  // to the nearest road this near (a farm lies 150 m to a kilometre off the ways: config/worldgen.js POI)
  farm: { field: 0.18, patch: 0.21, mill: 0.26, steep: 0.28, far: 700, lane: 1250 },
  // A landmark by the Tract (a windmill, a tower): looked for within `far` m of the road, `near` m off it at least, one
  // about every `every` m of the Tract; the highest such ground is taken, on a top `rise` m over the road if there is
  // one (seen from afar), else the highest open ground there is (the meadows are flat: a windmill on the flat is
  // still the landmark of its stretch)
  hill: { far: 320, rise: 3, every: 1800, near: 60 },
  // The ground a kit wears (the page: client/island-dress.js). soft: m: a patch's edge fades over this; path: m: a
  // trodden path's width; door: m: a doorstep's path; strip: m of grass between a place's square and its houses'
  // doors; foot: m of bare earth round a house's walls; bed: m: a flower bed's reach from a wall; trees: so many
  // trees stand among a place's houses [a village, a town]
  dress: { soft: 1.6, path: 2.6, door: 1.5, strip: 1.6, foot: 0.45, bed: 1.7, trees: [9, 6] },
};

// What grows and lies round her feet (shared/island-flora.js; the page draws it only near: client/island-flora.js).
// cell: m: the squares it is made in, when asked for; step: m: the grid of the places tried in a square.
// A land's mix: [a kind of the nature kit, its share]; `open`: on the open meadow, `edge`: by a road, a path, a field,
// a kit, the forest's edge, `wood`: under the forest; thick: the share of the places that carry a plant: [open, edge, wood].
// near: m from a road's carriageway, a patch's edge or a kit's thing within which the ground is «edge»;
// size: a plant is this much smaller .. bigger than its model. Fields: a wheat field's tufts and a crop's plants stand
// `wheat`, `crop` m apart ([along a row, between rows]); a flowering field's (rape, flax) `bloom`.
export const FLORA = {
  cell: 16, step: 0.8, near: 9, size: [0.75, 1.3], dune: 0.8, // dune: m over the sea under which the sand by it is bare (the waves')
  wheat: [0.5, 0.5], crop: [0.7, 1.2], bloom: [0.7, 0.85],
  lands: {
    hope: {
      thick: [0.4, 0.75, 0.22],
      open: [['tuft', 7], ['clover', 4], ['daisy', 7], ['pink', 1], ['buttercup', 5], ['grass-tall', 2], ['plant', 1], ['grass-wispy', 0.6], ['pebble', 0.8], ['stone', 0.4]],
      edge: [['tuft', 4], ['daisy', 6], ['buttercup', 5], ['grass-tall', 5], ['grass-wispy', 1.5], ['clover', 3], ['flower-a', 1.5], ['flower-b', 1.5], ['pink', 2], ['violet', 1], ['bush', 1], ['pebble', 2.5], ['pebble-b', 1.5], ['stone', 0.8], ['plant', 1.5]],
      wood: [['fern', 6], ['mushroom', 2], ['bush-red', 1.2], ['plant', 2], ['rosette', 2], ['stone', 0.6]],
    },
    meadows: {
      thick: [0.45, 0.8, 0.22],
      open: [['tuft', 6], ['clover', 3], ['daisy', 6], ['buttercup', 9], ['flower-b', 1], ['poppy', 1], ['grass-tall', 2], ['grass-wispy', 0.6], ['plant', 1], ['pebble', 0.8], ['stone', 0.4]],
      edge: [['tuft', 4], ['buttercup', 7], ['daisy', 5], ['poppy', 2], ['grass-tall', 5], ['grass-wispy', 1.5], ['flower-a', 2], ['flower-b', 2.5], ['violet', 1.5], ['clover', 3], ['bush', 1.2], ['pebble', 2.5], ['pebble-b', 1.5], ['stone', 0.8], ['plant', 1.5]],
      wood: [['fern', 6], ['mushroom', 2], ['bush-red', 1.2], ['plant', 2], ['rosette', 2], ['stone', 0.6]],
    },
    woods: {
      thick: [0.3, 0.75, 0.24],
      open: [['grass-wispy', 6], ['daisy', 3], ['pink', 2], ['pebble', 2], ['pebble-b', 1.5], ['stone', 0.8], ['plant', 1]],
      edge: [['grass-wispy', 7], ['grass-tall', 3], ['daisy', 3], ['pink', 3], ['poppy', 1.5], ['violet', 1], ['bush', 0.8], ['pebble', 3], ['pebble-b', 2], ['stone', 1], ['plant', 1.5]],
      wood: [['fern', 5], ['mushroom', 2], ['bush-red', 1], ['plant', 2], ['stone', 0.8]],
    },
  },
};
