// The checks of what comes of the creatures, run in Node with no browser:  node tools/pet-test.js
// The cards, the taming, the pet (its heel, its fights, her orders, its levels and its kind's skills), the invasions, the
// things that drop. Played on the island with the creatures' helpers (tools/lib/isle.js); an invasion comes into a
// city, and the island has none yet: those tests are played in the old world's Mid-City (OLD: tools/lib/creatures.js).
import assert from 'node:assert/strict';
import { TICK, HERO, SLASH } from '../shared/config/core.js';
import { MON, SPECIES, TIER, TIERS, FIGHT, PET, RAID, LOOT, SLOTS, AFFIX, AIL, AILS } from '../shared/config/bestiary.js';
import { KITS, PETS } from '../shared/config/pets.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { kindsOf, slamR } from '../shared/monsters.js';
import { hurtHero } from '../shared/life.js';
import { xpFor } from '../shared/pet.js';
import { ownOf, giftsOf } from '../shared/pet-skills.js';
import { levelShare, itemName } from '../shared/loot.js';
import { W, test, input, play, until, flat, alone, stand, beast, go, cutAt, X0, Z0, petOf, rayAt, run } from './lib/isle.js';
import * as OLD from './lib/creatures.js';

// ---- 3. the cards ----
test('a creature\'s card drops now and then: the rarer the creature the rarer its card; a leader\'s always', () => {
  const sim = alone(), kills = 400, fell = (kind, o) => sim.monsters.damage(beast(sim, kind, X0, Z0, o), 1e9, 'hero');
  sim.loot.take = () => false; // (no thing is worn: a thing «of the collector» would make the cards likelier)
  for (let i = 0; i < kills; i++) fell('wolf'), fell('unicorn'), fell('dragon');
  const { wolf, unicorn, dragon = 0 } = sim.loot.cards;
  assert.ok(Math.abs(wolf / kills - TIER.D.card) < 0.06 && Math.abs(unicorn / kills - TIER.C.card) < 0.04 && dragon / kills < 0.03, `of ${kills} kills each: ${wolf} cards of the wolf, ${unicorn} of the unicorn, ${dragon} of the dragon`);
  assert.ok(wolf > unicorn && unicorn > dragon, 'a rarer creature\'s card is not rarer');
  assert.equal(sim.events.filter(e => e.kind === 'card').at(-1).n, sim.loot.cards[Object.keys(SPECIES).find(k => SPECIES[k].name === sim.events.filter(e => e.kind === 'card').at(-1).name)], 'the card told of is not the card counted');
  const had = sim.loot.cards.djinn || 0;
  fell('djinn', { boss: true });
  assert.equal(sim.loot.cards.djinn, had + 1, 'a leader left no card');
});

// ---- 4. the taming ----
test('a creature can be tamed only beaten down, from near, and tried once; a leader never', () => {
  const sim = alone(), h = stand(sim, X0, Z0), wolf = beast(sim, 'wolf', X0 + 3, Z0), E = input({ tame: true });
  const last = () => sim.events.at(-1).kind;
  h.safe = 1e9; // (nobody hurts her meanwhile)
  sim.pet.random = () => 0.999; // (the luck of this test: no try works)
  sim.step(E);
  assert.ok(last() === 'tameNone' && !wolf.tried && !sim.pet.it, 'a whole creature could be tried');
  wolf.hp = wolf.max * PET.tameAt - 1;
  stand(sim, X0 - 10, Z0);
  sim.step(E);
  assert.ok(last() === 'tameNone' && !wolf.tried, 'it could be tried from 13 m');
  stand(sim, wolf.x - 2, wolf.z);
  sim.step(E);
  assert.ok(last() === 'tameFail' && wolf.tried && !sim.pet.it && !wolf.gone, 'a try that failed is not told, or tamed it');
  sim.pet.random = () => 0;
  sim.step(E);
  assert.ok(last() === 'tameNone' && !sim.pet.it, 'the same creature could be tried twice');
  const boss = beast(sim, 'wolf', h.x + 2, h.z + 2, { boss: true });
  boss.hp = 1;
  sim.step(E);
  assert.ok(last() === 'tameNone' && !sim.pet.it, 'a leader could be tamed');
});

test('a tamed creature is her pet: out of the monsters with no loot, of the first level; a new pet takes the old one\'s place', () => {
  const sim = alone(), h = stand(sim, X0, Z0), orc = beast(sim, 'orc', X0 + 2, Z0);
  h.safe = 1e9;
  sim.pet.random = () => 0;
  orc.hp = 10;
  sim.step(input({ tame: true }));
  const p = sim.pet.it;
  assert.ok(p && p.kind === 'orc' && p.lvl === 1 && p.hp === p.max && flat(p, orc) < 0.01, 'the tamed orc is not her pet');
  assert.ok(sim.events.at(-1).kind === 'tamed' && sim.events.at(-1).name === 'Орк');
  sim.step(NO_INPUT);
  assert.ok(!sim.monsters.near.includes(orc) && !sim.loot.cards.orc && !sim.events.some(e => e.kind === 'item' || e.kind === 'card'), 'the tamed one is still a monster, or left loot');
  const naga = beast(sim, 'naga', h.x + 2, h.z);
  naga.hp = 10;
  sim.step(input({ tame: true }));
  assert.ok(sim.pet.it !== p && sim.pet.it.kind === 'naga' && sim.pet.it.lvl === 1, 'the new pet did not take the old one\'s place');
});

