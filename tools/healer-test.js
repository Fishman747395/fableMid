// The checks of the healer, run in Node with no browser:  node tools/healer-test.js
// Her bolt of light (it flies at the creature in her aim and turns with it), whom a heal is for, and her seven
// spells: the quick heal, the great one, the renewal, the shield, the cleansing, the raising, the sanctuary. Played
// like tools/assassin-test.js, with the same helpers (tools/lib/creatures.js).
import assert from 'node:assert/strict';
import { HERO, SLASH, DUMMY, MANA } from '../shared/config/core.js';
import { AIL, RAID, PET, SPECIES } from '../shared/config/bestiary.js';
import { CLASSES, CLASS_KEYS, HEALER } from '../shared/config/classes.js';
import { NO_INPUT } from '../shared/sim.js';
import { setClass, pickClass } from '../shared/classes.js';
import { hurtHero } from '../shared/life.js';
import { test, input, play, until, flat, alone, stand, beast, petOf, go, W, X0, Z0, HOUSE, run } from './lib/isle.js';

const EAST = Math.PI / 2, WEST = -Math.PI / 2; // the yaws that look along +x (down the runway) and along −x (back at her)
const near = (a, b, by = 1e-6) => Math.abs(a - b) <= by;
const once = (sim, over) => sim.step(input(over)); // a key pressed for one step
const tame = m => Object.assign(m, { dmg: 0 }); // a creature that does not hurt
const BLOW = SLASH.dmg, BOLT = BLOW * HEALER.bolt.dmg; // her blade's blow with nothing on her, and a bolt's
const bolts = input({ attack: true, aim: EAST }); // her bolts, every one she can cast, down the runway
const lost = m => m.max - m.hp;
const told = sim => sim.events.at(-1) && sim.events.at(-1).kind;
const tells = (sim, kind) => sim.events.filter(e => e.kind === kind);
/** A healer on the runway, looking down it. */
function she() {
  const sim = alone(), h = stand(sim, X0, Z0, EAST);
  setClass(sim, 'healer');
  return { sim, h, H: sim.monsters.hits, L: sim.healer, max: sim.loot.hpMax };
}
/** She is left with this much health (and it does not come back by itself: the calm she heals in is far off). */
const wound = (h, hp) => Object.assign(h, { hp, calm: -600 });
/** A strong creature that does not hurt and does not move, looking at where she starts. */
function still(sim, kind, dx, dz = 0) {
  const m = tame(beast(sim, kind, X0 + dx, Z0 + dz, { hp: 100 }));
  sim.monsters.afflict(m, 'stun', 600);
  m.yaw = WEST;
  return m;
}
/** A healer and such creatures `dx` m before her. */
function duel(kind, ...dxs) {
  const g = she(), them = dxs.map(dx => still(g.sim, kind, dx));
  g.sim.step(NO_INPUT); // (the creatures about her are counted once a step: now her bolt finds them)
  return { ...g, them };
}
/** A leader of an invasion before her: it does not hurt. */
const leader = (sim, dx) => tame(sim.monsters.add('orc', X0 + dx, Z0, { raid: true, boss: true, k: 3, hp: RAID.hp, dmg: RAID.dmg }));
/** A spell of hers, ready and paid for, cast. */
const cast = (sim, spell) => ((sim.hero.cds[spell] = 0), (sim.hero.mp = MANA.max), once(sim, { spell, aim: EAST }));
/** One bolt the way she looks: played until it has left her hand; the bolt. */
function loose(sim, aim = sim.hero.yaw) {
  const L = sim.healer, n = sim.told;
  assert.ok(until(sim, 1, () => sim.events.some(e => e.n > n && e.kind === 'bolt'), i => (i === 0 ? input({ attack: true, aim }) : NO_INPUT)), 'the bolt did not leave her hand');
  return L.bolts.at(-1);
}

// ---- the class ----
test('the healer is a class, after the assassin; her spells are her own, seven on the keys', () => {
  const sim = alone(), h = stand(sim, X0, Z0, EAST);
  assert.equal(CLASS_KEYS.slice(0, 4).join(), 'blade,archer,assassin,healer');
  pickClass(sim, 'healer');
  assert.ok(h.cls === 'healer' && told(sim) === 'class' && sim.events.at(-1).cls === 'healer', 'the choice did not make her the healer');
  assert.equal(Object.keys(h.cds).join(), CLASSES.healer.spells.join());
  assert.ok(CLASSES.healer.spells.length === 7 && CLASSES.healer.spells.every(k => HEALER[k] && HEALER[k].mp > 0 && HEALER[k].cd > 0), 'a spell of hers has no numbers');
  const mp = h.mp;
  once(sim, { spell: 'lunge', aim: EAST });
  once(sim, { spell: 'aimed', aim: EAST });
  once(sim, { spell: 'stealth', aim: EAST });
  assert.ok(!h.rush && !h.spell && h.unseen === 0 && h.mp >= mp, 'the healer cast a spell of another class');
});

