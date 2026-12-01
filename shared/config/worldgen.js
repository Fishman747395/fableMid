// The numbers of the world's generator (shared/worldgen/*): a continent in a world of 10 x 10 km by the plan the owner
// chose, plan v8 «Хребет со льдом»: a ridge runs north to south down its middle, with two passes; МИД stands in a
// crater in the north behind a half-ring of mountains with one pass, Последний бастион at its foot. Two ways lead
// there from the south coast (Тихая Гавань, the port she arrives at; Город Надежды, the next town inland): the WEST way
// goes from heat to cold (the desert, the tundra, the ice land), the EAST way through the forest with its lake, the
// swamps and the sky crags; the passes join the two. A western isle lies across a strait and the trainee island Росток
// off the south-east coast (both only seen from here). The game plays it: shared/island.js.
// The plan's points are written here as it draws them: p(u, v) is a point of the plan's square of 1000 x 1000 (one
// unit: 10 m; u east, v south, from its north-west corner), polar(r, a) a point by its distance from МИД (km) and its
// bearing round МИД (degrees: 0 east, anticlockwise, north up). Both give the generator's own metres: x east, z south,
// the world's square round 0, 0 (the plan's middle); МИД is not there but at MID: every «how far from МИД» is fromMid().
// Units: metres, degrees where said, shares of 1.
import { sin, cos, RAD, hypot, bearing } from '../worldgen/det.js';
import { BRIDGE } from './world.js';

const UNIT = 10, MIDDLE = 500, KM = 1000; // (the plan's square is 1000 units of 10 m a side; the world's 0, 0 is its middle)
export const p = (u, v) => [Math.round((u - MIDDLE) * UNIT), Math.round((v - MIDDLE) * UNIT)];
export const MID = p(520, 125); // МИД's spire, m
export const polar = (r, a) => [MID[0] + Math.round(r * KM * cos(a * RAD)), MID[1] + Math.round(-r * KM * sin(a * RAD))];
/** How far a point is from МИД, m. */
export const fromMid = (x, z) => hypot(x - MID[0], z - MID[1]);
/** Where a point lies round МИД: its bearing, degrees 0..360 (as polar counts). */
export const roundMid = (x, z) => bearing(x - MID[0], z - MID[1]);

export const GEN = {
  size: 10000, // m: the world's square, the sea round the continent in it
  cell: 20, // m: a cell of the heights
  coarse: 2, // the erosion and the roads work on cells this many times as wide (40 m)
  seeds: [1, 2, 3], // the worlds the pictures and the test are made of
};
// Every layer has a stream of its own (noise or luck: seed ^ its number), so that a layer added later does not shift
// an older one. A number is a place of the seed's high bits: seeds below a million never meet another layer's stream.
export const STREAM = {
  rings: 1 << 20, borders: 2 << 20, shore: 3 << 20, hills: 4 << 20, rough: 5 << 20, crest: 6 << 20, forest: 7 << 20,
  lakes: 8 << 20, poi: 9 << 20, wrecks: 10 << 20, packs: 11 << 20, crag: 12 << 20, roll: 13 << 20, swell: 14 << 20,
  peaks: 15 << 20, spurs: 16 << 20, knolls: 17 << 20, stops: 18 << 20, ridge: 19 << 20,
};

// ---------------------------------------------------------------- the continent and the sea
// coast: the plan's shore, its points in their order round the continent (the generator rounds its corners:
// worldgen/plan.js); isles: the lands across the water, each a round of `r` m at `at`, drawn out by `stretch` along x
// and z, its shore wandering by `amp` of that with the waves of its own `seed` (the plan's blob)
export const ISLAND = {
  coast: [[470, 40], [560, 55], [640, 90], [705, 72], [785, 112], [825, 190], [800, 262], [852, 330], [884, 420], [842, 500], [874, 580], [834, 650],
    [852, 722], [800, 792], [742, 832], [712, 880], [650, 925], [600, 880], [545, 935], [470, 945], [390, 905], [320, 862], [276, 800], [228, 760],
    [248, 700], [200, 650], [240, 590], [214, 520], [262, 460], [230, 400], [272, 330], [240, 262], [300, 200], [342, 140], [400, 90]].map(q => p(q[0], q[1])),
  isles: [
    { key: 'west', name: 'Западный остров', at: p(108, 470), r: 620, stretch: [0.85, 1.35], amp: 0.15, seed: 21 },
    { key: 'rostok', name: 'Росток', at: p(905, 895), r: 400, stretch: [1, 1], amp: 0.2, seed: 9 },
  ],
  round: 6, // the coast's corners are rounded: so many points of a smooth curve between two of the plan's
  wander: 400, wave: 1000, // m: how far the shore wanders (at the noise's ±0.5), and the widest wave of it
  mid: 580, // m from МИД: nothing nearer is sea (the north sea lies behind the rift, never in it)
  cape: 110, // m: the half-ring's mountains reach this far past the shore into the sea at their crest (a cape: nobody looks or walks round its end)
  sea: { slope: 0.04, deep: 60 }, // the bottom falls this steep from the shore, to this deep
  beach: { h: 1.8, w: 110 }, // sand: below this height within this far of the sea
  ramp: 260, // m from the shore over which the hills (and the crater's floor) grow to their height
  least: 0.4, // m: the lowest land
};
// The borders wander: the ring in and out, the lands' borders every way. (The noise is ±0.5 at most, seldom over
// ±0.3; its mean wander is an eighth of these.)
export const WANDER = {
  wave: 1500, octaves: 4, // m: the widest wave of it; how many waves, each half as wide
  r: 130, // m: the rim and the crater's edge
  xy: 1100, // m: the lands' borders, along x and along z
  core: 40, // m: the edge of МИД's peak
};