test('the rarer the creature, the lower the chance to tame it and the stronger the pet; its cards make it likelier, twice at most', () => {
  const sim = alone(), P = sim.pet, of = kind => beast(sim, kind, X0, Z0);
  for (let i = 1; i < TIERS.length; i++) {
    const lo = kindsOf(TIERS[i - 1])[0], hi = kindsOf(TIERS[i])[0];
    assert.ok(P.chance(of(hi)) < P.chance(of(lo)), `${hi} is not harder to tame than ${lo}`);
    assert.ok(P.make(hi, sim.hero).max > P.make(lo, sim.hero).max && P.make(hi, sim.hero).dmg > P.make(lo, sim.hero).dmg, `a pet ${hi} is not stronger than a pet ${lo}`);
  }
  assert.equal(P.chance(of('dragon')), TIER.S.tame);
  sim.loot.cards.dragon = 5;
  assert.ok(Math.abs(P.chance(of('dragon')) - TIER.S.tame * 1.5) < 1e-9, 'five cards do not make it half likelier');
  sim.loot.cards.dragon = 500;
  assert.ok(Math.abs(P.chance(of('dragon')) - TIER.S.tame * 2) < 1e-9, 'the cards have no limit');
  // by the game's own luck: of 300 beaten wolves about half are tamed
  let tamed = 0;
  for (let i = 0; i < 300; i++) {
    const wolf = beast(sim, 'wolf', sim.hero.x + 2, sim.hero.z);
    wolf.hp = 1;
    sim.pet.it = null;
    sim.monsters.near = [wolf];
    sim.pet.tame();
    tamed += sim.pet.it ? 1 : 0;
    wolf.gone = true;
    sim.monsters.loose = [];
    sim.monsters.near = [];
  }
  assert.ok(Math.abs(tamed / 300 - TIER.D.tame) < 0.08, `of 300 tries ${tamed} worked`);
});

// ---- 5. the pet ----
test('the pet keeps at her heel, walking and running; at the wheel it rides with her and gets out with her', () => {
  const sim = alone(), h = stand(sim, X0, Z0), p = petOf(sim, 'kraken'); // (the slowest kind: as a pet it keeps up)
  play(sim, 6, go(1, 0));
  assert.ok(h.x - X0 > 40 && flat(p, h) < PET.heel + 3, `she ran 45 m, her pet is ${flat(p, h).toFixed(1)} m behind`);
  play(sim, 2);
  assert.ok(flat(p, h) <= PET.heel + 0.1 && flat(p, h) > HERO.r && !p.moving, 'it does not stand at her heel');
  const c = sim.car;
  Object.assign(c, { x: h.x + 2.2, z: h.z, yaw: Math.PI / 2, y: W.groundAt(h.x + 2.2, h.z), vx: 0, vz: 0 });
  sim.step(input({ use: true }));
  play(sim, 4, input({ throttle: 1 }));
  assert.ok(h.inCar && p.riding && flat(p, c) < 0.01, 'at the wheel her pet is not with her');
  until(sim, 6, () => sim.canUse() === 'exit', input({ throttle: -1 }));
  sim.step(input({ use: true }));
  sim.step(NO_INPUT);
  assert.ok(!h.inCar && !p.riding && flat(p, h) < 5 && !W.col.blocked(p.x, p.z), 'it did not get out with her');
});

test('the pet fights by itself what fights her; its kills are hers (the card, its own experience and levels)', () => {
  const sim = alone(), h = stand(sim, X0, Z0), p = petOf(sim, 'wolf'), orc = beast(sim, 'orc', X0 + 10, Z0);
  sim.loot.random = () => 0; // (the luck of this test: every kill leaves a card)
  assert.ok(until(sim, 40, () => orc.dead > 0), 'her pet did not fell what fought her');
  assert.ok(h.swing < 0 && h.hp > 0, 'she was to stand, no more');
  assert.equal(sim.loot.cards.orc, 1, 'her pet\'s kill left no card');
  assert.ok(p.lvl === 3 && p.xp === TIER.D.xp - xpFor(1) - xpFor(2), `after one kill it is of level ${p.lvl} with ${p.xp} xp`);
  assert.ok(sim.events.filter(e => e.kind === 'petLvl').length === 2 && p.max > SPECIES.wolf.hp * PET.hp);
  play(sim, 25);
  assert.ok(p.hp === p.max && flat(p, h) <= PET.heel + 0.1, 'the fight over, it did not mend and come to heel');
});

test('an order: on a creature the pet goes for it; on the ground it goes there and holds the place until she is far', () => {
  const sim = alone(), h = stand(sim, X0, Z0), p = petOf(sim, 'wolf', 30), orc = beast(sim, 'orc', X0 + 25, Z0);
  h.safe = 1e9;
  play(sim, 1);
  assert.ok(!orc.foe && flat(p, h) < PET.heel + 1, 'with no order the pet left her, or the creature woke');
  sim.step(input({ order: rayAt(sim, orc.x, orc.z) }));
  assert.ok(p.sent === orc && sim.events.at(-1).kind === 'petAttack', 'the order on a creature was not taken');
  assert.ok(until(sim, 30, () => orc.dead > 0) && orc.foe === 'pet', 'the pet did not fell the creature it was sent at');
  sim.step(input({ order: rayAt(sim, X0 + 15, Z0 + 4) }));
  assert.ok(p.post && !p.sent && sim.events.at(-1).kind === 'petGo' && Math.hypot(p.post.x - X0 - 15, p.post.z - Z0 - 4) < 1.5, 'the order on the ground was not taken');
  play(sim, 5);
  assert.ok(flat(p, p.post) < 0.6 && flat(p, h) > 10, 'it did not go where it was sent');
  play(sim, 3, go(-1, 0));
  assert.ok(p.post && flat(p, p.post) < 0.6, 'it left its place though she is near');
  play(sim, (PET.leash + 45) / HERO.run, go(1, 0));
  play(sim, 10);
  assert.ok(!p.post && flat(p, h) < PET.heel + 2, `she went far, and it did not come back to her: it is ${flat(p, h).toFixed(1)} m away, its post ${JSON.stringify(p.post)}, she is ${p.post ? flat(p.post, h).toFixed(0) : 0} m from it`);
});

// ---- 5a. the pet's skills (config/pets.js, pet-skills.js) ----
const skillAt = (kind, name) => KITS[kind].skills.findIndex(s => s.name === name);
/** Only this skill of its kit is ready (by its name); none: the pet strikes plain blows only. */
const only = (p, name) => KITS[p.kind].skills.forEach((s, i) => (p.cds[i] = s.name === name ? 0 : 1e9));
/** A game with her, a pet of a kind and a level by her, and a tough creature that does not hurt, `far` m east of her; the pet is sent at it. */
function duel(kind, lvl, far = 3, foe = 'yeti') {
  const sim = alone(), h = stand(sim, X0, Z0), p = petOf(sim, kind, lvl), m = beast(sim, foe, X0 + far, Z0, { hp: 1000 });
  h.safe = 1e9;
  m.dmg = 0;
  sim.pet.luck = () => 0; // (the luck of these tests: every chance comes true)
  sim.step(input({ order: rayAt(sim, m.x, m.z) }));
  return { sim, h, p, m };
}
const lost = m => m.max - m.hp;

