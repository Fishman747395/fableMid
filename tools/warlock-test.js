// The checks of the warlock, run in Node with no browser:  node tools/warlock-test.js
// Her bolt of shadow (it flies straight and takes the more of a cursed creature), her two curses (the agony; the
// plague, which passes on when its bearer falls), the leech, the rune of stunning, the sleep that any blow ends,
// the blood toll and the reaping. Played like tools/healer-test.js, with the same helpers (tools/lib/creatures.js).
import assert from 'node:assert/strict';
import { SLASH, DUMMY, MANA } from '../shared/config/core.js';
import { RAID, SPECIES } from '../shared/config/bestiary.js';
import { CLASSES, CLASS_KEYS, WARLOCK, HEALER } from '../shared/config/classes.js';
import { NO_INPUT } from '../shared/sim.js';
import { setClass, pickClass } from '../shared/classes.js';
import { test, input, play, until, flat, alone, stand, beast, petOf, W, X0, Z0, HOUSE, run } from './lib/isle.js';

const EAST = Math.PI / 2, WEST = -Math.PI / 2; // the yaws that look along +x (down the runway) and along −x (back at her)
const near = (a, b, by = 1e-6) => Math.abs(a - b) <= by;
const once = (sim, over) => sim.step(input(over)); // a key pressed for one step
const tame = m => Object.assign(m, { dmg: 0 }); // a creature that does not hurt
const BLOW = SLASH.dmg, BOLT = BLOW * WARLOCK.shade.dmg, E = WARLOCK.curse.every; // her blade's blow with nothing on her, a bolt's, s between two bites
const bolts = input({ attack: true, aim: EAST }); // her bolts, every one she can cast, down the runway
const lost = m => m.max - m.hp;
const told = sim => sim.events.at(-1) && sim.events.at(-1).kind;
const sorts = (L, m) => L.on(m).map(c => c.sort).sort().join();
/** A warlock on the runway, looking down it. */
function she() {
  const sim = alone(), h = stand(sim, X0, Z0, EAST);
  setClass(sim, 'warlock');
  return { sim, h, H: sim.monsters.hits, L: sim.warlock, max: sim.loot.hpMax };
}
/** She is left with this much health (and it does not come back by itself: the calm she heals in is far off). */
const wound = (h, hp) => Object.assign(h, { hp, calm: -600 });
/** A strong creature that does not hurt and does not move, looking at where she starts. */
const still = (sim, kind, dx, dz = 0) => stillAt(sim, kind, X0 + dx, Z0 + dz);
function stillAt(sim, kind, x, z) {
  const m = tame(beast(sim, kind, x, z, { hp: 100 }));
  sim.monsters.afflict(m, 'stun', 600);
  m.yaw = WEST;
  return m;
}
/** A warlock and such creatures `dx` m before her. */
function duel(kind, ...dxs) {
  const g = she(), them = dxs.map(dx => still(g.sim, kind, dx));
  g.sim.step(NO_INPUT); // (the creatures about her are counted once a step: now her spells find them)
  return { ...g, them };
}
/** A leader of an invasion before her: it does not hurt. */
const leader = (sim, dx) => tame(sim.monsters.add('orc', X0 + dx, Z0, { raid: true, boss: true, k: 3, hp: RAID.hp, dmg: RAID.dmg }));
/** A spell of hers, ready and paid for, cast. */
const cast = (sim, spell, aim = EAST) => ((sim.hero.cds[spell] = 0), (sim.hero.mp = MANA.max), once(sim, { spell, aim }));
/** One bolt the way she looks: played until it has left her hand; the bolt. */
function loose(sim, aim = sim.hero.yaw) {
  const n = sim.told;
  assert.ok(until(sim, 1, () => sim.events.some(e => e.n > n && e.kind === 'shade'), i => (i === 0 ? input({ attack: true, aim }) : NO_INPUT)), 'the bolt did not leave her hand');
  return sim.warlock.shades.at(-1);
}
// by the city's house: from its east side a creature by its south wall is behind its corner; from beyond that corner, south-east of it, it is in the open
const CORNER = { ex: HOUSE.x + HOUSE.w / 2, sz: HOUSE.z + HOUSE.d / 2 };
/** A warlock in the city, and a creature by the house's south wall. */
function byHouse(x, z, yaw) {
  const sim = alone(), h = stand(sim, x, z, yaw);
  setClass(sim, 'warlock');
  const m = stillAt(sim, 'yeti', CORNER.ex - 5, CORNER.sz + 3);
  sim.step(NO_INPUT);
  return { sim, h, m };
}

