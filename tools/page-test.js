// The page's own code, run in Node:  node tools/page-test.js
// The client has no browser tests, and a wrong name or a wrong argument in it only shows as a broken page. This runs
// the game the page runs (client/game.js: the map's scene, the views, the camera, the frame loop) on a stand-in for
// the browser (tools/lib/page.js) with a renderer that draws nothing, and plays it: she walks, takes her car, drives.
// It checks that nothing throws and that the picture follows the Sim. How it LOOKS is still for the owner's eyes.
import assert from 'node:assert/strict';
import { frames, runFrames } from './lib/page.js';

const THREE = await import('three');
const { startGame } = await import('../client/game.js');
const { Hud } = await import('../client/hud.js');

// the stage, as client/scene.js makeRenderer() makes it, with nothing behind the renderer
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9cc3e6);
scene.fog = new THREE.Fog(0x9cc3e6, 230, 880);
const camera = new THREE.PerspectiveCamera(62, 4 / 3, 0.1, 1500);
const sun = new THREE.DirectionalLight(0xffffff, 2);
scene.add(sun, sun.target);
let drawn = 0;
const renderer = {
  shadowMap: {}, properties: { get: () => ({}) }, capabilities: { getMaxAnisotropy: () => 1 },
  setPixelRatio() {}, setSize() {}, getContext: () => null, render: () => void drawn++,
};
const canvas = document.getElementById('view'), hud = new Hud();

const starting = startGame({ renderer, scene, camera, sun }, canvas, hud);
// (it waits for frames between its long steps: give them until it is built)
let game = null, t = 0;
starting.then(g => (game = g));
for (let i = 0; i < 400 && !game; i++) t = await runFrames(1, 16, t);
await starting; // (an error in the build is thrown here)
assert.ok(game && frames.length === 1, 'the game did not start its frames');
const { sim, input, carViews, cam } = game;
console.log(`  ok  the game is built: ${scene.children.length} things on the stage, ${sim.cars.length} cars on the map`);

// paused (the mouse is not hers): frames are drawn, the Sim stands
t = await runFrames(5, 16, t);
assert.ok(drawn === 5 && sim.tick === 0, `paused, ${drawn} frames were drawn and the Sim made ${sim.tick} steps`);
console.log('  ok  paused it draws and the Sim stands');

// she walks: W held for two seconds of frames at 144 Hz
input.locked = true;
input.held.add('KeyW');
const from = { x: sim.hero.x, z: sim.hero.z };
t = await runFrames(288, 1000 / 144, t);
const walked = Math.hypot(sim.hero.x - from.x, sim.hero.z - from.z);
assert.ok(Math.abs(sim.tick - 120) <= 1, `two seconds at 144 frames a second were ${sim.tick} steps of the Sim, not 120`);
assert.ok(walked > 6 && walked < 9, `she walked ${walked.toFixed(1)} m in two seconds`);
const she = scene.getObjectByProperty('isSkinnedMesh', true);
assert.ok(she, 'her model is not on the stage');
assert.ok(camera.position.distanceTo(new THREE.Vector3(sim.hero.x, sim.hero.y + 2, sim.hero.z)) < 8, 'the camera is not behind her');
console.log(`  ok  she walks: ${sim.tick} steps in 288 frames, the camera follows`);

// to Mid-City (the game begins at the airfield, where no street is near): the streets' cars, her drive, the police
const town = sim.world.spawn, parked = sim.world.cars.find(p => p.starter);
input.held.clear();
Object.assign(sim.hero, { x: town.x, z: town.z, y: 0.25, vx: 0, vz: 0 });
Object.assign(sim.car, { x: parked.x, z: parked.z, yaw: parked.yaw, y: sim.world.groundAt(parked.x, parked.z) });
t = await runFrames(60, 16, t);

// the cars near her are drawn, and only those
const near = sim.cars.filter(c => Math.abs(c.x - sim.hero.x) < 350 && Math.abs(c.z - sim.hero.z) < 350);
assert.ok(carViews.views.size === near.length && near.length > 10 && near.length < sim.cars.length, `${carViews.views.size} cars are drawn, ${near.length} are near her, ${sim.cars.length} on the map`);
console.log(`  ok  ${carViews.views.size} cars are drawn of ${sim.cars.length}`);

