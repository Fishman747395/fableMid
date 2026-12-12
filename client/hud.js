// The words over the picture: the hint for F, the speed, the frame counter, the start screen; her health, her pet,
// the news of the creatures, the invasion's leader; her pet's lines for the bag's window (client/inventory.js, I).
// The page is touched only when a text really changes: writing the same text every frame makes the browser lay it out again.
import { TICK, TRAIN } from '../shared/config/core.js';
import { CLASSES, ARCHER, ASSASSIN, HEALER, WARLOCK, SPECS, spellOf } from '../shared/config/classes.js';
import { SPECIES, FIGHT, PET, LOOT, TIERS, RAID } from '../shared/config/bestiary.js';
import { xpFor } from '../shared/pet.js';
import { KITS, PETS } from '../shared/config/pets.js';
import { bondOf } from '../shared/pet-skills.js';
import { itemName } from '../shared/loot.js';
import { ENCHANT } from '../shared/config/enchant.js';
import { spellLevel } from '../shared/progress.js';
import { spellsOf, specOf } from '../shared/spec.js';
import { titleOf } from '../shared/dungeons.js';
import { fieldNameOf, fieldName } from './field-boss-words.js';
import { FIELD_BOSS } from '../shared/config/field-boss.js';
import { LEAD } from '../shared/config/dungeon.js';
import { beastOf, formAt } from '../shared/subs.js';
import { FORMS } from '../shared/config/forms.js';
import { pvpOf } from '../shared/rivals.js';
import { bossOf } from '../shared/daily.js';
import { noobHint } from './noob-words.js';
import { shutOnline } from './which-game.js';

