// The checks of what kills leave on the ground, her bag and the bestiary, run in Node with no browser:  node tools/loot-test.js
// (shared/drops.js, shared/loot.js pick/act, shared/book.js). Played on the island's salt lake (tools/lib/isle.js).
import assert from 'node:assert/strict';
import { DROPS, LOOT, SPECIES, TIERS, SLOTS } from '../shared/config/bestiary.js';
import { saveOf, readSave, loadSave } from '../shared/save.js';
import { cardTier } from '../shared/drops.js';
import { ENCHANT } from '../shared/config/enchant.js';
import { HERO } from '../shared/config/core.js';
import { enchantK, tryOf } from '../shared/enchant.js';
import { itemName, itemWorth } from '../shared/loot.js';
import { npcAt } from '../shared/quest-places.js';
import { floorAt, freeSpot } from '../shared/map.js';
import { W, test, input, play, flat, alone, stand, beast, petOf, X0, Z0, run } from './lib/isle.js';

/** A game alone with the drops on the ground (the page's), her on the lake. */
function ground() {
  const sim = alone();
  sim.drops.on = true;
  stand(sim, X0, Z0);
  return sim;
}
/** A creature felled by her at a place, luck made sure: it leaves a card and a thing. */
function fell(sim, kind, x, z) {
  const m = beast(sim, kind, x, z);
  sim.loot.random = () => 0; // (a card always, a thing always, of the rarest its tier gives)
  sim.loot.enchant.deck = () => 0.999; // (and no cube of enchanting: those are tried below)
  sim.monsters.damage(m, 1e9, 'hero');
  return m;
}
const thing = (slot, tier, lv = 10) => ({ slot, tier, lv, v: 1 + tier, af: [] });
/** The drops just fallen end their arc out of the body (DROPS.fly): only then are they hers to take. */
const land = sim => play(sim, DROPS.fly);

test('a kill leaves its card and its thing on the ground by the body, each with its tier\'s colour; nothing is hers yet', () => {
  const sim = ground(), m = fell(sim, 'orc', X0 + 20, Z0), L = sim.drops.list;
  assert.equal(L.length, 2, `the kill left ${L.length} drops`);
  const card = L.find(d => d.what === 'card'), it = L.find(d => d.what === 'item');
  assert.ok(card && it, 'no card or no thing on the ground');
  assert.ok(L.every(d => flat(d, m) <= m.r + DROPS.near[1] + 0.01 && flat(d, m) >= m.r + DROPS.near[0] - 0.01), 'a drop fell too far from the body, or under it');
  assert.ok(L.every(d => Math.abs(d.y - W.groundAt(d.x, d.z)) < 0.05 && d.at === sim.tick), 'a drop does not lie on the ground, or is not of its step');
  assert.equal(card.tier, cardTier(card.kind), 'the card\'s colour is not its kind\'s tier');
  assert.equal(card.tier, TIERS.indexOf(SPECIES[card.kind].tier) + 1);
  assert.ok(it.tier === it.item.tier && it.tier >= LOOT.told && LOOT.colors[it.tier], 'the thing\'s beam is not its tier\'s colour');
  assert.ok(Object.keys(sim.loot.cards).length === 0 && sim.loot.worn.every(w => !w) && sim.loot.bag.length === 0, 'the kill gave her something straight away');
  assert.ok(sim.events.some(e => e.kind === 'lies' && e.tier === it.tier), 'a rare thing on the ground was not told of');
  // a bare Sim (the older tests, online): as before, hers at once
  const bare = alone();
  stand(bare, X0, Z0);
  fell(bare, 'orc', X0 + 20, Z0);
  assert.ok(bare.drops.list.length === 0 && Object.keys(bare.loot.cards).length === 1 && bare.loot.worn.some(Boolean), 'with the drops off a kill does not give her its card and thing');
});

