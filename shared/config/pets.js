// The pets' skills: what a pet of each kind does, by its level. shared/pet-skills.js does them; the pet uses them by
// itself (the owner, 13 Nov), she only orders it at a foe or to a place.
// This is the owner's list of 13 Nov, kind for kind and skill for skill, its levels 10..150 laid over ours 1..100:
//   10 → 1, 15 → 10, 20 → 15, 25 → 20, 30 → 25, 45 → 30, 50 → 35, 55 → 40, 85 → 55, 90 → 65, 140 → 90, 150 → 100.
// What this game has no part for is turned into what it has, and why:
//   - a pet has no mana: a skill waits `cd` s, and two skills are `PETS.gap` s apart;
//   - nothing is used up: the buffs that cost a thing there are auras here, on her while the pet is on its feet;
//   - «Unity» is the bond (from level 1, growing to `bondTop` times at 100), the belt is a second gift from `belt`;
//   - her stats: physical attack → her blade (dmK), magic attack → her spells (spK), defence → armor, attack speed →
//     haste, evasion → dodge, MP → mp and mpRegen, vitality → hpK;
//   - a slow, a sleep, a stoning are a stun or a weakness; «sees the unseen» is a wider guard;
//   - riding (the unicorn, the nightmare, the dragon) is NOT here: it is a system of its own, the owner's call.
// The names are this game's own.
//
// A skill: lvl (the level that opens it), name, type and its numbers:
//   hit      n blows of k × its blow each on its foe. fx: [what, chance, s] laid on it (config AIL, or 'taunt');
//            burn: [share of the blow a second, s]; far: cast from afar; crit: a sure critical blow; leech: the share
//            of what it took that heals the pet; mana: mana to her; cost: the share of its own health it pays;
//            need: the foe must carry this mark (it is set off)
//   area     the same on everybody within r m of its foe (at: 'self': of itself). k: 0 lays the fx only, on those
//            in a fight (on: 'her': on those that are after her); most: so many at most; heal: the share of their
//            health it gives her and itself
//   leap     a foe within r m and out of its reach: it dashes at it, its first blow k × and with the fx
//   heal     her (both: or itself) under `under` of her health: `share` of it at once, `slow` of it over `over` s
//   passive  gifts: to her, as a thing she wears gives (loot.js Bonus); own: to itself (dmK, hpK: shares; armor: the
//            share of a blow it does not take; bat: × the time between its blows; twice, stun, crit, dodge: chances of
//            its plain blows to fall twice, to stun, to be critical, and of a blow at it to miss; burn: its plain
//            blows burn, a share of the blow a second; guard: × how far round her it fights; hide: what it strikes
//            goes for her, not for it)
//   rise     a blow that would fell it leaves it with `hp` of its health, once in `cd` s
//   revive   a blow that would fell HER leaves her with `hp` of her health, once in `cd` s
//   finish   its blow fells a creature (no leader) left with less than `under` of its health
export const PETS = {
  gap: 2.5, // s between two skills of a pet (its plain blows fall in between)
  belt: 60, // the level its second gift to her opens at
  bondTop: 2, // its bond at level 100, times what it is at level 1
  far: 12, // m: a skill «from afar» is cast from this far
  dash: 3, // × its speed, leaping at a foe
  stun: 1.5, // s a plain blow stuns for, when a skill gives its plain blows that chance
  burn: 3, // s a plain blow burns for, likewise
  crit: 2, // × a critical blow of a pet
};

