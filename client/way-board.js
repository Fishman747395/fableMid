// A waystone's board on the screen (shared/waystones.js): as she presses F by a town's stone (the Sim tells
// 'wayBoard'), the stone «speaks» as a talk scene (client/talk-scene.js) whose last line lists the towns she has stood
// in, a number each; her answer is her key: it goes into her next step's input as an asking ({do: 'way', i}:
// client/game.js), so online it is sent with her keys and the room's game moves her as hers does. Esc: she stays.
// The words are here; the Sim says nothing but the board's event. Fetched after the game has begun (game.js).
import { stonesOf } from '../shared/waystones.js';
import { isTouch } from './phone.js';

const NAME = 'Камень пути';

export class WayBoard {
  /** @param {import('../shared/sim.js').Sim} sim @param {import('./talk-scene.js').TalkScene} talk */
  constructor(sim, talk) {
    this.sim = sim;
    this.talk = talk;
    this.seen = sim.told;
    /** The stone she chose, to go into the next step's keys; null: none. @type {number | null} */
    this.want = null;
  }

  /** Her choice, once (the next step's asking). @returns {{do:'way', i:number} | null} */
  take() {
    const w = this.want;
    this.want = null;
    return w === null ? null : { do: 'way', i: w };
  }

  /** Every frame: the board's event becomes a talk with a question. */
  update() {
    for (const e of this.sim.events) {
      if (e.n <= this.seen) continue;
      this.seen = e.n;
      if (e.kind === 'wayBoard') this.show(e.at);
    }
  }

  // the stone's words and the list of the towns; the numbers of those it takes her to
  show(at) {
    const sim = this.sim, S = sim.stones, list = stonesOf(sim.world), here = list[at];
    if (!here) return;
    const open = [], closed = [];
    list.forEach((s, i) => {
      const why = S.barOf(i);
      if (!why) open.push(i);
      else if (why === 'closed') closed.push(`✕ ${s.name}: земля ещё закрыта`);
    });
    const left = list.length - 1 - open.length - closed.length;
    const towns = [...open.map((i, k) => `${k + 1} — ${list[i].name}`), ...closed].join(' · ');
    const lines = [
      { who: 'stone', name: NAME, text: open.length ? `${here.name}. Камень помнит города, где ты стояла. Выбери — и ты там.` : `${here.name}. Камень помнит только это место. Дойди до другого города — запомнит и его.` },
      ...(towns ? [{ who: 'stone', name: NAME, text: left > 0 ? `${towns} · не найдено городов: ${left}` : towns }] : []),
    ];
    const nums = open.map((_, k) => k + 1).join(', '), hint = isTouch() ? (open.length ? `${nums} — выбрать · ☰ — остаться` : '☰ — уйти') : open.length ? `${nums} — выбрать · Esc — остаться` : 'Esc — уйти'; // (a phone: client/touch.js)
    this.talk.play(lines, { key: 'stone', x: here.x, y: here.y, z: here.z }, { hint, keys: open.map((_, k) => `Digit${k + 1}`), pick: k => (this.want = open[k]) });
    window.REC?.note('камень пути', `доска: ${here.key}, открыто ${open.length}`);
  }
}
