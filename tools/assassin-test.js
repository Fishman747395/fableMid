// The checks of the assassin, run in Node with no browser:  node tools/assassin-test.js
// Her daggers and the marks they lay, the blow in the back, the stealth, and her six spells: the shadow step, the
// finisher, the smoke bomb, the stealth, the poison, the mark of death. Played like tools/archer-test.js, with the
// same helpers (tools/lib/creatures.js).
import assert from 'node:assert/strict';
import { HERO, SLASH, DUMMY, MANA } from '../shared/config/core.js';
import { AIL, RAID, FIGHT, SPECIES } from '../shared/config/bestiary.js';
import { CLASSES, CLASS_KEYS, ASSASSIN } from '../shared/config/classes.js';
import { NO_INPUT } from '../shared/sim.js';
import { setClass } from '../shared/classes.js';
import { hurtHero } from '../shared/life.js';
import { test, input, play, until, flat, alone, stand, beast, W, X0, Z0, HOUSE, run } from './lib/creatures.js';

const EAST = Math.PI / 2, WEST = -Math.PI / 2; // the yaws that look along +x (down the runway) and along −x (back at her)
const near = (a, b, by = 1e-6) => Math.abs(a - b) <= by;
const once = (sim, over) => sim.step(input(over)); // a key pressed for one step
const tame = m => Object.assign(m, { dmg: 0 }); // a creature that does not hurt
const BLOW = SLASH.dmg, STAB = BLOW * ASSASSIN.stab.dmg; // her blade's blow with nothing on her, and a dagger's
const stabs = input({ attack: true, aim: EAST }); // her daggers, every stab they can make, down the runway
const lost = m => m.max - m.hp;
const told = sim => sim.events.at(-1) && sim.events.at(-1).kind;
/** An assassin on the runway, looking down it. */
function she() {
  const sim = alone(), h = stand(sim, X0, Z0, EAST);
  setClass(sim, 'assassin');
  h.calm = 99; // (nothing has struck her for a long while: she may hide)
  return { sim, h, H: sim.monsters.hits };
}
/** A strong creature that does not hurt and does not move, looking at where she starts (its back away from her). */
function still(sim, kind, dx, dz = 0, yaw = WEST) {
  const m = tame(beast(sim, kind, X0 + dx, Z0 + dz, { hp: 100 }));
  sim.monsters.afflict(m, 'stun', 600);
  m.yaw = yaw;
  return m;
}
/** An assassin and such creatures `dx` m before her. */
function duel(kind, ...dxs) {
  const g = she(), them = dxs.map(dx => still(g.sim, kind, dx));
  g.sim.step(NO_INPUT); // (the creatures about her are counted once a step: now her daggers find them)
  return { ...g, them };
}
/** A leader of an invasion before her: it does not hurt. */
const leader = (sim, dx) => tame(sim.monsters.add('orc', X0 + dx, Z0, { raid: true, boss: true, k: 3, hp: RAID.hp, dmg: RAID.dmg }));
/** A spell of hers, ready and paid for, cast along an aim. */
const cast = (sim, spell, aim = EAST) => ((sim.hero.cds[spell] = 0), (sim.hero.mp = MANA.max), once(sim, { spell, aim }));
/** One stab the way she looks, that lands: its note. */
function stab(sim) {
  const H = sim.monsters.hits, n = sim.monsters.struck, click = input({ attack: true, aim: sim.hero.yaw });
  assert.ok(until(sim, 1, () => H.some(x => x.n > n && x.kind === 'stab'), i => (i === 0 ? click : NO_INPUT)), 'the dagger did not land');
  play(sim, ASSASSIN.stab.cd); // (the next one is ready)
  return H.findLast(x => x.kind === 'stab');
}