test('the pet\'s levels: 1 to 100, each takes more; it grows stronger; its kind\'s skills open with its levels and are told of', () => {
  const sim = alone(), p = petOf(sim, 'wolf'), max1 = p.max, dmg1 = p.dmg;
  for (let l = 2; l <= 99; l++) assert.ok(xpFor(l) > xpFor(l - 1));
  const told = [];
  let belt = 0;
  for (let i = 0, n = sim.told; i < 200 && p.lvl < 100; i++, n = sim.told) {
    sim.pet.gain({ tier: 'S', boss: true, x: p.x, z: p.z });
    told.push(...sim.events.filter(e => e.n > n && e.kind === 'petSkill').map(e => e.name));
    belt += sim.events.filter(e => e.n > n && e.kind === 'petBelt').length;
  }
  assert.ok(p.lvl === PET.maxLvl && p.xp === 0, `it is of level ${p.lvl}`);
  sim.pet.gain({ tier: 'S', boss: true, x: p.x, z: p.z });
  assert.equal(p.lvl, 100, 'it grew over level 100');
  assert.ok(Math.abs(p.max / max1 - (1 + PET.perLvl * 99)) < 0.01 && Math.abs(p.dmg / dmg1 - (1 + PET.perLvl * 99)) < 0.01, 'at level 100 it is not as strong as it should be');
  assert.deepEqual(told, KITS.wolf.skills.filter(s => s.lvl > 1).map(s => s.name), 'its skills were not told of as they opened');
  assert.equal(belt, 1, 'its belt\'s gift was not told of once');
  // a kill far from the pet teaches it nothing
  p.lvl = 1;
  sim.pet.gain({ tier: 'S', boss: false, x: p.x + PET.xp.share + 5, z: p.z });
  assert.equal(p.lvl, 1);
});

test('every kind has its kit: nine skills or more in the order they open, the first at level 1, each of a type the game can do', () => {
  const gifts = Object.keys(new Sim(W).loot.bonus), own = Object.keys(ownOf({ kind: 'wolf', lvl: 1 }));
  const TYPES = ['hit', 'area', 'leap', 'heal', 'passive', 'rise', 'revive', 'finish'], FX = [...AILS, 'taunt'];
  assert.deepEqual(Object.keys(KITS).sort(), Object.keys(SPECIES).sort(), 'the kits are not one a kind');
  for (const kind in KITS) {
    const K = KITS[kind], S = K.skills;
    assert.ok(K.role && S.length >= 9 && S[0].lvl === 1 && S.at(-1).lvl === 100, `${kind}: ${S.length} skills, from level ${S[0].lvl} to ${S.at(-1).lvl}`);
    assert.ok(S.every((s, i) => s.lvl >= 1 && s.lvl <= 100 && (!i || S[i - 1].lvl <= s.lvl)) && new Set(S.map(s => s.name)).size === S.length, `${kind}: its skills are out of order, or two have one name`);
    for (const o of [K.bond, K.belt, ...S.map(s => s.gifts || {})]) for (const k in o) assert.ok(gifts.includes(k) && o[k] > 0, `${kind}: «${k}» is nothing she can be given`);
    for (const s of S) {
      assert.ok(TYPES.includes(s.type), `${kind}, ${s.name}: no such type as ${s.type}`);
      for (const k in s.own || {}) assert.ok(own.includes(k), `${kind}, ${s.name}: «${k}» is nothing a pet can have`);
      if (s.fx) assert.ok(FX.includes(s.fx[0]) && s.fx[1] > 0 && s.fx[1] <= 1 && s.fx[2] > 0, `${kind}, ${s.name}: it lays ${s.fx}`);
      if (['hit', 'area', 'leap', 'heal', 'rise', 'revive'].includes(s.type)) assert.ok(s.cd > 0, `${kind}, ${s.name}: it never waits`);
      if (s.type === 'area' && s.k === 0) assert.ok(s.fx, `${kind}, ${s.name}: it does nothing`);
      if (s.type === 'passive') assert.ok(s.gifts || s.own, `${kind}, ${s.name}: it gives nothing`);
    }
  }
});

test('a skill that strikes: its blows in a row, each its share; then it waits, and the others a moment; a plain blow in between', () => {
  const { sim, p, m } = duel('orc', 1), i = skillAt('orc', 'Двойной удар'), S = KITS.orc.skills[i];
  assert.ok(until(sim, 6, () => m.hp < m.max), 'the pet did not strike');
  assert.ok(Math.abs(lost(m) - p.dmg * S.k * S.n) < 0.01 && Math.abs(p.cds[i] - S.cd) < 0.05 && Math.abs(p.gap - PETS.gap) < 0.05, `its two blows took ${lost(m).toFixed(1)}, not ${(p.dmg * S.k * S.n).toFixed(1)}`);
  const was = m.hp;
  assert.ok(until(sim, 6, () => m.hp < was) && Math.abs(was - m.hp - p.dmg) < 0.01, 'its next blow was not a plain one');
});

test('a skill lays what it carries: a weakness, a burn that bites by the second; a leader is never stunned', () => {
  const a = duel('orc', 15);
  only(a.p, 'Точный удар');
  assert.ok(until(a.sim, 6, () => a.m.hp < a.m.max) && Math.abs(lost(a.m) - a.p.dmg * 1.8) < 0.01 && Math.abs(a.m.ail.weak - 10) < 0.05, 'the heavy blow did not land with its weakness');
  const b = duel('wispRed', 15, 3);
  only(b.p, 'Огненный шар');
  assert.ok(until(b.sim, 6, () => b.m.hp < b.m.max), 'the fire ball was not cast');
  const blow = b.p.dmg * 1.6, hp = b.m.hp;
  assert.ok(Math.abs(lost(b.m) - blow) < 0.01 && Math.abs(b.m.burn - blow * 0.3) < 0.01 && b.m.ail.burn > 4.9, 'the fire ball did not set it on fire');
  b.p.dmg = 0; // (the burn alone: its plain blows take nothing)
  play(b.sim, 2);
  const bites = (hp - b.m.hp) / (blow * 0.3 * AIL.tick);
  assert.ok(bites >= 3.99 && bites <= 5.01, `in two seconds the burn bit ${bites.toFixed(2)} times`);
  play(b.sim, 4);
  const out = b.m.hp;
  play(b.sim, 2);
  assert.ok(b.m.ail.burn === 0 && b.m.hp === out, 'the burn did not go out');
  const sim = alone(), boss = beast(sim, 'orc', X0, Z0, { boss: true });
  assert.ok(!sim.monsters.afflict(boss, 'stun', 4) && !sim.monsters.afflict(boss, 'fear', 4) && boss.ail.stun === 0, 'a leader was stunned');
  assert.ok(sim.monsters.afflict(boss, 'weak', 10) && boss.ail.weak === 10 * AIL.boss, 'a weakness does not hold on a leader for its share of the time');
});

