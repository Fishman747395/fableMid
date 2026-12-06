// Her progress, run in Node with no browser:  node tools/progress-test.js ["a part of a test's name"]
// Her level from 1 to 100 and what it takes (shared/progress.js, config/progress.js): the experience of a level and a
// kill, the shape of the whole way, what a level gives her, a fall's cost, her rank, the spells her level opens, the
// tiers of creatures that are there for her in the game alone (online: tools/online-test.js), the creatures' own levels;
// and how the server keeps a player's progress (server/players.js).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SLASH, MANA } from '../shared/config/core.js';
import { SPECIES, FIGHT } from '../shared/config/bestiary.js';
import { CLASSES, SPELL_AT } from '../shared/config/classes.js';
import { MAX_LEVEL, NEED, KILL, DEATH, GROW, RANKS, BANDS } from '../shared/config/progress.js';
import { need, rankOf, opens, killXp, gainXp, setLevel, spellAt, readProgress, monGrow } from '../shared/progress.js';
import { setClass } from '../shared/classes.js';
import { hurtHero } from '../shared/life.js';
import { Sim } from '../shared/sim.js';
import { marksOf } from '../client/world-map.js';
import { Players, recordOf } from '../server/players.js';
import { test, input, play, flat, alone, stand, beast, petOf, X0, Z0, run } from './lib/isle.js';
import * as OLD from './lib/creatures.js'; // the old world: an invasion comes into a city, Warsaw's packs stand round its square; the island has neither yet

/** A game alone as the page makes it: her level counts (client/game.js). */
const leveled = (lvl = 1, game = alone) => {
  const sim = game();
  sim.levels = true;
  setLevel(sim, lvl);
  return sim;
};
// hunting creatures of her own level, of the strongest tier her level has opened: kills from one level to the next
const huntTier = lvl => /** @type {'D'|'C'|'B'|'A'|'S'} */ (['S', 'A', 'B', 'C', 'D'].find(t => opens(lvl, t)));
const killsAt = lvl => need(lvl) / killXp(lvl, { lv: lvl, tier: huntTier(lvl) });
const killsTo = lvl => Array.from({ length: lvl - 1 }, (_, i) => killsAt(i + 1)).reduce((a, b) => a + b, 0);

test('each level takes more experience than the last: a few kills a level at first, level 22 in the first evenings, the last levels a long goal', () => {
  for (let lvl = 1; lvl < MAX_LEVEL - 1; lvl++) assert.ok(need(lvl + 1) > need(lvl), `level ${lvl + 1} takes no more than level ${lvl}`);
  assert.equal(need(MAX_LEVEL), 0, 'the last level takes experience to a level that is not');
  // (from the island on a level costs NEED.hunt.k times as much: its fields give that many more kills a minute)
  assert.ok(killsAt(1) >= 2 && killsAt(1) <= 4 && killsAt(10) < 25 * NEED.hunt.k, `the first levels take ${killsAt(1).toFixed(1)} and ${killsAt(10).toFixed(1)} kills`);
  // (at par, hunting her own level: ~5 kills a minute over the hour is 2.5 hours to rank C)
  assert.ok(killsTo(22) > 250 * NEED.hunt.k && killsTo(22) < 500 * NEED.hunt.k, `rank C (22) takes ${killsTo(22).toFixed(0)} kills`);
  assert.ok(killsTo(60) > 2000 * NEED.hunt.k && killsTo(60) < 5000 * NEED.hunt.k, `level 60 takes ${killsTo(60).toFixed(0)} kills`);
  assert.ok(killsTo(MAX_LEVEL) > 12000 * NEED.hunt.k && killsAt(95) > 400 && killsAt(99) > killsAt(90), `level 100 takes ${killsTo(MAX_LEVEL).toFixed(0)} kills, level 95 ${killsAt(95).toFixed(0)}`);
  console.log(`      (kills at par: level 2 ${killsTo(2).toFixed(0)}, 10 ${killsTo(10).toFixed(0)}, 22 ${killsTo(22).toFixed(0)}, 45 ${killsTo(45).toFixed(0)}, 60 ${killsTo(60).toFixed(0)}, 90 ${killsTo(90).toFixed(0)}, 100 ${killsTo(100).toFixed(0)})`);
});