test('she walks over a card and it is hers; a thing she does not take by walking', () => {
  const sim = ground();
  fell(sim, 'wolf', X0 + 20, Z0);
  const card = sim.drops.list.find(d => d.what === 'card'), kind = card.kind;
  land(sim);
  assert.equal(sim.drops.list.length, 2, 'a drop went while she stood 20 m away');
  stand(sim, card.x + DROPS.walk - 0.1, card.z);
  sim.step(input({}));
  assert.ok(sim.loot.cards[kind] === 1 && !sim.drops.list.includes(card), 'walked over, the card is not hers');
  assert.ok(sim.events.some(e => e.kind === 'card' && e.has === 1), 'the card was not told of');
  const it = sim.drops.list[0];
  stand(sim, it.x, it.z);
  play(sim, 0.5);
  assert.ok(sim.drops.list.includes(it) && sim.loot.worn.every(w => !w), 'she took a thing by walking over it');
});

test('F picks up the nearest thing within reach: worn into a bare slot, into the bag if she wears one; F by her car is the car\'s again', () => {
  const sim = ground(), h = sim.hero;
  const a = sim.drops.lay(thing(0, 3)), b = sim.drops.lay(thing(0, 4));
  land(sim);
  assert.ok(sim.drops.near(), 'nothing to pick up at her feet');
  sim.step(input({ use: true }));
  assert.ok(sim.loot.worn[0] && sim.drops.list.length === 1 && !h.inCar, 'F did not pick up the first thing, or took her into a car');
  assert.ok(sim.events.at(-1).kind === 'got' && sim.events.at(-1).worn, 'the pick-up was not told');
  sim.step(input({ use: true }));
  assert.ok(sim.loot.bag.length === 1 && sim.drops.list.length === 0 && [a.item, b.item].includes(sim.loot.bag[0]), 'the second thing did not go into her bag');
  // out of reach: nothing
  const far = sim.drops.lay(thing(1, 2));
  land(sim);
  stand(sim, far.x + DROPS.reach + 0.5, far.z);
  assert.equal(sim.drops.near(), null, 'a thing out of reach is offered');
  // the bag full: it stays where it lies
  stand(sim, far.x, far.z);
  sim.loot.worn[1] = thing(1, 1);
  while (sim.loot.bag.length < DROPS.bag) sim.loot.bag.push(thing(2, 1));
  sim.step(input({ use: true }));
  assert.ok(sim.drops.list.includes(far) && sim.events.at(-1).kind === 'bagFull', 'her bag full, the thing was taken, or she was not told');
});

test('a drop bursts out of the body in an arc: it starts at the body\'s middle, is not hers while it flies (DROPS.fly), then lies where it fell', () => {
  const sim = ground(), m = beast(sim, 'orc', X0 + 20, Z0);
  sim.loot.random = () => 0;
  sim.loot.enchant.deck = () => 0.999;
  sim.monsters.damage(m, 1e9, 'hero');
  const card = sim.drops.list.find(d => d.what === 'card'), it = sim.drops.list.find(d => d.what === 'item');
  assert.ok(card.ox === m.x && card.oz === m.z && card.oy > m.y && card.oy < m.y + m.h, 'the arc does not start at the body\'s middle');
  // she stands on the card and by the thing as they fly: neither is hers yet
  stand(sim, card.x, card.z);
  sim.step(input({}));
  assert.ok(sim.drops.list.includes(card) && !sim.loot.cards[card.kind], 'a card was hers in the air');
  stand(sim, it.x, it.z);
  assert.equal(sim.drops.near(), null, 'a thing in the air is offered to F');
  play(sim, DROPS.fly);
  assert.equal(sim.drops.near(), it, 'the thing landed is not offered to F');
  stand(sim, card.x, card.z);
  sim.step(input({}));
  assert.ok(!sim.drops.list.includes(card) && sim.loot.cards[card.kind] === 1, 'the card landed is not hers when she walks over it');
});

test('a drop is gone after DROPS.life s', () => {
  const sim = ground();
  fell(sim, 'orc', X0 + 30, Z0);
  play(sim, DROPS.life - 1);
  assert.equal(sim.drops.list.length, 2, 'a drop went before its time');
  play(sim, 1.1);
  assert.equal(sim.drops.list.length, 0, 'a drop is still there after its time');
});

