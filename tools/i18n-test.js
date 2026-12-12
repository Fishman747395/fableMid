// The game in English, run in Node with no browser:  node tools/i18n-test.js
// The page turns its Russian into English with client/i18n.js (GTA MID's) and its dictionary: GTA MID's words
// (client/i18n-en.js) and this game's own (client/i18n-fable.js). Here every Russian string of this game's files
// (its code read as code: no comment counts) and the lines the HUD makes of them (the news, the bag, the bar, the
// creature by her) come out of t() with no Russian letter left in English, and as they are in Russian.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as espree from 'espree';
import { TPL } from '../client/i18n-fable.js'; // (before i18n.js builds its tables, as in the page: client/main.js)
import { Hud } from '../client/hud.js';
import { bagPage, cardsPage, bookPage } from '../client/inventory.js';
import { CLASSES, CLASS_KEYS, ARCHER } from '../shared/config/classes.js';
import { SPECIES, SLOTS, AFFIX } from '../shared/config/bestiary.js';
import { KITS } from '../shared/config/pets.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CY = /[А-Яа-яЁё]/;
// one i18n.js for each language (the language is read once, when the module is evaluated)
process.env.I18N_LANG = 'en';
const { t: en } = await import('../client/i18n.js?en');
process.env.I18N_LANG = 'ru';
const { t: ru } = await import('../client/i18n.js?ru');

// ---------- the Russian strings of this game's files
// (the client's files but the dictionaries; the shared files of this game's Sim and its numbers; the old game's config
// files are not read: heroes.js, items.js, monsters.js... wait for their systems' rewrite and are not shown)
const SKIP_FILES = new Set(['client/i18n.js', 'client/i18n-en.js', 'client/i18n-fable.js']);
const OWN_CONFIG = ['shared/config/core.js', 'shared/config/classes.js', 'shared/config/bestiary.js', 'shared/config/pets.js', 'shared/config/vehicles.js', 'shared/config/dungeon.js'];
const jsFiles = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(f => (f.isDirectory() ? jsFiles(d + '/' + f.name) : f.name.endsWith('.js') ? [d + '/' + f.name] : []));
const FILES = [...jsFiles('client'), ...fs.readdirSync(path.join(ROOT, 'shared')).filter(f => f.endsWith('.js')).map(f => 'shared/' + f), ...jsFiles('shared/core'), ...OWN_CONFIG].filter(f => !SKIP_FILES.has(f));

const walk = (n, fn, up = []) => {
  if (!n || typeof n.type !== 'string') return;
  fn(n, up);
  for (const k of Object.keys(n)) {
    const v = n[k];
    for (const c of Array.isArray(v) ? v : [v]) if (c && typeof c.type === 'string') walk(c, fn, [...up, { node: n, key: k }]);
  }
};
const calleeName = call => {
  const c = call.callee.type === 'ChainExpression' ? call.callee.expression : call.callee;
  return c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' && !c.computed ? (c.object.type === 'MemberExpression' && !c.object.computed ? c.object.property.name + '.' : c.object.type === 'Identifier' ? c.object.name + '.' : '') + c.property.name : '';
};
const inCall = (up, name) => up.some(({ node }) => node.type === 'CallExpression' && calleeName(node) === name);
// What is not for the screen: the F8 log's notes (the developer's log stays Russian: REC.note, and in client/rec.js
// all but its notes on the screen, toast()); a thing's property «of» (силы, быка…) is shown only after a thing's name,
// and so it is tried there (the bag below)
const notShown = (file, up) =>
  inCall(up, 'REC.note') || (file === 'client/rec.js' && !inCall(up, 'toast')) || (file === 'shared/config/bestiary.js' && up.some(({ node, key }) => node.type === 'Property' && key === 'value' && node.key.name === 'of'));