test('a kill: of her own level its full; over her a little more, so far; five under half; ten under almost nothing; a stronger tier more', () => {
  const at = (lvl, lv, tier = 'D') => killXp(lvl, { lv, tier });
  assert.equal(at(10, 10), KILL.base + KILL.per * 10);
  const share = (lvl, lv) => at(lvl, lv) / (KILL.base + KILL.per * lv); // (of what it would give a hero of its own level)
  assert.ok(at(10, 13) > at(10, 10) && Math.abs(share(10, 30) - (1 + KILL.over * KILL.up)) < 0.01 && Math.abs(share(10, 30) - share(10, 10 + KILL.over)) < 0.01, 'a creature over her gives no more, or more without end');
  assert.equal(at(15, 10), Math.round(at(10, 10) * 0.5), 'a creature five levels under her does not give half');
  assert.ok(at(20, 10) <= Math.max(1, Math.ceil(at(10, 10) * KILL.least)) && at(30, 1) === 1, `a creature ten levels under her gives ${at(20, 10)}`);
  assert.ok(at(30, 30, 'S') > at(30, 30, 'A') && at(30, 30, 'A') > at(30, 30, 'C') && at(30, 30, 'C') > at(30, 30, 'D'), 'a stronger tier gives no more');
});

test('she rises when the experience is enough, several levels at once if so, whole; she is told what it opened; at the last level it counts no more', () => {
  const sim = leveled(), h = sim.hero;
  setClass(sim, 'archer');
  h.hp = 10;
  h.mp = 5;
  gainXp(sim, need(1) - 1);
  assert.ok(h.lvl === 1 && h.xp === need(1) - 1 && sim.events.at(-1).kind === 'xp', 'she rose too soon, or the experience is not told');
  gainXp(sim, 1);
  assert.ok(h.lvl === 2 && h.xp === 0 && h.hp === sim.loot.hpMax && h.mp === sim.loot.mpMax, 'she did not rise, whole');
  gainXp(sim, need(2) + need(3) + 7);
  const ups = sim.events.filter(e => e.kind === 'lvlUp');
  assert.ok(h.lvl === 4 && h.xp === 7 && ups.length === 3 && ups.at(-1).lvl === 4, 'several levels at once are not taken one by one');
  assert.deepEqual(ups.find(e => e.lvl === SPELL_AT[1]).spells, [CLASSES.archer.spells[1]], 'the spell of the key E is not told as opened at its level');
  setLevel(sim, 14);
  gainXp(sim, need(14));
  assert.ok(sim.events.at(-1).tier === 'C' && sim.events.at(-1).rank === '', 'the tier C is not told as there from level 15');
  setLevel(sim, 21);
  gainXp(sim, need(21));
  assert.ok(sim.events.at(-1).rank === 'C' && rankOf(h.lvl) === 'C', 'rank C is not told at 22');
  setLevel(sim, MAX_LEVEL - 1);
  gainXp(sim, need(MAX_LEVEL - 1) * 3);
  assert.ok(h.lvl === MAX_LEVEL && h.xp === 0 && gainXp(sim, 500) === 0 && h.xp === 0, 'past the last level');
  assert.deepEqual(Object.fromEntries(Object.entries(RANKS).map(([r, from]) => [r, rankOf(from) === r && (from === 1 || rankOf(from - 1) !== r)])), { D: true, C: true, B: true, A: true, S: true }, 'the ranks do not begin at their levels');
});

test('a level gives her health, blow and mana; the creature of a level has its health and blow grown from its tier\'s first', () => {
  const sim = leveled(), L = sim.loot;
  const hp1 = L.hpMax, mp1 = L.mpMax, dmg1 = L.blow().dmg;
  assert.ok(hp1 === FIGHT.hp && mp1 === MANA.max && dmg1 === SLASH.dmg, 'level 1 is not the game as it was');
  setLevel(sim, 51);
  assert.ok(Math.abs(L.hpMax - FIGHT.hp * (1 + 50 * GROW.hp)) < 1e-9 && Math.abs(L.mpMax - MANA.max * (1 + 50 * GROW.mp)) < 1e-9 && Math.abs(L.blow().dmg - SLASH.dmg * (1 + 50 * GROW.dmg)) < 1e-9, 'level 51 does not give its share more');
  const wolf = sim.monsters.add('wolf', X0, Z0, { lv: 20 }), wolf1 = sim.monsters.add('wolf', X0 + 5, Z0);
  assert.ok(wolf1.lv === 1 && wolf1.max === SPECIES.wolf.hp && wolf.max === Math.round(SPECIES.wolf.hp * monGrow('D', 20).hp) && wolf.dmg > wolf1.dmg, 'a creature\'s level does not grow it');
});

