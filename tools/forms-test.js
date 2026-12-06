// The creatures' forms (shared/config/forms.js; shared/subs.js): every kind small, grown and huge; across the island's
// level bands in the wild, with its level on a pet. Run in Node with no browser:
//   node tools/forms-test.js ["a part of a test's name"]
// The island is the game's own (tools/lib/isle.js); the room of the wire's test stands on the old world, as every
// test of the game online does (tools/lib/online.js). No luck: the island's seed, the Sim's own streams.
import assert from 'node:assert/strict';
import { W, test, run, alone, stand, beast, petOf, X0, Z0 } from './lib/isle.js';
import { roomOf, levelled, steps } from './lib/online.js';
import { X0 as OLD_X, Z0 as OLD_Z } from './lib/creatures.js';
import { SPECIES, SUBS, PET, KNOCK } from '../shared/config/bestiary.js';
import { FORMS, WILD } from '../shared/config/forms.js';
import { LANDS } from '../shared/config/worldgen.js';
import { BANDS, MAX_LEVEL } from '../shared/config/progress.js';
import { GRADES, LEAD } from '../shared/config/dungeon.js';
import { NO_INPUT } from '../shared/sim.js';
import { beastOf, formOf, formSub, formAt, formSize, formName, formPower, nativeForm, isForm, kindFor, SUB_KEYS } from '../shared/subs.js';
import { monGrow, opens, killXp, setLevel } from '../shared/progress.js';
import { packMon, readMon, PROTOCOL } from '../shared/protocol.js';
import { saveOf, readSave, loadSave } from '../shared/save.js';
import { setClass } from '../shared/classes.js';
import { Sim } from '../shared/sim.js';

const KINDS = Object.keys(SPECIES), TIER_KEYS = Object.keys(BANDS);
const wild = W.packs.filter(p => !p.test && !p.dummy);
const near = (a, b, tol) => Math.abs(a - b) <= tol;

test('the table: every kind has three forms, each of a tier, the next never of a weaker one; its native form is the kind as it is; a form\'s tier is its band\'s', () => {
  for (const kind of KINDS) {
    const S = SPECIES[kind], tiers = FORMS.tiers[S.tier], native = nativeForm(kind);
    assert.equal(tiers.length, 3, kind);
    assert.equal(tiers[native - 1], S.tier, `${kind}: its native form is not of its own tier`);
    for (let f = 1; f < 3; f++) assert.ok(TIER_KEYS.indexOf(tiers[f]) > TIER_KEYS.indexOf(tiers[f - 1]), `${kind}: form ${f + 1} is not of a stronger tier than form ${f}`);
    assert.equal(formSub(kind, native), undefined, `${kind}: its native form has a sort`);
    assert.equal(beastOf(kind, formSub(kind, native)), S, `${kind}: its native form is not the kind's own numbers`);
    assert.equal(formOf(kind, undefined), native);
  }
  // (a guest of a land is of the land's tier: who may hunt the land sees all that stands in it)
  for (const [land, guests] of Object.entries(WILD)) {
    const L = LANDS.find(q => q.key === land);
    assert.ok(L && L.tier, `${land} is no land with creatures`);
    for (const [kind, form] of guests) {
      const B = beastOf(kind, formSub(kind, form));
      assert.notEqual(form, nativeForm(kind), `${land}: ${kind} in its native form is no guest: it is a kind of a land`);
      assert.equal(B.tier, L.tier, `${land}: ${B.name} is of tier ${B.tier}, the land of ${L.tier}`);
    }
  }
  // (the ice band's own sorts are their kinds grown)
  assert.equal(formOf('wolf', 'ice'), 2);
  assert.equal(formOf('yeti', 'snow'), 2);
  assert.equal(formOf('skeleton', 'pirate'), 1);
});