// a piece the page shows: the text between tags ({0}, {1}…: what the code puts in)
const pieces = s =>
  s
    .split(/<[^>]*>/)
    .map(p => p.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"'))
    .filter(p => CY.test(p));

// A string is tried as the page shows it: one put together of pieces (a template, a «+», a choice «a ? 'x' : 'y'»)
// is tried whole, in each of its forms, its other holes a number; its pieces are not tried alone.
const MOST = 256; // forms of one string at most
const forms = n => {
  const cross = (a, b) => a.flatMap(x => b.map(y => x + y)).slice(0, MOST);
  if (n.type === 'Literal') return [typeof n.value === 'string' ? n.value : '7'];
  if (n.type === 'TemplateLiteral') return n.quasis.reduce((acc, q, i) => (i < n.expressions.length ? cross(cross(acc, [q.value.cooked]), forms(n.expressions[i])) : cross(acc, [q.value.cooked])), ['']);
  if (n.type === 'ConditionalExpression') return [...forms(n.consequent), ...forms(n.alternate)];
  if (n.type === 'LogicalExpression') return n.operator === '&&' ? [...forms(n.right), ''] : [...forms(n.left), ...forms(n.right)];
  if (n.type === 'BinaryExpression' && n.operator === '+') return cross(forms(n.left), forms(n.right));
  if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.property.name === 'join') return ['']; // (a list put in: it may be empty)
  return ['7'];
};
const SPLICE = new Set(['ConditionalExpression', 'LogicalExpression']);
// a piece of a bigger string (inside a template's hole, or a «+»: through any choices), tried with it
const isPiece = up => {
  for (let i = up.length - 1; i >= 0; i--) {
    const { node, key } = up[i];
    if (node.type === 'TemplateLiteral' || (node.type === 'BinaryExpression' && node.operator === '+')) return true;
    if (!SPLICE.has(node.type) || key === 'test' || (node.type === 'LogicalExpression' && node.operator === '&&' && key === 'left')) return false;
  }
  return false;
};

/** Every Russian string of the game's files: [file:line, the string as shown, numbers in its holes]. */
function gather() {
  const out = [];
  for (const file of FILES) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    if (!CY.test(src)) continue;
    let ast;
    try {
      ast = espree.parse(src, { ecmaVersion: 'latest', sourceType: 'module', loc: true });
    } catch {
      ast = espree.parse(src, { ecmaVersion: 'latest', sourceType: 'script', loc: true }); // (client/rec.js: a plain script)
    }
    walk(ast, (n, up) => {
      if (!((n.type === 'Literal' && typeof n.value === 'string') || n.type === 'TemplateLiteral' || (n.type === 'BinaryExpression' && n.operator === '+'))) return;
      if (isPiece(up)) return;
      const last = up.at(-1);
      if (last && last.node.type === 'Property' && last.key === 'key' && !last.node.computed) return; // (a key of an object: a name in the code)
      if (notShown(file, up)) return;
      for (const s of new Set(forms(n))) for (const p of pieces(s)) out.push([`${file}:${n.loc.start.line}`, p]);
    });
  }
  // the page itself: its text, its titles
  const html = fs
    .readFileSync(path.join(ROOT, 'index.html'), 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(style|script)[\s\S]*?<\/\1>/g, '');
  for (const m of html.matchAll(/\s(?:title|placeholder|alt|aria-label)="([^"]*)"/g)) if (CY.test(m[1])) out.push(['index.html', m[1]]);
  for (const p of pieces(html)) out.push(['index.html', p]);
  return out;
}

