// The numbers of the new world's generator (shared/worldgen/*): an island 20 x 20 km, fallen МИД on a peak in the middle
// of a crater, a ring of mountains round it with one pass, the game's start in Город Надежды in the south-west corner.
// The game does not read this yet: stage 1 draws pictures of it (tools/worldgen/render.mjs).
// The plan the owner approved is tools/worldgen/plan-map.py (world-plan-v6.jpg). Its points are written here as it
// writes them: p(x, y) is a point of the plan (km from its north-west corner, y south), polar(r, a) a point by its
// distance from МИД (km) and its bearing (degrees: 0 east, anticlockwise, north up). Both give the generator's own
// metres: x east, z south, МИД at 0, 0.
// Units: metres, degrees where said, shares of 1.
import { sin, cos, RAD } from '../worldgen/det.js';
import { BRIDGE } from './world.js';

const KM = 1000, MID = 10; // (the plan's square is 20 km a side, МИД in its middle)
export const p = (px, py) => [Math.round((px - MID) * KM), Math.round((py - MID) * KM)];
export const polar = (r, a) => [Math.round(r * KM * cos(a * RAD)), Math.round(-r * KM * sin(a * RAD))];

export const GEN = {
  size: 20000, // m: the world's square, the sea round the island in it
  cell: 20, // m: a cell of the heights
  coarse: 2, // the erosion and the roads work on cells this many times as wide (40 m)
  seeds: [1, 2, 3], // the worlds the pictures and the test are made of
};
// Every layer has a stream of its own (noise or luck: seed ^ its number), so that a layer added later does not shift
// an older one. A number is a place of the seed's high bits: seeds below a million never meet another layer's stream.
export const STREAM = {
  rings: 1 << 20, arcs: 2 << 20, shore: 3 << 20, hills: 4 << 20, rough: 5 << 20, crest: 6 << 20, forest: 7 << 20,
  lakes: 8 << 20, poi: 9 << 20, wrecks: 10 << 20, packs: 11 << 20, crag: 12 << 20,
};

// ---------------------------------------------------------------- the island and the sea
export const ISLAND = {
  w: 8400, e: 9500, n: 9400, s: 9400, // m from МИД to the shore each way before it wanders (the plan's sea: 1.6 km wide in the west, 0.5 in the east, 0.6 north and south)
  corner: 18900, cut: 0.7, // |x| + |z| beyond this is sea (the three corners that are not the port's), counted times this
  wander: 1300, wave: 3333, // m: how far the shore wanders (at the noise's ±0.5), and the widest wave of it
  box: [3800, 9250], // m: the port's corner (x and z between these) is land whatever the noise says
  isles: [[...p(0.8, 16.2), 360], [...p(0.9, 12.0), 220], [...p(0.7, 6.0), 280], [...p(0.9, 8.9), 180]], // x, z, radius: the islets off the west coast
  isleWander: 250, isleH: 24, // m: an islet's shore wanders this far; its top
  sea: { slope: 0.04, deep: 60 }, // the bottom falls this steep from the shore, to this deep
  beach: { h: 1.8, w: 140 }, // sand: below this height within this far of the sea
  ramp: 400, // m from the shore over which the hills grow to their height
  least: 0.4, // m: the lowest land
};
// The borders wander: the rings in and out, the lands' borders round.
export const WANDER = {
  wave: 5000, octaves: 4, // m: the widest wave of it; how many waves, each half as wide
  r: 700, // m: the rim and the crater's edge (at the noise's ±0.5)
  a: 24, // degrees: the borders between the lands
  core: 300, // m: the edge of МИД's peak
};