// ---- the bolt ----
test('the left button casts a bolt of light: it leaves her hand in the middle of the cast, flies at the creature in her aim and hurts less than the blade', () => {
  const { sim, h, H, L, them: [yeti] } = duel('yeti', 12), B = HEALER.bolt;
  once(sim, bolts);
  assert.ok(h.swing >= 0 && near(h.cast, B.cast) && !L.bolts.length && h.yaw === EAST, 'the click did not begin the cast');
  play(sim, B.cast * B.at - 0.05);
  assert.equal(L.bolts.length, 0, 'the bolt left her hand before its time');
  play(sim, 0.1);
  const b = L.bolts[0];
  assert.ok(b && b.to === yeti.id && told(sim) === 'bolt' && b.x > h.x && b.x < yeti.x, 'no bolt flies at the creature in her aim');
  assert.ok(until(sim, 1, () => H.length === 1) && H[0].kind === 'bolt' && H[0].by === 'hero' && near(H[0].dmg, BOLT) && !L.bolts.length, 'the bolt did not land as one blow of hers, or flies on');
  assert.ok(BOLT < BLOW && near(lost(yeti), BOLT), 'the bolt is no weaker than the blade');
  // (no chain: every bolt is alike; she casts on the move, slower)
  play(sim, B.cd);
  let fastest = 0;
  play(sim, 3, () => {
    if (h.swing > 0.2) fastest = Math.max(fastest, Math.hypot(h.vx, h.vz)); // (well into the cast: she has slowed down)
    return input({ attack: true, aim: Math.atan2(yeti.x - h.x, yeti.z - h.z), mx: 0, mz: 1, run: true });
  });
  assert.ok(H.length >= 5 && H.every(x => near(x.dmg, BOLT)) && h.combo === 0, `her bolts are not alike: ${H.map(x => x.dmg)}`);
  assert.ok(fastest > 1 && fastest <= HERO.run * B.move + 1e-6, `casting, she runs at ${fastest} m/s`);
});

test('the bolt turns with its creature and does not miss; one outside her aim is not what it flies at', () => {
  const B = HEALER.bolt;
  // (a creature 5 m aside of her aim's line, 20 m off: a straight flight would pass it)
  const a = she(), side = still(a.sim, 'yeti', 20, 5);
  a.sim.step(NO_INPUT);
  const b = loose(a.sim, EAST);
  assert.ok(b.to === side.id && Math.abs(Math.atan2(side.x - a.h.x, side.z - a.h.z) - EAST) < B.arc, 'the creature a little aside of her aim is not aimed at');
  play(a.sim, 0.1);
  side.z -= 9; // (it is elsewhere all at once, as by a blink: the bolt goes after it)
  assert.ok(until(a.sim, 1.5, () => a.H.length === 1) && a.H[0].kind === 'bolt', 'the bolt lost a creature that moved');
  // (a creature far aside: nobody is in her aim, the bolt flies straight and is gone)
  const c = she(), wide = still(c.sim, 'yeti', 20, 12);
  c.sim.step(NO_INPUT);
  const s = loose(c.sim, EAST);
  assert.ok(s.to === 0 && Math.abs(Math.atan2(wide.x - c.h.x, wide.z - c.h.z) - EAST) > B.arc, 'a creature outside her aim is flown at');
  play(c.sim, 1.5);
  assert.ok(!c.H.length && !c.L.bolts.length && lost(wide) === 0, 'a bolt with nobody in her aim hit somebody, or never ends');
  // (its creature falls before it comes: it flies on and is gone)
  const d = she(), prey = still(d.sim, 'yeti', 25);
  d.sim.step(NO_INPUT);
  const f = loose(d.sim, EAST);
  prey.gone = true;
  play(d.sim, 1.5);
  assert.ok(f.to === 0 && !d.L.bolts.length && !d.H.length, 'a bolt whose creature is gone stays in the world');
});

