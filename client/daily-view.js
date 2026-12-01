// The daily boss's board on the screen (shared/daily-fight.js): as she presses F by the challenge stone (the Sim tells
// 'dailyBoard'), the stone «speaks» as a talk scene (client/talk-scene.js) whose last line lists the bosses: each with
// what it asks (her level, her gear's strength) and what a win gives, or why it is barred to her today. Her answer, a
// boss's number among those she may fight, is her key: it goes into her next step's input (`take`, client/game.js),
// so online it is sent with her keys and the room's game begins the fight as hers does. Esc: not today.
// The words are here; the Sim says nothing but the board's event (what it shows is read from her game's state).
import { DAILY } from '../shared/config/daily.js';
import { gearOf } from '../shared/daily.js';
import { SPECIES } from '../shared/config/bestiary.js';
import { BANDS } from '../shared/config/progress.js';
import { isTouch } from './phone.js';

const fmt = v => v.toFixed(1);
// a boss barred to her, by why (shared/daily.js barOf): each line whole, so that it is said in English as a whole
const BARRED = { tier: B => `✕ ${B.name}: его тир откроется с ур. ${BANDS[SPECIES[B.kind].tier][0]}`, tried: B => `✕ ${B.name}: сегодня уже был вызов`, level: B => `✕ ${B.name}: нужен ур. ${B.lv}`, gear: B => `✕ ${B.name}: нужно снаряжение ${fmt(B.gear)}` };

export class DailyView {
  /** @param {import('../shared/sim.js').Sim} sim @param {import('./talk-scene.js').TalkScene} talk */
  constructor(sim, talk) {
    this.sim = sim;
    this.talk = talk;
    this.seen = 0;
    /** Her choice, to go into the next step's keys; null: none. @type {string | null} */
    this.want = null;
  }

  /** Her choice, once (the next step's `daily`). */
  take() {
    const w = this.want;
    this.want = null;
    return w;
  }

  /** Every frame: the board's event becomes a talk with a question. */
  update() {
    for (const e of this.sim.events) {
      if (e.n <= this.seen) continue;
      this.seen = e.n;
      if (e.kind === 'dailyBoard') this.show();
    }
  }

  // the stone's words and the list of the bosses; the keys of those she may fight
  show() {
    const sim = this.sim, D = sim.daily, s = sim.world.dailyStone, gear = gearOf(sim.loot.worn);
    if (!s) return;
    const open = [];
    const list = DAILY.bosses.map(B => {
      const why = D.barOf(B.key);
      if (why) return BARRED[why] ? BARRED[why](B) : `✕ ${B.name}`;
      open.push(B.key);
      return `${open.length} — ${B.name} (ур. ${B.lv}+, снаряжение ${fmt(B.gear)}, ${B.points} очк.)`;
    });
    const name = 'Камень вызова', test = DAILY.test ? [{ who: 'stone', name, text: 'Игра в разработке: любой босс, с любого уровня, сколько угодно раз. Очки не считаются.' }] : [];
    const lines = [
      ...test,
      { who: 'stone', name, text: `Раз в день здесь бросают вызов одному боссу. Победа — очки, поражение — попытка сгорит до завтра. Твоё снаряжение: ${fmt(gear)}, очков: ${D.rec.points}.` },
      { who: 'stone', name, text: list.join(' · ') },
    ];
    const nums = open.map((_, i) => i + 1).join(', '), hint = isTouch() ? (open.length ? `${nums} — выбрать · ☰ — не сегодня` : '☰ — уйти') : open.length ? `${nums} — выбрать · Esc — не сегодня` : 'Esc — уйти'; // (a phone: client/touch.js)
    this.talk.play(lines, { key: 'stone', x: s.x, y: s.y, z: s.z }, { hint, keys: open.map((_, i) => `Digit${i + 1}`), pick: i => (this.want = open[i]) });
    window.REC?.note('босс дня', `доска: ${open.join(', ') || 'никого'}`);
  }
}