// ---------------------------------------------------------------- the crater, the half-ring, the pass, the peak
// A ring round МИД; the north sea cuts it (МИД stands 0.6 km or more from the shore behind it): what is left is a
// half-ring whose two ends stand in the sea as capes (ISLAND.cape).
export const RIM = {
  in: 730, out: 1120, // m from МИД: the ring of mountains
  crest: 920, // m: where its crest runs
  wallIn: 180, wallOut: 200, // m: the wall's width from the crest down into the crater, and outward (the ring is all wall)
  h: 330, vary: 40, // m: the crest's height, and how much more or less along the ring
  crag: 0.3, cragWave: 150, // its sides' crags: this share of its height more or less; their widest wave, m
  least: 270, // m: the crest is nowhere lower (as the heights' cells of 20 m take it: the wall is steep), but in the pass: higher than anything outside it
  sharp: 0.5, // 0: a rounded ridge; 1: a roof
  wave: 2.1, // the crest's height changes about thirteen times round the ring
};
// The one way in, in the south (the plan's 520, 217), Последний бастион before it. Its floor is a trough through the
// rim: a ramp up from outside, a saddle, a ramp down into the crater; a road climbs each in bends.
export const PASS = {
  at: 270, half: 11, shoulder: 10, // degrees: its bearing, half its width, and how far its sides rise to the rim again
  h: 106, // m: the saddle. Everything outside the rim is lower: nothing of the crater is seen before one stands on it
  side: 0.06, // its sides are the rim's wall from this far up their rise (0: the trough's floor .. 1: the rim as everywhere)
  in: 360, out: 440, // m: the ramps' lengths, into the crater and outward
};
export const FOOT = { h: 54, bow: 0.5 }; // m: the land's height at the rim's foot, falling to the shore; how much steeper it falls by the mountains (0: evenly)
export const FLOOR = { rim: 86, rift: 54 }; // m: the crater's floor by the wall, and by the rift
// The rift round МИД's heart
export const RIFT = {
  r: 370, waves: [[7, 14], [13, 8]], // m from МИД; it waves: [how many times round, how far]
  half: 70, // m: half its width
  floor: 0.45, // the middle this share of its width is its floor, level (from there its walls rise to the land)
  h: -60, // m: its bottom
};
export const PEAK = {
  top: 110, foot: 280, // m from МИД: the flat top the spire stands on; where its slopes end (a road climbs them in bends)
  h: 86, // m: the top: a low mound in the crater's middle (a road climbs it in one bend). Lower than the rim's crest: only the spire is seen from outside
  heart: 52, // m: the land between the peak's foot and the rift
  sharp: 0.5, // 0: slopes rounded at both ends (steeper in the middle); 1: straight
  spire: 62, // m from МИД: no way runs nearer (the spire's foot stands there: config/island.js ISLE.spire)
};
// The ridge down the continent's middle (worldgen/plan.js, terrain.js): a wall of mountains along the plan's line
// `pts`, its crest `h` m high (more or less by `vary` along it), its foot `half` m either side of the line (the line
// wandering by `wander` m east and west, the foot by the share `swell` wider and narrower); over the last `ends` m of each end it runs out into the land. Nobody crosses it but by a pass
// (config/island.js ISLE.cliff: its sides are a belt of cliffs): a pass is a trough through it at `at`, `half` m either
// way along the ridge at its saddle's height `h`, its sides rising to the crest again over `shoulder` m more.
// mounts: its summits, as the half-ring's (MOUNTS: every: m along it between two and the share of that which is luck;
// tall: m over the crest; luck, wide, sharp as there); margin: m into it from its foot: none of the summits' rise
// nearer than the first, all from the second; spurs as MOUNTS'; clear: m from a pass's middle along the ridge: no
// summit's rise within the first, all of it from the second
export const RIDGE = {
  pts: [[505, 262], [512, 330], [497, 400], [505, 470], [492, 560], [500, 640], [496, 700], [505, 738]].map(q => p(q[0], q[1])),
  half: 380, h: 320, vary: 40, wander: 150, swell: 0.3, ends: 420, sharp: 0.5,
  passes: [
    { key: 'south', name: 'Южный перевал', at: p(498, 636), half: 110, shoulder: 190, h: 40 },
    { key: 'north', name: 'Северный перевал', at: p(500, 431), half: 110, shoulder: 190, h: 50 },
  ],
  side: 0.25, // a pass's sides are the ridge (not the pass) from this far up their rise
  mounts: { margin: [40, 260], lift: 40, most: 330, clear: [200, 420], spurs: [170, 300, 110],
    summits: [{ every: [900, 0.5], tall: 190, luck: 0.4, wide: 1.6, sharp: 0.45 }, { every: [330, 0.6], tall: 100, luck: 0.6, wide: 1.3, sharp: 0.5 }, { every: [150, 0.6], tall: 45, luck: 0.7, wide: 1.2, sharp: 0.4 }] },
};
// The half-ring's mountains (terrain.js raiseRim): its wall raised into a range of peaks once the water is done, as
// the rolling hills are, and only inside the rim (the land beside it keeps every height and slope it had). It is two
// ranges in one ring: by the pass a low one (the foothills: dark, bare); far from the pass, round the north, a high
// one under snow. From the south coast МИД's spire stands between them over a notch.
//   margin: m into the rim from its edge: none of the rise nearer than the first, all of it from the second on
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
//     its top (crown), so that the cliffs' belt and its ledges there are as gentle as they were
//   crown: by the pass the wall's top alone is raised: none of it up to the first degrees from the pass's middle
//     (its shoulders), all from the second; of the wall as it was, nothing under the first height m, all over the
//     second: the summits stand right over the pass, a gate of two mountains with the spire between them
//   gaps: where the view from a place of the plan crosses the ring towards МИД's spire ({from: a place's key, half,
//     keep}): degrees either side where only `keep` of the raise is left, and from where on all of it. None in plan v8:
//     from Тихая Гавань the view to МИД crosses the ring at the pass itself, the spire stands in the gate
export const MOUNTS = {
  margin: [30, 170], far: [52, 105], lift: [60, 150], most: 460,
  summits: [
    { every: [58, 0.5], tall: [130, 260], luck: 0.4, wide: 1.3, sharp: 0.45 },
    { every: [21, 0.6], tall: [70, 140], luck: 0.6, wide: 1, sharp: 0.5 },
    { every: [10, 0.6], tall: [30, 60], luck: 0.7, wide: 0.9, sharp: 0.4 },
  ],
  spurs: [150, 300, 120], pass: [26, 38], crown: [21, 28, 240, 300], gaps: [],
};
export const HILLS = { h: 42, wave: 1100, octaves: 3, more: 0.02 }; // m: a hill's height where a land's `hilly` is 1; the widest wave; (half the land is flat: the noise below -more)
export const ROUGH = { h: 6, wave: 800, octaves: 3, crag: 1 }; // m: the small unevenness, its widest wave; on a mountain it is this many times as much
// The rolling land: hills on the scale she sees round her. HILLS are a kilometre wide and flat half the time, and the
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
export const ROLL = { wave: 560, fine: [0.45, 0.35], soft: 0.025, top: 0.2, swell: [1800, 0.6, 1.3], coast: [70, 300], place: [170, 380], lake: [0.12, 0.4] };