test('what is laid on a creature works: stunned it stands, afraid it runs, blinded it misses, weak it strikes softer, soft it takes more', () => {
  const fight = ail => {
    const sim = alone(), h = stand(sim, X0, Z0), wolf = beast(sim, 'wolf', X0 + 1.2, Z0);
    if (ail) sim.monsters.afflict(wolf, ail, 30);
    play(sim, 3);
    return { h, wolf, lost: FIGHT.hp - h.hp };
  };
  const plain = fight(null), weak = fight('weak'), blind = fight('blind'), stun = fight('stun'), fear = fight('fear');
  assert.ok(plain.lost >= SPECIES.wolf.dmg * 2, 'a wolf by her did not strike her');
  assert.ok(Math.abs(weak.lost - plain.lost * AIL.weak) < 0.01, `weak, it took ${weak.lost} of her, not ${plain.lost * AIL.weak}`);
  assert.ok(blind.lost === 0 && blind.wolf.foe === 'hero' && blind.wolf.cd > 0, 'blinded, it did not strike the air');
  assert.ok(stun.lost === 0 && flat(stun.wolf, stun.h) < 1.5, 'stunned, it did not stand');
  assert.ok(fear.lost === 0 && flat(fear.wolf, fear.h) > 8, `afraid, it is ${flat(fear.wolf, fear.h).toFixed(1)} m from her`);
  const sim = alone(), yeti = beast(sim, 'yeti', X0, Z0);
  sim.monsters.afflict(yeti, 'soft', 5);
  assert.ok(Math.abs(sim.monsters.damage(yeti, 10, 'hero') - 10 * AIL.soft) < 1e-9, 'soft, it did not take the more');
});

test('a skill on an area: everybody within its reach, the nearest of them if it takes so many; a cry lays its thing on those in the fight', () => {
  const { sim, p, m } = duel('djinn', 15, 6), i = skillAt('djinn', 'Вихрь'), S = KITS.djinn.skills[i];
  const by = [[0.8, 1], [-0.8, 1.2], [0.5, -1.4], [3, 3.2]].map(([dx, dz]) => beast(sim, 'yeti', m.x + dx, m.z + dz, { hp: 1000 })), far = by[3];
  for (const o of by) o.dmg = 0;
  only(p, 'Вихрь');
  assert.ok(until(sim, 6, () => m.hp < m.max), 'the whirl was not cast');
  const hit = [m, ...by].filter(o => o.hp < o.max);
  assert.ok(hit.length === S.most && !hit.includes(far) && hit.every(o => Math.abs(lost(o) - p.dmg * S.k) < 0.01 && o.ail.stun > 0), `the whirl took ${hit.length} of them`);
  // the taunt: those that are after her go for the pet
  const t = alone(), h = stand(t, X0, Z0), orc = petOf(t, 'orc', 10), wolf = beast(t, 'wolf', X0 + 2, Z0);
  wolf.dmg = 0;
  only(orc, 'Вызов');
  assert.ok(until(t, 4, () => wolf.taunt > 0) && wolf.foe === 'pet' && h.hp === FIGHT.hp, 'the wolf that went for her was not called off by her pet');
  // the cry: those in the fight run
  const c = alone(), wolfPet = (stand(c, X0, Z0), petOf(c, 'wolf', 20)), foe = beast(c, 'orc', X0 + 2, Z0);
  foe.dmg = 0;
  only(wolfPet, 'Рык');
  assert.ok(until(c, 4, () => foe.ail.fear > 0), 'the orc that went for her was not frightened');
  const was = { x: foe.x, z: foe.z }, hp = c.hero.hp;
  play(c, 1.5);
  assert.ok(flat(foe, was) > 3 && c.hero.hp === hp && foe.swing < 0, 'afraid, the orc did not run');
});

test('a leap: at a foe out of its reach it dashes, its first blow the harder and with the leap\'s stun; a skill from afar is cast from afar', () => {
  const { sim, p, m } = duel('orc', 25, 9), S = KITS.orc.skills[skillAt('orc', 'Таран')];
  assert.ok(until(sim, 2, () => p.dash), 'it did not dash at a foe nine metres off');
  assert.ok(until(sim, 5, () => m.hp < m.max) && Math.abs(lost(m) - p.dmg * S.k) < 0.01 && m.ail.stun > 0 && !p.dash && p.leapt < 0, `the blow after the leap took ${lost(m).toFixed(1)}`);
  const t = duel('deathTyrant', 25, 10);
  only(t.p, 'Дальний клинок');
  assert.ok(until(t.sim, 3, () => t.m.hp < t.m.max) && flat(t.p, t.m) > SPECIES.deathTyrant.range + t.m.r + 1, 'the far blade was not cast from afar');
});