/** Cubes by colour in words («белый +2, зелёный +1»). @param {number[]} cubes */
const cubesOf = cubes => cubes.map((c, i) => (c ? ENCHANT.colors[i + 1] + ' +' + c : '')).filter(Boolean).join(', ');
const HINTS = { enter: 'F — сесть в машину', exit: 'F — выйти', talk: 'F — поговорить', pick: 'F — поднять', chest: 'F — открыть сундук', daily: 'F — камень вызова: босс дня', stone: 'F — камень пути' };
/** F by a thing on the ground (shared/drops.js near): its name and its tier. @param {import('../shared/drops.js').Drop} d */
const pickHint = d => `F — подобрать: ${itemName(/** @type {import('../shared/loot.js').Item} */ (d.item))} (${LOOT.tiers[d.tier]})`;
// what the police's news says (shared/police.js Police.news), and for how long, s
const NEWS = { wanted: 'Розыск! Уходи от полиции', lost: 'Ушла от погони', busted: 'Арестована' }, NEWS_FOR = 4;
const FEED = { lines: 6, each: 7 }; // the news of the creatures: how many lines at most, s a line stays
export const KEY_NAMES = ['ПКМ', 'E', 'R', '1', '2', '3', '4']; // the keys of a class's spells, in the order of its list (config/classes.js CLASSES)
/** A pet's forms in words, small to huge (the bag's window). */
const FORM_WORDS = ['малая', 'взрослая', 'огромная'];
export const SPELL_NAMES = { lunge: 'Выпад', storm: 'Вихрь', phantom: 'Натиск', aimed: 'Прицельный', rain: 'Град', pierce: 'Пронзающая', trap: 'Капкан', leap: 'Отскок', quiver: 'Колчан', shadow: 'Шаг в тень', finisher: 'Расправа', smoke: 'Дым', stealth: 'Невидимость', poison: 'Яд', doom: 'Метка смерти',
  mend: 'Лечение', grace: 'Исцеление', renew: 'Обновление', ward: 'Щит', purge: 'Очищение', raise: 'Поднятие', haven: 'Святилище',
  agony: 'Агония', leech: 'Вытягивание', plague: 'Чума', rune: 'Руна', sleep: 'Сон', tap: 'Дань крови', reap: 'Жатва',
  surge: 'Бросок', push: 'Толчок', // (Лерони's: shared/kinetic.js)
  pack: 'Зов стаи', heart: 'Выстрел в сердце', // (the ways' spells: shared/spec.js)
};
const QUIVER = { fire: 'огонь', ice: 'лёд', venom: 'яд' }; // the elements of the archer's arrows
// a way's name (config/classes.js SPECS), whichever class's it is
const wayName = way => Object.values(SPECS).map(c => c[way]).find(Boolean)?.name || way;
const ON = { hero: 'на тебе', pet: 'на питомце' }, WHOM = { hero: 'тебя', pet: 'питомца' }; // the healer's friends (healer.js Who), as her spells' words name them
const CURSE = { agony: 'агония', plague: 'чума' }; // the warlock's curses (warlock.js Sort), as the line of a creature names them
const FOE_NEAR = 14; // m: the creature nearest to her within this is named on the screen
// what a pet gives her, in words (a key of loot.js Bonus → its value said)
const GIFT = {
  dmK: v => `+${pc(v)} урон клинка`, hpK: v => `+${pc(v)} здоровье`, spK: v => `+${pc(v)} урон заклинаний`, armor: v => `+${num(v)}% брони`,
  speed: v => `+${num(v)}% скорость бега`, haste: v => `+${num(v)}% скорость удара`, crit: v => `+${num(v)}% шанс крита`, dodge: v => `${num(v)}% уклонение`,
  regen: v => `+${num(v)} здоровья в секунду`, rgK: v => `+${pc(v)} восстановление в покое`, ls: v => `вампиризм ${pc(v)}`, mp: v => `+${num(v)} маны`, mpRegen: v => `+${num(v)} маны в секунду`,
};
// what a passive skill gives the pet itself
const OWN = {
  dmK: v => `урон ${sign(v)}`, hpK: v => `здоровье ${sign(v)}`, armor: v => (v > 0 ? `получает на ${pc(v)} меньше урона` : `получает на ${pc(-v)} больше урона`),
  bat: v => `бьёт в ${num(1 / v)} раза чаще`, twice: v => `${pc(v)} шанс ударить дважды`, stun: v => `${pc(v)} шанс оглушить ударом`, crit: v => `${pc(v)} шанс крита`,
  burn: () => 'удары поджигают', dodge: v => `${pc(v)} уклонение`, guard: v => `замечает врагов в ${num(v)} раза дальше`, hide: () => 'те, кого он бьёт, идут на тебя, а не на него',
};
const AILING = { stun: 'оглушение', fear: 'страх', blind: 'слепота', soft: 'уязвимость', weak: 'слабость', burn: 'горение', seed: 'метка ветра', slow: 'замедление', sleep: 'сон', taunt: 'вызов на себя' };
const num = v => String(+v.toFixed(1)), pc = v => num(v * 100) + '%', sign = v => (v > 0 ? '+' : '−') + pc(Math.abs(v));
const gifts = o => Object.keys(o).map(k => GIFT[k](o[k])).join(', ');
/** A pet's skill in a line: what it does, from its own numbers (config/pets.js): the words never differ from the game. */
function skillText(s) {
  const fx = s.fx ? `${s.fx[1] < 1 ? pc(s.fx[1]) + ' шанс: ' : ''}${AILING[s.fx[0]]} ${num(s.fx[2])} с` : '', burn = s.burn ? `горение ${num(s.burn[1])} с` : '';
  const more = [fx, burn, s.crit && 'всегда крит', s.far && 'издалека', s.leech && `лечится на ${pc(s.leech)} урона`, s.mana && `+${s.mana} маны тебе`, s.cost && `платит ${pc(s.cost)} своего здоровья`, s.need && 'только по цели с меткой ветра', s.heal && `лечит вас обоих на ${pc(s.heal)}`].filter(Boolean);
  const every = s.cd ? `раз в ${num(s.cd)} с` : '';
  if (s.type === 'hit') return [`${s.n > 1 ? `${s.n} ${s.n < 5 ? 'удара' : 'ударов'} подряд` : 'удар'} ×${num(s.k)}`, ...more, every].join(', ');
  if (s.type === 'area') return [`${s.k > 0 ? `удар ×${num(s.k)} по всем` : s.on === 'her' ? 'на всех, кто бьёт тебя,' : 'на всех врагов'} в ${num(s.r)} м ${s.at === 'self' ? 'от себя' : 'от цели'}${s.most ? ` (до ${s.most})` : ''}`, ...more, every].join(', ');
  if (s.type === 'leap') return [`прыжок к врагу с ${num(s.r)} м, первый удар ×${num(s.k)}`, fx, every].filter(Boolean).join(', ');
  if (s.type === 'heal') return [`${s.both ? 'лечит вас обоих' : 'лечит тебя'}${s.share ? ' на ' + pc(s.share) : ''}${s.slow ? `${s.share ? ' и ещё' : ''} на ${pc(s.slow)} за ${num(s.over)} с` : ''}, когда здоровья меньше ${pc(s.under)}`, every].join(', ');
  if (s.type === 'rise') return `смертельный удар оставляет ему ${pc(s.hp)} здоровья, раз в ${num(s.cd)} с`;
  if (s.type === 'revive') return `смертельный удар оставляет ТЕБЕ ${pc(s.hp)} здоровья, раз в ${num(s.cd)} с`;
  if (s.type === 'finish') return `добивает врага, у которого меньше ${pc(s.under)} здоровья (не главаря)`;
  return [s.gifts && 'тебе: ' + gifts(s.gifts), s.own && 'ему: ' + Object.keys(s.own).map(k => OWN[k](s.own[k])).join(', ')].filter(Boolean).join('; ');
}
// what happened (Sim.events) in words; a thing of a tier worth telling is shown in its colour
// why the stone refuses a boss (shared/daily.js barOf, daily-fight.js)
const DAILY_NO = { tier: 'Монстры его тира тебе ещё не открыты (уровень выше)', tried: 'Сегодня ты уже бросала вызов. Приходи завтра', level: 'Этот босс тебе пока не по уровню', gear: 'Снаряжение слабовато для этого босса', far: 'Подойди к камню вызова', busy: '', none: '' };
// the small happenings by the first zone's roads (shared/road-events.js): as one begins ahead of her, as it is won
const ROAD_SAY = {
  begin: {
    wreck: 'У дороги впереди — разбитая машина, у неё твари. В багажнике что-то есть',
    ambush: 'Впереди на телегу напали твари! Возница прячется за колесом',
    wounded: 'У дороги раненый: «Та тварь, что меня порвала, где-то рядом. Убей её»',
  },
  won: {
    wreck: 'Твари у машины перебиты — багажник твой',
    ambush: 'Телега отбита! Возница делится грузом',
    wounded: 'Раненый: «Сдохла? Вот и славно. Держи, а я поползу к лекарю»',
  },
};
const SAY = {
  died: () => 'Ты пала в бою',
  // her level (shared/progress.js; its bar: client/progress-hud.js)
  lvlUp: e => [`Новый уровень: ${e.lvl}`, e.rank && `ранг ${e.rank}`, e.tier && `появились монстры тира ${e.tier}`, e.spells.length && `открыто: ${e.spells.map(k => SPELL_NAMES[k]).join(', ')}`].filter(Boolean).join(' · '),
  lvlSet: e => `Уровень задан: ${e.lvl}`,
  xpLost: e => `Потеряно опыта: ${e.xp}`,
  spellLocked: e => `«${SPELL_NAMES[e.spell]}» откроется на уровне ${e.lvl}`,
  // the change of class (shared/spec.js)
  specReady: () => 'Пора выбирать путь: староста Надежды ждёт',
  spec: e => `Твой путь: ${wayName(e.spec)} · новое заклинание «${SPELL_NAMES[e.spell]}» (клавиша 4)`,
  noPet: () => 'Рядом нет питомца на ногах',
  rally: e => `Зов стаи: питомец сильнее ${e.secs} с`,
  // the game online (shared/rivals.js, server/room.js)
  joined: e => `${e.name} в игре`,
  // (the room played her while her page was gone: server/away.js)
  away: e => [`Пока тебя не было (${Math.floor(e.secs / 3600)}:${String(Math.floor((e.secs % 3600) / 60)).padStart(2, '0')}), автобой играл за тебя: ${e.kills} убито`, e.up > 0 && `+${e.up} ур., теперь ${e.lvl}`].filter(Boolean).join(' · '),
  left: e => `${e.name} вышел(а) из игры`,
  slew: e => `Ты сразила: ${e.name}`,
  felled: e => `Повержен: ${e.name}`, // (online: a creature of the room fell to her blow)
  slainBy: e => `Тебя сразил(а): ${e.name}`,
  pvpOn: () => 'PvP включён: игроки с PvP могут тебя атаковать',
  pvpLeaving: e => `PvP выключится через ${e.s} с (P — остаться)`,
  pvpStays: () => 'PvP остаётся включённым',
  pvpOff: () => 'PvP выключен: игроки тебя не ранят',
  // the dungeons: their portals and seals (shared/dungeons.js)
  dunIn: e => `Подземелье «${e.name}» (${e.sub}): портал наверх — у входа`,
  dunOut: e => `Ты вышла из подземелья «${e.name}»`,
  dunPad: e => `Портал: ${e.name}`,
  dunLocked: e => `«${e.name}» — с ${e.lv} ур.`,
  wayShut: e => `${e.name}: путь пока закрыт`,
  mapWay: e => (shutOnline(e.map) ? `${e.name}: только в одиночной игре` : `${e.name}: переход…`),
  shopIn: e => `${e.name}: добро пожаловать!`,
  stationIn: e => `${e.name}: добро пожаловать на вокзал!`, platforms: () => 'Переходы к поездам',
  metroCome: e => `Станция «${e.to}» (${e.line})`,
  sealShut: e => (e.vault ? 'Хранилище заперто: сначала одолей хозяина' : 'Путь к хозяину подземелья запечатан: сначала одолей стражей'),
  sealOpen: e => (e.vault ? `Хозяин пал: хранилище открыто («${e.name}»)` : `Стражи пали: путь к хозяину открыт («${e.name}»)`),
  sealBack: e => (e.vault ? `Хозяин снова здесь: хранилище заперто («${e.name}»)` : `Страж снова на посту: путь к хозяину закрыт («${e.name}»)`),
  // her car (shared/garage.js)
  ride: () => 'Машина рядом: F — сесть за руль',
  rideWait: e => `Машину можно призвать снова через ${e.s} с`,
  rideNoRoom: () => 'Здесь машине нет места: отойди от стен и машин и нажми C ещё раз',
  // (a record with nothing in it is no news: a new heroine's first line is her lesson's)
  loaded: e => (e.things || e.cards || e.pet ? `Сохранение загружено: вещей ${e.things}, видов карт ${e.cards}${e.pet ? `, питомец ${e.pet} ур. ${e.lvl}` : ''}` : ''),
  rose: e => `Возродилась: ${e.place}`,
  // the taming (shared/pet.js): a card of a kind, T by a creature of it, a cast standing, then the kill decides
  tameNone: () => `Некого приручать: подойди к монстру ближе ${PET.tame.r} м`,
  tameNoCard: e => `${e.name}: нет карты этого вида (карты падают с монстров)`,
  tameMarked: e => `${e.name} уже под меткой приручения: убей его`,
  tameOnline: () => 'В онлайне приручения пока нет',
  tameCast: e => `Приручение: ${e.name} (${e.s} с)`,
  tameBroke: e => `Приручение сорвалось: ${e.name}`,
  tameMark: e => `Метка приручения: ${e.name} (шанс ${pct(e.chance)})`,
  tameLost: e => `Метка приручения сошла: ${e.name} (карта цела)`,
  noMana: () => 'Не хватает маны',
  noFoe: () => 'Рядом нет врагов для «Призрачного натиска»',
  class: e => `Герой: ${CLASSES[e.cls].name}`,
  noSwap: () => 'Героя меняют вне боя: когда на тебя никто не нападает',
  noClass: () => 'Этот герой скоро появится',
  quiver: e => `Стрелы: ${QUIVER[e.el]}`,
  stealth: () => 'Ты невидима: кто ещё не напал, тебя не заметит. Первый удар из тени — критический',
  smoke: () => 'Дым: враги в нём тебя потеряли и бьют мимо',
  venom: () => `Кинжалы отравлены на ${ASSASSIN.poison.secs} с`,
  doom: e => `Метка смерти: ${e.name}. Бей: в конце часть урона вернётся`,
  doomEnd: e => `Метка смерти сработала: ${e.dmg}`,
  noAim: () => 'Нет врага в прицеле (или он за стеной)',
  noCalm: e => `В тень не уйти: тебя только что ударили. Ещё ${e.secs} с без урона`,
  noMarks: () => 'Расправе нужны метки: сначала ударь врага кинжалами',
  whole: () => 'Лечить некого: все целы',
  noFallen: () => 'Поднимать некого: питомец не повержен',
  renew: e => `Обновление ${ON[e.who]}: ${pct(HEALER.renew.heal * HEALER.renew.secs)} здоровья за ${HEALER.renew.secs} с`,
  ward: e => `Щит ${ON[e.who]}: примет ${pct(HEALER.ward.takes)} здоровья за ${HEALER.ward.secs} с`,
  wardEnd: e => (e.broke ? `Щит ${ON[e.who]} разбит` : `Щит ${ON[e.who]} истёк`),
  purge: e => (e.foes ? `Очищение: врагам рядом (${e.foes}) сбит удар и ярость, ${HEALER.purge.weak} с они бьют слабее` : 'Очищение: рядом нет врагов'),
  raised: e => `${e.name} снова на ногах`,
  haven: () => `Святилище на ${HEALER.haven.life} с: в круге никто не падёт`,
  kept: e => `Святилище удержало ${WHOM[e.who]} на ногах`,
  agony: e => `Агония: ${e.name} теряет здоровье ${WARLOCK.agony.secs} с`,
  plague: e => `Чума: ${e.name}. Падёт — чума перейдёт на соседа`,
  plagueOn: e => `Чума перешла: ${e.name}`,
  leech: e => `Вытягивание жизни: ${e.name}. Нить рвётся дальше ${WARLOCK.leech.snap} м и за стеной`,
  rune: () => `Руна оцепенения под ногами: сработает, когда враг подойдёт вплотную (лежит ${WARLOCK.rune.life} с)`,
  runeBurst: e => `Руна сработала: врагов в круге — ${e.foes}, оглушены на ${WARLOCK.rune.hold} с`,
  sleep: e => `Сон: ${e.name} спит ${WARLOCK.sleep.secs} с. Разбудит любой удар (проклятия не будят)`,
  stands: () => 'Главаря не усыпить',
  tap: e => `Дань крови: −${e.hp} здоровья, +${e.mana} маны`,
  noBlood: () => 'Слишком мало здоровья для дани крови',
  fullMana: () => 'Мана и так полная',
  reap: e => `Жатва: проклятия сработали разом (врагов: ${e.foes}) — ${e.dmg} урона, тебе +${e.hp} здоровья`,
  noCurse: () => 'Жатве нужны проклятия: сначала прокляни врага (ПКМ, R)',
  howl: e => `${e.name} воет: на тебя идут все, кто рядом, и они быстрее`,
  raidOpen: () => `Защита главаря пробита! Он оглушён на ${RAID.guard.open} с: бей`,
  raidStage: e => `Главарь в ярости (${e.stage} из ${RAID.stages.length}): бьёт чаще`,
  tameFail: e => `${e.name}: приручить не вышло, карта потрачена${e.left ? ` (осталось ${e.left})` : ''}`,
  tamed: e => `Приручено: ${e.name}. Теперь это твой питомец${e.pet && e.pet !== e.name ? `: ${e.pet}` : ''}`,
  petGrew: e => `Питомец вырос: теперь это ${e.name}! Он больше и сильнее`,
  petLvl: e => `Питомец: уровень ${e.lvl}`,
  petSkill: e => `Питомец освоил навык «${e.name}»`,
  petBelt: () => `Питомец принёс тебе дар (уровень ${PETS.belt}): смотри I`,
  petSaved: e => `«${e.name}»: питомец удержал тебя на ногах`,
  petDown: () => `Питомец повержен. Встанет через ${PET.down} с`,
  petAttack: e => `Питомцу: атакуй — ${e.name}`,
  petGo: () => 'Питомцу: иди туда',
  // (the field bosses, shared/field-bosses.js: one is near, one has fallen)
  fieldBoss: e => `Рядом бродит босс. ${fieldName(e, e.beast, e.sort)}`,
  fieldBossFell: e => `Босс повержен. ${fieldName(e, e.beast, e.sort)} вернётся через ${Math.round(FIELD_BOSS.sorts[e.sup ? 2 : 1].respawn / 60)} мин`,
  raid: e => `Нашествие на ${e.city}! Главарь: ${e.name}`,
  raidWon: e => `Главарь повержен! ${e.city} спасён`,
  raidGone: e => `Нашествие ушло. Главарь (${e.name}) уцелел`,
  road: e => (ROAD_SAY[e.what] && ROAD_SAY[e.what][e.of]) || '',
  graves: () => 'На кладбище у города поднялись мертвецы',
  // the daily boss (shared/daily-fight.js; its board: client/daily-view.js)
  dailyNo: e => DAILY_NO[e.why] || '',
  dailyStart: e => `Босс дня: ${e.name}. У тебя ${e.left} с`,
  dailyWon: e => `Босс дня повержен: ${e.name}! +${e.points} очк. (всего ${e.all})`,
  dailyLost: e => (e.time ? `Время вышло: ${e.name} ушёл. Попытка дня сгорела` : `${e.name} победил. Попытка дня сгорела`),
  card: e => `Карта приручения: ${e.name} [${e.tier}] (всего ${e.has})`,
  item: e => `${e.worn ? 'Надето' : 'Выпало, но хуже надетого'}: ${e.name} (${LOOT.tiers[e.tier]})`,
  // what lies on the ground (shared/drops.js) and her bag (loot.js pick, act)
  lies: e => `На земле: ${e.name} (${LOOT.tiers[e.tier]})`,
  got: e => `${e.worn ? 'Надето' : 'В сумке'}: ${e.name} (${LOOT.tiers[e.tier]})`,
  wore: e => `Надето: ${e.name} (${LOOT.tiers[e.tier]})`,
  bagFull: () => 'Сумка полна (I)',
  // (salvage: loot.js act; the cubes it gave, by colour)
  salvaged: e => `Разобрано вещей: ${e.things}. Кубы: ${cubesOf(e.cubes)}`,
  // (the waystones: shared/waystones.js)
  wayFound: e => `Камень пути запомнил: ${e.name}`,
  wayTook: e => `Камень пути: ${e.name}`,
  // enchanting (shared/enchant.js): a cube picked up, a try at the smith's anvil
  cube: e => `Подобран куб заточки (${ENCHANT.colors[e.tier]}): всего ${e.has}`,
  enchanted: e => `Заточка удалась: +${e.en}`,
  enchantFail: e => `Заточка не удалась: кубы сгорели, вещь осталась +${e.en}`,
};
// the things' news told in their tier's colour
const ONE_LINE = new Set(['petLvl']); // the news that write over their own last line while it is on the screen
const IN_COLOR = new Set(['item', 'lies', 'got', 'wore', 'cube', 'enchanted']);
const pct = v => Math.round(v * 100) + '%';
// a card of a tier in the colour of a thing as rare (C green, B blue, A red, S gold); D as any line
const cardColor = tier => (tier && tier !== 'D' ? LOOT.colors[TIERS.indexOf(tier) + 1] : '');
const BAR = 10; // the cast's bar: its marks

