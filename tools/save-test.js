// The checks of her game kept between visits, run in Node with no browser:  node tools/save-test.js
// The record (shared/save.js): what is written comes back as it was; a record that is not one is refused whole.
// The page's keeper (client/save.js), on a store of the test's own in place of the browser's.
import assert from 'node:assert/strict';
import { SLOTS, PET } from '../shared/config/bestiary.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { SAVE_V, saveOf, readSave, loadSave } from '../shared/save.js';
import { startOf } from '../shared/map.js';
import { stonesOf } from '../shared/waystones.js';
import { setClass } from '../shared/classes.js';
import { CLASSES, CLASS_KEYS } from '../shared/config/classes.js';
import { Saver } from '../client/save.js';
import { setLevel, need } from '../shared/progress.js';
import { W, test, play, until, flat, alone, stand, petOf, beast, input, X0, Z0, run } from './lib/isle.js';

const KEY = 'gtamidfable.save';
const copy = x => JSON.parse(JSON.stringify(x)); // (as the browser keeps it: text, read again)
/** A game with things on her, cards and a pet that has learnt something. */
function rich() {
  const sim = alone(), L = sim.loot;
  stand(sim, X0, Z0);
  for (let i = 0; i < 40; i++) L.take(L.roll(1 + (i % 5), 5 + i * 2));
  L.cards = { wolf: 3, dragon: 1 };
  L.pity = 0.04;
  petOf(sim, 'cerberus', 42).xp = 17;
  return sim;
}
/** A store like the browser's, that counts what is written to it. */
function store(first = {}) {
  const kept = new Map(Object.entries(first)), s = { kept, writes: 0, getItem: k => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => (s.writes++, void kept.set(k, String(v))) };
  return s;
}

test('her things, her cards and her pet come back in a new game as they were; she is whole, in the place her record kept', () => {
  const a = rich(), record = copy(saveOf(a)), b = alone(), at = W.sites.find(s => s.key === record.at).rise;
  assert.ok(record.v === SAVE_V && record.worn.filter(Boolean).length >= 5 && record.pet.lvl === 42, 'the game of this test has too little to keep');
  assert.ok(loadSave(b, record), 'the record the game wrote is refused');
  assert.deepEqual(b.loot.worn, a.loot.worn);
  assert.deepEqual(b.loot.cards, { wolf: 3, dragon: 1 });
  assert.deepEqual(b.loot.bonus, a.loot.bonus, 'what her things give her is not summed again');
  assert.ok(b.loot.pity === 0.04 && b.hero.hp === b.loot.hpMax && b.loot.hpMax === a.loot.hpMax && b.hero.fast === a.hero.fast);
  const p = b.pet.it, was = a.pet.it;
  assert.ok(p && p.kind === 'cerberus' && p.lvl === 42 && p.xp === 17 && p.max === was.max && p.dmg === was.dmg && p.hp === p.max, 'her pet is not what it was');
  assert.ok(flat(p, b.hero) < 5 && flat(p, b.hero) > p.r && flat(b.hero, at) < 3, 'her pet is not by her, or she is not in the place her record kept');
  // (not behind her: there it stands between her and the camera)
  assert.ok((p.x - b.hero.x) * Math.sin(b.hero.yaw) + (p.z - b.hero.z) * Math.cos(b.hero.yaw) > -1, 'her pet stands behind her, before the camera');
  const e = b.events.at(-1);
  assert.ok(e.kind === 'loaded' && e.things === record.worn.filter(Boolean).length && e.cards === 2 && e.pet === 'Цербер' && e.lvl === 42);
  assert.deepEqual(copy(saveOf(b)), record, 'written again, the record is another');
  play(b, 2); // (and the game goes on with it)
  assert.ok(Number.isFinite(b.hero.hp + b.pet.it.x + b.pet.it.hp));

  const bare = alone(), none = alone();
  assert.ok(loadSave(none, copy(saveOf(bare))) && !none.pet.it && none.loot.worn.every(it => it === null), 'a game with nothing in it is not kept as one');
});