// ---------------------------------------------------------------- the crater, the rim, the pass, the peak
export const RIM = {
  in: 4900, out: 5750, // m from МИД: the ring of mountains
  crest: 5300, // m: where its crest runs
  wallIn: 400, wallOut: 450, // m: the wall's width from the crest down into the crater, and outward (the ring is all wall)
  h: 560, vary: 70, // m: the crest's height, and how much more or less along the ring
  crag: 0.3, cragWave: 300, // its sides' crags: this share of its height more or less; their widest wave, m (the spurs' too)
  least: 430, // m: the crest is nowhere lower, but in the pass: higher than anything outside it
  sharp: 0.5, // 0: a rounded ridge; 1: a roof
  wave: 2.1, // the crest's height changes about thirteen times round the ring
};
// The one way in, in the north-west. Its floor is a trough through the rim: a ramp up from outside, a saddle, a ramp
// down into the crater; a road climbs each in hairpins.
export const PASS = {
  at: 140, half: 3.5, shoulder: 5, // degrees: its bearing, half its width, and how far its sides rise to the rim again
  h: 245, // m: the saddle. Everything outside the rim is lower: nothing of the crater is seen before one stands on it
  side: 0.2, // its sides are the rim's wall from this far up their rise (0: the trough's floor .. 1: the rim as everywhere)
  in: 1000, out: 1150, // m: the ramps' lengths, into the crater and outward
};
export const FOOT = { h: 80, bow: 0.5 }; // m: the land's height at the rim's foot, falling to the shore; how much steeper it falls by the mountains (0: evenly)
export const FLOOR = { rim: 60, rift: 25 }; // m: the crater's floor by the wall, and by the rift: sunk below the lands outside
export const RIFT = {
  r: 2300, waves: [[7, 130], [13, 80]], // m from МИД; it waves: [how many times round, how far]
  half: 90, // m: half its width
  h: -160, // m: its bottom; the crater's waters fall into it
};
export const PEAK = {
  top: 900, foot: 2050, // m from МИД: the flat top the city stands on; where its slopes end
  h: 260, // m: the top. Lower than the rim's crest: the city is seen from the pass, not from outside
  heart: 30, // m: the land between the peak's foot and the rift
  sharp: 0.5, // 0: slopes rounded at both ends (steeper in the middle); 1: straight
};
export const SPURS = {
  list: [[26, 8400], [112, 7500]], // a bearing, and how far from МИД it ends: they part the lands, the Tract rounds their tips
  from: 5400, shoulder: 5600, // m: where a spur leaves the rim; from where it narrows
  w: 550, tip: 140, wander: 500, // m: half its width at the rim, at its tip; how far its sides wander
  h: 195, low: 0.45, // m: its ridge at the rim; this share of it at the tip
};
export const CLIFFS = {
  arc: [163, 200], // degrees: west of the crater the mountains reach the sea: no way from Город Надежды north to the pass
  h: 150, rough: 0.25, crag: 25, // m: their tops; this share more or less; their crags, m (the highest stays below the pass's saddle)
  edge: 350, shore: 70, // m: they rise over this far from their sides; from the sea (a cliff)
};
export const HILLS = { h: 70, wave: 1430, octaves: 3, more: 0.02 }; // m: a hill's height where a land's `hilly` is 1; the widest wave; (half the land is flat: the noise below -more)
export const ROUGH = { h: 6, wave: 800, octaves: 3, crag: 1 }; // m: the small unevenness, its widest wave; on a mountain it is this many times as much

// ---------------------------------------------------------------- the lands
export const LAND = { sea: 0, hope: 1, meadows: 2, bay: 3, canyons: 4, moon: 5, steppe: 6, swamps: 7, pass: 8, crystal: 9, ash: 10, sky: 11, heart: 12, rim: 13, spur: 14, cliffs: 15, peak: 16, rift: 17 };
/**
 * The twelve lands by the player's way (1..12: the numbers of the plan's legend), and what is not a land (13..17).
 * lv: the levels it is for; tier: its creatures' (config/bestiary.js TIER); kinds: [a kind of SPECIES, where: 'coast' by
 * the sea, 'foot' by the mountains, none: anywhere]; arc: its bearings round МИД, degrees; inside: within the crater;
 * hilly: how hilly (HILLS.h times it); forest: the share of it under thick forest; damp: how wet its ground is by
 * itself, 0..1; soft: how easily water cuts it (1: as everywhere); lift: m its ground lies higher (a plateau);
 * high: m above which its ground is its upland; wreck: m between two wrecked cars on its paved roads;
 * poi: [bosses, races, side quests, landmarks]; farm, ghost, odd, spring: how many of each.
 */