// ---- the class ----
test('the warlock is a class, after the healer; her spells are her own, seven on the keys', () => {
  const sim = alone(), h = stand(sim, X0, Z0, EAST);
  assert.equal(CLASS_KEYS.slice(0, 5).join(), 'blade,archer,assassin,healer,warlock');
  pickClass(sim, 'warlock');
  assert.ok(h.cls === 'warlock' && told(sim) === 'class' && sim.events.at(-1).cls === 'warlock', 'the choice did not make her the warlock');
  assert.equal(Object.keys(h.cds).join(), CLASSES.warlock.spells.join());
  assert.ok(CLASSES.warlock.spells.length === 7 && CLASSES.warlock.spells.every(k => WARLOCK[k] && WARLOCK[k].cd > 0 && (k === 'tap' || WARLOCK[k].mp > 0)), 'a spell of hers has no numbers');
  const mp = h.mp;
  once(sim, { spell: 'lunge', aim: EAST });
  once(sim, { spell: 'aimed', aim: EAST });
  once(sim, { spell: 'stealth', aim: EAST });
  once(sim, { spell: 'haven', aim: EAST });
  assert.ok(!h.rush && !h.spell && h.unseen === 0 && !sim.healer.haven && h.mp >= mp, 'the warlock cast a spell of another class');
});

// ---- the bolt ----
test('the left button casts a bolt of shadow: it leaves her staff in the middle of the cast, flies straight and hurts less than the healer\'s', () => {
  const { sim, h, H, L, them: [yeti] } = duel('yeti', 12), S = WARLOCK.shade;
  const aside = still(sim, 'yeti', 12, 5); // (within a healer's aim: her bolt would turn to it)
  once(sim, bolts);
  assert.ok(h.swing >= 0 && near(h.cast, S.cast) && !L.shades.length && h.yaw === EAST, 'the click did not begin the cast');
  play(sim, S.cast * S.at - 0.05);
  assert.equal(L.shades.length, 0, 'the bolt left her staff before its time');
  play(sim, 0.1);
  const b = L.shades[0];
  assert.ok(b && told(sim) === 'shade' && b.x > h.x && b.x < yeti.x && near(b.dz, 0, 1e-9), 'no bolt flies straight down the runway');
  assert.ok(until(sim, 1, () => H.length === 1) && H[0].kind === 'shade' && H[0].by === 'hero' && near(H[0].dmg, BOLT) && !L.shades.length, 'the bolt did not land as one blow of hers, or flies on');
  assert.ok(BOLT < BLOW * HEALER.bolt.dmg && near(lost(yeti), BOLT) && lost(aside) === 0, 'her bolt is no weaker than the healer\'s, or it struck the one beside its way');
  // (aimed between the two it flies between them, its whole way)
  play(sim, 0.5);
  loose(sim, Math.atan2(12, 2.5));
  play(sim, 1.5);
  assert.ok(H.length === 1 && !L.shades.length, 'a bolt aimed between two creatures struck one of them, or never ended');
  assert.ok(S.cd > S.cast, 'she can begin a bolt before the last one is cast');
});

test('the bolt does not go through a wall, nor does a curse; it fells a dummy; the nearer of two in its way takes it; a curse on the struck makes it take more', () => {
  const { sim, h, m: hid } = byHouse(CORNER.ex + 3, CORNER.sz - 5, 0);
  const d = flat(hid, h), aim = Math.atan2(hid.x - h.x, hid.z - h.z);
  assert.ok(d < WARLOCK.shade.far && d < WARLOCK.agony.far && Math.abs(hid.y - h.y) < 1 && W.col.ray(h.x, h.z, (hid.x - h.x) / d, (hid.z - h.z) / d, d) < d, 'the creature of this test is not behind a corner, within the bolt\'s reach and on her level');
  loose(sim, aim);
  play(sim, 1.5);
  assert.ok(lost(hid) === 0 && !sim.monsters.hits.length && !sim.warlock.shades.length, 'a bolt went through a house');
  cast(sim, 'agony', aim);
  assert.ok(told(sim) === 'noAim' && !sim.warlock.curses.length && h.mp === MANA.max, 'a curse went through a house');

  // the dummies by the start
  const yard = alone(), dummy = yard.dummies[0];
  stand(yard, dummy.x - 8, dummy.z, EAST);
  setClass(yard, 'warlock');
  assert.ok(until(yard, 2, () => dummy.hp < DUMMY.hp, bolts) && dummy.hit > 0 && near(DUMMY.hp - dummy.hp, BOLT), 'a bolt did not hit a dummy');
  assert.ok(until(yard, 12, () => dummy.down > 0, bolts), 'her bolts did not fell a dummy');

  const { sim: two, H, L, them: [first, second] } = duel('yeti', 8, 14);
  loose(two, EAST);
  assert.ok(until(two, 1, () => H.length === 1) && near(lost(first), BOLT) && lost(second) === 0, 'the bolt did not take the nearer creature of its way');
  // (both her curses on the nearer one, with no bite of their own here: the bolt takes the more of it)
  L.lay(first, 'agony', 0);
  L.lay(first, 'plague', 0);
  play(two, 0.5);
  loose(two, EAST);
  assert.ok(until(two, 1, () => H.filter(b => b.kind === 'shade').length === 2), 'the second bolt did not land');
  assert.ok(near(H.findLast(b => b.kind === 'shade').dmg, BOLT * (1 + 2 * WARLOCK.shade.feed)), 'a bolt on a creature with two curses did not take the more for each');
});

