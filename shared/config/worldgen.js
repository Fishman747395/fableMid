// The numbers of the world's generator (shared/worldgen/*): an island 20 x 20 km by the plan the owner approved,
// plan v7 (tools/worldgen/plan-v7.py, world-plan-v7.jpg): fallen МИД at the top in the middle, behind a half-ring of
// mountains whose two ends meet the north sea, one pass in its south; the lands in bands by level from the game's
// start (Город Надежды, south-west) up to МИД; one big lake and one sea bay. The game plays it: shared/island.js.
// The plan's points are written here as it writes them: p(x, y) is a point of the plan (km from its north-west
// corner, y south), polar(r, a) a point by its distance from МИД (km) and its bearing round МИД (degrees: 0 east,
// anticlockwise, north up). Both give the generator's own metres: x east, z south, the world's square round 0, 0
// (the plan's middle); МИД is not there but at MID: every «how far from МИД» is fromMid().
// Units: metres, degrees where said, shares of 1.
import { sin, cos, RAD, hypot, bearing } from '../worldgen/det.js';
import { BRIDGE } from './world.js';

const KM = 1000, MIDDLE = 10; // (the plan's square is 20 km a side; the world's 0, 0 is its middle)
export const p = (px, py) => [Math.round((px - MIDDLE) * KM), Math.round((py - MIDDLE) * KM)];
export const MID = p(10, 3); // МИД's spire, m
export const polar = (r, a) => [MID[0] + Math.round(r * KM * cos(a * RAD)), MID[1] + Math.round(-r * KM * sin(a * RAD))];
/** How far a point is from МИД, m. */
export const fromMid = (x, z) => hypot(x - MID[0], z - MID[1]);
/** Where a point lies round МИД: its bearing, degrees 0..360 (as polar counts). */
export const roundMid = (x, z) => bearing(x - MID[0], z - MID[1]);

export const GEN = {
  size: 20000, // m: the world's square, the sea round the island in it
  cell: 20, // m: a cell of the heights
  coarse: 2, // the erosion and the roads work on cells this many times as wide (40 m)
  seeds: [1, 2, 3], // the worlds the pictures and the test are made of
};
// Every layer has a stream of its own (noise or luck: seed ^ its number), so that a layer added later does not shift
// an older one. A number is a place of the seed's high bits: seeds below a million never meet another layer's stream.
export const STREAM = {
  rings: 1 << 20, borders: 2 << 20, shore: 3 << 20, hills: 4 << 20, rough: 5 << 20, crest: 6 << 20, forest: 7 << 20,
  lakes: 8 << 20, poi: 9 << 20, wrecks: 10 << 20, packs: 11 << 20, crag: 12 << 20, roll: 13 << 20, swell: 14 << 20,
  peaks: 15 << 20, spurs: 16 << 20, knolls: 17 << 20, stops: 18 << 20,
};

// ---------------------------------------------------------------- the island and the sea
export const ISLAND = {
  w: 8800, e: 9400, n: 9300, s: 9400, // m from the world's middle to the shore each way before it wanders (the plan's: 1.2 and 19.4 km, 0.7 and 19.4 km)
  corner: 18900, cut: 0.7, // |x| + |z| beyond this is sea, counted times this (the corners are rounded)
  wander: 800, wave: 3333, // m: how far the shore wanders (at the noise's ±0.5), and the widest wave of it
  mid: 2600, // m from МИД: nothing nearer is sea (the north sea lies behind the rift's heart and a strip of the sky's land, never in them)
  cape: 300, // m: the half-ring's mountains reach this far past the shore into the sea at their crest (a cape: nobody looks or walks round its end)
  sea: { slope: 0.04, deep: 60 }, // the bottom falls this steep from the shore, to this deep
  beach: { h: 1.8, w: 140 }, // sand: below this height within this far of the sea
  ramp: 400, // m from the shore over which the hills (and the crater's floor) grow to their height
  least: 0.4, // m: the lowest land
};
// The sea bay (Рассветная бухта): an ellipse of the sea cut into the island from the east. at: its middle; a, b: m,
// half its length (its west half; the east half `east`: it runs out past the shore, so the bay is open to the sea
// whatever the shore's noise) and half its width; turn: degrees its length is turned from east (the plan's:
// anticlockwise is less); wander: m its shore wanders (at the noise's ±0.5: the island's shore noise)
export const BAY = { at: p(16.4, 14.2), a: 3400, east: 4400, b: 950, turn: -18, wander: 250 };
// The borders wander: the ring in and out, the lands' borders every way. (The noise is ±0.5 at most, seldom over
// ±0.3; its mean wander is an eighth of these.)
export const WANDER = {
  wave: 5000, octaves: 4, // m: the widest wave of it; how many waves, each half as wide
  r: 1200, // m: the rim and the crater's edge
  xy: 2500, // m: the lands' borders, along x and along z
  core: 300, // m: the edge of МИД's peak
};