test('from her bag: she wears a thing (what she wore takes its cell), takes one off, throws one down: it lies at her feet again', () => {
  const sim = ground(), L = sim.loot, h = sim.hero, ring = thing(4, 2), better = thing(4, 5);
  L.worn[4] = ring;
  L.bag.push(better, thing(1, 1));
  L.sum();
  const crit = L.bonus.crit;
  sim.step(input({ bag: { do: 'wear', i: 0 } }));
  assert.ok(L.worn[4] === better && L.bag[0] === ring && L.bonus.crit > crit, 'worn from the bag, the thing is not on her, or the old one did not take its cell');
  sim.step(input({ bag: { do: 'off', i: 4 } }));
  assert.ok(!L.worn[4] && L.bag.at(-1) === better && L.bonus.crit === 0, 'taken off, the thing did not go into the bag');
  sim.step(input({ bag: { do: 'drop', i: 0 } }));
  const d = sim.drops.list.at(-1);
  assert.ok(d && d.item === ring && !L.bag.includes(ring) && flat(d, h) < 0.4 + DROPS.near[1] + 0.01, 'thrown down, the thing does not lie at her feet');
  land(sim);
  sim.step(input({ use: true }));
  assert.ok(L.worn[4] === ring, 'the thing thrown down could not be picked up again');
  sim.step(input({ bag: { do: 'dropWorn', i: 4 } }));
  assert.ok(!L.worn[4] && sim.drops.list.some(o => o.item === ring), 'a worn thing thrown down does not lie on the ground');
  // asked wrong: nothing
  const was = JSON.stringify([L.worn, L.bag]);
  for (const bad of [{ do: 'wear', i: 99 }, { do: 'off', i: 0 }, { do: 'drop', i: -1 }, { do: 'wear', i: 0.5 }]) sim.step(input({ bag: bad }));
  assert.equal(JSON.stringify([L.worn, L.bag]), was, 'a wrong ask changed her things');
});

test('the bestiary counts each kind: seen once as a creature first comes near, felled, tamed', () => {
  const sim = ground(), B = sim.book;
  const w1 = beast(sim, 'wolf', X0 + 10, Z0), w2 = beast(sim, 'wolf', X0 + 12, Z0 + 3);
  beast(sim, 'orc', X0 + DROPS.sight + 20, Z0);
  play(sim, 0.2);
  assert.deepEqual(B.kinds, { wolf: [2, 0, 0] }, `seen: ${JSON.stringify(B.kinds)}`);
  play(sim, 0.2);
  assert.equal(B.kinds.wolf[0], 2, 'a creature was seen twice');
  sim.monsters.damage(w1, 1e9, 'hero');
  assert.deepEqual(B.kinds.wolf, [2, 1, 0]);
  // tamed: her mark on it, luck sure
  sim.loot.cards.wolf = 1;
  sim.pet.mark = w2;
  sim.pet.random = () => 0;
  sim.monsters.damage(w2, 1e9, 'hero');
  assert.ok(sim.pet.it && B.kinds.wolf[2] === 1 && B.kinds.wolf[1] === 2, `tamed, the bestiary says ${B.kinds.wolf}`);
  // felled from afar, unseen: seen too
  const far = beast(sim, 'unicorn', X0 + 200, Z0);
  sim.monsters.damage(far, 1e9, 'pet');
  assert.deepEqual(B.kinds.unicorn, [1, 1, 0]);
});

test('her bag and the bestiary come back in a new game; an older record without them loads; a spoiled one is refused', () => {
  const a = ground();
  a.loot.bag.push(a.loot.roll(3, 20), a.loot.roll(5, 60));
  a.book.kinds = { wolf: [5, 3, 1], dragon: [1, 0, 0] };
  const record = JSON.parse(JSON.stringify(saveOf(a))), b = ground();
  assert.ok(loadSave(b, record), 'the record is refused');
  assert.deepEqual(b.loot.bag, a.loot.bag);
  assert.deepEqual(b.book.kinds, a.book.kinds);
  const old = { ...record };
  delete old.bag;
  delete old.book;
  const s = readSave(old);
  assert.ok(s && s.bag.length === 0 && Object.keys(s.book).length === 0, 'a record from before the bag is refused');
  for (const bad of [{ bag: [{ ...record.bag[0], slot: 9 }] }, { bag: Array(DROPS.bag + 1).fill(record.bag[0]) }, { bag: [{ ...record.bag[0], v: 1e6 }] }, { book: { wolf: [1, 2] } }, { book: { nobody: [1, 0, 0] } }, { book: { wolf: [1, -1, 0] } }, { bag: 'x' }])
    assert.equal(readSave({ ...record, ...bad }), null, `a spoiled record is taken: ${JSON.stringify(bad).slice(0, 60)}`);
});

