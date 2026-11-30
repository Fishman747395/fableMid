// The things of stage 1 as the page shows them, run in Node with no browser:  node tools/things-test.js
// A thing's card (shared/loot.js itemGives, itemDiff; client/thing-words.js, item-card.js), the models of every slot
// and rarity (tools/blender/items.py → assets/models/item; client/item-models.js), the models on the ground
// (client/drops-view.js) and what she wears seen on her (client/hero-wear.js). Played on the island's salt lake.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './lib/page.js'; // (a stand-in for the browser, and 'three' as the page names it)
import { LOOT, SLOTS, DROPS } from '../shared/config/bestiary.js';
import { TICK } from '../shared/config/core.js';
import { itemGives, itemDiff, itemWorth } from '../shared/loot.js';
import { test, play, alone, stand, X0, Z0, run } from './lib/isle.js';

const THREE = await import('three');
const { GLTFLoader } = await import('../vendor/addons/loaders/GLTFLoader.js');
const { thingLines, VERDICT, word } = await import('../client/thing-words.js');
const { ITEM, itemPath, ItemModels, partsOf, warm } = await import('../client/item-models.js');
const { CARD, thingBy, ItemCard } = await import('../client/item-card.js');
const { WEAR, wearOf, WearFx } = await import('../client/hero-wear.js');
const { DropsView, LOOK } = await import('../client/drops-view.js');
const { HEAT } = await import('../client/fx-parts.js');
const { Inventory, thingCard } = await import('../client/inventory.js');

const BUDGET = { tris: 3000, kb: 260 }; // a thing at most (tools/style/ITEM-STYLE.md; tools/blender/items.py BUDGET)
const thing = (slot, tier, v, af = [], en = 0) => ({ slot, tier, lv: 30, v, af, ...(en ? { en } : {}) });
/** A model's file read as the page reads it (three.js's own loader). */
const load = path => new GLTFLoader().parseAsync(new Uint8Array(fs.readFileSync(path)).buffer, '');
/** Waits until a model has come (a file read and unpacked: real time). */
const come = async (models, tier, slot) => {
  for (let i = 0; i < 1000 && !models.get(tier, slot); i++) await new Promise(done => setTimeout(done, 10));
  return models.get(tier, slot);
};
function ground() {
  const sim = alone();
  sim.drops.on = true;
  stand(sim, X0, Z0);
  return sim;
}

test('what a thing gives is one rule: her sum adds exactly what its card says', () => {
  const sim = ground(), it = thing(0, 4, 40, [{ k: 'dmK', v: 0.05 }, { k: 'ls', v: 0.02 }], 3);
  const bare = { ...sim.loot.bonus };
  sim.loot.worn[0] = it;
  sim.loot.sum();
  const gives = itemGives(it);
  assert.deepEqual(Object.keys(gives).sort(), ['dmK', 'dmg', 'ls']);
  for (const k in gives) assert.ok(Math.abs(sim.loot.bonus[k] - bare[k] - gives[k]) < 1e-9, `her ${k} did not grow by what the card says`);
  assert.ok(gives.dmg > 40, 'an enchanted thing gives no more than a plain one');
  assert.equal(itemGives(it, 0).dmg, 40, 'asked as at +0, the thing is not its plain self');
});

test('a thing against what she wears: each number that changes, signed; better or worse by the rule that chooses what she wears', () => {
  const worn = thing(1, 3, 200, [{ k: 'hpK', v: 0.04 }]), gold = thing(1, 5, 900, [{ k: 'ls', v: 0.03 }]), poor = thing(1, 1, 30);
  const up = itemDiff(gold, worn), down = itemDiff(poor, worn);
  assert.deepEqual(Object.fromEntries(up.rows), { hp: 700, ls: 0.03, hpK: -0.04 }, 'the differences are not the numbers\' own');
  assert.ok(up.better === 1 && up.better === Math.sign(itemWorth(gold) - itemWorth(worn)), 'the better thing is not told better');
  assert.ok(down.better === -1 && down.rows.every(([, d]) => d < 0), 'the worse thing is not told worse in every number');
  assert.equal(itemDiff(worn, { ...worn, af: [...worn.af] }).better, 0, 'a thing like the one she wears is told better or worse');
  assert.ok(itemDiff(gold, null).better === 1 && itemDiff(gold, null).rows.length === 2, 'against nothing, a thing is not all it gives');
  // a thing with a bigger number of its slot but a worse whole: its number is green, its verdict red (two things said apart)
  const tall = thing(1, 3, 210), rich = thing(1, 3, 200, [{ k: 'hpK', v: 0.14 }, { k: 'ls', v: 0.08 }, { k: 'dmK', v: 0.12 }]);
  const mixed = itemDiff(tall, rich);
  assert.ok(mixed.better === -1 && mixed.rows.find(([k]) => k === 'hp')[1] > 0, 'a thing better in one number and worse on the whole is not told so');
});