// ---------------------------------------------------------------- the crater, the half-ring, the pass, the peak
// A ring round МИД; the north sea cuts it (МИД stands 2.6 km or more from the shore behind it): what is left is a
// half-ring whose two ends stand in the sea as capes (ISLAND.cape).
export const RIM = {
  in: 4600, out: 5600, // m from МИД: the ring of mountains
  crest: 5100, // m: where its crest runs
  wallIn: 400, wallOut: 450, // m: the wall's width from the crest down into the crater, and outward (the ring is all wall)
  h: 560, vary: 70, // m: the crest's height, and how much more or less along the ring
  crag: 0.3, cragWave: 300, // its sides' crags: this share of its height more or less; their widest wave, m
  least: 430, // m: the crest is nowhere lower, but in the pass: higher than anything outside it
  sharp: 0.5, // 0: a rounded ridge; 1: a roof
  wave: 2.1, // the crest's height changes about thirteen times round the ring
};
// The one way in, in the south (the plan's 10, 8.1 km). Its floor is a trough through the rim: a ramp up from
// outside, a saddle, a ramp down into the crater; a road climbs each in hairpins.
export const PASS = {
  at: 270, half: 3.5, shoulder: 5, // degrees: its bearing, half its width, and how far its sides rise to the rim again
  h: 245, // m: the saddle. Everything outside the rim is lower: nothing of the crater is seen before one stands on it
  side: 0.2, // its sides are the rim's wall from this far up their rise (0: the trough's floor .. 1: the rim as everywhere)
  in: 1000, out: 1150, // m: the ramps' lengths, into the crater and outward
};
export const FOOT = { h: 80, bow: 0.5 }; // m: the land's height at the rim's foot, falling to the shore; how much steeper it falls by the mountains (0: evenly)
export const FLOOR = { rim: 60, rift: 25 }; // m: the crater's floor by the wall, and by the rift: sunk below the lands outside
// The rift round МИД's heart: the plan's heart is 1.9 km round МИД
export const RIFT = {
  r: 1950, waves: [[7, 70], [13, 40]], // m from МИД; it waves: [how many times round, how far]
  half: 90, // m: half its width
  floor: 0.35, // the middle this share of its width is its floor, level (from there its walls rise to the land)
  h: -160, // m: its bottom
};
export const PEAK = {
  top: 750, foot: 1700, // m from МИД: the flat top the city stands on; where its slopes end (a road climbs them in hairpins)
  h: 260, // m: the top. Lower than the rim's crest: the city is seen from the pass, not from outside
  heart: 30, // m: the land between the peak's foot and the rift
  sharp: 0.5, // 0: slopes rounded at both ends (steeper in the middle); 1: straight
};
// The half-ring's mountains (terrain.js raiseRim): its wall raised into a range of peaks once the water is done, as
// the rolling hills are, and only inside the rim (the land beside it keeps every height and slope it had: the lands'
// forests, ways, places and creatures are as they were). From the first zone the half-ring stands 10 to 20 km off, so
// its crest must be high and broken to read as mountains. It is two ranges in one ring: by the pass, on the zone's
// side, a low one (the foothills: dark, bare); far from the pass, round the north, a high one under snow. From the
// zone the far range is seen behind the near one's ends, over it: the horizon is ridges one behind another, paler
// the further (client/island-haze.js), and МИД's spire between them over a notch.
//   margin: m into the rim from its edge: none of the rise nearer than the first, all of it from the second on (the
//     crest runs about 500 m in)
//   far: degrees round МИД from the pass: the near range up to the first, the far one from the second on (between
//     them the one grows into the other); every [near, far] below is a number of each
//   lift: m the crest is raised all along, its saddles too [near, far]
//   summits: the massifs, the peaks on them and between them, the teeth on both (a height is the sum of the three).
//     Each kind: every: degrees round МИД between two, and the share of that which is luck; tall: m it stands over
//     the raised crest [near, far]; luck: the share of that which is luck (more or less); wide: m its flanks reach
//     along the ring a m of its height (1: they fall at 45 degrees); sharp: how they bow (0: straight .. 1: a horn's)
//   most: m: the highest summit's raise at most: a ring luckier than that is lowered whole, in proportion (no
//     summit stands as high as МИД's spire, config/island.js ISLE.spire.top)
//   spurs: its faces' ridges and gullies: m along the ring between two, m down the face a wave of them, m deep (more
//     or less) where the crest is raised a kilometre
//   pass: degrees from the pass's middle: from the second on the wall is raised whole, nearer than the first only
//     its top (crown), so that the cliffs' belt and its ledges there are as gentle as they were (tools/lib/isle.js
//     finds the tests' rock on one; the Tract's climb and the pass's own shoulders are as they were)
//   crown: by the pass the wall's top alone is raised: none of it up to the first degrees from the pass's middle
//     (its shoulders), all from the second; of the wall as it was, nothing under the first height m, all over the
//     second: the summits stand right over the pass, a gate of two mountains with the spire between them
//   gaps: where the view from a place of the plan crosses the ring towards МИД's spire: degrees either side where
//     only `keep` of the raise is left, and from where on all of it (the spire stands over a notch in the foothills)
export const MOUNTS = {
  margin: [80, 470], far: [38, 100], lift: [230, 480], most: 2500,
  summits: [
    { every: [17, 0.5], tall: [500, 1100], luck: 0.4, wide: 1.4, sharp: 0.45 },
    { every: [5.5, 0.6], tall: [270, 560], luck: 0.6, wide: 1, sharp: 0.5 },
    { every: [3, 0.6], tall: [110, 230], luck: 0.7, wide: 1, sharp: 0.4 },
  ],
  spurs: [380, 1100, 120], pass: [14, 22], crown: [8.5, 12, 430, 540], gaps: [{ from: 'hope', half: [3, 10], keep: 0.3 }],
};
export const HILLS = { h: 70, wave: 1430, octaves: 3, more: 0.02 }; // m: a hill's height where a land's `hilly` is 1; the widest wave; (half the land is flat: the noise below -more)
export const ROUGH = { h: 6, wave: 800, octaves: 3, crag: 1 }; // m: the small unevenness, its widest wave; on a mountain it is this many times as much
// The rolling land: hills on the scale she sees round her. HILLS are kilometres wide and flat half the time, and the
// water fills every wide hollow to its brim (water.js erode): a plain to the horizon. These are a few hundred metres
// wide and lie everywhere in a land with a `roll` (m: the height of its usual hill over the valley beside it), laid
// over the land once the water is done (terrain.js rollHills): a filled hollow rolls too, and a dip between two of
// them is dry, as on a down. Billows: two waves of gradient noise, the second finer and turned, taken without their
// sign: every hill a rounded swell, every valley's bottom rounded; a wide wave of their own makes them higher and
// lower (a crest worth climbing here, a gentle swell there).
//   wave: m: the first wave's width (a hill is about half of it); fine: the second wave's width and height, shares of
//   the first's; soft: how wide a valley's rounded bottom is (the noise's units: where the two waves sum to less than
//   this); top: the billow at a usual hill's top (the noise's units: a hill stands `roll` m high there); swell: m:
//   its wave, and the least and the most times the height it gives; coast: m inland: no hills nearer the shore than
//   the first, whole from the second (the beach is level); place: m from a place of the plan (a town, a village, the
//   start, the portal): level within the first, whole hills from the second (its lot lies level by its road); lake:
//   the plan's lakes' shores: level to the first share of the lake's size past its edge, whole from the second
export const ROLL = { wave: 650, fine: [0.45, 0.35], soft: 0.025, top: 0.2, swell: [2200, 0.6, 1.3], coast: [90, 420], place: [240, 520], lake: [0.12, 0.4] };