test('the same game twice: the same drops, where they fell, picked up the same; the other luck is not shifted', () => {
  const play2 = on => {
    const sim = alone();
    sim.drops.on = on;
    if (!on) sim.loot.take = () => false; // (so that she wears nothing in either: what lies on the ground is not worn)
    stand(sim, X0, Z0);
    petOf(sim, 'orc', 30);
    for (let i = 0; i < 6; i++) beast(sim, i % 2 ? 'wolf' : 'orc', X0 + 8 + i * 2, Z0 + (i % 3));
    play(sim, 25, i => input({ attack: i % 20 === 0, aim: Math.PI / 2, mx: i % 600 < 300 ? 0.3 : -0.3 }));
    return sim;
  };
  const a = play2(true), b = play2(true), off = play2(false);
  assert.ok(a.book.kinds.orc && a.book.kinds.orc[1] + (a.book.kinds.wolf ? a.book.kinds.wolf[1] : 0) >= 3, `too few kills to tell: ${JSON.stringify(a.book.kinds)}`);
  assert.equal(JSON.stringify([a.drops.list, a.loot.cards, a.loot.worn, a.loot.bag, a.hero, a.book.kinds]), JSON.stringify([b.drops.list, b.loot.cards, b.loot.worn, b.loot.bag, b.hero, b.book.kinds]), 'two runs differ');
  // where the drops fall is luck of their own: the blows, the creatures, the street's numbers are those of the game without them
  assert.equal(JSON.stringify([a.hero.hp, a.monsters.loose.map(m => [m.x, m.z, m.hp]), a.random()]), JSON.stringify([off.hero.hp, off.monsters.loose.map(m => [m.x, m.z, m.hp]), off.random()]), 'the drops shifted the game\'s other luck');
  assert.ok(SLOTS.length === a.loot.worn.length);
});

// ---------- enchanting (shared/enchant.js, config/enchant.js): cubes from creatures, the smith's anvil, +1..+10

/** She stands on foot by the smith of Hope, within his anvil's reach. */
function bySmith(sim) {
  const n = npcAt(W, 'smith'), at = freeSpot(W, n.x + 1.6 * Math.sin(n.yaw), n.z + 1.6 * Math.cos(n.yaw), HERO.r, n.y, 1) || n;
  Object.assign(sim.hero, { x: at.x, z: at.z, y: floorAt(W, at.x, at.z, n.y), vx: 0, vz: 0, vy: 0, air: false, inCar: false });
  return n;
}
const ask = (sim, what, i) => sim.step(input({ bag: { do: what, i } }));

test('cubes of enchanting fall as cards do: by the creature\'s tier, a leader\'s a colour over; she walks over one and it is hers; none online', () => {
  const sim = ground(), E = sim.loot.enchant;
  E.deck = () => 0; // (a cube always, of the first colour its row gives)
  const m = beast(sim, 'orc', X0 + 20, Z0);
  sim.monsters.damage(m, 1e9, 'hero');
  const cube = sim.drops.list.find(d => d.what === 'cube');
  assert.ok(cube, 'no cube on the ground');
  const ti = TIERS.indexOf(m.tier);
  assert.equal(cube.tier, ENCHANT.of[ti].findIndex(v => v > 0) + 1, 'the cube is not of the colour its creature\'s row gives');
  assert.deepEqual(E.cubes, [0, 0, 0, 0, 0], 'the cube was hers before she came to it');
  land(sim);
  stand(sim, cube.x, cube.z);
  sim.step(input({}));
  assert.equal(E.cubes[cube.tier - 1], 1, 'walking over the cube did not give it to her');
  assert.ok(!sim.drops.list.includes(cube) && sim.events.some(e => e.kind === 'cube' && e.tier === cube.tier && e.has === 1));
  // a leader: always one, a colour over
  E.deck = () => 0.999;
  const boss = beast(sim, 'orc', X0 + 40, Z0);
  boss.boss = true;
  sim.monsters.damage(boss, 1e9, 'hero');
  const bc = sim.drops.list.find(d => d.what === 'cube');
  assert.ok(bc && bc.tier >= 2, 'a leader left no cube, or not a colour over');
  // the tables: shares sum to 1, a stronger creature drops oftener
  for (const row of ENCHANT.of) assert.ok(Math.abs(row.reduce((a, b) => a + b, 0) - 1) < 1e-9, `a row of ENCHANT.of sums to ${row}`);
  assert.ok(ENCHANT.drop.every((v, i) => !i || v >= ENCHANT.drop[i - 1]));
  // a bare Sim (online): no cube falls
  const bare = alone();
  stand(bare, X0, Z0);
  bare.loot.enchant.deck = () => 0;
  const b = beast(bare, 'orc', X0 + 20, Z0);
  bare.monsters.damage(b, 1e9, 'hero');
  assert.deepEqual(bare.loot.enchant.cubes, [0, 0, 0, 0, 0], 'a cube came in a bare Sim');
});

