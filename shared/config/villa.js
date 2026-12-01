// The villas (shared/villas.js; ROADMAP: tools/worldgen/VILLAS-TASK.md): a big modern mansion that stands at the end of
// a lane of its own in the first zone, a crowd of the land's creatures on its grounds, stronger ones inside, a boss on
// its top floor. ONE design, stood at every spot. Its layout is here and nowhere else: the Sim's walls, floors and
// stairs (shared/villa-parts.js → W.solids) and the model (tools/blender/villa.py → assets/models/villa/villa.glb)
// are both made from these numbers, so what is walked is what is seen.
// Units: metres, seconds, levels. The villa's own frame: x to the right of one who looks at its front from outside,
// z towards that one (its front is +z), y up from its lot's level. A rect is [x0, z0, x1, z1].

/** The layout. */
export const VILLA = {
  h: 3.6, // m: a storey, floor to floor
  slab: 0.3, // m: a floor's thickness (the ceiling under it is this much lower)
  wall: 0.3, // m: a wall's thickness (inwards from its storey's rect)
  rail: { h: 1.05, w: 0.12 }, // m: a terrace's glass rail
  // The storeys, from the ground up. rect: its rooms' outline; walls: what stands on each side of it, [from, to,
  // what of] along that side (x for 's' the front and 'n' the back, z for 'w' and 'e'); what is not listed is a way
  // through (a door, a way out onto a terrace). The floor of a storey is the roof of the one below (and `more`: a
  // terrace hung out past it); the top storey's roof is nobody's floor.
  storeys: [
    {
      rect: [-16, -9, 16, 9],
      walls: { s: [[-16, -10, 'concrete'], [-10, -2.5, 'glass'], [2.5, 10, 'glass'], [10, 16, 'wood']], n: [[-16, 16, 'concrete']], w: [[-9, 9, 'concrete']], e: [[-9, -1, 'concrete'], [-1, 9, 'glass']] },
    },
    {
      rect: [-16, -9, 10, 7], more: [[-9, 9, 6, 13]],
      walls: { s: [[-16, -9, 'wood'], [-9, -4, 'glass'], [0, 10, 'glass']], n: [[-16, 10, 'concrete']], w: [[-9, -2, 'concrete'], [-2, 7, 'glass']], e: [[-9, -3, 'concrete'], [0, 7, 'glass']] },
    },
    {
      rect: [-11, -9, 10, 5],
      walls: { s: [[-11, -2, 'glass'], [2, 10, 'glass']], n: [[-11, 10, 'concrete']], w: [[-9, 5, 'glass']], e: [[-9, 5, 'wood']] },
    },
  ],
  // The stairs, each from its storey up to the next: a straight flight of `steps` steps `w` m wide along x or z; from:
  // [x, z] the middle of its foot's edge; to: of its head's edge. The floor over it is open above the whole flight.
  stairs: [
    { storey: 0, from: [7, -7.4], to: [-2, -7.4], w: 2.6, steps: 12 },
    { storey: 1, from: [-9.4, 4.5], to: [-9.4, -4.5], w: 2.6, steps: 12 },
  ],
  // What stands inside: [storey, rect, m high, what of]: a body stands on a low one, walks round a high one.
  things: /** @type {[number, number[], number, string][]} */ ([
    [0, [8, -3, 12, -1.4], 0.95, 'stone'], [0, [-13, 1, -8.5, 2.3], 0.5, 'cloth'], [0, [-11.6, 4, -9.8, 5.2], 0.4, 'wood'],
    [0, [-6.3, -0.3, -5.7, 0.3], 3.3, 'concrete'], [0, [5.7, -0.3, 6.3, 0.3], 3.3, 'concrete'],
    [1, [5.5, -4.6, 9, -2.2], 0.55, 'cloth'], [1, [-15.4, 2, -14.2, 6], 0.9, 'wood'], [1, [1, 2.5, 4.5, 3.8], 0.5, 'cloth'],
    [2, [-3, -8.5, 5, -6.8], 0.4, 'stone'], [2, [6.5, 2.5, 9.3, 4.3], 0.9, 'wood'],
  ]),
  // The glass box on the top roof (seen, not entered) and the roof's rim.
  pent: { rect: [-5, -7, 7, 1], h: 3.2 }, rim: 0.5,
  // Outside, on the lot (seen; the pool's kerb and the gate's posts are walls): the pool, the drive from the gate to
  // the door, the gate across the drive's end: its two posts `half` m either side, a low wall `wing` m on from each.
  pool: { rect: [5, 14, 15, 24], deep: 0.25, kerb: 0.35 },
  drive: { w: 5, to: 38 },
  gate: { z: 38, half: 4, post: [1.1, 3.4], wing: 9, wall: 1.5 },
  lamps: [[-4, 14], [4, 14], [-4, 26], [4, 26], [-12, 12], [16, 12]], // [x, z]: a garden lamp (a post 0.12 m thick: small)
};

