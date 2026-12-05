// Her journal on J: a window with two tabs. «Задания»: her main tasks (config/quests.js QUESTS) done and the one she
// is on, each with its story, and her side tasks taken and handed in. «Мир»: the notes of the world she has opened
// (shared/journal.js: which, and when, is the Sim's; their words: client/lore-words.js), the newest first. A note
// opened is announced on the HUD («Новая запись в журнале»), after a talk or the film if one plays.
// The game runs on under it, as under the map: her keys are hers (J, the arrows, Enter and Esc are not the game's keys).
// ← →: the tabs (or a click on one, with the mouse free); ↑ ↓: a task to choose (on «Мир»: scroll); Enter, or a click
// (a tap) on a task's «Автобой»: the auto-battle does that task (MID's quest focus: client/autobattle.js, `onDo`);
// Esc or J: shut.
import { QUESTS } from '../shared/config/quests.js';
import { handTo, isReady } from '../shared/side-quests.js';
import { specOf, mayChoose } from '../shared/spec.js';
import { TEXT, wayTo } from './quest-view.js';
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
    this.pick = -1; // the task chosen with ↑ ↓ (its place among those the auto-battle may be sent to), -1: none
    /** A task sent to the auto-battle ({kind: 'main' | 'side' | 'spec', id}): client/autobattle.js. @type {((f:{kind:string, id:string}) => void) | null} */
    this.onDo = null;
    /** The task the auto-battle does now ('main:wolves'), marked. @type {() => string} */
    this.doing = () => '';
    addEventListener('keydown', e => this.key(e.code, e.repeat, e.ctrlKey));
    this.el.addEventListener('click', e => {
      const t = /** @type {any} */ (e.target), tab = t?.dataset?.tab, task = t?.closest?.('[data-do]')?.dataset?.do;
      if (TABS.includes(tab)) this.show(tab);
      else if (task) this.send(task);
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
    const tasks = this.tab === 'quests' ? this.tasks() : [];
    if ((code === 'ArrowUp' || code === 'ArrowDown') && tasks.length) return (this.pick = (Math.max(-1, this.pick) + (code === 'ArrowDown' ? 1 : tasks.length - 1)) % tasks.length), this.draw(), this.into(), true;
    if (code === 'ArrowUp' || code === 'ArrowDown') return (this.el.scrollTop = (this.el.scrollTop || 0) + (code === 'ArrowDown' ? SCROLL : -SCROLL)), true;
    if (code === 'Enter' && tasks[this.pick]) return this.send(tasks[this.pick]), true;
    return false;
  }
  /** The tasks the auto-battle may be sent to, in the order shown: 'spec:way', 'main:wolves', 'side:goat'. */
  tasks() {
    const Q = this.sim.quests, q = Q.now;
    return [...(mayChoose(this.sim.hero) ? ['spec:way'] : []), ...(q && TEXT[q.id] ? ['main:' + q.id] : []), ...Q.side.on.filter(s => SIDE_TEXT[s.id] && Q.side.task(s.id)).map(s => 'side:' + s.id)];
  }
  // a task sent to the auto-battle; the journal shuts (she sees her go)
  send(task) {
    const [kind, id] = task.split(':');
    this.onDo?.({ kind, id });
    this.shut();
  }
  // the task chosen kept in sight
  into() {
    /** @type {any} */ (this.el.querySelector?.('.entry.pick'))?.scrollIntoView?.({ block: 'nearest' });
  }
  toggle() {
    if (this.open) this.shut();
    else (this.open = true), (this.el.scrollTop = 0), this.draw();
  }
  shut() {
    this.open = false;
    this.pick = -1;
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
    const J = JOURNAL, Q = this.sim.quests, h = this.sim.hero, out = [`<h4>${J.main}</h4>`], chosen = this.tasks()[this.pick];
    // (a task the auto-battle may be sent to: its button «Автобой», the one it does now marked; the one chosen with ↑ ↓)
    const mark = task => {
      const doing = this.doing() === task;
      return { cls: task === chosen ? ' pick' : '', btn: `<button data-do="${task}"${doing ? ' class="doing"' : ''}>${doing ? AUTO.doing : AUTO.do}</button>` };
    };
    const shown = QUESTS.slice(0, Math.min(Q.i + 1, QUESTS.length));
    for (let i = shown.length - 1; i >= 0; i--) {
      const q = shown[i], t = TEXT[q.id], now = i === Q.i;
      if (!t) continue;
      let line = '', d = { cls: '', btn: '' };
      if (now) {
        const goal = Q.target(), far = goal && q.go ? Math.round(Math.hypot(goal.x - h.x, goal.z - h.z) / 10) * 10 : 0;
        line = `<em>${t.line({ got: Q.got, of: q.n || 0, far, way: q.kill ? wayTo(goal, h) : '' })}</em>`;
        d = mark('main:' + q.id);
      }
      out.push(`<div class="entry${now ? ' now' : ' done'}${d.cls}"><b>${t.title}</b><small>${now ? J.now : J.done}</small>${d.btn}<p>${QUEST_STORY[q.id] || ''}</p>${line}</div>`);
    }
    if (Q.i >= QUESTS.length) out.splice(1, 0, `<p class="none">${J.allMain}</p>`);
    // (the change of class: to be made at the elder, or made: shared/spec.js)
    const way = specOf(h);
    if (mayChoose(h)) {
      const d = mark('spec:way');
      out.splice(1, 0, `<div class="entry now${d.cls}"><b>${CHANGE.title}</b><small>${J.now}</small>${d.btn}<p>${CHANGE.ask}</p></div>`);
    }
    else if (way) out.splice(1, 0, `<div class="entry done"><b>${CHANGE.title}</b><small>${J.done}</small><p>${CHANGE.chosen} ${way.name}</p></div>`);
    out.push(`<h4>${J.side}</h4>`);
    const S = Q.side, side = [];
    for (const s of S.on) {
      const st = SIDE_TEXT[s.id], sq = S.task(s.id);
      if (!st || !sq) continue;
      const ready = isReady(sq, s.got), line = ready && sq.kill ? `Вернись к ${TO[handTo(sq)]}` : st.line({ got: s.got, of: sq.n || 1, ready }), d = mark('side:' + s.id);
      side.push(`<div class="entry now${d.cls}"><b>${st.title}</b><small>${PEOPLE[sq.by] || ''}</small>${d.btn}<p>${story(st)}</p><em>${line}</em></div>`);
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

// the auto-battle's button on a task (client/autobattle.js): sends it to do the task; on the one it does now
const AUTO = { do: '▶ Автобой', doing: '◆ Автобой делает' };
// the change of class in the journal (shared/spec.js)
const CHANGE = { title: 'Смена класса', ask: 'Ты достигла 10-го уровня: поговори со старостой Надежды и выбери свой путь.', chosen: 'Твой путь:' };

// a side task's story: the first thing the one who gives it says of it
const story = st => (st.offer && (st.offer.find(l => l[0] !== 'her') || [])[1]) || '';