// ---- the curses ----
test('the curse of agony: the creature in her aim loses health by the second, in bites; it ends; nobody in her aim: nothing is cast and nothing paid', () => {
  const { sim, h, H, L, them: [yeti] } = duel('yeti', 12), A = WARLOCK.agony, bite = BLOW * A.dmg * E;
  h.mp = MANA.max;
  once(sim, { spell: 'agony', aim: EAST });
  const c = L.curses[0];
  assert.ok(c && c.id === yeti.id && c.sort === 'agony' && near(c.dps, BLOW * A.dmg) && told(sim) === 'agony' && sim.events.at(-1).name === SPECIES.yeti.name, 'no curse lies on the creature in her aim');
  assert.ok(near(h.mp, MANA.max - A.mp, 0.2) && near(h.cds.agony, A.cd, 0.02) && lost(yeti) === 0 && near(L.left(c), A.secs, 0.02), 'the curse was not paid for, or bit at once');
  play(sim, E + 0.05);
  assert.ok(H.length === 1 && H[0].kind === 'curse' && H[0].by === 'hero' && !H[0].crit && near(H[0].dmg, bite), 'the curse did not bite after half a second');
  play(sim, 2 * E);
  assert.ok(H.length === 3 && near(lost(yeti), 3 * bite), 'the curse does not bite every half a second');
  play(sim, A.secs);
  assert.ok(!L.curses.length && near(lost(yeti), BLOW * A.dmg * A.secs) && H.filter(b => b.kind === 'curse').length === A.secs / E, `the curse took ${lost(yeti)} in all, or lies on`);
  // (looking away from every creature)
  cast(sim, 'agony', WEST);
  assert.ok(told(sim) === 'noAim' && !L.curses.length && h.mp === MANA.max && h.cds.agony === 0, 'a curse was cast at nobody');
  // (one too far)
  yeti.gone = true;
  const far = still(sim, 'yeti', A.far + 6);
  play(sim, 0.1);
  cast(sim, 'agony');
  assert.ok(told(sim) === 'noAim' && lost(far) === 0 && !L.curses.length, 'a curse reached further than it can');
});

test('one curse of a sort on a creature, the new one whole in the old one\'s place; cast again it goes to the one in her aim that has none; she chooses by looking', () => {
  const { sim, L, them: [first, second] } = duel('yeti', 8, 14), A = WARLOCK.agony;
  const side = still(sim, 'yeti', 10, 4); // (0.38 rad off her aim down the runway)
  sim.step(NO_INPUT);
  cast(sim, 'agony');
  play(sim, 3);
  assert.ok(L.curses.length === 1 && L.curses[0].id === first.id && L.left(L.curses[0]) < A.secs - 2.9, 'the first curse is not on the nearer of the two in the line of her aim');
  cast(sim, 'agony');
  assert.ok(L.curses.length === 2 && L.on(second).length === 1 && L.on(side).length === 0, 'the second curse did not go to the one in her aim that had none');
  cast(sim, 'agony');
  assert.ok(L.curses.length === 3 && L.on(side).length === 1, 'the third curse did not go to the last one in her aim');
  cast(sim, 'agony');
  assert.ok(L.curses.length === 3 && L.on(first).length === 1 && near(L.left(L.on(first)[0]), A.secs, 0.02), 'all cursed: the curse was not laid anew on the one she looks at');
  // (she looks at the one aside: it is her choice though the others are nearer)
  L.curses = [];
  cast(sim, 'agony', Math.atan2(10, 4));
  assert.ok(L.curses.length === 1 && L.curses[0].id === side.id, 'she looked at one creature and cursed another');
});

