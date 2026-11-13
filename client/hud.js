// The words over the picture: the hint for F, the speed, the frame counter, the start screen; her health, her pet,
// the news of the creatures, the invasion's leader, what she wears and her cards (Tab).
// The page is touched only when a text really changes: writing the same text every frame makes the browser lay it out again.
import { MANA } from '../shared/config/core.js';
import { CLASSES, ARCHER, spellOf } from '../shared/config/classes.js';
import { SPECIES, FIGHT, PET, LOOT, SLOTS, AFFIX, TIER, RAID } from '../shared/config/bestiary.js';
import { xpFor } from '../shared/pet.js';
import { KITS, PETS } from '../shared/config/pets.js';
import { bondOf } from '../shared/pet-skills.js';
import { itemName } from '../shared/loot.js';

const HINTS = { enter: 'F — сесть в машину', exit: 'F — выйти' };
// what the police's news says (shared/police.js Police.news), and for how long, s
const NEWS = { wanted: 'Розыск! Уходи от полиции', lost: 'Ушла от погони', busted: 'Арестована' }, NEWS_FOR = 4;
const FPS_EVERY = 0.5; // s between two readings of the frame counter
const FEED = { lines: 6, each: 7 }; // the news of the creatures: how many lines at most, s a line stays
const KEY_NAMES = ['ПКМ', 'E', 'R', '1', '2', '3', '4']; // the keys of a class's spells, in the order of its list (config/classes.js CLASSES)
const SPELL_NAMES = { lunge: 'Выпад', storm: 'Вихрь', phantom: 'Натиск', aimed: 'Прицельный', rain: 'Град', pierce: 'Пронзающая', trap: 'Капкан', leap: 'Отскок', quiver: 'Колчан' };
const QUIVER = { fire: 'огонь', ice: 'лёд', venom: 'яд' }; // the elements of the archer's arrows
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
const AILING = { stun: 'оглушение', fear: 'страх', blind: 'слепота', soft: 'уязвимость', weak: 'слабость', burn: 'горение', seed: 'метка ветра', slow: 'замедление', taunt: 'вызов на себя' };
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
const SAY = {
  died: () => 'Ты пала в бою',
  loaded: e => `Сохранение загружено: вещей ${e.things}, видов карт ${e.cards}${e.pet ? `, питомец ${e.pet} ур. ${e.lvl}` : ''}`,
  rose: e => `Возродилась: ${e.place}`,
  tameNone: () => `Некого приручать: ослабь монстра до ${Math.round(PET.tameAt * 100)}% здоровья и подойди ближе`,
  noMana: () => 'Не хватает маны',
  noFoe: () => 'Рядом нет врагов для «Призрачного натиска»',
  class: e => `Герой: ${CLASSES[e.cls].name}`,
  noSwap: () => 'Героя меняют вне боя: когда на тебя никто не нападает',
  quiver: e => `Стрелы: ${QUIVER[e.el]}`,
  raidOpen: () => `Защита главаря пробита! Он оглушён на ${RAID.guard.open} с: бей`,
  raidStage: e => `Главарь в ярости (${e.stage} из ${RAID.stages.length}): бьёт чаще`,
  tameFail: e => `${e.name}: приручить не вышло (второй попытки нет)`,
  tamed: e => `Приручено: ${e.name}. Теперь это твой питомец`,
  petLvl: e => `Питомец: уровень ${e.lvl}`,
  petSkill: e => `Питомец освоил навык «${e.name}»`,
  petBelt: () => `Питомец принёс тебе дар (уровень ${PETS.belt}): смотри Tab`,
  petSaved: e => `«${e.name}»: питомец удержал тебя на ногах`,
  petDown: () => `Питомец повержен. Встанет через ${PET.down} с`,
  petAttack: e => `Питомцу: атакуй — ${e.name}`,
  petGo: () => 'Питомцу: иди туда',
  raid: e => `Нашествие на ${e.city}! Главарь: ${e.name}`,
  raidWon: e => `Главарь повержен! ${e.city} спасён`,
  raidGone: e => `Нашествие ушло. Главарь (${e.name}) уцелел`,
  card: e => `Карта: ${e.name} (всего ${e.n})`,
  item: e => `${e.worn ? 'Надето' : 'Выпало, но хуже надетого'}: ${e.name} (${LOOT.tiers[e.tier]})`,
};
const pct = v => Math.round(v * 100) + '%';
const STAT = { dmg: v => `+${v} урон`, hp: v => `+${v} здоровье`, armor: v => `−${v}% урона по ней`, speed: v => `+${v}% скорость`, crit: v => `${v}% крит`, regen: v => `+${v} здоровья/с` };