// The knolls (worldgen/knolls.js): hills that stand by themselves over the rolling land, laid once the water is done
// and before the ways are found: a road winds between them or climbs a shoulder of one, and what lies behind a knoll
// is hidden until she is round it (the first zone was «a plain that shows everything at once»). One is tried in every
// square of `every` m of a land that has them (lands: [share of the squares that get one, its height m from, to]);
// every `big`-th is `tall` times as high; its foot reaches `wide` m a metre of its height (its steepest side is about
// 1.57 / wide: a car climbs it, a field does not lie on it), drawn out along one side up to `long` times (a ridge);
// none within `place` m of a place of the plan or of a settlement's plan point [none, whole], within `coast` m of the
// sea, by a lake (as ROLL.lake), nor in the view from the start (FOREST.view) and `view` m beside it, nor with its foot within `rail` m of the railway's line of the plan
// (an embankment climbs a quarter as steep as a road: it cannot wind round a hill)
export const KNOLLS = {
  every: 1000, lands: { hope: [0.6, 16, 30], meadows: [0.72, 22, 44] }, big: 5, tall: 1.7, wide: 8, long: 2.2,
  place: [330, 620], coast: [160, 520], view: 160, rail: 260,
};
// The stops (worldgen/stops.js): places worth turning off the road for, set by rule along the roads of the first
// zone's lands, and a lane to each (a way of kind 'lane': a dirt road a car drives). Walking each road of `lands`
// from its beginning, every `every` m (the first after `first`) a stop is looked for on one side and then the other,
// `off` m from the road [from, to], up to `along` m before or behind the point; its kind is the next of `kinds`, each
// with a want: 'top' (the ground that stands highest over the land `ring` m round it, `rise` m at least, in sight of
// the road), 'hid' (not seen from the road: a rise or a wood between) or 'flat' (the levellest, nearest); a kind that
// finds no ground gives its turn to the next that is no hidden one (a camp comes only in its own turn). A stop stands on dry ground no steeper than `slope`, `coast` m from the
// sea, `place` m from a place of the plan, a settlement or a dungeon's door, `apart` m from another stop, `way` m from
// every way but its own lane; its lane meets the road within `reach` m, where the road climbs no steeper than `meet`, `forks` m from
// where another way ends (on this road, mostly: two meetings side by side are a tangle of beds). pack: m a pack's home of the plan keeps off it.
export const STOPS = {
  lands: ['hope', 'meadows'], every: 520, first: 380, off: [130, 400], along: 160, slope: 0.16, coast: 200, place: 480, apart: 430, way: 110, reach: 560, pack: 260,
  ring: 150, rise: 1, eye: 2, meet: 0.035, forks: 160,
  kinds: [['inn', 'flat'], ['camp', 'hid'], ['ruin', 'top'], ['tower', 'top'], ['shrine', 'flat'], ['camp', 'hid'], ['mill', 'flat']],
};
// The villas' spots (shared/villas.js; config/villa.js): set after the stops by the same walk along the same roads
// (worldgen/stops.js layStops with these numbers; each is one more of W.stops, kind 'villa', with a lane of its own):
// every `every` m of a road, on level ground far round it (the land within `flat` m no more than `lift` m over or
// under it: a villa's lot is levelled into the land), `apart` m from any other stop, `most` of them at most; and no
// two as far from the start within `band` m of each other: they are spread along the player's way, one for about
// three levels of the zone.
export const VILLA_STOPS = {
  ...STOPS, every: 500, first: 500, off: [170, 420], along: 240, slope: 0.1, place: 480, apart: 330, band: 800, way: 150, reach: 620,
  flat: 90, lift: 7, most: 8, kinds: [['villa', 'flat']],
};