// she takes her car and drives: F beside it, then the gas
input.held.clear();
Object.assign(sim.hero, { x: sim.car.x + 2.2, z: sim.car.z, vx: 0, vz: 0 });
input.pressed.add('KeyF');
t = await runFrames(3, 16, t);
assert.ok(sim.hero.inCar, 'F beside her car did not put her at the wheel');
input.held.add('KeyW');
t = await runFrames(240, 16, t);
const v = Math.hypot(sim.car.vx, sim.car.vz), view = carViews.of(sim.car);
assert.ok(v > 15 && view && Math.hypot(view.root.position.x - sim.car.x, view.root.position.z - sim.car.z) < 1, `at ${v.toFixed(0)} m/s her car's picture is not where her car is`);
assert.ok(camera.position.distanceTo(view.root.position) < 14 && camera.fov > 62, 'the camera is not behind her car, wider at speed');
console.log(`  ok  she drives: ${Math.round(v * 3.6)} km/h, the car's picture and the camera go with it`);

// wanted: the stars and the news are on the screen, a police car comes with its lamps flashing
sim.police.crime('ram');
t = await runFrames(360, 16, t);
const stars = document.getElementById('stars'), news = document.getElementById('news');
assert.ok(stars.textContent === '★☆☆☆☆' && !stars.hidden, `with one star the screen shows «${stars.textContent}»`);
assert.ok(sim.police.cars.length === 1 && news.hidden, 'no police car came, or the news stays on the screen for ever');
const copView = carViews.of(sim.police.cars[0]);
assert.ok(copView && copView.sirens.length === 2 && copView.flash > 0, 'the police car\'s lamps do not flash');
sim.police.clear('lost');
t = await runFrames(3, 16, t);
assert.ok(stars.hidden && news.textContent === 'Ушла от погони' && !news.hidden, 'the stars stay, or losing the police is not told');
console.log('  ok  wanted: the stars, the news, a police car with its lamps flashing');

// far away at once (as through a portal): the cars she left are no longer drawn, the land there is built
input.held.clear();
const A = sim.world.decor.airfield;
Object.assign(sim.car, { x: A.x, z: A.z, y: sim.world.groundAt(A.x, A.z), vx: 0, vz: 0 });
t = await runFrames(120, 16, t);
assert.ok([...carViews.views.keys()].every(id => sim.cars.some(c => c.id === id && Math.hypot(c.x - A.x, c.z - A.z) < 500)), 'cars far from her are still drawn');
assert.ok(Math.hypot(camera.position.x - A.x, camera.position.z - A.z) < 20 && Number.isFinite(cam.dist), 'the camera did not come with her');
console.log(`  ok  kilometres away: ${carViews.views.size} cars drawn there, ${drawn} frames in all, nothing thrown`);

