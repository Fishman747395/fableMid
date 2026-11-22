// Her journal (config/lore.js NOTES): the notes of the world she has opened, in the order she opened them, and whether
// the opening film has been seen. A note opens the first time one of its causes holds, read from the Sim's state
// alone every LORE.every steps (no luck, no clock: the same keys open the same notes at the same steps), and is told
// (`sim.tell('lore', {note})`). Its words, the journal's window and the film are the page's (client/journal.js,
// client/intro.js). Kept between visits (save.js `lore`); online nothing of hers is kept in the browser yet, so her
// notes open again from what the room says of her (her tasks, her level) and from where she goes.
// It lives with her tasks (quests.js): only a game that gives tasks opens notes.
import { NOTES, LORE } from './config/lore.js';

const IDS = new Set(NOTES.map(n => n.id));

/**
 * A kept journal as the game could have written it ({open, intro}): a clean copy, or null.
 * @param {unknown} data @returns {{open:string[], intro:boolean} | null}
 */
export function readLore(data) {
  const o = /** @type {any} */ (data);
  if (!o || typeof o !== 'object' || !Array.isArray(o.open) || typeof o.intro !== 'boolean') return null;
  if (o.open.length > IDS.size || !o.open.every(id => typeof id === 'string' && IDS.has(id)) || new Set(o.open).size !== o.open.length) return null;
  return { open: [...o.open], intro: o.intro };
}
/** A journal of a record kept before there was one: nothing opened, the film not seen (quests.js plays it only to a heroine on her first task). */
export const noLore = () => ({ open: [], intro: false });

export class Journal {
  /** @param {import('./sim.js').Sim} sim @param {import('./quests.js').Quests} quests */
  constructor(sim, quests) {
    this.sim = sim;
    this.quests = quests;
    /** The notes opened, in the order she opened them. @type {string[]} */
    this.open = [];
    this.intro = false; // the opening film has been seen (the page's word: client/intro.js)
  }
  /** Every step of a game that gives tasks: every LORE.every steps the causes are looked at. */
  step() {
    if (this.sim.tick % LORE.every === 0) this.look();
  }
  /** Every note whose cause holds now is opened. */
  look() {
    for (const n of NOTES) if (!this.open.includes(n.id) && n.by.some(c => this.holds(c))) this.add(n.id);
  }
  add(id) {
    this.open.push(id);
    this.sim.tell('lore', { note: id });
  }
  /** Whether a cause (config/lore.js) holds now. @param {any[]} c */
  holds([kind, what]) {
    const sim = this.sim, h = sim.hero, W = sim.world;
    if (kind === 'start') return true;
    if (kind === 'quest') return this.quests.i >= what;
    if (kind === 'side') return this.quests.side.done.includes(what);
    if (kind === 'lvl') return h.lvl >= what;
    if (kind === 'car') return !!h.inCar;
    if (kind === 'card') return Object.keys(sim.loot.cards || {}).length > 0;
    if (kind === 'pet') return !!sim.pet.it;
    if (kind === 'place') {
      const s = (W.sites || []).find(p => p.key === what), r = s && s.r + LORE.near;
      return !!s && (s.x - h.x) ** 2 + (s.z - h.z) ** 2 <= r * r;
    }
    if (kind === 'sees') return (sim.monsters.near || []).some(m => m.kind === what && !m.dead && !m.dummy && (m.x - h.x) ** 2 + (m.z - h.z) ** 2 <= LORE.sight ** 2); // (a dummy of the drill line is no creature met)
    return false;
  }
  /** Her journal as a record keeps it. */
  save() {
    return { open: [...this.open], intro: this.intro };
  }
  /** @param {{open:string[], intro:boolean}} s  a clean record (readLore) */
  load(s) {
    this.open = [...s.open];
    this.intro = s.intro;
  }
}