test('a form\'s numbers come from the table through beastOf: its tier, its health and blow by the power of that tier, its size; all else its kind\'s; the table\'s middles are the kinds\' own', () => {
  const T = FORMS.power;
  // (the table's middle of a tier is the mean of the kinds native to it: a kind changed in SPECIES must change it)
  for (const tier of TIER_KEYS) {
    const own = KINDS.filter(k => SPECIES[k].tier === tier).map(k => SPECIES[k]), mean = f => own.reduce((a, S) => a + f(S), 0) / own.length;
    assert.ok(near(T[tier].hp, mean(S => S.hp), 1) && near(T[tier].dps, mean(S => S.dmg / S.bat), 0.25), `tier ${tier}: the table says ${T[tier].hp} hp, ${T[tier].dps} a second; its kinds' means are ${mean(S => S.hp).toFixed(0)}, ${mean(S => S.dmg / S.bat).toFixed(1)}`);
  }
  for (const kind of KINDS)
    for (const form of [1, 2, 3]) {
      const S = SPECIES[kind], sub = formSub(kind, form), B = beastOf(kind, sub), tier = FORMS.tiers[S.tier][form - 1];
      if (!sub) continue;
      assert.ok(isForm(sub) && SUB_KEYS.includes(kind + '/' + sub), `${kind}/${sub} is not on the wire's list`);
      assert.equal(B.tier, tier);
      assert.deepEqual([B.hp, B.dmg], [formPower(kind, form).hp, formPower(kind, form).dmg], `${B.name}: its health and blow`);
      assert.ok(near(B.hp, T[tier].hp * Math.sqrt(S.hp / T[S.tier].hp), 0.51), `${B.name}: health`);
      assert.ok(near(B.dmg / S.bat, T[tier].dps * Math.sqrt(S.dmg / S.bat / T[S.tier].dps), 0.1), `${B.name}: blow`);
      assert.ok(near(B.size, FORMS.size[form - 1] / FORMS.size[nativeForm(kind) - 1], 1e-9), `${B.name}: size`);
      for (const k of ['h', 'r', 'bat', 'wind', 'range', 'speed', 'aggro', 'shot', 'float', 'feat']) assert.equal(B[k], S[k], `${B.name}: its ${k} is not its kind's`);
      assert.equal(B.name, formName(kind, form));
      assert.notEqual(B.name, S.name, `${kind}: form ${form} is called as the kind`);
    }
  // (the rule gives about what the ice band's sorts were tuned to by hand: within a quarter)
  for (const [kind, sub] of [['wolf', 'ice'], ['yeti', 'snow']]) {
    const U = beastOf(kind, sub), F = formPower(kind, 2);
    assert.ok(near(F.hp / U.hp, 1, 0.25) && near(F.dmg / U.dmg, 1, 0.25), `${U.name}: ${U.hp} hp, ${U.dmg} a blow by hand; the rule: ${F.hp}, ${F.dmg}`);
  }
  // (the names the owner gave as examples; a «she» is worded as one)
  assert.equal(beastOf('djinn', 'f1').name, 'Малый джинн');
  assert.equal(beastOf('skeleton', 'f3').name, 'Огромный скелет');
  assert.equal(beastOf('naga', 'f1').name, 'Малая нага');
  assert.equal(beastOf('salamander', 'f3').name, 'Огромная саламандра');
  assert.equal(beastOf('dragon', 'f2').name, 'Молодой дракон');
  assert.equal(beastOf('wispBlue', 'f2').name, 'Большой синий огонёк');
  assert.equal(new Set(KINDS.flatMap(k => [1, 2, 3].map(f => formName(k, f)))).size, KINDS.length * 3, 'two forms bear one name');
});

test('the power is the band\'s: a form is about as strong as the kinds native to its tier (its health and its blow a second within their range, a third either way)', () => {
  const dps = B => B.dmg / B.bat;
  for (const tier of TIER_KEYS) {
    const own = KINDS.filter(k => SPECIES[k].tier === tier).map(k => SPECIES[k]);
    const hp = [Math.min(...own.map(S => S.hp)), Math.max(...own.map(S => S.hp))], d = [Math.min(...own.map(dps)), Math.max(...own.map(dps))];
    for (const kind of KINDS)
      for (const form of [1, 2, 3]) {
        const sub = formSub(kind, form), B = sub && beastOf(kind, sub);
        if (!B || B.tier !== tier) continue;
        assert.ok(B.hp >= hp[0] * 0.66 && B.hp <= hp[1] * 1.34, `${B.name} [${tier}]: ${B.hp} hp, the tier's own ${hp[0]}..${hp[1]}`);
        assert.ok(dps(B) >= d[0] * 0.66 && dps(B) <= d[1] * 1.34, `${B.name} [${tier}]: ${dps(B).toFixed(1)} a second, the tier's own ${d[0].toFixed(1)}..${d[1].toFixed(1)}`);
      }
  }
});