export const LANDS = [
  { key: 'sea', name: 'Море' },
  { key: 'hope', name: 'Берег Надежды', lv: [1, 10], tier: 'D', kinds: [['wolf'], ['wispBlue'], ['wispRed'], ['kraken', 'coast']], arc: [200, 250], hilly: 0.6, forest: 0.3, damp: 0.25, high: 45, wreck: 4000, poi: [1, 2, 3, 3], farm: 4 },
  { key: 'meadows', name: 'Южные луга', lv: [10, 21], tier: 'D', kinds: [['orc'], ['skeleton'], ['yeti', 'foot']], arc: [250, 303], hilly: 1.0, forest: 0.24, damp: 0.2, high: 60, wreck: 3500, poi: [1, 2, 3, 3], farm: 4, ghost: 1, spring: 1 },
  { key: 'bay', name: 'Рассветная бухта', lv: [18, 24], tier: 'D', kinds: [['orc'], ['skeleton'], ['yeti', 'foot'], ['kraken', 'coast']], arc: [303, 333], hilly: 0.5, forest: 0.12, damp: 0.2, high: 45, wreck: 2500, poi: [1, 0, 2, 2], farm: 2 },
  { key: 'canyons', name: 'Красные каньоны', lv: [22, 33], tier: 'C', kinds: [['salamander'], ['predator']], arc: [333, 20], hilly: 1.4, forest: 0.07, damp: 0, soft: 1.8, lift: 40, high: 85, wreck: 2000, poi: [1, 2, 3, 3], farm: 1, ghost: 2 },
  { key: 'moon', name: 'Лунный лес', lv: [33, 44], tier: 'C', kinds: [['unicorn'], ['nightmare']], arc: [20, 54], hilly: 0.8, forest: 0.74, damp: 0.35, high: 65, wreck: 1800, poi: [1, 2, 3, 3], farm: 1, ghost: 2, spring: 1 },
  { key: 'steppe', name: 'Янтарная степь', lv: [45, 52], tier: 'B', kinds: [['centaur']], arc: [54, 112], hilly: 0.8, forest: 0.1, damp: 0.05, high: 60, wreck: 1300, poi: [1, 2, 3, 3], ghost: 3 },
  { key: 'swamps', name: 'Топи наг', lv: [52, 59], tier: 'B', kinds: [['naga']], arc: [112, 163], hilly: 0.15, forest: 0.46, damp: 0.6, soft: 0.6, high: 50, wreck: 1100, poi: [1, 2, 3, 3], ghost: 3, spring: 1 },
  { key: 'pass', name: 'Перевал', soft: 0.3, wreck: 600 },
  { key: 'crystal', name: 'Хрустальная пустошь', lv: [60, 70], tier: 'A', kinds: [['djinn']], arc: [140, 250], inside: true, hilly: 0.5, forest: 0, damp: 0.05, high: 75, wreck: 550, poi: [1, 1, 3, 3], ghost: 2, odd: 3 },
  { key: 'ash', name: 'Пепельные поля', lv: [70, 80], tier: 'A', kinds: [['cerberus']], arc: [250, 350], inside: true, hilly: 0.7, forest: 0.22, damp: 0.05, high: 75, wreck: 500, poi: [1, 1, 3, 3], ghost: 2, odd: 3 },
  { key: 'sky', name: 'Небесные руины', lv: [80, 89], tier: 'A', kinds: [['angel']], arc: [350, 140], inside: true, hilly: 0.6, forest: 0.14, damp: 0.1, high: 75, wreck: 450, poi: [1, 1, 3, 3], ghost: 3, odd: 4 },
  { key: 'heart', name: 'Сердце разлома', lv: [90, 100], tier: 'S', kinds: [['dragon'], ['deathTyrant']], inside: true, hilly: 0, forest: 0, damp: 0, high: 80, wreck: 300, poi: [1, 0, 2, 2], odd: 3 },
  { key: 'rim', name: 'Кольцо гор', soft: 0.5, wreck: 1000 },
  { key: 'spur', name: 'Отрог', soft: 0.5, wreck: 1000 },
  { key: 'cliffs', name: 'Западные утёсы', soft: 0.5, wreck: 1000 },
  { key: 'peak', name: 'МИД', soft: 0.5, wreck: 300 },
  { key: 'rift', name: 'Разлом' },
];
// What the ground of a land is, by its height and wetness (the look of each in each land is the picture's task).
export const BIOME = { sea: 0, beach: 1, plain: 2, wet: 3, high: 4, forest: 5, rock: 6, snow: 7, salt: 8 };
export const GROUND = {
  reach: 450, // m from a river or a lake the ground is wetter
  wet: 0.5, // wetness (0..1) from which the ground is a land's wet one
  rock: 0.75, // a slope from which it is bare rock
  snow: 470, // m: snow lies above this
};
export const FOREST = {
  wave: 2000, octaves: 4, // m: the widest wave of the forests' patches
  wet: 0.2, steep: 0.5, // the forest likes wet ground this much, and dislikes a slope this much (a slope of 1 counts as -steep)
  none: 0.7, // no forest on a slope steeper than this
  edge: 0.05, // how soft a forest's edge is (in the noise's units): from thin to thick over this
};
// Darkness by the distance to МИД (the look's task later): [m from МИД, darkness 0..1], straight between two of them.
// Bright at Город Надежды, permanent dusk in the crater, night at МИД.
export const GLOOM = [[0, 1], [900, 1], [2300, 0.88], [4900, 0.72], [5750, 0.45], [9900, 0]];