// ---- the class ----
test('the assassin is a class: C comes to her in turn after the archer; her spells are her own, six on the keys', () => {
  const sim = alone(), h = stand(sim, X0, Z0, EAST);
  assert.equal(CLASS_KEYS.slice(0, 3).join(), 'blade,archer,assassin');
  once(sim, { swap: true });
  once(sim, { swap: true });
  assert.ok(h.cls === 'assassin' && told(sim) === 'class' && sim.events.at(-1).cls === 'assassin', 'C twice did not make her the assassin');
  assert.equal(Object.keys(h.cds).join(), CLASSES.assassin.spells.join());
  assert.ok(CLASSES.assassin.spells.length <= 7 && CLASSES.assassin.spells.every(k => ASSASSIN[k] && ASSASSIN[k].mp > 0 && ASSASSIN[k].cd > 0), 'a spell of hers has no numbers');
  const mp = h.mp;
  once(sim, { spell: 'lunge', aim: EAST });
  once(sim, { spell: 'aimed', aim: EAST });
  assert.ok(!h.rush && !h.spell && h.mp >= mp, 'the assassin cast a spell of another class');
  h.unseen = 5;
  h.venom = 5;
  once(sim, { swap: true });
  assert.ok(h.cls !== 'assassin' && h.unseen === 0 && h.venom === 0, 'C did not make her the next class, or that one is unseen with poisoned daggers');
  for (let i = CLASS_KEYS.indexOf(h.cls); i < CLASS_KEYS.length; i++) once(sim, { swap: true }); // (through the classes after her, and round to the first)
  assert.equal(h.cls, 'blade', 'C did not bring the blade back');
});

// ---- the daggers and the marks ----
test('the left button stabs: quick, weaker than the blade, one hand after the other, no chain; the nearest creature only', () => {
  const g = she(), { sim, h, H } = g, S = ASSASSIN.stab;
  const a = still(sim, 'yeti', 2), b = still(sim, 'yeti', 2.2, 1.6);
  sim.step(NO_INPUT);
  assert.ok(flat(b, h) - b.r < S.range && flat(a, h) < flat(b, h), 'the second creature of this test is not within her daggers\' reach, behind the first');
  once(sim, stabs);
  assert.ok(h.swing === 0 && near(h.cast, S.cast) && !H.length, 'the click did not begin a stab');
  assert.ok(until(sim, 0.3, () => H.length === 1), 'the dagger did not land');
  assert.ok(H[0].kind === 'stab' && near(H[0].dmg, STAB) && !H[0].crit && lost(a) > 0 && lost(b) === 0, `the stab took ${H[0].dmg} of the nearest, ${lost(b)} of the one behind it`);
  const hands = new Set([h.combo]), t0 = sim.tick;
  assert.ok(until(sim, 4, () => (hands.add(h.combo), H.length >= 7), stabs), 'seven stabs did not land');
  const secs = (sim.tick - t0) / 60;
  assert.ok(H.every(x => x.kind === 'stab' && near(x.dmg, STAB)) && hands.size === 2, 'her stabs are a chain (one is harder than another), or one hand makes them all');
  assert.ok(near(secs, 6 * S.cd, 0.2) && S.cd < SLASH.cd && S.dmg < 1, `six stabs more took ${secs.toFixed(2)} s`);
  // she is quick on her feet while she stabs
  play(sim, S.cd);
  once(sim, input({ attack: true, aim: EAST, mx: -1, mz: 0 }));
  play(sim, 0.1, input({ mx: -1, mz: 0 }));
  assert.ok(h.swing >= 0 && near(Math.hypot(h.vx, h.vz), HERO.walk * S.move, 0.01), `stabbing, she walks at ${Math.hypot(h.vx, h.vz).toFixed(2)} m/s`);

  // the dummies by the start
  const yard = she(), d = yard.sim.dummies[0];
  stand(yard.sim, d.x - 2, d.z, EAST);
  assert.ok(until(yard.sim, 1, () => d.hp < DUMMY.hp, stabs) && d.hit > 0, 'a dagger did not hit a dummy');
  assert.ok(until(yard.sim, 6, () => d.down > 0, stabs), 'her daggers did not fell a dummy');
});

test('every stab that lands lays a mark, five at most; the marks fade a while after the last', () => {
  const { sim, them: [yeti] } = duel('yeti', 2.5), M = ASSASSIN.mark;
  for (let i = 1; i <= M.most + 2; i++) (stab(sim), assert.equal(yeti.marks, Math.min(i, M.most), `after ${i} stabs`));
  assert.ok(near(yeti.markT, M.secs, ASSASSIN.stab.cd + 0.05), 'a new mark does not make them all hold again');
  play(sim, M.secs - ASSASSIN.stab.cd - 0.5);
  assert.equal(yeti.marks, M.most, 'the marks faded before their time');
  play(sim, 1);
  assert.equal(yeti.marks, 0, 'the marks hold for ever');
  // a stab at the air marks nobody
  const far = duel('yeti', 6);
  play(far.sim, 1, stabs);
  assert.ok(far.them[0].marks === 0 && !far.H.length, 'a stab out of reach landed');
});

