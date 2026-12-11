// The abandoned town by the Tract, Old Brod (shared/atown.js; drawn by client/atown-view.js): no wall, nobody in it,
// stronger creatures and one boss. Metres, seconds, levels. Its plan's frame: a m along the Tract (towards Город
// Надежды), b m off its middle line into the town, from the junction. A house's box lies along the map's axes.
export const ATOWN = {
  on: true, name: 'Старый Брод', sign: 'BROD', road: 'tract',
  // where: `at` m along the Tract from the harbour, on its `side` (1: the right going to Город Надежды; the left has
  // the castle of Тихий Брод's task), its middle `mid` m off the road, its round `r` (a place of the map), `fade` m
  // past it its level (the Tract's own at the junction) meets the land
  find: { at: 1025, side: 1, mid: 44, r: 96, fade: 28 },
  // main: the main street's width, from the Tract to b; square: its middle's b, its side; side: the side streets' width, out to |a|
  main: { w: 9, to: 92 }, square: { b: 42, side: 34 }, side: { w: 7, to: 74 },
  // houses: [a, b, m long, m deep, storeys, kind ('shell' roofed | 'ruin' | 'frame'), share of upper bays fallen, its
  // face's way [da, db]]; one within `clear` m of a road is left out. From the harbour the square lies open to the Tract
  houses: /** @type {[number, number, number, number, number, string, number, [number, number]][]} */ ([
    [-44, 21, 14, 10, 3, 'ruin', 0.45, [0, -1]], [29, 19, 14, 10, 3, 'shell', 0.35, [-1, 0]], [48, 18.5, 13, 10, 2, 'ruin', 0.5, [0, -1]], [66, 20, 12, 9, 2, 'ruin', 0.6, [0, -1]],
    [-37, -19.5, 13, 9, 3, 'ruin', 0.55, [0, 1]], [13, -20, 13, 9, 2, 'ruin', 0.55, [0, 1]], [43, -18.5, 12, 9, 2, 'ruin', 0.65, [0, 1]], // (across the Tract)
    [-33, 57, 15, 10, 4, 'ruin', 0.5, [0, -1]], [-55, 56, 12, 9, 2, 'ruin', 0.6, [0, -1]], [33, 57, 14, 10, 3, 'shell', 0.4, [0, -1]], [55, 58, 12, 9, 2, 'frame', 0, [0, -1]],
    [-15.5, 76, 14, 10, 3, 'frame', 0, [1, 0]], [15.5, 77, 14, 10, 3, 'ruin', 0.5, [-1, 0]], [0, 104, 17, 11, 4, 'ruin', 0.45, [0, -1]], [-38, 83, 12, 9, 2, 'ruin', 0.6, [1, 0]],
  ]),
  clear: 2.5,
  // the things' boxes, m: the fountain's basin (radius, rim) and column; the fallen tower's tank and legs; a wreck; a road block; a sign's post
  fountain: { r: 4.2, rim: 0.75, col: 1.3, h: 2.5 },
  tower: { at: [50, 86], tank: 5.6, h: 4.4, leg: [7, 1.2, 0.9] },
  car: { l: 4.4, w: 1.9, h: 1.35 }, barrier: { l: 2.6, w: 0.7, h: 0.9 }, post: { l: 0.35, w: 0.35, h: 1.6 },
  // things: [kind, a, b, its way [da, db]]: 'car' a burnt-out car, 'barrier', 'keepout' and 'name' signs, 'lamp' a dead lamp
  things: /** @type {[string, number, number, [number, number]][]} */ ([
    ['car', -24, 10, [1, 0]], ['car', -9, 31, [0, 1]], ['car', 12, 55, [-1, 0]], ['car', 44, 38, [1, 0]], ['car', -7, 70, [0, -1]], ['car', 22, 8.2, [-1, 0]], ['car', -14, -9, [1, 0]],
    ['barrier', -14.5, 7.4, [1, 0]], ['barrier', 15, 7.4, [1, 0]],
    ['keepout', -52, -8.5, [-1, 0.2]], ['name', 9.5, 10, [-0.7, -1]], ['keepout', -66, 46.5, [-1, 0]], ['keepout', 67, 37.5, [1, 0]],
    ['lamp', -19, 23.5, [1, 1]], ['lamp', 19.5, 24, [-1, 1]], ['lamp', -19.5, 61, [1, -1]], ['lamp', 19, 60.5, [-1, -1]], ['lamp', -6.5, 12, [1, 0]], ['lamp', -6.5, 80, [1, 0]],
  ]),
  // rubble by each house's walls: heaps [least, most], a heap's side and height m, m off the wall; none within `door` m of a door, none on the paving
  rubble: { n: [2, 4], size: [1.4, 3.2], h: [0.35, 1.1], off: 1.6, door: 3.6 },
  // the hunt: the land's kinds `up` levels over the land's, `size` to a pack, the first a seasoned one; in the
  // `streets` [a, b] (`keep`) and inside each walled house (`inside`); back `respawn` s after, nobody within `far` m;
  // none within `tract` m (a room's: `room`) of the Tract's middle
  up: 3, size: 3, respawn: 75, far: 45, tract: 26, room: 13,
  streets: [[-11, 52], [-46, 42], [48, 43], [0, 68], [0, 88]],
  keep: { leash: 36, aggro: 13, roam: 5 }, inside: { leash: 24, aggro: 9, roam: 2, spread: 1.5 },
  // the boss by the fountain: the land's `kind` (else its first), a warden (GRADES 3), on a leash
  boss: { at: [6, 49], kind: 'wolf', up: 5, grade: 3, leash: 34, aggro: 15, roam: 4, respawn: 600, name: 'Хозяин Брода' },
};