test('the chance table: it falls with the level and the cost grows; a try succeeds as often as its chance says (seeded)', () => {
  for (let to = 2; to <= ENCHANT.most; to++) assert.ok(ENCHANT.chance[to] < ENCHANT.chance[to - 1] && ENCHANT.cost[to] >= ENCHANT.cost[to - 1] && ENCHANT.add[to] > ENCHANT.add[to - 1], `the table at +${to}`);
  assert.equal(tryOf({ tier: 1, en: ENCHANT.most }), null, 'a try past +10');
  assert.deepEqual(tryOf({ tier: 2 }), { to: 1, chance: ENCHANT.chance[1], cost: ENCHANT.cost[1] });
  const sim = ground(), E = sim.loot.enchant, it = thing(0, 3);
  sim.loot.bag.push(it);
  bySmith(sim);
  assert.ok(E.atSmith(), 'she is not at the smith\'s anvil');
  let ok = 0;
  const tries = 600, at = 5;
  for (let i = 0; i < tries; i++) {
    it.en = at;
    E.cubes[2] = 99;
    ask(sim, 'enchant', 0);
    if (it.en === at + 1) ok++;
  }
  assert.ok(Math.abs(ok / tries - ENCHANT.chance[at + 1]) < 0.06, `+${at + 1} succeeded ${ok} times in ${tries}`);
});

test('a failed try spends the cubes and nothing more; a good one raises the level; away from the smith, short of cubes, at +10: nothing', () => {
  const sim = ground(), E = sim.loot.enchant, it = thing(0, 2);
  sim.loot.bag.push(it);
  // away from the smith: nothing
  E.cubes[1] = 10;
  ask(sim, 'enchant', 0);
  assert.ok(!it.en && E.cubes[1] === 10, 'the anvil worked away from the smith');
  bySmith(sim);
  E.random = () => 0; // (succeeds)
  ask(sim, 'enchant', 0);
  assert.ok(it.en === 1 && E.cubes[1] === 10 - ENCHANT.cost[1]);
  assert.ok(sim.events.some(e => e.kind === 'enchanted' && e.en === 1));
  E.random = () => 0.999; // (fails: +2 is not sure)
  ask(sim, 'enchant', 0);
  assert.ok(it.en === 1 && E.cubes[1] === 10 - ENCHANT.cost[1] - ENCHANT.cost[2] && sim.loot.bag[0] === it, 'a failed try did more than spend its cubes');
  assert.ok(sim.events.some(e => e.kind === 'enchantFail' && e.en === 1));
  // short of cubes: nothing
  it.en = 4;
  E.cubes[1] = ENCHANT.cost[5] - 1;
  ask(sim, 'enchant', 0);
  assert.ok(it.en === 4 && E.cubes[1] === ENCHANT.cost[5] - 1, 'a try with too few cubes');
  // cubes of another colour do not serve
  E.cubes = [99, 0, 99, 99, 99];
  ask(sim, 'enchant', 0);
  assert.equal(it.en, 4, 'cubes of another colour served');
  // at the top: nothing
  E.cubes[1] = 99;
  it.en = ENCHANT.most;
  ask(sim, 'enchant', 0);
  assert.ok(it.en === ENCHANT.most && E.cubes[1] === 99, 'a try past the top');
  // in a bare Sim (online) the anvil takes nothing
  const bare = alone();
  bare.loot.bag.push(thing(0, 2));
  bySmith(bare);
  bare.loot.enchant.cubes[1] = 9;
  ask(bare, 'enchant', 0);
  assert.ok(!bare.loot.bag[0].en && bare.loot.enchant.cubes[1] === 9, 'the anvil worked online');
});

