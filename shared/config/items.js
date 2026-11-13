// The gameplay numbers (shared/config.js gathers them): finds, talismans, collections, the shop. Units: metres, seconds.
// ================= finds and collections (the essence of MID's hunt, 66-collections.js) =================
// Every creature drops its own find now and then (rarer from the far lands, a colour above from an elite, always from a boss);
// a golden talisman, very rarely, from anyone. Finds wait in the bag until «Заполнить все коллекции» puts them into the hero for good.
// A find's count is one number; every collection that wants it reads it: its own collection (steps), its land's, the mixed ones.
// A closed collection (or step) gives a bonus for good: hp (max HP), dmg (spell damage), md (damage to monsters), mp (mana regen),
// gold (gold from monsters), xp (experience). In a MID duel nobody has bonuses: everyone is equal.
export const RAR = [
  { name: 'белая', color: '#d8d8d8' }, { name: 'зелёная', color: '#5fd27a' }, { name: 'синяя', color: '#5aa6ff' },
  { name: 'красная', color: '#ff5a5a' }, { name: 'золотая', color: '#ffd23a' }, { name: 'фиолетовая', color: '#c27aff' },
];
export const BONUS_NAMES = { hp: 'здоровье', dmg: 'урон заклинаний', md: 'урон по монстрам', mp: 'восстановление маны', gold: 'золото с монстров', xp: 'опыт' };
// find: [its name, rarity, drop chance a kill]
export const FINDS = {
  wolfling: ['Клык волчонка', 0, 0.22], boar: ['Щетина кабана', 0, 0.22], poacher: ['Гильза браконьера', 0, 0.22],
  bandit: ['Нож бандита', 1, 0.2], bear: ['Коготь грозового медведя', 2, 0.2], archer: ['Перо лучницы', 1, 0.2],
  alpha: ['Ошейник вожака', 3, 0.45], ironbear: ['Шестерня Железного медведя', 4, 1],
  shishiga: ['Тина шишиги', 1, 0.2], marshboar: ['Бивень топяного кабана', 2, 0.2], boghag: ['Амулет болотной ведьмы', 2, 0.2],
  drownknight: ['Ржавый шлем утопленника', 3, 0.45], catfishking: ['Ус Сом-Царя', 4, 1],
  ashwolf: ['Пепельная шерсть', 3, 0.18], sandscorp: ['Жало скорпиона', 3, 0.18], centaur: ['Подкова кентавра', 3, 0.18],
  kharakternik: ['Оберег характерника', 3, 0.18], ataman: ['Булава атамана', 4, 0.45], threehead: ['Чешуя Горыныча', 5, 1],
  goat: ['Рог козла-бодуна', 2, 0.2], snowleopard: ['Шкура снежного барса', 3, 0.18], eagle: ['Перо горного орла', 3, 0.18],
  harpy: ['Коготь гарпии', 3, 0.18], snowtroll: ['Клык снежного тролля', 3, 0.18], yeti: ['Шерсть йети', 4, 0.45],
  baldwitch: ['Метла Ведьмы Лысой горы', 5, 1],
};
// golden talismans: one piece each, from any creature (TALISMAN_CH a kill for all of them together; ×5 an elite, ×25 a boss)
export const TALISMANS = [
  { id: 't_hp', name: 'Талисман: здоровье +4%', b: { hp: 0.04 } }, { id: 't_dmg', name: 'Талисман: урон +4%', b: { dmg: 0.04 } },
  { id: 't_md', name: 'Талисман: урон по монстрам +6%', b: { md: 0.06 } }, { id: 't_mp', name: 'Талисман: мана +10%', b: { mp: 0.1 } },
  { id: 't_gold', name: 'Талисман: золото +8%', b: { gold: 0.08 } }, { id: 't_xp', name: 'Талисман: опыт +8%', b: { xp: 0.08 } },
  { id: 't_hunt', name: 'Талисман охотника: урон по монстрам +4%, золото +4%', b: { md: 0.04, gold: 0.04 } },
  { id: 't_war', name: 'Талисман воина: здоровье +3%, урон +3%', b: { hp: 0.03, dmg: 0.03 } },
];
export const TALISMAN_CH = 0.0025;
// collections: {id, name, need: {find: count}, b: {bonus}}; built below: each find's own steps, then the lands', then the mixed ones
const OWN_STEPS = [[10, 30, 60], [10, 30, 60], [8, 24, 50], [6, 18, 40], [3, 8, 15], [1, 3, 6]]; // by rarity
const OWN_STAT = ['hp', 'hp', 'dmg', 'md', 'dmg', 'dmg'];
const OWN_VAL = [0.005, 0.007, 0.008, 0.01, 0.012, 0.015]; // a step's bonus by rarity (the third step twice)
export const COLLECTIONS = [];
for (const [f, [name, rar]] of Object.entries(FINDS))
  OWN_STEPS[rar].forEach((q, i) => COLLECTIONS.push({ id: `own_${f}_${i + 1}`, name: `${name} ×${q}`, own: f, step: i + 1, rar, need: { [f]: q },
    b: { [OWN_STAT[rar]]: OWN_VAL[rar] * (i === 2 ? 2 : 1) } }));