const $ = id => document.getElementById(id);

export class Hud {
  constructor() {
    this.el = {
      dot: $('dot'), hint: $('hint'), speed: $('speed'), kmh: $('speed').querySelector('b'), fps: $('fps'), stars: $('stars'), news: $('news'), start: $('start'), startText: $('startText'),
      hp: $('hp'), hpFill: $('hpFill'), hpText: $('hpText'), mpFill: $('mpFill'), spells: $('spells'), pet: $('pet'), feed: $('feed'), boss: $('boss'), bossFill: $('bossFill'), bossText: $('bossText'), foe: $('foe'),
      dead: $('dead'), hurt: $('hurt'), pvp: $('pvp'), ride: $('ride'), rideText: $('rideText'), rideFill: $('rideFill'),
    };
    this.arena = false; // her game is online (it has a PvP switch: shared/rivals.js)
    // (P alone: there is no PvP, and she is told so; online P is one of her keys: rivals.js stepPvp)
    globalThis.addEventListener?.('keydown', e => e.code === 'KeyP' && !e.repeat && !this.arena && !(e.target instanceof HTMLInputElement) && this.note('PvP есть только в онлайне'));
    this.shown = new Map(); // element → the text it shows now
    this.news = null; // the police's news being shown, and for how much longer
    this.newsLeft = 0;
    this.seen = 0; // the number of the last event of the creatures taken into the feed
    this.lines = []; // the feed: {text, color, left}
  }