test('a fall costs a tenth of her level\'s experience, never a level; a fall to another player costs nothing; a game without levels loses nothing', () => {
  const sim = leveled(12), h = sim.hero;
  h.xp = need(12) * 0.5;
  hurtHero(sim, 1e9);
  assert.ok(h.dead && h.lvl === 12 && h.xp === need(12) * 0.5 - Math.round(need(12) * DEATH.share) && sim.events.some(e => e.kind === 'xpLost'), `she lost ${need(12) * 0.5 - h.xp}`);
  play(sim, FIGHT.down + 0.2);
  h.xp = 5;
  h.safe = 0; // (risen, nothing hurts her a while)
  hurtHero(sim, 1e9);
  assert.ok(h.dead && h.lvl === 12 && h.xp === 0, 'a fall took her under the start of her level');
  play(sim, FIGHT.down + 0.2);
  h.xp = 400;
  h.safe = 0;
  hurtHero(sim, 1e9, true);
  assert.ok(h.dead && h.xp === 400, 'a fall to another player cost her experience');
  const bare = alone();
  bare.hero.xp = 20;
  hurtHero(bare, 1e9);
  assert.ok(bare.hero.dead && bare.hero.xp === 20, 'a game without levels lost experience');
});

test('her spells by level: her blow, the right button and her strongest spell from the first; the others from their level, refused and told before; a game without levels has them all', () => {
  for (const cls in CLASSES) {
    const C = CLASSES[cls];
    assert.ok(spellAt(cls, C.spells[0]) === 1 && spellAt(cls, C.ult) === 1 && C.spells.includes(C.ult), `${cls}: the right button or the strongest spell is not hers from the first level`);
    C.spells.forEach((k, i) => k !== C.ult && assert.equal(spellAt(cls, k), SPELL_AT[i]));
  }
  const sim = leveled(), h = sim.hero;
  setClass(sim, 'archer');
  stand(sim, X0, Z0);
  play(sim, 1 / 60, input({ spell: 'trap' }));
  assert.ok(!sim.archer.traps.length && sim.events.some(e => e.kind === 'spellLocked' && e.spell === 'trap' && e.lvl === SPELL_AT[3]), 'a spell her level has not opened was cast, or she was not told from which level');
  play(sim, 1 / 60, input({ spell: 'pierce', aim: 0 }));
  assert.ok(h.cds.pierce > 0, 'her strongest spell is not hers at the first level');
  play(sim, 1, input({ attack: true }));
  assert.ok(sim.archer.arrows.length || sim.events.some(e => e.kind === 'loose'), 'her blow on the left button is not hers at the first level');
  setLevel(sim, SPELL_AT[3]);
  play(sim, 1 / 60, input({ spell: 'trap' }));
  assert.equal(sim.archer.traps.length, 1, 'her trap is not hers at its level');
  const bare = alone();
  setClass(bare, 'archer');
  stand(bare, X0, Z0);
  play(bare, 1 / 60, input({ spell: 'trap' }));
  assert.equal(bare.archer.traps.length, 1, 'a game without levels refuses a spell');
});

test('a creature of a tier her level has not opened is not there for her: not stepped, not drawn, not on the map, never after her, never in her way; it is there from its tier\'s level', () => {
  const sim = leveled(), h = sim.hero, kind = 'predator', S = SPECIES[kind];
  assert.equal(S.tier, 'C');
  const pack = { x: X0 + 6, z: Z0, out: 0, city: 'test', tier: S.tier, kind, size: 2, members: [], wait: 0, lv: BANDS.C[0] };
  sim.monsters.packs.push(pack);
  sim.monsters.fill(pack);
  stand(sim, X0, Z0);
  const was = JSON.stringify(pack.members);
  play(sim, 3);
  assert.ok(!sim.monsters.near.length && JSON.stringify(pack.members) === was && h.hp === sim.loot.hpMax, 'a creature of a tier she has not opened lives for her, or struck her');
  assert.ok(!marksOf(sim).some(m => m.k === 'pack'), 'the map marks a pack that is not there for her');
  // (she walks right through where it stands)
  const m = pack.members[0];
  stand(sim, m.x, m.z);
  play(sim, 1 / 60);
  assert.ok(flat(h, m) < 0.05, 'a creature that is not there for her stands in her way');
  stand(sim, X0, Z0);
  setLevel(sim, BANDS.C[0]);
  play(sim, 3);
  assert.ok(sim.monsters.near.length === 2 && pack.members.some(o => o.foe === 'hero') && marksOf(sim).some(o => o.k === 'pack'), 'from its tier\'s level the pack is not there for her');
  // (a game without levels: every tier, as the game was)
  const bare = alone();
  bare.monsters.packs.push({ ...pack, members: [], wait: 0 });
  bare.monsters.fill(bare.monsters.packs[0]);
  stand(bare, X0, Z0);
  play(bare, 1 / 60);
  assert.equal(bare.monsters.near.length, 2);
});