COLLECTIONS.push(
  { id: 'land_fields', name: 'Трофеи полей', rar: 0, need: { wolfling: 25, boar: 25, poacher: 20 }, b: { hp: 0.02, gold: 0.03 } },
  { id: 'land_forest', name: 'Трофеи тёмного леса', rar: 2, need: { bandit: 20, bear: 12, archer: 15, alpha: 4 }, b: { md: 0.03, hp: 0.02 } },
  { id: 'land_swamp', name: 'Трофеи болот', rar: 2, need: { shishiga: 20, marshboar: 12, boghag: 12, drownknight: 4 }, b: { mp: 0.08, dmg: 0.02 } },
  { id: 'land_steppe', name: 'Трофеи степи', rar: 3, need: { ashwolf: 15, sandscorp: 12, centaur: 12, kharakternik: 12, ataman: 4 }, b: { dmg: 0.04, md: 0.03 } },
  { id: 'mix_beasts', name: 'Охотник на хищников', rar: 3, need: { wolfling: 40, bear: 15, ashwolf: 15, alpha: 5 }, b: { md: 0.04 } },
  { id: 'mix_shooters', name: 'Гроза стрелков', rar: 3, need: { poacher: 30, archer: 20, centaur: 15, kharakternik: 10 }, b: { dmg: 0.03, hp: 0.02 } },
  { id: 'mix_tusks', name: 'Кабанья гроза', rar: 2, need: { boar: 40, marshboar: 20, sandscorp: 12 }, b: { hp: 0.04 } },
  { id: 'mix_witch', name: 'Нечисть', rar: 3, need: { shishiga: 30, boghag: 20, drownknight: 6, kharakternik: 12 }, b: { mp: 0.1, xp: 0.04 } },
  { id: 'mix_elites', name: 'Головы вожаков', rar: 4, need: { alpha: 8, drownknight: 8, ataman: 8 }, b: { dmg: 0.04, gold: 0.05 } },
  { id: 'mix_kings', name: 'Царские трофеи', rar: 5, need: { ironbear: 3, catfishking: 3, threehead: 3 }, b: { dmg: 0.05, hp: 0.05 } },
  { id: 'land_mountains', name: 'Трофеи гор', rar: 4, need: { goat: 15, snowleopard: 12, eagle: 12, harpy: 12, snowtroll: 12, yeti: 4 }, b: { hp: 0.04, md: 0.04 } },
  { id: 'mix_heights', name: 'Покоритель высот', rar: 5, need: { eagle: 20, harpy: 20, yeti: 6, baldwitch: 3 }, b: { dmg: 0.05, xp: 0.05 } },
  { id: 'mix_great', name: 'Великая охота', rar: 5, need: { wolfling: 60, bandit: 30, shishiga: 30, ashwolf: 25, bear: 20, boghag: 20, centaur: 20, threehead: 4 },
    b: { md: 0.05, gold: 0.06, xp: 0.06 } },
);
for (const T of TALISMANS) COLLECTIONS.push({ id: 'col_' + T.id, name: T.name, rar: 4, talisman: true, need: { [T.id]: 1 }, b: T.b });
// ================= the shop: gas stations and the kiosk in the city (F near it) =================
// gold goes here: potions (not in a duel), the hero's upgrades (world only), the car (engine, armour, colour, another body)
export const SHOP = {
  potions: { hp: { name: 'Зелье здоровья', price: 25, heal: 0.4, max: 10 }, mp: { name: 'Зелье маны', price: 20, mana: 0.5, max: 10 }, cd: 8 },
  upg: {
    hp: { name: 'Закалка', what: '+4% здоровья', per: 0.04, max: 10, base: 200, k: 1.5 },
    dmg: { name: 'Огранка', what: '+4% урона заклинаний', per: 0.04, max: 10, base: 250, k: 1.5 },
    mp: { name: 'Источник', what: '+10% восстановления маны', per: 0.1, max: 5, base: 200, k: 1.6 },
    eng: { name: 'Двигатель', what: '+7% скорости и разгона машины', per: 0.07, max: 5, base: 300, k: 1.6 },
    arm: { name: 'Броня', what: '+30% прочности машины', per: 0.3, max: 4, base: 250, k: 1.6 },
  },
  colors: [0xd93025, 0x2a6fdb, 0x2e9e5b, 0xf4c20d, 0x8a3fd1, 0xeeeeee, 0x1b1b1b, 0xf07f2a],
  colorPrice: 150,
  bodies: { sport: { name: 'Спорткар', price: 0 }, police: { name: 'Полицейская', price: 1200 }, truck: { name: 'Пикап', price: 900 },
    // premium (GTA online): with a garage of your own (shared/gta/props.js); hp: the car's strength ×
    super: { name: 'Суперкар «Молния»', price: 9000, garage: true }, armor: { name: 'Броневик «Носорог»', price: 12000, garage: true, hp: 2.5 } },
  near: 7, // how close to a shop (m) F opens it and a purchase is allowed
};
export const upgPrice = (u, lvl) => Math.round(SHOP.upg[u].base * Math.pow(SHOP.upg[u].k, lvl));