test('a blow in the back takes more; from the front and from the side it does not', () => {
  const dmg = yaw => {
    const g = she(), m = still(g.sim, 'yeti', 2.5, 0, yaw);
    g.sim.step(NO_INPUT);
    return stab(g.sim).dmg / (m.max - m.hp > 0 ? STAB : NaN);
  };
  assert.ok(near(dmg(WEST), 1) && near(dmg(0), 1), `in the face ×${dmg(WEST)}, in the side ×${dmg(0)}`);
  assert.ok(near(dmg(EAST), ASSASSIN.back.k), `in the back ×${dmg(EAST)}, not ×${ASSASSIN.back.k}`);
});

// ---- the stealth ----
test('the stealth: a creature that would go for the blade does not notice her; her first blow is a sure critical one and ends it', () => {
  const S = ASSASSIN.stealth, far = SPECIES.wolf.aggro - 4;
  // (the blade, for the difference)
  const plain = alone();
  stand(plain, X0, Z0, EAST);
  const hound = tame(beast(plain, 'wolf', X0 + far, Z0));
  play(plain, 0.5);
  assert.equal(hound.foe, 'hero', 'the wolf of this test does not notice a hero it sees');

  const { sim, h, H } = she();
  once(sim, { spell: 'stealth', aim: EAST });
  assert.ok(near(h.unseen, S.secs, 0.02) && near(h.mp, MANA.max - S.mp, 0.2) && h.cds.stealth > 0 && sim.events.some(e => e.kind === 'stealth'), 'the key did not hide her');
  const wolf = tame(beast(sim, 'wolf', X0 + far, Z0));
  wolf.yaw = WEST;
  play(sim, 2);
  assert.ok(wolf.foe === null && near(wolf.x, X0 + far, 0.01), 'the wolf noticed her, unseen');
  // she walks up to it and stabs
  stand(sim, wolf.x - 1.6, Z0, EAST);
  const hit = stab(sim);
  assert.ok(hit.crit && near(hit.dmg, STAB * FIGHT.crit) && h.unseen === 0 && wolf.foe === 'hero', `out of the shadow her stab took ${hit.dmg} (crit: ${hit.crit}); she is ${h.unseen ? 'still unseen' : 'seen'}`);
  wolf.yaw = WEST;
  const next = stab(sim);
  assert.ok(!next.crit && next.dmg <= STAB * ASSASSIN.back.k + 1e-6, 'her second stab is a sure critical one too');
  assert.equal(H.filter(x => x.crit).length, 1);
});

test('the stealth ends with a blow she takes, and with its time; a creature already after her is not fooled', () => {
  const S = ASSASSIN.stealth, far = SPECIES.wolf.aggro - 4, { sim, h } = she();
  cast(sim, 'stealth');
  hurtHero(sim, 10);
  assert.equal(h.unseen, 0, 'struck, she is still unseen');
  // struck a moment ago she cannot hide: nothing is spent, and she is told how long to wait
  play(sim, S.calm - 1.5);
  cast(sim, 'stealth');
  assert.ok(h.unseen === 0 && near(h.mp, MANA.max, 0.2) && h.cds.stealth === 0 && sim.events.at(-1).kind === 'noCalm' && sim.events.at(-1).secs === 2, 'she hid a moment after a blow, or paid for the try, or was not told why not');
  play(sim, 1.6);
  cast(sim, 'stealth');
  assert.ok(h.unseen > 0, 'five seconds after the blow she still cannot hide');
  const wolf = tame(beast(sim, 'wolf', X0 + far, Z0));
  sim.monsters.afflict(wolf, 'slow', 600); // (it must not reach her in this test)
  play(sim, S.secs - 0.5);
  assert.ok(h.unseen > 0 && wolf.foe === null, 'the stealth ended before its time');
  play(sim, 0.7);
  assert.ok(h.unseen === 0 && wolf.foe === 'hero', 'the stealth holds for ever, or the wolf does not notice her when it is over');

  const b = she(), chaser = tame(beast(b.sim, 'wolf', X0 + far, Z0));
  play(b.sim, 0.3);
  assert.equal(chaser.foe, 'hero');
  const from = flat(chaser, b.h);
  cast(b.sim, 'stealth');
  play(b.sim, 0.5);
  assert.ok(chaser.foe === 'hero' && flat(chaser, b.h) < from - 2 && b.h.unseen > 0, 'a creature that was after her lost her when she hid');
  // at the wheel she is seen
  b.h.inCar = true;
  b.sim.step(NO_INPUT);
  assert.equal(b.h.unseen, 0, 'she is unseen at the wheel');
});