test('size is danger: a creature of a form is made that many times its kind\'s size (its body, its height, its blow\'s reach), heavier to throw, with its form\'s health and blow at its level', () => {
  const sim = alone();
  stand(sim, X0, Z0);
  for (const kind of KINDS) {
    let was = null;
    for (const form of [1, 2, 3]) {
      const S = SPECIES[kind], sub = formSub(kind, form), B = beastOf(kind, sub), size = formSize(kind, form), m = beast(sim, kind, X0 + 30, Z0 + 30, { sub });
      assert.ok(near(m.k, size, 1e-9) && near(m.r, S.r * size, 1e-9) && near(m.h, S.h * size, 1e-9), `${B.name}: k ${m.k}, r ${m.r}, h ${m.h}`);
      assert.ok(near(m.range, S.shot ? S.range : S.range * size, 1e-9), `${B.name}: its reach`);
      assert.equal(m.tier, B.tier);
      assert.equal(m.lv, BANDS[B.tier][0]);
      assert.equal(m.max, Math.round(B.hp * monGrow(B.tier, m.lv).hp)); // (of its tier's first level: the health of that level, MON_GROW.worn)
      assert.ok(near(m.dmg, B.dmg * monGrow(B.tier, m.lv).dmg, 1e-9)); // (its tier's first level: the S tier's 60th past MON_GROW.late.from)
      if (sub) assert.equal(m.sub, sub);
      else assert.ok(!('sub' in m));
      if (was) assert.ok(m.h > was.h && m.r > was.r && m.max > was.max && m.dmg > was.dmg, `${B.name} is not bigger and stronger than the form before it`);
      was = m;
      m.gone = true;
    }
  }
  // (its level over its band's first: its tier's growth, as any creature's)
  const big = beast(sim, 'skeleton', X0 + 30, Z0 + 30, { sub: 'f3', lv: 70 }), G = monGrow('S', 70);
  assert.equal(big.max, Math.round(beastOf('skeleton', 'f3').hp * G.hp));
  assert.equal(killXp(70, big), killXp(70, { lv: 70, tier: 'S' }), 'a huge skeleton of level 70 pays as a dragon of level 70');
  assert.ok(KNOCK.tier.S > KNOCK.tier.D && big.r * big.h > SPECIES.skeleton.r * SPECIES.skeleton.h * 4, 'a huge skeleton is no heavier to throw than a skeleton');
});

test('a form\'s gate is its tier\'s: a small djinn is there for a heroine of level 15, a djinn only from 45, a huge one from 60', () => {
  const at = (kind, form) => BANDS[beastOf(kind, formSub(kind, form)).tier][0];
  assert.deepEqual([1, 2, 3].map(f => at('djinn', f)), [15, 45, 60]);
  assert.deepEqual([1, 2, 3].map(f => at('skeleton', f)), [1, 30, 60]);
  assert.deepEqual([1, 2, 3].map(f => at('dragon', f)), [30, 45, 60]);
  assert.ok(opens(20, beastOf('djinn', 'f1').tier) && !opens(20, SPECIES.djinn.tier) && !opens(59, beastOf('skeleton', 'f3').tier));
  // (in a game with levels a pack of a form her level has not opened is not there for her: monsters.js asks its tier)
  for (const p of wild) assert.equal(p.tier, beastOf(p.kind, p.sub).tier, `a pack of ${beastOf(p.kind, p.sub).name} in ${p.city} counts as tier ${p.tier}`);
});