test('every thing the game can drop is a thing the record takes', () => {
  const sim = alone(), L = sim.loot;
  for (let i = 0; i < 3000; i++) {
    const it = L.roll(1 + (i % 5), 1 + (i % 100));
    L.worn[it.slot] = it;
    assert.ok(readSave(copy(saveOf(sim))), `a thing the game made is refused: ${JSON.stringify(it)}`);
  }
});

test('a record that is not one is refused whole and the game is untouched; what the game does not know is left out', () => {
  const good = copy(saveOf(rich())), slot = good.worn.findIndex(it => it && it.af.length);
  const broken = {
    'nothing': () => null, 'a word': () => 'save', 'a list': () => [], 'no form': r => delete r.v, 'a form of later': r => (r.v = SAVE_V + 1),
    'no cards': r => delete r.cards, 'cards in a list': r => (r.cards = [1]), 'a card of no kind': r => (r.cards.griffin = 1), 'a card of __proto__': r => Object.defineProperty(r.cards, '__proto__', { value: 1, enumerable: true }),
    'no cards of a kind': r => (r.cards.wolf = 0), 'half a card': r => (r.cards.wolf = 1.5), 'a card as a word': r => (r.cards.wolf = '3'),
    'too few slots': r => r.worn.pop(), 'a thing in another slot': r => (r.worn[slot].slot = (slot + 1) % SLOTS.length), 'a thing that is a word': r => (r.worn[slot] = 'blade'), 'a slot left out': r => delete r.worn[slot],
    'a tier of none': r => (r.worn[slot].tier = 6), 'a level of none': r => (r.worn[slot].lv = 0), 'a thing too good': r => (r.worn[slot].v = 1e9), 'a thing of no number': r => (r.worn[slot].v = null),
    'a property of no kind': r => (r.worn[slot].af[0].k = 'luck'), 'a property too good': r => (r.worn[slot].af[0].v = 1e6), 'a negative property': r => (r.worn[slot].af[0].v = -1),
    'more properties than its tier': r => (r.worn[slot].af = Array(6).fill(r.worn[slot].af[0])), 'properties not in a list': r => (r.worn[slot].af = {}),
    'pity under none': r => (r.pity = -1), 'pity as a word': r => (r.pity = '0'), 'no word of a pet': r => delete r.pet, 'a pet of no kind': r => (r.pet.kind = 'griffin'),
    'a pet over its last level': r => (r.pet.lvl = PET.maxLvl + 1), 'half a level': r => (r.pet.lvl = 1.5), 'learning under none': r => (r.pet.xp = -1), 'a pet that is a word': r => (r.pet = 'wolf'),
    'a class of none': r => (r.cls = 'mage'), 'a class that is a number': r => (r.cls = 1), 'a class of __proto__': r => (r.cls = '__proto__'),
  };
  for (const [name, spoil] of Object.entries(broken)) {
    const r = copy(good), out = spoil(r), sim = rich(), before = copy(saveOf(sim)), told = sim.told;
    assert.equal(loadSave(sim, out === null || typeof out === 'string' || Array.isArray(out) ? out : r), false, `a broken record is taken: ${name}`);
    assert.deepEqual(copy(saveOf(sim)), before, `a refused record changed the game: ${name}`);
    assert.equal(sim.told, told, `a refused record is told of: ${name}`);
  }
  const more = copy(good), sim = alone();
  Object.assign(more, { gold: 1e9 }), (more.worn[slot].curse = true), (more.pet.hp = -5);
  assert.ok(loadSave(sim, more), 'a record with words the game does not know is refused');
  assert.deepEqual(copy(saveOf(sim)), good, 'words the game does not know came into it');
});

