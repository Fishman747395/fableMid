// The trainee island, Росток (shared/noob-island.js: the map `noob`; shared/noob.js: its chain of lessons): a small
// island of its own where a new heroine begins. A lesson teaches one thing and rewards it; the last is a ship from its
// pier to Город Надежды on the big island. She cannot leave before: the sea is all round, and the ship sails only
// when the lessons are done. A heroine of level `NOOB.done` or more never comes here (client/island.js mapName).
// Units: metres, seconds, radians (0 looks along +z, south; a bearing from the island's middle the same), shares of 1.
export const NOOB = {
  name: 'Росток', // the island's name (the UI's: Russian)
  seed: 7,
  // is a new heroine sent here? false: every game begins on the big island, where the ship would have brought her
  // (the island stays whole and is reached by its address, ?map=noob; its tests open it for themselves)
  open: false,
  // what a new heroine wears while the island is shut (shared/noob.js outfit: she is of level `done` too, as the ship
  // would have left her): a thing of this tier (1: white) and level in every slot, with no property (the same for
  // everybody), in the place of the lessons' chest
  kit: { tier: 1, lv: 5 },
  done: 5, // the level the lessons end at: from it on she begins on the big island, at Тихая Гавань's quay, and the ship sails
  // ---- the land (noob-island.js): a square of `size` m of sea, cells of `cell` m, the island round its middle
  size: 2400, cell: 20,
  r: 700, // m from the middle to the shore before it wanders
  // the shore wanders: r × (1 + the sum of amp × sin(n × bearing + a phase of the seed)), n lobes each
  lobes: [[2, 0.13], [3, 0.1], [5, 0.05], [7, 0.03]],
  beach: { rise: 110 }, // the land rises from the water's edge to its inner level over this many m (steepest at the water: 2 × top / rise)
  top: 9, // m over the sea: the island's inner level
  roll: { m: 5, wave: 260 }, // its hills: m up and down, m across
  sea: { slope: 0.05, deep: 40 }, // the bottom falls this steep from the shore, to this deep
  edge: 1150, // m from the middle each way: the world's edge (all sea out there)
  // the boss's hill, in the north: a round rise with a level top
  hill: { at: [2.92, 0.62], r: 150, h: 16, top: 30 }, // at: [its bearing, its share of the way from the middle to the shore]
  // the wood: the forest's share (0..1) by a wide noise, none within `clear` m of a place or `road` m of the road
  wood: { wave: 300, from: 0.5, k: 1.7, shore: 110, road: 16 },
  // ---- the road for the car's lesson: a ring, a dirt lane, at this share of the way to the shore; a point every `step` m,
  // its height the land's own, evened over `even` points either way
  road: { name: 'Кольцо', share: 0.5, step: 12, even: 5 },
  // ---- the places, each at [a bearing, a share of the way from the middle to the shore]; r: m kept clear round it.
  // A lesson's place is a short run from the last one's (100 to 250 m: she plays, she does not commute); the one long
  // way, from the glade round to the camp of the stronger ones, is the car's lesson.
  places: {
    camp: { at: [0.9, 0.86], r: 26 }, // where she lands: tents, a fire, crates on the south-east beach
    yard: { at: [0.95, 0.68], r: 20 }, // the training yard: dummies inside a fence
    meadow: { at: [0.62, 0.66], r: 46 }, // the weak creatures
    chest: { at: [0.38, 0.74], r: 12 }, // a chest by an old wall
    glade: { at: [0.12, 0.62], r: 40 }, // the ones to tame
    garage: { at: [-0.06, 0.53], r: 10 }, // by the road: a sign and a lamp where the way from the glade meets it
    den: { at: [2.45, 0.74], r: 44 }, // the camp of the stronger ones
    boss: { at: [2.92, 0.62], r: 30 }, // the hill's top
    pier: { at: [3.2, 0.9], r: 22 }, // the pier and the ship, on the north shore under the boss's hill
  },
  start: { off: [0, -6], car: 5 }, // where she comes into the world: m [to the camp's right, ahead] of its middle; her car this far to her right
  // ---- the creatures (packs of W.packs; a lesson asks for fewer than its place has: a fallen pack is back only out of
  // her sight (monsters.js live), and she must not have to walk away and wait; worth: the share of a kill's experience they give: the lessons' rewards are
  // her way up here, not the kills; back: s until a fallen one stands again)
  packs: {
    worth: 0.25, back: 14,
    yard: [['wolf', -5, 0], ['orc', 0, 2], ['skeleton', 5, 0]], // the dummies: [kind, m to the yard's right, ahead]
    meadow: { kind: 'skeleton', lv: 1, n: 4, size: 3, hp: 0.7, dmg: 0.4, ring: 24, band: true }, // n packs round the place, `ring` m from its middle; band: struck, the whole pack comes at her (her first hunt is seen close)
    glade: { kind: 'wolf', lv: 1, n: 2, size: 2, hp: 0.5, dmg: 0.4, ring: 18 },
    den: { kind: 'orc', lv: 3, n: 4, size: 3, hp: 1, dmg: 0.6, ring: 16 },
    boss: { kind: 'yeti', lv: 5, k: 1.2, hp: 3, dmg: 0.2, grade: 2, back: 40 }, // k: times its kind's size; grade: a seasoned one (config/dungeon.js GRADES: four times the health); hp, dmg: a fight of some twenty seconds for the archer (up to 55 s for the slowest class) that fells no class of level 4
  },
  boss: 'Старый Гром', // the boss's own name
  // ---- the ship (client/noob-ship.js draws it; its deck is no floor: she boards with F from the pier)
  ship: { name: 'Корабль в Тихую Гавань', off: 13, use: 9, sail: 6 }, // name: over the pier, and the words of the way; off: m from the pier's seaward end to the ship's middle; use: m from the pier's middle F boards from; sail: s the sailing scene lasts
  // ---- the car's lesson: at the wheel to where the ring road passes the stronger ones' camp (within r m of that point)
  drive: { r: 40 },
  // ---- the chest of the lessons: F opens it from `use` m; in it a blade of this tier (1..5) and level, laid into her bag
  chest: { use: 3.2, tier: 2, lv: 3, slot: 0, luck: 0x6e00b },
  hunt: 130, // m from a lesson's place to a creature's home: a kill nearer counts for the lesson
};