// The knolls (worldgen/knolls.js): hills that stand by themselves over the rolling land, laid once the water is done
// and before the ways are found: a road winds between them or climbs a shoulder of one, and what lies behind a knoll
// is hidden until she is round it. One is tried in every
// square of `every` m of a land that has them (lands: [share of the squares that get one, its height m from, to, and
// its own `wide` if it is not everybody's: the crags' stand steep]);
// every `big`-th is `tall` times as high; its foot reaches `wide` m a metre of its height (its steepest side is about
// 1.57 / wide: a car climbs it, a field does not lie on it), drawn out along one side up to `long` times (a ridge);
// none within `place` m of a place of the plan or of a settlement's plan point [none, whole], within `coast` m of the
// sea, by a lake (as ROLL.lake), nor in the view from the start (FOREST.view) and `view` m beside it, nor with its foot within `rail` m of the railway's line of the plan
// (an embankment climbs a quarter as steep as a road: it cannot wind round a hill)
export const KNOLLS = {
  every: 620, lands: { hope: [0.6, 12, 22], meadows: [0.72, 16, 32], desert: [0.5, 10, 20], woods: [0.4, 12, 24], tundra: [0.4, 10, 18], ice: [0.5, 10, 20], crags: [0.8, 26, 38, 3.4] }, big: 5, tall: 1.7, wide: 8, long: 2.2,
  place: [230, 430], coast: [120, 360], view: 120, rail: 200,
  // set: the knolls of the plan, raised whatever the rule says (the mine's hillside by Тихая Гавань: its door stands in its foot)
  set: [{ at: p(752, 789), h: 46, r: 230, long: 1.3, turn: 0.6 }],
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
  lands: ['hope', 'meadows', 'woods'], every: 330, first: 260, off: [110, 320], along: 140, slope: 0.16, coast: 150, place: 280, apart: 240, way: 100, reach: 460, pack: 150,
  ring: 150, rise: 1, eye: 2, meet: 0.035, forks: 140,
  kinds: [['inn', 'flat'], ['camp', 'hid'], ['ruin', 'top'], ['tower', 'top'], ['shrine', 'flat'], ['camp', 'hid'], ['mill', 'flat']],
};
// The villas' spots (shared/villas.js; config/villa.js): set after the stops by the same walk along the same roads
// (worldgen/stops.js layStops with these numbers; each is one more of W.stops, kind 'villa', with a lane of its own):
// every `every` m of a road, on level ground far round it (the land within `flat` m no more than `lift` m over or
// under it: a villa's lot is levelled into the land), `apart` m from any other stop, `most` of them at most; and no
// two as far from the start within `band` m of each other: they are spread along the player's way, one for about
// three levels of the zone.
export const VILLA_STOPS = {
  ...STOPS, every: 300, first: 300, off: [150, 400], along: 220, slope: 0.1, place: 300, apart: 250, band: 300, way: 140, reach: 600,
  flat: 70, lift: 10, most: 6, kinds: [['villa', 'flat']],
};