// the creatures: one by her is drawn where it is and named on the screen; her health is shown; tamed, it is her pet
const { monsterViews } = game, { hurtHero } = await import('../shared/life.js'), text = id => (document.getElementById(id).hidden ? '' : document.getElementById(id).textContent);
const h = sim.hero;
sim.raid.next = Infinity;
Object.assign(h, { inCar: false, x: A.x + 40, z: A.z, y: sim.world.groundAt(A.x + 40, A.z), vx: 0, vz: 0, safe: 0 });
const orc = sim.monsters.add('orc', h.x + 9, h.z, { home: { x: h.x + 9, z: h.z } });
orc.dmg = 0;
t = await runFrames(90, 16, t);
const orcView = monsterViews.views.get(orc.id);
assert.ok(orcView && Math.hypot(orcView.root.position.x - orc.x, orcView.root.position.z - orc.z) < 0.5, 'the creature by her is not drawn where it is');
assert.ok(text('foe').startsWith('Орк [D]') && text('hpText') === '500 / 500', `the screen says «${text('foe')}» and «${text('hpText')}»`);
hurtHero(sim, 120);
orc.hp = 20;
sim.pet.random = () => 0; // (the luck of this test: the try works)
t = await runFrames(2, 16, t);
assert.ok(text('hint').startsWith('T — приручить: Орк') && text('hpText') === '380 / 500', `beaten down by her, the screen says «${text('hint')}», her health «${text('hpText')}»`);
input.pressed.add('KeyT');
t = await runFrames(30, 16, t);
assert.ok(sim.pet.it && monsterViews.views.has('pet') && !monsterViews.views.has(orc.id), 'tamed, the creature is not drawn as her pet');
assert.ok(text('pet').startsWith('Орк · ур. 1') && hud.lines.some(l => l.text.startsWith('Приручено: Орк')), `the pet's line says «${text('pet')}»`);
// an order (the middle button, or Ctrl + the left one): the ray from the camera meets the ground before her, the pet is sent there; Tab lists her things
input.pressed.add('Order');
t = await runFrames(3, 16, t);
assert.ok(sim.pet.it.post && Math.hypot(sim.pet.it.post.x - h.x, sim.pet.it.post.z - h.z) < 60 && monsterViews.post.visible, 'the order was not taken from the camera\'s ray');
input.bag = true;
t = await runFrames(2, 16, t);
assert.ok(text('bag').includes('ПИТОМЕЦ: Орк') && text('bag').includes('Двойной удар') && text('bag').includes('Связь'), 'Tab does not list her pet');
input.bag = false;
console.log(`  ok  the creatures: drawn, named, tamed with T, ordered with the middle button; the screen shows her health and her pet`);

// the creatures' looks (client/monster-looks.js): a kind that has a model is drawn from it once it has come, in one
// piece; one that has none stays in plain shapes; the look is changed in turn (V) and a creature is never missing
{
  const { nextLook, lookNow, LOOKS } = await import('../client/monster-looks.js');
  const fs = await import('node:fs'), list = 'assets/models/mon/index.json';
  const low = fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, 'utf8')).low : [];
  // (further off than they would go for her: nobody fights here)
  const yeti = sim.monsters.add('yeti', h.x - 30, h.z, { home: { x: h.x - 30, z: h.z } }), wisp = sim.monsters.add('wispBlue', h.x - 30, h.z + 6, { home: { x: h.x - 30, z: h.z + 6 } });
  t = await runFrames(40, 16, t);
  const view = m => monsterViews.views.get(m.id);
  assert.equal(lookNow(), 'low', 'a first visit does not begin with the low-poly look');
  assert.ok(view(wisp) && !view(wisp).whole && view(wisp).look === 'box', 'a kind with no model is not drawn from plain shapes');
  if (low.includes('yeti')) {
    assert.ok(view(yeti).whole && view(yeti).look === 'low' && view(yeti).legs.length === 0, 'a kind with a model is not drawn from it');
    const tris = view(yeti).lean.children[0].getObjectByProperty('isMesh', true).geometry;
    assert.ok(tris.attributes.color && !tris.attributes.uv, 'the low-poly model has no colours in its corners, or a picture');
  }
  for (let i = 1; i < LOOKS.length; i++) {
    nextLook(); // (the detailed look's picture cannot be read without a browser: its creatures stay in plain shapes here)
    t = await runFrames(20, 16, t);
    assert.ok(view(yeti) && view(wisp) && view(yeti).lean.children.length === 1, `in the look «${lookNow()}» a creature is missing`);
  }
  assert.ok(lookNow() === 'box' && !view(yeti).whole && view(yeti).legs.length === 2, 'the plain shapes are not the last look in turn');
  nextLook();
  t = await runFrames(5, 16, t);
  assert.ok(lookNow() === 'low' && view(yeti).whole === low.includes('yeti'), 'the looks do not come round to the first');
  sim.monsters.loose = sim.monsters.loose.filter(m => m !== yeti && m !== wisp);
  console.log(`  ok  the creatures' looks: plain shapes, low-poly models (${low.length} kinds), detailed ones; changed in turn, nobody missing`);
}

