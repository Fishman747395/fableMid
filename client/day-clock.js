// The hour the picture is drawn at. With the day going round (a look's `cycle`: client/look.js) it is the shared
// clock's (shared/daytime.js) at a step every player of a room counts alike: the room's online (the snapshots carry
// it), the Sim's own alone. Without (the look `low`) the day stands where the game puts it (noon).
// `?time=21.5` in the address stands the day at that hour (a test's, a picture's: it changes only this page's
// picture). The developer's key (`]`) moves her picture's day on by an hour: the game's own hour stays the room's.
import { hourAt } from '../shared/daytime.js';

export const DEV = { key: 'BracketRight', step: 1 }; // the developer's key, and h it moves the day on by
const wrap = h => ((h % 24) + 24) % 24;

export class DayClock {
  /** @param {boolean} on  does the day go round in this look @param {string} [search]  the address's query */
  constructor(on, search = location.search) {
    this.on = on;
    const asked = parseFloat(new URLSearchParams(search).get('time') ?? '');
    /** @type {number|null} h the day stands at, or null: it goes */
    this.fixed = on && Number.isFinite(asked) ? wrap(asked) : null;
    this.skip = 0; // h the developer has moved the day on by
    this.dev = false; // is she the developer (client/dev.js): her key works
  }

  /** The hour at a step (a fraction of one between two). @param {number} step */
  hour(step) {
    return this.fixed ?? wrap(hourAt(step) + this.skip);
  }

  /**
   * A key pressed: the developer's moves her day on by DEV.step hours. Returns the words for the screen, or ''.
   * @param {string} code  the key's (KeyboardEvent.code) @param {number} step  the step it is now
   */
  key(code, step) {
    if (!this.on || !this.dev || code !== DEV.key) return '';
    if (this.fixed === null) this.skip = wrap(this.skip + DEV.step);
    else this.fixed = wrap(this.fixed + DEV.step);
    const h = this.hour(step), hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    return `Время суток: ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
}