// ---------------------------------------------------------------- the lands
export const LAND = { sea: 0, hope: 1, meadows: 2, bay: 3, canyons: 4, moon: 5, steppe: 6, swamps: 7, pass: 8, crystal: 9, ash: 10, sky: 11, heart: 12, rim: 13, peak: 14, rift: 15 };
// Where a land lies (plan v7's rule; the borders wander by WANDER.xy): a box of the plan, km [x from, x to, y from,
// y to] (a side on the plan's edge, 0 or 20, is open to the sea), or a round [x, y, radius], km, laid over the boxes.
const OPEN = 1e9;
const box = (x0, x1, y0, y1) => ({ x: [x0 <= 0 ? -OPEN : p(x0, 0)[0], x1 >= 20 ? OPEN : p(x1, 0)[0]], z: [y0 <= 0 ? -OPEN : p(0, y0)[1], y1 >= 20 ? OPEN : p(0, y1)[1]] });
const round = (x, y, r) => ({ at: p(x, y), r: r * KM });
/**
 * The eleven lands by the player's way (1..12: the numbers of the plan's legend; 8 is the pass), and what is not a
 * land (13..15). lv: the levels it is for; tier: its creatures' (config/bestiary.js TIER); kinds: [a kind of SPECIES,
 * where: 'coast' by the sea, 'foot' on its upland (BIOME.high), none: anywhere; a sort of the kind (config/bestiary.js SUBS): its packs are all of it]; where: where it lies (above); inside:
 * within the crater (the heart: all within the rift);
 * hilly: how hilly (HILLS.h times it); roll: m: how high its rolling hills are (ROLL; the owner's choice: 1.3 times the first hills' 9, 15, 11 m); forest: the share of it under thick forest; damp: how wet its ground is by
 * itself, 0..1; soft: how easily water cuts it (1: as everywhere); lift: m its ground lies higher (a plateau);
 * high: m above which its ground is its upland; wreck: m between two wrecked cars on its paved roads;
 * poi: [bosses, races, side quests, landmarks]; farm, ghost, odd, spring: how many of each.
 */
