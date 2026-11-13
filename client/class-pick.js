// The choice of her class: a card for each class on the start screen, which is the pause's screen too (Esc), hers
// lit. A click on a card asks the Sim (shared/classes.js pickClass): whether she may change now is the Sim's rule,
// not the page's. Refused (she is in a fight), the page says why for a while.
import { CLASSES, CLASS_KEYS } from '../shared/config/classes.js';
import { pickClass } from '../shared/classes.js';

// what a class is, in a line
const ROLE = {
  blade: 'Ближний бой: серия из трёх ударов, выпад, вихрь, призрачный натиск',
  archer: 'Дальний бой: стрелы по прицелу, прицельный выстрел, град, капкан, отскок',
};
const REFUSED = 'В бою героя не сменить: сначала разберись с теми, кто на тебя напал';
const NOTE_FOR = 4; // s the refusal is on the screen

export class ClassPick {
  /**
   * @param {HTMLElement} el  where the cards go @param {HTMLElement} note  where a refusal is said
   * @param {import('../shared/sim.js').Sim} sim
   */
  constructor(el, note, sim) {
    this.el = el;
    this.note = note;
    this.sim = sim;
    this.left = 0; // s the refusal is still shown
    /** A class's key → its card. @type {Map<string, HTMLButtonElement>} */
    this.cards = new Map(CLASS_KEYS.map(cls => {
      const card = document.createElement('button'), name = document.createElement('b'), role = document.createElement('span');
      name.textContent = CLASSES[cls].name;
      role.textContent = ROLE[cls];
      card.appendChild(name);
      card.appendChild(role);
      card.onclick = e => {
        e.stopPropagation(); // (a click on the start screen takes the mouse and plays: a click on a card only chooses)
        this.pick(cls);
      };
      el.appendChild(card);
      return [cls, card];
    }));
  }

  /** She asks to be a class; refused, why is said for a while. Returns whether she is it now. */
  pick(cls) {
    const ok = pickClass(this.sim, cls);
    this.left = ok ? 0 : NOTE_FOR;
    return ok;
  }

  /** @param {boolean} show  the game stands (its start, a pause): the cards are on the screen @param {number} dt  s of this frame */
  update(show, dt) {
    this.left = Math.max(0, this.left - dt);
    if (this.el.hidden === show) this.el.hidden = !show;
    if (!show) return;
    for (const [cls, card] of this.cards) {
      const lit = cls === this.sim.hero.cls ? 'on' : '';
      if (card.className !== lit) card.className = lit;
    }
    const said = this.left > 0 ? REFUSED : '';
    if (this.note.textContent !== said) this.note.textContent = said;
  }
}
