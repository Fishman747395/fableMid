// Her class: which she is (the blade, the archer), and the change of it: the choice on the start screen and on the
// pause (the page asks with pickClass), and C in the game (the next one in turn). A class's own fight is its own module
// (the blade's: hero.js stepSwing and spells.js; the archer's: archer.js); its numbers are config/classes.js.
import { CLASSES, CLASS_KEYS } from './config/classes.js';

// she is in a fight while a creature near her is after her or her pet
const fighting = sim => sim.monsters.near.some(m => !m.dead && !m.gone && !!m.foe);

/** The waits of a class's spells, all of them ready. @param {keyof typeof CLASSES} cls @returns {Record<string, number>} */
export const cdsOf = cls => Object.fromEntries(CLASSES[cls].spells.map(k => [k, 0]));

/**
 * She is of this class from now: its spells are hers, all ready; what she was in the middle of is dropped.
 * @param {import('./sim.js').Sim} sim @param {keyof typeof CLASSES} cls
 */
export function setClass(sim, cls) {
  Object.assign(sim.hero, { cls, cds: cdsOf(cls), spell: null, swing: -1, combo: 0, hold: 1 });
}

/**
 * She asks to be a class. Not in the middle of a spell or a dash, and not in a fight (a free change of all her
 * spells there would be a way round their waiting): then she is told so. Returns whether she is that class now.
 * @param {import('./sim.js').Sim} sim @param {string} cls  a class's key (what is not one is refused: it may come from a page)
 */
export function pickClass(sim, cls) {
  const h = sim.hero;
  if (!Object.hasOwn(CLASSES, cls)) return false;
  if (h.cls === cls) return true;
  if (h.spell || h.rush || fighting(sim)) return sim.tell('noSwap'), false;
  setClass(sim, /** @type {keyof typeof CLASSES} */ (cls));
  sim.tell('class', { cls });
  return true;
}

/** C: she is the next class in turn, by the same rule. @param {import('./sim.js').Sim} sim */
export const swapClass = sim => pickClass(sim, CLASS_KEYS[(CLASS_KEYS.indexOf(sim.hero.cls) + 1) % CLASS_KEYS.length]);