test('the plague: a second curse on the same creature, weaker and longer; when its bearer falls it passes to the nearest one near, a few times', () => {
  const { sim, h, H, L } = she(), P = WARLOCK.plague;
  const a = still(sim, 'yeti', 8), b = still(sim, 'yeti', 8 + P.spread - 2), c = still(sim, 'yeti', 8 + 2 * P.spread + 4), d = still(sim, 'yeti', 8, 5);
  sim.step(NO_INPUT);
  cast(sim, 'agony');
  cast(sim, 'plague');
  assert.ok(sorts(L, a) === 'agony,plague' && told(sim) === 'plague' && near(h.cds.plague, P.cd, 0.02), 'the two curses do not lie on one creature at once');
  const plague = L.on(a).find(o => o.sort === 'plague');
  assert.ok(near(plague.dps, BLOW * P.dmg) && plague.dps < L.on(a)[0].dps && near(L.left(plague), P.secs, 0.02) && P.secs > WARLOCK.agony.secs && plague.jumps === P.jumps, 'the plague is not the weaker and the longer of the two');
  play(sim, E + 0.05);
  assert.ok(H.length === 2 && near(lost(a), (BLOW * WARLOCK.agony.dmg + BLOW * P.dmg) * E), 'the two curses did not bite each');
  // (its bearer falls, by anything: the plague goes to the nearest within its reach that has none; the agony is gone)
  play(sim, 2);
  sim.monsters.damage(a, 1e9, 'hero');
  sim.step(NO_INPUT);
  const on = L.curses[0], e = sim.events.at(-1);
  assert.ok(L.curses.length === 1 && on.id === d.id && on.sort === 'plague' && on.jumps === P.jumps - 1 && near(L.left(on), P.secs, 0.02) && near(on.dps, plague.dps), 'the plague did not pass to the nearest creature, whole');
  assert.ok(e.kind === 'plagueOn' && e.name === SPECIES.yeti.name && near(e.x0, a.x) && near(e.x, d.x), 'the passing was not told');
  sim.monsters.damage(d, 1e9, 'hero');
  sim.step(NO_INPUT);
  assert.ok(L.curses.length === 1 && L.curses[0].id === b.id && L.curses[0].jumps === P.jumps - 2, 'the plague did not pass on a second time');
  // (the next is too far from the fallen one: the plague is gone)
  sim.monsters.damage(b, 1e9, 'hero');
  sim.step(NO_INPUT);
  assert.ok(!L.curses.length && lost(c) === 0, 'the plague passed further than it can');
  // (a plague that has passed as many times as it may stays with its bearer)
  const { sim: last, L: M, them: [x, y] } = duel('yeti', 8, 11);
  cast(last, 'plague');
  M.curses[0].jumps = 0;
  last.monsters.damage(x, 1e9, 'hero');
  last.step(NO_INPUT);
  assert.ok(!M.curses.length && lost(y) === 0, 'the plague passed on though its jumps were spent');
  // (the bite itself fells its bearer: it passes in that very step)
  const { sim: own, L: O, them: [p, q] } = duel('yeti', 8, 11);
  cast(own, 'plague');
  p.hp = 1;
  play(own, E + 0.05);
  assert.ok(p.dead > 0 && O.curses.length === 1 && O.curses[0].id === q.id, 'a plague whose own bite felled its bearer did not pass on');
});

// ---- the leech ----
test('the leech: a thread that takes from the creature in her aim and gives her a share; she is free meanwhile; it ends with its last bite', () => {
  const { sim, h, H, L, them: [yeti] } = duel('yeti', 10), S = WARLOCK.leech, bite = BLOW * S.dmg;
  wound(h, 100);
  cast(sim, 'leech');
  assert.ok(L.leech && L.leech.id === yeti.id && told(sim) === 'leech' && near(h.cds.leech, S.cd, 0.02) && !h.spell && h.hold === 1, 'no thread to the creature in her aim, or it holds her');
  play(sim, S.every + 0.05);
  const e = sim.events.at(-1);
  assert.ok(H.length === 1 && H[0].kind === 'leech' && near(H[0].dmg, bite) && near(h.hp, 100 + bite * S.heal) && e.kind === 'drain' && e.hp === Math.round(bite * S.heal), 'the first bite did not take from it and give to her');
  // (she walks and turns away meanwhile: the thread holds)
  play(sim, 1, input({ mx: -1, mz: 0, aim: WEST }));
  assert.ok(h.x < X0 - 3 && L.leech, 'the thread keeps her where she was, or broke as she walked');
  play(sim, S.secs);
  const bites = H.filter(b => b.kind === 'leech');
  assert.ok(!L.leech && bites.length === S.secs / S.every && near(bites.reduce((s, b) => s + b.dmg, 0), bite * bites.length), `the thread bit ${bites.length} times, or hangs on`);
  assert.ok(near(h.hp, 100 + bite * bites.length * S.heal), `the leech gave her ${h.hp - 100}`);
  // (whole, she gets no more than she can have)
  h.hp = sim.loot.hpMax;
  stand(sim, X0, Z0, EAST);
  cast(sim, 'leech');
  play(sim, S.every + 0.05);
  assert.ok(h.hp === sim.loot.hpMax && sim.events.at(-1).kind === 'drain' && sim.events.at(-1).hp === 0, 'the leech gave her more health than she can have');
});