// the look of a blow: her blade at a creature leaves a trail, throws sparks, shows the number, shakes the camera,
// stills the creatures a moment; all of it is gone soon after
const { fightFx } = game, yeti = sim.monsters.add('yeti', h.x, h.z + 2.5, { home: { x: h.x, z: h.z + 2.5 } });
sim.pet.it = null;
sim.loot.sum(); // (her pet's bond goes with it: the number of her blow is her blade's own)
yeti.dmg = 0;
cam.yaw = 0; // (the blade is aimed where the camera looks: at it)
input.pressed.add('Mouse0');
let sawTrail = false;
for (let i = 0; i < 40 && sim.monsters.struck === 0; i++) (t = await runFrames(1, 16, t)), (sawTrail = sawTrail || fightFx.trail.visible);
let sawStop = fightFx.stop > 0, shook = fightFx.trauma;
assert.ok(sim.monsters.struck === 1 && sawTrail, 'her blade did not land on the creature before her, or left no trail');
const still = camera.position.clone();
for (let i = 0; i < 6; i++) (t = await runFrames(1, 16, t)), (sawStop = sawStop || fightFx.stop > 0), (shook = Math.max(shook, fightFx.trauma));
assert.ok(fightFx.sparks.length >= 5 && fightFx.cloud.geometry.drawRange.count === fightFx.sparks.length, `${fightFx.sparks.length} sparks fly`);
assert.ok(fightFx.numbers.length === 1 && fightFx.numbers[0].el.textContent === '64' && !fightFx.numbers[0].el.hidden, 'the number of the blow is not on the screen');
assert.ok(sawStop && shook > 0 && camera.position.distanceTo(still) > 0, 'the blow did not still the creatures or shake the camera');
// (its sounds: asked for, though a page with nothing to play them with is silent; the sparks are of what glows)
assert.ok(game.sound.played.includes('swing') && game.sound.played.includes('cut'), `her swing and its blow are not heard: ${game.sound.played}`);
assert.ok(fightFx.cloud.visible && fightFx.cloud.parent === game.glow.root && game.glow.root.parent === scene && !game.glow.on, 'the sparks are not among the things that glow, or a page with no video card glows');
t = await runFrames(120, 16, t);
assert.ok(!fightFx.sparks.length && !fightFx.cloud.visible && !fightFx.numbers.length && fightFx.trauma === 0 && fightFx.stop === 0 && !fightFx.trail.visible, 'two seconds on, the look of the blow is still there');
yeti.hp = 1;
sim.monsters.damage(yeti, 5, 'hero');
t = await runFrames(2, 16, t);
assert.ok(fightFx.rings.some(r => r.mesh.visible) && fightFx.sparks.length > 20, 'a creature fell and no ring widens where it stood');
console.log('  ok  the look of a blow: the trail, the sparks, the number, the shake and the stillness; a ring where a creature falls');

// her spells and her dash: the keys reach the Sim; the screen shows her mana and what is not ready yet; the storm's
// trail goes round her; with no mana she is told so
const troll = sim.monsters.add('yeti', h.x, h.z + 5, { home: { x: h.x, z: h.z + 5 }, hp: 100 }), mpBar = document.getElementById('mpFill');
troll.dmg = 0;
t = await runFrames(2, 16, t);
assert.ok(text('spells').startsWith('ПКМ Выпад  ·  E Вихрь  ·  R Натиск  ·  Q Рывок') && mpBar.style.width === '100.0%', `ready, her spells' line says «${text('spells')}»`);
input.pressed.add('Mouse2');
t = await runFrames(30, 16, t);
assert.ok(sim.monsters.hits.at(-1).kind === 'lunge' && h.cds.lunge > 0 && /^ПКМ Выпад \d/.test(text('spells')) && mpBar.style.width !== '100.0%', `the right button did not lunge: «${text('spells')}»`);
input.pressed.add('KeyE');
t = await runFrames(8, 16, t);
assert.ok(h.spell && h.spell.kind === 'storm' && fightFx.trail.visible && /E Вихрь \d/.test(text('spells')), 'E did not raise the storm, or its trail is not seen');
t = await runFrames(100, 16, t);
assert.ok(!h.spell && !fightFx.trail.visible, 'the storm does not end');
input.pressed.add('KeyQ');
t = await runFrames(3, 16, t);
assert.ok(h.dashCd > 0 && /Q Рывок \d/.test(text('spells')), 'Q did not dash');
t = await runFrames(20, 16, t); // (the dash over: carried, she casts nothing)
h.mp = 0;
input.pressed.add('KeyR');
t = await runFrames(3, 16, t);
assert.ok(!h.spell && text('spells').includes('R Натиск (мана)') && hud.lines.some(l => l.text === 'Не хватает маны'), 'with no mana she is not told so');
troll.gone = true;
h.mp = 100;
console.log('  ok  her spells and her dash: the right button, E, R and Q reach the Sim; the screen shows the mana and what is not ready');