test('the healing skills: at once, over a while, both of them; a pet that rises from a deadly blow, and one that keeps HER on her feet', () => {
  const a = alone(), h = stand(a, X0, Z0), uni = petOf(a, 'unicorn', 1), max = a.loot.hpMax;
  h.hp = max * 0.5;
  a.step(NO_INPUT);
  assert.ok(Math.abs(h.hp - max * 0.68) < 0.5 && uni.cds[0] > 9.9, `the healing light left her with ${h.hp.toFixed(0)}`);
  const b = alone(), hb = stand(b, X0, Z0), uni40 = petOf(b, 'unicorn', 40), mb = b.loot.hpMax;
  only(uni40, 'Успокаивающая сфера');
  hb.hp = mb * 0.8;
  play(b, 2);
  assert.ok(Math.abs(hb.hp - mb * (0.8 + 0.2 * (2 / 8)) - b.loot.bonus.regen * 2) < 2, `two seconds of the globe left her with ${(hb.hp / mb).toFixed(3)} of her health`);
  play(b, 6.5);
  assert.ok(hb.hp > mb - 1 && hb.mendT === 0, 'the globe did not heal her a fifth in eight seconds');
  const c = alone(), blue = (stand(c, X0, Z0), petOf(c, 'wispBlue', 100));
  blue.hp = blue.max * 0.3;
  c.step(NO_INPUT);
  assert.ok(Math.abs(blue.hp / blue.max - 0.6) < 0.01, 'the spirit of the undine did not heal the pet');
  // the unicorn rises once
  const u = alone(), up = (stand(u, X0, Z0), petOf(u, 'unicorn', 55));
  u.pet.hurt(1e9);
  assert.ok(!up.down && up.hp === up.max * 0.5, 'the light of resurrection did not leave it standing');
  u.pet.hurt(1e9);
  assert.ok(up.down > 0, 'it rose twice in a row');
  // the blue spirit keeps her up once
  const r = alone(), hr = stand(r, X0, Z0);
  petOf(r, 'wispBlue', 65);
  hurtHero(r, 1e9);
  assert.ok(!hr.dead && Math.abs(hr.hp - r.loot.hpMax * 0.6) < 0.01 && r.events.at(-1).kind === 'petSaved', 'the seraph\'s call did not keep her on her feet');
  hurtHero(r, 1e9);
  assert.ok(hr.dead > 0, 'she was kept up twice in a row');
});

test('what a pet gives her: its bond grows with its level, its belt\'s gift comes at 60, its auras add; lying, it gives nothing', () => {
  const sim = alone(), h = stand(sim, X0, Z0), p = petOf(sim, 'orc', 1), B = () => sim.loot.bonus;
  assert.ok(Math.abs(B().dmK - 0.05) < 1e-9 && Math.abs(B().armor - 3) < 1e-9 && Math.abs(sim.loot.blow().dmg - SLASH.dmg * 1.05) < 1e-9, 'the orc\'s bond is not on her');
  p.lvl = 100;
  sim.pet.grow(p);
  assert.ok(Math.abs(B().dmK - (0.05 * PETS.bondTop + 0.05 + 0.06)) < 1e-9 && Math.abs(B().armor - (3 * PETS.bondTop + 3)) < 1e-9 && B().regen === 4, `at level 100 it gives her ${JSON.stringify(giftsOf(p))}`);
  assert.ok(Math.abs(sim.loot.hpMax - FIGHT.hp * 1.06) < 1e-9 && Math.abs(h.hp - sim.loot.hpMax) < 1e-9, 'her health did not grow with its aura');
  sim.pet.hurt(1e9);
  assert.ok(p.down > 0 && B().dmK === 0 && sim.loot.hpMax === FIGHT.hp, 'a fallen pet still gives her its bond');
  play(sim, PET.down + 0.1);
  assert.ok(!p.down && B().regen === 4, 'on its feet again, it does not give her its bond');
  // the gifts that are the pet's alone: mana, a quicker blade, blows that miss her, harder spells
  const of = kind => { const s = alone(); stand(s, X0, Z0); petOf(s, kind, 1); return s; };
  const uni = of('unicorn'), wolf = of('wolf');
  play(uni, 5);
  assert.ok(uni.hero.mp === 120 && of('skeleton').hero.quick === 1.08 && of('naga').loot.bonus.spK === 0.08, 'the mana, the quick blade or the harder spells are not hers');
  wolf.pet.luck = () => 0;
  assert.equal(hurtHero(wolf, 50), 0, 'with the wolf\'s bond a blow never misses her');
  wolf.pet.luck = () => 0.99;
  assert.equal(hurtHero(wolf, 50), 50);
});

test('what its passive skills give the pet itself: its blow and its hide, a blow that falls twice, a foe that goes for her, one that is finished off', () => {
  const sim = alone(), dragon = (stand(sim, X0, Z0), petOf(sim, 'dragon', 1));
  assert.ok(Math.abs(dragon.dmg - SPECIES.dragon.dmg * PET.dmg * 1.1) < 1e-6, 'the dragon\'s blow is not a tenth harder');
  sim.pet.hurt(100);
  assert.ok(Math.abs(dragon.max - dragon.hp - 90) < 1e-6, 'the dragon\'s hide did not take a tenth of the blow');
  assert.ok(Math.abs(ownOf({ kind: 'djinn', lvl: 100 }).bat - 0.8) < 1e-9 && ownOf({ kind: 'naga', lvl: 55 }).guard === 1.5 && ownOf({ kind: 'wolf', lvl: 100 }).dodge === 0.2);
  const two = duel('centaur', 40, 6);
  two.p.gap = 1e9;
  assert.ok(until(two.sim, 6, () => two.m.hp < two.m.max) && Math.abs(lost(two.m) - two.p.dmg * 2) < 0.01, 'the centaur\'s plain blow did not fall twice');
  const hid = duel('unicorn', 10, 3);
  assert.ok(until(hid.sim, 6, () => hid.m.hp < hid.m.max) && hid.m.foe === 'hero', 'what the hidden unicorn struck went for it');
  const fin = duel('deathTyrant', 40, 3), plainOne = duel('deathTyrant', 39, 3);
  for (const d of [fin, plainOne]) (d.m.hp = d.m.max * 0.105), until(d.sim, 6, () => d.m.hp < d.m.max * 0.105);
  assert.ok(fin.m.dead > 0 && !plainOne.m.dead, 'the requiem did not finish off a creature under a ninth of its health (or a blow without it did)');
});