// ---------------------------------------------------------------- the lands
export const LAND = { sea: 0, hope: 1, meadows: 2, desert: 3, woods: 4, tundra: 5, ice: 6, swamps: 7, pass: 8, crags: 9, isle: 10, heart: 11, rim: 12, peak: 13, rift: 14, ridge: 15 };
// Where a land lies: the plan's region, a polygon of its points (the borders wander by WANDER.xy); a point of the
// continent in no region is of the region nearest to it.
const poly = (...pts) => ({ pts: pts.map(q => p(q[0], q[1])) });
/**
 * The lands by the player's two ways, and what is not a land (the pass, the rim, the peak, the rift, the ridge). lv:
 * the levels it is for; tier: its creatures' (config/bestiary.js TIER); kinds: [a kind of SPECIES, where: 'coast' by
 * the sea, 'foot' on its upland (BIOME.high), none: anywhere; a sort of the kind (config/bestiary.js SUBS): its packs
 * are all of it]; where: its region of the plan (above); inside: within the crater;
 * hilly: how hilly (HILLS.h times it); roll: m: how high its rolling hills are (ROLL); forest: the share of it under
 * thick forest; damp: how wet its ground is by itself, 0..1; soft: how easily water cuts it (1: as everywhere);
 * high: m above which its ground is its upland; snow: its ground lies under snow (BIOME.snow) whatever its height;
 * wreck: m between two wrecked cars on its paved roads; boss: the plan's place of its field boss;
 * poi: [bosses, races, side quests, landmarks]; farm, ghost, odd, spring: how many of each.
 */