// the archer: C makes her one (her other model is drawn, her spells' line is her own); her arrow, her trap, her rain
// and the line of her aim are drawn where the Sim has them; C again brings the blade back
const { archerFx, heroView } = game, mark = sim.monsters.add('yeti', h.x, h.z + 9, { home: { x: h.x, z: h.z + 9 }, hp: 100 });
mark.dmg = 0;
sim.monsters.afflict(mark, 'stun', 600);
input.pressed.add('KeyC');
t = await runFrames(3, 16, t);
assert.ok(h.cls === 'archer' && heroView.rig === heroView.rigs.archer && heroView.root.visible && !heroView.rigs.blade.root.visible, 'C did not make her the archer, or her model is still the blade\'s');
assert.ok(text('spells').startsWith('ПКМ Прицельный  ·  E Град  ·  R Пронзающая  ·  1 Капкан  ·  2 Отскок  ·  3 Колчан: огонь  ·  Q Рывок') && text('spells').endsWith('C Лучник') && hud.lines.some(l => l.text === 'Герой: Лучник'), `the archer's line of spells says «${text('spells')}»`);
input.pressed.add('Mouse0');
let sawArrow = false;
const struckWas = sim.monsters.struck;
for (let i = 0; i < 60 && sim.monsters.struck === struckWas; i++) (t = await runFrames(1, 16, t)), (sawArrow = sawArrow || (!!archerFx.arrows[0] && archerFx.arrows[0].visible));
assert.ok(sawArrow && sim.monsters.hits.at(-1).kind === 'arrow' && !fightFx.trail.visible, 'her arrow is not drawn, or did not hit, or her bow leaves a blade\'s trail');
assert.ok(['click', 'bow', 'arrowHit'].every(s => game.sound.played.includes(s)) && !game.sound.played.slice(-3).includes('swing'), `the change of her class, her shot or its blow is not heard, or her bow sounds as a blade: ${game.sound.played}`);
assert.ok(archerFx.arrows[0].parent === game.glow.root && archerFx.sparks.cloud.parent === game.glow.root, 'her arrow and its sparks are not among the things that glow');
input.pressed.add('Digit1');
t = await runFrames(3, 16, t);
assert.ok(sim.archer.traps.length === 1 && archerFx.traps[0].g.visible && /1 Капкан \d/.test(text('spells')), 'the key 1 laid no trap, or it is not drawn');
input.pressed.add('Digit3');
t = await runFrames(3, 16, t);
assert.ok(text('spells').includes('3 Колчан: лёд') && hud.lines.some(l => l.text === 'Стрелы: лёд'), 'the key 3 did not turn her quiver, or the screen does not say so');
input.pressed.add('KeyE');
t = await runFrames(3, 16, t);
assert.ok(sim.archer.rains.length === 1 && archerFx.rains[0].g.visible, 'E called no rain down, or it is not drawn');
input.pressed.add('Mouse2');
t = await runFrames(20, 16, t);
assert.ok(h.spell && h.spell.kind === 'aimed' && archerFx.aim.visible && archerFx.aim.material.opacity > 0, 'the right button did not begin the aimed shot, or the line of her aim is not seen');
t = await runFrames(150, 16, t);
assert.ok(!h.spell && !archerFx.aim.visible && !archerFx.rains[0].g.visible && sim.monsters.hits.some(b => b.kind === 'aimed'), 'the aimed shot does not end, or the rain stays on the ground');
input.pressed.add('KeyC');
t = await runFrames(3, 16, t);
assert.ok(h.cls === 'archer' && hud.lines.some(l => l.text.startsWith('Героя меняют вне боя')), 'C changed her class in a fight (the creature she shot is after her), or she was not told why not');
mark.gone = true; // (the fight is over: nobody is after her)
t = await runFrames(2, 16, t);
input.pressed.add('KeyC');
t = await runFrames(3, 16, t);
assert.ok(h.cls === 'blade' && heroView.rig === heroView.rigs.blade && heroView.root.visible && !heroView.rigs.archer.root.visible, 'C did not bring the blade back');
h.mp = 100;
console.log('  ok  the archer: C changes her class and her model; her arrow, trap, rain and aim are drawn; her spells\' line is her own');

