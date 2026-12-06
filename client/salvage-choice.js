// The player's choice of what is broken into cubes («разобрать всё ниже»: the bag's window sets it, its button and the
// auto-battle read it), kept in this browser: the colour (a tier 2..5) under which things go, and whether the
// auto-battle breaks them by itself. A browser that keeps nothing: the game's own (ENCHANT.under, yes).
import { ENCHANT } from '../shared/config/enchant.js';

const KEY = 'gtamidfable-salvage';
const read = () => {
  try {
    const [u, a] = String(localStorage.getItem(KEY) || '').split(',').map(Number);
    return { under: u >= 2 && u <= 5 ? u : ENCHANT.under, auto: a !== 0 };
  } catch {
    return { under: ENCHANT.under, auto: true };
  }
};
/** @type {{under:number, auto:boolean}} */
export const salvage = typeof localStorage === 'undefined' ? { under: ENCHANT.under, auto: true } : read();
/** The choice is changed, and kept. @param {Partial<typeof salvage>} to */
export function chooseSalvage(to) {
  Object.assign(salvage, to);
  try {
    localStorage.setItem(KEY, `${salvage.under},${salvage.auto ? 1 : 0}`);
  } catch {} // (a browser that keeps nothing: hers until the page is closed)
}