test('the thread snaps when the creature is too far or behind a wall, and ends with the creature; a new one takes the old one\'s place', () => {
  const { sim, L, them: [first, second] } = duel('yeti', 8, 14), S = WARLOCK.leech;
  second.z += 3;
  cast(sim, 'leech');
  assert.equal(L.leech.id, first.id);
  cast(sim, 'leech', Math.atan2(14, 3));
  assert.equal(L.leech.id, second.id, 'a new thread did not take the old one\'s place');
  stand(sim, second.x - S.snap - second.r - 1, second.z, EAST);
  sim.step(NO_INPUT);
  assert.equal(L.leech, null, 'the thread holds further than it can');
  stand(sim, X0, Z0, EAST);
  cast(sim, 'leech');
  sim.monsters.damage(first, 1e9, 'hero');
  sim.step(NO_INPUT);
  assert.equal(L.leech, null, 'the thread holds a fallen creature');
  // (round a house's corner)
  const { sim: town, h: t, m } = byHouse(CORNER.ex + 3, CORNER.sz + 3, WEST);
  cast(town, 'leech', Math.atan2(m.x - t.x, m.z - t.z));
  assert.ok(town.warlock.leech && town.warlock.leech.id === m.id, 'no thread in the open by the house');
  stand(town, CORNER.ex + 3, CORNER.sz - 5, 0);
  town.step(NO_INPUT);
  assert.ok(!town.warlock.leech && flat(m, t) < S.snap, 'the thread holds through a house');
});

// ---- the rune ----
test('the rune of stunning: laid under her feet; a creature at its heart sets it off: all in its circle take a blow and stand stunned', () => {
  const { sim, h, H, L } = she(), R = WARLOCK.rune;
  const ring = tame(beast(sim, 'yeti', X0 + R.r, Z0, { hp: 100 })), out = tame(beast(sim, 'yeti', X0 + R.r + 5, Z0 + 4, { hp: 100 }));
  for (const m of [ring, out]) (m.speed = 0), (m.yaw = WEST); // (they stand where they are)
  sim.step(NO_INPUT);
  cast(sim, 'rune');
  assert.ok(L.rune && near(L.rune.x, h.x) && near(L.rune.z, h.z) && near(L.rune.dmg, BLOW * R.dmg) && told(sim) === 'rune' && near(h.cds.rune, R.cd, 0.02), 'no rune lies under her feet');
  // (one in its outer ring does not set it off)
  play(sim, R.arm + 1);
  assert.ok(L.rune && !H.length, 'a creature in the rune\'s outer ring set it off');
  // (one comes to its heart)
  const comer = tame(beast(sim, 'wolf', X0 - 6, Z0, { hp: 100 }));
  assert.ok(until(sim, 6, () => !L.rune), 'a creature that came to her did not set the rune off');
  const e = sim.events.at(-1);
  assert.ok(e.kind === 'runeBurst' && e.foes === 2 && near(e.x, X0) && flat(comer, e) <= R.trip + comer.r && flat(comer, e) > R.trip + comer.r - 0.5, 'the burst was not told, or it went off before the creature was at its heart');
  assert.ok(H.length === 2 && H.every(b => b.kind === 'rune' && near(b.dmg, BLOW * R.dmg)) && near(lost(comer), BLOW * R.dmg) && near(lost(ring), BLOW * R.dmg) && lost(out) === 0, 'not everybody in the circle took its blow, or one outside did');
  assert.ok(near(comer.ail.stun, R.hold, 0.02) && near(ring.ail.stun, R.hold, 0.02) && out.ail.stun === 0, 'those in the circle are not stunned');
  const at = { x: comer.x, z: comer.z };
  play(sim, R.hold - 0.2);
  assert.ok(flat(comer, at) < 1e-6 && comer.swing < 0, 'a stunned creature moved or struck');
});

test('the rune sleeps for a moment after it is laid, lies a while and is gone; a new one takes the old one\'s place', () => {
  const { sim, L, H } = she(), R = WARLOCK.rune;
  const m = still(sim, 'yeti', 1);
  sim.step(NO_INPUT);
  cast(sim, 'rune');
  play(sim, R.arm - 0.1);
  assert.ok(L.rune && !H.length, 'the rune went off before it was awake');
  play(sim, 0.2);
  assert.ok(!L.rune && H.length === 1 && lost(m) > 0, 'the rune, awake, did not go off under a creature that stood on it');
  m.gone = true;
  play(sim, 0.1);
  cast(sim, 'rune');
  const first = L.rune;
  stand(sim, X0 + 30, Z0, EAST);
  cast(sim, 'rune');
  assert.ok(L.rune !== first && near(L.rune.x, X0 + 30), 'a new rune did not take the old one\'s place');
  play(sim, R.life - 0.1);
  assert.ok(L.rune, 'the rune was gone before its time');
  play(sim, 0.2);
  assert.equal(L.rune, null, 'the rune lies for ever');
});

