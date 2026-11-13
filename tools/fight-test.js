// The checks of her fight, run in Node with no browser:  node tools/fight-test.js
// The chain of three cuts, the dash, the mana and the three spells, a leader's guard and its rage. Played like
// tools/monsters-test.js, with the same helpers (tools/lib/creatures.js).
import assert from 'node:assert/strict';
import { TICK, HERO, SLASH, DASH, MANA, SPELLS } from '../shared/config/core.js';
import { SPECIES, RAID } from '../shared/config/bestiary.js';
import { NO_INPUT } from '../shared/sim.js';
import { isFree } from '../shared/map.js';
import { hurtHero } from '../shared/life.js';
import { W, test, input, play, until, flat, alone, stand, beast, go, cutAt, X0, Z0, HOUSE, run } from './lib/creatures.js';

const EAST = Math.PI / 2, NORTH = Math.PI; // the yaws that look along +x (down the runway) and along −z
const WALL = HOUSE.z + HOUSE.d / 2; // the south wall of the house: she comes at it from the south, looking north
const near = (a, b, by = 1e-6) => Math.abs(a - b) <= by;
const once = (sim, over) => sim.step(input(over)); // a key pressed for one step
const tame = m => Object.assign(m, { dmg: 0 }); // a creature that does not hurt: the test counts her blows, not its
/** A game with her on the runway, looking down it, and strong creatures that do not hurt put `dx` m before her. */
function field(kind, ...dxs) {
  const sim = alone(), h = stand(sim, X0, Z0, EAST), them = dxs.map(dx => tame(beast(sim, kind, X0 + dx, Z0, { hp: 100 })));
  sim.step(NO_INPUT); // (the creatures about her are counted once a step: now her blows find them)
  return { sim, h, them, H: sim.monsters.hits };
}
/** An invasion's leader `dx` m before her. */
const leader = (sim, dx) => sim.monsters.add('orc', X0 + dx, Z0, { raid: true, boss: true, k: 3, hp: RAID.hp, dmg: RAID.dmg });
const lost = m => m.max - m.hp;

// ---- the chain ----
test('three cuts in a row are a chain: the second harder, the third a heavy one; then, or after a pause, it begins again', () => {
  const { sim, h, them: [yeti], H } = field('yeti', 2.5);
  assert.ok(SLASH.dmgK[0] < SLASH.dmgK[1] && SLASH.dmgK[1] < SLASH.dmgK[2] && SLASH.casts[2] > SLASH.casts[0], 'the chain does not grow');
  assert.ok(until(sim, 5, () => H.length >= 3, cutAt(sim, yeti)), 'three cuts did not land');
  H.slice(0, 3).forEach((b, i) => assert.ok(near(b.dmg, SLASH.dmg * SLASH.dmgK[i]) && b.kind === (i === 2 ? 'heavy' : 'slash'), `cut ${i + 1} of the chain took ${b.dmg} as a ${b.kind}`));
  assert.ok(h.combo === 2 && h.cast === SLASH.casts[2]);
  until(sim, 2, () => h.chainT === 0, cutAt(sim, yeti));
  assert.ok(h.combo === 0 && h.cast === SLASH.casts[0], 'after the third cut the chain does not begin again');

  // a pause longer than the chain allows: the first cut again; a shorter one: the second
  for (const [pause, combo] of [[SLASH.cd + SLASH.chain + 0.2, 0], [SLASH.cd + SLASH.chain - 0.35, 1]]) {
    const f = field('yeti', 2.5);
    until(f.sim, 2, () => f.H.length >= 1, cutAt(f.sim, f.them[0]));
    play(f.sim, pause);
    assert.ok(until(f.sim, 2, () => f.H.length >= 2, cutAt(f.sim, f.them[0])));
    assert.ok(f.h.combo === combo && near(f.H[1].dmg, SLASH.dmg * SLASH.dmgK[combo]), `after ${pause.toFixed(2)} s the cut is number ${f.h.combo + 1} of the chain`);
  }
});