export const LANDS = [
  { key: 'sea', name: 'Море' },
  { key: 'hope', name: 'Берег Надежды', lv: [1, 10], tier: 'D', kinds: [['wolf'], ['wispBlue'], ['wispRed'], ['kraken', 'coast']], where: box(0, 7.3, 13.2, 20), roll: 11.7, hilly: 0.6, forest: 0.3, damp: 0.25, high: 45, wreck: 4000, poi: [1, 2, 3, 3], farm: 4 },
  { key: 'meadows', name: 'Южные луга', lv: [10, 21], tier: 'D', kinds: [['orc'], ['skeleton'], ['yeti', 'foot']], where: box(7.3, 12.8, 13.2, 20), roll: 19.5, hilly: 1.0, forest: 0.24, damp: 0.2, high: 60, wreck: 3500, poi: [1, 2, 3, 3], farm: 4, ghost: 1, spring: 1 },
  { key: 'bay', name: 'Рассветная бухта', lv: [18, 24], tier: 'D', kinds: [['orc'], ['skeleton'], ['yeti', 'foot'], ['kraken', 'coast'], ['skeleton', 'coast', 'pirate']], where: box(12.8, 20, 12.6, 20), roll: 14.3, hilly: 0.5, forest: 0.12, damp: 0.2, high: 45, wreck: 2500, poi: [1, 0, 2, 2], farm: 2 },
  { key: 'canyons', name: 'Красные каньоны', lv: [22, 33], tier: 'C', kinds: [['salamander'], ['predator']], where: box(12.8, 20, 0, 12.6), hilly: 1.4, forest: 0.07, damp: 0, soft: 1.8, lift: 40, high: 85, wreck: 2000, poi: [1, 2, 3, 3], farm: 1, ghost: 2 },
  { key: 'moon', name: 'Лунный лес', lv: [33, 44], tier: 'C', kinds: [['unicorn'], ['nightmare']], where: box(0, 5.6, 0, 13.2), hilly: 0.8, forest: 0.74, damp: 0.35, high: 65, wreck: 1800, poi: [1, 2, 3, 3], farm: 1, ghost: 2, spring: 1 },
  { key: 'steppe', name: 'Янтарная степь', lv: [45, 52], tier: 'B', kinds: [['centaur']], where: box(5.6, 12.8, 0, 13.2), hilly: 0.8, forest: 0.1, damp: 0.05, high: 60, wreck: 1300, poi: [1, 2, 3, 3], ghost: 3 },
  { key: 'swamps', name: 'Топи наг', lv: [52, 59], tier: 'B', kinds: [['naga']], where: round(10, 8.1, 2.7), hilly: 0.15, forest: 0.46, damp: 0.6, soft: 0.6, high: 50, wreck: 1100, poi: [1, 2, 3, 3], ghost: 3, spring: 1 },
  { key: 'pass', name: 'Перевал', soft: 0.3, wreck: 600 },
  { key: 'crystal', name: 'Хрустальная пустошь', lv: [60, 70], tier: 'A', kinds: [['djinn']], where: box(0, 10, 1.9, 20), inside: true, hilly: 0.5, forest: 0, damp: 0.05, high: 75, wreck: 550, poi: [1, 1, 3, 3], ghost: 2, odd: 3 },
  { key: 'ash', name: 'Пепельные поля', lv: [70, 80], tier: 'A', kinds: [['cerberus']], where: box(10, 20, 1.9, 20), inside: true, hilly: 0.7, forest: 0.22, damp: 0.05, high: 75, wreck: 500, poi: [1, 1, 3, 3], ghost: 2, odd: 3 },
  { key: 'sky', name: 'Небесные руины', lv: [80, 89], tier: 'A', kinds: [['angel']], where: box(0, 20, 0, 1.9), inside: true, hilly: 0.6, forest: 0.14, damp: 0.1, high: 75, wreck: 450, poi: [1, 1, 3, 3], ghost: 3, odd: 4 },
  { key: 'heart', name: 'Сердце разлома', lv: [90, 100], tier: 'S', kinds: [['dragon'], ['deathTyrant']], inside: true, hilly: 0, forest: 0, damp: 0, high: 80, wreck: 300, poi: [1, 0, 2, 2], odd: 3 },
  { key: 'rim', name: 'Кольцо гор', soft: 0.5, wreck: 1000 },
  { key: 'peak', name: 'МИД', soft: 0.5, wreck: 300 },
  { key: 'rift', name: 'Разлом' },
];
// What the ground of a land is, by its height and wetness (the look of each in each land is the picture's task).
export const BIOME = { sea: 0, beach: 1, plain: 2, wet: 3, high: 4, forest: 5, rock: 6, snow: 7, salt: 8 };
export const GROUND = {
  reach: 450, // m from a lake the ground is wetter
  wet: 0.5, // wetness (0..1) from which the ground is a land's wet one
  rock: 0.75, // a slope from which it is bare rock
  snow: 1600, // m: snow lies above this (on the half-ring's summits: MOUNTS)
};
export const FOREST = {
  wave: 2000, octaves: 4, // m: the widest wave of the forests' patches
  wet: 0.2, steep: 0.5, // the forest likes wet ground this much, and dislikes a slope this much (a slope of 1 counts as -steep)
  none: 0.7, // no forest on a slope steeper than this
  edge: 0.05, // how soft a forest's edge is (in the noise's units): from thin to thick over this
  // The view from Город Надежды: from its place of the plan towards МИД, for `len` m, no forest grows (nor a tree of
  // the zone's kits: island-kits.js) within `w` m [at the place, more a metre on] of the line, its edge wandering by
  // `wander` of that (the forests' own noise) and thinning out over `soft` m past it: from the start she sees the
  // half-ring and МИД's spire over the meadows, as in the concept (the forest of Берег Надежды hid them)
  view: { from: 'hope', len: 3200, w: [70, 0.11], wander: 0.4, soft: 60 },
};
// Darkness by the distance to МИД (the look's task later): [m from МИД, darkness 0..1], straight between two of them.
// Bright at Город Надежды, permanent dusk in the crater, night at МИД.
export const GLOOM = [[0, 1], [750, 1], [1950, 0.88], [4600, 0.72], [5600, 0.45], [9900, 0]];