const $ = id => document.getElementById(id);

export class Hud {
  constructor() {
    this.el = {
      dot: $('dot'), hint: $('hint'), speed: $('speed'), kmh: $('speed').querySelector('b'), fps: $('fps'), stars: $('stars'), news: $('news'), start: $('start'), startText: $('startText'),
      hp: $('hp'), hpFill: $('hpFill'), hpText: $('hpText'), mpFill: $('mpFill'), spells: $('spells'), pet: $('pet'), feed: $('feed'), boss: $('boss'), bossFill: $('bossFill'), bossText: $('bossText'), foe: $('foe'),
      dead: $('dead'), hurt: $('hurt'), bag: $('bag'),
    };
    this.shown = new Map(); // element → the text it shows now
    this.frames = 0;
    this.time = 0;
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
      window.REC?.note('монстры', SAY[e.kind](e)); // (the F8 log: client/rec.js)
      this.lines.push({ text: SAY[e.kind](e), color: e.kind === 'item' && e.tier >= LOOT.told ? LOOT.colors[e.tier] : e.kind.startsWith('raid') ? '#ffb347' : '', left: FEED.each });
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

  // what she wears, her cards, her pet: the whole of it as lines (Tab)
  bag(sim) {
    const L = sim.loot, p = sim.pet.it, out = ['ВЕЩИ (надевается лучшая, худшая остаётся лежать)'];
    L.worn.forEach((it, i) => out.push(it ? `  ${itemName(it)} · ${LOOT.tiers[it.tier]}, ур. ${it.lv} · ${STAT[SLOTS[i].k](it.v)}${it.af.map(a => `, +${pct(a.v)} ${AFFIX[a.k].what}`).join('')}` : `  — (${SLOTS[i].names[1].toLowerCase()} и лучше)`));
    const cards = Object.keys(L.cards).sort((a, b) => TIER[SPECIES[b].tier].lv - TIER[SPECIES[a].tier].lv);
    out.push('', `КАРТЫ: ${cards.length} из ${Object.keys(SPECIES).length} видов (карта повышает шанс приручить свой вид)`);
    if (cards.length) out.push('  ' + cards.map(k => `${SPECIES[k].name} [${SPECIES[k].tier}] ×${L.cards[k]}`).join(' · '));
    out.push('', p ? `ПИТОМЕЦ: ${SPECIES[p.kind].name} [${SPECIES[p.kind].tier}], уровень ${p.lvl} из ${PET.maxLvl} · ${KITS[p.kind].role}` : 'ПИТОМЕЦ: нет. Ослабь монстра и нажми T рядом с ним');
    if (p) {
      const K = KITS[p.kind], mark = lvl => (p.lvl >= lvl ? '✔' : '·');
      out.push(`  ✔ Связь (растёт с уровнем): ${gifts(bondOf(p))}`, `  ${mark(PETS.belt)} ур. ${PETS.belt}: Дар — ${gifts(K.belt)}`);
      for (const s of K.skills) out.push(`  ${mark(s.lvl)} ур. ${s.lvl}: ${s.name} — ${skillText(s)}`);
    }
    return out.join('\n');
  }

  /** @param {import('../shared/sim.js').Sim} sim  @param {boolean} bag  the list of her things is open */
  update(sim, dt, bag = false) {
    const inCar = sim.hero.inCar, h = sim.hero, el = this.el;
    const tame = sim.pet.tameable();
    this.show(el.hint, tame ? `T — приручить: ${SPECIES[tame.kind].name} (шанс ${pct(sim.pet.chance(tame))})` : HINTS[sim.canUse()] || '');
    // (its speed over the ground, not along its nose: sliding sideways it is still fast)
    this.show(el.kmh, inCar ? String(Math.round(Math.hypot(sim.car.vx, sim.car.vz) * 3.6)) : '0');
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
    this.show(el.dead, h.dead ? `Ты пала. Возрождение у порталов через ${Math.ceil(h.dead)} с` : '');
    // her mana; her spells and her dash: the s until each is ready again, or that the mana is short
    this.fill(el.mpFill, h.mp / (MANA.max + sim.loot.bonus.mp));
    const ready = (key, name, cd, mp) => `${key} ${name}${cd > 0 ? ' ' + cd.toFixed(cd < 10 ? 1 : 0) : mp > h.mp ? ' (мана)' : ''}`;
    // (her class's spells by their keys, then the dash, then her class: C changes it)
    const name = k => (k === 'quiver' ? `${SPELL_NAMES[k]}: ${QUIVER[ARCHER.quiver.kinds[h.quiver]]}` : SPELL_NAMES[k]);
    const spells = CLASSES[h.cls].spells.map((k, i) => ready(KEY_NAMES[i], name(k), h.cds[k], spellOf(k).mp || 0));
    this.show(el.spells, inCar || h.dead ? '' : [...spells, ready('Q', 'Рывок', h.dashCd, 0), `C ${CLASSES[h.cls].name}`].join('  ·  '));
    const red = (h.hurt / FIGHT.flash).toFixed(1);
    if (this.shown.get(el.hurt) !== red) (this.shown.set(el.hurt, red), (el.hurt.style.opacity = red));
    // her pet
    const p = sim.pet.it;
    this.show(el.pet, !p ? '' : `${SPECIES[p.kind].name} · ур. ${p.lvl} · ${p.down ? `повержен, встанет через ${Math.ceil(p.down)} с` : `${Math.ceil(p.hp)}/${p.max}`}${p.lvl < PET.maxLvl ? ` · опыт ${p.xp}/${xpFor(p.lvl)}` : ''}${p.post ? ' · держит место' : p.sent ? ' · атакует по приказу' : ''}`);
    // the invasion's leader
    const R = sim.raid.on;
    el.boss.hidden = !R;
    if (R) {
      this.fill(el.bossFill, R.boss.hp / R.boss.max);
      this.show(el.bossText, `Главарь: ${SPECIES[R.boss.kind].name} [${R.boss.tier}] · ${Math.ceil(R.boss.hp)} / ${R.boss.max} · ${R.boss.open > 0 ? `ОГЛУШЁН ${Math.ceil(R.boss.open)} с` : `защита ${Math.ceil(R.boss.guard)}/${RAID.guard.max}`} · уйдёт через ${Math.ceil(R.left)} с`);
    }
    // the creature nearest to her
    let foe = null, fd = FOE_NEAR;
    for (const m of sim.monsters.near) {
      const d = Math.hypot(m.x - h.x, m.z - h.z) - m.r;
      if (!m.dead && !m.gone && d < fd) (fd = d), (foe = m);
    }
    this.show(el.foe, foe ? `${foe.boss ? 'Главарь: ' : ''}${SPECIES[foe.kind].name} [${foe.tier}] · ${Math.ceil(foe.hp)}/${foe.max}${!foe.boss && foe.hp <= foe.max * PET.tameAt ? (foe.tried ? ' · приручить не вышло' : ' · можно приручить') : ''}${Object.keys(foe.ail).filter(k => foe.ail[k] > 0).map(k => ' · ' + AILING[k]).join('')}` : '');
    this.feed(sim, dt);
    this.show(el.bag, bag ? this.bag(sim) : '');

    this.frames++;
    this.time += dt;
    if (this.time >= FPS_EVERY) {
      this.show(el.fps, `${Math.round(this.frames / this.time)} FPS`);
      this.frames = this.time = 0;
    }
  }
}
