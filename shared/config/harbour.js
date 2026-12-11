// The ruined port of Тихая Гавань, where the game begins on the island (shared/island-harbour.js lays it,
// client/harbour-view.js draws it): the quay road along the cove's shore, the waystone on its platform, the port's
// hall, the ferry's wreck aground, the QUARANTINE gate, barriers, signs, lamps, the broken overpass. The picture it is
// built to: the reference painting 220 «Quiet Harbor» (tools/headless/out/harbour/REF-220.md), mirrored: on the
// island the sea lies on her LEFT as she looks towards Город Надежды.
// Every place is [m to her right (minus: towards the sea), m ahead] of where the game begins, as she looks.
// Units: metres, radians (a thing's `turn`: rad turned to the left of her look).
export const HARBOUR = {
  seed: 0x48a7, // its own stream of numbers (the rocks' and the tufts' places): shared/noise.js rng(the map's seed ^ this)
  // where the game begins: `along` m from the quay (the landward end of the pier: island-drill.js) along her look and
  // `side` m to her right (the pier and its kit are then behind her); her look: the straight way to Город Надежды
  // turned `look` rad to the right (the shore runs so: the city's lights stand left of the middle of her first frame)
  begin: { along: 26, side: -3, look: 0.23 },
  car: { at: [-3.2, 2], turn: -0.14 }, // her car, its nose a little to the road's middle: where to drive is plain
  fisher: [-2.9, 11.6], // the Old Fisherman, on the quay road before her, clear of her car (F by the car is the car's) (the place 'quay')
  dummies: [[6.5, -11], [9, -11.6], [11.5, -11]], // the three training posts, behind her on the quay (config/core.js DUMMY)
  // the quay's paved ground: [m ahead, its left edge, its right edge] (the yard by the hall, then the road two lanes
  // wide: its middle line `mid` m to her right); from its last point a link `w` m wide bends to the Tract and meets
  // it near `to`; lines: the middle line's dashes, m long and m apart, from `from` m ahead on
  quay: { pts: [[-17, -10, 13.6], [27, -10, 13.6], [35, -3.6, 6.6], [150, -3.6, 6.6]], mid: 1.5, link: { to: [42, 262], w: 9, bend: 70 }, lines: { dash: 2.6, gap: 4.4, w: 0.16, from: -16 } },
  // the waystone: a leaning monolith `h` m tall, a wall `r` m a side at its foot, on a round platform of two rings of
  // blocks `base` m across (its inner ring a low wall she can stand on, `step` m tall)
  stone: { at: [5.3, 5.6], h: 6.1, r: 1.3, base: 7.2, step: 0.45 },
  // (the ground to her right from 7.5 to 12.5 m ahead is left open, between the low wall and the hall: a driver at the
  // wheel of her car turns from the quay straight to the nearest road, the Tract, which lies that way: autopilot-drive.js)
  // the port's hall: its front along the road from `at` (its near corner) `len` m on, `deep` m deep, `h` m tall (a wall)
  hall: { at: [14.5, 15.5], len: 11, deep: 5, h: 14.5 },
  // the low wall before it with the fence over it: from, to, m thick, m tall (a small wall); the drums by it
  yard: { from: [9.9, -10], to: [9.9, 5.5], w: 0.45, h: 1.5, fence: 2.7 },
  drums: [[9.1, 2.2, 0.3], [8.9, 3.5, 1.7], [9.2, -4, 2.4]], // [right, ahead, turn]
  // the lamps: [right, ahead, turn (its arm's way), lit: 1 or 0]; a post `h` m tall (a small wall)
  lamps: { h: 8, post: 0.16, list: [[13.3, 14.2, 0, 1], [-5.5, 38, -1.57, 1], [-5.5, 68, -1.57, 1], [-5.5, 100, -1.57, 0], [7.6, 54, 1.57, 1]] },
  // the signs on posts, their faces to her: [kind, right, ahead, turn (rad its face is turned to the left of that), tilt (rad it leans)]; board: m wide, m tall, m its foot over the ground
  signs: [['noentry', 7.9, 17, 0.08, 0.03], ['danger', -7.6, 3.8, -0.5, 0.2]],
  boards: { noentry: [2.2, 1.5, 1.3], danger: [3.7, 2, 0.15] },
  // the striped barriers (a small wall each, `len` × `wide` m, `h` m tall): by the NO ENTRY sign, and a row along the
  // road's sea side from `from` to `to` m ahead every `every` m, a share `gone` of them missing or knocked askew
  barriers: { len: 3.6, wide: 0.75, h: 1.0, more: [[6.6, 15.2, 1.5], [9.4, 14, 1.2]], row: { r: -5.3, from: 9, to: 36, every: 5.2, gone: 0.22 } },
  // the QUARANTINE gate: a lattice frame over the road `ahead` m on, its legs (small walls `leg` m a side) at these
  // two places across the road, `h` m tall
  gate: { ahead: 25, legs: [-5, 7.6], leg: 0.9, h: 6.4 },
  rail: { r: -5.5, from: 36, to: 84, h: 1.9 }, // the iron fence along the sea side past the gate (drawn; no wall: it is broken through)
  // the ferry's wreck aground: its middle, the way its bow looks (rad left of her look), its length, beam and
  // height; it lists `roll` rad towards the shore; a wall (rows across it)
  ferry: { at: [-52, 58], turn: -2.1, len: 78, wide: 15, h: 19, roll: 0.17 },
  // the broken overpass: [right, ahead, turn of its deck's way, m of deck left]; its deck `top` m up, piers `pier` m a
  // side (walls) every `every` m
  ruins: { top: 11.5, pier: 2.4, every: 22, wide: 11, list: [[10, 150, 1.2, 44], [-2, 232, 1.05, 30], [70, 196, 1.3, 36]] },
  // the big broken blocks by where she stands (walls she can climb: [right, ahead, turn, m long, m tall]) and the
  // rocks and blocks tumbled along the shore: from `from` to `to` m ahead between the road's edge and the water, one
  // every `every` m by its luck, `size` m [least, most]
  blocks: [[-6.4, -1.3, 0.3, 2, 1.15], [-8.3, 0.9, 1.1, 1.8, 1], [-7.2, 3.3, 0.6, 1.5, 0.8], [3.9, -2.9, 0.4, 2, 1.1], [5.9, -2.8, 1.2, 1.6, 0.9], [3.2, -5.2, 2.1, 2.4, 1.3], [6.9, -3.8, 0.2, 1.8, 1.4], [-11, 9.5, 0.8, 2.4, 1.5]],
  rip: { from: -22, to: 170, every: 1.9, in: 6.2, out: 4, size: [0.7, 2.6], wall: 1.5 }, // in: m from the road's sea edge the first lie; out: m past the water's edge the last; wall: one this big or bigger is a wall
  // the puddles on the paved ground: [right, ahead, m across]; and potholes down the road by their luck
  puddles: [[1.9, 1.2, 2.6], [3.4, -1, 1.9], [0.5, 4.2, 1.7], [-1.2, -1.4, 1.8], [-1.6, 8.6, 2.4], [1, 13.5, 2.8], [3.2, 20, 2.4], [-1.2, 29, 3.2], [2.8, 40, 2.6], [0.2, 51, 3.4]],
  litter: { cans: [[2.6, -0.4, 0.4], [2, -1.2, 1.9], [3.4, 0.2, 2.8]], paper: [[1.4, -0.7, 0.6], [4.3, -1.3, 2.2]] }, // [right, ahead, turn]
  tufts: { n: 560, edge: 2.4 }, // grass in the cracks: how many, most within `edge` m of the paving's edge
  // and the tall clumps by the blocks where she stands and along the way: [right, ahead, m tall]
  clumps: [[-5.6, -2.2, 1.1], [-7.4, 0.2, 1.3], [-6.1, 1.6, 0.9], [-9.3, 2.6, 1.2], [3.3, -3.6, 1.2], [5, -2, 1], [6.8, -2.4, 1.3], [2.6, -1.6, 0.8], [7.4, -0.6, 0.9], [-9, 5.6, 1.2], [-8.6, 1.4, 0.9], [8.8, -3, 1], [12.6, 16.5, 1.1], [-4.6, 9.5, 0.7], [-5.2, 16, 1], [7.2, 20, 0.9], [-4.4, 27, 1.1], [7.6, 31, 1]],
  dry: 0.35, // m over the sea at least under every wall of it on the land (a coast that is not so: no harbour is laid)
};