// ---- the spells ----
test('the shadow step: she stands behind the creature in her aim, looking at its back, unhurt for a moment; its blow is lost', () => {
  const S = ASSASSIN.shadow, { sim, h, them: [yeti], H } = duel('yeti', 10);
  yeti.swing = 0.2; // (it was winding up a blow)
  once(sim, { spell: 'shadow', aim: EAST });
  const e = sim.events.at(-1);
  assert.ok(near(h.x, yeti.x + yeti.r + S.behind + HERO.r, 0.01) && near(h.z, Z0, 0.01) && near(h.yaw, WEST), `she stands at ${(h.x - yeti.x).toFixed(2)}, ${(h.z - Z0).toFixed(2)} of it, looking ${h.yaw.toFixed(2)}`);
  assert.ok(near(h.mp, MANA.max - S.mp, 0.2) && h.cds.shadow > 0 && yeti.swing === -1, 'the step was not paid for, or the creature\'s blow is still wound up');
  assert.ok(e.kind === 'shadow' && near(e.x0, X0) && near(e.x, h.x) && near(e.z, h.z), 'the page is not told from where to where she stepped');
  assert.equal(hurtHero(sim, 50), 0, 'she was hurt as she stepped');
  // behind it, her stab takes more
  const hit = stab(sim);
  assert.ok(near(hit.dmg, STAB * ASSASSIN.back.k) && H.length === 1, `behind it her stab took ${hit.dmg}`);
  play(sim, S.safe);
  assert.ok(hurtHero(sim, 50) > 0, 'she is unhurt for ever after the step');

  // nobody within her aim: nothing is cast, nothing is paid
  for (const [dx, dz] of [[S.far + 4, 0], [3, 9]]) {
    const g = she();
    still(g.sim, 'yeti', dx, dz);
    g.sim.step(NO_INPUT);
    once(g.sim, { spell: 'shadow', aim: EAST });
    assert.ok(near(g.h.x, X0) && g.h.mp === MANA.max && g.h.cds.shadow === 0 && told(g.sim) === 'noAim', `she stepped to a creature ${dx}, ${dz} m off her aim`);
  }
});

test('the shadow step does not go through a wall', () => {
  // (round a house's corner: she by its east wall, the creature by its south one)
  const sim = alone(), ex = HOUSE.x + HOUSE.w / 2, sz = HOUSE.z + HOUSE.d / 2;
  const h = stand(sim, ex + 3, sz - 5, 0);
  setClass(sim, 'assassin');
  const hid = tame(beast(sim, 'yeti', ex - 5, sz + 3, { hp: 100 }));
  sim.monsters.afflict(hid, 'stun', 600);
  sim.step(NO_INPUT);
  const d = flat(hid, h), aim = Math.atan2(hid.x - h.x, hid.z - h.z);
  assert.ok(d < ASSASSIN.shadow.far && W.col.ray(h.x, h.z, (hid.x - h.x) / d, (hid.z - h.z) / d, d) < d, 'the creature of this test is not behind a corner, within the step\'s reach');
  const at = { x: h.x, z: h.z };
  once(sim, { spell: 'shadow', aim });
  assert.ok(flat(h, at) < 0.01 && h.mp === MANA.max && told(sim) === 'noAim', 'she stepped through a house');
});