/**
 * The villas of the map, and who lives there.
 * lot: m round a villa's middle that is levelled into the land, `fade` m more to meet the land; lift: m: the land
 * under a lot may differ so much from its level at most (else the spot is not taken).
 * clear: m round its middle with no tree of the map. grounds: m round its middle that are its own: no pack of the
 * land's, no kit, no thing of the land (W.zoneAt says 'village' there, as in a place). (How many villas, how far
 * apart, on what land: config/worldgen.js VILLA_STOPS.)
 * packs: the crowd on its grounds: n packs of `size` creatures [least, most] of the land's kinds, `up` levels over
 *   the land's packs there and `hp`, `dmg` times their health and blow (a bit stronger), each kill worth the share
 *   `worth` of its experience (a crowd is felled five at a time: tools/villa-bot.js measured the whole of it at eight
 *   times the land's pace), back `respawn` s after the last of one fell and only when nobody is within `far` m of its
 *   home; they stand on rings round the villa `ring` m from its middle [from, to], `apart` m from each other, `drive`
 *   m off its drive.
 * inside: the packs of its rooms: grade (config/dungeon.js GRADES: a dungeon's: twice the health and the blow, twice
 *   the experience), size, respawn s, leash and aggro m (one room is pulled at a time), spread and roam m (how far
 *   round its place a pack stands and strolls: a room is smaller than a meadow), wake: m from the villa's
 *   middle a player must be for them to live (as a dungeon's: nobody near, nothing stepped); at: [storey, x, z].
 * boss: on the top floor: grade (a warden's), respawn s, where, its level over the land's, its kind by the land and
 *   its names in turn.
 */
export const VILLAS = {
  lot: { r: 46, fade: 26, lift: 8 }, clear: 50, grounds: 110,
  // the palms of its garden, [x, z] of its own frame: each 16 m or more from every wall of it (a tree keeps that far from a wall: the squares the walls are kept in)
  palms: [[-34, 8], [-34, -10], [34, -2], [34, -14], [-12, -27], [12, -27], [-34, 24], [33, 31]],
  packs: { n: 8, size: [4, 5], up: 2, hp: 1.5, dmg: 1.2, worth: 0.35, respawn: 30, far: 45, ring: [34, 74], apart: 36, drive: 9 },
  inside: { grade: 1, size: [4, 5], up: 2, respawn: 120, leash: 30, aggro: 9, wake: 36, spread: 2, roam: 2.5, at: [[0, -10, -3], [0, 11, 3], [1, 4, 0], [1, -13.4, -5.5], [2, 6, -1]] },
  boss: {
    grade: 3, respawn: 600, at: [2, -2, -3.5], up: 3, leash: 24,
    kinds: { hope: 'wolf', meadows: 'orc', desert: 'predator', woods: 'nightmare' }, kind: 'orc',
    names: ['Хозяин Белой виллы', 'Вожак с Верхнего этажа', 'Барон Стеклянного дома', 'Хозяйка Тихой террасы', 'Смотритель Бассейна', 'Князь Пустой виллы', 'Гость, который не ушёл'],
  },
  names: ['Вилла «Белый утёс»', 'Вилла «Стеклянный мыс»', 'Вилла «Тихая терраса»', 'Вилла «Закат»', 'Вилла «Семь окон»', 'Вилла «Лазурь»', 'Вилла «Высокий берег»', 'Вилла «Южный ветер»'],
  word: 'Захваченная вилла', // what it is called on the map (M)
};
