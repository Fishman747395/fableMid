// Her task on the screen (shared/quests.js): its line at the top right (what to do, how many are left, how far the
// place is), a line among the news when a task is given or done, and the talk that follows a task (the elder tells her
// of the world): its lines are here, each with its speaker, and it is played as a scene (client/talk-scene.js). The
// words are here: the Sim only says which task and how far along (config/quests.js QUESTS).
import { QUESTS } from '../shared/config/quests.js';
import { npcAt } from '../shared/quests.js';

// what each task says: its title, and its line (got: how many felled; far: m to the place); the map's cards name a task by its title (client/map-cards.js)
export const TEXT = {
  hope: { title: 'Дорога в Надежду', line: ({ far }) => `Добеги до деревни Надежды и поговори со старостой${far ? ` · ${far} м` : ''}` },
  wolves: { title: 'Первая охота', line: ({ got, of }) => `Убей волков вокруг деревни: ${got} из ${of}` },
  orcs: { title: 'Орки Южных лугов', line: ({ got, of }) => `Убей орков на Южных лугах: ${got} из ${of}` },
};
// the talks: after a task is done, who says what (LORE.md): 'her', or a person of the place (config/quests.js NPCS)
const NAMES = { her: 'Героиня', elder: 'Староста' };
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
      if (e.kind.startsWith('quest')) window.REC?.note('задание', `${e.kind} ${e.q}${e.got ? ` ${e.got}/${e.of}` : ''}`);
    }
    const Q = this.sim.quests, q = Q.now, t = q && TEXT[q.id];
    let text = '';
    if (t) {
      const goal = q.go && Q.target(), h = this.sim.hero;
      const far = goal ? Math.round(Math.hypot(goal.x - h.x, goal.z - h.z) / 10) * 10 : 0;
      text = `<b>${t.title}</b>${t.line({ got: Q.got, of: q.n || 0, far })}`;
    }
    if (text !== this.text) (this.text = text), (this.box.innerHTML = text), (this.box.hidden = !text);
  }
}