test('the page keeps the record: read at the start, written only when it has changed, a broken one put aside, a browser that keeps nothing borne', () => {
  // nothing kept yet: she plays, and what she has is written, once
  const s = store(), a = rich(), first = new Saver(a, s);
  assert.equal(first.load(), 'none');
  first.update(1);
  assert.equal(s.writes, 0, 'written before its time');
  first.update(5);
  first.update(5);
  first.flush();
  assert.ok(s.writes === 1 && readSave(JSON.parse(s.kept.get(KEY))), 'what she has is not written, or written again unchanged');
  a.loot.cards.orc = 1;
  first.update(5);
  assert.ok(s.writes === 2 && JSON.parse(s.kept.get(KEY)).cards.orc === 1, 'a new card is not written');

  // the next visit: it is all there, and nothing is written until something changes
  const b = alone(), second = new Saver(b, s);
  assert.equal(second.load(), 'loaded');
  assert.ok(b.pet.it && b.pet.it.lvl === 42 && b.loot.cards.orc === 1);
  second.flush();
  assert.equal(s.writes, 2, 'read, the record is written again at once');

  // a record that cannot be read: put aside, the game begins anew and is kept from now on
  for (const raw of ['{"v":1,"cards', JSON.stringify({ v: SAVE_V + 1, later: true })]) {
    const bad = store({ [KEY]: raw }), c = alone(), third = new Saver(c, bad);
    assert.equal(third.load(), 'bad');
    assert.ok(bad.kept.get(KEY + '.bad') === raw && !c.pet.it, 'the record that could not be read is lost');
    third.flush();
    assert.ok(readSave(JSON.parse(bad.kept.get(KEY))) && bad.kept.get(KEY + '.bad') === raw);
  }

  // a browser that keeps nothing: she plays on
  const deaf = { getItem: () => { throw new Error('no store'); }, setItem: () => { throw new Error('no store'); } }, d = rich(), fourth = new Saver(d, deaf);
  assert.equal(fourth.load(), 'none');
  fourth.flush();
  fourth.update(60);
  assert.ok(d.pet.it && fourth.last === '');
});

test('her class is kept; a record written before there were classes is the blade\'s', () => {
  const a = rich();
  setClass(a, 'archer');
  const record = copy(saveOf(a)), b = alone();
  assert.ok(record.cls === 'archer' && loadSave(b, record), 'the archer\'s record is refused');
  assert.ok(b.hero.cls === 'archer' && 'aimed' in b.hero.cds && !('lunge' in b.hero.cds), 'she does not come back as the archer');
  delete record.cls;
  const c = alone();
  setClass(c, 'archer');
  assert.ok(loadSave(c, record) && c.hero.cls === 'blade' && 'lunge' in c.hero.cds, 'a record with no class in it is not the blade\'s');
});

test('every class comes back from its record, with its own spells; the assassin comes back seen, her daggers clean; the healer with no shield', () => {
  for (const cls of CLASS_KEYS) {
    const a = rich();
    setClass(a, cls);
    Object.assign(a.hero, { unseen: 5, venom: 5 }); // (what is of a fight is not kept)
    Object.assign(a.healer, { wards: [{ who: 'hero', hp: 50, max: 50, left: 5 }], renews: [{ who: 'hero', left: 5 }], haven: { x: 0, y: 0, z: 0, t: 0, kept: [] } });
    const record = copy(saveOf(a)), b = alone();
    assert.ok(record.cls === cls && !('unseen' in record) && !/wards|renews|haven/.test(JSON.stringify(record)) && loadSave(b, record), `the record of the class «${cls}» is refused, or keeps what is of a fight`);
    assert.ok(b.hero.cls === cls && Object.keys(b.hero.cds).join() === CLASSES[cls].spells.join() && b.hero.unseen === 0 && b.hero.venom === 0, `she does not come back as «${cls}»`);
    assert.ok(!b.healer.wards.length && !b.healer.renews.length && !b.healer.haven, `«${cls}» comes back with a healer's shield`);
  }
  assert.ok(CLASS_KEYS.includes('assassin') && CLASS_KEYS.includes('healer'), 'the assassin or the healer is not among the classes');
});