const hit = (lvl, name, o) => ({ lvl, name, type: 'hit', n: 1, k: 1, cd: 8, ...o });
const area = (lvl, name, o) => ({ lvl, name, type: 'area', at: 'foe', r: 4.5, k: 1, cd: 16, ...o });
const leap = (lvl, name, o) => ({ lvl, name, type: 'leap', r: 10, k: 1.5, cd: 8, fx: ['stun', 0.5, 1.5], ...o });
const heal = (lvl, name, o) => ({ lvl, name, type: 'heal', share: 0, slow: 0, over: 0, under: 0.7, cd: 10, ...o });
const gift = (lvl, name, gifts) => ({ lvl, name, type: 'passive', gifts });
const own = (lvl, name, o, gifts) => ({ lvl, name, type: 'passive', own: o, ...(gifts ? { gifts } : {}) });
// the shapes many kinds share (each at the level the list gives it)
const twin = (name, o) => hit(1, name, { n: 2, k: 0.7, cd: 6, ...o });
const taunt = (name = 'Вызов') => area(10, name, { at: 'self', r: 8, k: 0, fx: ['taunt', 1, 4], cd: 14, on: 'her' });
const hide = (name = 'Теневая иллюзия') => own(10, name, { hide: true });
const heavy = (name, o) => hit(15, name, { k: 1.8, fx: ['weak', 0.4, 10], cd: 9, ...o });
const dark = (name = 'Подлый удар') => hit(20, name, { k: 0.5, fx: ['blind', 1, 4], cd: 16 });
const cry = (name = 'Боевой клич') => area(20, name, { at: 'self', r: 7, k: 0, fx: ['fear', 1, 3], cd: 20 });
const shock = (name, o) => hit(25, name, { k: 1.3, fx: ['stun', 0.5, 2], cd: 12, ...o });
const triple = (name, o) => hit(65, name, { n: 3, k: 0.75, cd: 10, ...o });
const storm = (name, o) => area(100, name, { k: 2, ...o });
const chaos = () => own(1, 'Сила хаоса', { dmK: 0.1, armor: 0.1 });