// ---------------------------------------------------------------- the water
// Where the plan drew a river, the generator cuts a valley for it and lets a spring out at its head; the water then
// runs by itself. w: the plan's width of it (how big it is, 6..15); fall: a waterfall where it leaves the rim;
// to: 'rift' for those of the crater (the others reach the sea); branch: it leaves another river.
const BANK = [p(17.05, 14.0), p(17.5, 14.8), p(17.85, 15.3), p(18.2, 15.9), p(18.75, 16.5), p(19.0, 16.8)]; // (the big river's last stretch, to the east sea)
export const RIVERS = [
  { pts: [p(6.6, 13.7), p(5.6, 14.8), p(4.6, 15.6), p(3.7, 16.4), p(2.7, 17.3), p(1.4, 17.6)], w: 9, fall: true }, // the Hope
  { pts: [p(8.0, 15.5), p(8.2, 16.6), p(7.8, 17.8), p(8.1, 19.6)], w: 8, fall: true },
  { pts: [p(15.9, 8.4), p(16.3, 9.3), p(16.1, 11.0), p(16.5, 12.8), ...BANK, p(19.4, 17.0), p(19.9, 17.15)], w: 15 }, // the big river, out of lake Kopey
  { pts: [p(11.4, 4.5), p(11.8, 3.2), p(11.3, 2.0), p(11.6, 0.4)], w: 8, fall: true },
  { pts: [p(15.3, 5.4), p(15.2, 4.2), p(14.6, 3.0), p(14.3, 1.9), p(14.5, 0.4)], w: 8 }, // out of the Moon lake
  { pts: [p(13.2, 15.4), p(13.4, 16.4), p(13.1, 17.6), p(13.0, 18.5), p(13.2, 19.7)], w: 7, fall: true },
  { pts: [p(4.4, 12.3), p(3.7, 13.0), p(2.9, 13.5), p(1.4, 13.7)], w: 6, fall: true },
  { pts: [p(7.0, 5.0), p(6.0, 4.3), p(4.6, 3.9), p(3.2, 3.3), p(1.4, 3.1)], w: 9, fall: true },
  { pts: [p(4.6, 3.9), p(3.4, 4.7), p(1.4, 5.1)], w: 7, branch: true },
  { pts: [p(8.4, 14.7), p(8.8, 13.2), p(9.2, 12.1)], w: 6, fall: true, to: 'rift' },
  { pts: [p(9.0, 5.2), p(9.2, 6.6), p(9.4, 7.8)], w: 6, fall: true, to: 'rift' },
  { pts: [p(14.9, 11.6), p(13.6, 11.2), p(12.2, 10.7)], w: 6, fall: true, to: 'rift' },
];
export const VALLEY = {
  cut: 0.45, head: 600, // a valley's floor lies this share of the land's height below it; from nothing at its head to that over this many m
  fall: 0.003, // a river's bed falls at least this much a metre
  w: 300, rise: 26, // m: at this far from its middle a valley's side is this much over its floor (and rises as the square of the distance)
  reach: 3.2, // its sides are cut this many widths out at most
  gorge: [p(16.3, 9.7), p(16.1, 11.0), p(16.5, 12.6)], gorgeW: 130, gorgeNear: 350, // the big river's gorge through the canyons: its width there; the river's points this near the line are of it
  branch: 400, rift: 250, // m: a branch begins this far down its line; a river of the crater is drawn on this far into the rift
};
export const ERODE = {
  steps: 10, // how many times the water runs over the land
  k: 0.0056, // how much of the way down to its lower neighbour a cell with one cell's water goes in a step; more water cuts as its square root more
  mix: 0.2, every: 2, // every so many steps the land is smoothed by this share (slopes creep)
};
export const RIVER = {
  land: 2.0e6, // m²: water from this much land is a river
  spring: 3.0e6, // m²: a spring at a plan's river's head gives the water of this much land
  w: [6, 46], // m: a river's width where it begins, and at most (it grows as the square root of its water)
};
// The plan's lakes: x, z, half its length east-west and north-south, its name. Each is dug where it lies; the water
// stands in it up to its lowest shore. Other lakes are where the water gathers by itself.
export const LAKES = [
  { at: p(15.9, 8.4), a: 420, b: 340, name: 'озеро Копей' }, { at: p(15.3, 5.4), a: 480, b: 360, name: 'Лунное озеро' }, { at: p(13.0, 18.5), a: 500, b: 320, name: 'Тихое озеро' },
  { at: p(2.3, 5.3), a: 300, b: 220 }, { at: p(4.3, 5.0), a: 240, b: 180 }, { at: p(5.0, 3.3), a: 200, b: 160 }, { at: p(2.2, 7.3), a: 260, b: 200 },
];
export const LAKE = {
  dig: 7, // m: a plan's lake is this deep in its middle
  wander: 0.18, // its shore wanders by this share of its size
  depth: 0.3, area: 12000, // water deeper than this over at least this many m² is a lake; less is filled with earth (and any hollow of the mountains)
};
export const SALT = { at: p(7.6, 1.5), a: 850, b: 360, shore: 300 }; // the dry salt lake in the steppe, flat, for races: half its length and width; it lies at least `shore` m from the sea