test('the island: every band of ten levels from its first to 100 has 4 kinds or more to hunt and packs enough; no band of levels is empty', () => {
  const first = Math.min(...wild.map(p => p.lv));
  assert.ok(first <= 5, `the island's weakest pack is of level ${first}`);
  const rows = [];
  for (let lo = 1; lo <= MAX_LEVEL; lo += 10) {
    const mine = wild.filter(p => p.lv >= Math.max(lo, first) && p.lv <= lo + 9), kinds = new Set(mine.map(p => p.kind)), forms = new Set(mine.map(p => p.kind + '/' + formOf(p.kind, p.sub)));
    rows.push(`${lo}–${lo + 9}: ${kinds.size} kinds, ${forms.size} forms, ${mine.length} packs`);
    assert.ok(kinds.size >= 4, `levels ${lo}–${lo + 9}: ${kinds.size} kinds (${[...kinds].join(', ')})`);
    assert.ok(mine.length >= 10, `levels ${lo}–${lo + 9}: ${mine.length} packs`);
  }
  for (let lv = first; lv <= MAX_LEVEL - 3; lv++) assert.ok(wild.some(p => p.lv >= lv && p.lv <= lv + 3), `no pack of levels ${lv}..${lv + 3}`);
  console.log('      ' + rows.join(' · '));
});

test('every kind is met in 2 level bands or more, in 2 forms or more; every guest of the table stands on the island, in its land, of its land\'s levels', () => {
  const bandOf = lv => Math.floor((lv - 1) / 10);
  for (const kind of KINDS) {
    const mine = wild.filter(p => p.kind === kind), bands = new Set(mine.map(p => bandOf(p.lv))), forms = new Set(mine.map(p => formOf(p.kind, p.sub)));
    assert.ok(bands.size >= 2, `${kind}: in ${bands.size} band(s) of levels`);
    assert.ok(forms.size >= 2, `${kind}: in ${forms.size} form(s) in the wild`);
  }
  for (const [land, guests] of Object.entries(WILD)) {
    const L = LANDS.find(q => q.key === land), here = wild.filter(p => p.city === land && !p.y), mine = here.filter(p => isForm(p.sub));
    for (const [kind, form] of guests) {
      const packs = mine.filter(p => p.kind === kind && p.sub === formSub(kind, form));
      assert.ok(packs.length >= 1, `${land}: no pack of ${formName(kind, form)}`);
      for (const p of packs) assert.ok(p.lv >= L.lv[0] && p.lv <= L.lv[1], `${land}: ${formName(kind, form)} of level ${p.lv}`);
    }
    // (a land keeps its face: its own kinds are about the other half of its packs)
    const share = mine.length / here.filter(p => !p.layer || p.layer === 'zone' || p.layer === 'field').length;
    assert.ok(share > FORMS.share - 0.12 && share < FORMS.share + 0.12, `${land}: ${(share * 100).toFixed(0)} % of its packs are guests`);
  }
  // (the first zone is as it was: no form stands in it)
  assert.ok(!wild.some(p => ['hope', 'meadows'].includes(p.city) && isForm(p.sub)), 'a form stands in the first zone');
});

test('a land with no guests picks its own kinds by the same number as ever; a land with guests gives them their share of the luck', () => {
  const own = [['a'], ['b'], ['c']];
  for (let i = 0; i < 100; i++) assert.equal(kindFor({ key: 'hope' }, own, i / 100), own[Math.floor((i / 100) * 3)]);
  const got = Array.from({ length: 1000 }, (_, i) => kindFor({ key: 'desert' }, own, i / 1000));
  assert.equal(got.filter(k => isForm(k[2])).length, 1000 * FORMS.share);
  for (const [kind, form] of WILD.desert) assert.ok(got.some(k => k[0] === kind && k[2] === formSub(kind, form)), `no ${kind}`);
  for (const k of own) assert.ok(got.includes(k));
});