test('an invasion brings only the tiers that are there for her, each creature of her level as far as its tier allows', () => {
  for (const lvl of [1, 30]) {
    const sim = leveled(lvl, OLD.alone), seen = []; // (in the old world's Mid-City)
    OLD.inCity(sim);
    for (let i = 0; i < 4; i++) {
      assert.ok(sim.raid.start(), 'no invasion began');
      const R = sim.raid.on;
      for (const m of [R.boss, ...R.mob]) seen.push(m), (m.gone = true);
      sim.raid.on = null;
    }
    assert.ok(seen.every(m => opens(lvl, m.tier) && m.lv >= BANDS[m.tier][0] && m.lv <= BANDS[m.tier][1] && (m.lv === lvl || lvl < BANDS[m.tier][0] || lvl > BANDS[m.tier][1])), `at level ${lvl} an invasion brought ${[...new Set(seen.map(m => m.tier + m.lv))].join(' ')}`);
    if (lvl === 30) assert.ok(new Set(seen.map(m => m.tier)).size >= 2, 'at level 30 the invasions are all of one tier');
  }
});

test('the creatures\' levels: in Warsaw the further from its square (where the game began before МИД) the higher, each in its tier\'s band; the show and the pack by the square at their tier\'s first; a kill by her or her pet is her experience', () => {
  const sim = new Sim(OLD.W), at = OLD.W.home.start, home = sim.monsters.packs.filter(p => p.city === OLD.W.home.city.id);
  for (const p of sim.monsters.packs) assert.ok(p.lv >= BANDS[p.tier][0] && p.lv <= BANDS[p.tier][1] && p.members.every(m => m.lv === p.lv), `a pack of ${p.kind} is of level ${p.lv}`);
  for (const p of sim.monsters.packs.filter(q => q.city === 'show' || q.city === 'start')) assert.equal(p.lv, BANDS[p.tier][0]);
  const D = home.filter(p => p.tier === 'D').sort((a, b) => flat(a, at) - flat(b, at));
  assert.ok(D.length > 4 && D[0].lv <= 3 && D.at(-1).lv >= BANDS.D[1] - 2 && D[0].lv < D.at(-1).lv, `the D packs of Warsaw are of levels ${D[0].lv} near her to ${D.at(-1).lv} far`);
  // (a kill: hers, then her pet's)
  const game = leveled(), h = game.hero;
  stand(game, X0, Z0);
  const wolf = beast(game, 'wolf', X0 + 3, Z0, { lv: 4 });
  game.monsters.damage(wolf, 1e6, 'hero');
  assert.equal(h.xp, killXp(1, wolf));
  petOf(game, 'wolf');
  const orc = beast(game, 'orc', X0 + 6, Z0);
  const before = h.xp + need(h.lvl) * (h.lvl - 1);
  game.monsters.damage(orc, 1e6, 'pet');
  assert.ok(h.xp + need(h.lvl) * (h.lvl - 1) > before || h.lvl > 1, 'her pet\'s kill is not her experience');
  // (a game without levels earns nothing)
  const bare = alone();
  stand(bare, X0, Z0);
  bare.monsters.damage(beast(bare, 'wolf', X0 + 3, Z0), 1e6, 'hero');
  assert.ok(bare.hero.xp === 0 && bare.hero.lvl === 1);
});

test('the server keeps a player\'s level by a hash of her wallet or her key: written whole, read back; a record that is not one is put aside, never written over', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'players-')), store = new Players(dir);
  const key = 'a'.repeat(32), id = recordOf({ key }), wallet = recordOf({ wallet: 'W'.repeat(44), key });
  assert.ok(/^[0-9a-f]{64}$/.test(id) && id !== wallet && recordOf({ key }) === id && recordOf({ key: 'short' }) === null && recordOf({}) === null, 'whose record it is is not a hash of who she is');
  assert.equal(store.read(id), null);
  assert.ok(store.write(id, { lvl: 23, xp: 410 }));
  assert.deepEqual(store.read(id), { lvl: 23, xp: 410, quest: { i: 1, got: 0 }, side: { on: [], done: [] } }); // (her task too: none written, it is hers by her level; her side tasks: none; tools/quests-test.js)
  const files = fs.readdirSync(dir);
  assert.ok(files.length === 1 && !files[0].includes(key) && !fs.readFileSync(path.join(dir, files[0]), 'utf8').includes(key), 'her key is in the folder');
  fs.writeFileSync(store.file(id), '{"v":1,"lvl":900,"xp":-1}');
  assert.equal(store.read(id), null, 'a broken record was taken');
  assert.ok(fs.readdirSync(dir).some(f => f.includes('.bad-')) && !fs.existsSync(store.file(id)), 'a broken record was not put aside');
  assert.ok(readProgress({ lvl: 5, xp: need(5) }) && !readProgress({ lvl: 5, xp: need(5) + 1 }) && !readProgress({ lvl: 0, xp: 0 }) && !readProgress({ lvl: 2.5, xp: 0 }) && !readProgress(null), 'a level is taken that the game could not have written');
  fs.rmSync(dir, { recursive: true });
});

run();