export const LANDS = [
  { key: 'sea', name: 'Море' },
  { key: 'hope', name: 'Берег Гавани', lv: [5, 10], tier: 'D', kinds: [['wolf'], ['wispBlue'], ['wispRed'], ['kraken', 'coast']], where: poly([570, 760], [760, 760], [712, 870], [600, 870], [570, 885]), roll: 10, hilly: 0.5, forest: 0.26, damp: 0.25, high: 24, wreck: 1500, poi: [0, 1, 2, 2], farm: 3 },
  { key: 'meadows', name: 'Южные луга', lv: [10, 18], tier: 'D', kinds: [['orc'], ['skeleton'], ['wolf'], ['yeti', 'foot'], ['kraken', 'coast'], ['skeleton', 'coast', 'pirate']], where: poly([330, 800], [470, 760], [570, 760], [570, 885], [480, 920], [340, 870]), roll: 15, hilly: 0.8, forest: 0.22, damp: 0.2, high: 26, wreck: 1300, boss: p(400, 880), poi: [1, 1, 2, 2], farm: 3, ghost: 1, spring: 1 },
  { key: 'desert', name: 'Пустыня', lv: [15, 30], tier: 'C', kinds: [['salamander'], ['predator']], where: poly([250, 470], [470, 480], [470, 740], [330, 790], [250, 720], [220, 600]), roll: 13, hilly: 0.9, forest: 0.02, damp: 0, soft: 1.6, high: 44, wreck: 900, boss: p(290, 560), poi: [1, 1, 3, 3], farm: 1, ghost: 2 },
  { key: 'woods', name: 'Лес и озеро', lv: [15, 30], tier: 'C', kinds: [['unicorn'], ['nightmare']], where: poly([530, 450], [820, 430], [862, 570], [820, 700], [560, 720], [530, 600]), roll: 11, hilly: 0.7, forest: 0.68, damp: 0.35, high: 44, wreck: 900, boss: p(760, 620), poi: [1, 1, 3, 3], farm: 1, ghost: 2, spring: 1 },
  { key: 'tundra', name: 'Тундра', lv: [30, 40], tier: 'B', kinds: [['centaur'], ['wolf', '', 'ice']], where: poly([262, 335], [470, 325], [470, 470], [255, 460]), roll: 9, hilly: 0.6, forest: 0.05, damp: 0.15, high: 52, wreck: 700, boss: p(290, 430), poi: [1, 1, 2, 2], ghost: 2 },
  { key: 'ice', name: 'Ледяной край', lv: [40, 55], tier: 'B', kinds: [['wolf', '', 'ice'], ['yeti', '', 'snow'], ['cerberus']], where: poly([290, 120], [360, 90], [450, 150], [470, 330], [262, 335], [250, 240]), roll: 12, hilly: 0.8, forest: 0.07, damp: 0.1, high: 56, snow: true, wreck: 600, boss: p(300, 260), poi: [1, 1, 2, 3], ghost: 2, odd: 1 },
  { key: 'swamps', name: 'Болота', lv: [30, 45], tier: 'B', kinds: [['naga']], where: poly([560, 270], [790, 230], [860, 330], [840, 430], [560, 430]), hilly: 0.15, forest: 0.44, damp: 0.6, soft: 0.6, high: 50, wreck: 650, boss: p(620, 330), poi: [1, 1, 3, 3], ghost: 3, spring: 1 },
  { key: 'pass', name: 'Перевал', soft: 0.3, wreck: 400 },
  { key: 'crags', name: 'Небесные утёсы', lv: [45, 60], tier: 'A', kinds: [['angel'], ['djinn']], where: poly([590, 170], [780, 120], [820, 230], [590, 270]), roll: 16, hilly: 0.9, forest: 0.08, damp: 0.05, high: 62, wreck: 500, boss: p(700, 150), poi: [1, 1, 2, 3], ghost: 2, odd: 2 },
  { key: 'isle', name: 'Острова', roll: 10, hilly: 0.7, forest: 0.4, damp: 0.25, high: 30 },
  { key: 'heart', name: 'Кратер МИДа', lv: [60, 100], tier: 'S', kinds: [['dragon'], ['deathTyrant']], inside: true, hilly: 0.25, forest: 0, damp: 0, high: 80, wreck: 220, poi: [1, 0, 2, 2], odd: 3 },
  { key: 'rim', name: 'Кольцо гор', soft: 0.5, wreck: 600 },
  { key: 'peak', name: 'МИД', soft: 0.5, wreck: 200 },
  { key: 'rift', name: 'Разлом' },
  { key: 'ridge', name: 'Хребет', soft: 0.5, wreck: 600 },
];
// What the ground of a land is, by its height and wetness (the look of each in each land is the picture's task).
export const BIOME = { sea: 0, beach: 1, plain: 2, wet: 3, high: 4, forest: 5, rock: 6, snow: 7, salt: 8 }; // (salt: the frozen lake's ice, level)
export const GROUND = {
  reach: 300, // m from a lake the ground is wetter
  wet: 0.5, // wetness (0..1) from which the ground is a land's wet one
  rock: 0.75, // a slope from which it is bare rock
  snow: 470, // m: snow lies above this (on the summits of the half-ring and of the ridge: MOUNTS, RIDGE)
};
export const FOREST = {
  wave: 1400, octaves: 4, // m: the widest wave of the forests' patches
  wet: 0.2, steep: 0.5, // the forest likes wet ground this much, and dislikes a slope this much (a slope of 1 counts as -steep)
  none: 0.7, // no forest on a slope steeper than this
  edge: 0.05, // how soft a forest's edge is (in the noise's units): from thin to thick over this
  // The view from Тихая Гавань: from its place of the plan towards МИД, for `len` m, no forest grows (nor a tree of
  // the zone's kits: island-kits.js) within `w` m [at the place, more a metre on] of the line, its edge wandering by
  // `wander` of that (the forests' own noise) and thinning out over `soft` m past it: from the quay she sees the
  // half-ring and МИД's spire over the meadows and the forest's lake, east of the ridge
  view: { from: 'harbour', len: 1500, w: [60, 0.1], wander: 0.4, soft: 60 },
};
// Darkness by the distance to МИД (the look's task later): [m from МИД, darkness 0..1], straight between two of them.
// Bright on the south coast, darker with every land nearer МИД (the ice, the swamps, the crags), dusk in the crater,
// night at МИД.
export const GLOOM = [[0, 1], [110, 1], [370, 0.9], [730, 0.78], [1120, 0.58], [2600, 0.34], [4600, 0.12], [6400, 0]];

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
export const LAKES = [{ at: p(700, 622), a: 440, b: 420, name: 'Лесное озеро' }];
export const LAKE = {
  dig: 7, // m: a plan's lake is this deep in its middle
  wander: 0.18, // its shore wanders by this share of its size
  depth: 0.3, area: 9000, // water deeper than this over at least this many m² is a lake; less is filled with earth (and any hollow of the mountains)
};
export const SALT = { at: p(356, 204), a: 250, b: 200, name: 'Замёрзшее озеро' }; // the frozen lake of the ice land: level ice to walk and drive (BIOME.salt): half its length and width

