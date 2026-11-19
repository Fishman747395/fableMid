// Her journal on J: a window with two tabs. «Задания»: her main tasks (config/quests.js QUESTS) done and the one she
// is on, each with its story, and her side tasks taken and handed in. «Мир»: the notes of the world she has opened
// (shared/journal.js: which, and when, is the Sim's; their words: client/lore-words.js), the newest first. A note
// opened is announced on the HUD («Новая запись в журнале»), after a talk or the film if one plays.
// The game runs on under it, as under the map: her keys are hers (J, the arrows and Esc are not the game's keys).
// ← →: the tabs (or a click on one, with the mouse free); ↑ ↓: scroll; Esc or J: shut.
import { QUESTS } from '../shared/config/quests.js';
import { handTo, isReady } from '../shared/side-quests.js';
import { specOf, mayChoose } from '../shared/spec.js';
import { TEXT } from './quest-view.js';
import { SIDE_TEXT, PEOPLE, TO } from './side-words.js';
import { NOTES_TEXT, QUEST_STORY, JOURNAL } from './lore-words.js';

const TABS = /** @type {const} */ (['quests', 'world']);
const SCROLL = 60; // px an arrow scrolls

export class JournalView {
  /**
   * @param {import('../shared/sim.js').Sim} sim @param {{note:(text:string)=>void}} hud
   * @param {import('./talk-scene.js').TalkScene} talk  (a note is announced after a talk, and the journal shuts as one begins)
   */
  constructor(sim, hud, talk) {
    this.sim = sim;
    this.hud = hud;
    this.talk = talk;
    this.el = document.getElementById('journal');
    this.open = false;
    this.tab = /** @type {'quests' | 'world'} */ ('quests');
    this.known = 0; // the notes announced so far (the journal's notes beyond: still to announce)
    this.fresh = new Set(); // notes opened since the journal was last looked at: marked «новое»
    this.html = '';
    addEventListener('keydown', e => this.key(e.code, e.repeat, e.ctrlKey));
    this.el.addEventListener('click', e => {
      const tab = /** @type {any} */ (e.target)?.dataset?.tab;
      if (TABS.includes(tab)) this.show(tab);
    });
  }
  get notes() {
    return this.sim.quests.journal.open;
  }
  /** @returns {boolean}  the key was the journal's */
  key(code, repeat, ctrl) {
    if (ctrl || repeat) return false;
    if (code === 'KeyJ' && !this.talk.on) return this.toggle(), true;
    if (!this.open) return false;
    if (code === 'Escape') return this.shut(), true;
    if (code === 'ArrowLeft' || code === 'ArrowRight') return this.show(TABS[(TABS.indexOf(this.tab) + (code === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length]), true;
    if (code === 'ArrowUp' || code === 'ArrowDown') return (this.el.scrollTop = (this.el.scrollTop || 0) + (code === 'ArrowDown' ? SCROLL : -SCROLL)), true;
    return false;
  }
  toggle() {
    if (this.open) this.shut();
    else (this.open = true), (this.el.scrollTop = 0), this.draw();
  }
  shut() {
    this.open = false;
    if (this.tab === 'world') this.fresh.clear(); // (looked at)
    this.draw();
  }
  /** @param {'quests' | 'world'} tab */
  show(tab) {
    if (this.tab === 'world' && tab !== 'world') this.fresh.clear();
    this.tab = tab;
    this.el.scrollTop = 0;
    this.draw();
  }

  /** Every frame: a note opened is announced (not while a scene plays: its HUD is hidden); the window, if open, follows the game. */
  update() {
    const n = this.notes.length;
    if (n < this.known) this.known = 0; // (a journal taken anew)
    if (n > this.known && !this.talk.on) {
      for (const id of this.notes.slice(this.known)) this.fresh.add(id);
      this.hud.note(JOURNAL.news);
      window.REC?.note('журнал', this.notes.slice(this.known).join(', '));
      this.known = n;
    }
    if (this.open && this.talk.on) this.shut();
    if (this.open) this.draw();
  }

  draw() {
    const html = this.open ? this.page() : '';
    if (html === this.html) return;
    this.html = html;
    this.el.innerHTML = html;
    this.el.hidden = !this.open;
  }

  // the window's HTML: the tabs, then the tab's own
  page() {
    const J = JOURNAL, tabs = TABS.map(k => `<span data-tab="${k}"${k === this.tab ? ' class="on"' : ''}>${J.tabs[k]}</span>`).join('');
    return `<div class="head"><b>${J.title}</b>${tabs}</div>${this.tab === 'quests' ? this.quests() : this.world()}<i>${J.keys}</i>`;
  }
  quests() {
    const J = JOURNAL, Q = this.sim.quests, h = this.sim.hero, out = [`<h4>${J.main}</h4>`];
    const shown = QUESTS.slice(0, Math.min(Q.i + 1, QUESTS.length));
    for (let i = shown.length - 1; i >= 0; i--) {
      const q = shown[i], t = TEXT[q.id], now = i === Q.i;
      if (!t) continue;
      let line = '';
      if (now) {
        const goal = q.go && Q.target(), far = goal ? Math.round(Math.hypot(goal.x - h.x, goal.z - h.z) / 10) * 10 : 0;
        line = `<em>${t.line({ got: Q.got, of: q.n || 0, far })}</em>`;
      }
      out.push(`<div class="entry${now ? ' now' : ' done'}"><b>${t.title}</b><small>${now ? J.now : J.done}</small><p>${QUEST_STORY[q.id] || ''}</p>${line}</div>`);
    }
    if (Q.i >= QUESTS.length) out.splice(1, 0, `<p class="none">${J.allMain}</p>`);
    // (the change of class: to be made at the elder, or made: shared/spec.js)
    const way = specOf(h);
    if (mayChoose(h)) out.splice(1, 0, `<div class="entry now"><b>${CHANGE.title}</b><small>${J.now}</small><p>${CHANGE.ask}</p></div>`);
    else if (way) out.splice(1, 0, `<div class="entry done"><b>${CHANGE.title}</b><small>${J.done}</small><p>${CHANGE.chosen} ${way.name}</p></div>`);
    out.push(`<h4>${J.side}</h4>`);
    const S = Q.side, side = [];
    for (const s of S.on) {
      const st = SIDE_TEXT[s.id], sq = S.task(s.id);
      if (!st || !sq) continue;
      const ready = isReady(sq, s.got), line = ready && sq.kill ? `Вернись к ${TO[handTo(sq)]}` : st.line({ got: s.got, of: sq.n || 1, ready });
      side.push(`<div class="entry now"><b>${st.title}</b><small>${PEOPLE[sq.by] || ''}</small><p>${story(st)}</p><em>${line}</em></div>`);
    }
    for (const id of [...S.done].reverse()) {
      const st = SIDE_TEXT[id];
      if (st) side.push(`<div class="entry done"><b>${st.title}</b><small>${J.done}</small><p>${story(st)}</p></div>`);
    }
    out.push(side.length ? side.join('') : `<p class="none">${J.none}</p>`);
    return out.join('');
  }
  world() {
    const J = JOURNAL, list = [...this.notes].reverse().filter(id => NOTES_TEXT[id]);
    if (!list.length) return `<p class="none">${J.none}</p>`;
    return list.map(id => `<div class="entry note${this.fresh.has(id) ? ' fresh' : ''}"><b>${NOTES_TEXT[id].title}</b>${this.fresh.has(id) ? `<small>${J.fresh}</small>` : ''}<p>${NOTES_TEXT[id].text}</p></div>`).join('');
  }
}

// the change of class in the journal (shared/spec.js)
const CHANGE = { title: 'Смена класса', ask: 'Ты достигла 10-го уровня: поговори со старостой Надежды и выбери свой путь.', chosen: 'Твой путь:' };

// a side task's story: the first thing the one who gives it says of it
const story = st => (st.offer && (st.offer.find(l => l[0] !== 'her') || [])[1]) || '';