test('the third cut shoves a creature back and keeps it from striking a while; a leader stands; no creature is shoved into a wall', () => {
  // (the place a creature was a step before the third cut landed, and the game when it has)
  const third = (sim, m) => {
    let was = { x: m.x, z: m.z };
    assert.ok(until(sim, 6, () => (sim.monsters.hits.length < 3 && (was = { x: m.x, z: m.z }), sim.monsters.hits.length >= 3), cutAt(sim, m)), 'three cuts did not land');
    return was;
  };
  const { sim, h, them: [wolf] } = field('wolf', 2.5);
  wolf.dmg = SPECIES.wolf.dmg;
  const was = third(sim, wolf), hp = h.hp;
  assert.ok(flat(wolf, was) > SLASH.shove[2] - 0.5 && wolf.x > was.x, `the heavy cut shoved the wolf ${flat(wolf, was).toFixed(2)} m`);
  assert.ok(wolf.cd > SLASH.stun[2] - 2 * TICK && wolf.swing < 0, 'the shoved wolf is not kept from striking');
  play(sim, SLASH.stun[2] - 0.1);
  assert.equal(h.hp, hp, 'the wolf bit her before its time');

  const town = alone(), boss = (stand(town, X0, Z0, EAST), tame(leader(town, 4)));
  town.step(NO_INPUT);
  const stood = third(town, boss);
  assert.ok(flat(boss, stood) < 0.5 && town.monsters.hits[2].kind === 'heavy', 'a leader was shoved');

  const city = alone(), hc = stand(city, HOUSE.x, WALL + 4, NORTH), pinned = tame(beast(city, 'wolf', HOUSE.x, WALL + 1.2, { hp: 100 }));
  city.step(NO_INPUT);
  third(city, pinned);
  assert.ok(!W.col.blocked(pinned.x, pinned.z, true, pinned.y + HERO.step) && pinned.z > WALL && isFree(W, hc.x, hc.z, 0.1, hc.y), 'the wolf was shoved into the house');
});

// ---- the dash ----
test('the dash carries her the way she goes, or looks; nothing hurts her the while; it is ready again after its time; a wall stops it', () => {
  const sim = alone(), h = stand(sim, X0, Z0, EAST), far = DASH.speed * DASH.time;
  once(sim, { dash: true });
  assert.ok(h.rush && h.dodge > 0 && h.dashCd === DASH.cd, 'Q did not begin a dash');
  assert.equal(hurtHero(sim, 50), 0, 'she was hurt in a dash');
  play(sim, DASH.time + 0.05);
  assert.ok(!h.rush && near(h.x - X0, far, 0.5) && near(h.z, Z0, 0.05) && h.vx === 0, `the dash carried her ${(h.x - X0).toFixed(2)} m, not ${far}`);
  play(sim, DASH.safe);
  assert.equal(hurtHero(sim, 50), 50, 'after the dash she is still not hurt');
  once(sim, { dash: true });
  assert.ok(!h.rush, 'a second dash before its time');
  play(sim, DASH.cd);
  once(sim, { dash: true, mx: -1, mz: 0 });
  assert.ok(h.rush && h.rush.vx < 0 && h.rush.vz === 0, 'the dash does not go the way of the keys');

  const city = alone(), hc = stand(city, HOUSE.x, WALL + 1.5, NORTH);
  once(city, { dash: true });
  play(city, DASH.time + 0.2);
  assert.ok(hc.z > WALL && isFree(W, hc.x, hc.z, 0.1, hc.y), 'the dash carried her into the house');
});

// ---- the mana ----
test('a spell costs mana, which comes back; with too little she is told so; a spell is not cast again before its time; fallen, she casts nothing', () => {
  const sim = alone(), h = stand(sim, X0, Z0, EAST), S = SPELLS.storm;
  once(sim, { spell: 'storm' });
  assert.ok(h.spell && h.spell.kind === 'storm' && near(h.mp, MANA.max - S.mp, 0.01) && near(h.cds.storm, S.cd, 0.01), 'the storm was not cast, or not paid for');
  play(sim, S.time + 0.1);
  const mp = h.mp;
  assert.ok(!h.spell && near(mp, MANA.max - S.mp + MANA.regen * (S.time + 0.1), 0.2), `her mana is ${mp.toFixed(1)}`);
  once(sim, { spell: 'storm' });
  assert.ok(!h.spell && h.mp >= mp, 'the storm was cast again before its time');
  play(sim, S.cd);
  once(sim, { spell: 'storm' });
  assert.ok(h.spell, 'its time over, the storm is not cast');
  play(sim, S.time + 0.1);

  h.mp = SPELLS.lunge.mp - 5;
  once(sim, { spell: 'lunge', aim: EAST });
  assert.ok(!h.spell && !h.rush && h.cds.lunge === 0 && sim.events.at(-1).kind === 'noMana' && near(h.x, X0, 0.01), 'a spell was cast with too little mana, or she was not told');
  play(sim, 30);
  assert.equal(h.mp, MANA.max, 'the mana goes over its most');

  hurtHero(sim, 1e9);
  once(sim, { spell: 'storm', dash: true });
  assert.ok(h.dead && !h.spell && !h.rush && h.mp === MANA.max, 'fallen, she casts');
});

