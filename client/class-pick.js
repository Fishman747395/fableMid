// The choice of her class: a card for each class on the start screen, which is the pause's screen too (Esc), hers
// lit; a class she may not be yet (shared/classes.js classesOf) is a dim card «coming soon», and its line of the keys'
// help (index.html data-cls) is hidden. A click on a card asks the Sim (shared/classes.js pickClass): whether she may change now is the Sim's rule,
// not the page's. Refused (she is in a fight), the page says why for a while. Лерони's card has the colours of
// her blade of light under it (saber.js): a click on one makes it hers.
import { CLASSES, CLASS_KEYS } from '../shared/config/classes.js';
import { pickClass, classesOf } from '../shared/classes.js';
import { SABERS, saberNow, setSaber } from './saber.js';
import { isOnline } from './which-game.js';

// what a class is, in a line
const ROLE = {
  blade: 'Ближний бой: серия из трёх ударов, выпад, вихрь, призрачный натиск',
  archer: 'Дальний бой: стрелы по прицелу, прицельный выстрел, град, капкан, отскок',
  assassin: 'Скрытность и кинжалы: невидимость, метки и расправа, шаг в тень за спину, дым, яд, метка смерти',
  healer: 'Лечит себя и питомца: молния света, быстрое и великое исцеление, обновление, щит, очищение, поднятие, святилище',
  warlock: 'Урон со временем: стрела тьмы, проклятия агонии и чумы, вытягивание жизни, руна оцепенения, сон, дань крови, жатва',
  kinetic: 'Световой меч и сила мысли: серия из трёх ударов, бросок к врагу, телекинетический толчок',
};
const REFUSED = 'В бою героя не сменить: сначала разберись с теми, кто на тебя напал';
const SOON = 'Скоро'; // on the card of a class she may not be yet
const SOON_NOTE = 'Этот герой скоро появится';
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
    this.said = REFUSED; // what the refusal says
    this.helped = ''; // the class the keys' help was last fitted to
    /** A class's key → its card. @type {Map<string, HTMLButtonElement>} */
    this.cards = new Map(CLASS_KEYS.map(cls => {
      const card = document.createElement('button'), name = document.createElement('b'), role = document.createElement('span'), soon = document.createElement('i');
      name.textContent = CLASSES[cls].name;
      role.textContent = ROLE[cls];
      soon.textContent = SOON;
      card.appendChild(name);
      card.appendChild(role);
      card.appendChild(soon);
      if (cls === 'kinetic') card.appendChild(this.sabers());
      card.onclick = e => {
        e.stopPropagation(); // (a click on the start screen takes the mouse and plays: a click on a card only chooses)
        this.pick(cls);
      };
      el.appendChild(card);
      return [cls, card];
    }));
  }

  /** The row of her blade's colours: a dot of each, hers ringed; a click makes it hers (and does not choose the card). */
  sabers() {
    const row = document.createElement('span');
    row.className = 'sabers';
    /** @type {HTMLElement[]} */
    const dots = [];
    const mark = () => dots.forEach(d => d.classList.toggle('on', d.dataset.saber === saberNow()));
    for (const [key, s] of Object.entries(SABERS)) {
      const dot = document.createElement('span');
      dot.dataset.saber = key;
      dot.title = s.name;
      dot.style.background = `#${s.color.toString(16).padStart(6, '0')}`;
      dot.onclick = e => {
        e.stopPropagation(); // (the colour is chosen, not the card)
        setSaber(key);
        mark();
      };
      dots.push(dot);
      row.appendChild(dot);
    }
    mark();
    return row;
  }

  /** She asks to be a class; refused, why is said for a while. Returns whether she is it now. */
  pick(cls) {
    const ok = pickClass(this.sim, cls);
    this.left = ok ? 0 : NOTE_FOR;
    this.said = classesOf(this.sim).includes(/** @type {any} */ (cls)) ? REFUSED : SOON_NOTE;
    return ok;
  }

  /** @param {boolean} show  the game stands (its start, a pause): the cards are on the screen @param {number} dt  s of this frame */
  update(show, dt) {
    this.left = Math.max(0, this.left - dt);
    if (this.el.hidden === show) this.el.hidden = !show;
    if (!show) return;
    const open = classesOf(this.sim);
    for (const [cls, card] of this.cards) {
      const lit = cls === this.sim.hero.cls ? 'on' : open.includes(cls) ? '' : 'soon';
      if (card.className !== lit) card.className = lit;
    }
    // (the keys' help: only her class's line, and only what this game has: PvP online, the auto-battle off the trainee island)
    if (this.helped !== this.sim.hero.cls) {
      this.helped = this.sim.hero.cls;
      const has = { online: isOnline(), isle: !this.sim.world.noob };
      for (const line of /** @type {any} */ (document.querySelectorAll('[data-cls]'))) line.hidden = line.dataset.cls !== this.helped;
      for (const line of /** @type {any} */ (document.querySelectorAll('[data-if]'))) line.hidden = !has[line.dataset.if];
    }
    const said = this.left > 0 ? this.said : '';
    if (this.note.textContent !== said) this.note.textContent = said;
  }
}
