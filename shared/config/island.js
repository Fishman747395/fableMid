// The numbers of the island as a map of the game (shared/island*.js): what the generator's world (config/worldgen.js:
// its shape, its lands, its water) becomes under her feet and her wheels. Units: metres, shares of 1.
import { MID, GROUND } from './worldgen.js';

export const ISLE = {
  seed: 1, // the island the game is played on: a seed of the generator (GEN.seeds: the three its pictures are of)
  edge: 4900, // m from the world's middle each way: the world's edge (the generator's square ends at 5 000; past the continent and its isles all is sea)
  shore: 60, // m inland of the shore the sea's level is still the water's (ground lower than the sea there is under it)
  wade: 1.1, // m: water deeper than this is the world's edge to feet and to wheels (the sea, a lake)
  keep: 1500, // squares of the mesh's heights kept at once (256 m a side, 16 kB each): past that they are forgotten and made again, the same
  // The belt of cliffs of the rim and of the ridge: the one thing that makes the mountains a wall. By the game's rules (SLOPE) wheels
  // climb 63 degrees and the rim's sides stand at 20 to 65, so its slope alone stops no car; and a face of any
  // steepness is driven up aslant (a wall of the land is a rise along a car's own way). Between the heights `from`
  // and `to` (only the rim and the ridge have ground there: the passes' saddles and МИД's peak lie lower, the crests higher) the ground
  // is two ledges, each rising `ledge` times as fast as it did, and a sheer face between them where the old ground was
  // at `at`: 56 m of rock, and that rock is a wall as a house is one (W.col), to her, to a car and to a creature.
  // near: m of height: only where the generator's ground is this near the belt is a face looked for
  cliff: { from: 170, to: 250, at: 210, ledge: 0.3, near: 50 },
  // The half-ring's ends stand in the north sea as capes (config/worldgen.js ISLAND.cape): their rock falls sheer into
  // the water. Nobody walks or wades round a cape into the crater: by such a shore (within `near` m of the rim's
  // shore) every cell of the mesh steeper than `steep` is rock, a wall (W.col); and the sea's bottom at the rim's
  // shore lies `deep` m lower (all of it from where the sea is `lip` m deep), less and less out to `near` m from it.
  ends: { steep: 2.2, near: 200, deep: 8, lip: 0.3 },
  // where the game begins (island.js): by the generator's place, within `along` m of it along the Tract, from `side` m
  // past its carriageway (to `far` m from its middle), where she, her car (`car` m to her right) and the dummies stand
  // `clear` m off every road; she looks along the Tract to its point `look` m on; room: m round a body there
  start: { place: 'harbour', look: 150, along: 200, side: 8, far: 60, car: 5, clear: 3, room: 2 },
  home: 'hope', // the elder's town, Город Надежды: the first tasks are given there, its young packs stand round it, the old town lies by it
  // The plan's two cities as the map names them (island.js W.cities): r: m: the town's round of level ground free of
  // all that is laid by rule (packs, stops, kits, the forest): config/worldgen.js PLACES `flat`
  cities: ['harbour', 'hope'],
  // МИД's spire: the fallen city's tower on the middle of the peak (config/worldgen.js MID), the seat of the game's
  // last boss (the picture: client/island-spire.js; its foot is a wall: island.js). The peak's top (260 m) lies under
  // the rim's crest on purpose, so nothing of the crater is seen from outside; the spire alone stands over the rim.
  // top: m above the sea: from Город Надежды, 15.7 km off, its upper part stands over the half-ring, over the summits
  // either side of the notch it is seen through (config/worldgen.js MOUNTS; island-test.js measures how much of it each
  // place sees). r: m: its foot's radius, a round wall; walls: so many boxes make that round
  spire: { x: MID[0], z: MID[1], r: 40, top: 1250, walls: 12 },
  // The forest (forest.js grows it where W.biomeW's share of forest is over a half): edge: the generator's forest
  // map (0..1: how thick) is half forest at this much; its thinnest forest cell is 0.35: a few trees
  forest: { edge: 0.3 },
  // The plan's places (the generator's G.places), until they are built: clear: m round a place of each kind where
  // no forest grows and no creature is put (island.js W.zoneAt)
  // fade: m outside a place over which the forest's share comes back (its edge thins out to the clearing)
  places: { clear: { start: 150, hub: 130, town: 100, village: 80, camp: 80, door: 30, pit: 30 }, fade: 40 },
  // The places as they are built (island-places.js): a town, a village, a camp by one template each. By a place's
  // kind: r: m: its lot, a round of level ground by its road (at the road's height there); houses: so many stand
  // round its square at most, open to the road (which buildings, and how: config/kits.js KITS.sites); car: the type
  // of the car of the map that waits by the road (none: her own waits at the start).
  // fade: m past the lot over which its level meets the land; in: the lot's middle lies the road's half width, the
  // shoulder and this share of r from the road's middle; search, step: m along the road each way from the plan's place a lot is
  // looked for, in such steps; look: m between the points of the land a lot's place is tried at; lift: m: the land under a lot is nowhere further from its level;
  // under: m under the rim's belt of cliffs a lot lies at least; other: m: a
  // house stands this far from every road's carriageway at least; cost: a lot's place is the cheapest of: the m
  // along the road from the plan's place + the first for the road's other side + the second a metre of `lift` used + the third a house that has no room
  // gap: m between two houses' walls at least
  // sign: the name's board by the road: m before the lot's middle along the road, m off the carriageway's edge, its
  // width, height and its foot's height, m (off: its nearer post's); post: m: a post's side (a wall to her and to a car, none to a creature)
  // parked: the waiting car stands this many m past the lot's middle along the road, this far off the carriageway's
  // edge; `clear` m (from its middle) off another road's carriageway (a road that meets this one there: it is moved
  // along by `past` m, either way, until it is)
  // zone: m past the lot's edge the place is still the place (W.zoneAt 'village': no tree, no creature put)
  sites: {
    kinds: {
      start: { r: 50, houses: 10, car: null }, hub: { r: 50, houses: 12, car: 'sport' }, town: { r: 42, houses: 9, car: 'sedan' },
      village: { r: 34, houses: 6, car: 'taxi' }, camp: { r: 22, houses: 3, car: 'truck' },
    },
    fade: 20, in: 0.45, search: 240, step: 10, look: 8, lift: 7, under: 25, other: 6.5, cost: [40, 12, 25], gap: 2.5,
    // a place's side of its road, said (1: the plan's place's own side, -1: the other): the lot of Город Надежды is where
    // the old village's was, south of the Tract's end, when the west and the east way left the town from its middle; it is
    // the middle the young packs' rings and the town of Тихий Брод are measured from, and they stay where they were
    side: { hope: -1 },
    sign: { before: 16, off: 1.2, w: 5.2, h: 1.3, foot: 1.9, post: 0.3 },
    parked: { past: 9, off: 3.4, clear: 4 },
    zone: 12,
    colors: [0x2f6fb0, 0xb8862e, 0x4c8c4a, 0x8a8f98, 0x7a3b2e, 0xd9d4c7], // the waiting cars' paint, taken in turn
  },
  // The six dungeons' doors (the dungeons are the deep map's: config/deep.js; their doors stand at the plan's places,
  // the generator's G.places of kind 'door'). A door's own ground (W.dunDoors): she faces up the hillside where the
  // land over `feel` m each way rises steeper than `face` (a rock's face), else away from the road; `room` m behind
  // the door are kept free of plants.
  dens: { feel: 12, face: 0.05, room: 9 },
  // The packs (island-packs.js): the generator laid them by its rule, a land's kinds and tier each; as the game's
  // they keep `clear` m from a road's carriageway, stand on land no steeper than `steep`, and one whose place is
  // taken is moved to the free place nearest to it within `move` m (rings of `ring` m), or left out
  packs: {
    clear: 10, steep: 0.5, move: 160, ring: 20,
    // The lands' own packs over the generator's (island-packs.js zonePacks; the pace measured by tools/pace-bot.js).
    // zone: in each land of `lands` (every land with creatures: the hunt is everywhere, pillar 2), a square of its own m is tried at `tries` points for a pack's home `apart` m from
    //   every other pack at least (two leashes and more: a fight never wakes the next pack) and `site` m past a place's
    //   creatures' leash; its kind one of its land's as the generator chooses (the coast's by the sea, the foothills' on
    //   their upland), its level by the same rule
    // first: the young packs round the elder's town, Город Надежды (the first task: 15 wolves; of levels `lv` in turn:
    //   hers as she comes from the trainee island): `n` homes on rings
    //   `step` m apart between `ring` m from its middle, each the furthest from those taken (all round it), of `kinds`
    //   in turn, `size` creatures in turn; `apart` m between two; none within `way` m of her way from where she
    //   arrives to the elder (the first run is to the village), but the first: a lone one nearest to it, under `seen` m
    //   off it (in sight on the way: the next task's promise)
    // The hunt's pace (pillar 2; held by tools/hunt-pace-test.js, measured by tools/analysis/soak2.mjs): a geared
    // heroine fights a third of her clock and more only when the next pack stands a few seconds' run from the last, so
    // a home is `apart` m from the next, which is UNDER two leashes (MON.leash): a fight by one pack's home may wake
    // the next one's (a chained pull: the danger of a field is how many come, not how strong one is).
    zone: { lands: { hope: 100, meadows: 80, desert: 80, woods: 80, tundra: 80, ice: 80, swamps: 80, crags: 80, heart: 70 }, apart: 60, site: 40, tries: 12 },
    // size: how many stand in a pack of the island by its tier [least, most] (the generator's and the zone's packs;
    //   the young ones and the fields say their own), from a stream of its own; respawn: s after the last of a pack
    //   fell until it is back, by tier (a pack she felled is back before her round of the field is over). The other
    //   maps keep TIER.pack and TIER.respawn (config/bestiary.js).
    size: { D: [3, 5], C: [3, 5], B: [2, 3], A: [2, 3], S: [1, 2] },
    respawn: { D: 60, C: 70, B: 80, A: 90, S: 120 },
    even: ['heart'], // the lands whose packs' levels are spread evenly over the packs in their order towards МИД, not by the metres (island-packs.js evenLevels)
    near: ['hope', 'meadows'], // the lands of the south coast: a pack's level there grows with the way from where the game begins (elsewhere: towards МИД)
    first: { n: 12, ring: [150, 450], step: 25, size: [1, 2], lv: [5, 6], kinds: ['wolf', 'wolf', 'wolf', 'wispBlue', 'wolf', 'wolf', 'wispRed', 'wolf'], way: 45, seen: 120, apart: 110 },
    // fields: the fields along the ways (as in Rappelz: the road itself is the hunt): along every road that is driven
    //   (no railway, no tunnel's mouth) through the zone's lands, a home every `every` m of road, on its two sides in
    //   turn, between `off` m [least, most] off its carriageway's edge (tried `tries` times); `size` creatures in turn;
    //   `apart` m from every other pack (over two aggros: a fight wakes no other), none in the young ones' ring nor in a
    //   place's or a villa's leash; the land's kind there, its level by the same rule
    fields: { every: 30, off: [12, 40], size: [2, 3, 2, 3, 4], apart: 40, tries: 6 },
    // elite: the peaks of the hunt: the share `share` of the island's packs (but those of the layers `skip`: '' the
    //   generator's) is led by a seasoned one (config/dungeon.js LEAD: ×4 health and experience, ×2.5 blow, a third
    //   bigger; loot.js: surely a thing, its colour as from the tier over its own), from a stream of its own
    elite: { share: 0.2, skip: ['first'] },
    // camp: the camps: a pack whose home is the middle of a kit of `kits` (the dress laid at the generator's packs:
    //   island-kit-plans.js AT_PACK), within `at` m, is always led by an elite, and its square's chest always lies in it
    //   (chests.js: within `r` m [least, most] of the kit's middle), back there when it has moved on
    camp: { kits: ['orc-camp', 'wolf-den', 'ruin', 'wisp-stones', 'wreck'], at: 2, r: [3, 9] },
  },
  // The lands' own things (island-props.js): each land's signature rocks, bones, dead trees and ruins, stood in
  // groups. Their models: assets/models/prop/<kind>.glb (tools/hf/props.py fits them: a model is as big as the middle
  // of its kind's `size`); the page draws them (client/island-props.js).
  // A kind: size: m [least, most]: its largest side (a tall thing's height, a long one's length);
  //   foot: its wall's half side, a share of its size (a square along the map's axes; none: no wall, a body goes through it);
  //   long: its wall's other half side (across its length), a share of its size: such a thing lies along one of the
  //         map's axes (a wall askew would be a row of small boxes, and a body pushed out of one stands in the next);
  //   trunk: its wall is a tree's trunk: none to a creature (a crowd wedges between thin posts);
  //   top: its wall is this share of its size high (a body higher than that passes over it, she may stand on it); none: a wall of any height;
  //   least: m: one smaller than this has no wall (a stone to step round, not a rock);
  //   slope: m a metre: the steepest land it stands on; base: m: the round of land under it that is tried (its roots', its mound's half width), a share of its size.
  // A land's rule: [kind, every: m: one group may stand in each square of this side, chance: the share of the squares
  //   that have one, n: [least, most] things in a group, r: m: they stand within this far of the group's middle,
  //   where: 'wood' in or by the forest, 'beach' on the sand by the sea, 'ring' in a ring of r round the middle, 'steep'
  //   on open land steeper than `slope` (an outcrop: the bigger of its kind); none: on open land].
  // steep: the outcrops of the slopes: [land, then a rule as above] (numbered apart from the lands' rules).
  // road: m: no thing nearer a road's shoulder; place: m past a place's edge; start: m from where the game begins;
  // pack: m from a pack's home (and from a car of the map); poi: m from a point of the plan (a boss, a race, a quest);
  // water: m: its land lies this high over the water at least; wood: m: an open
  // land's thing stands this far out of the forest (a tree's crown looks this far for a wall: TREES.room); by: m: a 'wood' thing stands no further from the forest;
  // room: m from a thing's wall to a wall of the map (and to another thing's) at least; gap: two things stand this
  // share of their two sizes together apart at least; tries: places tried for one thing; under: m under the rim's belt of cliffs;
  // beach: [m from the sea at most, m over it at most]; edge: m from the world's edge; cell: m: the squares the
  // things are kept in (the page draws a square's things together); tree: m between a thing's foot and a tree of a
  // kit (a copse, a hedgerow, a lone tree: island-kit-plans.js), a trunk and a crown's lowest boughs
  props: {
    cell: 192, road: 4, place: 15, start: 170, pack: 12, poi: 25, water: 0.35, wood: 10, by: 30, room: 2.4, gap: 0.3, tries: 5, under: 25, beach: [70, 2.6], edge: 80, tree: 3.5,
    kinds: {
      hoodoo: { size: [8, 14], foot: 0.23, slope: 0.5, base: 0.25 },
      'moon-shrooms': { size: [2.5, 5], slope: 0.6, base: 0.3 },
      crystals: { size: [3, 6], foot: 0.28, slope: 0.45, base: 0.35 },
      skull: { size: [3, 5], foot: 0.3, top: 0.4, slope: 0.3, base: 0.5 },
      'swamp-tree': { size: [8, 12], foot: 0.035, trunk: true, slope: 0.4, base: 0.3 },
      'charred-tree': { size: [7, 11], foot: 0.045, trunk: true, slope: 0.5, base: 0.3 },
      column: { size: [5, 7], foot: 0.27, slope: 0.3, base: 0.3 },
      obsidian: { size: [4, 8], foot: 0.3, slope: 0.5, base: 0.35 },
      'boat-wreck': { size: [7, 9], foot: 0.42, long: 0.17, top: 0.3, slope: 0.3, base: 0.4 },
      boulder: { size: [1.5, 4], foot: 0.36, top: 0.55, least: 2, slope: 0.5, base: 0.45 },
    },
    lands: {
      hope: [['boulder', 110, 0.55, [1, 4], 9], ['boat-wreck', 320, 0.75, [1, 1], 0, 'beach']],
      meadows: [['boulder', 110, 0.55, [1, 4], 9], ['boat-wreck', 320, 0.75, [1, 1], 0, 'beach']],
      pass: [['boulder', 60, 0.7, [1, 4], 9]],
      desert: [['hoodoo', 150, 0.6, [2, 6], 24], ['skull', 260, 0.5, [1, 2], 9]],
      woods: [['moon-shrooms', 80, 0.55, [3, 6], 9, 'wood']],
      tundra: [['boulder', 120, 0.5, [1, 3], 9], ['skull', 300, 0.4, [1, 1], 9]],
      ice: [['crystals', 120, 0.65, [2, 5], 13], ['boulder', 140, 0.5, [1, 3], 9]],
      swamps: [['swamp-tree', 90, 0.6, [2, 4], 16]],
      crags: [['column', 170, 0.55, [3, 6], 10, 'ring'], ['boulder', 130, 0.5, [1, 3], 9]],
      heart: [['obsidian', 110, 0.7, [2, 5], 14], ['hoodoo', 330, 0.5, [1, 3], 18], ['charred-tree', 75, 0.65, [2, 5], 18]],
    },
    steep: [['hope', 'boulder', 130, 0.75, [2, 5], 11, 'steep'], ['meadows', 'boulder', 130, 0.75, [2, 5], 11, 'steep'], ['tundra', 'boulder', 130, 0.75, [2, 5], 11, 'steep']],
    slope: 0.12,
  },
  snow: GROUND.snow, // m: snow lies above this (the generator's, for the ground's colours)
  // The roads (island-ways.js, island-roads.js): the generator's ways made roads the game drives.
  roads: {
    w: { tract: 10, side: 8, rail: 4.5, lane: 5.5 }, // m: a way's width by its kind (the carriageway; a railway's ballast)
    shoulder: 6, // m: the bed is level this far past the carriageway each side (the ground is a mesh of 4 m: a narrower shoulder and the carriageway's edge would sag)
    slope: 0.5, // m of height a metre: the sides of a cut and of a bank, out to where the land meets them
    reach: 28, // m past the shoulder: no cut or bank reaches further (a deeper one fades into the land over the last of it)
    belt: [12, 2], // m of height under the rim's belt of cliffs (ISLE.cliff.from): from the first on a bed fades, from the second there is none (a road is never cut through the cliffs)
    radius: 15, // m: no bend of a road is tighter (a car's own circle is 4 m; the drivers' lane lies 3 m off the middle)
    sizes: [1, 1.5, 2.2, 3.2, 0.8, 0.64], // a corner is tried as a bend of the radius times each of these in turn (a corner spread over many points needs a wider bend to cover it; legs too short, a tighter one)
    fork: 15, // m: a way's end that runs along the way it meets (a fork) joins it this far ahead
    hairpin: 1.75, apart: 0, // rad: a corner that turns more than this is a hairpin; where its bend leaves its two legs they are a bed's width and this many m apart (they lie at two heights)
    arc: 3, // m between two points of a rounded bend
    join: 35, // m: sharp turns the same way this near each other are one corner
    straight: 4, ease: 40, // m: a corner's leg is straight as far as the way keeps this near its line; from where a bend leaves the leg the way is led onto that line over this many m
    keep: 0.985, // a rounded corner is as long as its climb needs at this share of its kind's grade (a hairpin grows a loop)
    smooth: 6, // times a way's heights are evened out along it (a hump's sharp top is rounded; the grade stays)
    snap: 45, // m: a way's end this near another way is led onto it (a corner rounded at a meeting moves the meeting)
    twin: [40, 300], // m: two ways nearer than the first run side by side; a way that crosses the way it began on within the second of its end, beside it all the way there, begins at the crossing
    rail: 1, // m: the railway's embankment stands this high over its way's own line
    level: [15, 120], // m: where the railway is this near a road it crosses or meets, it lies at the road's height; from there it rises to its embankment over this many m along it (more, where it has further to go)
    sunk: 1.8, // m: where the land stands nearer than this under a bridge's line (or over it), the way is a road on its bed (a bank, a cut), not a deck: as the generator's roads go onto a deck (BRIDGE.clear)
    deck: 0.8, // m: a bridge's deck is this much wider than its road each side (the parapets)
    // What a road is made of, for those who draw it (shared/island-road-look.js: the stage and the map on M; the Sim
    // drives every road alike): in the first zone's `lands` a country road of packed earth, its asphalt ending over
    // `blend` m of road where the zone does, and a stretch of either shorter than `least` m between two of the other
    // is of theirs (a road along the zone's wandering border would change every few hundred metres); by a place of
    // the zone, cobbles: whole up to setts[0] m past its lot's edge, none from setts[1] m on (in between they come in
    // patches: no seam); a bridge stays as it is (asphalt). meet: m: a road's end this near another's carriageway
    // meets it (its ruts and its crown are worn away there)
    look: { lands: ['hope', 'meadows', 'woods'], blend: 80, least: 600, setts: [110, 190], meet: 2 },
  },
};
