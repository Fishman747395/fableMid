// Her game kept in this browser from one visit to the next (what is kept, and how a record is checked:
// shared/save.js). It is written when it has changed: looked at every few seconds, and once more as the page is
// left. A record that cannot be read is put aside, not lost: the next writing would go over it.
import { saveOf, loadSave } from '../shared/save.js';

const KEY = 'gtamidfable.save', ASIDE = KEY + '.bad';
const EVERY = 5; // s between two looks at whether there is something new to write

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

  /** The record kept is taken into the game that has just begun. @returns {'none' | 'loaded' | 'bad'} */
  load() {
    let raw = null, data = null;
    try {
      raw = this.store.getItem(KEY);
      data = raw && JSON.parse(raw);
    } catch {} // (a browser that keeps nothing, a record that is not JSON: seen below)
    if (!raw) return 'none';
    if (!loadSave(this.sim, data)) return this.write(ASIDE, raw), 'bad';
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