test('every skill of every kind is used in a fight; what the skills keep stays a thing JSON can hold', () => {
  for (const kind in KITS) {
    const sim = alone(), h = stand(sim, X0, Z0), p = petOf(sim, kind, 100), S = KITS[kind].skills, seen = new Set();
    sim.pet.luck = () => 0;
    const foes = [[7, 0], [8, 2], [8, -2], [9, 0]].map(([dx, dz]) => beast(sim, 'orc', X0 + dx, Z0 + dz, { hp: 400 }));
    for (const m of foes) m.dmg = 2;
    h.hp = sim.loot.hpMax * 0.35;
    for (let i = 0; i < 70 / TICK; i++) {
      sim.step(NO_INPUT);
      if (i % 600 === 599) (h.hp = sim.loot.hpMax * 0.35), (p.hp = Math.min(p.hp, p.max * 0.35)); // (hurt again: the healers have work)
      for (const k in p.cds) if (p.cds[k] > 0) seen.add(+k);
    }
    const active = S.map((s, i) => i).filter(i => ['hit', 'area', 'leap', 'heal'].includes(S[i].type));
    assert.deepEqual(active.filter(i => !seen.has(i)).map(i => S[i].name), [], `${kind}: skills never used in seventy seconds of a fight`);
    // (what the skills keep in the pet and in a creature: numbers JSON can hold, as the rest of the Sim's state)
    const kept = { cds: p.cds, own: p.own, gap: p.gap, leapt: p.leapt, fx: p.fx, ail: sim.monsters.near.map(m => [m.ail, m.burn, m.bite]) };
    assert.deepEqual(JSON.parse(JSON.stringify(kept)), kept, `${kind}: what its skills keep is not a thing JSON can hold`);
  }
});

test('a fallen pet is left alone and is not lost: it stands up by her, whole', () => {
  const sim = alone(), h = stand(sim, X0, Z0), p = petOf(sim, 'wolf'), orc = beast(sim, 'orc', X0 + 30, Z0);
  h.safe = 1e9;
  sim.step(input({ order: rayAt(sim, orc.x, orc.z) }));
  orc.dmg = 1e6;
  assert.ok(until(sim, 15, () => p.down > 0) && sim.events.some(e => e.kind === 'petDown'), 'the creature did not fell her pet');
  play(sim, 1);
  assert.ok(!orc.foe && orc.swing < 0, 'it goes on at the fallen pet');
  play(sim, PET.down);
  assert.ok(!p.down && p.hp === p.max && flat(p, h) < 5, 'it did not stand up by her, whole');
});

// ---- 6. the invasions ----
/** A game with no packs where an invasion is just starting, she in Mid-City (of the old world: the island has no city). */
function raided() {
  const sim = OLD.inCity(OLD.alone());
  sim.raid.next = 0;
  sim.step(NO_INPUT);
  return sim;
}

test('an invasion comes into the city she is in: a crowd of every tier on a street near her, and a leader 3–4 times her height', () => {
  const sim = raided(), h = sim.hero, R = sim.raid.on;
  assert.ok(R, 'no invasion began though she is in the city');
  assert.ok(R.mob.length >= RAID.mob[0] && R.mob.length <= RAID.mob[1], `${R.mob.length} came with the leader`);
  const S = SPECIES[R.boss.kind], e = sim.events.at(-1);
  assert.ok(e.kind === 'raid' && e.city === 'Мид-Сити' && e.name === S.name, 'the invasion is not told of');
  assert.ok(R.boss.boss && R.boss.h >= 3 * HERO.h && R.boss.h <= 4 * HERO.h, `the leader is ${(R.boss.h / HERO.h).toFixed(1)} times her height`);
  assert.ok(R.boss.max === S.hp * RAID.hp && R.boss.dmg === S.dmg * RAID.dmg && R.boss.r > S.r * 1.3, 'the leader is not the stronger for being one');
  assert.ok(R.boss.max / (SLASH.dmg / SLASH.cd) >= 25, 'her blade alone fells the leader in under half a minute');
  for (const m of [R.boss, ...R.mob]) {
    assert.ok(SPECIES[m.kind] && m.raid && sim.monsters.loose.includes(m));
    assert.ok(OLD.W.cityAt(m.x, m.z) && !OLD.W.col.blocked(m.x, m.z), `a ${m.kind} of the crowd stands in a wall or out of the city`);
    assert.ok(flat(m, h) > RAID.from[0] * 0.5 && flat(m, h) < RAID.from[1] + 60, `a ${m.kind} of the crowd came ${flat(m, h).toFixed(0)} m from her`);
  }
  // by the game's own luck, over many invasions: creatures of every tier come, the weak the oftenest
  const seen = { D: 0, C: 0, B: 0, A: 0, S: 0 };
  for (let i = 0; i < 60; i++) {
    for (const m of sim.raid.on.mob) seen[m.tier]++;
    sim.raid.end('raidGone');
    sim.monsters.loose = [];
    sim.raid.start();
  }
  assert.ok(seen.D > seen.C && seen.C > seen.B && seen.B > seen.A && seen.A > seen.S && seen.S > 0, `the crowds' tiers: ${JSON.stringify(seen)}`);
});

test('the first invasion comes a minute and a half into the game; out of a city none comes, and it is tried again', () => {
  const sim = OLD.inCity(new Sim(OLD.W));
  sim.life = Infinity;
  play(sim, RAID.first - 1);
  assert.ok(!sim.raid.on && !sim.monsters.loose.length, 'an invasion came too soon');
  play(sim, 2);
  assert.ok(sim.raid.on, 'no invasion after its time');
  const out = alone();
  stand(out, X0, Z0);
  out.raid.next = 0;
  out.step(NO_INPUT);
  assert.ok(!out.raid.on && out.raid.next === RAID.retry && !out.monsters.loose.length, 'an invasion came to her out of any city');
});

test('the crowd knows where she is: it comes to her through the streets and fights her', () => {
  const sim = raided(), h = sim.hero;
  assert.ok(until(sim, 40, () => h.hp < FIGHT.hp), 'in 40 s nobody of the crowd got to her');
  const by = () => sim.raid.on.mob.filter(m => flat(m, h) < 25).length;
  assert.ok(until(sim, 60, () => ((h.hp = FIGHT.hp), by() >= 4)), `in a minute more only ${by()} of the crowd came to her`); // (her health is kept up: the test is of the crowd's way)
  for (const m of sim.monsters.loose) assert.ok(!OLD.W.col.blocked(m.x, m.z), `a ${m.kind} of the crowd ended in a wall`);
});

