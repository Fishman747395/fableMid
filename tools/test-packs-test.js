// The test field by Город Надежды (shared/island-test-packs.js, config/test-packs.js): a live pack of every kind and
// sort, weak and seen by every level:  node tools/test-packs-test.js ["a part of a test's name"]
import assert from 'node:assert/strict';
import { W, test, run, play, stand, flat } from './lib/isle.js';
import { Sim } from '../shared/sim.js';
import { setLevel, sees } from '../shared/progress.js';
import { TEST_PACKS } from '../shared/config/test-packs.js';
import { testKinds } from '../shared/island-test-packs.js';
import { SPECIES } from '../shared/config/bestiary.js';

const field = W.packs.filter(p => p.layer === 'test');
const name = d => d.kind + (d.sub ? '/' + d.sub : '');

test('every kind and sort has its pack in the field, before the drill yard\'s gate, on dry ground off the road, apart', () => {
  assert.ok(TEST_PACKS.on, 'the test field is switched off (config/test-packs.js): this test is for when it is on');
  const want = testKinds().map(name), have = field.map(name);
  assert.deepEqual(have, want, `the field has ${have.join(' ')}`);
  for (const p of field) {
    const far = flat(p, W.drill.gate), g = W.groundAt(p.x, p.z);
    assert.ok(far < 250, `${name(p)} stands ${far.toFixed(0)} m from the yard's gate`);
    assert.ok(W.roadClear(p.x, p.z, TEST_PACKS.room) && !(W.waterAt(p.x, p.z) > g - 0.3), `${name(p)} stands on a road or in water`);
    assert.ok(p.tier === TEST_PACKS.tier && p.lv === TEST_PACKS.lv && p.size === TEST_PACKS.size, `${name(p)}: tier ${p.tier}, level ${p.lv}, ${p.size} of them`);
    // (never on the place by the port's road where she rises and her car waits: a pack there held her in its midst)
    for (const q of [W.start, W.carStart]) assert.ok(flat(p, q) > TEST_PACKS.start, `${name(p)} stands ${flat(p, q).toFixed(0)} m from where she rises`);
    for (const q of field) assert.ok(q === p || flat(p, q) > TEST_PACKS.gap * 0.6, `${name(p)} and ${name(q)} stand ${flat(p, q).toFixed(0)} m apart`);
  }
});

test('at level 1 the field\'s dragons are there for her: they count as the first tier, are weak by it, and fight her', () => {
  const sim = new Sim(W);
  Object.assign(sim, { life: Infinity, levels: true });
  sim.raid.next = Infinity;
  setLevel(sim, 1);
  const p = field.find(q => q.kind === 'dragon');
  stand(sim, p.x + 9, p.z);
  play(sim, 0.5);
  const pack = sim.monsters.packs.find(q => q.layer === 'test' && q.kind === 'dragon');
  assert.ok(pack && pack.members.length === TEST_PACKS.size, 'the dragons\' pack is not stood in the game');
  for (const m of pack.members) {
    assert.ok(m.tier === TEST_PACKS.tier && sees(sim, m.tier) && m.lv === TEST_PACKS.lv, `a dragon of the field counts as ${m.tier}, level ${m.lv}`);
    assert.ok(m.max < SPECIES.dragon.hp * 2, `a dragon of the field has ${m.max} health`);
  }
  let struck = false;
  for (let i = 0; i < 60 * 12 && !struck; i++) (sim.hero.hp = sim.loot.hpMax), play(sim, 1 / 60), (struck = pack.members.some(m => m.foe === 'hero' && m.swing >= 0));
  assert.ok(struck, 'no dragon of the field winds a blow up at her');
});

run();