test('her level and experience come back, whole at her level; a record written before there were levels is of the first; a level the game could not have written spoils the record', () => {
  const a = rich();
  setLevel(a, 37);
  a.hero.xp = 1234;
  const record = copy(saveOf(a)), b = alone();
  assert.ok(record.lvl === 37 && record.xp === 1234 && loadSave(b, record), 'her level is not kept');
  assert.ok(b.hero.lvl === 37 && b.hero.xp === 1234 && b.loot.hpMax === a.loot.hpMax && b.hero.hp === b.loot.hpMax && b.hero.mp === b.loot.mpMax, 'she does not come back of her level, whole');
  assert.deepEqual(copy(saveOf(b)), record, 'written again, the record is another');
  // (a record of before the levels: SAVE_V is the same, the two words are not there)
  const old = copy(record);
  delete old.lvl;
  delete old.xp;
  const c = alone();
  setLevel(c, 9);
  assert.ok(loadSave(c, old) && c.hero.lvl === 1 && c.hero.xp === 0 && c.loot.worn.filter(Boolean).length >= 5, 'a record of before the levels does not load, of the first level, with her things');
  for (const bad of [{ lvl: 0 }, { lvl: 101 }, { lvl: 3.5 }, { lvl: '9' }, { xp: -1 }, { xp: need(37) + 1 }, { xp: 'a' }, { lvl: 37, xp: undefined }]) {
    const d = alone();
    assert.ok(!loadSave(d, { ...record, ...bad }) && d.hero.lvl === 1, `a record with ${JSON.stringify(bad)} was taken`);
  }
});

test('the world was made anew (plan v8): a record of the old island keeps no place of hers, so it loads as it was, her level and her things kept, and she comes into the world on Тихая Гавань\'s quay, on dry land; a place put into a record is left out', () => {
  // a record as the game wrote it on the old island: a heroine of level 23 with her things, her cards and her pet
  const a = rich();
  setLevel(a, 23);
  a.hero.xp = 321;
  Object.assign(a.hero, { x: 16000, z: 16400 }); // (where Порт Рассвет stood on the old island, 20 x 20 km: past this world's edge, in the sea)
  const record = copy(saveOf(a));
  for (const word of ['x', 'z', 'y', 'pos', 'place', 'map']) assert.ok(!(word in record), `the record keeps «${word}»: a place of hers`);
  delete record.at; // (the old island's records had no word of where she was: waystones.js came later)
  delete record.found;
  const b = new Sim(W);
  b.levels = true;
  assert.ok(loadSave(b, record), 'a record of the old island does not load');
  assert.ok(b.hero.lvl === 23 && b.hero.xp === 321 && b.loot.worn.filter(Boolean).length >= 5 && b.loot.cards.wolf === 3 && b.pet.it && b.pet.it.kind === 'cerberus', 'her level, her things, her cards or her pet did not come back');
  const S = startOf(W), h = b.hero;
  assert.ok(S.name === 'Тихая Гавань' && flat(h, S) < 1 && !W.seaAt(h.x, h.z) && W.waterAt(h.x, h.z) < W.groundAt(h.x, h.z) && Math.abs(h.x) < W.edge && Math.abs(h.z) < W.edge, `she comes into the world ${flat(h, S).toFixed(0)} m from the quay, at ${h.x.toFixed(0)}, ${h.z.toFixed(0)}`);
  // (somebody's hand put a place into the record, one that is sea now: an unknown word, left out: she is at the quay still)
  const c = new Sim(W);
  assert.ok(loadSave(c, { ...record, x: 16000, z: 16400, at: [9000, 9000] }) && flat(c.hero, S) < 1 && c.hero.lvl === 23, 'a place in a record moved her, or spoiled the record');
  assert.deepEqual(copy(saveOf(c)), { ...record, at: 'harbour', found: [] }, 'written again, the record is another');
});