test('the leader\'s blow on a circle is seen coming: it falls on her standing, and she can run out of it', () => {
  for (const runs of [false, true]) {
    const sim = alone(), h = stand(sim, X0, Z0), k = (RAID.tall * HERO.h) / SPECIES.orc.h;
    const boss = sim.monsters.add('orc', X0 + 5, Z0, { raid: true, boss: true, k, hp: RAID.hp, dmg: RAID.dmg });
    h.hp = sim.loot.hpMax; // (whole when it comes)
    assert.ok(until(sim, RAID.slam.cd + 2, () => boss.slam >= 0), 'the leader never wound up its blow on a circle');
    const hp = (h.hp = FIGHT.hp);
    play(sim, RAID.slam.wind + 0.05, runs ? go(-1, 0) : NO_INPUT);
    if (runs) assert.ok(h.hp === hp && flat(h, boss) > slamR(boss), 'she ran out of the circle and was struck');
    else assert.ok(Math.abs(hp - h.hp - boss.dmg * RAID.slam.dmg) < 0.01 && boss.slam < 0 && boss.slamCd > 0, `standing in the circle she lost ${hp - h.hp}`);
  }
});

test('the leader felled, the invasion is won: its card and a thing, blue at least; the creatures left are gone; the next is minutes off', () => {
  const sim = raided(), boss = sim.raid.on.boss, kind = boss.kind;
  sim.monsters.damage(boss, 1e9, 'hero');
  assert.ok(!sim.raid.on && sim.events.some(e => e.kind === 'raidWon' && e.name === SPECIES[kind].name), 'the invasion is not won');
  assert.equal(sim.loot.cards[kind], 1, 'the leader left no card');
  const item = sim.events.find(e => e.kind === 'item');
  assert.ok(item && item.tier >= LOOT.leaderTier && item.worn, 'the leader left no thing, or one under blue');
  assert.ok(sim.raid.next >= RAID.every[0] && sim.raid.next <= RAID.every[1], 'the next invasion is not minutes off');
  play(sim, RAID.leave + MON.corpse + 0.2);
  assert.ok(!sim.monsters.loose.length && !sim.monsters.near.length, 'the creatures of the crowd are still there');
});

test('every kind of leader, as huge as it is, comes to its blow on a circle (its circle is wider than its own reach)', () => {
  for (const kind in SPECIES) {
    const sim = alone(), h = stand(sim, X0, Z0), S = SPECIES[kind], k = (RAID.tall * HERO.h) / S.h;
    const boss = sim.monsters.add(kind, X0 + S.r * k + 3, Z0, { raid: true, boss: true, k, hp: RAID.hp, dmg: RAID.dmg });
    assert.ok(until(sim, RAID.slam.cd + 6, () => ((h.hp = FIGHT.hp), boss.slam >= 0)), `a leader ${kind} never wound up its blow on a circle`);
    assert.ok(flat(h, boss) < slamR(boss) + HERO.r, `a leader ${kind} wound it up with her out of the circle`);
  }
});

test('the leader not felled in time, the crowd leaves', () => {
  const sim = raided();
  sim.hero.safe = 1e9;
  sim.raid.on.left = 0.05;
  play(sim, 0.1);
  assert.ok(!sim.raid.on && sim.events.at(-1).kind === 'raidGone' && sim.monsters.loose.length > 0);
  play(sim, RAID.leave + 0.1);
  assert.ok(!sim.monsters.loose.length && !sim.loot.cards[Object.keys(sim.loot.cards)[0]], 'the crowd did not leave, or left loot');
});

// ---- 7. the things that drop ----
/** Every thing that falls to her is noted (and taken as ever). */
function noted(sim) {
  const got = [], take = sim.loot.take.bind(sim.loot);
  sim.loot.take = it => (got.push(it), take(it));
  return got;
}
const fellMany = (sim, kind, n, o) => {
  for (let i = 0; i < n; i++) sim.monsters.damage(beast(sim, kind, X0, Z0, o), 1e9, 'hero');
};

test('a thing drops now and then, the oftener the rarer the creature; a leader always leaves one', () => {
  const sim = alone(), got = noted(sim);
  fellMany(sim, 'wolf', 1000);
  const weak = got.length;
  fellMany(sim, 'dragon', 1000);
  const strong = got.length - weak;
  assert.ok(Math.abs(weak / 1000 - LOOT.item[0]) < 0.03 && Math.abs(strong / 1000 - LOOT.item[4]) < 0.05, `of 1000 kills each: ${weak} things from wolves, ${strong} from dragons`);
  fellMany(sim, 'wolf', 20, { boss: true });
  assert.equal(got.length, weak + strong + 20, 'a leader left no thing');
  assert.ok(got.slice(-20).every(it => it.tier >= LOOT.leaderTier));
  for (const it of got) assert.ok(it.slot >= 0 && it.slot < SLOTS.length && it.tier >= 1 && it.tier <= 5 && it.lv >= 1 && it.lv <= 100 && it.v > 0 && itemName(it).length > 3);
  assert.ok(new Set(got.map(it => it.slot)).size === SLOTS.length, 'some slot never drops');
});

test('from the weak, blue is rare and nothing is over blue; a run of bad luck ends in a blue one; from the strong, red and gold fall', () => {
  const sim = alone(), got = noted(sim), share = (l, t) => l.filter(it => it.tier === t).length / l.length;
  fellMany(sim, 'wolf', 12000);
  assert.ok(got.length > 700 && got.every(it => it.tier <= 3 && it.lv === TIER.D.lv), 'a wolf left a thing over blue, or of another level than its own');
  assert.ok(share(got, 3) > 0.04 && share(got, 3) < 0.2 && share(got, 1) > share(got, 2) && share(got, 2) > share(got, 3), `from wolves: ${share(got, 1).toFixed(2)} white, ${share(got, 2).toFixed(2)} green, ${share(got, 3).toFixed(2)} blue`);
  let run = 0, longest = 0;
  for (const it of got) (run = it.tier >= 3 ? 0 : run + 1), (longest = Math.max(longest, run));
  assert.ok(longest > 10 && longest <= Math.ceil(1 / LOOT.pity), `the longest run with no blue was ${longest} drops`);
  const top = [];
  sim.loot.take = it => (top.push(it), false);
  fellMany(sim, 'dragon', 3000);
  assert.ok(share(top, 5) > 0.02 && share(top, 4) > 0.15 && share(top, 3) > 0.3 && top.every(it => it.lv === 100), `from dragons: ${share(top, 5).toFixed(2)} gold, ${share(top, 4).toFixed(2)} red`);
});