test('the pet\'s form follows its level: small to 49, grown from 50, huge at 100, changing exactly there: its size, its body, its sort for the page, its health and blow a step up; told once each', () => {
  assert.deepEqual([1, 49, 50, 99, 100].map(formAt), [1, 1, 2, 2, 3]);
  assert.equal(PET.maxLvl, 100);
  for (const kind of ['wolf', 'djinn', 'dragon']) {
    const sim = alone();
    stand(sim, X0, Z0);
    const p = petOf(sim, kind), S = SPECIES[kind], told = [];
    let was = { form: p.form, k: p.k, max: p.max, dmg: p.dmg };
    assert.equal(p.form, 1);
    for (let i = 0, n = sim.told; i < 400 && p.lvl < PET.maxLvl; i++, n = sim.told) {
      const lvl = p.lvl;
      sim.pet.gain({ tier: 'S', boss: true, x: p.x, z: p.z });
      told.push(...sim.events.filter(e => e.n > n && e.kind === 'petGrew'));
      // (level by level: one kill may give several)
      if (p.lvl !== lvl + 1) continue;
      const form = formAt(p.lvl), size = formSize(kind, form);
      assert.equal(p.form, form, `${kind} of level ${p.lvl}`);
      assert.ok(near(p.k, size, 1e-9) && near(p.r, S.r * size, 1e-9) && near(p.h, S.h * size, 1e-9), `${kind} of level ${p.lvl}: its size`);
      assert.equal(p.sub, formSub(kind, form), `${kind} of level ${p.lvl}: its sort`);
      if (form !== was.form) {
        assert.ok(p.lvl === 50 || p.lvl === 100, `${kind} changed its form at level ${p.lvl}`);
        // (the step: its form's over the last one's, on top of what one level gives)
        const lvlK = (1 + PET.perLvl * (p.lvl - 1)) / (1 + PET.perLvl * (p.lvl - 2));
        assert.ok(near(p.max / was.max, (lvlK * FORMS.pet.hp[form - 1]) / FORMS.pet.hp[form - 2], 0.01), `${kind} at ${p.lvl}: health × ${(p.max / was.max).toFixed(3)}`);
        assert.ok(near(p.dmg / was.dmg, (lvlK * FORMS.pet.dmg[form - 1]) / FORMS.pet.dmg[form - 2], 0.01), `${kind} at ${p.lvl}: blow × ${(p.dmg / was.dmg).toFixed(3)}`);
        assert.ok(p.k > was.k, `${kind} at ${p.lvl} is no bigger`);
      } else assert.equal(p.k, was.k, `${kind} changed its size at level ${p.lvl}`);
      was = { form: p.form, k: p.k, max: p.max, dmg: p.dmg };
    }
    assert.equal(p.lvl, 100);
    assert.equal(p.form, 3);
    assert.deepEqual(told.map(e => [e.form, e.name]), [[2, formName(kind, 2)], [3, formName(kind, 3)]], `${kind}: what was told of its growth`);
  }
  // (a pet of a kind known huge is a cub: a dragon's is under half a dragon; a wolf's is a wolf, and ends over two wolves)
  const sim = alone();
  stand(sim, X0, Z0);
  assert.ok(near(petOf(sim, 'dragon').h, SPECIES.dragon.h / FORMS.size[2], 1e-9) && near(petOf(sim, 'dragon', 100).h, SPECIES.dragon.h, 1e-9));
  assert.ok(near(petOf(sim, 'wolf').h, SPECIES.wolf.h, 1e-9) && near(petOf(sim, 'wolf', 100).h, SPECIES.wolf.h * FORMS.size[2], 1e-9));
});