/** A kind's kit: its role in a word, its bond and its belt's gift to her, its skills in the order they open. */
export const KITS = {
  unicorn: {
    role: 'лекарь и поддержка', bond: { mp: 20 }, belt: { dodge: 5 },
    skills: [
      heal(1, 'Целительный свет', { share: 0.18 }),
      hide(),
      heavy('Ослепляющая вспышка', { fx: ['blind', 0.5, 4] }),
      cry('Ржание'),
      gift(25, 'Аура ветра', { speed: 10 }),
      gift(35, 'Зализывание ран', { regen: 4 }),
      heal(40, 'Успокаивающая сфера', { slow: 0.2, over: 8, under: 0.85, cd: 16 }),
      { lvl: 55, name: 'Свет воскрешения', type: 'rise', hp: 0.5, cd: 120 },
      gift(65, 'Благословение жизни', { regen: 3, rgK: 0.3 }),
      own(100, 'Преданность', { dmK: -0.3, hpK: -0.3 }, { dmK: 0.15, hpK: 0.15 }),
    ],
  },
  centaur: {
    role: 'боец', bond: { dmK: 0.06 }, belt: { dmK: 0.06 },
    skills: [
      twin('Серия ударов'),
      taunt(),
      heavy('Удар кентавра'),
      dark('Внезапный налёт'),
      shock('Сотрясение'),
      gift(35, 'Гимн жизни', { regen: 4 }),
      own(40, 'Точный расчёт', { twice: 0.2 }),
      gift(55, 'Воодушевление: сила', { dmK: 0.08 }),
      triple('Залп кентавра'),
      storm('Буря разрушения', { fx: ['weak', 0.5, 8] }),
    ],
  },
  naga: {
    role: 'маг с контролем', bond: { spK: 0.08 }, belt: { spK: 0.08 },
    skills: [
      hit(1, 'Звуковая волна', { k: 1.4, cd: 6 }),
      hide(),
      heavy('Падающий камень', { k: 1.6, fx: ['soft', 0.5, 8] }),
      cry(),
      shock('Окаменение', { k: 1.2, fx: ['stun', 0.5, 3], cd: 14 }),
      gift(35, 'Благословение источника', { mpRegen: 2 }),
      hit(40, 'Удар маны', { k: 1.3, mana: 15, fx: ['stun', 1, 0.8], cd: 10 }),
      own(55, 'Чутьё', { guard: 1.5 }),
      area(65, 'Сонный камень', { r: 5, k: 0, fx: ['stun', 1, 3], cd: 22 }),
      storm('Каменный вал', { r: 5, fx: ['weak', 0.6, 6] }),
    ],
  },
  cerberus: {
    role: 'боец, точные удары', bond: { dmK: 0.05, crit: 3 }, belt: { dmK: 0.05, crit: 3 },
    skills: [
      hit(1, 'Укус', { k: 1.4, cd: 5 }),
      taunt(),
      heavy('Яростный удар'),
      dark(),
      shock('Сотрясение цербера'),
      gift(35, 'Зализывание ран', { regen: 4 }),
      area(40, 'Адское дыхание', { r: 4, k: 1.2, burn: [0.25, 5], cd: 12 }),
      gift(55, 'Воодушевление: сила', { dmK: 0.08 }),
      triple('Три пасти'),
      storm('Тёмная буря', { r: 5, fx: ['weak', 0.6, 8] }),
    ],
  },
  djinn: {
    role: 'боец, ветер', bond: { dmK: 0.05, armor: 3 }, belt: { regen: 3 },
    skills: [
      hit(1, 'Удар ветра', { k: 1.3, fx: ['seed', 0.6, 10], cd: 5 }),
      taunt(),
      area(15, 'Вихрь', { r: 4, k: 2.2, most: 3, fx: ['stun', 1, 1.5], cd: 14 }),
      dark('Пугающая тьма'),
      hit(25, 'Ледяной вихрь', { k: 1.6, fx: ['weak', 0.4, 10], cd: 9 }),
      gift(35, 'Аура духа', { mpRegen: 2 }),
      own(40, 'Плеть ветра', { twice: 0.2 }),
      hit(55, 'Цветок ветра', { k: 2, crit: true, need: 'seed', cd: 6 }),
      hit(65, 'Шквал ударов', { n: 5, k: 0.7, cd: 12 }),
      own(100, 'Сила бури', { dmK: 0.25, bat: 0.8, hpK: 0.2 }),
    ],
  },
  angel: {
    role: 'маг и лекарь', bond: { spK: 0.06, armor: 3 }, belt: { spK: 0.06, armor: 3 },
    skills: [
      heal(1, 'Милосердный свет', { share: 0.18 }),
      taunt(),
      heavy('Свет кары'),
      dark('Слепящий луч'),
      shock('Шок души'),
      gift(35, 'Благословение света', { armor: 4 }),
      heal(40, 'Песнь ангела', { slow: 0.2, over: 8, under: 0.85, cd: 16 }),
      gift(55, 'Воодушевление: стойкость и разум', { hpK: 0.08, mp: 20 }),
      triple('Тройной удар света'),
      storm('Буря света', { r: 5, fx: ['weak', 0.5, 8] }),
    ],
  },
  dragon: {
    role: 'маг и защитник', bond: { spK: 0.06, armor: 3 }, belt: { spK: 0.06, armor: 3 },
    skills: [
      chaos(),
      twin('Холодный луч', { far: true }),
      taunt(),
      heavy('Ледяная стрела', { fx: ['soft', 0.5, 8] }),
      cry('Рёв дракона'),
      shock('Шок мудрости'),
      gift(35, 'Благословение твёрдости', { armor: 4 }),
      own(40, 'Щит маны', { armor: 0.25 }),
      gift(55, 'Воодушевление: стойкость и разум', { hpK: 0.08, mp: 20 }),
      triple('Ледяной залп', { far: true }),
      storm('Ледяное дыхание', { r: 5.5, k: 2.2, fx: ['weak', 0.6, 8] }),
    ],
  },
  deathTyrant: {
    role: 'сильнейший боец', bond: { dmK: 0.06, haste: 6 }, belt: { dmK: 0.06, haste: 6 },
    skills: [
      chaos(),
      hit(1, 'Гниющая плоть', { k: 1.6, burn: [0.3, 6], cd: 7 }),
      taunt(),
      heavy('Удар мертвеца', { k: 1.6, fx: ['soft', 0.6, 8], leech: 0.12 }),
      dark(),
      hit(25, 'Дальний клинок', { k: 1.5, far: true }),
      gift(35, 'Ярость вампира', { ls: 0.05 }),
      { lvl: 40, name: 'Реквием', type: 'finish', under: 0.11 },
      area(55, 'Величие', { at: 'self', r: 6, k: 0, fx: ['stun', 1, 2], cd: 22 }),
      hit(65, 'Ярость тирана', { n: 4, k: 0.8, cd: 12 }),
      own(100, 'Власть тирана', { dmK: 0.25, bat: 0.85 }, { dmK: 0.1 }),
    ],
  },
  orc: {
    role: 'боец и защитник', bond: { dmK: 0.05, armor: 3 }, belt: { dmK: 0.05, armor: 3 },
    skills: [
      twin('Двойной удар'),
      taunt(),
      heavy('Точный удар'),
      dark(),
      leap(25, 'Таран'),
      gift(35, 'Гимн жизни', { regen: 4 }),
      own(40, 'Сильный дух', { dmK: 0.15 }),
      gift(55, 'Воодушевление: сила и стойкость', { dmK: 0.06, hpK: 0.06 }),
      triple('Крест клинков'),
      storm('Сокрушающий удар', { fx: ['weak', 0.5, 8] }),
    ],
  },
  yeti: {
    role: 'защитник', bond: { armor: 5 }, belt: { armor: 5 },
    skills: [
      twin('Двойной удар лапой'),
      taunt(),
      heavy('Сосредоточенный удар'),
      dark(),
      leap(25, 'Таран'),
      gift(35, 'Гимн жизни', { regen: 4 }),
      area(40, 'Жуткий вой', { at: 'self', r: 7, k: 0, fx: ['fear', 1, 3], cd: 20 }),
      gift(55, 'Воодушевление: стойкость', { hpK: 0.1 }),
      triple('Удар йети'),
      storm('Взрыв души', { fx: ['stun', 0.6, 2] }),
    ],
  },
  skeleton: {
    role: 'быстрые удары', bond: { haste: 8 }, belt: { haste: 6 },
    skills: [
      twin('Ярость скелета'),
      taunt(),
      heavy('Удар хаоса'),
      dark(),
      shock('Дрожь'),
      gift(35, 'Ярость вампира', { ls: 0.05 }),
      hit(40, 'Поглощение', { k: 1.4, leech: 0.5, mana: 10, cd: 10 }),
      gift(55, 'Воодушевление: сила', { dmK: 0.08 }),
      triple('Порочный удар'),
      own(90, 'Пробуждение: уворот', { dodge: 0.2 }),
      storm('Клинок рыцаря хаоса', { k: 1.6, crit: true }),
    ],
  },
  pirate: {
    role: 'стрелок и абордаж', bond: { dmK: 0.05, crit: 3 }, belt: { dmK: 0.05, crit: 3 },
    skills: [
      hit(1, 'Выстрел из пистоля', { k: 1.4, far: true, cd: 6 }),
      taunt(),
      heavy('Удар саблей'),
      dark('Порох в глаза'),
      shock('Удар рукоятью'),
      gift(35, 'Пиратская удача', { crit: 4 }),
      own(40, 'Залп в упор', { twice: 0.15 }),
      gift(55, 'Воодушевление: сила', { dmK: 0.08 }),
      triple('Тройной залп'),
      storm('Бортовой залп', { r: 5 }),
    ],
  },
  wispBlue: {
    role: 'чистый лекарь', bond: { mpRegen: 2 }, belt: { mp: 20 },
    skills: [
      heal(1, 'Молитва', { share: 0.18 }),
      hide(),
      heal(15, 'Небесная молитва', { share: 0.12, slow: 0.12, over: 10, cd: 14 }),
      cry(),
      shock('Шок феи'),
      gift(35, 'Благословение источника', { mpRegen: 2 }),
      gift(40, 'Забота', { regen: 2, rgK: 0.5 }),
      gift(55, 'Воодушевление: разум', { mp: 25 }),
      { lvl: 65, name: 'Зов серафима', type: 'revive', hp: 0.6, cd: 300 },
      heal(100, 'Дух ундины', { share: 0.3, under: 0.4, both: true, cd: 30 }),
    ],
  },
  wispRed: {
    role: 'маг огня', bond: { spK: 0.08 }, belt: { spK: 0.08 },
    skills: [
      twin('Две сферы'),
      hide(),
      heavy('Огненный шар', { k: 1.6, fx: null, burn: [0.3, 5], cd: 8 }),
      cry(),
      shock('Шок феи'),
      gift(35, 'Благословение источника', { mpRegen: 2 }),
      own(40, 'Раскалённая кожа', { armor: 0.2, burn: 0.2 }),
      gift(55, 'Воодушевление: разум', { mp: 25 }),
      triple('Палящее пламя', { burn: [0.2, 4] }),
      storm('Огненная птица', { r: 5, burn: [0.3, 6] }),
    ],
  },
  kraken: {
    role: 'маг проклятий', bond: { dmK: 0.04, mpRegen: 1.5 }, belt: { spK: 0.08 },
    skills: [
      twin('Удар щупальцами'),
      hide(),
      heavy('Кровожадность', { k: 1.6, fx: null, leech: 0.3, cd: 8 }),
      cry(),
      hit(25, 'Проклятие крови', { k: 1, burn: [0.4, 8], cost: 0.05, cd: 10 }),
      gift(35, 'Зализывание ран', { regen: 4 }),
      hit(40, 'Рой', { k: 1.5, fx: ['soft', 1, 8], burn: [0.3, 6], cd: 14 }),
      gift(55, 'Воодушевление: разум', { mp: 25 }),
      triple('Удар души'),
      storm('Поле порчи', { at: 'self', r: 5, k: 1.8, heal: 0.1 }),
    ],
  },
  salamander: {
    role: 'клинок и огонь', bond: { dmK: 0.04, spK: 0.04 }, belt: { dmK: 0.04, spK: 0.04 },
    skills: [
      twin('Пламенный клинок', { burn: [0.2, 4] }),
      taunt(),
      heavy('Огненный удар', { k: 1.7, fx: null, burn: [0.3, 5] }),
      dark(),
      shock('Огненный шок'),
      own(30, 'Холодный взгляд', { crit: 0.15 }),
      gift(35, 'Благословение источника', { mpRegen: 2 }),
      own(40, 'Воплощение пламени', { dmK: 0.15, burn: 0.15 }),
      gift(55, 'Воодушевление: сила и разум', { dmK: 0.05, mp: 15 }),
      triple('Залп саламандры'),
      storm('Огненная буря', { r: 5, burn: [0.3, 6] }),
    ],
  },
  predator: {
    role: 'боец и защитник', bond: { dmK: 0.05, armor: 3 }, belt: { dmK: 0.05, armor: 3 },
    skills: [
      twin('Двойной коготь'),
      taunt(),
      heavy('Мощный удар'),
      dark(),
      leap(25, 'Бросок'),
      gift(35, 'Гимн жизни', { regen: 4 }),
      own(40, 'Оглушающие лапы', { stun: 0.15 }),
      gift(55, 'Воодушевление: сила и стойкость', { dmK: 0.06, hpK: 0.06 }),
      triple('Тройной коготь'),
      storm('Коронный удар', { fx: ['weak', 0.6, 8] }),
    ],
  },
  nightmare: {
    role: 'критические удары и оглушения', bond: { hpK: 0.08 }, belt: { crit: 4 },
    skills: [
      hit(1, 'Пронзающий рог', { k: 1.4, burn: [0.25, 5], cd: 6 }),
      taunt(),
      leap(15, 'Сокрушающий наскок', { k: 2, cd: 9 }),
      dark(),
      own(25, 'Знание слабых мест', { crit: 0.15 }),
      own(25, 'Величественный рог', { stun: 0.12 }),
      gift(35, 'Зализывание ран', { regen: 4 }),
      hit(40, 'Демонический натиск', { k: 1.5, crit: true, cd: 9 }),
      hit(65, 'Всплеск тёмной силы', { n: 6, k: 0.7, cd: 14 }),
      storm('Адская магма', { at: 'self', r: 5, k: 2.4, cost: 0.08 }),
    ],
  },
  wolf: {
    role: 'урон и уворот', bond: { dodge: 4, dmK: 0.04 }, belt: { dodge: 4 },
    skills: [
      twin('Пронзающие клыки'),
      taunt(),
      heavy('Рваный укус'),
      cry('Рык'),
      leap(25, 'Прыжок'),
      gift(35, 'Зализывание ран', { regen: 4 }),
      own(40, 'Буйство зверя', { bat: 0.75, armor: -0.15 }),
      gift(55, 'Воодушевление: сила и ловкость', { dmK: 0.05, dodge: 3 }),
      triple('Рвущие клыки'),
      own(90, 'Пробуждение: уворот', { dodge: 0.2 }),
      storm('Бешенство', { fx: ['blind', 0.6, 5] }),
    ],
  },
};
