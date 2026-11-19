// Her task on the screen (shared/quests.js): its line at the top right (what to do, how many are left, how far the
// place is), a line among the news when a task is given or done, and the talk that follows a task (the elder tells her
// of the world): its lines are here, each with its speaker, and it is played as a scene (client/talk-scene.js). The
// words are here: the Sim only says which task and how far along (config/quests.js QUESTS).
// Her side tasks too (shared/side-quests.js): a line each under her main task's, the news of them, and the talks with
// the people who give them as she presses F by them (their words: client/side-words.js).
import { QUESTS } from '../shared/config/quests.js';
import { npcAt } from '../shared/quests.js';
import { handTo, isReady } from '../shared/side-quests.js';
import { PEOPLE, TO, CHAT, EARLY, FULL, SIDE_TEXT } from './side-words.js';

// what each task says: its title, and its line (got: how many felled; far: m to the place); the map's cards name a task by its title (client/map-cards.js)
export const TEXT = {
  hope: { title: 'Дорога в Надежду', line: ({ far }) => `Добеги до деревни Надежды и поговори со старостой${far ? ` · ${far} м` : ''}` },
  wolves: { title: 'Первая охота', line: ({ got, of }) => `Убей волков вокруг деревни: ${got} из ${of}` },
  orcs: { title: 'Орки Южных лугов', line: ({ got, of }) => `Убей орков на Южных лугах: ${got} из ${of}` },
};
// the talks: after a task is done, who says what (LORE.md): 'her', or a person of the place (config/quests.js NPCS)
const NAMES = { her: 'Героиня', ...PEOPLE };
const TALKS = {
  hope: [
    ['elder', 'Ещё одна пришла... Добро пожаловать в Надежду, героиня.'],
    ['her', 'Здравствуй. Говорят, здесь мне расскажут, что творится в мире.'],
    ['elder', 'Слушай. В городах полезли монстры: в Варшаве, в Минске, в МИДе. Отовсюду их выгнали — кроме МИДа.'],
    ['elder', 'В МИДе засел их главарь, Бейн — Ночной кошмар. С ним шесть всадников огня.'],
    ['elder', 'Все, кого ты видишь вокруг, хотят одного: стать сильнее, освободить МИД и стать легендой. Объединяйся с ними — так быстрее и веселее.'],
    ['elder', 'Но ты пока новичок. Вокруг деревни бродят волки — убей пятнадцать, и поговорим дальше.'],
    ['her', 'Пятнадцать волков. Поняла.'],
  ],
};

// a talk's lines as talk-scene.js plays them
const lines = list => list.map(([who, text]) => ({ who, name: NAMES[who] || who, text }));

export class QuestView {
  /** @param {import('../shared/sim.js').Sim} sim @param {{note:(text:string)=>void}} hud @param {import('./talk-scene.js').TalkScene} talk  where a talk is played */
  constructor(sim, hud, talk) {
    this.sim = sim;
    this.hud = hud;
    this.talk = talk;
    this.box = document.getElementById('quest');
    this.seen = 0; // (the first task is given before this is made: its news is still to tell)
    this.text = '';
  }
  // a side task's news, and its talk with the one she has pressed F by (a scene: talk-scene.js)
  side(e) {
    const st = SIDE_TEXT[e.q], npc = e.by && npcAt(this.sim.world, e.by), q = e.q && this.sim.quests.side.task(e.q);
    if (e.kind === 'sideNew' && st) this.hud.note(`Новое задание: ${st.title}`);
    if (e.kind === 'sideDone' && st) this.hud.note(`Задание выполнено: ${st.title}`);
    if (e.kind === 'sideGot' && st && st.thing && q && q.bring) this.hud.note(`Найдено: ${st.thing}`);
    if (e.kind === 'sideReady' && st) this.hud.note(`Готово: ${st.title}`);
    if (e.kind === 'sideNew' && st && st.thing && q && !q.bring) this.hud.note(`Получено: ${st.thing}`);
    if (!npc) return;
    const talk = e.kind === 'sideNew' ? st && st.offer : e.kind === 'sideDone' ? st && st.done : e.kind === 'sideWait' ? st && st.wait
      : e.kind === 'sideFull' ? [[e.by, FULL]] : e.kind === 'sideChat' ? [[e.by, e.early && e.by !== 'elder' ? EARLY : CHAT[e.by]]] : null;
    if (talk) this.talk.play(lines(talk.filter(l => l[1])), npc);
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
        const q = QUESTS.find(x => x.id === e.q), npc = q && q.who && npcAt(this.sim.world, q.who);
        if (TALKS[e.q] && npc) this.talk.play(TALKS[e.q].map(([who, text]) => ({ who, name: NAMES[who], text })), npc);
      }
      if (e.kind.startsWith('side')) this.side(e);
      if (e.kind.startsWith('quest') || e.kind.startsWith('side')) window.REC?.note('задание', `${e.kind} ${e.q || e.by}${e.got ? ` ${e.got}/${e.of}` : ''}`);
    }
    const Q = this.sim.quests, q = Q.now, t = q && TEXT[q.id];
    let text = '';
    if (t) {
      const goal = q.go && Q.target(), h = this.sim.hero;
      const far = goal ? Math.round(Math.hypot(goal.x - h.x, goal.z - h.z) / 10) * 10 : 0;
      text = `<b>${t.title}</b>${t.line({ got: Q.got, of: q.n || 0, far })}`;
    }
    for (const s of Q.side.open() ? Q.side.on : []) {
      const st = SIDE_TEXT[s.id], sq = Q.side.task(s.id);
      const ready = isReady(sq, s.got), line = ready && sq.kill ? `Вернись к ${TO[handTo(sq)]}` : st && st.line({ got: s.got, of: sq.n || 1, ready });
      if (st) text += `<div class="side"><b>${st.title}</b>${line}</div>`;
    }
    if (text !== this.text) (this.text = text), (this.box.innerHTML = text), (this.box.hidden = !text);
  }
}