  // text '': hidden
  show(el, text) {
    if (this.shown.get(el) === text) return;
    this.shown.set(el, text);
    el.hidden = text === '';
    if (text !== '') el.textContent = text;
  }

  // a bar filled to a share (the page is touched only when it changes by a pixel's worth)
  fill(el, part) {
    const w = (Math.max(0, Math.min(1, part)) * 100).toFixed(1) + '%';
    if (this.shown.get(el) === w) return;
    this.shown.set(el, w);
    el.style.width = w;
  }

  /** The start screen: a text, or '' to take it away. */
  start(text) {
    if (this.shown.get(this.el.start) === text) return;
    this.shown.set(this.el.start, text);
    if (text !== '' && this.el.start.hidden && this.el.startText.parentElement) this.el.startText.parentElement.scrollTop = 0; // (shown anew: its panel from the top, scrolled as a phone scrolls it)
    this.el.start.hidden = text === '';
    if (text !== '') this.el.startText.textContent = text;
  }

  /** A line of the page's own among the news (the look chosen, a sound turned off): not an event of the Sim. */
  note(text) {
    this.lines.push({ text, color: '', left: FEED.each });
  }

  // the news of the creatures: the new events as lines, each for a while
  feed(sim, dt) {
    for (const e of sim.events) {
      if (e.n <= this.seen || !SAY[e.kind] || (e.kind === 'item' && !e.worn && e.tier < LOOT.told)) continue; // (a common thing she left lying is no news)
      const text = SAY[e.kind](e);
      if (!text) continue;
      window.REC?.note('монстры', text); // (the F8 log: client/rec.js)
      // (her pet grows a level a few kills in its first fights: the line that says so is written over, not added to,
      // so that seven of them do not push what she herself did out of the feed)
      const same = ONE_LINE.has(e.kind) && this.lines.find(l => l.kind === e.kind);
      if (same) {
        Object.assign(same, { text, left: FEED.each });
        continue;
      }
      this.lines.push({ kind: e.kind, text, color: IN_COLOR.has(e.kind) && e.tier >= LOOT.told ? LOOT.colors[e.tier] : e.kind === 'card' ? cardColor(e.tier) : e.kind.startsWith('raid') ? '#ffb347' : e.kind === 'lvlUp' ? '#ffd76a' : '', left: FEED.each });
    }
    this.seen = sim.told;
    for (const l of this.lines) l.left -= dt;
    this.lines = this.lines.filter(l => l.left > 0).slice(-FEED.lines);
    const key = this.lines.map(l => l.text).join('\n');
    if (this.shown.get(this.el.feed) === key) return;
    this.shown.set(this.el.feed, key);
    this.el.feed.replaceChildren(...this.lines.map(l => {
      const row = document.createElement('div');
      row.textContent = l.text;
      if (l.color) row.style.color = l.color;
      return row;
    }));
  }