test('a tamed creature is a pet of the first form, whatever it was in the wild: a huge wolf felled under her mark rises as a wolf cub of level 1', () => {
  const sim = alone(), h = stand(sim, X0, Z0);
  const m = beast(sim, 'wolf', X0 + 4, Z0, { sub: 'f3', lv: 70 });
  assert.ok(m.k > 2 && m.tier === 'S');
  sim.loot.cards.wolf = 1;
  sim.pet.random = () => 0; // (the taming takes)
  sim.step(NO_INPUT);
  sim.pet.mark = m;
  const n = sim.told;
  sim.monsters.damage(m, m.max * 10, 'hero', false, 'slash');
  const p = sim.pet.it, told = sim.events.find(e => e.n > n && e.kind === 'tamed');
  assert.ok(p && p.kind === 'wolf', 'it was not tamed');
  assert.ok(p.lvl === 1 && p.form === 1 && p.k === 1 && !('sub' in p) && near(p.r, SPECIES.wolf.r, 1e-9), `her pet: level ${p.lvl}, form ${p.form}, size ${p.k}`);
  assert.equal(p.max, Math.round(SPECIES.wolf.hp * PET.hp), 'its health is not a wolf cub\'s');
  assert.deepEqual([told.name, told.pet], ['Огромный волк', 'Волк']);
  assert.ok(h.hp > 0);
  // (a djinn tamed in the crags is a small djinn by her)
  const d = beast(sim, 'djinn', X0 + 4, Z0, {});
  sim.loot.cards.djinn = 1;
  sim.step(NO_INPUT);
  sim.pet.mark = d;
  sim.monsters.damage(d, d.max * 10, 'hero', false, 'slash');
  assert.ok(sim.pet.it.kind === 'djinn' && sim.pet.it.sub === 'f1' && sim.pet.it.k < 1, 'a tamed djinn is not small');
});

test('a form gives no card of a tier her level has not opened: a small djinn of the desert leaves a heroine of level 20 cards of the kinds of her tiers, never a djinn\'s; from level 45 it leaves djinns\' too', () => {
  const cards = lvl => {
    const sim = alone();
    sim.levels = true;
    stand(sim, X0, Z0);
    setLevel(sim, lvl);
    const m = beast(sim, 'djinn', X0 + 20, Z0, { sub: 'f1' });
    return Array.from({ length: 400 }, () => sim.loot.cardOf(m));
  };
  const young = cards(20), grown = cards(45);
  assert.ok(!young.includes('djinn'), 'a djinn\'s card at level 20');
  for (const k of young) assert.ok(opens(20, SPECIES[k].tier), `a card of ${k} (tier ${SPECIES[k].tier}) at level 20`);
  assert.ok(grown.filter(k => k === 'djinn').length > 40, `at level 45 a small djinn left ${grown.filter(k => k === 'djinn').length} djinns' cards of 400`);
  // (a kind in its native form leaves its own as ever)
  const sim = alone();
  stand(sim, X0, Z0);
  const wolf = beast(sim, 'wolf', X0 + 20, Z0);
  assert.ok(Array.from({ length: 200 }, () => sim.loot.cardOf(wolf)).filter(k => k === 'wolf').length > 40);
});

test('an old record loads: a pet kept by its kind and level alone (as every record so far) comes back in the form of its level; a record keeps no form', () => {
  const kept = lvl => {
    const sim = new Sim(W);
    setClass(sim, 'archer');
    petOf(sim, 'djinn', lvl);
    return JSON.parse(JSON.stringify(saveOf(sim)));
  };
  for (const [lvl, form] of [[7, 1], [49, 1], [50, 2], [73, 2], [100, 3]]) {
    const rec = kept(lvl);
    assert.deepEqual(Object.keys(rec.pet).sort(), ['kind', 'lvl', 'xp'], 'a record keeps more of a pet than before');
    const clean = readSave(rec);
    assert.ok(clean, `the record of a pet of level ${lvl} is refused`);
    const sim = new Sim(W);
    loadSave(sim, clean);
    const p = sim.pet.it;
    assert.ok(p && p.lvl === lvl && p.form === form && p.sub === formSub('djinn', form) && near(p.k, formSize('djinn', form), 1e-9), `level ${lvl}: form ${p.form}, sort ${p.sub}, size ${p.k}`);
    assert.equal(p.hp, p.max);
  }
});