// ---- the spells ----
test('the lunge carries her along her aim through the creatures: a strong blow to each by her way, once; unhurt the while; a wall stops it', () => {
  const sim = alone(), h = stand(sim, X0, Z0, 0), S = SPELLS.lunge, H = sim.monsters.hits;
  const [a, b, aside] = [[3, 0], [6, 1], [5, 9]].map(([dx, dz]) => tame(beast(sim, 'wolf', X0 + dx, Z0 + dz, { hp: 100 })));
  sim.step(NO_INPUT);
  once(sim, { spell: 'lunge', aim: EAST });
  assert.ok(h.spell && h.rush && h.yaw === EAST && near(h.mp, MANA.max - S.mp, 0.2) && near(h.cds.lunge, S.cd, 0.01), 'the lunge did not begin');
  assert.equal(hurtHero(sim, 50), 0, 'she was hurt in the lunge');
  play(sim, S.time + 0.1);
  assert.ok(!h.spell && !h.rush && near(h.x - X0, S.far, 1) && near(h.z, Z0, 0.3), `the lunge carried her ${(h.x - X0).toFixed(2)} m, ${(h.z - Z0).toFixed(2)} m aside`);
  assert.ok(near(lost(a), SLASH.dmg * S.dmg) && near(lost(b), SLASH.dmg * S.dmg) && lost(aside) === 0, `the wolves by her way lost ${lost(a)} and ${lost(b)}, the one aside ${lost(aside)}`);
  assert.ok(H.length === 2 && H.every(x => x.kind === 'lunge'));

  const city = alone(), hc = stand(city, HOUSE.x, WALL + 3, NORTH);
  once(city, { spell: 'lunge', aim: NORTH });
  play(city, S.time + 0.2);
  assert.ok(hc.z > WALL && isFree(W, hc.x, hc.z, 0.1, hc.y) && !hc.spell, 'the lunge carried her into the house');
});

test('the storm strikes everybody round her four times, a light blow each; she walks the while and does not swing', () => {
  const { sim, h, them: [ahead, behind, far], H } = field('wolf', 3, -3, 25), S = SPELLS.storm, blows = Math.round(S.time / S.every);
  once(sim, { spell: 'storm' });
  play(sim, S.time + 0.1);
  assert.ok(!h.spell && near(lost(ahead), blows * SLASH.dmg * S.dmg) && near(lost(behind), blows * SLASH.dmg * S.dmg) && lost(far) === 0, `the wolves by her lost ${lost(ahead)} and ${lost(behind)}, the far one ${lost(far)}`);
  assert.ok(H.length === 2 * blows && H.every(b => b.kind === 'storm'));

  const walk = alone(), hw = stand(walk, X0, Z0, EAST);
  once(walk, { spell: 'storm' });
  play(walk, S.time / 2, { ...go(1, 0, false), attack: true, aim: EAST });
  assert.ok(hw.spell && hw.swing < 0 && hw.x - X0 > HERO.walk * S.time * 0.4, 'in the storm she stands, or swings her blade');
});

test('the phantom rush: six blows, she by a creature at each, unhurt; one creature takes them all; a fallen one ends it; nobody near, it is not cast', () => {
  const S = SPELLS.phantom, blow = SLASH.dmg * S.dmg;
  const lone = alone(), hl = stand(lone, X0, Z0, EAST);
  once(lone, { spell: 'phantom' });
  assert.ok(!hl.spell && hl.mp === MANA.max && hl.cds.phantom === 0 && lone.events.at(-1).kind === 'noFoe', 'the rush was cast at nobody, or paid for');

  const { sim, h, them: [a, b], H } = field('wolf', 6, 11);
  once(sim, { spell: 'phantom' });
  assert.ok(h.spell && near(flat(h, a), a.r + 1, 0.3) && near(h.mp, MANA.max - S.mp, 0.2), `at the first blow she is ${flat(h, a).toFixed(2)} m from the nearest wolf`);
  assert.equal(hurtHero(sim, 50), 0, 'she was hurt in the rush');
  play(sim, S.hits * S.every + 0.2);
  assert.ok(!h.spell && H.length === S.hits && H.every(x => x.kind === 'phantom' && near(x.dmg, blow)), `${H.length} blows of the rush`);
  assert.ok(near(lost(a), 3 * blow) && near(lost(b), 3 * blow), `the two wolves lost ${lost(a)} and ${lost(b)}: not three blows each`);

  const one = field('wolf', 6);
  once(one.sim, { spell: 'phantom' });
  play(one.sim, S.hits * S.every + 0.2);
  assert.ok(near(lost(one.them[0]), S.hits * blow), 'a creature alone does not take all the blows');

  const weak = alone(), hw = stand(weak, X0, Z0, EAST), wolf = tame(beast(weak, 'wolf', X0 + 6, Z0));
  weak.step(NO_INPUT);
  once(weak, { spell: 'phantom' });
  play(weak, 3 * S.every);
  assert.ok(wolf.dead && !hw.spell && weak.monsters.hits.length === 2, 'the wolf fallen, the rush goes on');
});