  /** Her pet, its bond, its gift and its skills, as lines (the bag's window: client/inventory.js). */
  petLines(sim) {
    const p = sim.pet.it;
    const out = [p ? `ПИТОМЕЦ: ${beastOf(p.kind, p.sub).name} [${SPECIES[p.kind].tier}], уровень ${p.lvl} из ${PET.maxLvl} · ${KITS[p.kind].role}` : 'ПИТОМЕЦ: нет. Нужна карта приручения: T у монстра её вида'];
    if (p) {
      const K = KITS[p.kind], mark = lvl => (p.lvl >= lvl ? '✔' : '·'), form = formAt(p.lvl), next = FORMS.pet.at[form];
      // (its form: it is tamed small and grows up with its level, bigger and stronger: shared/config/forms.js)
      out.push(`  Форма: ${FORM_WORDS[form - 1]} (${form} из 3)${next ? ` · вырастет на уровне ${next}` : ''}`);
      out.push(`  ✔ Связь (растёт с уровнем): ${gifts(bondOf(p))}`, `  ${mark(PETS.belt)} ур. ${PETS.belt}: Дар — ${gifts(K.belt)}`);
      for (const s of K.skills) out.push(`  ${mark(s.lvl)} ур. ${s.lvl}: ${s.name} — ${skillText(s)}`);
    }
    return out;
  }