// ---- the sleep ----
test('the sleep: the creature in her aim stands and strikes nobody; its time out, it wakes and goes for her', () => {
  const { sim, h, L } = she(), S = WARLOCK.sleep, orc = beast(sim, 'orc', X0 + 2.5, Z0);
  sim.step(NO_INPUT);
  orc.foe = 'hero';
  cast(sim, 'sleep');
  const e = sim.events.at(-1), at = { x: orc.x, z: orc.z }, hp = h.hp;
  assert.ok(near(orc.ail.sleep, S.secs, 0.02) && e.kind === 'sleep' && e.name === SPECIES.orc.name && near(h.cds.sleep, S.cd, 0.02) && S.cd > S.secs, 'the creature in her aim does not sleep');
  play(sim, S.secs - 0.5);
  assert.ok(orc.ail.sleep > 0 && h.hp === hp && flat(orc, at) < 1e-6 && orc.swing < 0, 'a sleeping creature struck her or moved');
  assert.ok(until(sim, 5, () => h.hp < hp) && orc.ail.sleep === 0, 'the creature did not wake when its sleep was over');
  assert.equal(L.curses.length, 0);
});

test('any blow ends the sleep; a bite of her curse and of a burn does not; her pet leaves a sleeper alone', () => {
  const { sim, H, them: [yeti] } = duel('yeti', 6), S = WARLOCK.sleep;
  yeti.ail.stun = 0;
  yeti.speed = 0;
  cast(sim, 'agony');
  cast(sim, 'sleep');
  sim.monsters.afflict(yeti, 'burn', 5, 10, 'hero');
  play(sim, 2);
  assert.ok(H.filter(b => b.kind === 'curse').length >= 3 && H.some(b => b.kind === 'burn') && near(yeti.ail.sleep, S.secs - 2, 0.05), 'a bite of a curse or of a burn woke the sleeper, or did not bite');
  loose(sim, EAST);
  assert.ok(until(sim, 1, () => H.some(b => b.kind === 'shade')) && yeti.ail.sleep === 0, 'her bolt did not wake the sleeper');
  // (her pet: it fights what is after her, but not a sleeper; ordered at it, it does, and wakes it)
  const { sim: two, h } = she(), wolf = tame(beast(two, 'wolf', X0 + 5, Z0, { hp: 100 })), p = petOf(two, 'orc', 10);
  wolf.speed = 0;
  two.step(NO_INPUT);
  wolf.foe = 'hero';
  cast(two, 'sleep');
  play(two, 3);
  assert.ok(wolf.ail.sleep > 0 && lost(wolf) === 0 && flat(p, h) < 6, 'her pet struck a sleeper');
  p.sent = wolf;
  assert.ok(until(two, 4, () => lost(wolf) > 0) && wolf.ail.sleep === 0 && two.monsters.hits.at(-1).by === 'pet', 'the pet she ordered at the sleeper did not wake it');
});

// ---- the blood toll, the reaping ----
test('the blood toll: a share of her health for mana, with no mana to pay; not her last health, and not with her mana full', () => {
  const { sim, h, max } = she(), T = WARLOCK.tap;
  h.mp = 10;
  h.calm = -600;
  once(sim, { spell: 'tap', aim: EAST });
  const e = sim.events.at(-1);
  assert.ok(near(h.hp, max * (1 - T.hp)) && near(h.mp, 10 + T.mana, 0.2) && near(h.cds.tap, T.cd, 0.02) && e.kind === 'tap' && e.hp === Math.round(max * T.hp) && e.mana === T.mana, 'the toll did not give mana for health');
  h.cds.tap = 0;
  h.mp = MANA.max;
  once(sim, { spell: 'tap', aim: EAST });
  assert.ok(told(sim) === 'fullMana' && near(h.hp, max * (1 - T.hp)) && h.cds.tap === 0, 'the toll was paid with her mana full');
  h.mp = 0;
  wound(h, max * T.hp);
  once(sim, { spell: 'tap', aim: EAST });
  assert.ok(told(sim) === 'noBlood' && near(h.hp, max * T.hp) && h.mp < 1 && !h.dead, 'the toll took her last health');
  h.hp = max * T.hp + T.least;
  once(sim, { spell: 'tap', aim: EAST });
  assert.ok(near(h.hp, T.least) && !h.dead && h.mp > T.mana - 1, 'the toll cannot leave her the least of her health');
  // (near her mana's top it fills it and no more)
  h.cds.tap = 0;
  h.hp = max;
  h.mp = MANA.max - 5;
  once(sim, { spell: 'tap', aim: EAST });
  assert.ok(h.mp <= MANA.max && h.mp > MANA.max - 1 && near(h.hp, max * (1 - T.hp)), 'the toll gave more mana than she can have');
});

