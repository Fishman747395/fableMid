// Her task on the screen (shared/quests.js): its line at the top right (what to do, how many are left, how far the
// place is), a line among the news when a task is given or done, and the talk that follows a task (the elder tells her
// of the world): its lines are here, each with its speaker, and it is played as a scene (client/talk-scene.js). The
// words are here: the Sim only says which task and how far along (config/quests.js QUESTS).
// Her side tasks too (shared/side-quests.js): a line each under her main task's, the news of them, and the talks with
// the people who give them as she presses F by them (their words: client/side-words.js).
import { QUESTS } from '../shared/config/quests.js';
import { handTo, isReady } from '../shared/side-quests.js';
import { PEOPLE, TO, CHAT, EARLY, FULL, SIDE_TEXT } from './side-words.js';
import { TOWN_MAIN, TOWN_TALKS } from './town-words.js';

// what each task says: its title, and its line (got: how many felled; far: m to the place); the map's cards name a task by its title (client/map-cards.js)
export const TEXT = {
  hope: { title: 'Дорога в Надежду', line: ({ far }) => `Добеги до города Надежды и поговори со старостой на площади${far ? ` · ${far} м` : ''}` },
  wolves: { title: 'Пятнадцать волков', line: ({ got, of, way }) => `Убей волков вокруг города: ${got} из ${of}${way}` },
  orcs: { title: 'Орки Южных лугов', line: ({ got, of, way }) => `Убей орков на Южных лугах: ${got} из ${of}${way}` },
  ...TOWN_MAIN, // (past the orcs: the far towns' chapters, client/town-words.js)
};
// where the nearest of a task's creatures are: the side of the world (x is east, z is south) and the metres, from `near` m on
const WAY = { near: 60, sides: ['к югу', 'к юго-востоку', 'к востоку', 'к северо-востоку', 'к северу', 'к северо-западу', 'к западу', 'к юго-западу'] };
/** « · ближайшие к югу, 900 м» to a place from her, or '' (none, or she is there). @param {{x:number, z:number} | null} goal @param {{x:number, z:number}} h */
export function wayTo(goal, h) {
  const far = goal ? Math.hypot(goal.x - h.x, goal.z - h.z) : 0;
  if (far < WAY.near) return '';
  const side = WAY.sides[((Math.round(Math.atan2(goal.x - h.x, goal.z - h.z) / (Math.PI / 4)) % 8) + 8) % 8];
  return ` · ближайшие ${side}, ${Math.round(far / 10) * 10} м`;
}
// the talks: after a task is done, who says what (LORE.md): 'her', or a person of the place (config/quests.js NPCS)
const NAMES = { her: 'Героиня', ...PEOPLE };
export const TALKS = {
  hope: [
    ['elder', 'Ещё одна. Сорок третья за месяц. Имя потом, сперва слушай.'],
    ['her', 'Говорят, ты тут всем объясняешь, что творится.'],
    ['elder', 'Люблю это дело. Из-под земли полезли монстры: в Варшаве, в Минске, в МИДе.'],
    ['elder', 'Варшаву и Минск отбили. МИД — нет. Там сидит Бейн, Ночной кошмар.'],
    ['elder', 'При нём шесть всадников огня. Все, кого видишь вокруг, идут туда за славой.'],
    ['elder', 'Сбивайся с ними в отряды. Быстрее, веселее, и мне меньше вычёркивать.'],
    ['elder', 'Но пока ты новичок. Вокруг города волки: убей пятнадцать, потом поговорим.'],
    ['her', 'Пятнадцать. Хорошо, что не пятьдесят.'],
    ['elder', 'Пятьдесят — это орки. Это потом.'],
  ],
  ...TOWN_TALKS, // (each far town's commandant as she comes: client/town-words.js)
};

// a talk's lines as talk-scene.js plays them
const lines = list => list.map(([who, text]) => ({ who, name: NAMES[who] || who, text }));