// ---------------------------------------------------------------- the roads
/**
 * The kinds of ways. grade: the steepest it climbs (a paved road's: the game's own BRIDGE.grade); paved: a road
 * (wrecks stand on it); ford: it wades a river (the others bridge it).
 */
export const WAYS = {
  tract: { grade: BRIDGE.grade, paved: true }, // the player's way round the crater
  old: { grade: BRIDGE.grade, paved: true }, // fallen МИД's ring road and radials
  side: { grade: BRIDGE.grade, paved: true },
  tunnel: { grade: BRIDGE.grade, paved: true }, // through the rim, fallen in: shut
  dirt: { grade: 0.12, ford: true }, // a track: a short cut for a car
  rail: { grade: 0.04 }, // the abandoned railway: an embankment to walk and drive (a mountain line: the crater's floor lies lower than the lands outside, and its tunnel falls to it)
};
// The ways of the plan, in the order they are laid (a later one joins an older one it meets). pts: the points it goes
// through (a town of the plan that lies on its line is one more); loop: it ends where it began; straight: 'tunnel' or
// 'bridge': not a path over the land but a straight line from its first point to its second; through: the land (LAND)
// it goes through: its two ends are moved along its line to just outside that land; shut: nobody passes (the tunnels
// have fallen in). The old ring is written as its bearings: RING.
export const RING = { r: 4200, wave: [3, 120], every: 10 }; // m from МИД; it waves: [how many times round, how far]; a point every so many degrees
export const WAY_LIST = [
  { id: 'tract', kind: 'tract', name: 'Тракт', pts: [p(3.0, 17.0), p(4.5, 17.6), p(7.0, 17.9), p(7.9, 17.9), p(10.4, 17.9), p(12.0, 17.6), p(14.0, 16.6), p(16.0, 16.4), p(17.5, 16.15), p(18.2, 15.9), p(18.8, 15.3), p(18.75, 14.2), p(18.6, 12.5), p(18.7, 10.4),
      p(18.4, 7.5), p(17.4, 5.2), p(15.6, 3.2), p(13.0, 2.0), p(10.7, 1.9), p(8.2, 2.2), p(6.2, 3.0), p(5.3, 4.3), p(5.3, 5.6), polar(5.3, 140), polar(4.2, 140)] },
  { id: 'ring', kind: 'old', name: 'Старое кольцо', ring: true, loop: true },
  { id: 'bridge', kind: 'old', name: 'Мост через разлом', straight: 'bridge', through: LAND.rift, pts: [polar(2.55, 35), polar(2.05, 35)] },
  { id: 'mid-out', kind: 'old', pts: [polar(4.2, 35), polar(2.55, 35)] },
  { id: 'mid-in', kind: 'old', pts: [polar(2.05, 35), p(11.0, 9.5), p(10.35, 9.95)] },
  { id: 'tunnel-s', kind: 'tunnel', name: 'Южный тоннель', straight: 'tunnel', through: LAND.rim, shut: true, pts: [p(10.05, 15.95), polar(5.0, 270)] },
  { id: 'tunnel-e', kind: 'tunnel', name: 'Восточный тоннель', straight: 'tunnel', through: LAND.rim, shut: true, pts: [p(15.95, 10.05), polar(5.0, 0)] },
  { id: 'tunnel-n', kind: 'tunnel', name: 'Северный тоннель', straight: 'tunnel', through: LAND.rim, shut: true, pts: [p(10.05, 4.05), polar(5.0, 90)] },
  { id: 'gate-s', kind: 'side', pts: [p(10.4, 17.9), p(10.2, 16.8), p(10.05, 15.95)] }, // from the Tract to each tunnel's mouth
  { id: 'gorge', kind: 'side', name: 'Мост через ущелье', straight: 'bridge', pts: [p(16.55, 10.16), p(15.95, 10.05)] }, // the east one's mouth is past the big river's gorge: a bridge from rim to rim
  { id: 'gate-e', kind: 'side', pts: [p(18.7, 10.4), p(17.3, 10.3), p(16.55, 10.16)] },
  { id: 'gate-n', kind: 'side', pts: [p(10.7, 1.9), p(10.2, 3.1), p(10.05, 4.05)] },
  { id: 'radial-s', kind: 'old', pts: [polar(5.0, 270), polar(4.2, 270)] }, // and on from it to the ring
  { id: 'radial-e', kind: 'old', pts: [polar(5.0, 0), polar(4.2, 0)] },
  { id: 'radial-n', kind: 'old', pts: [polar(5.0, 90), polar(4.2, 90)] },
  { id: 'coast', kind: 'side', pts: [p(3.0, 17.0), p(2.6, 15.4), p(2.9, 13.6), p(3.8, 12.5)] }, // the coast road to the cliffs
  { id: 'keep', kind: 'side', pts: [p(4.5, 17.6), p(5.4, 16.6), p(6.4, 16.5), p(7.2, 17.0), p(7.9, 17.9)] }, // by the first dungeon
  { id: 'oaks', kind: 'side', pts: [p(7.0, 17.9), p(8.2, 18.9), p(11.0, 18.9), p(12.0, 17.6)] },
  { id: 'mines', kind: 'side', pts: [p(18.4, 7.5), p(16.9, 8.4)] },
  { id: 'moon', kind: 'side', pts: [p(17.4, 5.2), p(18.4, 3.6), p(17.3, 1.9), p(15.0, 1.5), p(13.0, 2.0)] },
  { id: 'maze', kind: 'side', pts: [p(8.2, 2.2), p(8.6, 3.5)] },
  { id: 'portal', kind: 'side', pts: [p(16.0, 16.4), p(16.6, 17.2), p(17.2, 17.7)] },
  { id: 'cape', kind: 'side', pts: [p(16.0, 16.4), p(15.4, 17.6), p(15.6, 18.8)] },
  { id: 'reeds', kind: 'side', pts: [p(6.2, 3.0), p(4.2, 2.5), p(2.7, 4.1), p(3.0, 5.9), p(5.3, 5.6)] },
  { id: 'caves', kind: 'side', pts: [polar(4.2, 150), p(7.0, 8.8)] },
  { id: 'barrows', kind: 'side', pts: [polar(4.2, 318), p(12.6, 11.9)] },
  { id: 'dirt-1', kind: 'dirt', pts: [p(2.6, 15.4), p(4.0, 15.1), p(5.0, 15.9), p(5.4, 16.6)] },
  { id: 'dirt-2', kind: 'dirt', pts: [p(16.7, 4.4), p(16.1, 5.0), p(15.75, 5.3)] },
  { id: 'dirt-3', kind: 'dirt', pts: [p(8.2, 2.2), p(7.8, 1.8)] },
  { id: 'dirt-4', kind: 'dirt', pts: [p(3.0, 5.9), p(2.5, 6.9), p(2.9, 7.9)] },
  { id: 'dirt-5', kind: 'dirt', pts: [polar(4.2, 205), polar(3.2, 212)] },
  { id: 'dirt-6', kind: 'dirt', pts: [polar(4.2, 75), polar(3.1, 68)] },
  { id: 'dirt-7', kind: 'dirt', pts: [p(12.0, 17.6), p(12.5, 18.2), p(12.6, 18.5)] },
  // the abandoned railway Город Надежды - Порт Рассвет (its bridge over the second river has fallen: the two parts do
  // not meet) and its branch to МИД's station, through the rim in a tunnel of its own, fallen in like the others
  { id: 'rail-w', kind: 'rail', name: 'Заброшенная ж/д', pts: [p(3.4, 16.5), p(4.6, 15.9), p(6.0, 15.75), p(7.7, 16.0)] },
  { id: 'rail-e', kind: 'rail', pts: [p(8.5, 16.15), p(10.1, 16.25), p(11.8, 16.05), p(13.0, 15.9), p(14.6, 15.9), p(15.8, 16.25)] },
  { id: 'rail-tunnel', kind: 'rail', name: 'Ж/д тоннель', straight: 'tunnel', through: LAND.rim, shut: true, pts: [polar(5.95, 300), polar(4.8, 300)] },
  { id: 'rail-up', kind: 'rail', pts: [p(13.0, 15.9), p(12.8, 15.2), polar(5.95, 300)] },
  { id: 'rail-mid', kind: 'rail', pts: [polar(4.8, 300), polar(4.2, 300), polar(3.0, 300)] },
];
export const ROUTE = {
  reach: 5, // cells: the longest straight step of a path (on a slope; on flat land 2 are enough)
  flat: 0.05, hilly: 0.15, // a land's slope below which the short steps are enough; below which steps of 3 cells are
  eager: 2, // the search goes for the end this eagerly: it may take a path up to this many times the cheapest, and finds it many times sooner
  safe: 0.92, // a path climbs this share of its kind's grade at most (the rest is for rounding its corners)
  slope: 3, // a step at the full grade costs this many times its length more
  side: 2.5, steep: 0.6, // along a hillside a step costs this times the land's slope more; no way where the land is steeper than this
  dig: 0.75 * BRIDGE.cut, // m: between a step's two ends the land may lie this far from the straight line (a cut or a bank; less than a road's deepest cut: the fine land is rougher than the path's)
  bridge: 14, ford: 4, // a metre over a river costs this many metres of road; a track's ford this many
  old: 0.6, // a metre along a way that is there already costs this much
  turn: [0, 0, 10, 40, 60, 120, 140, 160], // m: what a turn costs, by sixteenths of a round (a hairpin: 6 or 7)
  corridor: 1200, wide: 3000, // m either side of the straight line between two points of the plan; the second try
  snap: 300, // m: an end this near an older way joins it
  look: 12, // a path's corner is taken out if the straight line to a cell up to this many of its cells ahead is as good a way
  step: 10, round: 2, // m between two points of a finished way; how many times its corners are cut
  over: 2.5, // m: a deck over water
  mouth: 60, // m: a tunnel's mouth stands this far from the mountain's foot
  deck: 30, // m: a way's deck may run this high over the land (a viaduct); higher is an issue
};

