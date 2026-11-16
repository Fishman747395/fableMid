// The numbers of the island as a map of the game (shared/island*.js): what the generator's world (config/worldgen.js:
// its shape, its lands, its water) becomes under her feet and her wheels. Units: metres, shares of 1.
export const ISLE = {
  seed: 1, // the island the game is played on: a seed of the generator (GEN.seeds: the three its pictures are of)
  edge: 9900, // m from МИД each way: the world's edge (the generator's square ends at 10 000; past the island all is sea)
  shore: 60, // m inland of the shore the sea's level is still the water's (ground lower than the sea there is under it)
  wade: 1.1, // m: water deeper than this is the world's edge to feet and to wheels (the sea, a lake)
  keep: 1500, // squares of the mesh's heights kept at once (256 m a side, 16 kB each): past that they are forgotten and made again, the same
  // The rim's belt of cliffs: the one thing that makes the ring of mountains a wall. By the game's rules (SLOPE) wheels
  // climb 63 degrees and the rim's sides stand at 20 to 65, so its slope alone stops no car; and a face of any
  // steepness is driven up aslant (a wall of the land is a rise along a car's own way). Between the heights `from`
  // and `to` (only the rim has ground there: the pass's saddle and МИД's peak lie lower, the crest higher) the ground
  // is two ledges, each rising `ledge` times as fast as it did, and a sheer face between them where the old ground was
  // at `at`: 70 m of rock, and that rock is a wall as a house is one (W.col), to her, to a car and to a creature.
  // near: m of height: only where the generator's ground is this near the belt is a face looked for
  cliff: { from: 280, to: 380, at: 330, ledge: 0.3, near: 60 },
  // The west wall (island-land.js): the plan's west cliffs must shut the way north from Город Надежды, and by the
  // slope's rules their plateau is driven and walked over. So a fin of rock stands across them, from the rim's face
  // out into deep sea, along the bearing `at` from МИД (the plan's degrees; no river and no road crosses it): h m
  // high, level for `top` m each side of its line, then falling `slope` m a metre: sheer, and every cell of the
  // mesh by it steeper than `steep` is rock, a wall (W.col). past: m of height past the rim's face it begins at;
  // sea: m past the shore it ends, in deep water. For nobody wades along the cliffs' foot: at
  // the cliffs' shore the sea's bottom lies `deep` m lower (all of it from where the sea is `lip` m deep), and
  // less and less out to `near` m from it.
  wall: { at: 181.5, h: 90, top: 8, slope: 4, steep: 2.2, past: 30, sea: 40, near: 320, deep: 8, lip: 0.3 },
  start: { place: 'hope', look: 150, car: 5, room: 2 }, // where the game begins: the generator's place; she looks along the Tract to its point this far on; her car waits this far to her right; a body's room there, m
  // МИД's spire: the fallen city's tower on the middle of the peak, the seat of the game's last boss (the picture:
  // client/island-spire.js; its foot is a wall: island.js). The peak's top (260 m) lies under the rim's crest on
  // purpose, so nothing of the crater is seen from outside; the spire alone stands over the rim. top: m above the sea.
  // An eye 10 m over the ground in Город Надежды sees МИД's axis over the crest from 1156 m up, in Порт Рассвет from
  // 1405 m, in Кедровка from 1274 m: at 1600 m it shows 440 m of itself at the start and its tip from the far shores.
  // r: m: its foot's radius, a round wall; walls: so many boxes make that round
  spire: { x: 0, z: 0, r: 170, top: 1600, walls: 12 },
  // The rivers' beds (island-rivers.js). round: times a river's corners are cut (it runs from cell to cell);
  // bank: m past the water's own width each side the bed comes up to the water's level; deep: m: a bed's depth in its
  // middle is the first + the second times its width, the third at most (a bed is a bowl across, and the ground is a
  // mesh of 4 m: under the middle of the narrowest river it is still deeper than `wade`); head: at a river's very
  // head its bed is this share of that depth, full after so many m along it; slope, curve: the bank rises from the
  // water's edge by slope + curve times the metres from it, a metre (the land higher than that is cut down to it),
  // out to `reach` m; ford: m of water over a track where it fords a river
  // high: a track this many m over a river's water is on a deck there, not a ford; span: m of each bank past the
  // bed's edge a bridge reaches over; levee: where the land by a bed lies under the river's water, it is raised to
  // the first m over it within the second m of the bed's edge, not at all past the third; never by more than the
  // fourth (a waterfall's lip is left as it is)
  river: { round: 2, bank: 2, deep: [1.6, 0.07, 3.2], head: [0.3, 60], slope: 0.4, curve: 0.08, reach: 30, ford: 0.3, high: 1, span: 10, levee: [0.1, 6, 12, 1.2] },
  // The forest (forest.js grows it where W.biomeW's share of forest is over a half): edge: the generator's forest
  // map (0..1: how thick) is half forest at this much; its thinnest forest cell is 0.35: a few trees
  forest: { edge: 0.3 },
  // The plan's places (the generator's G.places), until they are built: clear: m round a place of each kind where
  // no forest grows and no creature is put (island.js W.zoneAt)
  // fade: m outside a place over which the forest's share comes back (its edge thins out to the clearing)
  places: { clear: { start: 150, hub: 150, town: 110, village: 90, camp: 45, door: 30, portal: 30, station: 60 }, fade: 40 },
  // The places as they are built (island-places.js): a town, a village, a camp by one template each. By a place's
  // kind: r: m: its lot, a round of level ground by its road (at the road's height there); houses: so many stand on
  // an arc round the lot's middle, open to the road; car: the type of the car of the map that waits by the road
  // (none: her own waits at the start).
  // fade: m past the lot over which its level meets the land; in: the lot's middle lies the road's half width, the
  // shoulder and this share of r from the road's middle; ring: the houses' arc is this share of r from the lot's
  // middle, wide: rad, the arc's whole angle; search, step: m along the road each way from the plan's place a lot is
  // looked for, in such steps; look: m between the points of the land a lot's place is tried at; lift: m: the land under a lot is nowhere further from its level; water: m: no river's
  // water nearer the lot's faded edge; under: m under the rim's belt of cliffs a lot lies at least; other: m: a
  // house stands this far from every road's carriageway at least; cost: a lot's place is the cheapest of: the m
  // along the road from the plan's place + the first for the road's other side + the second a metre of `lift` used + the third a house that has no room
  // house, hut: m: a house's (a camp's hut's) sides [least, most], its walls' height [least, most], its roof's rise;
  // gap: m between two houses' walls at least
  // sign: the name's board by the road: m before the lot's middle along the road, m off the carriageway's edge, its
  // width, height and its foot's height, m (off: its nearer post's); post: m: a post's side (a wall to her and to a car, none to a creature)
  // parked: the waiting car stands this many m past the lot's middle along the road, this far off the carriageway's edge
  // zone: m past the lot's edge the place is still the place (W.zoneAt 'village': no tree, no creature put)
  sites: {
    kinds: {
      start: { r: 50, houses: 8, car: null }, hub: { r: 50, houses: 8, car: 'sport' }, town: { r: 42, houses: 6, car: 'sedan' },
      village: { r: 34, houses: 4, car: 'taxi' }, camp: { r: 22, houses: 2, car: 'truck' },
    },
    fade: 20, in: 0.45, ring: 0.7, wide: 3.3, search: 240, step: 10, look: 8, lift: 7, water: 4, under: 25, other: 6.5, cost: [40, 12, 60],
    house: { side: [6.5, 9], h: [3.2, 4.4], roof: 2.2 }, hut: { side: [3.6, 4.6], h: [2.3, 2.7], roof: 1.5 }, gap: 2.5,
    sign: { before: 16, off: 1.2, w: 5.2, h: 1.3, foot: 1.9, post: 0.3 },
    parked: { past: 9, off: 3.4 },
    zone: 12,
    colors: [0x2f6fb0, 0xb8862e, 0x4c8c4a, 0x8a8f98, 0x7a3b2e, 0xd9d4c7], // the waiting cars' paint, taken in turn
  },
  // The six dungeons (shared/world/dungeon.js lays MID's plans; config/dungeon.js): on the island they lie past ITS
  // east edge, out at sea: the first one's west edge at x0 m (the generator's square ends at 10 000). Their doors
  // stand at the plan's places (the generator's G.places of kind 'door').
  dens: { x0: 10600 },
  // The packs (island-packs.js): the generator laid them by its rule, a land's kinds and tier each; as the game's
  // they keep `clear` m from a road's carriageway and `water` m from a river's water (a pack never straddles a
  // river), stand on land no steeper than `steep`, and one whose place is taken is moved to the free place nearest
  // to it within `move` m (rings of `ring` m), or left out
  packs: { clear: 10, water: 14, steep: 0.5, move: 160, ring: 20 },
  snow: 470, // m: snow lies above this (the generator's GROUND.snow, for the ground's colours)
  // The roads (island-ways.js, island-roads.js): the generator's ways made roads the game drives.
  roads: {
    w: { tract: 10, old: 9, side: 8, tunnel: 9, dirt: 5, rail: 4.5 }, // m: a way's width by its kind (the carriageway; a railway's ballast)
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
    level: [15, 120], // m from a road it crosses or meets: the embankment is down at the road's height this near; from there it rises over this many m
    sunk: 0.3, // m: where the land stands nearer than this under a bridge's line (or over it), the way is a road in a cut, not a deck
    deck: 0.8, // m: a bridge's deck is this much wider than its road each side (the parapets)
    // a tunnel's mouth: the way goes into the mountain in a cut until the rock stands `cover` m over it (within `far` m
    // of the tunnel's end, at least `least`), and there it is shut: a wall `wide` m to each side past the carriageway, `thick` m thick
    mouth: { cover: 7, far: 150, least: 20, wide: 8, thick: 6 },
  },
};