test('the bolt does not go through a wall; it fells a dummy; the nearer of two in her aim takes it', () => {
  // (round a house's corner: she by its east wall, the creature by its south one)
  const sim = alone(), ex = HOUSE.x + HOUSE.w / 2, sz = HOUSE.z + HOUSE.d / 2;
  const h = stand(sim, ex + 3, sz - 5, 0);
  setClass(sim, 'healer');
  const hid = tame(beast(sim, 'yeti', ex - 5, sz + 3, { hp: 100 }));
  sim.monsters.afflict(hid, 'stun', 600);
  sim.step(NO_INPUT);
  const d = flat(hid, h), aim = Math.atan2(hid.x - h.x, hid.z - h.z);
  assert.ok(d < HEALER.bolt.far && W.col.ray(h.x, h.z, (hid.x - h.x) / d, (hid.z - h.z) / d, d) < d, 'the creature of this test is not behind a corner, within the bolt\'s reach');
  const b = loose(sim, aim);
  play(sim, 1.5);
  assert.ok(b.to === 0 && lost(hid) === 0 && !sim.monsters.hits.length && !sim.healer.bolts.length, 'a bolt went round a corner or through a house');

  // the dummies by the start
  const yard = alone(), dummy = yard.dummies[0];
  stand(yard, dummy.x - 8, dummy.z, EAST);
  setClass(yard, 'healer');
  assert.ok(until(yard, 2, () => dummy.hp < DUMMY.hp, bolts) && dummy.hit > 0 && near(DUMMY.hp - dummy.hp, BOLT), 'a bolt did not hit a dummy');
  assert.ok(until(yard, 8, () => dummy.down > 0, bolts), 'her bolts did not fell a dummy');

  const { sim: two, H, them: [first, second] } = duel('yeti', 8, 14);
  loose(two, EAST);
  assert.ok(until(two, 1, () => H.length === 1) && near(lost(first), BOLT) && lost(second) === 0, 'the bolt did not take the nearer creature of her aim');
});

// ---- whom ----
test('whom a heal is for: the friend that has lost the greatest share of its health; nobody hurt, or her pet fallen or far: herself', () => {
  const { sim, h, L, max } = she();
  assert.ok(L.whom() === 'hero' && L.friends().join() === 'hero', 'alone and whole, a heal is not for herself');
  const p = petOf(sim, 'wolf', 10);
  sim.loot.sum();
  assert.ok(L.friends().join() === 'hero,pet' && L.whom() === 'hero', 'both whole, a heal is not for herself');
  p.hp = p.max * 0.6;
  assert.equal(L.whom(), 'pet', 'her pet is hurt and she is whole');
  h.hp = sim.loot.hpMax * 0.5;
  assert.equal(L.whom(), 'hero', 'she has lost the greater share');
  p.hp = p.max * 0.3;
  assert.equal(L.whom(), 'pet', 'her pet has lost the greater share');
  p.x += HEALER.whom.far + 3;
  assert.ok(L.whom() === 'hero' && L.friends().join() === 'hero', 'a pet out of her reach is healed');
  p.x = h.x - 2;
  p.down = 5;
  assert.ok(L.whom() === 'hero' && L.body('pet') === null, 'a fallen pet is healed');
  assert.ok(max > 0 && L.full('hero') === sim.loot.hpMax && L.full('pet') === p.max);
});

// ---- the heals ----
test('the quick heal: at once, a share of her whole health; nobody hurt: nothing is cast and nothing paid', () => {
  const { sim, h, max } = she(), S = HEALER.mend;
  once(sim, { spell: 'mend' });
  assert.ok(told(sim) === 'whole' && h.cds.mend === 0 && h.mp === MANA.max, 'whole, she paid for a heal');
  wound(h, 100);
  cast(sim, 'mend');
  const e = sim.events.at(-1);
  assert.ok(near(h.hp, 100 + max * S.heal) && e.kind === 'heal' && e.who === 'hero' && e.hp === Math.round(max * S.heal) && !e.great, `the quick heal gave ${h.hp - 100}`);
  assert.ok(near(h.cds.mend, S.cd, 0.02) && near(h.mp, MANA.max - S.mp, 0.2), 'the quick heal is not paid for, or does not wait');
  // (no more than she lacks)
  wound(h, max - 10);
  cast(sim, 'mend');
  assert.ok(h.hp === max && sim.events.at(-1).hp === 10, 'a heal gave more than she lacked');
  // (her pet, when it is the one that needs it)
  const p = petOf(sim, 'wolf', 10);
  sim.loot.sum();
  h.hp = sim.loot.hpMax;
  p.hp = p.max * 0.5;
  cast(sim, 'mend');
  assert.ok(sim.events.at(-1).who === 'pet' && p.hp >= p.max * (0.5 + S.heal) - 1e-6 && h.hp === sim.loot.hpMax, 'the quick heal did not go to her hurt pet');
});

