// The classes she can be, and the archer's numbers. Units: metres, seconds, m/s, radians.
// A class is its own way to fight: its blow on the left button and its spells on the keys. The blade's numbers are
// older than the classes and stay where they were (./core.js: SLASH, SPELLS).
import { SPELLS } from './core.js';

/**
 * Every class: its Russian name (the screen's), and its spells in the order of the keys that cast them: the right
 * button, E, R, 1, 2, 3, 4 (the page turns a key into the spell at its place: client/input.js).
 */
export const CLASSES = {
  blade: { name: 'Клинок', spells: ['lunge', 'storm', 'phantom'] },
  archer: { name: 'Лучник', spells: ['aimed', 'rain', 'pierce', 'trap', 'leap', 'quiver'] },
};
export const CLASS_KEYS = /** @type {(keyof typeof CLASSES)[]} */ (Object.keys(CLASSES));

// The archer (archer.js). mp: what a spell costs; cd: s until it can be cast again; dmg: × her blade's blow.
export const ARCHER = {
  // the bow (the left button): `cast` s the whole draw, the arrow leaves at the share `at` of it; `cd` s from one
  // draw's start to the next; she moves at the share `move` of her speed while she draws; the arrow flies `far` m
  shot: { cast: 0.4, at: 0.6, cd: 0.55, move: 0.6, dmg: 0.7, speed: 60, far: 45 },
  // the aimed shot (the right button): she draws for `time` s, turning with the camera, then one heavy arrow
  aimed: { mp: 20, cd: 6, time: 1.1, move: 0.25, dmg: 3, speed: 95, far: 70 },
  // the rain of arrows (E): on the creature nearest to her aim (within `far` m and ±`arc` rad of it; nobody: `ahead`
  // m before her) `hits` volleys, one every `every` s, each a blow on everybody within r m
  rain: { mp: 35, cd: 10, far: 22, arc: 0.5, ahead: 12, r: 4.5, hits: 5, every: 0.3, dmg: 0.6 },
  // the piercing arrow (R): it stops at no creature: everybody within `wide` m of its way takes the blow, once
  pierce: { mp: 60, cd: 24, dmg: 3.6, speed: 85, far: 55, wide: 1.1 },
  // the trap (1): laid at her feet, set after `arm` s, it lies `life` s; the first creature within r m of it takes a
  // blow and stands stunned `hold` s (a leader takes the blow only); `most` of them lie at once
  trap: { mp: 20, cd: 12, arm: 0.6, life: 25, r: 1.6, hold: 3, dmg: 1, most: 2 },
  // the leap back (2): `far` m away from her aim in `time` s, unhurt; the creatures within r m of where she stood
  // are slow for `slow` s
  leap: { mp: 15, cd: 8, far: 7, time: 0.25, r: 4, slow: 3 },
  // the quiver (3): her arrows' element, in turn. Fire: the struck burns `secs` s, losing the share `k` of the
  // arrow's own blow a second; ice: it is slow; venom: it takes more from every blow (AIL.soft)
  quiver: { cd: 0.5, kinds: /** @type {const} */ (['fire', 'ice', 'venom']), fire: { secs: 3, k: 0.25 }, ice: { secs: 2.5 }, venom: { secs: 4 } },
  // the eagle's eye (always hers): an arrow that has flown more than `from` m hits the harder, by `k` of its blow
  // at `full` m and further
  eye: { from: 8, full: 28, k: 0.5 },
  // an arrow in flight: it hits within r m of its way; land that rises more than `rise` m in one step of its flight
  // stops it; drawn `chest` m over the floor
  arrow: { r: 0.45, rise: 1.2, chest: 1.3 },
};

/** A spell's numbers, whichever class it is of. @returns {{mp?:number, cd:number}} */
export const spellOf = kind => SPELLS[kind] || ARCHER[kind];