test('a record kept when a card only made taming likelier loads as it was: each card of it is one try now; the last card of a kind spent, the record holds no 0', () => {
  // (as the game wrote it then: her cards by kind, the same words; SAVE_V is the same, the form did not change)
  const then = { v: 1, lvl: 7, xp: 40, cards: { wolf: 12, orc: 3, dragon: 1 }, worn: SLOTS.map(() => null), pity: 0.02, pet: { kind: 'wolf', lvl: 4, xp: 2 }, cls: 'archer', quest: { i: 1, got: 5 } };
  const sim = alone(), h = stand(sim, X0, Z0);
  assert.ok(loadSave(sim, copy(then)), 'a record of the cards of before is refused');
  assert.deepEqual(sim.loot.cards, then.cards, 'her cards did not come back as they were');
  h.safe = 1e9;
  sim.loot.random = () => 0.999; // (the kill leaves nothing but the try)
  sim.pet.random = () => 0.999; // (the try fails: the pet she has stays)
  for (const [kind, left] of [['wolf', 11], ['dragon', 0]]) {
    const m = beast(sim, kind, h.x + 6, h.z);
    sim.step(NO_INPUT);
    sim.step(input({ tame: true }));
    assert.ok(until(sim, PET.tame.cast + 0.1, () => sim.pet.mark === m), `a card of the record did not cast the taming at a ${kind}`);
    sim.monsters.damage(m, 1e9, 'hero');
    assert.equal(sim.loot.cards[kind] || 0, left, `the try at a ${kind} did not spend one card of the record`);
    sim.monsters.loose = [];
  }
  const record = copy(saveOf(sim));
  assert.ok(!('dragon' in record.cards) && record.cards.wolf === 11 && readSave(record), 'the record after the last card of a kind keeps a 0, or is refused');
  assert.ok(loadSave(alone(), record) && record.pet.kind === 'wolf' && record.pet.lvl >= 4, 'her pet of the record is not kept through the failed tries'); // (it learnt from the kills by it)
});

test('where she left: the record keeps the KEY of the town she was by and the towns she has found (never her x and z); back, she stands there; an old record, an unknown or a spoiled key, a land her level has not opened: where the game begins, and nothing else of the record is lost', () => {
  const winter = W.sites.find(s => s.key === 'winter'), stones = stonesOf(W), S = startOf(W);
  assert.ok(winter && stones.length >= 8 && stones.every(s => W.sites.some(q => q.key === s.key && (q.kind === 'town' || q.kind === 'hub' || q.kind === 'start' || q.key === 'west'))), 'the island has not a stone in every town');
  const a = rich();
  setLevel(a, 45);
  stand(a, winter.x + 60, winter.z + 20); // (in the fields by Зимовье, level 40–55)
  a.stones.found = ['harbour', 'hope', 'winter'];
  const record = copy(saveOf(a));
  assert.deepEqual([record.at, record.found], ['winter', ['harbour', 'hope', 'winter']], 'the record does not keep her town and the towns found');
  for (const word of ['x', 'z', 'y', 'pos']) assert.ok(!(word in record), `the record keeps «${word}»`);
  const b = new Sim(W);
  b.levels = true;
  assert.ok(loadSave(b, record) && flat(b.hero, winter.rise) < 3 && !W.col.blocked(b.hero.x, b.hero.z), `back, she is ${flat(b.hero, winter.rise).toFixed(0)} m from where Зимовье has her rise`);
  assert.ok(b.pet.it && flat(b.pet.it, b.hero) < 5 && Math.abs(b.hero.y - W.surfaceAt(b.hero.x, b.hero.z)) < 0.5, 'her pet is not by her there, or she is not on the ground');
  assert.deepEqual(copy(saveOf(b)), record, 'written again, the record is another');
  // (come through a portal: she is not moved: the page stands her before its twin)
  const p = new Sim(W);
  assert.ok(loadSave(p, record, { stay: true }) && flat(p.hero, S) < 1 && saveOf(p).found.length === 3, 'come through a portal, she was moved to her town');
  // an old record, an unknown place, a spoiled word, a land not open to her level: the quay, with all she has
  const low = { ...copy(record), lvl: 12 };
  for (const [why, rec] of [['old', (({ at, found, ...o }) => o)(copy(record))], ['unknown', { ...record, at: 'atlantis' }], ['spoiled', { ...record, at: { x: 1, z: 2 }, found: 'all' }], ['closed', low]]) {
    const c = new Sim(W);
    c.levels = true;
    assert.ok(loadSave(c, rec), `${why}: the record was refused for its place`);
    assert.ok(flat(c.hero, S) < 1 && c.loot.worn.filter(Boolean).length >= 5 && c.loot.cards.wolf === 3 && c.hero.lvl === rec.lvl, `${why}: she is not where the game begins, or lost something`);
  }
  // (a spoiled list of towns: none found, and the rest of the record as it was)
  const d = new Sim(W);
  d.levels = true;
  assert.ok(loadSave(d, { ...record, found: ['hope', 7] }) && d.stones.found.length === 0 && flat(d.hero, winter.rise) < 3 && d.hero.lvl === 45, 'a spoiled list of towns was taken, or spoiled the record');
  // on a map with no places (a dungeon's, the mine's) the place kept is carried as it was read
  const m = new Sim(W);
  loadSave(m, record);
  m.world = { ...W, sites: [] };
  assert.equal(saveOf(m).at, 'winter', 'the place kept was lost on a map with no places');
});