test('the great heal: she gathers light, slow on her feet; then the one who needs it most gets the most and her other friend a part', () => {
  const { sim, h, L } = she(), G = HEALER.grace, p = petOf(sim, 'wolf', 10);
  sim.loot.sum();
  const max = sim.loot.hpMax;
  wound(h, max * 0.2);
  p.hp = p.max * 0.6;
  cast(sim, 'grace');
  assert.ok(h.spell && h.spell.kind === 'grace' && told(sim) === 'grace' && near(h.hp, max * 0.2), 'E did not begin the great heal, or it healed at once');
  play(sim, 0.6, go(0, 1));
  assert.ok(near(Math.hypot(h.vx, h.vz), HERO.run * G.move, 0.01) && near(h.hp, max * 0.2), 'gathering the light, she runs as ever');
  once(sim, { attack: true, aim: EAST });
  assert.ok(h.swing < 0 && !L.bolts.length, 'she casts a bolt in the middle of the great heal');
  const was = p.hp;
  play(sim, G.time - 0.6);
  const mine = tells(sim, 'heal').find(e => e.who === 'hero'), its = tells(sim, 'heal').find(e => e.who === 'pet');
  assert.ok(!h.spell && near(h.hp, max * (0.2 + G.heal), 0.01) && mine.great && mine.hp === Math.round(max * G.heal), `the great heal gave her ${h.hp - max * 0.2}`);
  assert.ok(its && !its.great && its.hp === Math.round(p.max * G.rest) && p.hp >= was + p.max * G.rest - 1e-6, 'her pet got no part of the great heal');
  assert.ok(near(h.cds.grace, G.cd - G.time, 0.05), 'the great heal does not wait');
});

test('the renewal: health by the second for a while; a new one takes the old one\'s place; it goes to her pet when that one needs it', () => {
  const { sim, h, L, max } = she(), R = HEALER.renew;
  wound(h, 100);
  cast(sim, 'renew');
  assert.ok(L.renews.length === 1 && L.renews[0].who === 'hero' && told(sim) === 'renew', 'R laid no renewal on her');
  play(sim, 5);
  assert.ok(near(h.hp, 100 + max * R.heal * 5, max * R.heal * 0.05), `five seconds of the renewal gave ${h.hp - 100}`);
  cast(sim, 'renew');
  assert.ok(L.renews.length === 1 && near(L.renews[0].left, R.secs, 0.02), 'a second renewal lies beside the first');
  play(sim, R.secs + 0.1);
  assert.ok(!L.renews.length && near(h.hp, Math.min(max, 100 + max * R.heal * (5 + R.secs)), max * R.heal * 0.06), `the renewals gave ${h.hp - 100} in all`);
  const end = h.hp;
  play(sim, 2);
  assert.equal(h.hp, end, 'the renewal heals on after its time');
  const p = petOf(sim, 'wolf', 10);
  sim.loot.sum();
  h.hp = sim.loot.hpMax;
  p.hp = p.max * 0.3;
  cast(sim, 'renew');
  assert.ok(L.renews[0].who === 'pet' && tells(sim, 'heal').length === 0, 'the renewal is not on her hurt pet, or its drops are told one by one');
  play(sim, 1);
  assert.ok(p.hp > p.max * (0.3 + R.heal) - 1e-6, 'the renewal does not heal her pet');
  sim.pet.hurt(1e9);
  sim.step(NO_INPUT);
  assert.ok(p.down > 0 && !L.renews.length, 'the renewal stays on a fallen pet');
});