// ---------------------------------------------------------------- the roads
/** The kinds of ways. grade: the steepest it climbs (a paved road's: the game's own BRIDGE.grade); paved: a road (wrecks stand on it). */
export const WAYS = {
  tract: { grade: BRIDGE.grade, paved: true }, // the player's ways: from Тихая Гавань to Город Надежды, from there west and east round the ridge to Последний бастион, and through the rim's pass to МИД
  side: { grade: BRIDGE.grade, paved: true }, // over a pass of the ridge from the one way to the other; to a place off a way
  rail: { grade: 0.04 }, // a railway's embankment to walk and drive (plan v8 has none; the kind is kept for the roads' code)
  lane: { grade: BRIDGE.grade }, // a dirt lane from a road to a stop (worldgen/stops.js), to the mine's door: as a road climbs (where two ways meet at two slopes their beds blend: no steeper)
};
// The ways of the plan, in the order they are laid (a later one joins an older one it meets). pts: the points it goes
// through (a place of the plan that lies on its line is one more); straight: 'bridge': not a path over the land but
// a straight deck from its first point to its second; through: the land (LAND) it goes over: its two ends are moved
// along its line to just outside that land. A place no way reaches gets a side road of its own (PLACE.reach).
// The Tract is the first drive: from Тихая Гавань's quay to Город Надежды. From there the west way (the desert, the
// tundra, the ice land) and the east way (the forest by its lake, the swamps, under the crags) lead round the ridge
// to Последний бастион; the two side roads cross the ridge by its passes; the gate's road climbs from the bastion
// through the rim's pass, bridges the rift and ends on МИД's square, before the spire (whose foot is a wall) on the
// side it comes from.
const HARBOUR = p(640, 904), HOPE = p(500, 800), OUTPOST = p(330, 620), COVE = p(700, 560), STEPPE = p(370, 400), WINTER = p(365, 235), REFUGE = p(680, 350), BASTION = p(520, 250);
const RIFT_S = [polar(0.47, 262), polar(0.27, 262)], PIT = p(739, 802);
export const WAY_LIST = [
  { id: 'tract', kind: 'tract', name: 'Тракт', pts: [HARBOUR, p(580, 842), HOPE] },
  { id: 'west', kind: 'tract', name: 'Западный путь', pts: [HOPE, p(424, 738), OUTPOST, p(306, 500), STEPPE, p(351, 300), WINTER, p(440, 232), BASTION] },
  { id: 'east', kind: 'tract', name: 'Восточный путь', pts: [HOPE, p(600, 716), p(640, 640), COVE, p(724, 454), REFUGE, p(600, 292), BASTION] },
  { id: 'south', kind: 'side', name: 'Южный перевал', pts: [OUTPOST, p(420, 642), p(498, 636), p(600, 602), COVE] },
  { id: 'north', kind: 'side', name: 'Северный перевал', pts: [STEPPE, p(440, 432), p(500, 431), p(580, 402), REFUGE] },
  { id: 'gate', kind: 'tract', name: 'Дорога к МИДу', pts: [BASTION, polar(0.92, 270), RIFT_S[0]] },
  { id: 'bridge', kind: 'tract', name: 'Мост через разлом', straight: 'bridge', through: LAND.rift, pts: RIFT_S },
  { id: 'mid', kind: 'tract', name: 'Дорога к МИДу', pts: [RIFT_S[1], polar(0.075, 262)] },
  { id: 'ring-w', kind: 'side', name: 'Кольцо кратера', pts: [polar(0.55, 262), polar(0.6, 242), polar(0.63, 224)] },
  { id: 'ring-e', kind: 'side', name: 'Кольцо кратера', pts: [polar(0.55, 262), polar(0.6, 290), polar(0.63, 312)] },
  { id: 'pit', kind: 'lane', name: 'Дорога к шахте', pts: [PIT, p(692, 858), HARBOUR] },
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
  corridor: 700, wide: 1800, // m either side of the straight line between two points of the plan; the second try
  snap: 110, // m: an end this near an older way joins it
  look: 12, // a path's corner is taken out if the straight line to a cell up to this many of its cells ahead is as good a way
  step: 10, round: 2, // m between two points of a finished way; how many times its corners are cut
  over: 2.5, // m: a deck over water
  abut: 60, // m: a bridge's end stands this far outside the land it goes over (its abutment on firm ground)
  deck: 30, // m: a way's deck may run this high over the land (a viaduct); higher is an issue
};