// ---------------------------------------------------------------- the water
// No rivers: the water runs over the land and cuts it (the valleys are its work), then where it gathers is a lake.
export const ERODE = {
  steps: 10, // how many times the water runs over the land
  k: 0.0056, // how much of the way down to its lower neighbour a cell with one cell's water goes in a step; more water cuts as its square root more
  fall: 0.003, // the water's way falls at least this much a metre
  mix: 0.2, every: 2, // every so many steps the land is smoothed by this share (slopes creep)
};
// The plan's lake: x, z, half its length east-west and north-south, its name. It is dug where it lies; the water
// stands in it up to its lowest shore (a level of its own). Other lakes are where the water gathers by itself.
export const LAKES = [{ at: p(7.6, 11.0), a: 1500, b: 1050, name: 'Большое озеро' }];
export const LAKE = {
  dig: 7, // m: a plan's lake is this deep in its middle
  wander: 0.18, // its shore wanders by this share of its size
  depth: 0.3, area: 12000, // water deeper than this over at least this many m² is a lake; less is filled with earth (and any hollow of the mountains)
};
export const SALT = { at: p(6.6, 8.5), a: 850, b: 360 }; // the dry salt lake in the steppe, flat, for races: half its length and width

// ---------------------------------------------------------------- the roads
/** The kinds of ways. grade: the steepest it climbs (a paved road's: the game's own BRIDGE.grade); paved: a road (wrecks stand on it). */
export const WAYS = {
  tract: { grade: BRIDGE.grade, paved: true }, // the player's way: from the start through the lands in the order of their levels, over the pass to МИД
  side: { grade: BRIDGE.grade, paved: true }, // to a place off the Tract
  rail: { grade: 0.04 }, // the abandoned railway along the south: an embankment to walk and drive
  lane: { grade: BRIDGE.grade }, // a dirt lane from a road to a stop of the first zone (worldgen/stops.js): as a road climbs (where two ways meet at two slopes their beds blend: no steeper)
};
// The ways of the plan, in the order they are laid (a later one joins an older one it meets). pts: the points it goes
// through (a place of the plan that lies on its line is one more); straight: 'bridge': not a path over the land but
// a straight deck from its first point to its second; through: the land (LAND) it goes over: its two ends are moved
// along its line to just outside that land. A place no way reaches gets a side road of its own (PLACE.reach).
// The Tract is plan v7's TRACT, in pieces where it bridges the bay and the rift: over the bay, up the pass, by the
// west camp (its turn there is the camp itself: the plan's corner 600 m short of it would be a meeting of the camp's
// and a door's roads in a sharp bend), over the rift up to МИД's square (350 m south of the spire, whose foot is a
// wall); and from the square down over the rift again to the east camp (two ways that end at the square: no corner
// turns back on itself there).
const BAY_S = p(16.8, 15.6), BAY_N = p(15.0, 13.2), RIFT_W = [polar(2.35, 213), polar(1.45, 213)], RIFT_E = [polar(1.45, 321), polar(2.35, 321)];
export const WAY_LIST = [
  { id: 'tract', kind: 'tract', name: 'Тракт', pts: [p(3.0, 17.0), p(5.5, 17.6), p(7.9, 17.9), p(10.2, 16.9), p(13.0, 17.2), p(15.8, 16.6), BAY_S] },
  { id: 'bay', kind: 'tract', name: 'Мост через бухту', straight: 'bridge', through: LAND.sea, pts: [BAY_S, BAY_N] },
  { id: 'tract-n', kind: 'tract', name: 'Тракт', pts: [BAY_N, p(15.2, 11.6), p(14.2, 10.2), p(12.2, 11.0), p(10.6, 12.6), p(8.6, 13.2), p(6.0, 12.6), p(4.6, 11.0), p(5.4, 9.6), p(7.2, 9.6), p(9.6, 9.6), p(10.0, 8.1), p(9.0, 6.6), p(7.0, 4.8), RIFT_W[0]] },
  { id: 'bridge', kind: 'tract', name: 'Мост через разлом', straight: 'bridge', through: LAND.rift, pts: RIFT_W },
  { id: 'mid', kind: 'tract', name: 'Тракт', pts: [RIFT_W[1], p(10.0, 3.35)] },
  { id: 'bridge-e', kind: 'tract', name: 'Мост через разлом', straight: 'bridge', through: LAND.rift, pts: RIFT_E },
  { id: 'mid-e', kind: 'tract', name: 'Тракт', pts: [RIFT_E[0], p(10.0, 3.35)] },
  { id: 'tract-e', kind: 'tract', name: 'Тракт', pts: [RIFT_E[1], p(13.0, 5.4)] },
  { id: 'rail', kind: 'rail', name: 'Заброшенная ж/д', pts: [p(3.4, 16.5), p(4.6, 15.9), p(6.0, 15.75), p(7.7, 16.0), p(8.5, 16.15), p(10.1, 16.25), p(11.8, 16.05), p(13.0, 15.9), p(14.6, 15.9), p(15.8, 16.25)] },
];
export const ROUTE = {
  reach: 5, // cells: the longest straight step of a path (on a slope; on flat land 2 are enough)
  flat: 0.05, hilly: 0.15, // a land's slope below which the short steps are enough; below which steps of 3 cells are
  eager: 2, // the search goes for the end this eagerly: it may take a path up to this many times the cheapest, and finds it many times sooner
  safe: 0.92, // a path climbs this share of its kind's grade at most (the rest is for rounding its corners)
  slope: 3, // a step at the full grade costs this many times its length more
  side: 2.5, steep: 0.6, // along a hillside a step costs this times the land's slope more; no way where the land is steeper than this
  dig: 0.75 * BRIDGE.cut, // m: between a step's two ends the land may lie this far from the straight line (a cut or a bank; less than a road's deepest cut: the fine land is rougher than the path's)
  old: 0.6, // a metre along a way that is there already costs this much
  turn: [0, 0, 10, 40, 60, 120, 140, 160], // m: what a turn costs, by sixteenths of a round (a hairpin: 6 or 7)
  corridor: 1200, wide: 3000, // m either side of the straight line between two points of the plan; the second try
  snap: 300, // m: an end this near an older way joins it
  look: 12, // a path's corner is taken out if the straight line to a cell up to this many of its cells ahead is as good a way
  step: 10, round: 2, // m between two points of a finished way; how many times its corners are cut
  over: 2.5, // m: a deck over water
  abut: 60, // m: a bridge's end stands this far outside the land it goes over (its abutment on firm ground)
  deck: 30, // m: a way's deck may run this high over the land (a viaduct); higher is an issue
};