// ---- the shield ----
test('the shield takes the blows in her place, up to a share of her health; broken or run out, it is gone and it is told', () => {
  const { sim, h, L, max } = she(), S = HEALER.ward, full = max * S.takes;
  cast(sim, 'ward');
  assert.ok(L.wards.length === 1 && L.wards[0].who === 'hero' && near(L.wards[0].hp, full) && told(sim) === 'ward', 'the key 1 laid no shield on her');
  assert.ok(hurtHero(sim, full * 0.6) === 0 && h.hp === max && h.hurt === 0 && near(L.wards[0].hp, full * 0.4), 'a blow went through a whole shield');
  assert.ok(near(hurtHero(sim, full * 0.6), full * 0.2) && near(h.hp, max - full * 0.2) && !L.wards.length, 'the shield took more than it had, or less');
  const e = sim.events.at(-1);
  assert.ok(e.kind === 'wardEnd' && e.broke && e.who === 'hero', 'a broken shield is not told');
  assert.ok(near(hurtHero(sim, 10), 10), 'with no shield a blow is not whole');
  // (a new one takes the old one's place; it runs out)
  cast(sim, 'ward');
  hurtHero(sim, 20);
  cast(sim, 'ward');
  assert.ok(L.wards.length === 1 && near(L.wards[0].hp, full), 'a second shield lies beside the first');
  play(sim, S.secs + 0.1);
  assert.ok(!L.wards.length && told(sim) === 'wardEnd' && !sim.events.at(-1).broke, 'the shield did not run out, or its end is not told');
  // (on her pet, when it is the one that is hurt)
  const p = petOf(sim, 'wolf', 10);
  sim.loot.sum();
  h.hp = sim.loot.hpMax;
  p.hp = p.max * 0.5;
  cast(sim, 'ward');
  const was = p.hp;
  sim.pet.hurt(p.max * S.takes * 0.5);
  assert.ok(L.wards[0].who === 'pet' && p.hp === was && near(L.wards[0].hp, p.max * S.takes * 0.5, 1e-3), 'the shield on her pet took no blow');
});

// ---- the cleansing ----
test('the cleansing: the creatures round her lose the blow they were winding up and their fury and strike weakly; one further off does not', () => {
  const { sim, h, max } = she(), P = HEALER.purge;
  const by = beast(sim, 'orc', X0 + 2, Z0), far = beast(sim, 'orc', X0 + P.r + 3, Z0);
  for (const m of [by, far]) Object.assign(m, { foe: 'hero', swing: 0.3, fury: 5, yaw: WEST });
  far.cd = 600; // (it only stands there)
  sim.monsters.near.push(by, far);
  cast(sim, 'purge');
  const e = sim.events.at(-1);
  assert.ok(e.kind === 'purge' && e.foes === 1 && e.n === sim.told && by.fury === 0 && near(by.ail.weak, P.weak, 0.02), 'the cleansing did not take the fury of the creature by her, or did not weaken it');
  assert.ok(far.fury > 0 && far.ail.weak === 0, 'the cleansing reached a creature out of its circle');
  // (the blow that was a fifth of a second from landing is lost: it is wound up anew, and lands weak)
  play(sim, SPECIES.orc.wind - 0.3 + 0.1);
  assert.equal(h.hp, max, 'the blow it was winding up landed all the same');
  assert.ok(until(sim, 2, () => h.hp < max) && near(max - h.hp, by.dmg * AIL.weak), `a weakened creature's blow took ${max - h.hp}`);
});

// ---- the raising ----
test('the raising: her fallen pet stands up by her at once with a part of its health; nobody lies: nothing is cast', () => {
  const { sim, h } = she(), S = HEALER.raise;
  once(sim, { spell: 'raise' });
  assert.ok(told(sim) === 'noFallen' && h.cds.raise === 0 && h.mp === MANA.max, 'with no pet she paid for a raising');
  const p = petOf(sim, 'wolf', 10);
  sim.loot.sum();
  once(sim, { spell: 'raise' });
  assert.ok(told(sim) === 'noFallen' && h.cds.raise === 0, 'her pet on its feet, she paid for a raising');
  const gifts = JSON.stringify(sim.loot.bonus);
  sim.pet.hurt(1e9);
  p.x += 15;
  assert.ok(p.down === PET.down && JSON.stringify(sim.loot.bonus) !== gifts, 'the pet of this test did not fall');
  cast(sim, 'raise');
  const e = sim.events.at(-1);
  assert.ok(p.down === 0 && near(p.hp, p.max * S.hp, p.max * 0.01) && flat(p, h) < 4 && e.kind === 'raised' && e.name === SPECIES.wolf.name, 'the key 3 did not raise her pet by her');
  assert.ok(JSON.stringify(sim.loot.bonus) === gifts && near(h.cds.raise, S.cd, 0.02) && near(h.mp, MANA.max - S.mp, 0.2), 'the raised pet gives her nothing, or the raising is not paid for');
});