// ---------------------------------------------------------------- the places
/**
 * A place of the plan. kind: 'start' (Город Надежды: the elder's town, the tasks), 'hub' (a big town: the port, the
 * bastion), 'town' (quests, trade), 'village' (a hamlet: safe), 'camp' (a post: a few tents by the road), 'pit' (the
 * mine's door: the mine itself is a map of its own). shore: m [from, to]: it stands this far from the sea (a port);
 * flat: m: the ground is levelled this far round it; town: m: a city's own round within that, free of all that is laid
 * by rule (config/island.js ISLE.cities; the port's level ground reaches further: the quay, the drill line and the
 * obstacle course lie on it).
 */
export const PLACES = [
  { key: 'harbour', name: 'Тихая Гавань', kind: 'hub', at: HARBOUR, shore: [70, 130], flat: 190, town: 90 }, { key: 'hope', name: 'Город Надежды', kind: 'start', at: HOPE, flat: 120, town: 120 },
  { key: 'sands', name: 'Песчаный форпост', kind: 'town', at: OUTPOST }, { key: 'cove', name: 'Лесная заводь', kind: 'town', at: COVE },
  { key: 'steppe', name: 'Степной лагерь', kind: 'town', at: STEPPE }, { key: 'winter', name: 'Зимовье', kind: 'town', at: WINTER },
  { key: 'refuge', name: 'Болотный приют', kind: 'town', at: REFUGE }, { key: 'bastion', name: 'Последний бастион', kind: 'hub', at: BASTION, flat: 70 },
  // the settlements between the towns, one on every road, and the posts at the ridge's two passes
  { key: 'well', name: 'Сухой колодец', kind: 'village', at: p(424, 738) }, { key: 'mill', name: 'Мельница', kind: 'village', at: p(600, 716) },
  { key: 'stones', name: 'Каменный брод', kind: 'village', at: p(306, 500) }, { key: 'gat', name: 'Гать', kind: 'village', at: p(724, 454) },
  { key: 'icepost', name: 'Обледенелый пост', kind: 'camp', at: p(351, 300) }, { key: 'cragpost', name: 'Утёсный пост', kind: 'camp', at: p(600, 292) },
  { key: 'gates', name: 'Южная застава', kind: 'camp', at: p(498, 643) }, { key: 'northgate', name: 'Северная застава', kind: 'camp', at: p(500, 437) },
  // the south coast's own villages (the first tasks send her to their people)
  { key: 'ford', name: 'Тихий Брод', kind: 'village', at: p(580, 842) }, { key: 'fishers', name: 'Рыбачий', kind: 'village', at: p(368, 852) },
  { key: 'oaks', name: 'Дубрава', kind: 'village', at: p(520, 900) },
  { key: 'west', name: 'Лагерь «Рубеж»', kind: 'camp', at: polar(0.61, 238) }, // (the Defenders' camp inside the crater: who falls there rises there)
  { key: 'pit', name: 'Шахта', kind: 'pit', at: PIT },
];
/**
 * The dungeons' doors: key is the dungeon's in config/dungeon.js DUNGEONS (its name and levels are there; the list is
 * the game's own, a player's seals are kept by it). By the plan's places, deeper as the lands' levels rise: the keep's
 * casemates on a lane east of Город Надежды, the amber maze under the dunes (the plan's crypt), the flooded mines in
 * the swamps (its sunken temple), the crystal caves at the rim's foot in the ice land (its ice cave), the ash barrows
 * in the crags by Последний бастион, the tyrant's throne inside the crater. (The mine by Тихая Гавань is no dungeon
 * of this list: PLACES `pit`.) The island names where she stands before each: W.dunDoors (island.js).
 */