// ---------------------------------------------------------------- the places
/** A place of the plan. kind: 'start', 'hub', 'village' (a hamlet: safe), 'town' (quests, trade), 'camp' (the Defenders', in the crater). */
export const PLACES = [
  { key: 'hope', name: 'Город Надежды', kind: 'start', at: p(3.0, 17.0) }, { key: 'port', name: 'Порт Рассвет', kind: 'hub', at: p(16.0, 16.4) },
  { key: 'ford', name: 'Тихий Брод', kind: 'village', at: p(7.9, 17.9) }, { key: 'yar', name: 'Красный Яр', kind: 'village', at: p(16.6, 11.0) },
  { key: 'hamlet', name: 'Лунный хутор', kind: 'village', at: p(3.4, 10.4) }, { key: 'post', name: 'Янтарная застава', kind: 'village', at: p(11.4, 11.6) },
  { key: 'refuge', name: 'Последний приют', kind: 'village', at: p(9.0, 9.0) },
  { key: 'fishers', name: 'Рыбачий', kind: 'town', at: p(2.6, 14.2) }, { key: 'oaks', name: 'Дубрава', kind: 'town', at: p(9.6, 18.9) },
  { key: 'gates', name: 'Южные Врата', kind: 'town', at: p(10.2, 16.9) },
  { key: 'west', name: 'Лагерь «Запад»', kind: 'camp', at: p(7.0, 4.8) }, { key: 'east', name: 'Лагерь «Восток»', kind: 'camp', at: p(13.0, 4.8) },
];
/**
 * The six dungeons' doors: key is the dungeon's in config/dungeon.js DUNGEONS (its name and levels are there). The
 * plan draws the last two in the half-ring's mountains: their doors stand at the foot of its inner wall, on the same
 * bearing from МИД, entered from the crater (their levels are the crater's).
 */