test('the reaping: every curse near her ends at once, what it had still to bite falls on its creature in one blow, and she heals; no curse: nothing is cast', () => {
  const { sim, h, H, L, them: [first, second] } = duel('yeti', 8, 14), R = WARLOCK.reap;
  second.z += 2;
  cast(sim, 'reap');
  assert.ok(told(sim) === 'noCurse' && h.mp === MANA.max && h.cds.reap === 0, 'the reaping was cast with no curse to reap');
  cast(sim, 'agony');
  cast(sim, 'agony');
  cast(sim, 'plague');
  assert.ok(sorts(L, first) === 'agony,plague' && sorts(L, second) === 'agony', 'the curses of this test are not laid');
  play(sim, 2.2);
  wound(h, 100);
  const due = m => L.on(m).reduce((s, c) => s + c.dps * E * c.bites, 0) * R.k, a = due(first), b = due(second), was = [lost(first), lost(second)], n = H.length;
  assert.ok(a > b && b > BLOW * WARLOCK.agony.dmg * (WARLOCK.agony.secs - 2.6) * R.k, `what the curses have still to bite: ${a}, ${b}`);
  cast(sim, 'reap');
  const blows = H.slice(n), e = sim.events.at(-1);
  assert.ok(blows.length === 2 && blows.every(x => x.kind === 'reap') && near(lost(first) - was[0], a) && near(lost(second) - was[1], b), 'the reaping is not one blow a creature of what its curses had left');
  assert.ok(!L.curses.length && near(h.hp, 100 + (a + b) * R.heal) && e.kind === 'reap' && e.foes === 2 && e.dmg === Math.round(a + b) && e.hp === Math.round((a + b) * R.heal), 'the curses lie on, or she was not healed, or it was not told');
  play(sim, 1);
  assert.equal(H.length, n + 2, 'a reaped curse bit again');
  // (a cursed creature too far is not reaped)
  const far = still(sim, 'yeti', R.far + 8);
  play(sim, 0.1);
  L.lay(far, 'agony', 10);
  cast(sim, 'reap');
  assert.ok(told(sim) === 'noCurse' && L.curses.length === 1, 'the reaping reached further than it can');
});

test('what she laid as the warlock does not outlast her being one, nor her fall', () => {
  for (const end of ['class', 'fall']) {
    const { sim, h, L, them: [yeti] } = duel('yeti', 8);
    for (const spell of ['agony', 'plague', 'leech', 'rune']) cast(sim, spell);
    assert.ok(L.curses.length === 2 && L.leech && L.rune, 'the four were not laid');
    if (end === 'class') setClass(sim, 'blade');
    else h.dead = 1;
    sim.step(NO_INPUT);
    const was = lost(yeti);
    play(sim, 0.8);
    assert.ok(!L.curses.length && !L.leech && !L.rune && lost(yeti) === was, `after her ${end} the warlock's curses lie on`);
    assert.equal(JSON.stringify(JSON.parse(JSON.stringify([L.shades, L.curses, L.leech, L.rune]))), JSON.stringify([[], [], null, null]));
  }
});

// ---- a leader, the mana, her numbers, the same game twice ----
test('a leader of an invasion: her bolt wears its guard, a bite of a curse does not; it never sleeps; the reaping wears its guard; the rune strikes it and does not stun it', () => {
  const G = RAID.guard, { sim, h, H, L } = she(), boss = leader(sim, 10);
  sim.step(NO_INPUT);
  boss.slamCd = 600; // (its blow on a circle is another test's)
  loose(sim, EAST);
  assert.ok(until(sim, 1, () => H.length === 1) && near(boss.guard, G.max - G.wear.shade) && near(H[0].dmg, BOLT * G.shut), 'a bolt does not wear a leader\'s guard');
  cast(sim, 'agony');
  play(sim, E + 0.05);
  assert.ok(H.length === 2 && H[1].kind === 'curse' && near(H[1].dmg, BLOW * WARLOCK.agony.dmg * E * G.shut) && near(boss.guard, G.max - G.wear.shade), 'a bite of a curse wore a leader\'s guard, or took all of its blow');
  cast(sim, 'sleep');
  assert.ok(told(sim) === 'stands' && boss.ail.sleep === 0 && h.mp === MANA.max && h.cds.sleep === 0, 'a leader sleeps, or the sleep was paid for');
  cast(sim, 'reap');
  assert.ok(H.at(-1).kind === 'reap' && near(boss.guard, G.max - G.wear.shade - G.wear.reap), 'the reaping did not wear a leader\'s guard');
  stand(sim, boss.x - boss.r - 1, Z0, EAST);
  cast(sim, 'rune');
  assert.ok(until(sim, 1, () => !L.rune) && H.at(-1).kind === 'rune' && boss.ail.stun === 0 && sim.events.some(x => x.kind === 'runeBurst'), 'the rune did not strike a leader, or stunned it');
});