export const DOORS = [
  { key: 'bobr', at: p(545, 770) }, { key: 'wars', at: p(300, 722) }, { key: 'minsk', at: p(780, 360) },
  { key: 'msk', at: p(420, 175) }, { key: 'kiev', at: p(640, 215) }, { key: 'throne', at: p(540, 150) },
];
// The plan's places by Город Надежды that are no settlements: where the portals to Minsk and Warsaw of the old world
// stand (shared/map-ways.js), and the daily boss's stone (shared/daily-arena.js)
export const BY_HOPE = { portals: p(476, 768), arena: p(424, 828) };
// The ferry to the western isle (the plan's dotted line; the isle is not played yet): its landing on the continent
export const FERRY = { at: p(236, 566), to: p(160, 500), name: 'Паром' };
export const PLACE = {
  slope: 0.2, // a place stands on land no steeper than this (a dungeon's door: twice this, it may stand in a hillside)
  fade: 60, // m past a town's footprint (PLACES `flat`) over which its level meets the land
  snap: 360, // m: it is moved at most this far from the plan's point to find such land (further is an issue)
  reach: 160, // m: a place this near a way is reached by it; one further gets a road of its own
  lane: 40, // m: the same for a dungeon's door, which a lane comes up to
};
// Side places by rule, as the plan lays them. Each kind: how far from a way it lies, m [from, to].
export const POI = {
  gap: 420, lesser: 360, // m between two of them; between two of farm, ghost, odd, spring
  town: 330, // m from a place of the plan or a dungeon's door
  tries: 6000, // how many points are tried for one kind in one land
  steep: 0.35, // none on land steeper than this
  road: { boss: [300, 1e9], bossHeart: [120, 1e9], quest: [100, 500], mark: [160, 1e9], farm: [120, 600], ghost: [100, 1e9], odd: [80, 1e9], spring: [100, 1e9] },
  foot: 2600, // m: a hot spring lies this near the half-ring's mountains
  near: 600, quiet: 500, // m: the Tract has no stretch longer than `quiet` with nothing worth stopping for within `near` of it: a landmark is set by such a stretch
  by: [100, 300], // m: how far from the Tract such a landmark stands
};
export const WRECKS = { vary: [0.6, 0.8] }; // a wreck stands every `wreck` m of a land's paved road, times a number from the first of these up to their sum
export const PACKS = { gap: 330, town: 260, start: 330, door: 160, poi: 150, tries: 9000, coast: 260, steep: 0.5 }; // m between two packs; from a town, the start, a door, a side place; how near the sea a kind of the coast stands; no pack on steeper land

// ---------------------------------------------------------------- what the test holds the world to
export const PROOF = {
  eye: 6, // m over the ground: from this high nothing of the crater may be seen from outside the rim (her head in a jump, a lorry's roof)
  tract: 0.9, // this share of the ways' length at least lies within POI.near m of a place worth stopping for
  forest: 0.08, // a land's share of forest is this near the plan's (the lands are small: a few squares of forest more or less)
  // the first zone rolls (ROLL): in the meadows at least the second share of the squares of 400 m rises and falls by
  // the first m or more, and somewhere by `crest` m; of their open land at least field[1] is no steeper than
  // field[0] (a farm's field: config/kits.js)
  roll: [8, 0.75], crest: 22, field: [0.18, 0.7],
  // the half-ring's mountains (MOUNTS): its crest rises to `top` m somewhere; `summits` of its summits stand `rise` m
  // over the saddles on either side; the far range is `far` times as high as the one by the pass (their means);
  // broken: any stretch of the raised crest so many degrees long rises
  // and falls by so many m (no level top); gate: m: a summit this high on each side of the pass, within MOUNTS.pass
  // degrees of it; spire: m МИД's spire stands over the highest summit
  mounts: { top: 560, summits: 3, rise: 60, far: 1.15, broken: [40, 60], gate: 330, spire: 250 },
  // the ridge (RIDGE): its crest is `crest` m high at least all along but at its passes and its ends (no way over it:
  // config/island.js ISLE.cliff), and a pass's saddle no higher than `saddle` m
  ridge: { crest: 270, saddle: 100 },
  // the plan's layout: a town stands within `town` m of its point of the plan; the drive from Тихая Гавань to Город
  // Надежды is `first` m of road at most; each way from Город Надежды to Последний бастион `way` m [least, most]
  plan: { town: 300, first: 2300, way: [6500, 11000] },
};