export const DOORS = [
  { key: 'bobr', at: p(6.2, 16.0) }, { key: 'minsk', at: p(17.4, 12.2) }, { key: 'wars', at: p(2.6, 9.2) },
  { key: 'msk', at: p(12.8, 9.4) }, { key: 'kiev', at: polar(4.3, 214) }, { key: 'throne', at: polar(4.3, 325) },
];
export const PORTAL = { key: 'warsaw', name: 'Портал в Варшаву', lv: [22, 45], at: p(17.4, 17.6) }; // Warsaw is not on the island: a place behind this
export const PLACE = {
  slope: 0.2, // a place stands on land no steeper than this (a dungeon's door: twice this, it may stand in a hillside)
  snap: 500, // m: it is moved at most this far from the plan's point to find such land (further is an issue)
  reach: 220, // m: a place this near a way is reached by it; one further gets a road of its own
};
// Side places by rule, as the plan lays them. Each kind: how far from a way it lies, m [from, to].
export const POI = {
  gap: 850, lesser: 700, // m between two of them; between two of farm, ghost, odd, spring
  town: 700, // m from a place of the plan or a dungeon's door
  tries: 6000, // how many points are tried for one kind in one land
  steep: 0.35, // none on land steeper than this
  road: { boss: [900, 1e9], bossHeart: [500, 1e9], quest: [120, 800], mark: [250, 1e9], farm: [150, 1000], ghost: [100, 1e9], odd: [100, 1e9], spring: [100, 1e9] },
  foot: 900, // m: a hot spring lies this near the mountains
  near: 1000, quiet: 700, // m: the Tract has no stretch longer than `quiet` with nothing worth stopping for within `near` of it: a landmark is set by such a stretch
  by: [120, 420], // m: how far from the Tract such a landmark stands
};
export const WRECKS = { vary: [0.6, 0.8] }; // a wreck stands every `wreck` m of a land's paved road, times a number from the first of these up to their sum
export const PACKS = { gap: 780, town: 600, start: 1300, door: 500, poi: 450, tries: 9000, coast: 350, steep: 0.5 }; // m between two packs; from a town, the start, a door, a side place; how near the sea a kind of the coast stands; no pack on steeper land

// ---------------------------------------------------------------- what the test holds the world to
export const PROOF = {
  eye: 6, // m over the ground: from this high nothing of the crater may be seen from outside the rim (her head in a jump, a lorry's roof)
  tract: 0.9, // this share of the Tract's length at least lies within POI.near m of a place worth stopping for (the plan has 0.95)
  forest: 0.05, // a land's share of forest is this near the plan's
  // the first zone rolls (ROLL): in the meadows at least the second share of the squares of 400 m rises and falls by
  // the first m or more (the plain of old: a third of them), and somewhere by `crest` m; of their open land at least
  // field[1] is no steeper than field[0] (a farm's field: config/kits.js)
  roll: [10, 0.85], crest: 30, field: [0.18, 0.7],
  // the half-ring's mountains (MOUNTS): its crest rises to `top` m somewhere; `summits` of its summits stand `rise` m
  // over the saddles on either side; the far range is `far` times as high as the one by the pass (their means);
  // where the view from Город Надежды to МИД crosses it, it is `notch` m under the highest of it within 15 degrees
  // round МИД (the spire stands over a notch); broken: any stretch of the raised crest so many degrees long rises
  // and falls by so many m (no level top); gate: m: a summit this high on each side of the pass, within MOUNTS.pass
  // degrees of it; spire: m МИД's spire stands over the highest summit
  mounts: { top: 2300, summits: 8, rise: 250, far: 1.6, notch: 400, broken: [12, 250], gate: 1000, spire: 250 },
};