// ---- a leader ----
test('a leader\'s guard: a blow takes half and wears it, a heavy one the more; worn through, the leader stands stunned and takes double; then it is whole again', () => {
  const sim = alone(), h = stand(sim, X0, Z0, EAST), boss = leader(sim, 4), G = RAID.guard, M = sim.monsters;
  sim.step(NO_INPUT);
  assert.equal(M.damage(boss, 100, 'hero'), 100 * G.shut);
  assert.equal(boss.guard, G.max - G.wear.slash);
  assert.equal(M.damage(boss, 100, 'pet'), 100 * G.shut);
  M.damage(boss, 100, 'hero', false, 'heavy');
  assert.ok(near(boss.guard, G.max - G.wear.slash - G.wear.pet - G.wear.heavy) && boss.open === 0 && G.wear.heavy > G.wear.slash);
  while (boss.open === 0) M.damage(boss, 100, 'hero', false, 'lunge');
  assert.ok(boss.open === G.open && boss.guard === G.max && sim.events.at(-1).kind === 'raidOpen', 'its guard worn through, the leader is not open');
  assert.equal(M.damage(boss, 100, 'hero'), 100 * G.openK);
  assert.equal(boss.guard, G.max, 'a blow at the open leader wears the guard it has not got back yet');
  const at = { x: boss.x, z: boss.z }, hp = h.hp;
  play(sim, G.open - 0.2);
  assert.ok(flat(boss, at) === 0 && h.hp === hp && boss.open > 0, 'stunned, the leader walks or strikes');
  play(sim, 0.4);
  assert.ok(boss.open === 0 && M.damage(boss, 100, 'hero') === 100 * G.shut, 'its time over, the leader is still open');
  assert.ok(until(sim, 12, () => h.hp < hp), 'awake again, the leader does not strike');
  assert.equal(M.damage(beast(sim, 'wolf', X0 - 20, Z0), 100, 'hero', false, 'heavy'), 100, 'a plain creature has a guard');
});

test('a leader\'s rage: under two thirds and under a third of its health she is told, once each, and it strikes the oftener', () => {
  const sim = alone(), boss = (stand(sim, X0, Z0, EAST), leader(sim, 4)), M = sim.monsters, S = SPECIES.orc;
  const told = s => s.events.filter(e => e.kind === 'raidStage').map(e => e.stage);
  boss.hp = boss.max * RAID.stages[0] + 1;
  M.damage(boss, 10, 'hero');
  M.damage(boss, 10, 'hero');
  assert.ok(boss.stage === 1);
  assert.deepEqual(told(sim), [1]);
  boss.hp = boss.max * RAID.stages[1] + 1;
  M.damage(boss, 10, 'hero');
  assert.deepEqual(told(sim), [1, 2]);
  boss.hp = 1;
  M.damage(boss, 10, 'hero');
  assert.ok(boss.dead && told(sim).length === 2, 'the blow that fells it is told as a rage');

  // one blow through both marks: told once, of the last
  const big = alone(), b2 = (stand(big, X0, Z0, EAST), leader(big, 4));
  b2.open = 1;
  b2.hp = b2.max * RAID.stages[0] + 1;
  big.monsters.damage(b2, b2.max * 0.25, 'hero');
  assert.ok(b2.stage === 2);
  assert.deepEqual(told(big), [2]);

  // the s from one of its blows to the next, by its rage
  const pace = stage => {
    const s = alone(), b = (stand(s, X0, Z0, EAST), tame(leader(s, 4)));
    b.slamCd = 1e9; // (its plain blows only: their pace is what is measured)
    b.stage = stage;
    s.monsters.damage(b, 1, 'hero');
    assert.ok(until(s, 10, () => b.swing >= 0) && until(s, 5, () => b.swing < 0), 'the leader does not strike');
    return b.cd;
  };
  assert.ok(RAID.rage < 1 && near(pace(0), S.bat, 0.05) && near(pace(2), S.bat * RAID.rage ** 2, 0.05), `calm it strikes every ${pace(0).toFixed(2)} s, in its last rage every ${pace(2).toFixed(2)} s`);
});

run();