test(`the wire (PROTOCOL ${PROTOCOL}): a form goes as its place among the sorts and comes back the same creature: its kind, its form, its tier, its size, its whole health; a leader and an elite of a form too`, () => {
  assert.ok(PROTOCOL >= 24);
  assert.ok(SUB_KEYS.length < 63, `${SUB_KEYS.length} sorts and forms: more than six bits hold`);
  assert.deepEqual(SUB_KEYS.slice(0, 3), Object.entries(SUBS).flatMap(([k, subs]) => Object.keys(subs).map(s => k + '/' + s)), 'the sorts are not the first of the wire\'s list');
  const sim = alone();
  stand(sim, X0, Z0);
  for (const key of SUB_KEYS) {
    const [kind, sub] = key.split('/'), B = beastOf(kind, sub);
    for (const o of [{}, { grade: 1 }, { grade: LEAD }, { boss: true, k: 3 }]) {
      const m = beast(sim, kind, X0 + 30, Z0 + 30, { sub, lv: BANDS[B.tier][0] + 3, ...o }), r = readMon(JSON.parse(JSON.stringify(packMon(m))));
      assert.deepEqual([r.kind, r.sub, r.tier, r.lv, r.grade], [kind, sub, B.tier, m.lv, m.grade], key);
      assert.ok(near(r.k, m.k, 1e-3) && near(r.r, m.r, 1e-3) && near(r.h, m.h, 1e-3), `${key}: its size came as ${r.k}, was ${m.k}`);
      assert.equal(r.max, m.max, `${key}: its whole health`);
      assert.equal(!!r.lead, !!o.boss);
      m.gone = true;
    }
  }
  // (a creature of no sort is still none)
  assert.ok(!('sub' in readMon(packMon(beast(sim, 'wolf', X0 + 30, Z0 + 30)))));
  assert.ok(GRADES[LEAD].k > 1, 'an elite is no bigger: the test of its size on the wire tests nothing');
});

test('online: the room\'s herd holds a creature of a form, the snapshot carries it to a player of its level, and it is not there for a player its tier is closed to', () => {
  const { room, ps, got } = roomOf(2);
  levelled([ps[0]], 70);
  levelled([ps[1]], 20);
  for (const p of ps) Object.assign(p.sim.hero, { x: OLD_X, z: OLD_Z });
  const huge = room.herd.add('skeleton', OLD_X + 12, OLD_Z + 6, { sub: 'f3', lv: 70, home: { x: OLD_X + 12, z: OLD_Z + 6 } });
  const small = room.herd.add('djinn', OLD_X + 12, OLD_Z - 6, { sub: 'f1', lv: 20, home: { x: OLD_X + 12, z: OLD_Z - 6 } });
  assert.ok(huge.tier === 'S' && small.tier === 'C' && huge.k > 2 && small.k < 1);
  steps(room, ps, 40);
  const sent = i => got[i].filter(m => m.t === 's').flatMap(m => m.mons).map(readMon);
  const a = sent(0).find(m => m.id === -huge.id), b = sent(0).find(m => m.id === -small.id);
  assert.ok(a && a.kind === 'skeleton' && a.sub === 'f3' && near(a.k, huge.k, 1e-3) && a.max === huge.max, 'the huge skeleton did not reach the player of level 70 as it is');
  assert.ok(b && b.sub === 'f1' && near(b.k, small.k, 1e-3), 'the small djinn did not reach her');
  assert.ok(sent(1).some(m => m.id === -small.id), 'the small djinn did not reach the player of level 20');
  assert.ok(!sent(1).some(m => m.id === -huge.id), 'the huge skeleton was sent to a player of level 20');
  // (in her game it is a body of its form's size)
  const body = ps[0].sim.monsters.near.find(m => m.id === -huge.id);
  assert.ok(body && near(body.r, huge.r, 1e-3) && near(body.h, huge.h, 1e-3), 'her game has no body of the huge skeleton\'s size');
});

test('the page words every form in English, and draws it by a key of its own: its kind\'s model, its form\'s tint', async () => {
  await import('../client/i18n-fable.js');
  process.env.I18N_LANG = 'en';
  const { t } = await import('../client/i18n.js?forms-en');
  for (const kind of KINDS)
    for (const form of [1, 2, 3]) {
      const en = t(formName(kind, form));
      assert.ok(en && !/[А-Яа-яЁё]/.test(en), `${formName(kind, form)} → ${en}`);
    }
  assert.equal(t('Малый джинн'), 'Small djinn');
  assert.equal(t('Огромный скелет'), 'Huge skeleton');
  assert.equal(t('Молодой дракон'), 'Young dragon');
});

run();