// The lessons, in turn (shared/noob.js): `to` is what the lesson's reward lifts her to, [level, share of that level's
// experience]: where she is among the lessons IS her level and experience (nothing else is kept between visits, alone
// or online), so the marks only ever grow. at: the place it leads her to (a key of `places`; the page's marker).
//   go      reach the place (within its r), on foot
//   swings  so many blows begun inside the place
//   spell   a spell cast (one of her class's is waiting to be cast again)
//   dash    a dash made
//   kill    so many creatures of the place's pack felled, by her or her pet
//   chest   F by the chest: a thing and cards come out of it
//   wear    she wears a thing
//   pet     she has a pet
//   drive   at the wheel to the place (C calls her car, F takes the wheel)
//   ship    F on the pier: the ship takes her to Город Надежды
// solo: the lesson needs what a game online does not have yet (things, cards, pets): it is passed over there.
export const LESSONS = [
  { id: 'walk', go: true, at: 'yard', to: [1, 0.25] },
  { id: 'strike', swings: 3, at: 'yard', to: [1, 0.5] },
  { id: 'spell', spell: true, at: 'yard', to: [1, 0.75] },
  { id: 'dash', dash: true, at: 'yard', to: [2, 0] },
  { id: 'hunt', kill: 8, at: 'meadow', to: [2, 0.5] },
  { id: 'chest', chest: true, at: 'chest', to: [2, 0.75], solo: true },
  { id: 'wear', wear: true, at: 'chest', to: [3, 0], solo: true },
  { id: 'pet', pet: true, at: 'glade', to: [3, 0.4], solo: true, cards: 3 }, // cards: of the glade's kind, given while she has none
  { id: 'drive', drive: true, at: 'gate', to: [3, 0.7] },
  { id: 'camp', kill: 10, at: 'den', to: [4, 0.4] },
  { id: 'boss', kill: 1, at: 'boss', to: [5, 0] },
  { id: 'ship', ship: true, at: 'pier' },
];