test('the card\'s lines: its name in its rarity\'s colour, its numbers, green and red against what she wears, in Russian', () => {
  const worn = thing(1, 3, 200, [{ k: 'hpK', v: 0.04 }]), gold = thing(1, 5, 900, [{ k: 'ls', v: 0.03 }]);
  const html = thingLines(gold, worn);
  assert.ok(html.includes(`style="color:${LOOT.colors[5]}">${SLOTS[1].names[5]}`), 'the name is not in its rarity\'s colour');
  assert.ok(html.includes('Шлем · золотая, ур. 30') && html.includes('<div>+900 здоровье</div>'), 'its slot, rarity, level or its number is not said');
  assert.ok(html.includes(`<div class="up"><b>${VERDICT.up}</b></div>`) && html.includes('<div class="up">+700 здоровье</div>') && html.includes(`<div class="down">${word('hpK', -0.04)}</div>`), 'better is not green, or worse not red');
  assert.ok(html.includes('ПРОТИВ НАДЕТОГО: ' + SLOTS[1].names[3]), 'what it is set against is not named');
  assert.ok(thingLines(thing(1, 1, 30), worn).includes(`<div class="down"><b>${VERDICT.down}</b></div>`), 'a worse thing is not told worse');
  assert.ok(thingLines(gold, null).includes('В ЭТОМ СЛОТЕ НИЧЕГО НЕ НАДЕТО') && thingLines(worn, worn, true).includes('<h4>НАДЕТО</h4>'), 'an empty slot, or the worn thing itself, is not said');
  // the bag's card is these very lines, with a place for the model and its buttons
  const sim = ground();
  sim.loot.worn[1] = worn;
  sim.loot.bag.push(gold);
  const bag = thingCard(sim, { at: 'bag', i: 0 });
  assert.ok(bag.includes('<div class="model"></div>') && bag.includes(html) && bag.includes('data-do="wear"'), 'the bag\'s card is not the same lines with the model\'s place and its buttons');
});

test('the models: a file for every slot of every rarity, within the budget, a body and (but for white) a heart', async () => {
  let most = 0, bytes = 0;
  for (let tier = 1; tier <= 5; tier++)
    for (let slot = 0; slot < SLOTS.length; slot++) {
      const path = itemPath(tier, slot);
      assert.ok(fs.existsSync(path), `no model at ${path}`);
      const size = fs.statSync(path).size, m = partsOf(await load(path));
      const tris = (m.body.geo.index.count + (m.heart ? m.heart.geo.index.count : 0)) / 3;
      most = Math.max(most, tris);
      bytes += size;
      assert.ok(tris <= BUDGET.tris && size <= BUDGET.kb * 1024, `${path}: ${tris} triangles, ${Math.round(size / 1024)} KB`);
      assert.equal(!!m.heart, tier > 1, `${path}: a white thing has a heart, or another has none`);
      assert.ok(m.body.geo.attributes.tangent && m.body.geo.attributes.uv && m.size > 0.05 && m.size < 1.5, `${path}: no tangents (another shader than the stand-in's), or not a thing's size`);
      assert.ok(m.body.mat.map && m.body.mat.normalMap && m.body.mat.roughnessMap === m.body.mat.metalnessMap, `${path}: its body's pictures are not the recipe's`);
    }
  // the stand-ins of the heat wear the very recipes (the same kind of material, the same pictures worn, tangents)
  const [body, heart] = warm(), real = partsOf(await load(itemPath(5, 4)));
  for (const [a, b] of [[body.material, real.body.mat], [heart.material, real.heart.mat]]) {
    assert.equal(a.type, b.type);
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap']) assert.equal(!!a[k], !!b[k], `the stand-in's ${k} is not the model's`);
    assert.ok(a.side === b.side && a.transparent === b.transparent && (!a.map || a.map.colorSpace === b.map.colorSpace), 'the stand-in is not painted as the model is');
  }
  assert.ok(body.geometry.attributes.tangent, 'the stand-in has no tangents');
  console.log(`      (30 models: ${most} triangles at most, ${Math.round(bytes / 1024)} KB in all)`);
});