// ---------- the lines the HUD makes (client/hud.js), on a page and a game of the test's own
const els = new Map();
const el = () => ({ hidden: false, textContent: '', style: {}, rows: [], querySelector() { return (this.inner ||= el()); }, replaceChildren(...rows) { this.rows = rows; } });
globalThis.document = /** @type {any} */ ({ getElementById: id => els.get(id) || (els.set(id, el()), els.get(id)), createElement: () => el() });
globalThis.window = /** @type {any} */ ({});
const shown = () => [...els.values()].flatMap(e => [e.textContent, e.inner && e.inner.textContent, ...e.rows.map(r => r.textContent)]).filter(s => s && CY.test(s));
const kinds = Object.keys(SPECIES);
const item = (slot, tier, af) => ({ slot, tier, lv: 40, v: SLOTS[slot].v[tier], af: af.map(k => ({ k, v: 0.07 })) });
/** A game as the HUD reads it: her of a class, things on her, a pet, an invasion's leader, a creature by her. */
function game(cls, o = {}) {
  const near = { id: 1, kind: 'orc', tier: 'D', lv: 12, lvl: 31, x: 2, z: 0, r: 0.5, hp: 30, max: 220, ail: { stun: 1, burn: 2, seed: 1, taunt: 1 }, marks: 3, boss: !!o.boss };
  return {
    hero: { inCar: !!o.inCar, hp: 80, mp: 1, dead: o.dead ? 4.2 : 0, cls, cds: Object.fromEntries(CLASSES[cls].spells.map((k, i) => [k, i % 2 ? 2.5 : 0])), dashCd: 1.2, rollCd: 0, unseen: 3, venom: 4, hurt: 0, quiver: o.quiver || 0, x: 0, z: 0, lvl: 2, xp: 10, spec: cls === 'archer' ? (o.quiver ? 'tracker' : 'sniper') : '', rally: 2 },
    levels: !!o.levels,
    car: { vx: 10, vz: 0 },
    police: { stars: 2, news: { kind: o.news || 'wanted' } },
    loot: { hpMax: 200, mpMax: 100, bonus: { mp: 0, tame: 0 }, bag: o.bare ? [] : [item(0, 5, ['dmK', 'ls']), item(3, 2, [])], worn: SLOTS.map((_, i) => (o.bare ? null : item(i, 1 + (i % 5), Object.keys(AFFIX).slice(0, i % 3)))), cards: o.bare ? {} : { wolf: 3, dragon: 1 } },
    pet: { tameable: () => (o.tame ? near : null), chance: () => 0.4, cast: o.cast ? { m: near, t: 1.3 } : null, mark: o.mark ? near : null, it: { kind: o.pet || 'wolf', lvl: o.lvl || 5, hp: 50, max: 90, xp: 3, down: o.down ? 3 : 0, post: o.post ? { x: 0, z: 0 } : null, sent: o.post ? null : near } },
    canUse: () => (o.inCar ? 'exit' : 'enter'),
    drops: { near: () => (o.drop ? { what: 'item', tier: 4, item: item(0, 4, ['dmK']) } : null) },
    book: { kinds: { wolf: [5, 3, 1], orc: [2, 0, 0] } },
    healer: { wards: [{ who: 'hero', hp: 40, left: 5 }, { who: 'pet', hp: 20, left: 5 }], renews: [{ who: 'hero', left: 4 }, { who: 'pet', left: 4 }], haven: { t: 1 } },
    warlock: { curses: [{}], leech: { bites: 3 }, rune: { t: 2 }, on: () => [{ sort: 'agony' }, { sort: 'plague' }], left: () => 4 },
    garage: { ready: o.online ? 100 : 0 },
    tick: 0,
    raid: { on: { boss: { kind: 'dragon', tier: 'S', hp: 5000, max: 6500, open: o.open ? 2 : 0, guard: 12 }, left: 80 } },
    assassin: { doom: { id: 1, left: 6 } },
    monsters: { near: [o.player ? { ...near, player: true, name: 'Ann' } : near], ...(o.pvp ? { pvp: o.pvp } : {}) }, // (pvp: online, rivals.js)
    events: [],
    told: 0,
  };
}
// a sample of every event the HUD has words for (hud.js SAY: its keys are read from the file, so a new one needs one here)
const PETS_SKILLS = Object.values(KITS).flatMap(K => K.skills.map(s => s.name));
const EVENTS = {
  salvaged: [{ things: 3, cubes: [2, 1, 0, 0, 0] }, { things: 1, cubes: [0, 0, 2, 0, 0] }], wayFound: [{ name: 'Зимовье' }], wayTook: [{ name: 'Город Надежды' }],
  died: [{}], lvlUp: [{ lvl: 3, rank: '', tier: '', spells: ['storm'] }, { lvl: 15, rank: '', tier: 'C', spells: [] }, { lvl: 22, rank: 'C', tier: '', spells: ['trap', 'leap'] }], lvlSet: [{ lvl: 60, was: 1 }],
  xpLost: [{ xp: 120 }], away: [{ secs: 11530, up: 2, lvl: 14, kills: 412 }, { secs: 300, up: 0, lvl: 9, kills: 7 }], spellLocked: [{ spell: 'trap', lvl: 10 }, { spell: 'storm', lvl: 3 }], specReady: [{ cls: 'archer' }], spec: [{ spec: 'tracker', spell: 'pack' }, { spec: 'sniper', spell: 'heart' }], noPet: [{}], rally: [{ secs: 8 }], joined: [{ name: 'Ann' }], left: [{ name: 'Ann' }], slew: [{ name: 'Ann' }], felled: kinds.map(k => ({ name: SPECIES[k].name })), slainBy: [{ name: 'Ann' }], pvpOn: [{}], pvpLeaving: [{ s: 10 }], pvpStays: [{}], pvpOff: [{}],  dunIn: [{ name: 'Казематы крепости', sub: 'ур. 1–22' }, { name: 'Трон тирана', sub: 'ур. 90–100' }], dunOut: [{ name: 'Янтарный лабиринт' }], dunPad: [{ name: 'Дальше' }, { name: 'Назад' }, { name: 'К последнему залу' }],
  dunLocked: [{ name: 'Затопленные копи', lv: 22 }], wayShut: [{ name: 'Портал в Варшаву' }], mapWay: [{ name: 'Портал в Минск' }, { name: 'Портал в Город Надежды' }], shopIn: [{ name: 'Rzabka' }], stationIn: [{ name: 'Warszawa Centralna' }], platforms: [{}], metroCome: [{ to: 'Centrum', line: 'M1' }], sealShut: [{ name: 'Хрустальные пещеры' }], sealOpen: [{ name: 'Пепельные курганы' }], sealBack: [{ name: 'Казематы крепости' }],
  ride: [{}], rideWait: [{ s: 3 }], rideNoRoom: [{}], loaded: [{ things: 4, cards: 2, pet: '', lvl: 0 }, { things: 4, cards: 2, pet: 'Цербер', lvl: 42 }], rose: [{ place: 'Минск' }, { place: 'Варшава' }],
  tameNone: [{}], tameNoCard: [{ name: 'Синий огонёк' }], tameMarked: [{ name: 'Волк' }], tameOnline: [{}], tameCast: [{ name: 'Тёмный кошмар', s: 3 }], tameBroke: [{ name: 'Орк' }], tameMark: [{ name: 'Дракон', chance: 0.02 }], tameLost: [{ name: 'Кентавр' }], noMana: [{}], noFoe: [{}], class: CLASS_KEYS.map(cls => ({ cls })), noSwap: [{}], noClass: [{}], quiver: ARCHER.quiver.kinds.map(el => ({ el })),
  stealth: [{}], smoke: [{}], venom: [{}], doom: [{ name: 'Орк' }], doomEnd: [{ dmg: 120 }], noAim: [{}], noCalm: [{ secs: 2 }], noMarks: [{}], whole: [{}], noFallen: [{}],
  renew: [{ who: 'hero' }, { who: 'pet' }], ward: [{ who: 'hero' }, { who: 'pet' }], wardEnd: [{ who: 'hero', broke: true }, { who: 'pet', broke: false }], purge: [{ foes: 3 }, { foes: 0 }],
  raised: [{ name: 'Волк' }], haven: [{}], kept: [{ who: 'hero' }, { who: 'pet' }], agony: [{ name: 'Йети' }], plague: [{ name: 'Нага' }], plagueOn: [{ name: 'Тиран смерти' }], leech: [{ name: 'Джинн' }],
  rune: [{}], runeBurst: [{ foes: 2 }], sleep: [{ name: 'Синий огонёк' }], stands: [{}], tap: [{ hp: 30, mana: 20 }], noBlood: [{}], fullMana: [{}], reap: [{ foes: 2, dmg: 300, hp: 40 }], noCurse: [{}],
  howl: [{ name: 'Волк' }], raidOpen: [{}], raidStage: [{ stage: 2 }], tameFail: [{ name: 'Единорог', left: 0 }, { name: 'Нага', left: 3 }], tamed: [{ name: 'Тёмный кошмар' }, { name: 'Огромный волк', pet: 'Волк' }], petLvl: [{ lvl: 7 }], petGrew: [{ name: 'Большой волк', form: 2 }, { name: 'Малая нага', form: 1 }, { name: 'Молодой тиран смерти', form: 2 }], petSkill: PETS_SKILLS.map(name => ({ name })),
  petBelt: [{}], petSaved: [{ name: 'Свет воскрешения' }], petDown: [{}], petAttack: [{ name: 'Красный огонёк' }], petGo: [{}],
  fieldBoss: [{ land: 'meadows', sup: false, beast: 'wolf', sort: '' }, { land: 'tundra', sup: false, beast: 'wolf', sort: 'ice' }, { land: 'woods', sup: false, beast: 'centaur', sort: 'f1' }], fieldBossFell: [{ land: 'heart', sup: true, beast: 'dragon', sort: '' }, { land: 'swamps', sup: false, beast: 'naga', sort: '' }],
  graves: [{}],
  raid: [{ city: 'Минск', name: 'Дракон' }, { city: 'Мид-Сити', name: 'Ангел' }], raidWon: [{ city: 'Варшава', name: 'Дракон' }], raidGone: [{ city: 'Песковегас', name: 'Кентавр' }], road: ['begin', 'won'].flatMap(what => ['wreck', 'ambush', 'wounded'].map(of => ({ what, of }))), dailyNo: [{ why: 'tried' }, { why: 'level' }, { why: 'gear' }, { why: 'far' }], dailyStart: [{ name: 'Ледяной Йети', left: 180 }], dailyWon: [{ name: 'Королева наг', points: 8, all: 12 }], dailyLost: [{ name: 'Кошмар без сна', time: false }, { name: 'Страж трёх врат', time: true }], card: [{ name: 'Цербер', tier: 'A', has: 2 }, { name: 'Волк', tier: 'D', has: 14 }],
  lies: [{ name: 'Клык феникса силы', tier: 4 }], got: [{ name: 'Кожаный шлем', tier: 1, worn: true }, { name: 'Латы быка', tier: 3, worn: false }], wore: [{ name: 'Кольцо королей', tier: 5 }], bagFull: [{}],
  cube: [{ tier: 3, has: 4 }], enchanted: [{ tier: 3, en: 5, slot: 0 }], enchantFail: [{ tier: 2, en: 4, slot: 0 }],
  item: SLOTS.flatMap((S, slot) => [1, 2, 3, 4, 5].flatMap(tier => [null, ...Object.keys(AFFIX)].map(k => ({ name: S.names[tier] + (k ? ' ' + AFFIX[k].of : ''), tier, worn: tier % 2 === 1 })))),
};
// lines the other modules make that are not tried by the HUD here (online.js and rec.js need a browser), as they are made
const MADE = [
  'Онлайн: 1 игрок · пинг 40 мс', 'Онлайн: 3 игрока · пинг 40 мс', 'Онлайн: 12 игроков · пинг 140 мс', 'Ann · ур. 7 · повержен(а)', 'Ann · ур. 7 · неуязвим(а) 3 с', 'Ann · ур. 7', '⚔ Ann · ур. 7', 'PvP есть только в онлайне', 'Ур. 14', '+36 опыта',
  'онлайн · ws://127.0.0.1 · пинг 40 мс · снимков 20/с · поправок 3/с (наиб. 0.12 м) · ввод в очереди 2 · ↓1.2 ↑0.4 КБ/с · игроков 3 · существ 40',
  '● Запись сохранена: видео + лог (12 с) → «Загрузки»', '● Запись сохранена: видео + лог (12 с) → videos\\gtamidfable-rec-1', '● Лог сохранён (видео выключено, F9) → «Загрузки»', 'Запись не сохранилась: NotAllowedError',
];
/** Every line the HUD shows in the games above, every news line, the bag of every pet. */
function made() {
  const out = [...MADE], hud = new Hud(), sayKeys = sayKinds();
  for (const kind of sayKeys) assert.ok(EVENTS[kind], `hud.js SAY has «${kind}», the test has no sample of it: add one to EVENTS`);
  const games = [
    ...CLASS_KEYS.map(cls => game(cls)),
    ...ARCHER.quiver.kinds.map((_, quiver) => game('archer', { quiver })),
    game('blade', { inCar: true, news: 'lost', open: true, tame: true, post: true }),
    game('healer', { dead: true, news: 'busted', down: true, boss: true, bare: true }),
    game('assassin', { cast: true }), // (the taming cast: its bar)
    game('archer', { mark: true, tame: true }), // (the creature that bears her mark: the hint and its line)
    game('blade', { drop: true }), // (a thing on the ground by her: F picks it up)
    game('warlock', { online: true, player: true, lvl: 100, pet: 'dragon' }),
    ...[{ on: false, off: 0 }, { on: true, off: 0 }, { on: true, off: 300 }].map(pvp => game('archer', { online: true, pvp })), // (her PvP line: off, on, going off)
    ...CLASS_KEYS.map(cls => game(cls, { levels: true })), // (her spells' line with those her level has not opened)
  ];
  let n = 0;
  for (const sim of games) {
    hud.update(/** @type {any} */ (sim), 0.016, true);
    out.push(...shown());
  }
  // the news, a few at a time (the feed shows the last lines only)
  const all = Object.entries(EVENTS).flatMap(([kind, list]) => list.map(e => ({ ...e, kind })));
  for (let i = 0; i < all.length; i += 4) {
    const sim = game('blade');
    sim.events = all.slice(i, i + 4).map(e => ({ ...e, n: ++n }));
    hud.seen = n - sim.events.length;
    hud.lines = [];
    hud.feed(/** @type {any} */ (sim), 0.016);
    out.push(...els.get('feed').rows.map(r => r.textContent));
  }
  // the bag's window (client/inventory.js): her things and the card of each (in her bag: against what she wears), her
  // cards and every kind of pet at its last level, the bestiary; and with nothing in it
  const piecesOf = html => html.split(/<[^>]*>/).filter(p => CY.test(p));
  for (const bare of [false, true]) {
    const sim = /** @type {any} */ (game('blade', { bare }));
    sim.pet.it = bare ? null : sim.pet.it;
    for (const r of [null, { at: 'bag', i: 0 }, { at: 'bag', i: 1 }, { at: 'worn', i: 2 }]) out.push(...piecesOf(bagPage(sim, r, r)));
    out.push(...piecesOf(cardsPage(sim, hud.petLines(sim))), ...piecesOf(bookPage(sim)));
  }
  for (const kind of Object.keys(KITS)) out.push(...hud.petLines(/** @type {any} */ (game('blade', { pet: kind, lvl: 100 }))));
  return [...new Set(out)];
}
// the kinds of hud.js SAY, read from the file
function sayKinds() {
  const ast = espree.parse(fs.readFileSync(path.join(ROOT, 'client/hud.js'), 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' });
  for (const n of ast.body) for (const d of n.type === 'VariableDeclaration' ? n.declarations : []) if (d.id.name === 'SAY') return d.init.properties.map(p => p.key.name);
  throw new Error('hud.js has no SAY');
}

// ---------- the checks
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const english = (list, what) => {
  const left = list.filter(([, s]) => CY.test(en(s)));
  // (of a text of several lines, the lines that stay Russian)
  const bad = s => s.split('\n').filter(l => CY.test(en(l))).map(l => `«${l.trim()}» → «${en(l).trim()}»`);
  assert.equal(left.length, 0, `${left.length} of ${list.length} ${what} stay Russian in English:\n` + left.slice(0, 40).map(([at, s]) => `  ${at}  ${bad(s).join('\n    ')}`).join('\n'));
};

test('the dictionary is GTA MID\'s with this game\'s words added; no template of this game has two holes side by side', async () => {
  const { default: EN } = await import('../client/i18n-en.js');
  assert.ok(Object.keys(EN.exact).length > 1500 && EN.exact['Клинок'] === 'Blade' && EN.exact['Дракон'] === 'Dragon', 'this game\'s words are not in the dictionary, or GTA MID\'s are lost');
  // («{0}{1}»: i18n.js cannot tell where one ends, and glues them into one)
  assert.deepEqual(TPL.filter(([r, e]) => /\}\{/.test(r) || /\}\{/.test(e)), [], 'a template of this game with two holes side by side');
  for (const [r, e] of TPL) assert.equal([...r.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(), [...e.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(), `the holes of «${r}» and of its English differ`);
});

test('client/main.js imports the words of this game first, before anything that reaches client/i18n.js', () => {
  const first = fs.readFileSync(path.join(ROOT, 'client/main.js'), 'utf8').match(/^import\s.*$/m);
  assert.ok(first && /['"]\.\/i18n-fable\.js['"]/.test(first[0]), `the first import of client/main.js is not ./i18n-fable.js: ${first && first[0]}`);
});

test('every Russian string of the game\'s own files comes out of t() in English', () => {
  const list = gather();
  assert.ok(list.length > 400, `only ${list.length} strings found: the gathering is broken`);
  english(list, 'strings');
});

test('every line the HUD makes (the news, the bar, her pet, the leader, the creature by her, the bag) comes out of t() in English', () => {
  const list = made().map(s => ['hud', s]);
  assert.ok(list.length > 300, `only ${list.length} lines made: the HUD of the test is broken`);
  english(list, 'lines');
});

test('in Russian, t() gives every one of them back as it is', () => {
  for (const [at, s] of [...gather(), ...made().map(s => ['hud', s])]) assert.equal(ru(s), s, `${at}: Russian is changed`);
});

let failed = 0;
const only = process.argv[2];
for (const { name, fn } of tests) {
  if (only && !name.includes(only)) continue;
  try {
    await fn();
    console.log('ok   ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL ' + name + '\n     ' + String(e.message).replace(/\n/g, '\n     '));
  }
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