// ---- the sanctuary ----
test('the sanctuary: who stands in it cannot fall and is healed; out of it she falls; it ends', () => {
  const { sim, h, L, max } = she(), S = HEALER.haven;
  cast(sim, 'haven');
  assert.ok(L.haven && near(L.haven.x, h.x) && near(L.haven.z, h.z) && told(sim) === 'haven', 'the key 4 laid no sanctuary at her feet');
  wound(h, 50);
  hurtHero(sim, 1e6);
  hurtHero(sim, 1e6);
  assert.ok(!h.dead && h.hp === S.least && tells(sim, 'kept').length === 1 && tells(sim, 'kept')[0].who === 'hero' && !tells(sim, 'died').length, 'in the sanctuary she fell, or it is told at every blow');
  play(sim, 2);
  assert.ok(near(h.hp, S.least + max * S.heal * 2, max * S.heal * 0.05), `two seconds in the sanctuary gave ${h.hp - S.least}`);
  // (her pet in it)
  const p = petOf(sim, 'wolf', 10);
  sim.loot.sum();
  sim.pet.hurt(1e9);
  assert.ok(!p.down && p.hp === S.least && tells(sim, 'kept').some(e => e.who === 'pet'), 'in the sanctuary her pet fell');
  // (a step out of it)
  stand(sim, h.x + S.r + 1, h.z, EAST);
  const was = h.hp;
  sim.step(NO_INPUT);
  assert.ok(h.hp <= was + 1e-9, 'out of the sanctuary she is healed by it');
  hurtHero(sim, 1e6);
  assert.ok(h.dead > 0 && told(sim) === 'died', 'out of the sanctuary she did not fall');
  sim.step(NO_INPUT);
  assert.ok(!L.haven, 'the sanctuary outlasts her fall');
  // (its time)
  const b = she();
  cast(b.sim, 'haven');
  play(b.sim, S.life - 0.1);
  assert.ok(b.L.haven, 'the sanctuary ended before its time');
  play(b.sim, 0.2);
  assert.ok(!b.L.haven, 'the sanctuary did not end');
});

test('what she laid as the healer does not outlast her being one', () => {
  const { sim, h, L } = she();
  wound(h, 100);
  for (const spell of ['renew', 'ward', 'haven']) cast(sim, spell);
  assert.ok(L.renews.length && L.wards.length && L.haven, 'the three were not laid');
  setClass(sim, 'blade');
  sim.step(NO_INPUT);
  assert.ok(!L.renews.length && !L.wards.length && !L.haven, 'the blade keeps the healer\'s shield');
  assert.equal(JSON.stringify(JSON.parse(JSON.stringify([L.bolts, L.renews, L.wards, L.haven]))), JSON.stringify([[], [], [], null]));
});

// ---- a leader, the mana, the same game twice ----
test('a leader of an invasion: her bolt wears its guard; the cleansing does not take its blow and weakens it half the time', () => {
  const G = RAID.guard, { sim, H } = she(), boss = leader(sim, 10);
  sim.step(NO_INPUT);
  boss.slamCd = 600; // (its blow on a circle is another test's)
  loose(sim, EAST);
  assert.ok(until(sim, 1, () => H.length === 1) && near(boss.guard, G.max - G.wear.bolt) && near(H[0].dmg, BOLT * G.shut), 'a bolt does not wear a leader\'s guard');
  stand(sim, boss.x - boss.r - 2, Z0, EAST);
  Object.assign(boss, { foe: 'hero', swing: 0.1, cd: 0 });
  cast(sim, 'purge');
  assert.ok(boss.swing > 0.1 && near(boss.ail.weak, HEALER.purge.weak * AIL.boss, 0.02) && sim.events.at(-1).foes === 1, 'the cleansing took a leader\'s blow, or did not weaken it for half the time');
});