// ---------------------------------------------------------------- the places
/** A place of the plan. kind: 'start', 'hub', 'village' (on the Tract: safe), 'town' (off it: quests, trade), 'camp' (the Defenders', in the crater). */
export const PLACES = [
  { key: 'hope', name: 'Город Надежды', kind: 'start', at: p(3.0, 17.0) }, { key: 'port', name: 'Порт Рассвет', kind: 'hub', at: p(16.0, 16.4) },
  { key: 'ford', name: 'Тихий Брод', kind: 'village', at: p(7.9, 17.9) }, { key: 'yar', name: 'Красный Яр', kind: 'village', at: p(18.7, 10.4) },
  { key: 'hamlet', name: 'Лунный хутор', kind: 'village', at: p(16.7, 4.4) }, { key: 'post', name: 'Янтарная застава', kind: 'village', at: p(10.7, 1.9) },
  { key: 'refuge', name: 'Последний приют', kind: 'village', at: p(5.3, 5.6) },
  { key: 'fishers', name: 'Рыбачий', kind: 'town', at: p(2.9, 13.6) }, { key: 'oaks', name: 'Дубрава', kind: 'town', at: p(9.6, 18.9) },
  { key: 'gates', name: 'Южные Врата', kind: 'town', at: p(10.2, 16.85) }, { key: 'miners', name: 'Шахтёрский', kind: 'town', at: p(17.7, 7.9) },
  { key: 'pier', name: 'Лунная Пристань', kind: 'town', at: p(18.4, 3.6) }, { key: 'cedars', name: 'Кедровка', kind: 'town', at: p(15.0, 1.5) },
  { key: 'reeds', name: 'Камышино', kind: 'town', at: p(2.7, 4.1) }, { key: 'shard', name: 'Осколок', kind: 'town', at: polar(4.2, 90) },
  { key: 'west', name: 'Лагерь «Запад»', kind: 'camp', at: polar(4.2, 180) }, { key: 'south', name: 'Лагерь «Юг»', kind: 'camp', at: polar(4.2, 270) },
  { key: 'fire', name: 'Последний костёр', kind: 'camp', at: polar(4.2, 35) },
];
/** The six dungeons' doors, each in the land one has grown up to it in: key is the dungeon's in config/dungeon.js DUNGEONS (its name and levels are there). */
export const DOORS = [
  { key: 'bobr', at: p(6.4, 16.5) }, { key: 'minsk', at: p(16.9, 8.4) }, { key: 'wars', at: p(8.6, 3.5) },
  { key: 'msk', at: p(7.0, 8.8) }, { key: 'kiev', at: p(12.6, 11.9) }, { key: 'throne', at: p(10.0, 10.8) },
];
export const PORTAL = { key: 'warsaw', name: 'Портал в Варшаву', lv: [22, 45], at: p(17.2, 17.7) }; // Warsaw is not on the island: a place behind this
export const STATION = { key: 'station', name: 'Вокзал МИДа', at: polar(3.0, 300) }; // the railway's end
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
export const PACKS = { gap: 780, town: 600, start: 1300, door: 500, poi: 450, tries: 9000, coast: 350, foot: 1200, steep: 0.5 }; // m between two packs; from a town, the start, a door, a side place; how near the sea (the mountains) a kind of the coast (the foothills) stands; no pack on steeper land

// ---------------------------------------------------------------- what the test holds the world to
export const PROOF = {
  eye: 6, // m over the ground: from this high nothing of the crater may be seen from outside the rim (her head in a jump, a lorry's roof)
  tract: 0.9, // this share of the Tract's length at least lies within POI.near m of a place worth stopping for (the plan has 0.95)
  forest: 0.05, // a land's share of forest is this near the plan's
};