test('the bonus: an enchanted thing she wears gives all it gives a share more; its name says +N; worn, it is enchanted in place', () => {
  const sim = ground(), L = sim.loot, it = { slot: 0, tier: 3, lv: 30, v: 20, af: [{ k: 'dmK', v: 0.05 }] };
  L.worn[0] = it;
  L.sum();
  const dmg = L.bonus.dmg, dmK = L.bonus.dmK, worth = itemWorth(it);
  bySmith(sim);
  L.enchant.cubes[2] = 99;
  L.enchant.random = () => 0;
  for (let i = 0; i < 3; i++) ask(sim, 'enchantWorn', 0);
  assert.equal(it.en, 3);
  assert.ok(Math.abs(L.bonus.dmg - dmg * (1 + ENCHANT.add[3])) < 1e-9 && Math.abs(L.bonus.dmK - dmK * (1 + ENCHANT.add[3])) < 1e-9, `the bonus at +3: ${L.bonus.dmg}, ${L.bonus.dmK}`);
  assert.ok(itemWorth(it) > worth && enchantK(it) === 1 + ENCHANT.add[3]);
  assert.ok(itemName(it).startsWith('+3 '), itemName(it));
});

test('enchanting is kept: a thing\'s level and her cubes come back; an older record loads with none; a spoiled one is refused', () => {
  const a = ground();
  a.loot.worn[0] = { ...thing(0, 4), en: 7 };
  a.loot.bag.push({ ...thing(1, 2), en: 2 }, thing(2, 1));
  a.loot.enchant.cubes = [3, 0, 5, 1, 0];
  const record = JSON.parse(JSON.stringify(saveOf(a))), b = ground();
  assert.ok(loadSave(b, record), 'the record is refused');
  assert.deepEqual([b.loot.worn[0], b.loot.bag], [a.loot.worn[0], a.loot.bag]);
  assert.deepEqual(b.loot.enchant.cubes, [3, 0, 5, 1, 0]);
  assert.ok(Math.abs(b.loot.bonus.dmg - a.loot.worn[0].v * enchantK(a.loot.worn[0])) < 1e-9, 'the bonus did not come back');
  const old = { ...record };
  delete old.cubes;
  const s = readSave(old);
  assert.ok(s && s.cubes.every(n => n === 0), 'a record from before enchanting is refused');
  for (const bad of [{ cubes: [1, 2] }, { cubes: [1, 2, 3, 4, -1] }, { cubes: 'x' }, { bag: [{ ...record.bag[0], en: 11 }] }, { bag: [{ ...record.bag[0], en: 0 }] }, { bag: [{ ...record.bag[0], en: '2' }] }])
    assert.equal(readSave({ ...record, ...bad }), null, `a spoiled record is taken: ${JSON.stringify(bad).slice(0, 60)}`);
});

test('enchanting twice the same: the same cubes, the same levels; the other luck is not shifted', () => {
  const play3 = tries => {
    const sim = ground(), L = sim.loot;
    L.enchant.deck = () => 0;
    for (let i = 0; i < 4; i++) sim.monsters.damage(beast(sim, 'orc', X0 + 10 + i * 3, Z0), 1e9, 'hero');
    L.bag.push(thing(0, 1), thing(1, 1));
    bySmith(sim);
    L.enchant.cubes[0] = 60;
    for (let i = 0; i < tries; i++) ask(sim, 'enchant', i % 2);
    return sim;
  };
  const a = play3(20), b = play3(20), none = play3(0);
  assert.ok(a.loot.bag.some(it => it.en), 'nothing was enchanted');
  assert.equal(JSON.stringify([a.loot.bag, a.loot.enchant.cubes, a.drops.list]), JSON.stringify([b.loot.bag, b.loot.enchant.cubes, b.drops.list]), 'two runs differ');
  assert.equal(JSON.stringify([a.loot.random(), a.loot.deck(), a.random(), a.drops.random()]), JSON.stringify([none.loot.random(), none.loot.deck(), none.random(), none.drops.random()]), 'enchanting shifted the other luck');
});