test('with no mana a spell is not cast and she is told so; a spell that waits is not cast again', () => {
  for (const spell of CLASSES.healer.spells) {
    const { sim, h } = she(), S = HEALER[spell], p = petOf(sim, 'wolf', 10);
    sim.pet.hurt(1e9); // (somebody to raise)
    wound(h, 100); // (and somebody to heal)
    assert.ok(p.down > 0);
    h.mp = S.mp - 1;
    once(sim, { spell, aim: EAST });
    assert.ok(h.cds[spell] === 0 && told(sim) === 'noMana' && h.mp < S.mp && near(h.hp, 100), `«${spell}» was cast with no mana, or nothing was said`);
    cast(sim, spell);
    assert.ok(near(h.cds[spell], S.cd, 0.02) && near(h.mp, MANA.max - S.mp, 0.2), `«${spell}» was not cast with the mana for it`);
    play(sim, HEALER.grace.time + 0.1); // (the great heal has landed)
    const n = sim.told;
    wound(h, 100);
    h.mp = MANA.max;
    once(sim, { spell, aim: EAST });
    assert.ok(h.mp > MANA.max - 1 && sim.told === n, `«${spell}» was cast again before its time`);
  }
});

test('her numbers: ten seconds of bolts take less than the blade\'s cuts; with her heals she stands where the blade has fallen', () => {
  // (a creature that comes back to her when the blade's heavy cut has shoved it away)
  const tenSeconds = cls => {
    const { sim } = she(), yeti = tame(beast(sim, 'yeti', X0 + 2, Z0, { hp: 100 }));
    yeti.featCd = 600; // (its trick is another test's, tools/feats-test.js: when it first comes is by the creature's number, which the map's own packs move)
    setClass(sim, cls);
    play(sim, 10, bolts);
    return lost(yeti);
  };
  const hers = tenSeconds('healer'), blades = tenSeconds('blade');
  assert.ok(hers < blades * 0.75 && hers > blades * 0.45, `ten seconds: her bolts ${hers}, the blade's cuts ${blades}`);
  // (a creature of the third tier that strikes her for a minute; she heals as her spells come ready)
  const minute = cls => {
    const { sim, h, L } = she();
    setClass(sim, cls);
    const foe = beast(sim, 'nightmare', X0 + 2, Z0, { hp: 100 });
    for (let i = 0; i < 3600 && !h.dead; i++) {
      const hurt = !h.dead && L.lost('hero'), can = k => h.cds[k] === 0 && h.mp >= HEALER[k].mp;
      const spell = cls !== 'healer' || h.spell ? null : can('ward') && !L.wards.length ? 'ward' : can('renew') && !L.renews.length && hurt > 0.1 ? 'renew' : can('mend') && hurt > 0.25 ? 'mend' : can('grace') && hurt > 0.5 ? 'grace' : null;
      sim.step(input({ spell, aim: EAST }));
    }
    return { fell: h.dead > 0, tick: sim.tick, hp: h.hp, foe };
  };
  const blade = minute('blade'), healer = minute('healer');
  assert.ok(blade.fell && blade.tick < 1800, `the blade stood ${blade.tick / 60} s against the creature of this test`);
  assert.ok(!healer.fell && healer.hp > 0, 'the healer fell within a minute');
});

test('the same inputs give the same healer\'s fight (what a server and a replay need)', () => {
  const game = () => {
    const sim = alone();
    stand(sim, X0, Z0, EAST);
    setClass(sim, 'healer');
    petOf(sim, 'orc', 5);
    sim.loot.sum();
    for (const dx of [6, 9, 13, 17]) beast(sim, 'wolf', X0 + dx, Z0 + (dx % 3) - 1, { hp: 6 });
    wound(sim.hero, 200);
    const keys = { 60: 'ward', 180: 'renew', 330: 'purge', 500: 'grace', 790: 'haven' }, kinds = new Set();
    for (let i = 0; i < 900; i++) {
      sim.step(input({ attack: i % 3 === 0, aim: EAST + Math.sin(i / 40) * 0.5, spell: keys[i] || null, mx: i > 860 ? -1 : 0 }));
      for (const e of sim.events) kinds.add(e.kind);
    }
    const L = sim.healer;
    return { kinds, state: JSON.stringify([sim.hero, L.bolts, L.renews, L.wards, L.haven, sim.pet.it, sim.monsters.loose, sim.monsters.hits, sim.events]) };
  };
  const a = game();
  assert.ok(a.state === game().state && JSON.parse(a.state)[7].some(x => x.kind === 'bolt'), 'two games of the same inputs differ, or no bolt landed in them');
  assert.ok(['bolt', 'ward', 'renew', 'heal', 'purge', 'haven', 'grace'].every(k => a.kinds.has(k)), `the game of this test did not cast her spells: ${[...a.kinds]}`);
});

run();