test('a thing\'s stat: its slot\'s by tier, a share by level; a blue thing of the first levels is worth having', () => {
  const sim = alone(), at = (tier, lv) => SLOTS[0].v[tier] * levelShare(tier, lv);
  for (let t = 1; t <= 5; t++) {
    assert.ok(Math.abs(levelShare(t, 100) - 1) < 1e-9 && levelShare(t, 1) < 1 && levelShare(t, 50) > levelShare(t, 10));
    for (let i = 0; i < 40; i++) {
      const it = sim.loot.roll(t, 10 + i * 2);
      assert.ok(Math.abs(it.v - SLOTS[it.slot].v[t] * levelShare(t, it.lv)) < 0.01, 'a thing\'s stat is not its slot\'s by its tier and level');
      assert.ok(it.af.length === t && new Set(it.af.map(a => a.k)).size === t, 'a thing has not as many properties as its tier, each once');
      for (const a of it.af) assert.ok(a.v > 0 && a.v <= AFFIX[a.k].v[1] * LOOT.tm[t] + 1e-9, `a property ${a.k} is over its top`);
    }
  }
  // the blue of a beginner (from a creature of tier D) against the rest
  const lv = TIER.D.lv;
  assert.ok(at(3, lv) > at(2, lv) * 3 && at(3, lv) > at(1, 100) * 2 && at(3, lv) > at(2, 60), 'an early blue thing is not much better than the white and green ones');
  assert.ok(levelShare(3, lv) >= 0.45 && at(3, lv) > SLASH.dmg * 0.25, 'an early blue blade adds under a quarter to her blow');
});

test('she wears the better of two; what she wears works: the blade, the helm, the armour, the boots, the ring, the amulet, the thirst', () => {
  const sim = alone(), h = stand(sim, X0, Z0), L = sim.loot, yeti = beast(sim, 'yeti', X0 + 2.5, Z0, { hp: 100 });
  const thing = (slot, v, af = []) => ({ slot, tier: 3, lv: 10, v, af });
  yeti.dmg = 0; // (its blows take nothing: only what she wears is tried)
  sim.monsters.afflict(yeti, 'stun', 600); // (and it stands: a creature that follows her would be missed by a blow)
  assert.ok(L.take(thing(0, 21)) && L.worn[0].v === 21 && sim.events.at(-1).kind === 'item' && sim.events.at(-1).worn && sim.events.at(-1).tier === 3);
  assert.ok(!L.take({ slot: 0, tier: 1, lv: 10, v: 2, af: [] }) && L.worn[0].v === 21 && !sim.events.at(-1).worn, 'a worse blade took the better one\'s place');
  assert.ok(L.take(thing(0, 30)) && L.worn[0].v === 30, 'a better blade was left');
  play(sim, SLASH.cast, cutAt(sim, yeti));
  assert.equal(yeti.max - yeti.hp, SLASH.dmg + 30, `her blade's blow took ${yeti.max - yeti.hp}`);
  h.hp = 250;
  L.take(thing(1, 100));
  assert.ok(L.hpMax === FIGHT.hp + 100 && h.hp === 300, 'the helm did not add to her health, or her health lost its share');
  L.take(thing(2, 10));
  assert.equal(hurtHero(sim, 100), 90, 'her armour takes nothing');
  L.take(thing(3, 20));
  const x = h.x;
  play(sim, 2, go(-1, 0));
  const top = HERO.run * 1.2, went = top * 2 - (top * top) / (2 * HERO.acc); // (from standing: she picks her speed up first)
  assert.ok(Math.abs(x - h.x - went) < 0.5, `in her boots she went ${(x - h.x).toFixed(1)} m in 2 s, not ${went.toFixed(1)}`);
  stand(sim, X0, Z0);
  L.take(thing(4, 100));
  let hp = yeti.hp;
  until(sim, 2, () => yeti.hp < hp, cutAt(sim, yeti));
  assert.equal(hp - yeti.hp, (SLASH.dmg + 30) * FIGHT.crit, 'with the ring her blow is not a critical one');
  L.take(thing(5, 5, [{ k: 'ls', v: 0.1 }, { k: 'dmK', v: 0.5 }]));
  const mine = h.hp;
  play(sim, 1);
  assert.ok(Math.abs(h.hp - mine - 5) < 0.2, 'the amulet does not give health back');
  hp = yeti.hp;
  const before = h.hp;
  until(sim, 2, () => yeti.hp < hp, cutAt(sim, yeti));
  const took = hp - yeti.hp;
  assert.ok(Math.abs(took - (SLASH.dmg + 30) * 1.5 * FIGHT.crit) < 0.01, 'the property «of might» does not add to her blow');
  assert.ok(h.hp - before > took * 0.1 - 0.5 && h.hp - before < took * 0.1 + 6, 'her blade\'s thirst does not heal her');
});

test('the pet\'s things: «of the leader» adds to its blow, «of the tamer» to the chance to tame', () => {
  const sim = alone(), h = stand(sim, X0, Z0), p = petOf(sim, 'orc'), yeti = beast(sim, 'yeti', X0 + 3, Z0), chance = sim.pet.chance(yeti);
  h.safe = 1e9;
  p.gap = 1e9; // (a plain blow: no skill)
  sim.loot.take({ slot: 5, tier: 3, lv: 10, v: 1, af: [{ k: 'pet', v: 0.5 }, { k: 'tame', v: 0.2 }] });
  assert.ok(Math.abs(sim.pet.chance(yeti) - chance * 1.2) < 1e-9);
  sim.step(input({ order: rayAt(sim, yeti.x, yeti.z) }));
  until(sim, 5, () => yeti.hp < yeti.max);
  assert.ok(Math.abs(yeti.max - yeti.hp - p.dmg * 1.5) < 0.01, `the pet's blow took ${yeti.max - yeti.hp}`); // (p.dmg has its own skills in it; the thing adds a half)
});

run();