// the choice of her class: the cards are on the screen while the game stands (its start, the pause), hers lit; a
// click on one asks the Sim and her model is the new class's at once, though no step is made; in a fight she is
// refused and told why
const { classPick } = game, cardsEl = document.getElementById('classes'), noteEl = document.getElementById('classNote'), click = cls => classPick.cards.get(cls).onclick({ stopPropagation() {} });
t = await runFrames(2, 16, t);
assert.ok(cardsEl.hidden, 'the cards of the classes are on the screen while she plays');
input.locked = false;
t = await runFrames(2, 16, t);
assert.ok(!cardsEl.hidden && cardsEl.children.length === 2 && classPick.cards.get('blade').className === 'on' && classPick.cards.get('archer').className === '', 'on the pause the cards are not shown, or hers is not lit');
const stood = sim.tick;
click('archer');
t = await runFrames(2, 16, t);
assert.ok(h.cls === 'archer' && sim.tick === stood && classPick.cards.get('archer').className === 'on' && classPick.cards.get('blade').className === '', 'a click on the archer\'s card did not make her the archer');
assert.ok(heroView.rig === heroView.rigs.archer && heroView.root.visible && heroView.rig.now === 'idle' && noteEl.textContent === '', 'chosen on the pause, her model is not the archer\'s standing');
const chaser = sim.monsters.add('wolf', h.x + 6, h.z, { home: { x: h.x + 6, z: h.z } }); // (a fight: a creature is after her)
chaser.foe = 'hero';
sim.monsters.near.push(chaser);
click('blade');
t = await runFrames(2, 16, t);
assert.ok(h.cls === 'archer' && noteEl.textContent.startsWith('В бою героя не сменить') && classPick.cards.get('archer').className === 'on', 'in a fight she chose another class, or was not told why not');
t = await runFrames(300, 16, t);
assert.equal(noteEl.textContent, '', 'the refusal stays on the screen');
chaser.gone = true;
sim.monsters.near.pop();
click('blade');
input.locked = true;
t = await runFrames(2, 16, t);
assert.ok(h.cls === 'blade' && cardsEl.hidden && heroView.rig === heroView.rigs.blade, 'the blade could not be chosen back, or the cards stay as she plays');
console.log('  ok  the choice of her class on the start screen and the pause: a click on a card, her model at once; refused in a fight');

// an invasion in the city: the leader is drawn huge with its health on the screen; fallen, she is told so and rises
Object.assign(h, { x: sim.world.spawn.x, z: sim.world.spawn.z, y: 0.25 });
sim.raid.next = 0;
t = await runFrames(40, 16, t);
const boss = sim.raid.on && sim.raid.on.boss, bossView = boss && monsterViews.views.get(boss.id);
assert.ok(bossView && Math.abs(bossView.lean.scale.x - boss.k) < 0.2 && boss.k > 1.5, 'the leader of the invasion is not drawn huge');
assert.ok(text('bossText').startsWith('Главарь: ') && text('bossText').includes('защита') && hud.lines.some(l => l.text.startsWith('Нашествие на Мид-Сити')), 'the invasion is not on the screen');
assert.ok(monsterViews.views.size >= sim.raid.on.mob.length + 1, 'the crowd is not drawn');
hurtHero(sim, 1e9);
t = await runFrames(10, 16, t);
assert.ok(text('dead').startsWith('Ты пала') && text('hpText').startsWith('0 /'), 'fallen, she is not told so');
await runFrames(300, 16, t);
assert.ok(!h.dead && text('dead') === '' && h.hp > 0, 'she did not rise');
console.log(`  ok  an invasion: ${monsterViews.views.size} creatures drawn, the leader ${boss.k.toFixed(1)} times its kind; she falls and rises`);
process.exit(0);