  // the taming's line over her: the cast under way (a bar; she must stand), the creature that bears her mark, the
  // creature she could cast it at (her cards of its kind, the chance; a pet she has would be replaced), or ''
  tameHint(sim) {
    const P = sim.pet, c = P.cast, L = sim.loot;
    if (c) {
      const k = Math.min(BAR, Math.floor((c.t / PET.tame.cast) * BAR));
      return `Приручение: ${SPECIES[c.m.kind].name} — ${'▰'.repeat(k)}${'▱'.repeat(BAR - k)} (стой на месте)`;
    }
    if (P.mark) return `Метка приручения: ${SPECIES[P.mark.kind].name} — убей его (шанс ${pct(P.chance(P.mark.kind))})`;
    const m = P.tameable();
    return m ? `T — приручить: ${beastOf(m.kind, m.sub).name} (карт ${L.cards[m.kind]}, шанс ${pct(P.chance(m.kind))})${P.it ? ' · заменит питомца' : ''}` : '';
  }

  /** @param {import('../shared/sim.js').Sim} sim */
  update(sim, dt) {
    const inCar = sim.hero.inCar, h = sim.hero, el = this.el;
    const side = sim.quests && sim.quests.side.canUse(), drop = !side && sim.drops.near(), chest = !side && !drop && sim.chests && sim.chests.near();
    const way = !side && !drop && !chest && sim.dungeons && sim.dungeons.wayNear();
    const shop = !side && !drop && !chest && !way && sim.shops && sim.shops.near();
    const station = !side && !drop && !chest && !way && !shop && sim.station && sim.station.near();
    const under = !side && !drop && !chest && !way && !shop && !station && sim.underWays && sim.underWays.near();
    const train = !side && !drop && !chest && !way && !shop && !station && !under && sim.metro && sim.metro.near();
    this.show(el.hint, this.tameHint(sim) || (sim.noob && noobHint(sim)) || (drop ? pickHint(drop) : way ? (way.exit ? 'F — выйти наверх' : `F — войти: ${way.name}`) : shop ? (shop.out ? 'F — выйти на улицу' : `F — войти: ${sim.world.shopDoors[shop.door].name}`) : station ? (station.to === 'out' ? 'F — выйти на улицу' : station.to === 'trains' ? 'F — к поездам' : `F — войти: ${sim.world.stationHall.name}`) : under ? (under.down ? 'F — спуститься под землю' : 'F — подняться на улицу') : train ? `F — поезд ${train.line} до «${train.to}»` : HINTS[side || (chest ? 'chest' : sim.daily && !sim.daily.fight && sim.daily.atStone() ? 'daily' : sim.canUse() !== 'enter' && sim.stones && sim.stones.near() ? 'stone' : sim.canUse())]) || ''); // (F: a person, a task's thing, a thing on the ground, a chest, a portal to the other map, then a car: sim.js step)
    // (its speed over the ground, not along its nose: sliding sideways it is still fast)
    // her ride in the metro: the dark of the tunnel over the picture, where to, how far (shared/metro-ride.js)
    const ride = sim.metro && sim.metro.ride;
    el.ride.hidden = !ride;
    if (ride) {
      this.show(el.rideText, `${ride.line} · ${ride.from} → ${ride.to}`);
      this.fill(el.rideFill, ride.t / TRAIN.ride);
    }
    this.show(el.kmh, inCar ? String(Math.round(Math.hypot(sim.car.vx, sim.car.vz) * 3.6)) : '0');
    // her PvP, online (P: shared/rivals.js stepPvp; the room's word); alone there is none
    const pv = pvpOf(sim);
    this.arena = !!pv;
    this.show(el.pvp, !pv ? '' : !pv.on ? 'PvP: выкл · P — включить' : pv.off ? `PvP: вкл · выкл через ${Math.max(0, Math.ceil((pv.off - sim.tick) * TICK))} с` : 'PvP: вкл · P — выключить');
    el.pvp.className = pv && pv.on ? 'on' : ''; // (red)
    el.speed.hidden = !inCar;
    el.dot.hidden = inCar; // (the dot is where the blade is aimed: no use at the wheel)
    // her stars, and what the police has just done about her
    const P = sim.police;
    this.show(el.stars, P.stars ? '★'.repeat(P.stars) + '☆'.repeat(5 - P.stars) : '');
    if (P.news !== this.news) (this.news = P.news), (this.newsLeft = NEWS_FOR);
    this.newsLeft = Math.max(0, this.newsLeft - dt);
    this.show(el.news, this.news && this.newsLeft > 0 ? NEWS[this.news.kind] : '');

    // her health; fallen: how long until she rises
    const max = sim.loot.hpMax;
    this.fill(el.hpFill, h.hp / max);
    this.show(el.hpText, `${Math.ceil(h.hp)} / ${Math.round(max)}`);
    this.show(el.dead, h.dead ? `Ты пала. Возрождение на площади через ${Math.ceil(h.dead)} с` : '');
    // her mana; her spells and her dash: the s until each is ready again, or that the mana is short
    this.fill(el.mpFill, h.mp / sim.loot.mpMax);
    const ready = (key, name, cd, mp) => `${key} ${name}${cd > 0 ? ' ' + cd.toFixed(cd < 10 ? 1 : 0) : mp > h.mp ? ' (мана)' : ''}`;
    // (her class's spells by their keys, then the dash, then her class: C changes it; online C calls her car)
    const name = k => (k === 'quiver' ? `${SPELL_NAMES[k]}: ${QUIVER[ARCHER.quiver.kinds[h.quiver]]}` : SPELL_NAMES[k]);
    // (a spell her level has not opened is not on the line: it says what she can press now; pressed, its key says from which level)
    const spells = spellsOf(h).map((k, i) => (sim.levels && spellLevel(h, k) > h.lvl ? '' : ready(KEY_NAMES[i], name(k), h.cds[k] || 0, spellOf(k).mp || 0))).filter(Boolean);
    // (and what holds on her for a while: the assassin unseen, her daggers poisoned; the healer's shield, renewal and
    // sanctuary; the warlock's curses, thread and rune)
    const K = sim.warlock;
    const L = sim.healer, mine = list => list.find(o => o.who === 'hero'), ward = mine(L.wards), renew = mine(L.renews);
    const on = [
      specOf(h) && `путь: ${specOf(h).name}`, h.rally > 0 && `зов стаи ${Math.ceil(h.rally)} с`,
      h.unseen > 0 && `НЕВИДИМА ${Math.ceil(h.unseen)} с`, h.venom > 0 && `яд на кинжалах ${Math.ceil(h.venom)} с`,
      ward && `ЩИТ ${Math.ceil(ward.hp)} · ${Math.ceil(ward.left)} с`, renew && `обновление ${Math.ceil(renew.left)} с`, L.haven && `святилище ${Math.ceil(HEALER.haven.life - L.haven.t)} с`,
      K.curses.length && `проклятий ${K.curses.length}`, K.leech && `нить ${Math.ceil(K.leech.bites * WARLOCK.leech.every)} с`, K.rune && `руна ${Math.ceil(WARLOCK.rune.life - K.rune.t)} с`,
    ].filter(Boolean);
    this.show(el.spells, inCar || h.dead ? '' : [...spells, ready('Q', 'Рывок', h.dashCd, 0), ready('Ctrl+A/D', 'Кувырок', h.rollCd, 0), ready('C', 'Машина', (sim.garage.ready - sim.tick) * TICK, 0), ...on].join('  ·  '));
    const red = (h.hurt / FIGHT.flash).toFixed(1);
    if (this.shown.get(el.hurt) !== red) (this.shown.set(el.hurt, red), (el.hurt.style.opacity = red));
    // her pet
    const p = sim.pet.it;
    this.show(el.pet, !p ? '' : `${beastOf(p.kind, p.sub).name} · ур. ${p.lvl} · ${p.down ? `повержен, встанет через ${Math.ceil(p.down)} с` : `${Math.ceil(p.hp)}/${p.max}`}${p.lvl < PET.maxLvl ? ` · опыт ${p.xp}/${xpFor(p.lvl)}` : ''}${p.post ? ' · держит место' : p.sent ? ' · атакует по приказу' : ''}${L.wards.some(o => o.who === 'pet') ? ' · щит' : ''}${L.renews.some(o => o.who === 'pet') ? ' · обновление' : ''}`);
    // the daily boss in her arena (shared/daily-fight.js), else the invasion's leader
    const F = sim.daily && sim.daily.fight, D = F && F.won < 0 ? sim.daily.bossBy(F.id) : null;
    const R = sim.raid.on;
    // (else a named one of the map that she fights: Росток's boss, a villa's)
    // (a field boss first: near a villa its grade would be taken for the villa's boss's)
    const W = sim.world, named = m => fieldNameOf(sim, m) || (W.bossName ? W.bossName(m) : null);
    const N = !R && !(D && !D.dead) ? sim.monsters.near.find(m => !m.dead && !m.gone && (m.foe || m.hp < m.max) && named(m)) : null;
    el.boss.hidden = !R && !(D && !D.dead) && !N;
    if (N) (this.fill(el.bossFill, N.hp / N.max), this.show(el.bossText, `${named(N)} · ${Math.ceil(N.hp)} / ${N.max}${N.field ? ` · ${N.open > 0 ? `ОГЛУШЁН ${Math.ceil(N.open)} с` : `защита ${Math.ceil(N.guard)}/${RAID.guard.max}`}` : ''}`));
    if (D && !D.dead) {
      this.fill(el.bossFill, D.hp / D.max);
      this.show(el.bossText, `Босс дня: ${bossOf(F.key).name} · ${Math.ceil(D.hp)} / ${D.max} · ${D.open > 0 ? `ОГЛУШЁН ${Math.ceil(D.open)} с` : `защита ${Math.ceil(D.guard)}/${RAID.guard.max}`} · осталось ${Math.ceil(F.left)} с`);
    } else if (R) {
      this.fill(el.bossFill, R.boss.hp / R.boss.max);
      this.show(el.bossText, `Главарь: ${SPECIES[R.boss.kind].name} [${R.boss.tier}] · ${Math.ceil(R.boss.hp)} / ${R.boss.max} · ${R.boss.open > 0 ? `ОГЛУШЁН ${Math.ceil(R.boss.open)} с` : `защита ${Math.ceil(R.boss.guard)}/${RAID.guard.max}`} · уйдёт через ${Math.ceil(R.left)} с`);
    }
    // the creature nearest to her (with what is laid on it: the assassin's marks and her mark of death too); online,
    // the player nearest to her (shared/rivals.js: another player is a body in her game, where a creature would be)
    const doom = sim.assassin.doom;
    let foe = null, fd = FOE_NEAR;
    for (const m of sim.monsters.near) {
      const d = Math.hypot(m.x - h.x, m.z - h.z) - m.r;
      if (!m.dead && !m.gone && d < fd) (fd = d), (foe = m);
    }
    if (foe && foe.player) this.show(el.foe, `${foe.name} · ур. ${foe.lvl || 1} · ${Math.ceil(foe.hp)}/${Math.round(foe.max)}`);
    else this.show(el.foe, foe ? `${foe.boss && !foe.field ? 'Главарь: ' : ''}${fieldNameOf(sim, foe) || titleOf(sim.world, foe) || beastOf(foe.kind, foe.sub).name} [${foe.tier}]${foe.grade === LEAD ? ' · элита' : ''}${foe.lv ? ` · ур. ${foe.lv}` : ''} · ${Math.ceil(foe.hp)}/${foe.max}${foe === sim.pet.mark ? ' · метка приручения' : ''}${Object.keys(foe.ail).filter(k => foe.ail[k] > 0).map(k => ' · ' + AILING[k]).join('')}${sim.warlock.on(foe).map(c => ` · ${CURSE[c.sort]} ${Math.ceil(sim.warlock.left(c))} с`).join('')}${foe.marks ? ` · метки ${foe.marks}/${ASSASSIN.mark.most}` : ''}${doom && doom.id === foe.id ? ` · метка смерти ${Math.ceil(doom.left)} с` : ''}` : '');
    this.feed(sim, dt);

  }
}