test('a waystone: a town she stands in is found (her first, where she begins, with no news); F by its stone shows the board; her asking takes her to another town she has found, never to one not found, one whose land is closed, from afar or at the wheel', () => {
  const sim = alone(), h = sim.hero, stones = stonesOf(W), at = k => stones.findIndex(s => s.key === k), way = i => sim.step(input({ bag: { do: 'way', i } }));
  sim.levels = true;
  setLevel(sim, 20);
  const S = startOf(W);
  stand(sim, S.x, S.z);
  play(sim, 1);
  assert.deepEqual([sim.stones.found, sim.events.filter(e => e.kind === 'wayFound').length], [['harbour'], 0], 'the port was not found as she began, or it was news');
  const hope = stones[at('hope')], sands = stones[at('sands')];
  stand(sim, hope.x + 2, hope.z);
  play(sim, 1);
  assert.ok(sim.stones.found.includes('hope') && sim.events.at(-1).kind === 'wayFound' && sim.events.at(-1).name === hope.name, 'the town she stands in was not found');
  sim.step(input({ use: true }));
  assert.ok(sim.events.at(-1).kind === 'wayBoard' && sim.events.at(-1).at === at('hope'), 'F by the stone did not show its board');
  way(at('sands')); // (not found)
  assert.ok(flat(h, hope) < 3, 'the stone took her to a town she has not stood in');
  sim.stones.found.push('sands', 'winter');
  way(at('winter')); // (found, say, at a higher level: its land is closed to level 20)
  assert.ok(flat(h, hope) < 3 && sim.stones.barOf(at('winter')) === 'closed', 'the stone took her into a land her level has not opened');
  way(at('sands'));
  assert.ok(flat(h, sands.site.rise) < 3 && sim.events.at(-1).kind === 'wayTook' && !W.col.blocked(h.x, h.z) && Math.abs(h.y - W.surfaceAt(h.x, h.z)) < 0.5, 'the stone did not take her to the town she chose');
  assert.equal(saveOf(sim).at, 'sands', 'her record does not keep the town she came to');
  stand(sim, sands.x + 40, sands.z);
  way(at('hope'));
  assert.ok(flat(h, sands) > 30, 'she was taken from afar: no stone by her');
  for (const i of [-1, 99, 1.5]) way(i); // (asked wrong: nothing)
  // the stones stand clear: on free ground off the roads, by where she rises, out of every smith's and each other's way
  // (the port's great stone is a rock she walks round: itself a wall, island-harbour.js)
  for (const s of stones) assert.ok((s.great || !W.col.blocked(s.x, s.z)) && W.roadClear(s.x, s.z, 1) && flat(s, s.site.rise) < 20 && flat(s, s.site.rise) > 2, `${s.name}: its stone stands badly`);
});

run();