export class QuestView {
  /** @param {import('../shared/sim.js').Sim} sim @param {{note:(text:string)=>void}} hud @param {import('./talk-scene.js').TalkScene} talk  where a talk is played */
  constructor(sim, hud, talk) {
    this.sim = sim;
    this.hud = hud;
    this.talk = talk;
    /** Is the auto-battle playing her? (game.js gives it: client/autobattle.js `on`) Then a side task's talk is no scene. */
    this.auto = () => false;
    this.box = document.getElementById('quest');
    this.seen = 0; // (the first task is given before this is made: its news is still to tell)
    this.text = '';
  }
  // a side task's news, and its talk with the one she has pressed F by (a scene: talk-scene.js)
  side(e) {
    const st = SIDE_TEXT[e.q], npc = e.by && this.sim.quests.who(e.by), q = e.q && this.sim.quests.side.task(e.q);
    if (e.kind === 'sideNew' && st) this.hud.note(`Новое задание: ${st.title}`);
    if (e.kind === 'sideDone' && st) this.hud.note(`Задание выполнено: ${st.title}`);
    if (e.kind === 'sideGot' && st && st.thing && q && q.bring) this.hud.note(`Найдено: ${st.thing}`);
    if (e.kind === 'sideReady' && st) this.hud.note(`Готово: ${st.title}`);
    if (e.kind === 'sideNew' && st && st.thing && q && !q.bring) this.hud.note(`Получено: ${st.thing}`);
    if (!npc) return;
    const talk = e.kind === 'sideNew' ? st && st.offer : e.kind === 'sideDone' ? st && st.done : e.kind === 'sideWait' ? st && st.wait
      : e.kind === 'sideFull' ? [[e.by, FULL]] : e.kind === 'sideChat' ? (Array.isArray(CHAT[e.by]) ? CHAT[e.by] : [[e.by, e.early && e.by !== 'elder' ? EARLY : CHAT[e.by]]]) : null; // (a talk of his own: before the elder too)
    // (while the auto-battle plays, a side task's talk is no scene: it takes one task after another from one person, a
    // scene each, and she looked as if she talked to him again and again; what was said is in the news above)
    if (talk && !this.auto()) this.talk.play(lines(talk.filter(l => l[1])), npc);
  }

  update() {
    for (const e of this.sim.events) {
      if (e.n <= this.seen) continue;
      this.seen = e.n;
      const t = TEXT[e.q];
      if (e.kind === 'questNew' && t) this.hud.note(`Новое задание: ${t.title}`);
      if (e.kind === 'questDone' && t) {
        this.hud.note(`Задание выполнено: ${t.title}`);
        // (the one she has come to: a talk with him; a task of no person has none)
        const q = QUESTS.find(x => x.id === e.q), npc = q && q.who && this.sim.quests.who(q.who);
        if (TALKS[e.q] && npc) this.talk.play(TALKS[e.q].map(([who, text]) => ({ who, name: NAMES[who], text })), npc);
      }
      if (e.kind.startsWith('side')) this.side(e);
      if (e.kind.startsWith('quest') || e.kind.startsWith('side')) window.REC?.note('задание', `${e.kind} ${e.q || e.by}${e.got ? ` ${e.got}/${e.of}` : ''}`);
    }
    const Q = this.sim.quests, q = Q.now, t = q && TEXT[q.id];
    let text = '';
    if (t) {
      const goal = Q.target(), h = this.sim.hero; // (a task of kills: the nearest pack of its kinds, as the map marks it)
      const far = goal && q.go ? Math.round(Math.hypot(goal.x - h.x, goal.z - h.z) / 10) * 10 : 0;
      text = `<b>${t.title}</b>${t.line({ got: Q.got, of: q.n || 0, far, way: q.kill ? wayTo(goal, h) : '' })}`;
    }
    // (the next chapter waits for her level: config/quests.js lv)
    const later = !t && Q.waits, lt = later && TEXT[later.id];
    if (lt) text = `<b>${lt.title}</b>Следующая глава — с ${later.lv} уровня`;
    for (const s of Q.side.open() ? Q.side.on : []) {
      const st = SIDE_TEXT[s.id], sq = Q.side.task(s.id);
      const ready = isReady(sq, s.got), line = ready && sq.kill ? `Вернись к ${TO[handTo(sq)]}` : st && st.line({ got: s.got, of: sq.n || 1, ready });
      if (st) text += `<div class="side"><b>${st.title}</b>${line}</div>`;
    }
    if (text !== this.text) (this.text = text), (this.box.innerHTML = text), (this.box.hidden = !text);
  }
}
