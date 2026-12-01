// The people of the town of Hope who walk its streets and give her tasks (shared/hope-folk.js walks them; their
// tasks are side tasks: shared/side-quests.js; their words: client/hope-words.js). Mostly to fell the creatures of
// the land round the town (wolves, the spirits, the coast's krakens), by her level; such a task comes back once
// handed in (`again`: it is never kept as done, so a record holds nothing new for it). Appended to NPCS and SIDES by
// config/quests.js (a task's place on the wire is its place in SIDES: these come last).
// Units: metres, seconds, m/s.

// The rounds they walk (W.hopeTown.loops, in turn): `who` in the order of the rounds; each walks `walk` m/s [least,
// most], stays `stay` s at each corner of its round [least, most]; one she stops by (on foot, `stop` m near him,
// going no faster than `slow` m/s: she who runs past is not waited for, and he does not stand in her way) stops,
// turns to her and waits; luck: their own stream (where in its round each begins, its pace, its stays)
export const FOLK = { who: ['warden', 'medic', 'farmer', 'goatwife', 'child'], walk: [1.15, 1.45], stay: [4, 11], stop: 4.5, slow: 2, luck: 0x40f01 };

// They are people of NPCS (config/quests.js) who walk: `walk` (no `at`: where each is, is hope-folk.js's word at a
// step); r: m, the body's radius (she does not walk through him); the child is smaller
/** @type {Record<string, any>} */
export const HOPE_NPCS = {
  warden: { walk: true, r: 0.45 }, // the captain of the town's watch: the creatures round it
  medic: { walk: true, r: 0.45 }, // the town's doctor: what the spirits leave, for his medicines
  farmer: { walk: true, r: 0.45 }, // (the village's, come to town: config/quests.js 'shoes', 'sheep')
  goatwife: { walk: true, r: 0.45 }, // (the village's: 'goat')
  child: { walk: true, r: 0.3 }, // (the village's: 'toy')
};

// Their tasks (as config/quests.js SIDES: by, to, lv, kill, n, near, r, xp, card, thing); again: it comes back once
// handed in. Near: the town's square (hope-town.js places); a task whose creatures live nowhere within its r is not
// offered (side-quests.js can).
/** @type {any[]} */
export const HOPE_SIDES = [
  { id: 'h-wolves', by: 'warden', lv: [1, 6], kill: ['wolf'], n: 5, near: 'hope-square', r: 800, xp: 0.3, again: true },
  { id: 'h-kraken', by: 'warden', lv: [4, 11], kill: ['kraken'], n: 2, near: 'hope-square', r: 2800, xp: 0.45, again: true },
  { id: 'h-orcs', by: 'warden', lv: [8, 16], kill: ['orc'], n: 8, near: 'hope-square', r: 4500, xp: 0.45, again: true },
  { id: 'h-glow', by: 'medic', lv: [1, 6], kill: ['wispBlue'], n: 4, near: 'hope-square', r: 800, xp: 0.25, again: true },
  { id: 'h-ember', by: 'medic', lv: [3, 9], kill: ['wispRed'], n: 5, near: 'hope-square', r: 1000, xp: 0.3, again: true },
  { id: 'h-hay', by: 'farmer', lv: [2, 8], kill: ['wispRed'], n: 4, near: 'hope-square', r: 900, xp: 0.3, again: true },
  { id: 'h-goats', by: 'goatwife', lv: [1, 7], kill: ['wolf'], n: 3, near: 'hope-square', r: 600, xp: 0.25, again: true },
  { id: 'h-note', by: 'child', to: 'warden', lv: [1, 6], xp: 0.2 },
];
