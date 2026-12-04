// The change of class on the screen (shared/spec.js): as she presses F by the elder at level 10 (the Sim tells
// 'specOffer'), he tells her of her class's two ways and asks which is hers, a talk played as a scene
// (client/talk-scene.js) whose last line waits for her answer: 1 or 2. The answer is her key: it goes into the next
// step's input (`take`, client/game.js), so online it is sent with her keys and the room's game chooses as hers does.
// Esc: she will think (the elder asks again at her next F). The words are here; the Sim says only which class.
import { SPECS } from '../shared/config/classes.js';
import { npcAt } from '../shared/quests.js';
import { PEOPLE } from './side-words.js';
import { isTouch } from './phone.js';

const NAMES = { her: 'Героиня', ...PEOPLE };
// what the elder says of each class's ways, and how he asks (in the order of SPECS[cls]: the first is the key 1)
export const OFFER = {
  archer: [
    ['elder', 'Десятый уровень. Ты уже не новичок, лучница. Выбирай, как стрелять дальше.'],
    ['elder', 'Следопыт ходит со зверем: питомец крепче и злее, приручение удаётся чаще.'],
    ['elder', 'И «Зов стаи»: свистнешь — питомец на время сильнее.'],
    ['elder', 'Снайпер верит только луку: стрелы летят дальше и бьют больнее.'],
    ['elder', 'И «Выстрел в сердце»: валит и оглушает с одного попадания.'],
    ['elder', 'Выбирай с умом. Переучивать не стану, у меня тут не школа.'],
  ],
};
// the question's line of keys under the last line
const ASK = { archer: isTouch() ? '1 — Следопыт · 2 — Снайпер · ☰ — подумать' : '1 — Следопыт · 2 — Снайпер · Esc — подумать' }; // (a phone: client/touch.js)

export class SpecView {
  /** @param {import('../shared/sim.js').Sim} sim @param {import('./talk-scene.js').TalkScene} talk */
  constructor(sim, talk) {
    this.sim = sim;
    this.talk = talk;
    this.seen = 0;
    /** Her answer, to go into the next step's keys; null: none. @type {string | null} */
    this.want = null;
  }

  /** Her answer, once (the next step's `spec`). */
  take() {
    const w = this.want;
    this.want = null;
    return w;
  }

  /** Every frame: the elder's offer becomes a talk with a question. */
  update() {
    for (const e of this.sim.events) {
      if (e.n <= this.seen) continue;
      this.seen = e.n;
      if (e.kind !== 'specOffer' || !OFFER[e.cls]) continue;
      const npc = npcAt(this.sim.world, e.by), ways = Object.keys(SPECS[e.cls]);
      if (!npc) continue;
      const lines = OFFER[e.cls].map(([who, text]) => ({ who, name: NAMES[who] || who, text }));
      this.talk.play(lines, npc, { hint: ASK[e.cls], keys: ways.map((_, i) => `Digit${i + 1}`), pick: i => (this.want = ways[i]) });
      window.REC?.note('путь', `предложен: ${ways.join(', ')}`);
    }
  }
}
