// The starting world of Grapelz as a map of its own (shared/grapelz-map.js lays it; client/grapelz-view.js draws it),
// its first quarter: the ruined port Тихая Гавань on an abandoned shore, the Tract through the wastes round a bay, and
// Город Надежды on its hill across the water, walled, its main gate shut for now. Reached alone, by the ring beside
// the island's portals by Город Надежды (map-ways.js islandWays) or by its address (?map=grapelz). Night always.
// Every text in the world is English (the signs: client/grapelz-view.js); the names the game's own words say, Russian.
// Units: metres, seconds, radians (yaw 0 looks along +z, south; x is east), shares of 1.
import { MAP_WAYS } from './map-ways.js';

export const GRAPELZ = {
  key: MAP_WAYS.grapelz.key, // the map's name (island.js MAPS) and the start of its portals' keys ('grapelz-hope')
  name: 'Тихая Гавань', // where the game begins here (the page's words)
  road: 'Тракт', // the road's name (the page's map)
  portal: MAP_WAYS.grapelz.name, // the name over the island's ring to it (every page's: config/map-ways.js)
  seed: 2050,
  hour: 23.5, // the hour its sky stands at, whatever the look (the page's DayClock)
  // ---- the land: a square of `size` m of sea and land in cells of `cell` m (their count a multiple of 20: the page's
  // far land, client/island.js); nobody gets further than `edge` m from the middle
  size: 5600, cell: 20, edge: 2700,
  // the shores: the bay's west shore runs north-south at x = east[0] m (the road beside it); north of z = head[0] it
  // swings east over head[1] m of z, to x = east[1] (the bay's head: the city's hill stands behind it); the south
  // shore at z = south, the west and north ones `far` m from the middle; each wanders `wander[0]` m by a noise
  // `wander[1]` m wide
  east: [62, 2380], head: [520, 620], south: 2190, far: 2350, wander: [14, 260],
  beach: { rise: 90, top: 7 }, // the land rises from the water's edge to `top` m over `rise` m (steepest at the water)
  sea: { slope: 0.05, deep: 40 }, // the bottom falls this steep from the shore, to this deep
  // the wastes' low hills: up to `m` m, `wave` m across; none within road[0] m of the Tract, whole from road[1] m on
  // (the road's bed must reach the land beside it: ISLE.roads.reach)
  hills: { m: 26, wave: 420, road: [45, 300] },
  // ---- the Tract: the points its middle line goes through, from the port's dead end to the main gate; a point of
  // the road every `step` m along a smooth curve through them; its height the land's own, evened over `even` points
  // either way and held under `grade` m a metre (less than the game's steepest: config/world.js BRIDGE.grade)
  tract: {
    step: 10, even: 6, grade: 0.055,
    pts: [
      [2, 2110], [2, 2000], [6, 1880], [22, 1740], [26, 1600], [10, 1450], [-8, 1300], // the port, the coastal exit, the overpass
      [-90, 1185], [-200, 1095], [-258, 1000], [-262, 900], [-240, 790], [-170, 640], [-180, 470], [-300, 300], [-350, 120], // inland: the diner (the road runs north by it), the wastes
      [-300, -30], [-150, -140], [60, -150], [280, -130], [500, -190], [720, -290], [880, -350], [950, -450], [950, -650], // round the bay's head and up to the gate
    ],
  },
  // ---- the port's square: level at `y` m within `r` m of its middle, back to the land's own over `fade` m more;
  // no creature, no tree in it
  port: { x: -4, z: 2000, r: 62, fade: 80, y: 3.2 },
  // where the game begins: she on the road looking along it; her car [m to her right, m ahead] of her, turned `turn`
  // rad from the road's way (its nose a little to the road's middle: where to drive is plain); the waystone's middle
  // [m to her right, m ahead]
  start: { at: [-1.5, 2000], car: [6.2, 6.5], turn: 0.14, stone: [-7, 12] },
  // the waystone (Камень пути): a rock `h` m tall and `r` m thick at its foot (a wall), on a round stepped platform
  // `base` m across (no wall: its steps are low)
  stone: { h: 7.5, r: 1.7, base: 4.2 },
  // the ring back to Город Надежды of the island: [m to her right, m ahead] of where the game begins (behind her)
  ring: [-9, -13],
  // the port's houses: [x0, z0, x1, z1, m tall, its kind]; a wall each
  houses: [
    [-52, 1950, -26, 1992, 11, 'harbour'], // the harbour's hall, left of her past the waystone: its shutter looks at the road, its sign hangs out over its yard
    [-46, 2022, -24, 2046, 7, 'shed'],
    [-64, 1896, -40, 1926, 9, 'shed'],
  ],
  // the wreck of the ferry at the shore: its middle, the way its bow looks, its length, beam and height; it lists
  // `roll` rad to the shore; a wall (boxes across it every `slice` m)
  ferry: { x: 82, z: 1872, yaw: 2.95, len: 76, wide: 15, h: 19, roll: 0.16, slice: 6 },
  // the frames over the road, by m along the Tract from where she starts: `quarantine` the port's gate frame, `tract`
  // the broken overpass with the road's name; a frame's posts stand `side` m from the road's middle (walls)
  frames: { quarantine: 58, tract: 705, side: 7.6, post: 0.7, h: 7.2 },
  // the broken overpass: its deck `top` m over the road, `thick` m thick, `wide` m wide, on piers `pier` m a side
  // (walls) `apart` m from the road's middle and every `every` m beyond; it runs `len` m either side and is broken off
  over: { top: 9.2, thick: 1.3, wide: 11, pier: 2.4, apart: 10.5, every: 26, len: [70, 44] },
  // ruins of the same highway in the middle distance: [x, z, m of deck left on it, the way it runs (rad)], piers as walls
  ruins: [[-150, 1640, 34, 1.35], [-205, 1500, 22, 1.2], [-120, 1760, 18, 1.45]],
  // the striped barriers: along the road's sea side from `from` to `to` m along it, one every `every` m with a gap
  // (a share of them missing, by the seed), `off` m from the road's middle; a barrier is `len` × `wide` m (a small wall)
  barriers: { from: -40, to: 150, every: 5.2, off: 7.4, len: 3.6, wide: 0.7, gone: 0.3 },
  // the guardrail of the coastal exit: on the sea side from `from` to `to` m along the road, `off` m from its middle,
  // in pieces of `piece` m (small walls)
  rail: { from: 150, to: 690, off: 7.2, piece: 4, wide: 0.35 },
  // the lamps: a post `h` m tall `off` m from the road's middle (a small wall), on the outside of a bend that turns
  // more than `bend` rad over `over` m, else on the sea's side (in the port, up to `port` m along the road, on the
  // land's side: none stands before the city's lights as she begins); every near[1] m up to near[0] m along the road
  // (the detailed first kilometre), every `far` m from there on (the skeleton: sparse)
  lamps: { h: 8, off: 7.9, post: 0.3, near: [1250, 46], far: 150, bend: 0.12, over: 80, port: 150 },
  // the signs by the road: [m along the Tract from where she starts, m to the road's right (minus: left), its kind];
  // `km` kinds carry the true distance along the road from the sign to the gate; posts are small walls
  signs: [
    [22, -9.5, 'noentry'], [8, 11.5, 'danger'], [40, 9.2, 'quarantine'],
    [330, -10, 'danger'], [650, -10.5, 'km'], [712, 12, 'danger'], [712, -12.5, 'wastes'],
    [1120, 10.5, 'danger'], [1600, -10, 'km'], [2600, 10, 'km'], [3300, -10, 'km'],
  ],
  // ---- the abandoned diner: `at` m along the Tract, its house `off` m to the road's left of the middle (its nearer
  // wall), `w` m along the road, `d` m deep, `h` m tall (a wall); its lot between it and the road; wrecks in the lot:
  // [m along the road from the diner's middle, m to the road's left, rad turned from the road's way, a kind of CARS,
  // its colour]: cars of the map, as any car left on a street
  diner: {
    at: 1150, off: 30, w: 26, d: 11, h: 5.2,
    wrecks: [[-9, 15, 1.1, 'sedan', 0x5b3a2e], [3, 21, -0.5, 'sedan', 0x44505a], [13, 13, 1.9, 'truck', 0x6a5a3c]],
  },
  // ---- the creatures: wolves outside the wall only. [m along the Tract, m to the road's left, how many, their level]
  // (her first: a pack on the rocks by the coastal exit, one on the slope behind the diner, then one each stretch of
  // the wastes); back: s until a fallen pack stands again
  packs: { kind: 'wolf', back: 40, at: [[390, 26, 3, 5], [1165, 60, 4, 5], [1150, -34, 2, 5], [1600, -30, 3, 6], [2050, 32, 4, 6], [2500, -34, 3, 7], [2950, 36, 4, 7], [3350, -40, 3, 8]] },
  rocks: { n: 7, r: [1.2, 2.6], ring: 9 }, // the rocks a pack by the coast stands among: how many, their size, m from its middle (walls)
  // ---- Город Надежды on its hill: the wall's box [x0, z0, x1, z1] (its outer face), on a level top `y` m over the
  // sea that reaches `pad` m past the wall and falls to the land over `skirt` m
  city: {
    box: [450, -1360, 1450, -660], y: 46, pad: 70, skirt: 900,
    wall: { t: 12, h: 44 }, // m thick, m tall: a wall of any height all round, no way through
    tower: { every: 125, w: 22, out: 7, h: 58 }, // the wall's towers: at its corners and every so many m, this wide, standing this far out of its face, this tall
    // the main gate, in the middle of the south wall: a gatehouse `w` m wide and `h` m tall standing `out` m out of
    // the wall, its arch `arch` [m wide, m tall]: shut (a wall); the barrier `bar` m before it across the road
    // (blocks `block` m long, walls), the road's last point by it
    gate: { w: 76, h: 64, out: 10, arch: [34, 42], bar: 16, block: [3.6, 1.2] },
    // the towers behind the wall: `n` of them at seeded places `in` m inside the wall at least, `w` m a side [least,
    // most], `h` m tall [by the wall, in the middle] × a share of [0.6, 1.3] by its luck; the landmark in the middle
    // behind the gate, `mega` [m a side, m tall] with a spire `spire` m more
    towers: { n: 64, in: 46, w: [26, 52], h: [70, 240], gap: 8, mega: [64, 360], spire: 90 },
    storey: 3.6, // m: a storey of its towers (a row of windows)
  },
  wild: 320, // m: no creature's home is nearer than this to where the game begins
};
