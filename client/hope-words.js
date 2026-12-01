// The words of the people who walk the town of Hope (shared/config/hope-quests.js; their rounds: shared/hope-folk.js)
// and of their tasks: their names, what each says with nothing to give, each task's title, line and talks; and their
// look (client/npc-view.js LOOK): the townsfolk's models of today's people (ped-a, ped-b: config/world.js PEOPLE),
// each in his own colours (`paint`: his number, as a street's person's: client/peds-view.js). Joined to the side
// tasks' words by client/side-words.js. A task that comes back (`again`) is offered with the same words each time.

/** @type {Record<string, string>} */
export const HOPE_PEOPLE = { warden: 'Капитан Вера', medic: 'Доктор Лев' };
/** @type {Record<string, string>} */
export const HOPE_TO = { warden: 'капитану Вере', medic: 'доктору Льву' };
/** @type {Record<string, string>} */
export const HOPE_CHAT = {
  warden: 'Город стоит, пока стоит дозор. Заходи, если руки чешутся.',
  medic: 'Здоровье — тоже оружие, героиня. Береги его.',
};
const PED = { a: 'assets/models/ped-a.glb', b: 'assets/models/ped-b.glb' };
// (talk: the clip he plays as he speaks: the people's models have no talk, they wave)
/** @type {Record<string, any>} */
export const HOPE_LOOK = {
  warden: { model: PED.b, paint: 55, talk: 'wave' },
  medic: { model: PED.b, paint: 20, talk: 'wave' },
  farmer: { model: PED.b, paint: 148, talk: 'wave' },
  goatwife: { model: PED.a, paint: 40, talk: 'wave' },
  child: { model: PED.a, paint: 3, talk: 'wave', s: 0.62 },
};

/** @type {Record<string, any>} */
export const HOPE_TEXT = {
  'h-wolves': {
    title: 'Дозор: волки',
    line: ({ got, of }) => `Убей волков вокруг города: ${got} из ${of}`,
    offer: [
      ['warden', 'Ты из новеньких? Отлично. Волки опять подходят к окраинам: вчера загрызли собаку у автобусной.'],
      ['warden', 'Убей пятерых — и дозор тебе спасибо скажет. Не только словами.'],
      ['her', 'Пятеро волков. Сделаю.'],
    ],
    wait: [['warden', 'Волки — за окраиной, на лугах. По одному не ходят, имей в виду.']],
    done: [
      ['warden', 'Пять волков — пять спокойных ночей. Держи, заслужила.'],
      ['warden', 'Будет ещё — приходи. У дозора работа не кончается.'],
    ],
  },
  'h-kraken': {
    title: 'Дозор: спруты в бухте',
    line: ({ got, of }) => `Убей спрутов на берегу: ${got} из ${of}`,
    offer: [
      ['warden', 'Рыбаки жалуются: в бухте завелись спруты. Лодки к берегу не подходят.'],
      ['warden', 'Двоих хватит, чтобы остальные ушли на глубину. Это не волки, героиня, — осторожней.'],
      ['her', 'Иду к морю.'],
    ],
    wait: [['warden', 'Спруты — у берега, к югу от города. Щупальца длинные, держись подальше.']],
    done: [['warden', 'Рыбаки уже вышли в море. Хорошая работа.']],
  },
  'h-orcs': {
    title: 'Дозор: орки',
    line: ({ got, of }) => `Убей орков на лугах: ${got} из ${of}`,
    offer: [
      ['warden', 'Орки с лугов подбираются к нашим дорогам. Разведка видела их костры.'],
      ['warden', 'Восемь орков, героиня. Пусть знают: Надежда не беззащитна.'],
      ['her', 'Восемь. Поняла.'],
    ],
    wait: [['warden', 'Орки — на лугах за Трактом. Бей вожаков первыми.']],
    done: [['warden', 'Костров меньше. Ты делаешь для города больше, чем весь мой дозор.']],
  },
  'h-glow': {
    title: 'Синий свет',
    line: ({ got, of }) => `Убей синих огоньков: ${got} из ${of}`,
    offer: [
      ['medic', 'Простите, вы ведь героиня? Мне нужна помощь. Синие огоньки — после них остаётся пыльца, она снимает жар.'],
      ['medic', 'Четыре огонька. Больница без лекарств — просто здание.'],
      ['her', 'Принесу вам пыльцу.'],
    ],
    wait: [['medic', 'Синие огоньки летают у опушек, недалеко от города.']],
    done: [
      ['medic', 'Чудесно. Этого хватит на неделю.'],
      ['medic', 'Если увидите ещё — я всегда беру. Возьмите, это вам.'],
    ],
  },
  'h-ember': {
    title: 'Красный жар',
    line: ({ got, of }) => `Убей красных огоньков: ${got} из ${of}`,
    offer: [
      ['medic', 'Красные огоньки опаснее синих, но их угольки греют лучше любой грелки. Старикам зимой — спасение.'],
      ['medic', 'Пять огоньков. Только не обожгитесь.'],
      ['her', 'Пять красных. Хорошо.'],
    ],
    wait: [['medic', 'Красные огоньки держатся у холмов вокруг города.']],
    done: [['medic', 'Тёплые ещё... Спасибо. Старики будут вам благодарны.']],
  },
  'h-hay': {
    title: 'Сено в опасности',
    line: ({ got, of }) => `Убей красных огоньков у полей: ${got} из ${of}`,
    offer: [
      ['farmer', 'Красные огоньки летают над моими полями. Одна искра — и всё сено сгорит.'],
      ['farmer', 'Четыре огонька, героиня. Я в долгу не останусь.'],
      ['her', 'Сено будет цело.'],
    ],
    wait: [['farmer', 'Огоньки — над полями за городом. Красные, не перепутай.']],
    done: [['farmer', 'Ни одного пожара! Держи, это тебе от всей семьи.']],
  },
  'h-goats': {
    title: 'Волки у загона',
    line: ({ got, of }) => `Отгони волков от загона: ${got} из ${of}`,
    offer: [
      ['goatwife', 'Опять волки кружат у загона! Козы третий день не доятся со страху.'],
      ['goatwife', 'Трёх убьёшь — остальные отстанут. Я тебе сыра дам. И не только.'],
      ['her', 'Три волка. Ладно.'],
    ],
    wait: [['goatwife', 'Волки бродят у окраины, за домами. Слышишь, как воют?']],
    done: [['goatwife', 'Тишина-то какая... Спасибо, милая. Держи.']],
  },
  'h-note': {
    title: 'Рисунок для капитана',
    thing: 'Рисунок',
    line: () => 'Отнеси рисунок Аси капитану Вере',
    offer: [
      ['child', 'Тётя героиня, а ты знаешь капитана Веру? Я нарисовала, как она прогоняет волков!'],
      ['child', 'Отнеси ей, пожалуйста. Она всё время ходит по улицам, я её боюсь догнать.'],
      ['her', 'Отнесу. Она обрадуется.'],
    ],
    wait: [['child', 'Капитан Вера ходит по улицам города. У неё строгое лицо, но она добрая.']],
    done: [
      ['warden', 'Это я? С мечом?.. Передай Асе спасибо. Повешу в дозорной.'],
      ['warden', 'Ради таких рисунков мы и стоим на окраинах.'],
    ],
  },
};