test('with no mana a spell is not cast and she is told so; a spell that waits is not cast again', () => {
  for (const spell of CLASSES.warlock.spells.filter(k => k !== 'tap')) {
    const { sim, h, L, them: [yeti] } = duel('yeti', 8), S = WARLOCK[spell];
    L.lay(yeti, 'plague', 1); // (a curse to reap)
    h.mp = S.mp - 1;
    once(sim, { spell, aim: EAST });
    assert.ok(h.cds[spell] === 0 && told(sim) === 'noMana' && h.mp < S.mp, `«${spell}» was cast with no mana, or nothing was said`);
    cast(sim, spell);
    assert.ok(near(h.cds[spell], S.cd, 0.02) && near(h.mp, MANA.max - S.mp, 0.2), `«${spell}» was not cast with the mana for it`);
    L.lay(yeti, 'plague', 1);
    const n = sim.told;
    h.mp = MANA.max;
    once(sim, { spell, aim: EAST });
    assert.ok(h.mp > MANA.max - 1 && sim.told === n, `«${spell}» was cast again before its time`);
  }
});

test('her numbers: her bolts alone take less than the healer\'s; with her two curses, ten seconds on one creature are in the range of the blade\'s cuts', () => {
  // (a creature that comes back to her when the blade's heavy cut has shoved it away)
  const tenSeconds = (cls, curses) => {
    const { sim } = she(), yeti = tame(beast(sim, 'yeti', X0 + 2, Z0, { hp: 100 }));
    yeti.featCd = 600; // (its trick is another test's, tools/feats-test.js: when it first comes is by the creature's number, which the map's own packs move)
    setClass(sim, cls);
    play(sim, 10, i => input({ attack: true, aim: EAST, spell: curses && i === 1 ? 'agony' : curses && i === 2 ? 'plague' : null }));
    return lost(yeti);
  };
  const bare = tenSeconds('warlock', false), hers = tenSeconds('warlock', true), healers = tenSeconds('healer', false), blades = tenSeconds('blade', false);
  assert.ok(bare < healers && bare > healers * 0.6, `ten seconds of bolts: hers ${bare}, the healer's ${healers}`);
  assert.ok(hers > blades * 0.8 && hers < blades * 1.15, `ten seconds: her bolts and curses ${hers}, the blade's cuts ${blades}`);
});

test('the same inputs give the same warlock\'s fight (what a server and a replay need)', () => {
  const game = () => {
    const sim = alone();
    stand(sim, X0, Z0, EAST);
    setClass(sim, 'warlock');
    petOf(sim, 'orc', 5);
    sim.loot.sum();
    for (const dx of [6, 9, 13, 17]) beast(sim, 'wolf', X0 + dx, Z0 + (dx % 3) - 1, { hp: 6 });
    const keys = { 20: 'agony', 60: 'plague', 100: 'rune', 150: 'agony', 200: 'leech', 330: 'sleep', 420: 'tap', 500: 'agony', 640: 'reap' }, kinds = new Set();
    for (let i = 0; i < 900; i++) {
      sim.step(input({ attack: i % 3 === 0, aim: EAST + Math.sin(i / 40) * 0.4, spell: keys[i] || null, mx: i > 860 ? -1 : 0 }));
      for (const e of sim.events) kinds.add(e.kind);
    }
    const L = sim.warlock;
    return { kinds, state: JSON.stringify([sim.hero, L.shades, L.curses, L.leech, L.rune, sim.pet.it, sim.monsters.loose, sim.monsters.hits, sim.events]) };
  };
  const a = game();
  assert.ok(a.state === game().state && JSON.parse(a.state)[7].some(x => x.kind === 'shade' || x.kind === 'curse'), 'two games of the same inputs differ, or nothing of hers landed in them');
  assert.ok(['shade', 'agony', 'plague', 'rune', 'runeBurst', 'leech', 'drain', 'sleep', 'tap', 'reap'].every(k => a.kinds.has(k)), `the game of this test did not cast her spells: ${[...a.kinds]}`);
});

run();