// ---- «Разобрать»: a thing of her bag into cubes of its colour (loot.js act; ENCHANT.salvage) ----
test('salvage: a thing of her bag becomes cubes of its colour; «всё ниже» breaks every one under the colour chosen but a locked one; what she wears is never touched; told once with what it gave; the smiths of every town take the cubes', () => {
  const sim = alone(), L = sim.loot, C = L.enchant.cubes;
  sim.drops.on = true;
  L.worn[0] = thing(0, 1); // (a white blade on her: under every colour, and never broken)
  L.sum();
  for (let i = 0; i < 10; i++) L.bag.push(thing(i % 6, 1 + (i % 5))); // (tiers 1 2 3 4 5 1 2 3 4 5)
  ask(sim, 'salvage', 2); // (the blue one)
  assert.deepEqual([L.bag.length, [...C]], [9, [0, 0, ENCHANT.salvage[3], 0, 0]], 'a blue thing did not become blue cubes');
  ask(sim, 'lock', 0); // (the first white one: locked)
  assert.equal(L.bag[0].lk, 1, 'the thing was not locked');
  const told = sim.told;
  ask(sim, 'salvageUnder', ENCHANT.under);
  assert.deepEqual(L.bag.map(it => it.tier), [1, 4, 5, 3, 4, 5], 'under blue: not the white and the green ones only, or the locked one went');
  assert.deepEqual([...C], [ENCHANT.salvage[1], 2 * ENCHANT.salvage[2], ENCHANT.salvage[3], 0, 0], 'the cubes are not what the things were worth');
  const e = sim.events.filter(o => o.n > told);
  assert.ok(e.length === 1 && e[0].kind === 'salvaged' && e[0].things === 3 && e[0].cubes[1] === 2 * ENCHANT.salvage[2], `not told once, with what it gave: ${JSON.stringify(e)}`);
  assert.ok(L.worn[0] && L.worn[0].tier === 1, 'what she wears was broken');
  ask(sim, 'lock', 0); // (free again: it goes with the next)
  ask(sim, 'salvageUnder', 6);
  assert.equal(L.bag.length, 0, 'under «all»: something of her bag is left');
  for (const [what, i] of [['salvage', 0], ['salvage', 99], ['salvageUnder', 1], ['salvageUnder', 7], ['lock', 5]]) ask(sim, what, i); // (asked wrong: nothing, no fall)
  assert.equal(sim.events.at(-1).kind, 'salvaged', 'an asking of nothing told something');
  // a locked thing's lock is kept, and a lock the game could not have written spoils the thing
  L.bag.push({ ...thing(1, 2), lk: 1 });
  const rec = JSON.parse(JSON.stringify(saveOf(sim))), back = alone();
  assert.ok(loadSave(back, rec) && back.loot.bag[0].lk === 1 && !readSave({ ...rec, bag: [{ ...rec.bag[0], lk: 2 }] }), 'the lock did not come back, or a spoiled one was taken');
  // every town and hub of the island has a smith on its lot, and his anvil takes her cubes
  const towns = W.sites.filter(s => s.kind === 'town' || s.kind === 'hub');
  assert.ok(towns.length >= 7, 'the island has too few towns');
  for (const s of towns) {
    const p = npcAt(W, `smith-${s.key}`);
    assert.ok(p && flat(p, s) < s.r, `${s.name} has no smith on its lot`);
    const g = alone(), h = stand(g, p.x + 1.2, p.z);
    g.drops.on = true;
    assert.ok(g.loot.enchant.atSmith(), `${s.name}'s smith has no anvil for her`);
    g.loot.worn[1] = thing(1, 2);
    g.loot.enchant.cubes[1] = 1;
    g.step(input({ bag: { do: 'enchantWorn', i: 1 } }));
    assert.ok(g.loot.worn[1].en === 1 && g.loot.enchant.cubes[1] === 0 && h, `${s.name}'s smith did not enchant her thing`);
  }
});

run();
