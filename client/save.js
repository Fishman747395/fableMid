// Her game kept in this browser from one visit to the next (what is kept, and how a record is checked:
// shared/save.js). It is written when it has changed: looked at every few seconds, and once more as the page is
// left. A record that cannot be read is put aside, not lost: the next writing would go over it.
import { saveOf, loadSave } from '../shared/save.js';

const KEY = 'gtamidfable.save', ASIDE = KEY + '.bad';
const EVERY = 5; // s between two looks at whether there is something new to write

/** Is a game kept in this browser? @param {{getItem(k:string):string|null}} [store] */
export function hasSave(store = globalThis.localStorage) {
  try {
    return !!store.getItem(KEY);
  } catch {
    return false;
  }
}

/**
 * The level of the game kept in this browser (0: none kept, or a record that cannot be read): asked before the game
 * is built, to choose its map (client/which-game.js). @param {{getItem(k:string):string|null} | null} [store]
 */
export function keptLevel(store = globalThis.localStorage) {
  try {
    const lvl = JSON.parse((store && store.getItem(KEY)) || 'null')?.lvl;
    return Number.isInteger(lvl) && lvl > 0 ? lvl : store && store.getItem(KEY) ? 1 : 0; // (a record from before the levels: level 1)
  } catch {
    return 0;
  }
}

/**
 * A new game alone (the menu's «Новая игра»): the kept game is not thrown away but put aside (KEY.prev: one, the
 * last), so a wrong click costs nothing that cannot be brought back by hand.
 * @param {{getItem(k:string):string|null, setItem(k:string, v:string):void, removeItem(k:string):void}} [store]
 */
export function startAnew(store = globalThis.localStorage) {
  try {
    const raw = store.getItem(KEY);
    if (raw) store.setItem(KEY + '.prev', raw);
    store.removeItem(KEY);
  } catch {}
}

export class Saver {
  /**
   * @param {import('../shared/sim.js').Sim} sim
   * @param {{getItem(k:string):string|null, setItem(k:string, v:string):void}} [store]  where it is kept (the browser's own)
   */
  constructor(sim, store = localStorage) {
    this.sim = sim;
    this.store = store;
    this.last = ''; // the record as it was last written (or read)
    this.wait = EVERY;
  }

  /** The record kept is taken into the game that has just begun (`stay`: she is not moved to the place it kept: she came through a portal). @returns {'none' | 'loaded' | 'bad'} */
  load(stay = false) {
    let raw = null, data = null;
    try {
      raw = this.store.getItem(KEY);
      data = raw && JSON.parse(raw);
    } catch {} // (a browser that keeps nothing, a record that is not JSON: seen below)
    if (!raw) return 'none';
    if (!loadSave(this.sim, data, { stay })) return this.write(ASIDE, raw), 'bad';
    this.last = JSON.stringify(saveOf(this.sim));
    return 'loaded';
  }

  write(key, text) {
    try {
      this.store.setItem(key, text);
      return true;
    } catch {
      return false; // (a browser that keeps nothing, or is full: she plays on, unkept)
    }
  }

  /** The record is written now, if it is not what was written last. */
  flush() {
    const text = JSON.stringify(saveOf(this.sim));
    if (text !== this.last && this.write(KEY, text)) this.last = text;
  }

  /** One frame: every few seconds the record is looked at. */
  update(dt) {
    if ((this.wait -= dt) > 0) return;
    this.wait = EVERY;
    this.flush();
  }
}