test('a model is asked for when first wanted, not before; only a few are kept on the video card', async () => {
  const asked = [], models = new ItemModels(path => (asked.push(path), load(path)));
  assert.equal(asked.length, 0, 'a model is fetched before a thing is to be drawn');
  assert.equal(models.get(5, 4), null, 'a model not yet come is given');
  models.get(5, 4);
  assert.deepEqual(asked, [itemPath(5, 4)], 'a model is asked for twice, or by another address');
  const ring = await come(models, 5, 4);
  assert.ok(ring && ring.body.geo.index.count > 300 && ring.heart, 'the model did not come');
  // more than ITEM.keep wanted in turn: the longest unused give their pictures back, those in use never
  let gone = 0;
  ring.body.mat.map.addEventListener('dispose', () => gone++);
  for (let tier = 1; tier <= 5; tier++)
    for (let slot = 0; slot < 4; slot++) {
      models.tick();
      models.tick();
      models.get(5, 4);
      assert.ok(await come(models, tier, slot), 'a model did not come');
    }
  const kept = [...models.of.values()].filter(e => e.model).length;
  assert.ok(kept <= ITEM.keep + 1 && kept >= ITEM.keep - 1 && gone === 0 && models.get(5, 4) === ring, `${kept} models kept (${ITEM.keep} at most), or the one in use was given back`);
});

test('on the ground a thing is drawn as its own model once it has come, its plain shape until then', async () => {
  const sim = ground(), scene = new THREE.Scene(), root = new THREE.Group();
  let give = null;
  const models = new ItemModels(path => new Promise(done => (give = () => load(path).then(done))));
  const view = new DropsView(root, scene);
  for (let i = 0; i <= HEAT.frames; i++) view.update(sim, 0);
  const before = sim.drops.lay({ slot: 2, tier: 2, lv: 3, v: 1, af: [] });
  view.update(sim, 0);
  assert.ok(view.of.get(before.id).shapes[2].visible, 'before the models\' module has come a thing is not its plain shape');
  sim.drops.list.length = 0;
  view.useModels(models, warm);
  view.update(sim, 0);
  assert.ok(view.late && view.late.things.every(o => o.visible && o.position.y < -1000), 'the models\' two shaders are not given to the video card as the module comes');
  for (let i = 0; i <= HEAT.frames; i++) view.update(sim, 0);
  assert.ok(!view.late, 'the stand-ins of the heat stay');
  assert.ok(view.slots.every(s => !s.lit.visible && !s.soft.visible) && !give, 'after the heat something is still drawn, or the heat asked for a model\'s file');
  const d = sim.drops.lay({ slot: 4, tier: 5, lv: 30, v: 10, af: [] });
  view.update(sim, 0);
  const s = view.of.get(d.id);
  assert.ok(s.shapes[4].visible && !s.body.visible && !s.heart.visible && give, 'before its model has come a thing is not its plain shape, or its model was not asked for');
  give();
  const m = await come(models, 5, 4);
  view.update(sim, 1);
  assert.ok(s.body.visible && s.heart.visible && s.shapes.every(g => !g.visible), 'its model come, the thing is still its plain shape');
  assert.ok(s.body.geometry === m.body.geo && s.body.material === m.body.mat && s.heart.material === m.heart.mat, 'the place does not wear the model');
  assert.ok(Math.abs(s.body.scale.x * m.size - LOOK.model.size[4]) < 1e-9 && s.body.parent === s.soft && s.heart.parent === s.lit, 'the thing is not of its size on the ground, or its heart is not among what glows');
  // a white thing has no heart; a card is no thing
  const w = sim.drops.lay({ slot: 4, tier: 1, lv: 3, v: 1, af: [] });
  view.update(sim, 1);
  give();
  await come(models, 1, 4);
  view.update(sim, 1);
  assert.ok(view.of.get(w.id).body.visible && !view.of.get(w.id).heart.visible, 'a white thing has a heart on the ground');
  const c = sim.drops.card('wolf', { x: X0 + 3, y: sim.hero.y, z: Z0, r: 0 });
  view.update(sim, 1);
  assert.ok(view.of.get(c.id).card.visible && !view.of.get(c.id).body.visible, 'a card is drawn as a thing');
});