test('the finisher spends the marks of the creature before her: the more marks, the harder; no mark: nothing', () => {
  const S = ASSASSIN.finisher, blow = n => {
    const { sim, h, them: [yeti], H } = duel('yeti', 2.5);
    Object.assign(yeti, { marks: n, markT: 5 });
    once(sim, { spell: 'finisher', aim: EAST });
    const e = sim.events.find(x => x.kind === 'finisher');
    assert.ok(H.length === 1 && H[0].kind === 'finisher' && yeti.marks === 0 && e && e.marks === n && near(h.mp, MANA.max - S.mp, 0.2) && h.cds.finisher > 0, `with ${n} marks the finisher did not land, or left the marks`);
    return H[0].dmg;
  };
  for (const n of [1, 3, 5]) assert.ok(near(blow(n), BLOW * (S.dmg + S.per * n)), `with ${n} marks it took ${blow(n)}, not ${BLOW * (S.dmg + S.per * n)}`);

  const none = duel('yeti', 2.5);
  once(none.sim, { spell: 'finisher', aim: EAST });
  assert.ok(!none.H.length && none.h.mp === MANA.max && none.h.cds.finisher === 0 && told(none.sim) === 'noMarks', 'with no mark the finisher was cast, or she was not told why not');
  // a marked creature out of her reach is not one to finish
  const off = duel('yeti', 7);
  Object.assign(off.them[0], { marks: 5, markT: 9 });
  once(off.sim, { spell: 'finisher', aim: EAST });
  assert.ok(!off.H.length && off.them[0].marks === 5 && told(off.sim) === 'noMarks', 'the finisher reached a creature 7 m away');
  // by her own daggers: five stabs, then the finisher
  const { sim, them: [yeti], H } = duel('yeti', 2.5);
  for (let i = 0; i < 5; i++) stab(sim);
  cast(sim, 'finisher');
  assert.ok(near(H.at(-1).dmg, BLOW * (S.dmg + S.per * 5)) && near(lost(yeti), 5 * STAB + H.at(-1).dmg), 'five stabs and the finisher: not the blows they should be');
});

test('the smoke bomb: those in the cloud that were after her let her go and are blind; she is unseen a while; one outside keeps her', () => {
  const S = ASSASSIN.smoke, { sim, h } = she();
  const a = tame(beast(sim, 'wolf', X0 + 3, Z0)), b = tame(beast(sim, 'wolf', X0 + 3.5, Z0 + 2.5)), c = tame(beast(sim, 'wolf', X0 + S.r + 6, Z0));
  for (const m of [a, b, c]) sim.monsters.afflict(m, 'slow', 600);
  sim.step(NO_INPUT);
  sim.step(NO_INPUT);
  assert.ok([a, b, c].every(m => m.foe === 'hero'), 'the wolves of this test are not after her');
  sim.monsters.afflict(c, 'stun', 600); // (the one outside must not come and strike her: a blow would show her)
  once(sim, { spell: 'smoke', aim: EAST });
  const cloud = sim.assassin.smokes[0];
  assert.ok(cloud && near(cloud.x, X0) && near(cloud.z, Z0) && told(sim) === 'smoke' && near(h.mp, MANA.max - S.mp, 0.2), 'the smoke is not at her feet');
  assert.ok(a.foe === null && b.foe === null && c.foe === 'hero', 'those in the smoke did not let her go, or the one outside did');
  assert.ok(a.ail.blind > 0 && b.ail.blind > 0 && c.ail.blind === 0 && near(h.unseen, S.hide, 0.02), 'those in the smoke are not blind, or she is not unseen');
  play(sim, S.hide - 0.3);
  assert.ok(a.foe === null && b.foe === null && a.ail.blind > S.blind - 0.1, 'in the smoke a wolf found her again, or sees');
  play(sim, 0.5);
  assert.ok(a.foe === 'hero' && b.foe === 'hero' && h.unseen === 0, 'seen again, she is not found by those by her');
  play(sim, S.life - S.hide);
  assert.ok(!sim.assassin.smokes.length, 'the smoke hangs for ever');
  play(sim, S.blind + 0.1);
  assert.equal(a.ail.blind, 0, 'the smoke gone, the wolf is blind for ever');
  // one more cloud than may hang: the oldest is gone
  for (let i = 0; i <= S.most; i++) (stand(sim, X0 + i * 12, Z0, EAST), cast(sim, 'smoke'));
  assert.ok(sim.assassin.smokes.length === S.most && near(sim.assassin.smokes[0].x, X0 + 12), 'one cloud more than may hang, and the oldest stays');
});