test('the card by a thing on the ground: the nearest that has landed, by her; none while it flies, far off, in the bag\'s window', () => {
  const sim = ground(), h = sim.hero, el = document.createElement('div'), invEl = document.createElement('div');
  const bag = new Inventory(invEl, /** @type {any} */ ({}), /** @type {any} */ ({}));
  invEl.hidden = true;
  const card = new ItemCard(el, new ItemModels(() => new Promise(() => {})));
  card.update(sim, 0, bag);
  assert.ok(el.hidden && card.now === null && card.html === '', 'a card with no thing by her');
  sim.loot.worn[0] = thing(0, 2, 10);
  const far = sim.drops.lay(thing(0, 5, 150)), near = sim.drops.lay(thing(0, 1, 5));
  Object.assign(far, { x: h.x + CARD.near - 0.5, z: h.z }, { ox: far.x, oz: far.z });
  Object.assign(near, { x: h.x + 1, z: h.z });
  assert.equal(thingBy(sim), null, 'a thing still in its arc has a card');
  play(sim, DROPS.fly + 2 * TICK);
  assert.equal(thingBy(sim), near, 'the card is not the nearest thing\'s');
  card.update(sim, 0, bag);
  assert.ok(!el.hidden && card.now.it === near.item && card.now.at === 'ground' && card.html.includes(VERDICT.down) && card.html.includes('F — подобрать') && card.html.includes('class="model"'), 'by a worse thing the card does not say so');
  const html = card.html;
  card.update(sim, 1, bag);
  assert.equal(card.html, html, 'the card is written anew with nothing changed');
  near.x = h.x + CARD.near + 5;
  card.update(sim, 2, bag);
  assert.ok(card.now.it === far.item && card.html.includes(VERDICT.up) && !card.html.includes('F — подобрать'), 'the gold thing\'s card does not say better, or offers F out of reach');
  invEl.hidden = false; // (her bag's window open: its own card shows, not the ground's)
  card.update(sim, 3, bag);
  assert.ok(el.hidden && card.now === null, 'the ground\'s card shows over her bag\'s window');
  invEl.hidden = true;
  h.inCar = true;
  card.update(sim, 4, bag);
  assert.ok(el.hidden, 'a card shows from a car');
});

test('what she wears is seen on her: her armour\'s rarity glows on her model, her weapon\'s on what she holds; white and nothing glow not', () => {
  assert.deepEqual(wearOf([null, null, null, null, null, null]), { armor: 0, weapon: 0 });
  assert.deepEqual(wearOf([thing(0, 5, 1), thing(1, 4, 1), thing(2, 3, 1), null, null, null]), { armor: 3, weapon: 5 }, 'the glow is not chosen by her armour and her weapon');
  for (const list of [WEAR.armor, WEAR.weapon, WEAR.aura.see]) {
    assert.ok(list.length === 6 && list[0] === 0 && list[1] === 0, 'nothing, or a white thing, glows');
    for (let t = 2; t <= 5; t++) assert.ok(list[t] >= list[t - 1], 'a rarer thing glows less');
  }
  // her model: a body, and a thing in her hand (hero-grip.js `grip.mesh`), each with a material of its own
  const sim = ground(), root = new THREE.Group(), geo = new THREE.BoxGeometry();
  const body = new THREE.Mesh(geo, new THREE.MeshStandardMaterial()), held = new THREE.Mesh(geo, new THREE.MeshStandardMaterial());
  root.add(body, held);
  const glow = new THREE.Scene(), fx = new WearFx(glow, /** @type {any} */ ({ rig: { root, grip: { mesh: held } } }));
  const at = { x: X0, y: sim.hero.y, z: Z0 }, eye = { x: X0, z: Z0 - 5 };
  for (let i = 0; i <= HEAT.frames; i++) fx.update(sim, at, 0, eye);
  assert.ok(body.material.emissiveIntensity === 0 && held.material.emissiveIntensity === 0 && !fx.aura.visible, 'bare, she glows');
  sim.loot.worn[2] = thing(2, 5, 10);
  sim.loot.worn[0] = thing(0, 3, 10);
  fx.update(sim, at, 0, eye);
  const gold = new THREE.Color(LOOT.colors[5]), blue = new THREE.Color(LOOT.colors[3]);
  assert.ok(body.material.emissive.equals(gold) && body.material.emissiveIntensity === WEAR.armor[5], 'her gold armour does not glow gold on her');
  assert.ok(held.material.emissive.equals(blue) && held.material.emissiveIntensity === WEAR.weapon[3], 'her blue weapon does not glow blue in her hand');
  assert.ok(fx.aura.visible && fx.aura.material.color.equals(gold) && fx.aura.parent === glow && Math.abs(fx.aura.position.y - at.y - WEAR.aura.up) < 1e-9 && Math.abs(fx.aura.position.z - Z0 - WEAR.aura.back) < 1e-9, 'the halo of her gold armour is not behind her, as the camera sees her');
  sim.loot.worn[2] = thing(2, 1, 1);
  sim.loot.worn[0] = null;
  fx.update(sim, at, 0, eye);
  assert.ok(body.material.emissiveIntensity === 0 && held.material.emissiveIntensity === 0 && !fx.aura.visible, 'white armour, or no weapon, still glows');
  let lights = 0;
  glow.traverse(o => o.isLight && lights++);
  assert.equal(lights, 0, 'the glow is a light');
});

run();