test('the poison: for a while every stab that lands poisons, and the poison is her blow', () => {
  const P = ASSASSIN.poison, { sim, h, them: [yeti], H } = duel('yeti', 2.5);
  stab(sim);
  assert.equal(yeti.ail.burn, 0, 'her daggers poison with no poison on them');
  once(sim, { spell: 'poison', aim: EAST });
  assert.ok(near(h.venom, P.secs, 0.02) && told(sim) === 'venom' && near(h.mp, MANA.max - P.mp, 0.5), 'the key did not poison her daggers');
  stab(sim);
  assert.ok(near(yeti.ail.burn, P.burn, ASSASSIN.stab.cd + 0.05) && near(yeti.burn, STAB * P.k) && yeti.burnBy === 'hero', `a poisoned stab: the creature loses ${yeti.burn} a second for ${yeti.ail.burn.toFixed(1)} s`);
  play(sim, 1.2);
  const bites = H.filter(x => x.kind === 'burn');
  assert.ok(bites.length >= 2 && bites.every(x => x.by === 'hero' && near(x.dmg, STAB * P.k * AIL.tick)), 'the poison does not bite, or its bites are not hers');
  play(sim, P.secs + P.burn);
  assert.ok(h.venom === 0 && yeti.ail.burn === 0, 'the poison is on her daggers for ever');
  stab(sim);
  assert.equal(yeti.ail.burn, 0, 'her daggers poison when the poison is gone');
});

test('the mark of death: every blow takes more of the marked; at the end a share of all it lost falls on it once more', () => {
  const S = ASSASSIN.doom, { sim, h, them: [yeti], H } = duel('yeti', 8);
  once(sim, { spell: 'doom', aim: EAST });
  const D = sim.assassin.doom;
  assert.ok(D && D.id === yeti.id && near(yeti.ail.soft, S.secs, 0.02) && told(sim) === 'doom' && near(h.mp, MANA.max - S.mp, 0.2) && h.cds.doom > 0 && !H.length, 'the mark of death is not on the creature in her aim');
  const took = sim.monsters.damage(yeti, 100, 'hero') + sim.monsters.damage(yeti, 50, 'pet');
  assert.ok(near(took, 150 * AIL.soft), `marked, it took ${took} of two blows of 100 and 50`);
  play(sim, S.secs - 0.2);
  assert.ok(sim.assassin.doom && H.length === 2, 'the mark of death fell before its time');
  play(sim, 0.3);
  const end = H.at(-1), e = sim.events.at(-1);
  assert.ok(!sim.assassin.doom && end.kind === 'doom' && near(end.dmg, took * S.share) && near(lost(yeti), took * (1 + S.share)), `at its end the mark took ${end.dmg}, not ${took * S.share}`);
  // (told where the yeti was struck: its side towards her is the blow's note; thrown up by it, it lies further off)
  assert.ok(e.kind === 'doomEnd' && e.dmg === Math.round(end.dmg) && near(e.x, end.x + yeti.r) && yeti.x > e.x, 'the page is not told of the mark\'s end');

  // the marked falls before the end: the mark is gone with it; nobody in her aim: nothing is cast
  const b = duel('wolf', 8);
  cast(b.sim, 'doom');
  b.sim.monsters.damage(b.them[0], 1e9, 'hero');
  play(b.sim, S.secs + 0.5);
  assert.ok(!b.sim.assassin.doom && b.H.length === 1 && !b.sim.events.some(x => x.kind === 'doomEnd'), 'the mark of death struck a fallen creature');
  const c = she();
  once(c.sim, { spell: 'doom', aim: EAST });
  assert.ok(!c.sim.assassin.doom && c.h.mp === MANA.max && c.h.cds.doom === 0 && told(c.sim) === 'noAim', 'the mark of death was laid on nobody');
});

test('out of the shadow, behind its back: the stealth, the shadow step and a stab are one blow of four stabs', () => {
  const { sim, h, them: [yeti] } = duel('yeti', 10);
  cast(sim, 'stealth');
  cast(sim, 'shadow');
  assert.ok(h.unseen > 0 && h.x > yeti.x, 'the shadow step showed her');
  const hit = stab(sim);
  assert.ok(hit.crit && near(hit.dmg, STAB * FIGHT.crit * ASSASSIN.back.k) && yeti.marks === 1, `the blow out of the shadow in the back took ${hit.dmg}`);
});

test('a leader of an invasion: her daggers wear its guard, the smoke does not fool it, the mark of death holds half the time', () => {
  const G = RAID.guard, { sim, h, H } = she(), boss = leader(sim, 3.5);
  sim.step(NO_INPUT);
  boss.foe = 'hero';
  boss.slamCd = 600; // (its blow on a circle would show her: this test is of her blows)
  stab(sim);
  assert.ok(near(boss.guard, G.max - G.wear.stab) && near(H[0].dmg, STAB * G.shut) && boss.marks === 1, 'a stab does not wear a leader\'s guard, or does not mark it');
  cast(sim, 'smoke');
  assert.ok(boss.foe === 'hero' && near(boss.ail.blind, ASSASSIN.smoke.blind * AIL.boss, 0.02) && boss.ail.stun === 0, 'the smoke fooled a leader, or it is not blind for half the time');
  assert.ok(!sim.monsters.afflict(boss, 'stun', 3), 'a leader was stunned');
  boss.marks = 5;
  boss.guard = G.max;
  cast(sim, 'finisher', Math.atan2(boss.x - h.x, boss.z - h.z));
  assert.ok(H.at(-1).kind === 'finisher' && near(boss.guard, G.max - G.wear.finisher), 'the finisher does not wear a leader\'s guard as a heavy blow');
  cast(sim, 'doom', Math.atan2(boss.x - h.x, boss.z - h.z));
  assert.ok(sim.assassin.doom.id === boss.id && near(boss.ail.soft, ASSASSIN.doom.secs * AIL.boss, 0.02), 'the mark of death on a leader');
  cast(sim, 'shadow', Math.atan2(boss.x - h.x, boss.z - h.z));
  assert.ok(flat(h, boss) > boss.r && told(sim) === 'shadow', 'she cannot step behind a leader');
});

test('with no mana a spell is not cast and she is told so; a spell that waits is not cast again', () => {
  for (const spell of CLASSES.assassin.spells) {
    const { sim, h, them: [yeti] } = duel('yeti', 2.5), S = ASSASSIN[spell];
    yeti.marks = 3;
    yeti.markT = 9;
    h.mp = S.mp - 1;
    once(sim, { spell, aim: EAST });
    assert.ok(h.cds[spell] === 0 && told(sim) === 'noMana' && h.mp < S.mp && !sim.monsters.hits.length, `«${spell}» was cast with no mana, or nothing was said`);
    cast(sim, spell);
    assert.ok(near(h.cds[spell], S.cd, 0.02) && near(h.mp, MANA.max - S.mp, 0.2), `«${spell}» was not cast with the mana for it`);
    const n = sim.told;
    yeti.marks = 3;
    h.mp = MANA.max;
    once(sim, { spell, aim: EAST });
    assert.ok(h.mp > MANA.max - 1 && sim.told === n, `«${spell}» was cast again before its time`);
  }
});

test('the same inputs give the same assassin\'s fight (what a server and a replay need)', () => {
  const game = () => {
    const sim = alone();
    stand(sim, X0, Z0, EAST).calm = 99; // (she begins unhurt: she may hide)
    setClass(sim, 'assassin');
    for (const dx of [3, 5, 9, 13]) beast(sim, 'wolf', X0 + dx, Z0 + (dx % 3) - 1, { hp: 6 });
    const keys = { 10: 'stealth', 40: 'shadow', 120: 'poison', 300: 'finisher', 480: 'doom', 780: 'smoke' }, kinds = new Set();
    for (let i = 0; i < 840; i++) {
      sim.step(input({ attack: i % 3 === 0, aim: EAST + Math.sin(i / 40) * 0.6, spell: keys[i] || null, mx: i > 800 ? -1 : 0 }));
      kinds.add(sim.events.at(-1) && sim.events.at(-1).kind);
    }
    return { kinds, state: JSON.stringify([sim.hero, sim.assassin.smokes, sim.assassin.doom, sim.monsters.loose, sim.monsters.hits, sim.events]) };
  };
  const a = game();
  assert.ok(a.state === game().state && JSON.parse(a.state)[4].some(x => x.kind === 'stab'), 'two games of the same inputs differ, or nothing was stabbed in them');
  assert.ok(['stealth', 'shadow', 'venom', 'doom', 'smoke'].every(k => a.kinds.has(k)), `the game of this test did not cast her spells: ${[...a.kinds]}`);
});

run();
