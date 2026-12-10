// The page's own code, run in Node:  node tools/page-test.js
// The client has no browser tests, and a wrong name or a wrong argument in it only shows as a broken page. This runs
// the game the page runs (client/game.js: the map's scene, the views, the camera, the frame loop) on a stand-in for
// the browser (tools/lib/page.js) with a renderer that draws nothing, and plays it: she walks, takes her car, drives.
// It checks that nothing throws and that the picture follows the Sim. How it LOOKS is still for the owner's eyes.
import assert from 'node:assert/strict';
import { frames, runFrames, allDetails, letIn } from './lib/page.js';
document.body.dataset.map = 'world'; // (this file plays the page on the OLD world, said by name as its server says it with MAP=world; the page on the island, the default: tools/island-page-test.js)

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
// (it waits for frames between its long steps: give them until it is built; and for the old world's map and drawers,
// which the page imports only on that map as it starts (shared/old-map.js): while none is asked for, real time passes)
let game = null, t = 0;
starting.then(g => (game = g));
for (let i = 0; i < 400 && !game; i++) t = await runFrames(1, 16, t), frames.length || (await new Promise(done => setTimeout(done, 50)));
await starting; // (an error in the build is thrown here)
assert.ok(game && frames.length === 1, 'the game did not start its frames');
const { sim, input, carViews, cam } = game;
// the menu (client/menu.js): the game is not played before she has chosen whom she plays; she chooses (alone: '')
assert.ok(!game.menu.done && !document.getElementById('menu').hidden, 'the menu is not on the start screen, or the game may be played before she chose');
game.menu.choose('');
assert.ok(game.menu.done, 'her choice in the menu does not let the game be played');
// a new heroine's first load (the word «Создать героя» left for it), and a load on her way (?at=: the ship, a portal):
// the start screen is «click to play», not the pause; once she plays, and at a plain reload, it is the pause's
{
  const { Menu } = await import('../client/menu.js');
  const kept = new Map([['gtamidfable.chosen', '1'], ['gtamidfable.go', '1']]), was = globalThis.sessionStorage, search = location.search;
  globalThis.sessionStorage = /** @type {any} */ ({ getItem: k => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: k => void kept.delete(k) });
  const make = () => new Menu(document.createElement('div'), document.createElement('div'), [], { online: false });
  const first = make();
  assert.ok(first.done && first.go && !kept.has('gtamidfable.go'), 'a new heroine\'s first load is the pause, or the word of it is kept for the next load');
  first.played();
  assert.ok(!first.go && !make().go, 'once she plays, or at a plain reload, the start screen is still «click to play»');
  location.search = '?map=island&at=ship';
  assert.ok(make().go, 'off the ship she lands on the pause');
  location.search = search;
  globalThis.sessionStorage = was;
  document.body.classList.remove('go');
  game.menu.played();
}
console.log(`  ok  the game is built: ${scene.children.length} things on the stage, ${sim.cars.length} cars on the map`);

// The game began with one hero model, the class she is; the rest are details (client/stream-loader.js, late-models.js):
// fetched after what the game waits for, read after its first frame, a model a frame while the start screen stands.
{
  const { OPEN } = await import('../shared/config/classes.js'), { PRIO } = await import('../client/stream-loader.js');
  assert.deepEqual(Object.keys(game.heroView.rigs), [OPEN[0]], 'the game waited for a hero model she does not wear');
  assert.ok(Object.keys(game.heroView.fine).length === 0 && game.details.live > 0, 'the game waited for her detailed model, or asked for no details');
  const first = [...game.details.jobs.values()].filter(j => j.prio === PRIO.first);
  assert.ok(first.every(j => j.state === 'done') && first.every(j => /hero\/\w+\.glb$|car-\w+\.glb$|hypercar\.glb$|index\.json$|^assets\/tex\/(forest-|tree-crown-|bark-|zone-kit)/.test(j.path)), `the game waits for more than her model, the cars, the creatures' list and the pictures its shaders are built with (the trees', the kit's): ${first.map(j => j.path).join(' ')}`);
  // (while they come the start screen holds her: its line says how much has come, a click takes nothing, the pause's
  // lines that would run the game under them are not there yet: client/loading.js)
  t = await runFrames(1, 16, t);
  const said = () => document.getElementById('startText').textContent;
  assert.ok(!game.loading.done && /^Загружаю детали… \d+%$/.test(said()) && !game.menu.acts && !input.playing, `the start screen lets her in before the details have come: «${said()}»`);
  t = await allDetails(game, t);
  assert.ok(game.heroView.fine[OPEN[0]] && game.heroView.wears(OPEN[0]) === game.heroView.fine[OPEN[0]], 'her detailed model did not take the low-poly one\'s place when it came');
  t = await letIn(game, t);
  t = await runFrames(1, 16, t);
  assert.ok(game.menu.acts && said() === 'Пауза', `the game is whole and the start screen does not let her in: «${said()}»`);
  drawn = 0;
  console.log(`  ok  the game begins with her low-poly model, the cars, the creatures' list and the trees' pictures (${first.length} files); the details come after: ${game.details.jobs.size - first.length} files, her detailed model among them`);
}

// the pause's menu (Esc lets the mouse go): its lines; the map opened from it is over the game, and its Esc comes back to the pause
{
  // (the page's test DOM keeps no children: the lines are caught as the menu lays them out)
  const el = document.getElementById('menu'), was = el.replaceChildren;
  let lines = [];
  el.replaceChildren = (...items) => void (lines = items);
  game.menu.pause();
  el.replaceChildren = was;
  assert.equal(lines.length, 7, `the pause's menu has ${lines.length} lines, not seven (resume, map, bag, journal, heroes, settings, main menu)`);
  lines[1].onclick();
  assert.ok(input.map && input.playing && !input.paused, 'the map from the pause is not opened over the game');
  input.shutMap(false);
  assert.ok(!input.map && !input.playing && input.paused, 'the map shut by its Esc does not come back to the pause');
  input.openFree('bag');
  assert.ok(input.bag && input.playing, 'the bag from the pause is not opened');
  input.shutBag(false);
}
// every class has a model of its own, read by the page's own loader: bones, and the five clips her view plays (a
// class with no model would be drawn in the blade's, a model with no clip would hang in the pose it was made in)
const { HERO_MODELS, BORROWED } = await import('../client/views.js');
const { CLASSES } = await import('../shared/config/classes.js');
for (const cls in CLASSES) {
  const R = game.heroView.rigs[cls];
  assert.ok(HERO_MODELS[cls] && R, `the class ${cls} has no model`);
  for (const clip of ['idle', 'walk', 'run', 'jump', 'attack']) assert.ok(R.clips[clip], `the model of the class ${cls} has no clip «${clip}»`);
  let bones = 0;
  R.root.traverse(o => o.isSkinnedMesh && (bones = Math.max(bones, o.skeleton.bones.length)));
  assert.ok(bones >= 20, `the model of the class ${cls} has ${bones} bones`);
}
// (a class that borrows another's model until its own is made wears that one's, and is a model of its own in the scene)
const own = Object.keys(HERO_MODELS).filter(c => !BORROWED[c]);
assert.equal(new Set(own.map(c => HERO_MODELS[c])).size, own.length, 'two classes wear one model');
for (const [c, from] of Object.entries(BORROWED)) assert.ok(HERO_MODELS[c] === HERO_MODELS[from] && game.heroView.rigs[c].root !== game.heroView.rigs[from].root, `${c} does not wear a copy of the ${from}'s model`);
console.log(`  ok  every class wears a model of its own with bones and the five clips: ${Object.keys(CLASSES).join(', ')}`);

// paused (the mouse is not hers): frames are drawn, the Sim stands
t = await runFrames(5, 16, t);
assert.ok(drawn === 5 && sim.tick === 0, `paused, ${drawn} frames were drawn and the Sim made ${sim.tick} steps`);
// (the models she does not wear were drawn in the first frames, under her feet, so that the video card has them: after
// them only hers is drawn)
assert.ok(game.heroView.warm === 0 && game.heroView.all.filter(R => R.root.visible).length === 1 && game.heroView.root.visible, 'after the first frames a model she does not wear is still drawn, or hers is not');
console.log('  ok  paused it draws and the Sim stands');

// a player's game: she is the archer, the rest are dim cards «coming soon» and their lines of the keys' help are hidden;
// the developer's (her wallet: client/dev.js) opens DEV_CLASSES. (Here nobody answers «is she the developer?»: a player's.)
// Then every class is opened, so that each class's part of the page is tried below.
{
  const { OPEN, CLASS_KEYS, DEV_CLASSES } = await import('../shared/config/classes.js'), { setClass, openClasses } = await import('../shared/classes.js');
  const { classPick } = game, soon = CLASS_KEYS.find(c => !OPEN.includes(c)), note = document.getElementById('classNote');
  t = await runFrames(1, 16, t);
  assert.ok(OPEN.includes(sim.hero.cls) && classPick.cards.get(sim.hero.cls).className === 'on' && CLASS_KEYS.filter(c => !OPEN.includes(c)).every(c => classPick.cards.get(c).className === 'soon'), 'a player is not the archer, or the other classes are not cards «coming soon»');
  classPick.cards.get(soon).onclick({ stopPropagation() {} });
  t = await runFrames(1, 16, t);
  assert.ok(OPEN.includes(sim.hero.cls) && note.textContent === 'Этот герой скоро появится', `a class «coming soon» was taken, or she was not told so: «${note.textContent}»`);
  game.develop();
  t = await runFrames(1, 16, t);
  assert.ok(CLASS_KEYS.every(c => (classPick.cards.get(c).className === 'soon') === !DEV_CLASSES.includes(c)), 'the developer\'s game does not open DEV_CLASSES, or opens more');
  openClasses(sim, CLASS_KEYS);
  t = await runFrames(1, 16, t);
  assert.ok(CLASS_KEYS.every(c => classPick.cards.get(c).className !== 'soon'), 'a game open to every class still has cards «coming soon»');
  setClass(sim, 'blade'); // (the scenes below were written for the blade)
  classPick.left = 0;
  t = await runFrames(1, 16, t);
  console.log('  ok  a player is the archer, the rest «coming soon»; the developer\'s game opens DEV_CLASSES');
}

// she walks: W held for two seconds of frames at 144 Hz
input.locked = true;
input.held.add('KeyW');
const from = { x: sim.hero.x, z: sim.hero.z };
t = await runFrames(288, 1000 / 144, t);
const walked = Math.hypot(sim.hero.x - from.x, sim.hero.z - from.z);
assert.ok(Math.abs(sim.tick - 120) <= 1, `two seconds at 144 frames a second were ${sim.tick} steps of the Sim, not 120`);
assert.ok(walked > 9 && walked < 11.5, `she walked ${walked.toFixed(1)} m in two seconds`); // (5.5 m/s: config/core.js HERO.walk)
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
// (she lets the gas go and holds the handbrake: the car that comes for her is then near enough to be drawn, whichever
// street it came on; МИД's avenues are long and straight, and a car let roll goes on far)
input.held.clear();
input.held.add('Space');
sim.police.crime('ram');
t = await runFrames(360, 16, t);
input.held.clear();
const stars = document.getElementById('stars'), news = document.getElementById('news');
assert.ok(stars.textContent === '★☆☆☆☆' && !stars.hidden, `with one star the screen shows «${stars.textContent}»`);
assert.ok(sim.police.cars.length === 1 && news.hidden, 'no police car came, or the news stays on the screen for ever');
const copView = carViews.of(sim.police.cars[0]);
assert.ok(copView && copView.sirens.length === 2 && copView.flash > 0, `the police car's lamps do not flash (it is ${Math.hypot(sim.police.cars[0].x - sim.hero.x, sim.police.cars[0].z - sim.hero.z).toFixed(0)} m from her, drawn: ${!!copView})`);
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

// the creatures: one by her is drawn where it is and named on the screen; her health is shown; tamed (a card of its
// kind, T, 3 s standing, then the kill and luck), it is her pet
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
sim.loot.cards.orc = 1; // (a card of its kind: the taming can be cast at it, at full health)
sim.pet.random = () => 0; // (the luck of this test: the try works)
t = await runFrames(2, 16, t);
assert.ok(text('hint').startsWith('T — приручить: Орк (карт 1') && text('hpText') === '380 / 500', `with a card of its kind, the screen says «${text('hint')}», her health «${text('hpText')}»`);
input.pressed.add('KeyT');
t = await runFrames(30, 16, t);
assert.ok(sim.pet.cast && /^Приручение: Орк — ▰+▱+ \(стой на месте\)$/.test(text('hint')), `casting, the screen says «${text('hint')}»`);
const { tameFx } = game; // (the circle under it, the thread to it; then the light over the marked one: client/tame-fx.js)
assert.ok(tameFx.circle.visible && tameFx.thread.visible && !tameFx.sign.visible && tameFx.pic.material.opacity > 0, 'the cast is not drawn: no circle under the creature, or no thread to it');
for (let i = 0; i < 40 && sim.pet.mark !== orc; i++) t = await runFrames(10, 16, t);
assert.ok(sim.pet.mark === orc && text('hint').startsWith('Метка приручения: Орк') && text('foe').includes('метка приручения'), `the cast stood out, the screen says «${text('hint')}» and «${text('foe')}»`);
t = await runFrames(2, 16, t);
assert.ok(tameFx.circle.visible && !tameFx.thread.visible && tameFx.sign.visible && Math.hypot(tameFx.sign.position.x - orc.x, tameFx.sign.position.z - orc.z) < 0.6, 'the mark is not drawn over the creature');
sim.monsters.damage(orc, 1e9, 'hero');
t = await runFrames(90, 16, t); // (and the kill's sparks and number are gone: the blow's part below counts its own)
assert.ok(sim.pet.it && monsterViews.views.has('pet') && !monsterViews.views.has(orc.id) && !('orc' in sim.loot.cards) && !tameFx.circle.visible && !tameFx.sign.visible, 'tamed, the creature is not drawn as her pet, its card is not spent, or its mark is still drawn');
assert.ok(text('pet').startsWith('Орк · ур. 1') && hud.lines.some(l => l.text.startsWith('Приручено: Орк')), `the pet's line says «${text('pet')}»`);
// (her pet's health is not drawn by the camera: it stands between her and the camera, and its bar there lay across the picture's foot)
{
  // (its view drawn for a camera 12 m and 1.5 m from it: nothing of the Sim is moved)
  const p = sim.pet.it, v = monsterViews.views.get('pet'), hurt = { ...p, hp: p.max / 2 };
  const seen = far => (v.update(hurt, false, { x: p.x + far, y: p.y + 2, z: p.z }, 0, 0, sim.world), v.bar.visible);
  const far = seen(12), near = seen(1.5);
  assert.ok(far && !near, `her pet's health: 12 m from the camera ${far ? 'shown' : 'hidden'}, 1.5 m from it ${near ? 'shown' : 'hidden'}`);
}
// an order (the middle button, or Ctrl + the left one): the ray from the camera meets the ground before her, the pet is sent there; Tab lists her things
input.pressed.add('Order');
t = await runFrames(3, 16, t);
assert.ok(sim.pet.it.post && Math.hypot(sim.pet.it.post.x - h.x, sim.pet.it.post.z - h.z) < 60 && monsterViews.post.visible, 'the order was not taken from the camera\'s ray');
// I opens her bag's window (the mouse is let go for it, the game runs on): its three tabs, her pet in the cards' one,
// the orc in the bestiary seen, felled and tamed
{
  const { inventory } = game, inv = document.getElementById('inv');
  input.toggleBag();
  input.locked = false; // (what the browser says next: the pointer is free)
  t = await runFrames(2, 16, t);
  assert.ok(input.bag && input.playing && !inv.hidden && inventory.html.includes('НАДЕТО') && inventory.html.includes(`СУМКА 0 / ${(await import('../shared/config/bestiary.js')).DROPS.bag}`), 'I does not open the bag\'s window on its first tab');
  inventory.show('cards');
  t = await runFrames(1, 16, t);
  assert.ok(inventory.html.includes('ПИТОМЕЦ: Орк') && inventory.html.includes('Двойной удар') && inventory.html.includes('Связь'), 'the cards\' tab does not show her pet');
  inventory.show('book');
  t = await runFrames(1, 16, t);
  assert.ok(/Орк<\/td><td>D<\/td><td class="n">1<\/td><td class="n">1<\/td><td class="n">1</.test(inventory.html), 'the bestiary does not show the orc seen, felled and tamed');
  input.shutBag(false);
  input.locked = true;
  t = await runFrames(1, 16, t);
  assert.ok(!input.bag && inv.hidden, 'the bag\'s window did not shut');
}
console.log(`  ok  the creatures: drawn, named, tamed with a card and T, ordered with the middle button; the screen shows her health, the cast and her pet; I opens her bag (things, cards, bestiary)`);

// a thing on the ground by her: drawn with a beam of its tier's colour, the rarer the taller; F picks it up
{
  const { dropsView } = game, { LOOK } = await import('../client/drops-view.js'), { LOOT } = await import('../shared/config/bestiary.js'), { itemName } = await import('../shared/loot.js');
  const d = sim.drops.lay(sim.loot.roll(4, 30));
  t = await runFrames(3, 16, t); // (its heat, fx-parts.js HEAT, was long over)
  const v = dropsView.of.get(d.id), shape = v.shapes[d.item.slot];
  // in its arc: its slot's shape (or, come already, its model: client/item-models.js) up in the air, no beam yet; no name, no F
  assert.ok(v && (v.model ? v.body.visible && v.shapes.every(g => !g.visible) : shape.visible && v.shapes.filter(g => g.visible).length === 1) && shape.position.y > LOOK.thing.up && !v.core.visible && v.tag.hidden && !text('hint').startsWith('F — подобрать'), 'a thing in its arc is not drawn flying as its own slot\'s shape, or its beam, its name or F came before it landed');
  t = await runFrames(60, 16, t); // (DROPS.fly, then the beam's LOOK.beam.grow)
  assert.ok(v.lit.visible && v.soft.visible && v.core.visible && v.core.scale.y === LOOK.beam.h[4] && Math.hypot(v.lit.position.x - d.x, v.lit.position.z - d.z) < 0.01 && Math.hypot(shape.position.x, shape.position.z) < 0.01, 'the thing on the ground is not drawn with its beam where it lies');
  assert.ok(!v.tag.hidden && v.tagName.textContent === itemName(d.item) && v.tagRare.textContent === LOOT.tiers[4] && [LOOT.colors[4], 'rgb(255, 90, 90)'].includes(v.tag.style.color), `by her, its name and rarity are not over it in its tier's colour: «${v.tagName.textContent}» «${v.tagRare.textContent}» ${v.tag.style.color}`);
  assert.ok(v.core.material.color.getHex() !== 0 && v.core.material === dropsView.mats[3].core && v.ring.material === dropsView.mats[3].ring && v.tilt.visible && v.base.visible, 'the beam is not of its tier\'s colour, or no ring of its colour lies round it');
  // (the things of the ground and of the moment of a pickup were made as the page began, and given to the video card
  // in the frames of its heat: every place's ring and flash among the places drawn then; the moment draws juice-fx.js's)
  assert.ok(dropsView.slots.every(o => o.ring.parent === o.tilt && o.tilt.parent === o.lit && o.flash.parent === o.soft && dropsView.things.includes(o.lit) && dropsView.things.includes(o.soft) && o.lit.parent === game.glow.root && [...o.lit.children, ...o.soft.children].every(c => !c.frustumCulled)), 'a drop\'s ring or flash was not made with the page, among what is drawn in its heat');
  // (the flash where it lands and the soft light under it are laid over the picture in its tier's colour, never added
  // nor among what glows: added light on a bright meadow whites out the thing and her)
  assert.ok(dropsView.slots.every(o => [o.flash, o.base].every(q => q.parent === o.soft && q.material.blending === THREE.NormalBlending)) && v.base.material.opacity < 0.5, 'a drop\'s flash or its soft light is added to the picture');
  assert.ok(game.lootFx && game.lootFx.lines.length > 0 && game.lootFx.call.el && game.lootFx.edge.el && game.juice.rings.length && game.juice.things.includes(game.juice.rings[0].mesh), 'the moment of a pickup has no lines, no bigger line, no glow of the screen\'s edges, or juice-fx.js\'s rings');
  assert.ok(text('hint').startsWith('F — подобрать: ') && text('hint').endsWith('(красная)'), `by a thing, the screen says «${text('hint')}»`);
  // the things' module has come after the start (client/things.js): the thing's card is by it, with what it gives and
  // how it differs from what she wears; its model is asked for (and worn by the drop when it has come)
  {
    for (let i = 0; i < 200 && !game.things; i++) (t = await runFrames(1, 16, t)), await new Promise(done => setTimeout(done, 10));
    const { card, models, wear } = game.things, el = document.getElementById('thing');
    assert.ok(dropsView.models === models && v.body, 'the things\' module did not come, or the drops do not draw its models');
    t = await runFrames(2, 16, t);
    assert.ok(!el.hidden && card.now && card.now.it === d.item && card.now.at === 'ground' && card.html.includes(itemName(d.item)) && card.html.includes('F — подобрать') && card.html.includes('class="model"'), 'by a thing on the ground its card does not show');
    assert.ok(models.of.has(4 * 8 + d.item.slot), 'the thing\'s model was not asked for');
    for (let i = 0; i < 400 && !v.model; i++) (t = await runFrames(1, 16, t)), await new Promise(done => setTimeout(done, 10));
    assert.ok(v.model && v.body.visible && v.heart.visible && v.shapes.every(g => !g.visible), 'the thing\'s model came and the drop still wears its plain shape');
    // what she wears is seen on her: a gold armour and a red blade glow on her model; taken off, they do not
    const { WEAR } = await import('../client/hero-wear.js'), was = [...sim.loot.worn];
    sim.loot.worn[2] = { slot: 2, tier: 5, lv: 30, v: 5, af: [] };
    sim.loot.worn[0] = { slot: 0, tier: 4, lv: 30, v: 5, af: [] };
    t = await runFrames(2, 16, t);
    let lit = 0;
    game.heroView.root.traverse(o => o.isMesh && [].concat(o.material).forEach(m => m.emissiveIntensity > 0 && lit++));
    assert.ok(wear.now.armor === 5 && wear.now.weapon === 4 && lit >= 1 && wear.aura.visible && WEAR.armor[5] > 0, `her gold armour and red weapon do not show on her (${lit} materials glow)`);
    sim.loot.worn = was;
    t = await runFrames(2, 16, t);
    lit = 0;
    game.heroView.root.traverse(o => o.isMesh && [].concat(o.material).forEach(m => m.emissiveIntensity > 0 && lit++));
    assert.ok(wear.now.armor === 0 && lit === 0 && !wear.aura.visible, 'taken off, her things still glow on her');
  }
  // F: it is hers; its beam and ring go at once, the thing flies to her (drops-view.js `pulls`), and as it reaches her
  // its moment comes (client/loot-fx.js): a star of its colour, and, red being rarer than blue, the ring wave, the
  // bigger line on the screen, her model aglow; the edges of the screen and the camera stay (gold's)
  const { lootFx, juice } = game, was = [...lootFx.count], stars = () => juice.stars.filter(o => o.left > 0).length;
  input.pressed.add('KeyF');
  t = await runFrames(3, 16, t);
  assert.ok(!sim.drops.list.includes(d) && !dropsView.of.has(d.id) && !v.core.visible && !v.tilt.visible && v.lit.visible && dropsView.pulls.some(p => p.d.id === d.id) && !h.inCar && (sim.loot.worn.includes(d.item) || sim.loot.bag.includes(d.item)), 'F did not pick the thing up, or its beam is still drawn, or it does not fly to her');
  for (let i = 0; i < 20 && dropsView.pulls.length > 0; i++) t = await runFrames(1, 16, t);
  assert.ok(!v.lit.visible && !v.soft.visible && lootFx.count[4] === was[4] + 1 && stars() > 0 && juice.rings.some(o => o.left > 0), `the thing did not reach her, or its moment did not come (${lootFx.count}, stars ${stars()})`);
  t = await runFrames(2, 16, t);
  assert.ok(lootFx.lines.every(l => !l.live) && !lootFx.call.el.hidden && lootFx.call.name.textContent === itemName(d.item) && lootFx.call.head.textContent === 'Красная вещь' && lootFx.edge.el.hidden && !lootFx.nudge.live, 'a red thing taken: no bigger line (or the small one with it), or the gold\'s fanfare');
  assert.ok(game.sound.played.includes('tamed'), `a red thing taken is not heard (${game.sound.played})`);
  // a green card walked over: its name rises over her in its colour (no bigger line for a common one)
  t = await runFrames(200, 16, t);
  assert.ok(lootFx.call.el.hidden, 'the bigger line of a thing taken stays');
  sim.drops.card('unicorn', { x: h.x, y: h.y, z: h.z, r: 0 });
  for (let i = 0; i < 80 && lootFx.count[2] === was[2]; i++) t = await runFrames(1, 16, t);
  t = await runFrames(2, 16, t);
  const line = lootFx.lines.find(l => l.live);
  assert.ok(line && !line.el.hidden && line.el.textContent === 'Карта приручения: Единорог' && line.el.style.color === LOOT.colors[2] && lootFx.call.el.hidden, 'a green card taken: no +name line over her in its colour, or a bigger line');
  t = await runFrames(120, 16, t);
  assert.ok(lootFx.lines.every(l => !l.live && l.el.hidden), 'the line of a card taken stays');
  sim.loot.worn = sim.loot.worn.map(w => (w === d.item ? null : w)); // (the scenes below count her blows bare)
  sim.loot.bag = [];
  sim.loot.sum();
  // a gold one: the fanfare, the screen's edges aglow, the camera pushed in along its look and back (her aim, its
  // yaw and pitch, untouched)
  const g = sim.drops.lay({ slot: 4, tier: 5, lv: 30, v: 10, af: [] });
  t = await runFrames(70, 16, t);
  const yaw = cam.yaw, pitch = cam.pitch, off = () => Math.abs(camera.position.distanceTo(new THREE.Vector3(cam.at.x, cam.at.y, cam.at.z)) - cam.dist);
  assert.ok(off() < 0.05, `the camera is not where camera.js put it before the fanfare (${off().toFixed(3)} m off)`);
  input.pressed.add('KeyF');
  for (let i = 0; i < 30 && lootFx.count[5] === was[5]; i++) t = await runFrames(1, 16, t);
  t = await runFrames(14, 16, t);
  let lit = 0;
  game.heroView.root.traverse(o => o.isMesh && [].concat(o.material).forEach(m => m.emissiveIntensity > 0 && lit++));
  assert.ok(lootFx.count[5] === was[5] + 1 && !lootFx.edge.el.hidden && +lootFx.edge.el.style.opacity > 0.3 && lootFx.nudge.live && off() > 0.2 && cam.yaw === yaw && cam.pitch === pitch && lit >= 1, `a gold thing taken: no fanfare (edge ${lootFx.edge.el.style.opacity}, the camera ${off().toFixed(2)} m in, ${lit} of her materials aglow)`);
  assert.ok(game.sound.played.includes('raise'), `a gold thing taken is not heard as the rarest (${game.sound.played})`);
  t = await runFrames(80, 16, t);
  assert.ok(lootFx.edge.el.hidden && !lootFx.nudge.live && off() < 0.05, `the fanfare does not end, or the camera is not put back (${off().toFixed(3)} m)`);
  sim.loot.worn = sim.loot.worn.map(w => (w && w === g.item ? null : w));
  sim.loot.bag = [];
  sim.loot.sum();
}
console.log('  ok  a thing on the ground: its beam and ring in its tier\'s colour, its card and its model, «F — подобрать», picked up: it flies to her, its moment (a red one\'s, a gold one\'s fanfare); what she wears glows on her');

// enchanting (shared/enchant.js): a cube on the ground is drawn as a cube with its beam and is hers as she walks over
// it; F at the smith opens his tab of the bag's window, a try there raises her weapon, and her weapon glows by its
// level (client/enchant-fx.js)
{
  const { dropsView, inventory, enchantFx } = game, E = sim.loot.enchant;
  assert.ok(sim.drops.on, 'the page\'s game alone has no drops on the ground');
  const d = sim.drops.cube(3, { x: h.x, y: h.y, z: h.z, r: 0 }); // (out of her very place: it lies DROPS.near from her, within DROPS.walk whichever way it falls)
  t = await runFrames(45, 16, t); // (its arc: DROPS.fly)
  assert.ok(!sim.drops.list.includes(d) && E.cubes[2] === 1, 'a cube at her feet was not hers');
  const d2 = sim.drops.cube(4, { x: h.x + 6, y: h.y, z: h.z, r: 0 });
  t = await runFrames(1, 16, t);
  const v = dropsView.of.get(d2.id);
  assert.ok(v && v.cube.visible && v.shapes.every(g => !g.visible) && !v.card.visible && v.lit.visible, 'a cube on the ground is not drawn as a cube');
  sim.drops.list.splice(sim.drops.list.indexOf(d2), 1);
  const blade = { slot: 0, tier: 3, lv: 20, v: 20, af: [] };
  sim.loot.worn[0] = blade;
  sim.loot.sum();
  E.cubes[2] = 40;
  E.atSmith = () => true; // (the old world has no smith of Hope: tools/loot-test.js tries him on the island)
  E.random = () => 0;
  sim.tell('sideChat', { by: 'smith' });
  input.locked = true;
  t = await runFrames(2, 16, t);
  input.locked = false;
  assert.ok(input.bag && inventory.tab === 'forge' && inventory.html.includes('Кузница') && inventory.html.includes('КУЗНИЦА'), 'F at the smith did not open his tab');
  inventory.sel = { at: 'worn', i: 0 };
  t = await runFrames(1, 16, t);
  assert.ok(inventory.html.includes('Шанс:') && inventory.html.includes('data-do="enchant"'), 'the smith\'s card shows no chance or no button');
  for (let i = 0; i < 9; i++) inventory.ask('enchant'), (t = await runFrames(2, 16, t)); // (two frames an ask: a frame of 16 ms now and then steps the Sim not at all, and an ask waits for a step)
  assert.equal(blade.en, 9, 'the smith\'s button did not enchant her weapon');
  assert.ok(inventory.html.includes('+9') && sim.events.some(e => e.kind === 'enchanted'), 'the window does not say +9');
  t = await runFrames(20, 16, t);
  assert.ok(enchantFx.level === 9 && enchantFx.sheath.visible && enchantFx.core.visible && enchantFx.sparks.length > 0, 'her weapon at +9 does not glow, or throws no sparks');
  inventory.ask('enchant');
  t = await runFrames(1, 16, t);
  input.shutBag(false);
  input.locked = true;
  delete E.atSmith;
  t = await runFrames(2, 16, t);
  assert.ok(inventory.tab === 'bag' && document.getElementById('inv').hidden, 'away from the smith his tab stays');
  sim.loot.worn[0] = null;
  sim.loot.sum();
  t = await runFrames(2, 16, t);
  assert.ok(enchantFx.level === 0 && !enchantFx.sheath.visible, 'her weapon taken off, its glow stays');
}
console.log('  ok  enchanting: a cube drawn and picked up, the smith\'s tab, +9 by its button, her weapon\'s glow by its level');

// the neon city's walls' dress is the preset's (gfx.js PRESETS dress): a quarter of a million triangles on Hope's main
// street, hidden on «Низкие», worn above it
{
  const { PRESETS } = await import('../client/gfx.js');
  const { HopeVillage } = await import('../client/hope-village.js');
  const town = { dress: [{ visible: true }, { visible: true }], q: null };
  HopeVillage.prototype.setQuality.call(town, PRESETS.low);
  assert.ok(town.dress.every(o => !o.visible), '«Низкие» draws the walls\' dress');
  for (const k of ['mid', 'high', 'ultra']) {
    HopeVillage.prototype.setQuality.call(town, PRESETS[k]);
    assert.ok(town.dress.every(o => o.visible), `«${PRESETS[k].name}» does not draw the walls' dress`);
  }
  console.log('  ok  the neon city\'s walls\' dress (its units, balconies, pipes, cables) by the preset: hidden on «Низкие», worn above it');
}

// the creatures' looks (client/monster-looks.js): a kind that has a model is drawn from it once it has come, in one
// piece; one that has none stays in plain shapes; the look is the graphics preset's (low-poly only on «Низкие»), no
// key changes it, and a creature is never missing when the preset changes
{
  const { useLook, lookNow } = await import('../client/monster-looks.js');
  const fs = await import('node:fs'), list = 'assets/models/mon/index.json';
  const low = fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, 'utf8')).low : [];
  // (further off than they would go for her: nobody fights here)
  const yeti = sim.monsters.add('yeti', h.x - 30, h.z, { home: { x: h.x - 30, z: h.z } }), wisp = sim.monsters.add('wispBlue', h.x - 30, h.z + 6, { home: { x: h.x - 30, z: h.z + 6 } });
  useLook(true); // («Низкие»)
  t = await runFrames(40, 16, t);
  const view = m => monsterViews.views.get(m.id);
  assert.equal(lookNow(), 'low', '«Низкие» does not draw the low-poly models');
  assert.ok(view(wisp) && (low.includes('wispBlue') ? view(wisp).whole && view(wisp).look === 'low' : !view(wisp).whole && view(wisp).look === 'box'), 'a kind with no model is not drawn from plain shapes, or one with a model not from it');
  if (low.includes('yeti')) {
    assert.ok(view(yeti).whole && view(yeti).look === 'low' && view(yeti).legs.length === 0, 'a kind with a model is not drawn from it');
    const tris = view(yeti).lean.children[0].getObjectByProperty('isMesh', true).geometry;
    assert.ok(tris.attributes.color && !tris.attributes.uv, 'the low-poly model has no colours in its corners, or a picture');
  }
  useLook(false); // (any other preset; the detailed look's picture is not read here, tools/lib/page.js says it has come: its models are built with nothing painted on them)
  t = await runFrames(20, 16, t);
  assert.ok(lookNow() === 'fine' && view(yeti) && view(wisp) && view(yeti).lean.children.length === 1, 'a preset above «Низкие» does not draw the detailed models, or a creature is missing');
  sim.monsters.loose = sim.monsters.loose.filter(m => m !== yeti && m !== wisp);
  console.log(`  ok  the creatures' looks: low-poly models (${low.length} kinds) only on «Низкие», detailed ones above, plain shapes only for a kind with none; nobody missing`);
}


// the look of a blow: her blade at a creature leaves a trail, throws sparks, shows the number, shakes the camera,
// stills the creatures a moment; all of it is gone soon after
const { fightFx, bladeFx } = game, yeti = sim.monsters.add('yeti', h.x, h.z + 2.5, { home: { x: h.x, z: h.z + 2.5 } });
sim.pet.it = null;
sim.loot.sum(); // (her pet's bond goes with it: the number of her blow is her blade's own)
yeti.dmg = 0;
cam.yaw = 0; // (the blade is aimed where the camera looks: at it)
input.pressed.add('Mouse0');
let sawTrail = false;
const struckBlade = sim.monsters.struck; // (the blows before: the taming's kill)
for (let i = 0; i < 40 && sim.monsters.struck === struckBlade; i++) (t = await runFrames(1, 16, t)), (sawTrail = sawTrail || bladeFx.trail.visible);
let sawStop = fightFx.stop > 0, shook = fightFx.trauma;
assert.ok(sim.monsters.struck === struckBlade + 1 && sawTrail, 'her blade did not land on the creature before her, or left no trail');
const still = camera.position.clone();
for (let i = 0; i < 6; i++) (t = await runFrames(1, 16, t)), (sawStop = sawStop || fightFx.stop > 0), (shook = Math.max(shook, fightFx.trauma));
assert.ok(fightFx.sparks.length >= 5 && fightFx.cloud.geometry.drawRange.count === fightFx.sparks.length, `${fightFx.sparks.length} sparks fly`);
assert.ok(fightFx.numbers.length === 1 && fightFx.numbers[0].text === '64' && fightFx.nums.mesh.visible && fightFx.nums.mesh.geometry.instanceCount === 2, 'the number of the blow is not on the screen');
assert.ok(sawStop && shook > 0 && camera.position.distanceTo(still) > 0, 'the blow did not still the creatures or shake the camera');
// (its sounds: asked for, though a page with nothing to play them with is silent; the sparks are of what glows)
assert.ok(game.sound.played.includes('swing') && game.sound.played.includes('cut'), `her swing and its blow are not heard: ${game.sound.played}`);
assert.ok(fightFx.cloud.visible && fightFx.cloud.parent === game.glow.root && game.glow.root.parent === scene && !game.glow.on, 'the sparks are not among the things that glow, or a page with no video card glows');
t = await runFrames(120, 16, t);
assert.ok(!fightFx.sparks.length && !fightFx.cloud.visible && !fightFx.numbers.length && fightFx.trauma === 0 && fightFx.stop === 0 && !bladeFx.trail.visible, 'two seconds on, the look of the blow is still there');
const killsWas = game.kills.n; // (the kills before: the taming's)
yeti.hp = 1;
sim.monsters.damage(yeti, 5, 'hero');
t = await runFrames(2, 16, t);
assert.ok(fightFx.rings.some(r => r.mesh.visible) && fightFx.sparks.length > 20, 'a creature fell and no ring widens where it stood');
console.log('  ok  the look of a blow: the trail, the sparks, the number, the shake and the stillness; a ring where a creature falls');

// the juice of a blow (client/juice-fx.js, kills.js): a star where her blow lands; the count of her kills; a heavy
// blow holds the whole picture a moment (the Sim steps on), throws the creature up (a ring where it leaves the ground
// and where it comes down); her plunge; the arrows' streaks; the player's choice turns the holding and the shaking off
{
  const { juice, kills, heroView } = game, killsEl = document.getElementById('kills');
  assert.ok(kills.n === killsWas + 1 && !killsEl.hidden && kills.num.textContent === String(killsWas + 1) && juice.stars.some(o => o.left > 0 || o.mesh.visible), `the kill is not counted (${kills.n}), or her blow left no star`);
  // (a star is never wider than a share of its way from the camera: a creature felled by the camera does not white the picture out)
  {
    const { JUICE } = await import('../client/juice-fx.js'), far = 1.5;
    juice.star(camera.position.x, camera.position.y, camera.position.z - far, JUICE.star.size.crit, JUICE.cyan);
    t = await runFrames(6, 16, t);
    const star = juice.stars.find(o => o.left > 0 && Math.abs(o.mesh.position.distanceTo(camera.position) - far) < 1);
    assert.ok(star && star.mesh.scale.x <= far * JUICE.star.most * 1.3 + 0.5 && star.mesh.scale.x < JUICE.star.size.crit / 2 && star.mesh.material.opacity <= JUICE.star.see, `a star ${far} m from the camera is ${star && star.mesh.scale.x.toFixed(2)} m across`);
  }
  t = await runFrames(40, 16, t);
  const wolf = sim.monsters.add('wolf', h.x, h.z + 3, { home: { x: h.x, z: h.z + 3 }, hp: 50 });
  wolf.dmg = 0;
  sim.monsters.afflict(wolf, 'stun', 600); // (it does not come at her: her calm is the assassin's below)
  t = await runFrames(2, 16, t);
  sim.monsters.damage(wolf, 5, 'hero', false, 'heavy');
  const tick = sim.tick, drawn = heroView.root.position.clone();
  input.held.add('KeyW');
  t = await runFrames(2, 16, t);
  assert.ok(juice.holding && sim.tick > tick && heroView.root.position.equals(drawn) && wolf.knock && wolf.knock.air && juice.rings.some(r => r.left > 0), 'a heavy blow did not hold the picture while the Sim stepped on, or did not throw the creature up');
  t = await runFrames(12, 16, t);
  assert.ok(!juice.holding && !heroView.root.position.equals(drawn), 'the picture is still held');
  input.held.delete('KeyW');
  let turned = 0;
  for (let i = 0; i < 90 && wolf.knock; i++) (t = await runFrames(1, 16, t)), (turned = Math.max(turned, -game.monsterViews.views.get(wolf.id).tumble));
  t = await runFrames(1, 16, t);
  assert.ok(!wolf.knock && wolf.down > 0 && juice.rings.some(r => r.left > 0) && turned > 2, `no ring where the creature came down, or it did not turn over as it flew (${turned.toFixed(2)} rad)`);
  juice.choose(false);
  const shook = fightFx.trauma;
  sim.monsters.damage(wolf, 5, 'hero', true, 'heavy');
  t = await runFrames(2, 16, t);
  assert.ok(!juice.holding && fightFx.trauma <= shook && fightFx.stop === 0 && localStorage.getItem('gtamidfable.jolt') === '0', 'turned off, the picture still holds or shakes');
  juice.choose(true);
  // her plunge: she jumps, strikes as she falls, and the ground round her is struck where she lands
  t = await runFrames(60, 16, t);
  input.pressed.add('Space');
  for (let i = 0; i < 60 && !(h.air && h.vy <= 0); i++) t = await runFrames(1, 16, t);
  input.pressed.add('Mouse0');
  let ribbon = false;
  for (let i = 0; i < 30 && !sim.events.some(e => e.kind === 'slam'); i++) (t = await runFrames(1, 16, t)), (ribbon = ribbon || juice.ribbon.mesh.visible);
  t = await runFrames(1, 16, t);
  assert.ok(sim.events.some(e => e.kind === 'slam') && ribbon && juice.rings.some(r => r.left > 0) && game.sound.played.includes('featSlam'), 'her plunge did not land, or left no ribbon, no ring, no sound');
  sim.monsters.loose = sim.monsters.loose.filter(m => m !== wolf);
  t = await runFrames(60, 16, t);
  console.log('  ok  the juice of a blow: a star, the count of her kills, the picture held at a heavy blow, the creature thrown and turning over, rings, her plunge; turned off, nothing holds or shakes');
}

// her level (client/progress-hud.js): her rank, her level and the bar of her experience; a spell her level has not
// opened shows the level it opens at and is not cast, she is told so; the developer's level (the Sim's own door here:
// nobody answers «is she the developer?»), every spell hers from then on (the scenes below cast them all)
{
  const { setLevel } = await import('../shared/progress.js'), { MAX_LEVEL } = await import('../shared/config/progress.js');
  setLevel(sim, 1);
  t = await runFrames(1, 16, t);
  assert.ok(sim.levels && text('lvlRank') === 'D' && text('lvlText') === 'Ур. 1' && /^0 \/ \d+$/.test(text('xpText')) && !text('spells').includes('Вихрь') && text('spells').startsWith('ПКМ Выпад'), `her level is not on the screen: «${text('lvlRank')} ${text('lvlText')} ${text('xpText')}», «${text('spells')}»`);
  input.pressed.add('KeyE');
  t = await runFrames(2, 16, t);
  assert.ok(!h.spell && hud.lines.some(l => l.text === '«Вихрь» откроется на уровне 3'), 'a spell her level has not opened was cast, or she was not told why not');
  setLevel(sim, MAX_LEVEL);
  t = await runFrames(1, 16, t);
  assert.ok(text('lvlRank') === 'S' && text('lvlText') === 'Ур. 100' && text('xpText') === 'макс.' && h.hp === sim.loot.hpMax && sim.loot.hpMax > 4 * 500, 'the developer\'s level 100 is not hers, or not on the screen');
  console.log('  ok  her level on the screen: rank, level, experience; a spell not opened yet is not cast; the developer\'s level');
}

// a level won and a rare thing out of a chest are moments on her, as a rare drop taken is, and winning is heard
{
  const { lootFx, juice, sound } = game, heard = () => ((sound.played.length = 0), 0); // (the last sounds are a short list that forgets: begun anew before each)
  let n = heard();
  sim.tell('lvlUp', { lvl: 7, rank: '', tier: '', spells: [] });
  t = await runFrames(2, 16, t);
  assert.ok(lootFx.call.life > 0 && lootFx.call.head.textContent === 'Новый уровень' && lootFx.call.name.textContent === '7' && lootFx.glow.tier === 4 && juice.rings.some(r => r.left > 0), 'a level won is no moment on her');
  assert.ok(sound.played.slice(n).includes('tamed') && sound.played.slice(n).includes('raise'), `a level won is not heard (${sound.played.slice(n)})`);
  const red = lootFx.count[4];
  n = heard();
  sim.tell('noobChest', { name: 'Забрало ужаса', tier: 4 });
  sim.tell('noobDone', { q: 'chest' });
  t = await runFrames(2, 16, t);
  assert.ok(lootFx.count[4] === red + 1 && lootFx.call.name.textContent === 'Забрало ужаса' && lootFx.call.head.textContent === 'Красная вещь', 'a red thing out of a chest has no moment');
  assert.ok(sound.played.slice(n).filter(k => k === 'tamed').length >= 2 && sound.played.slice(n).includes('raise'), `a chest opened or a lesson learnt is not heard (${sound.played.slice(n)})`);
  sim.tell('noobChest', { name: 'Стальной клинок', tier: 1 });
  t = await runFrames(2, 16, t);
  assert.ok(lootFx.call.name.textContent === 'Забрало ужаса', 'a common thing out of a chest is called as a rare one');
}
// the news: an empty record read is no news; her pet's levels are one line, the newest
{
  sim.tell('loaded', { things: 0, cards: 0, pet: '', lvl: 0 });
  for (const lvl of [2, 3, 4]) sim.tell('petLvl', { lvl });
  t = await runFrames(2, 16, t);
  const pets = hud.lines.filter(l => l.text.startsWith('Питомец: уровень'));
  assert.ok(!hud.lines.some(l => l.text.startsWith('Сохранение')) && pets.length === 1 && pets[0].text === 'Питомец: уровень 4', `the news: ${hud.lines.map(l => l.text).join(' | ')}`);
  sim.tell('loaded', { things: 2, cards: 1, pet: '', lvl: 0 });
  t = await runFrames(2, 16, t);
  assert.ok(hud.lines.some(l => l.text === 'Сохранение загружено: вещей 2, видов карт 1'), 'a record with things in it is read without a word');
}
// her spells and her dash: the keys reach the Sim; the screen shows her mana and what is not ready yet; the storm's
// trail goes round her; with no mana she is told so
const troll = sim.monsters.add('yeti', h.x, h.z + 5, { home: { x: h.x, z: h.z + 5 }, hp: 100 }), mpBar = document.getElementById('mpFill');
troll.dmg = 0;
sim.monsters.afflict(troll, 'stun', 600); // (thrown by the lunge, it would come back at her late: her calm is the assassin's below)
t = await runFrames(2, 16, t);
assert.ok(text('spells').startsWith('ПКМ Выпад  ·  E Вихрь  ·  R Натиск  ·  Q Рывок') && mpBar.style.width === '100.0%', `ready, her spells' line says «${text('spells')}»`);
input.pressed.add('Mouse2');
t = await runFrames(30, 16, t);
assert.ok(sim.monsters.hits.at(-1).kind === 'lunge' && h.cds.lunge > 0 && /^ПКМ Выпад \d/.test(text('spells')) && mpBar.style.width !== '100.0%', `the right button did not lunge: «${text('spells')}»`);
input.pressed.add('KeyE');
t = await runFrames(8, 16, t);
assert.ok(h.spell && h.spell.kind === 'storm' && bladeFx.trail.visible && /E Вихрь \d/.test(text('spells')), 'E did not raise the storm, or its trail is not seen');
t = await runFrames(100, 16, t);
assert.ok(!h.spell && !bladeFx.trail.visible, 'the storm does not end');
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

// the archer: the choice of a class makes her one (her other model is drawn, her spells' line is her own); her arrow,
// her trap, her rain and the line of her aim are drawn where the Sim has them; then she is the assassin
const { archerFx, heroView } = game, mark = sim.monsters.add('yeti', h.x, h.z + 9, { home: { x: h.x, z: h.z + 9 }, hp: 100 });
mark.dmg = 0;
sim.monsters.afflict(mark, 'stun', 600);
game.classPick.pick('archer');
t = await runFrames(3, 16, t);
assert.ok(h.cls === 'archer' && heroView.rig === heroView.wears('archer') && heroView.root.visible && !heroView.rigs.blade.root.visible, 'the choice did not make her the archer, or her model is still the blade\'s');
assert.ok(text('spells').startsWith('ПКМ Прицельный  ·  E Град  ·  R Пронзающая  ·  1 Капкан  ·  2 Отскок  ·  3 Колчан: огонь  ·  Q Рывок') && text('spells').endsWith('C Машина') && hud.lines.some(l => l.text === 'Герой: Лучник'), `the archer's line of spells says «${text('spells')}»`);
input.pressed.add('Mouse0');
let sawArrow = false;
const struckWas = sim.monsters.struck;
for (let i = 0; i < 60 && sim.monsters.struck === struckWas; i++) (t = await runFrames(1, 16, t)), (sawArrow = sawArrow || (!!archerFx.arrows[0] && archerFx.arrows[0].visible));
assert.ok(sawArrow && sim.monsters.hits.at(-1).kind === 'arrow' && !bladeFx.trail.visible, 'her arrow is not drawn, or did not hit, or her bow leaves a blade\'s trail');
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
game.classPick.pick('assassin');
t = await runFrames(3, 16, t);
assert.ok(h.cls === 'archer' && hud.lines.some(l => l.text.startsWith('Героя меняют вне боя')), 'she changed her class in a fight (the creature she shot is after her), or she was not told why not');
mark.gone = true; // (the fight is over: nobody is after her)
t = await runFrames(2, 16, t);
game.classPick.pick('assassin');
t = await runFrames(3, 16, t);
assert.ok(h.cls === 'assassin' && heroView.rig === heroView.rigs.assassin && heroView.root.visible && !heroView.rigs.archer.root.visible && !heroView.rigs.blade.root.visible, 'the choice did not make her the assassin, or her model is not the assassin\'s own');
h.mp = 100;
console.log('  ok  the archer: the choice changes her class and her model; her arrow, trap, rain and aim are drawn; her spells\' line is her own');

// the assassin: her spells' line is her own; her dagger leaves its own trail and a mark over the creature; unseen,
// she is drawn seen-through; the sign of the mark of death, the finisher's burst, the smoke's cloud and the shadow
// step's streak are drawn where the Sim has them, among the things that glow; C makes her the next class, the healer
{
  const { assassinFx } = game, glows = o => o.parent === game.glow.root, shown = list => list.some(o => o.visible);
  const prey = sim.monsters.add('yeti', h.x, h.z + 2.5, { home: { x: h.x, z: h.z + 2.5 }, hp: 100 });
  prey.dmg = 0;
  prey.yaw = Math.PI; // (it looks at her: its back is the far side)
  sim.monsters.afflict(prey, 'stun', 600);
  t = await runFrames(2, 16, t);
  assert.ok(text('spells').startsWith('ПКМ Шаг в тень  ·  E Расправа  ·  R Дым  ·  1 Невидимость  ·  2 Яд  ·  3 Метка смерти  ·  Q Рывок') && text('spells').endsWith('C Машина') && hud.lines.some(l => l.text === 'Герой: Ассасин'), `the assassin's line of spells says «${text('spells')}»`);
  const stab = async () => {
    const was = sim.monsters.struck;
    let saw = false;
    input.pressed.add('Mouse0');
    for (let i = 0; i < 40 && sim.monsters.struck === was; i++) (t = await runFrames(1, 16, t)), (saw = saw || shown(assassinFx.trails.map(o => o.mesh)));
    return saw && sim.monsters.struck > was && sim.monsters.hits.at(-1).kind === 'stab' && !bladeFx.trail.visible;
  };
  assert.ok(await stab(), 'her dagger did not land, or left no trail of its own, or left the blade\'s');
  const dagger = assassinFx.marks[0][0];
  assert.ok(prey.marks === 1 && dagger.visible && !assassinFx.marks[0][1].visible && Math.hypot(dagger.position.x - prey.x, dagger.position.z - prey.z) < 0.1 && dagger.position.y > prey.y + prey.h, 'the mark is not drawn over the creature she stabbed');
  assert.ok(text('foe').includes('метки 1/5') && ['swing', 'dagger'].every(s => game.sound.played.includes(s)) && assassinFx.trails.every(o => glows(o.mesh)) && glows(dagger), `the mark is not on the screen («${text('foe')}»), or her dagger is not heard: ${game.sound.played}`);
  // unseen: her model is seen-through until her next blow, a sure critical one
  const mats = heroView.rig.mats;
  input.pressed.add('Digit1');
  t = await runFrames(3, 16, t);
  assert.ok(h.unseen > 0 && mats.length && mats.every(m => m.transparent && m.opacity < 0.5) && text('spells').includes('НЕВИДИМА') && hud.lines.some(l => l.text.startsWith('Ты невидима')), 'the key 1 did not hide her, or she is drawn as ever');
  t = await runFrames(25, 16, t); // (her daggers are ready again)
  assert.ok((await stab()) && sim.monsters.hits.at(-1).crit && prey.marks === 2, 'her blow out of the shadow is not a critical one');
  for (let i = 0; i < 10 && game.juice.holding; i++) t = await runFrames(1, 16, t); // (a critical blow: the picture holds a moment, juice-fx.js)
  t = await runFrames(2, 16, t);
  assert.ok(h.unseen === 0 && mats.every(m => m.opacity === 1) && !text('spells').includes('НЕВИДИМА') && shown(assassinFx.bursts.map(b => b.s)), 'seen again, she is still drawn seen-through, or the blow out of the shadow has no burst');
  // the mark of death, then the finisher
  h.mp = 100;
  input.pressed.add('Digit3');
  t = await runFrames(3, 16, t);
  const sign = assassinFx.doom.sign;
  assert.ok(sim.assassin.doom && sign.visible && assassinFx.doom.ring.visible && Math.hypot(sign.position.x - prey.x, sign.position.z - prey.z) < 0.1 && sign.position.y > dagger.position.y && glows(sign), 'the key 3 laid no mark of death, or its sign is not over the creature');
  assert.ok(text('foe').includes('метка смерти') && hud.lines.some(l => l.text.startsWith('Метка смерти: Йети')) && game.sound.played.includes('deathMark'), `the mark of death is not on the screen: «${text('foe')}»`);
  input.pressed.add('KeyE');
  t = await runFrames(3, 16, t);
  assert.ok(sim.monsters.hits.at(-1).kind === 'finisher' && prey.marks === 0 && !dagger.visible && shown(assassinFx.bursts.map(b => b.s)) && shown(assassinFx.slashes) && game.sound.played.includes('finisher'), 'E did not spend the marks, or the finisher is not seen or heard');
  // the smoke at her feet, then the step behind the creature
  h.mp = 100;
  input.pressed.add('KeyR');
  t = await runFrames(3, 16, t);
  const cloud = assassinFx.smokes[0], smoke = sim.assassin.smokes[0];
  assert.ok(smoke && cloud.g.visible && cloud.ground.visible && Math.hypot(cloud.g.position.x - smoke.x, cloud.g.position.z - smoke.z) < 0.01 && glows(cloud.g) && cloud.paints[0].opacity > 0 && cloud.paints[0].alphaMap && game.sound.played.includes('smoke'), 'R threw no smoke bomb, or its cloud is not drawn where it hangs');
  input.pressed.add('Mouse2');
  t = await runFrames(3, 16, t);
  assert.ok(h.z > prey.z && shown(assassinFx.streaks.map(o => o.mesh)) && game.sound.played.includes('shadowStep'), 'the right button did not put her behind the creature, or the step leaves no streak');
  // all of it is gone when it is over in the Sim: the smoke, the mark of death (its blow is told)
  t = await runFrames(380, 16, t);
  assert.ok(!sim.assassin.smokes.length && !cloud.g.visible && !cloud.ground.visible && !sim.assassin.doom && !sign.visible && !shown(assassinFx.streaks.map(o => o.mesh)) && !shown(assassinFx.bursts.map(b => b.s)), 'the smoke, the sign of the mark of death or a burst stays in the picture');
  assert.ok(sim.monsters.hits.some(b => b.kind === 'doom') && hud.lines.some(l => l.text.startsWith('Метка смерти сработала')), 'the end of the mark of death is not told');
  prey.gone = true; // (the fight is over: nobody is after her)
  t = await runFrames(2, 16, t);
  game.classPick.pick('healer');
  t = await runFrames(3, 16, t);
  assert.ok(h.cls === 'healer' && heroView.rig === heroView.rigs.healer && heroView.root.visible && !heroView.rigs.assassin.root.visible, 'the choice did not make her the healer, or her model is not the healer\'s own');
  h.mp = 100;
  console.log('  ok  the assassin: her model, her daggers\' trail, the marks, seen-through while unseen, the mark of death, the finisher, the smoke, the shadow step');
}

// the healer: her spells' line is her own; her bolt is drawn as a lightning where the Sim has it and, landed, stands
// between her sceptre and the struck; a heal has its pillar and its number; the renewal's circle, the shield's
// bubble, the cleansing's wave, the sanctuary's seal, the light of the great heal and the wings of a raising are
// drawn where the Sim has them, among the things that glow, and are gone when they are over; C brings the blade back
{
  const { healerFx } = game, L = sim.healer, glows = o => o.parent === game.glow.root, shown = list => list.some(o => o.visible), heard = s => game.sound.played.includes(s);
  const by = (o, b, far = 0.01) => Math.hypot(o.position.x - b.x, o.position.z - b.z) < far, key = async code => (input.pressed.add(code), (h.mp = 100), (t = await runFrames(3, 16, t)));
  const prey = sim.monsters.add('yeti', h.x + Math.sin(cam.yaw) * 9, h.z + Math.cos(cam.yaw) * 9, { home: { x: h.x, z: h.z }, hp: 100 });
  prey.dmg = 0;
  sim.monsters.afflict(prey, 'stun', 600);
  t = await runFrames(2, 16, t);
  assert.ok(text('spells').startsWith('ПКМ Лечение  ·  E Исцеление  ·  R Обновление  ·  1 Щит  ·  2 Очищение  ·  3 Поднятие  ·  4 Святилище  ·  Q Рывок') && text('spells').endsWith('C Машина') && hud.lines.some(l => l.text === 'Герой: Хил'), `the healer's line of spells says «${text('spells')}»`);
  assert.ok(heroView.rig.grip, 'the healer\'s model holds no sceptre');
  // the bolt: a lightning in flight, its head where the Sim's bolt is; landed, it stands between her sceptre and the struck
  input.pressed.add('Mouse0');
  let sawBolt = false, sawStar = false;
  const was = sim.monsters.struck;
  for (let i = 0; i < 80 && sim.monsters.struck === was; i++) {
    t = await runFrames(1, 16, t);
    const b = L.bolts[0], pic = healerFx.bolts[0];
    sawStar = sawStar || shown(healerFx.stars.map(o => o.s));
    if (!b) continue;
    sawBolt = true;
    assert.ok(pic.head.visible && by(pic.head, b) && pic.zap.parts.every(o => o.visible) && pic.zap.parts.at(-1).position.distanceTo(pic.head.position) < 0.01, 'her bolt is not drawn where it flies, or its lightning does not end at it');
  }
  const hit = sim.monsters.hits.at(-1), arc = healerFx.arcs.find(a => a.left > 0 && a.zap.parts[0].visible), tip = new THREE.Vector3();
  assert.ok(sawBolt && hit.kind === 'bolt' && !bladeFx.trail.visible, 'her bolt did not fly, or did not land, or her sceptre leaves a blade\'s trail');
  assert.ok(heroView.held(new THREE.Vector3(), tip) && arc && arc.from.distanceTo(tip) < 0.5 && arc.to.distanceTo(new THREE.Vector3(hit.x, hit.y, hit.z)) < 0.01 && tip.y > heroView.y + 0.3, 'the lightning does not stand between her sceptre and the struck');
  assert.ok(shown(healerFx.bursts.map(b => b.s)) && sawStar && ['bolt', 'boltHit'].every(heard) && !game.sound.played.slice(-3).includes('swing'), `her bolt has no burst or no star at her sceptre, or is not heard, or sounds as a blade: ${game.sound.played}`);
  assert.ok([healerFx.bolts[0].head, arc.zap.parts[0], healerFx.bursts[0].s, healerFx.sparks.cloud, healerFx.renews[0].g, healerFx.wards[0].s].every(glows), 'her things are not among the things that glow');
  assert.ok([healerFx.haven.g, healerFx.waves[0].g].every(o => o.parent === scene), 'the seal and the wave, metres wide, are among the things that glow: they would whiten the picture');
  // (a thing of a pool is never culled, down to its last part: culled, it is not drawn in the frames of the heat, and its picture goes to the video card at the first cast)
  const culled = [];
  for (const o of healerFx.things) o.traverse(c => c.frustumCulled && culled.push(c.type));
  assert.ok(healerFx.things.length > 40 && !culled.length, `${culled.length} parts of her picture can be culled: ${culled.slice(0, 4)}`);
  // the quick heal: a pillar of light on her, and what it gave said over her
  Object.assign(h, { hp: 100, calm: -600 });
  await key('Mouse2');
  const pillar = healerFx.pillars.find(p => p.s.visible);
  assert.ok(h.hp > 150 && pillar && by(pillar.s, h, 0.5) && fightFx.numbers.some(n => n.text.startsWith('+') && n.kind === 'heal') && heard('heal'), 'the right button did not heal her, or the heal has no pillar, no number or no sound');
  // the renewal's circle under her, the shield's bubble about her
  await key('KeyR');
  assert.ok(L.renews.length === 1 && healerFx.renews[0].g.visible && by(healerFx.renews[0].g, h, 0.5) && text('spells').includes('обновление') && hud.lines.some(l => l.text.startsWith('Обновление на тебе')), 'R laid no renewal, or its circle is not under her');
  await key('Digit1');
  const bubble = healerFx.wards[0].s;
  assert.ok(L.wards.length === 1 && bubble.visible && by(bubble, h, 0.5) && bubble.position.y > heroView.y + 0.5 && bubble.material.opacity > 0.5 && text('spells').includes('ЩИТ') && heard('ward'), 'the key 1 laid no shield, or its bubble is not about her');
  const hpWas = h.hp;
  hurtHero(sim, 20);
  t = await runFrames(2, 16, t);
  assert.ok(h.hp >= hpWas && healerFx.wards[0].struck > 0, 'the shield did not take the blow, or does not show it');
  // the cleansing's wave, the sanctuary's seal
  await key('Digit2');
  assert.ok(shown(healerFx.waves.map(w => w.g)) && hud.lines.some(l => l.text.startsWith('Очищение')) && heard('purge'), 'the key 2 sent no wave');
  await key('Digit4');
  const seal = healerFx.haven.g;
  assert.ok(L.haven && seal.visible && by(seal, L.haven) && seal.scale.x > 3 && text('spells').includes('святилище') && heard('haven'), 'the key 4 laid no sanctuary, or its seal is not drawn where it lies');
  // the great heal: the circle under her and the light at her sceptre while she gathers it; then the pillar and the wings
  Object.assign(h, { hp: 100, calm: -600 });
  await key('KeyE');
  t = await runFrames(20, 16, t);
  assert.ok(h.spell && h.spell.kind === 'grace' && healerFx.gather.g.visible && healerFx.charge.visible && healerFx.charge.position.distanceTo(healerFx.tip) < 0.01 && heard('graceCast'), 'E did not begin the great heal, or its light is not seen');
  for (let i = 0; i < 120 && h.spell; i++) t = await runFrames(1, 16, t);
  assert.ok(!h.spell && h.hp > 300 && !healerFx.gather.g.visible && !healerFx.charge.visible && shown(healerFx.wings.map(w => w.s)) && healerFx.pillars.some(p => p.s.visible && p.h > 6) && heard('grace'), 'the great heal did not land, or has no pillar and no wings');
  // the raising: her fallen pet is up, under wings
  const p = (sim.pet.it = sim.pet.make('wolf', { x: h.x - 20, y: h.y, z: h.z, yaw: 0 })); // (out of her sanctuary: there it would not fall)
  sim.pet.grow(p);
  sim.pet.hurt(1e9);
  t = await runFrames(90, 16, t); // (the wings of the great heal are gone)
  assert.ok(p.down > 0 && !shown(healerFx.wings.map(w => w.s)), 'the pet of this test did not fall');
  await key('Digit3');
  assert.ok(p.down === 0 && shown(healerFx.wings.map(w => w.s)) && healerFx.pillars.some(q => q.s.visible && by(q.s, p, 0.5)) && hud.lines.some(l => l.text === 'Волк снова на ногах') && heard('raise'), 'the key 3 did not raise her pet, or the raising is not seen');
  sim.pet.it = null;
  sim.loot.sum();
  // all of it is gone when it is over in the Sim
  t = await runFrames(680, 16, t);
  const still = [...healerFx.zaps.flatMap(z => z.parts), ...healerFx.bolts.map(b => b.head), ...healerFx.bursts.map(b => b.s), ...healerFx.pillars.map(q => q.s), ...healerFx.wings.map(w => w.s), ...healerFx.renews.map(c => c.g), ...healerFx.wards.map(w => w.s), ...healerFx.waves.map(w => w.g), seal, healerFx.gather.g];
  assert.ok(!L.renews.length && !L.wards.length && !L.haven && !shown(still), 'a renewal, a shield, the sanctuary or a picture of theirs stays');
  prey.gone = true; // (the fight is over: nobody is after her)
  t = await runFrames(2, 16, t);
  game.classPick.pick('blade');
  t = await runFrames(3, 16, t);
  assert.ok(h.cls === 'blade' && heroView.rig === heroView.rigs.blade && heroView.root.visible && !heroView.rigs.healer.root.visible, 'the choice did not bring the blade back');
  h.mp = 100;
  console.log('  ok  the healer: her model and her sceptre, the bolt\'s lightning, the heal\'s pillar and number, the renewal, the shield, the cleansing, the sanctuary, the great heal, the raising');
}

// Лерони: she wears a copy of the blade's model with its katana hidden; her blade of light glows where her hand holds
// it, in the colour chosen on her card, and lights the ground under it; the right button carries her at the creature in
// her aim and strikes it; E sends the wave of the push (wide: it lies in the scene, not among what glows)
{
  const { kineticFx } = game, glows = o => o.parent === game.glow.root, heard = s => game.sound.played.includes(s);
  const key = async code => (input.pressed.add(code), (h.mp = 100), (t = await runFrames(3, 16, t)));
  const { setSaber, SABERS } = await import('../client/saber.js');
  game.classPick.pick('kinetic');
  t = await runFrames(3, 16, t);
  const R = heroView.rigs.kinetic, B = heroView.rigs.blade;
  assert.ok(h.cls === 'kinetic' && heroView.rig === R && R.root.visible && !B.root.visible && R.root !== B.root, 'the choice did not make her Лерони, or she wears the blade\'s own model, not a copy');
  assert.ok(R.grip && !R.grip.mesh.visible && B.grip.mesh.visible, 'Лерони holds a katana, or the blade lost hers');
  assert.ok(kineticFx.halo.visible && kineticFx.core.visible && glows(kineticFx.halo) && glows(kineticFx.core) && kineticFx.pool.visible && kineticFx.pool.parent === scene, 'her blade of light is not drawn, or does not glow, or throws no light on the ground');
  const tip = new THREE.Vector3();
  assert.ok(heroView.held(new THREE.Vector3(), tip) && kineticFx.halo.position.distanceTo(tip) < 0.5, 'her blade of light is not where her hand holds it');
  setSaber('blue');
  t = await runFrames(2, 16, t);
  const c = kineticFx.halo.material.color;
  assert.ok(c.b > c.g && c.b > c.r && kineticFx.pool.material.color.b > kineticFx.pool.material.color.g, 'her blade is not of the colour chosen');
  setSaber('green');
  assert.ok(Object.keys(SABERS)[0] === 'green' && [...game.classPick.cards.get('kinetic').children].find(e => e.className === 'sabers')?.children.length === Object.keys(SABERS).length, 'her card does not show the colours of her blade');
  // the surge: carried at a creature in her aim, the blow when she gets there
  const prey = sim.monsters.add('yeti', h.x + Math.sin(cam.yaw) * 9, h.z + Math.cos(cam.yaw) * 9, { home: { x: h.x, z: h.z }, hp: 100 });
  prey.dmg = 0;
  sim.monsters.afflict(prey, 'stun', 600);
  t = await runFrames(2, 16, t);
  assert.ok(text('spells').startsWith('ПКМ Бросок  ·  E Толчок  ·  Q Рывок'), `her spells' line is not her own: ${text('spells')}`);
  await key('Mouse2');
  for (let i = 0; i < 60 && !sim.monsters.hits.some(b => b.kind === 'surge'); i++) t = await runFrames(1, 16, t);
  assert.ok(sim.monsters.hits.some(b => b.kind === 'surge') && Math.hypot(prey.x - h.x, prey.z - h.z) < 4 && heard('dash'), 'the right button did not carry her to the creature and strike it, or it is not heard');
  // the push: the wave flies out before her, the creature is thrown
  for (let i = 0; i < 20 && game.juice.holding; i++) t = await runFrames(1, 16, t);
  await key('KeyE');
  for (let i = 0; i < 20 && game.juice.holding; i++) t = await runFrames(1, 16, t); // (a heavy blow: the picture holds a moment, then the wave flies)
  t = await runFrames(1, 16, t);
  assert.ok(sim.monsters.hits.at(-1).kind === 'push' && kineticFx.wave.mesh.visible && kineticFx.wave.mesh.parent === scene && heard('purge'), 'E did not push, or its wave is not seen or heard');
  t = await runFrames(60, 16, t);
  assert.ok(!kineticFx.wave.mesh.visible, 'the wave of the push stays');
  prey.gone = true; // (the fight is over: nobody is after her)
  t = await runFrames(2, 16, t);
  game.classPick.pick('blade');
  t = await runFrames(3, 16, t);
  assert.ok(h.cls === 'blade' && heroView.rig === B && B.root.visible && !R.root.visible && !kineticFx.halo.visible && !kineticFx.pool.visible, 'the choice did not bring the blade back, or the blade of light stays');
  h.mp = 100;
  console.log('  ok  Лерони: a copy of the blade\'s model with no katana, her blade of light in her colour where her hand holds it and its light on the ground, the surge, the push\'s wave');
}

// the choice of her class: the cards are on the screen while the game stands (its start, the pause), hers lit; a
// click on one asks the Sim and her model is the new class's at once, though no step is made; in a fight she is
// refused and told why
const { classPick } = game, cardsEl = document.getElementById('classes'), noteEl = document.getElementById('classNote'), click = cls => classPick.cards.get(cls).onclick({ stopPropagation() {} });
t = await runFrames(2, 16, t);
assert.ok(cardsEl.hidden, 'the cards of the classes are on the screen while she plays');
input.locked = false;
t = await runFrames(2, 16, t);
assert.ok(!cardsEl.hidden && cardsEl.children.length === Object.keys(CLASSES).length && classPick.cards.get('blade').className === 'on' && classPick.cards.get('archer').className === '', 'on the pause the cards are not shown, or hers is not lit');
const stood = sim.tick;
click('archer');
t = await runFrames(2, 16, t);
assert.ok(h.cls === 'archer' && sim.tick === stood && classPick.cards.get('archer').className === 'on' && classPick.cards.get('blade').className === '', 'a click on the archer\'s card did not make her the archer');
assert.ok(heroView.rig === heroView.wears('archer') && heroView.root.visible && heroView.rig.now === 'idle' && noteEl.textContent === '', 'chosen on the pause, her model is not the archer\'s standing');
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

// a creature's trick: while it is wound up, where it will fall is drawn and a growl is heard; a leap is drawn in the air
const leaper = sim.monsters.add('skeleton', h.x + 8, h.z, { home: { x: h.x + 8, z: h.z } });
leaper.featCd = 0;
t = await runFrames(3, 16, t);
const leapView = monsterViews.views.get(leaper.id);
assert.ok(leaper.feat >= 0 && leapView.warn && leapView.warn.ring.visible && !leapView.warn.lane.visible, 'the leap wound up is not drawn where it will fall');
assert.ok(game.sound.played.includes('featWarn'), 'the leap wound up is not heard');
let rose = 0;
for (let i = 0; i < 90 && (leaper.feat >= 0 || leaper.dash); i++) (t = await runFrames(1, 16, t)), (rose = Math.max(rose, leapView.root.position.y - leaper.y));
assert.ok(rose > 1 && !leapView.warn.ring.visible && game.sound.played.includes('featLeap'), `the leap rose ${rose.toFixed(1)} m in the picture, or its mark stays, or it is not heard`);
leaper.gone = true;
h.hp = sim.loot.hpMax;
t = await runFrames(2, 16, t);
console.log('  ok  a creature\'s trick: drawn where it will fall while wound up, heard, a leap drawn in the air');

// a leader's own moves (a boss of the day: shared/boss-moves.js): each is marked on the floor while it is wound up, the
// boss acts it with its whole body (squashed as it gathers itself, stretched in the air: client/boss-act.js), and dust
// is thrown up where it lands or runs (client/boss-fx.js). (A naga: a model in one piece. The yeti has bones: below.)
{
  const b = sim.monsters.add('naga', h.x + 9, h.z, { boss: true, moves: ['crash', 'rush', 'combo'], k: 1.6, home: { x: h.x, z: h.z, leash: 300 } });
  for (const [i, key] of b.moves.entries()) {
    Object.assign(b, { foe: 'hero', featCd: 0, slamCd: 999, cd: 999, turn: 1 + i });
    Object.assign(h, { hp: sim.loot.hpMax, safe: 0 });
    t = await runFrames(8, 16, t);
    const v = monsterViews.views.get(b.id);
    assert.ok(b.act === key && v.act && v.warn && (key === 'rush' ? v.warn.lane.visible : v.warn.ring.visible), `the boss's ${key} wound up is not marked on the floor (it does ${b.act})`);
    let low = 1, tall = 1, dust = 0;
    for (let n = 0; n < 500 && b.act; n++) {
      t = await runFrames(1, 16, t);
      h.hp = sim.loot.hpMax;
      low = Math.min(low, v.lean.scale.y / v.size);
      tall = Math.max(tall, v.lean.scale.y / v.size);
      dust = Math.max(dust, game.bossFx.puffs.filter(p => p.left > 0).length);
    }
    assert.ok(!b.act && low < 0.9 && (key === 'rush' || tall > 1.1) && dust > 3, `the boss's ${key}: it squashed to ${low.toFixed(2)}, stretched to ${tall.toFixed(2)}, ${dust} puffs of dust`);
  }
  b.gone = true;
  h.hp = sim.loot.hpMax;
  t = await runFrames(2, 16, t);
  console.log('  ok  a leader\'s own moves: a crash, a rush, a combo marked on the floor, acted with its whole body, dust where they land');
}
// a creature on bones (the yeti: client/monster-rig.js, its clips tools/blender/mixamo-rig.py): a boss yeti strikes with
// its arm and comes down on its fists, its whole body neither leaning nor squashed into the blow; the dust is still
// thrown up; and a kind with no clips beside it is drawn as it ever was (it leans back into its blow, whole)
{
  const b = sim.monsters.add('yeti', h.x + 3.4, h.z, { boss: true, moves: ['crash'], k: 1.6, home: { x: h.x, z: h.z, leash: 300 } });
  const orc = sim.monsters.add('naga', h.x - 1.9, h.z, { home: { x: h.x - 1.9, z: h.z } }); // (a kind in one piece)
  Object.assign(b, { foe: 'hero', featCd: 999, slamCd: 999, cd: 0 });
  Object.assign(orc, { foe: 'hero', featCd: 999, cd: 0 });
  Object.assign(h, { hp: sim.loot.hpMax, safe: 0 });
  for (let n = 0; n < 120 && (b.swing < 0 || orc.swing < 0); n++) (t = await runFrames(1, 16, t)), (h.hp = sim.loot.hpMax);
  const v = monsterViews.views.get(b.id), o = monsterViews.views.get(orc.id);
  assert.ok(b.swing >= 0 && orc.swing >= 0 && v && o, 'the yeti or the naga did not wind a blow up');
  assert.ok(v.rig && v.whole && v.model.getObjectByProperty('isSkinnedMesh', true) && !o.rig, 'the yeti is not drawn on bones, or the naga is');
  const hands = ['LeftHand', 'RightHand'].map(n => v.model.getObjectByName(n)), P = new THREE.Vector3(), where = () => hands.map(q => v.root.worldToLocal(q.getWorldPosition(P)).clone());
  let was = where(), swept = 0, lean = 0, squash = 0, back = 0, at = -1;
  for (let n = 0; n < 200 && (b.swing >= 0 || v.rig.busy); n++) {
    const winding = b.swing >= 0;
    t = await runFrames(1, 16, t);
    h.hp = sim.loot.hpMax;
    const now = where();
    swept = Math.max(swept, ...now.map((q, i) => q.distanceTo(was[i]) / 0.016));
    was = now;
    if (winding) (lean = Math.max(lean, Math.abs(v.lean.rotation.x), Math.abs(v.lean.rotation.y))), (squash = Math.max(squash, Math.abs(v.lean.scale.y / v.size - 1)));
    if (winding && b.swing < 0) at = v.rig.at;
    if (orc.swing >= 0) back = Math.min(back, o.lean.rotation.x);
  }
  const M = v.rig.marks.attack;
  assert.ok(at >= M.hit && at < M.hit + 0.05, `as the yeti's blow landed its clip was at ${at.toFixed(3)} s, the blow's mark is ${M.hit}`);
  assert.ok(swept > 6 * b.k && lean < 0.02 && squash < 0.02, `the yeti's blow: its hand went ${swept.toFixed(1)} m/s at most, its whole body leaned ${lean.toFixed(2)} rad and was squashed ${squash.toFixed(2)} in the wind-up`);
  assert.ok(back < -0.2 && o.whole && !o.lean.children[0].getObjectByProperty('isSkinnedMesh', true), `the naga beside it leaned ${back.toFixed(2)} rad into its blow: a kind with no clips is not drawn as before`);
  orc.gone = true;
  // its crash: the clip leaves the floor and lands by its marks, the picture rises, dust where it comes down
  Object.assign(h, { x: b.x - 9, hp: sim.loot.hpMax });
  Object.assign(b, { featCd: 0, cd: 999, turn: 1 });
  let rose = 0, dust = 0, flew = 0, seen = '';
  for (let n = 0; n < 60 && !b.act; n++) t = await runFrames(1, 16, t);
  for (let n = 0; n < 500 && (b.act || v.rig.busy); n++) {
    t = await runFrames(1, 16, t);
    h.hp = sim.loot.hpMax;
    if (b.dash) (flew = Math.max(flew, v.rig.at)), (seen = v.rig.now), (rose = Math.max(rose, v.root.position.y - b.y));
    dust = Math.max(dust, game.bossFx.puffs.filter(q => q.left > 0).length);
  }
  const C = v.rig.marks.crash;
  assert.ok(seen === 'crash' && flew > C.off && flew <= C.land + 1e-6 && rose > 2 && dust > 3, `the yeti's crash: in the air its clip was ${seen} at ${flew.toFixed(2)} s (off ${C.off}, land ${C.land}), it rose ${rose.toFixed(1)} m, ${dust} puffs of dust`);
  // dead, it falls by its own clip, not laid on its side
  sim.monsters.damage(b, 1e9, 'hero', false, 'slash');
  for (let n = 0; n < 40; n++) t = await runFrames(1, 16, t);
  assert.ok(b.dead > 0 ? v.rig.dies && Math.abs(v.lean.rotation.z) < 0.02 : true, 'the dead yeti is laid on its side over its own fall');
  b.gone = true;
  h.hp = sim.loot.hpMax;
  t = await runFrames(2, 16, t);
  console.log(`  ok  a creature on bones: the yeti's arm goes ${swept.toFixed(0)} m/s into its blow and is there as it lands, its crash by its clip's marks; the naga beside it leans whole, as before`);
}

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
t = await runFrames(300, 16, t);
assert.ok(!h.dead && text('dead') === '' && h.hp > 0, 'she did not rise');
console.log(`  ok  an invasion: ${monsterViews.views.size} creatures drawn, the leader ${boss.k.toFixed(1)} times its kind; she falls and rises`);

// the forest: on its road (the north road, where it runs deep in the forest land) the trees round her are drawn,
// the Sim's own; the haze comes near, leaves fall, the forest is heard; out of it all of that is gone
{
  const { WOOD } = await import('../client/trees.js');
  const { forest, trees } = game, W = sim.world, rd = W.roads.find(r => r.id === 'N'), deepAt = rd.pts.findIndex(p => W.forest.depth(p[0], p[1]) === 1) + 20, [fx, fz] = rd.pts[deepAt];
  sim.raid.next = Infinity;
  sim.monsters.packs = [];
  const openFar = scene.fog.far;
  assert.ok(forest.deep === 0 && forest.air.leaves.count === 1 && openFar > 600, 'the forest\'s mood is on in the city');
  Object.assign(h, { x: fx, z: fz, y: W.surfaceAt(fx, fz), vx: 0, vz: 0, inCar: false });
  t = await runFrames(600, 16, t);
  // (a block's trees are drawn a kind at a time: trees.js)
  const blocks = [...trees.blocks.values()], whole = blocks.filter(b => b.whole && b.kinds.every(k => k.trunks.visible)), drawn = whole.reduce((n, b) => n + b.kinds.reduce((m, k) => m + k.trunks.count, 0), 0);
  // places kept by the metre they are in; `has`: is one of them within a centimetre of (x, z)? (the picture keeps a place less finely than the Sim)
  const places = () => {
    const by = new Map(), key = (x, z) => Math.floor(x) * 100003 + Math.floor(z);
    return {
      add: (x, z) => void (by.get(key(x, z)) || by.set(key(x, z), []).get(key(x, z))).push([x, z]),
      has: (x, z) => [-1, 0, 1].some(a => [-1, 0, 1].some(b => (by.get(key(x + a, z + b)) || []).some(p => Math.hypot(p[0] - x, p[1] - z) < 0.01))),
    };
  };
  const cellsNear = (far, f) => {
    for (let ix = Math.floor((fx - far) / W.VC); ix <= Math.floor((fx + far) / W.VC); ix++) for (let iz = Math.floor((fz - far) / W.VC); iz <= Math.floor((fz + far) / W.VC); iz++) W.trees.cell(ix, iz).trees.forEach(f);
  };
  const real = places(), shown = places(), m4 = new THREE.Matrix4(), at = new THREE.Vector3();
  cellsNear(400, tr => real.add(tr.x, tr.z));
  let ghosts = 0, missing = 0;
  for (const b of whole)
    for (const k of b.kinds)
      for (let i = 0; i < k.trunks.count; i++) {
        k.trunks.getMatrixAt(i, m4);
        at.setFromMatrixPosition(m4);
        shown.add(at.x, at.z);
        if (!real.has(at.x, at.z)) ghosts++;
      }
  // (every tree of the Sim as near to the camera as whole trees are drawn is one of them: nothing she can run into is unseen)
  assert.ok(trees.nearR >= 60, `whole trees are drawn only ${trees.nearR} m from the camera`);
  cellsNear(trees.nearR + 10, tr => Math.hypot(tr.x - camera.position.x, tr.z - camera.position.z) < trees.nearR - 1 && !shown.has(tr.x, tr.z) && missing++);
  assert.ok(whole.length >= 3 && drawn > 1000 && ghosts === 0 && missing === 0, `${whole.length} blocks of trees are drawn whole round her, ${drawn} trunks, ${ghosts} of them not the Sim's, ${missing} of the Sim's near her not drawn`);
  const golds = b => b.trees.filter(tr => tr.kind === 'gold'), clusters = b => trees.clustersOf('gold', golds(b)); // (a forest's tree: its clusters of leaves, two more at the forest's edge)
  assert.ok(whole.every(b => b.kinds.some(k => k.kind === 'gold' && k.trunks.count > 200 && k.crowns.count === clusters(b) && k.crowns.count >= k.trunks.count * 3) && b.floor && b.floor.count > 200), 'a block near her has no crowns or no leaves on the ground');
  // a far tree is the near tree seen from afar, and one takes the other's place by the distance, a dot at a time:
  // every block in sight draws its far trees in one call (a crown and a stem each, every tree of it this near), a
  // block with its near things lets them come in before the near ones go out, another draws them whole
  const gold = trees.crowns.gold, farOf = b => b.far.visible && b.far.children.length === 1 && b.part.n === b.trees.length && b.part.im.count === Math.ceil(b.part.n * trees.shown(b)) * 2 && b.part.im;
  const farOnes = blocks.filter(b => b.far && b.far.visible && !b.whole && b.trees.length > 200);
  assert.ok(farOnes.length && blocks.length < 200, `${blocks.length} blocks are kept, none of them a far one`);
  assert.ok(whole.every(b => farOf(b) && farOf(b).material === trees.farNear && trees.shown(b) === 1) && farOnes.every(b => farOf(b) && farOf(b).material === trees.far && !(b.kinds || []).some(k => k.trunks.visible)),
    'a block in sight does not draw its far trees, or a far one lets them thin out with no near tree in their place');
  // (over the band the far tree comes in first, behind the near one, then the near one goes out before it)
  const F = trees.fade, from = F.near.value.x, band = 1 / F.near.value.y, first = 1 / F.farNear.value.y;
  assert.ok(F.farNear.value.x > 20 && first >= 5 && band >= 5 && Math.abs(F.farNear.value.x + first - from) < 1e-6 && from + band < trees.nearR && F.far.value.x < -1e8 && F.far.value.z === trees.farR && F.farNear.value.z === trees.farR && F.near.value.z > 1e8,
    `a far tree comes in from ${F.farNear.value.x} m over ${first} m, its near one goes out from ${from} m over ${band} m; whole trees are made within ${trees.nearR} m`);
  assert.ok(trees.shown({ near: trees.nearR }) === 1 && Math.abs(trees.shown({ near: 1e4 }) - trees.treesK) < 1e-9, 'a tree near her is left out of the far picture');
  // (a far crown's picture lies where the near crown is: as wide, from under its lowest cluster to over its highest)
  const C = gold.canon;
  assert.ok(C.wide > 0.8 && C.wide < 1.6 && C.down > 0.3 && C.down < 1.2 && C.up > 0.3 && C.up < 1.2, `a far crown reaches ${C.wide.toFixed(2)} of the near one's reach to its sides, ${C.down.toFixed(2)} under it, ${C.up.toFixed(2)} over it`);
  assert.ok(forest.deep > 0.98 && scene.fog.far < 260 && scene.fog.near < 20 && forest.air.leaves.count > 100, `deep in the forest: ${forest.deep.toFixed(2)}, the haze ends at ${scene.fog.far.toFixed(0)} m, ${forest.air.leaves.count} leaves fall`);
  assert.ok(game.sound.airs.forestAir > 0.98, 'the forest is not heard');
  const n = trees.built;
  t = await runFrames(120, 16, t);
  assert.equal(trees.built, n, 'standing still, the forest goes on being built');
  // the lowest graphics keep the old picture: a block's trees whole near her and no far thing with them, a stem and
  // a blob further, nothing thinning out by its distance; and back
  const quality = { vegR: trees.farR, fog: trees.nearR / WOOD.near, trees: trees.treesK };
  trees.setQuality({ ...quality, plainTrees: true });
  t = await runFrames(600, 16, t);
  const plain = [...trees.blocks.values()], near = plain.filter(b => b.whole);
  assert.ok(near.length >= 3 && near.every(b => !b.far.visible && !b.part && b.kinds.some(k => k.kind === 'gold' && k.crowns.count === clusters(b) && k.crowns.count >= k.trunks.count * 3)), 'the plain picture: a block near her is not whole, or its far trees are drawn with it');
  assert.ok(plain.some(b => !b.whole && b.far.visible && b.far.children.length === 1 && b.far.children[0].geometry === trees.blob) && F.near.value.x > 1e8 && F.near.value.z > 1e8, 'the plain picture: no far block is stems and blobs, or something thins out by its distance');
  trees.setQuality(quality);
  t = await runFrames(600, 16, t);
  assert.ok([...trees.blocks.values()].filter(b => b.whole).length >= 3 && [...trees.blocks.values()].filter(b => b.whole).every(farOf) && F.near.value.x === from, 'back from the plain picture a block near her has no far trees');
  // back in the city: the haze as it was, no leaf, no sound of the forest, and the far blocks given back
  Object.assign(h, { x: W.spawn.x, z: W.spawn.z, y: 0.25 });
  t = await runFrames(600, 16, t);
  assert.ok(forest.deep < 0.01 && Math.abs(scene.fog.far - openFar) < 30 && forest.air.leaves.count === 1 && game.sound.airs.forestAir < 0.01, `back in the city the forest's mood is ${forest.deep.toFixed(3)}, the haze ends at ${scene.fog.far.toFixed(0)} m`);
  assert.ok(![...trees.blocks.values()].some(b => (b.kinds || b.far || b.floor) && b.trees.some(tr => tr.kind === 'gold')), 'the forest\'s trees are still kept in the city');
  // the city's own trees are trees like the forest's: tall, drawn by the same view, and by nothing else
  const town = [...trees.blocks.values()].filter(b => b.whole), kinds = new Set(town.flatMap(b => b.kinds.map(k => k.kind)));
  const street = town.flatMap(b => b.trees);
  assert.ok(town.length >= 2 && street.length > 30 && kinds.has('oak') && !kinds.has('gold'), `${town.length} blocks of the city's trees are drawn whole: ${street.length} trees, ${[...kinds].join(', ')}`);
  assert.ok(street.every(tr => tr.h >= 12) && town.every(b => b.kinds.every(k => !k.crowns || k.crowns.count >= k.trunks.count)), 'a tree of the city is short, or has no crown');
  assert.ok(!W.urb.some(o => o.t === 'tree' && o.k !== 'cactus') && !W.vegCell(0, 20).objs.some(o => o.k === 'oak' || o.k === 'pine' || o.k === 'birch'), 'a tree is still left to the map\'s own drawers');
  console.log(`  ok  the forest: ${drawn} trunks drawn whole round her on its road, all of them the Sim's; the haze near, leaves falling, heard; gone in the city, where ${street.length} tall trees of its own are drawn`);
}

// the pictures of the blade's and the archer's blows sit on their models: the katana's ribbon runs where her hand
// holds the katana, a cut lets a wave go before her, the storm turns a whirl round her, the lunge and the phantom
// rush leave a streak and after-images; the archer's arrow grows out of her bow and never lies behind her, the
// light of the aimed shot is at the hand that holds her bow, the piercing arrow is a lance and leaves a beam; her
// heavy swing, her jump and her quiver's element are heard; a recording's silence is cut and its loudness evened
{
  const { setClass } = await import('../shared/classes.js'), { fit, SOUND } = await import('../client/sound.js');
  const { archerFx } = game, W = sim.world, tip = new THREE.Vector3(), pommel = new THREE.Vector3(), hand = new THREE.Vector3(), X = A.x + 30, Z = A.z;
  const glows = o => o.parent === game.glow.root, heard = name => game.sound.played.includes(name);
  const place = cls => {
    if (h.cls !== cls) setClass(sim, cls);
    Object.assign(h, { x: X, z: Z, y: W.surfaceAt(X, Z), vx: 0, vz: 0, vy: 0, air: false, inCar: false, yaw: 0, hp: sim.loot.hpMax, dead: 0, mp: 100, swing: -1, swingCd: 0, spell: null, rush: null, combo: 0, chainT: 99, dashCd: 0, unseen: 0, quiver: 0 });
    for (const k in h.cds) h.cds[k] = 0;
    cam.yaw = 0;
  };
  const foe = dz => {
    const m = sim.monsters.add('yeti', X, Z + dz, { home: { x: X, z: Z + dz }, hp: 100 });
    m.dmg = 0;
    sim.monsters.afflict(m, 'stun', 600);
    return m;
  };
  sim.raid.next = Infinity;
  sim.monsters.packs = [];
  sim.monsters.loose = [];
  place('blade');
  const dummy = foe(2.5);
  t = await runFrames(4, 16, t);
  // a cut: the ribbon's newest piece lies along her katana, a little past its tip; the wave is let go where she stands
  input.pressed.add('Mouse0');
  let onBlade = 0, pieces = 0, wave = null, burst = false; // (the burst lives a fifth of a second: it is looked for while the swing goes on, not after it)
  for (let i = 0; i < 40 && !(h.swing < 0 && pieces); i++) {
    t = await runFrames(1, 16, t);
    const piece = bladeFx.ribbon.list[0];
    if (h.swing >= 0 && piece && piece.age < 0.02 && heroView.held(pommel, tip)) (pieces++, (onBlade = Math.max(onBlade, Math.hypot(piece.bx - tip.x, piece.by - tip.y, piece.bz - tip.z))));
    wave = wave || bladeFx.waves.find(w => w.mesh.visible);
    burst = burst || bladeFx.hits.some(o => o.s.visible);
  }
  assert.ok(pieces >= 5 && onBlade < 0.5 && glows(bladeFx.trail), `the ribbon of her cut has ${pieces} pieces, ${onBlade.toFixed(2)} m from her katana's tip at the most`);
  assert.ok(wave && glows(wave.mesh) && Math.hypot(wave.mesh.position.x - h.x, wave.mesh.position.z - h.z) < 0.3 && Math.abs(wave.mesh.rotation.y - h.yaw) < 0.01 && burst, 'her cut let no wave go before her, or its blow threw no burst');
  // the third cut of a chain is the heavy one: its own swing is heard
  Object.assign(h, { swing: -1, swingCd: 0, combo: 1, chainT: 0.3 });
  input.pressed.add('Mouse0');
  t = await runFrames(3, 16, t);
  assert.ok(h.combo === 2 && heard('swingHeavy'), `the heavy cut's swing is not heard: ${game.sound.played}`);
  t = await runFrames(60, 16, t);
  input.pressed.add('KeyE');
  t = await runFrames(10, 16, t);
  assert.ok(h.spell && h.spell.kind === 'storm' && bladeFx.whirl.visible && glows(bladeFx.whirl) && Math.hypot(bladeFx.whirl.position.x - h.x, bladeFx.whirl.position.z - h.z) < 0.3 && bladeFx.whirl.material.opacity > 0, 'the storm turns no whirl round her');
  t = await runFrames(100, 16, t);
  assert.ok(!bladeFx.whirl.visible, 'the storm over, its whirl is still there');
  place('blade');
  input.pressed.add('Mouse2');
  t = await runFrames(6, 16, t);
  assert.ok(h.z > Z + 1 && bladeFx.streaks.list.some(s => s.mesh.visible && glows(s.mesh)) && bladeFx.ghosts.some(g => g.body.visible && glows(g.body) && g.body.position.z < h.z), 'the lunge leaves no streak, or no after-image behind her');
  t = await runFrames(60, 16, t);
  place('blade');
  input.pressed.add('KeyR');
  let ghosts = 0, cuts = false;
  for (let i = 0; i < 20; i++) (t = await runFrames(1, 16, t)), (ghosts = Math.max(ghosts, bladeFx.ghosts.filter(g => g.body.visible).length)), (cuts = cuts || bladeFx.cuts.some(c => c.s.visible));
  assert.ok(sim.monsters.hits.at(-1).kind === 'phantom' && ghosts >= 1 && cuts, `the phantom rush left ${ghosts} after-images, or no slash across the struck`);
  t = await runFrames(90, 16, t);
  place('blade');
  input.pressed.add('Space');
  t = await runFrames(3, 16, t);
  assert.ok(h.air && heard('jump'), `her jump is not heard: ${game.sound.played}`);
  t = await runFrames(90, 16, t);
  assert.ok(![...bladeFx.things, bladeFx.trail].some(o => o.visible), 'a second and a half on, something of the blade\'s picture is still drawn');

  // the archer
  dummy.gone = true;
  place('archer');
  const mark = foe(24);
  t = await runFrames(4, 16, t);
  input.pressed.add('Mouse0');
  let behind = 0, seen = 0;
  for (let i = 0; i < 60 && !(seen && !sim.archer.arrows.length); i++) {
    t = await runFrames(1, 16, t);
    const a = sim.archer.arrows[0], pic = archerFx.arrows[0].children[0];
    if (a && archerFx.arrows[0].visible) (seen++, (behind = Math.max(behind, h.z - (a.z - pic.scale.z))));
  }
  assert.ok(seen >= 3 && behind <= 0, `her arrow's picture was drawn in ${seen} frames, ${behind.toFixed(2)} m of it behind her`);
  input.pressed.add('Mouse2');
  t = await runFrames(30, 16, t);
  assert.ok(h.spell && h.spell.kind === 'aimed' && archerFx.charge.visible && heroView.held(pommel, tip, hand), 'the aimed shot is not being drawn, or her model holds no bow');
  assert.ok(archerFx.charge.position.distanceTo(hand) < 0.05 && hand.z - h.z > 0.3 && hand.y - h.y > 1 && hand.y - h.y < 1.8, `the light of the aimed shot is not at her bow: ${archerFx.charge.position.toArray().map(v => v.toFixed(2))}, her hand ${hand.toArray().map(v => v.toFixed(2))}`);
  t = await runFrames(150, 16, t);
  h.mp = 100;
  input.pressed.add('KeyR');
  t = await runFrames(6, 16, t);
  const lance = sim.archer.arrows.find(a => a.kind === 'pierce'), drawn = archerFx.arrows[sim.archer.arrows.indexOf(lance)];
  assert.ok(lance && drawn.visible && drawn.children[0].geometry === archerFx.shapes.lance && archerFx.streaks.list.some(s => s.mesh.visible && glows(s.mesh) && Math.abs(s.to.z - lance.z) < 0.01), 'the piercing arrow is no lance, or leaves no beam along its way');
  input.pressed.add('Digit3');
  t = await runFrames(2, 16, t);
  assert.ok(heard('quiverIce') && !heard('quiver'), `her quiver's ice is not heard: ${game.sound.played}`);
  mark.gone = true;
  t = await runFrames(120, 16, t);
  assert.ok(!archerFx.arrows.some(g => g.visible) && !archerFx.streaks.list.some(s => s.mesh.visible), 'two seconds on, an arrow or its beam is still drawn');

  // a recording: half a second of silence, then a quiet sound: it is played from where the sound begins, and louder
  const clip = data => ({ sampleRate: 1000, getChannelData: () => Float32Array.from(data) });
  const late = fit(clip([...Array(500).fill(0), ...Array(200).fill(0.1)])), faint = fit(clip(Array(300).fill(1e-4))), none = fit(clip(Array(300).fill(0)));
  assert.ok(Math.abs(late.from - (0.5 - SOUND.fit.lead)) < 0.002 && Math.abs(late.gain - SOUND.fit.peak / 0.1) < 1e-6, `a late quiet recording is played from ${late.from} s, ${late.gain} times louder`);
  assert.ok(faint.gain === SOUND.fit.most && faint.from === 0 && none.gain === 1 && none.from === 0, 'a recording of nothing is made a hiss');
  console.log('  ok  the blade\'s and the archer\'s pictures on their models: the katana\'s ribbon, the wave, the whirl, the streaks and after-images; the arrow out of her bow, the light at it, the lance; their sounds, cut and evened');
}

// her second jump is drawn as a somersault: one whole turn about her middle, over before she lands; a plain jump has none
// the map of the world (M): M lets the mouse go to the map and the game runs on under it; it opens on her; it marks
// what the Sim has (the packs that stand, an invasion, her pet, the police, the car she left); a drag moves it under
// the cursor 1:1; the wheel zooms smoothly to the point under the cursor, between the nearest and the farthest of
// MAP.zoom; it is never dragged off the world; a pack's mark under the cursor gives a card with its camp's and its
// creatures' names; M again takes the mouse back for the game, Esc pauses it
{
  const { worldMap } = game, el = document.getElementById('map'), start = document.getElementById('start');
  const { toScreen, fromScreen, marksOf, MAP } = await import('../client/world-map.js'), { homeKey } = await import('../client/map-cards.js');
  const near = (a, b, e = 0.5) => Math.abs(a[0] - b[0]) < e && Math.abs(a[1] - b[1]) < e;
  input.locked = true;
  t = await runFrames(2, 16, t);
  assert.ok(el.hidden && !worldMap.open, 'the map is on the screen before M');
  // (the browser's pointer lock, as the page asks it: let go, taken back)
  let exits = 0, asks = 0;
  document.exitPointerLock = () => void exits++;
  canvas.requestPointerLock = () => void asks++;
  input.toggleMap();
  input.locked = false; // (what the browser says next: the pointer is free)
  const tick0 = sim.tick;
  t = await runFrames(2, 16, t);
  const h = sim.hero, M = worldMap.marks, of = k => M.filter(m => m.k === k), [mx, my] = toScreen(worldMap.view, h.x, h.z);
  assert.ok(exits === 1 && input.map && input.onMap && input.playing && sim.tick > tick0 && start.hidden, 'M did not let the mouse go to the map, or the game stands under it');
  assert.ok(!el.hidden && worldMap.open && worldMap.world, 'M did not open the map, or the world was not painted');
  assert.ok(M[0].k === 'her' && M[0].x === h.x && M[0].z === h.z && Math.abs(mx - worldMap.view.w / 2) < 1e-9 && Math.abs(my - worldMap.view.h / 2) < 1e-9, 'she is not in the middle of the map');
  // (the packs were taken away by the scenes before: two are put back, one standing, one fallen and waiting)
  const packs = sim.monsters.packs, stands = { x: h.x + 60, z: h.z, tier: 'C', kind: 'orc', lv: 12, wait: 0, members: [sim.monsters.make('orc', h.x + 60, h.z), sim.monsters.make('orc', h.x + 61, h.z)] }, waits = { x: h.x - 200, z: h.z, tier: 'A', wait: 30, members: [] };
  stands.members[1].dead = 1;
  sim.monsters.packs = [stands, waits];
  t = await runFrames(1, 16, t);
  const marked = worldMap.marks.filter(m => m.k === 'pack');
  assert.ok(marked.length === 1 && marked[0].x === stands.x && marked[0].tier === 'C' && marked[0].alive === 1 && marked[0].size === 2, `the packs are marked wrong: ${JSON.stringify(marked)}`);
  assert.ok(of('car').length === (h.inCar ? 0 : 1) && of('cop').length === sim.police.cars.length && of('pet').length === (sim.pet.it && !sim.pet.it.riding ? 1 : 0), 'her car, the police or her pet is not marked as the Sim has them');
  // an invasion: its leader and its creatures
  const boss = sim.monsters.add('orc', h.x + 300, h.z, { raid: true }), mob = [sim.monsters.add('wolf', h.x + 310, h.z, { raid: true })], was = sim.raid.on;
  sim.raid.on = { city: 'Мид-Сити', boss, mob, left: 60 };
  const raid = marksOf(sim); // (read at once: a step of the Sim would judge this made-up invasion)
  assert.ok(raid.filter(m => m.k === 'boss').length === 1 && raid.find(m => m.k === 'boss').x === boss.x && raid.filter(m => m.k === 'mob').length === 1, 'an invasion is not marked');
  sim.raid.on = was;
  boss.gone = mob[0].gone = true;
  // a drag: the world's point under the cursor follows it, 1:1; and no blow of hers comes of the click
  const v0 = { ...worldMap.view }, grabbed = fromScreen(v0, 300, 250);
  worldMap.press(300, 250);
  worldMap.move(420, 330);
  t = await runFrames(1, 16, t);
  assert.ok(near(toScreen(worldMap.view, ...grabbed), [420, 330], 1e-6) && Math.abs(worldMap.view.cx - (v0.cx - 120 / v0.s)) < 1e-6 && Math.abs(worldMap.view.cz - (v0.cz - 80 / v0.s)) < 1e-6, 'a drag did not move the map with the cursor');
  worldMap.release();
  assert.ok(!input.pressed.has('Mouse0') && !worldMap.follow, 'the map\'s click is a blow of hers, or the dragged map still follows her');
  // the wheel at a point: nearer, eased over some frames (not at once), and that point stays under the cursor
  const s0 = worldMap.view.s, at = fromScreen(worldMap.view, 600, 200);
  worldMap.wheel(-300, 600, 200);
  t = await runFrames(1, 16, t);
  const s1 = worldMap.view.s;
  assert.ok(s1 > s0 * 1.05 && s1 < s0 * MAP.wheel ** 3 * 0.9 && near(toScreen(worldMap.view, ...at), [600, 200], 1e-6), `the wheel's first frame: ${s0} → ${s1} px a metre, the point under the cursor at ${toScreen(worldMap.view, ...at)}`);
  t = await runFrames(25, 16, t);
  assert.ok(Math.abs(worldMap.view.s / s0 - MAP.wheel ** 3) < 1e-9 && near(toScreen(worldMap.view, ...at), [600, 200], 1e-6), `three notches of the wheel took the map ${worldMap.view.s / s0} times nearer, or the point under the cursor left it`);
  // no nearer than the nearest step, no further than the farthest; + and − by the steps
  for (let i = 0; i < 9; i++) worldMap.wheel(-300, 400, 300);
  t = await runFrames(40, 16, t);
  assert.ok(Math.abs(worldMap.span - MAP.zoom[0]) < 1e-6, `the wheel took the map nearer than its nearest: ${worldMap.span} m across`);
  worldMap.zoom(+1);
  t = await runFrames(40, 16, t);
  assert.ok(Math.abs(worldMap.span - MAP.zoom[1]) < 1e-6, `+/− did not step to the next zoom: ${worldMap.span} m across`);
  for (let i = 0; i < 9; i++) worldMap.wheel(+300, 400, 300);
  t = await runFrames(40, 16, t);
  assert.ok(Math.abs(worldMap.span - MAP.zoom[MAP.zoom.length - 1]) < 1e-6, `the wheel took the map further than its farthest: ${worldMap.span} m across`);
  // dragged far off: the middle of the view stays over the world (the picture leaves it by half a screen at most)
  worldMap.press(400, 300);
  worldMap.move(400 + 1e6, 300 - 1e6);
  t = await runFrames(1, 16, t);
  worldMap.release();
  assert.ok(worldMap.view.cx === worldMap.bounds.x0 && worldMap.view.cz === worldMap.bounds.z1, `the map was dragged off the world: its middle at ${worldMap.view.cx}, ${worldMap.view.cz}`);
  // Space (or the middle button): back on her, near
  worldMap.home();
  for (let i = 0; i < MAP.zoom.length; i++) worldMap.zoom(-1);
  t = await runFrames(40, 16, t);
  const [hx, hy] = toScreen(worldMap.view, h.x, h.z);
  assert.ok(worldMap.follow && near([hx, hy], [worldMap.view.w / 2, worldMap.view.h / 2], 1e-6) && Math.abs(worldMap.span - MAP.zoom[0]) < 1e-6, 'Space did not bring the map back to her');
  // the cursor over the pack's mark: its card names its camp (a kit at its home: on the island an orc camp stands
  // there, tools/headless/map-shots.mjs; this old map has none, so one is said to stand there), its creatures and
  // their level, how many are alive; off every mark, no card
  worldMap.camps.set(homeKey(stands.x, stands.z), 'orc-camp');
  t = await runFrames(1, 16, t);
  const [px, py] = toScreen(worldMap.view, stands.x, stands.z);
  worldMap.move(px + 6, py - 5);
  t = await runFrames(1, 16, t);
  const card = worldMap.card, alive = stands.members.filter(m => !m.dead && !m.gone).length;
  assert.ok(worldMap.hot && worldMap.hot.k === 'pack' && card && card.title === 'Лагерь орков' && card.lines.includes('Орк · ур. 12') && card.lines.includes(`живых: ${alive} из ${stands.members.length}`), `the card of the pack under the cursor: ${JSON.stringify(card)}`);
  worldMap.move(px + 6, py + 40);
  t = await runFrames(1, 16, t);
  assert.ok(!worldMap.card || worldMap.hot.k !== 'pack', 'a card stays with the cursor off the pack');
  worldMap.camps.delete(homeKey(stands.x, stands.z));
  sim.monsters.packs = packs;
  // the farm zone's tools on the map (client/map-zone.js): with none chosen the map is dragged as above; with the brush
  // a stroke paints the zone and the map stays where it is; it is kept under this map's name (the auto-battle's part,
  // on the island's page: tools/island-page-test.js)
  {
    const { farm } = game, { ZONE } = await import('../client/map-zone.js');
    worldMap.home();
    t = await runFrames(2, 16, t);
    const v0 = { ...worldMap.view };
    assert.ok(worldMap.zone === farm && !farm.tool && !farm.bar.hidden && !farm.stamps.length, 'the map has no farm zone\'s bar, or a zone before any was painted');
    farm.pick('brush');
    worldMap.press(300, 250);
    worldMap.move(380, 300);
    t = await runFrames(1, 16, t);
    worldMap.release();
    t = await runFrames(1, 16, t);
    const [x0, z0] = fromScreen(v0, 300, 250), [x1, z1] = fromScreen(v0, 380, 300), kept = JSON.parse(localStorage.getItem(ZONE.key + 'world'));
    assert.ok(farm.stamps.length >= 3 && Math.hypot(farm.stamps[0].x - x0, farm.stamps[0].z - z0) < 2 && Math.hypot(farm.stamps.at(-1).x - x1, farm.stamps.at(-1).z - z1) < farm.stamps.at(-1).r, `a stroke of the brush laid ${farm.stamps.length} rounds, not from where it began to where it ended`);
    assert.ok(worldMap.follow && worldMap.view.cx === v0.cx && worldMap.view.cz === v0.cz && !input.pressed.size, 'the brush\'s stroke dragged the map, or was a key of hers');
    assert.ok(kept.length === farm.stamps.length && kept[0][0] === farm.stamps[0].x && worldMap.el.style.cursor === 'crosshair', 'the zone painted is not kept, or the cursor is not the brush\'s');
    farm.clear();
    farm.pick('brush'); // (let go: the map is dragged again)
    assert.ok(!farm.stamps.length && !farm.tool && localStorage.getItem(ZONE.key + 'world') === '[]', '«Стереть всё» left a zone');
  }
  // M again: the mouse is asked back for the game at once (a key may ask for it), and meanwhile the game is played on
  input.toggleMap();
  assert.ok(asks === 1 && !input.map && input.back && input.playing, 'M did not ask the mouse back for the game');
  input.locked = true; // (the browser gives it)
  t = await runFrames(1, 16, t);
  assert.ok(el.hidden && !worldMap.open && !input.back && input.playing && start.hidden, 'M again did not shut the map and give the mouse back to the game');
  // Esc with the map open: the map shuts and the game stands (as when the mouse is let go)
  input.toggleMap();
  input.locked = false;
  t = await runFrames(1, 16, t);
  input.shutMap(false); // (what Esc does)
  const tick1 = sim.tick;
  t = await runFrames(2, 16, t);
  assert.ok(el.hidden && !input.playing && sim.tick === tick1 && !start.hidden, 'Esc on the map did not pause the game');
  input.locked = true;
  console.log(`  ok  the map of the world (M): the mouse is the map's and the game runs on; she in its middle, the packs that stand, an invasion, the car, the pet and the police as the Sim has them; a drag, the wheel to the cursor, the steps, the bounds; the card of a camp; M gives the mouse back, Esc pauses`);
}

// the island's pictures for the map (client/map-paint.js IslePictures), on a small island made up here (the real one is
// built by tools/island-page-test.js): its base is painted first, a step at a time, and whole before the map is first
// shown; a view near asks only for its own level's pictures, the one under the screen's middle first, and lays the
// base meanwhile, then its own alone; a level magnifies its pictures on the screen at most `over` times (but the
// finest); the cache lets the least lately seen go, never one in view; every layer and every kind of thing is painted
{
  const { IslePictures, PAINT } = await import('../client/map-paint.js'), { MAP } = await import('../client/world-map.js');
  const P = PAINT.isle, E = 2000, thing = (kind, x, z, q = 0) => ({ kind, x, z, q, s: 1, yaw: 0.3 });
  const W = {
    edge: E, island: {},
    biomeW: x => ({ forest: x > 0 ? 0.8 : 0, fields: x > 0 ? 0.2 : 0.7, coast: x > 0 ? 0 : 0.3 }),
    heightAt: (x, z) => 10 + 5 * Math.sin(x / 100) * Math.cos(z / 80),
    waterAt: (x, z) => (z > 1500 ? 14 : -Infinity),
    roads: [{ w: 10, kind: 'tract', pts: [[-1900, 0], [0, 50], [1900, 0]], deck: [0, 1, 0] }, { w: 4.5, kind: 'rail', rail: true, pts: [[-1900, 300], [1900, 320]], deck: [0, 0] }],
    dress: { list: [{ t: 'rect', kind: 'wheat', x0: -300, z0: -300, x1: -250, z1: -260, rows: 'x' }, { t: 'rect', kind: 'tilled', x0: -240, z0: -300, x1: -200, z1: -260 }, { t: 'disc', kind: 'cobble', x: -180, z: -120, r: 12 }, { t: 'path', kind: 'earth', pts: [[-260, -260], [-200, -100]], w: 2 }, { t: 'disc', kind: 'lush', x: 0, z: 0, r: 20 }] },
    kits: {
      list: ['cottage', 'farmhouse', 'windmill', 'tent-a', 'tent-bell', 'campfire', 'haystack', 'hay-bale', 'fence', 'well', 'pier', 'menhir', 'totem', 'banner', 'stakes', 'scarecrow', 'rowboat', 'log', 'wagon', 'barrel'].map((k, i) => thing(k, -220 + (i % 5) * 25, -160 + Math.floor(i / 5) * 25, i % 4)),
      trees: [{ x: -100, z: -100, kind: 'oak', size: 0.5 }, { x: -90, z: -100, kind: 'birch' }],
    },
    props: { list: [{ x: -150, z: -60, kind: 'boulder', s: 2 }, { x: -140, z: -60, kind: 'crystals', s: 1 }] },
  };
  const isle = new IslePictures(W), view = (cx, cz, span) => ({ cx, cz, s: 720 / span, w: 1280, h: 720 }), far = view(0, 0, 4 * E);
  assert.ok(!isle.ready && isle.level(far) === P.base, 'a view of the whole island is not drawn by the base');
  assert.deepEqual(isle.want(far), [], 'a picture is laid before it is painted');
  assert.equal(isle.queue.length, 4 ** P.base, 'the base is not asked for whole');
  isle.work(0);
  assert.ok(isle.painted === 0 && isle.queue[0].job, 'a frame with no ms to spare paints more than a step of a picture');
  isle.work(0, true);
  assert.ok(isle.ready && isle.painted === 4 ** P.base && isle.want(far).length === 4 ** P.base, 'the base is not painted whole when the map is first shown');
  // (each level magnifies its pictures at most `over` times on the screen; the finest as much as the nearest zoom needs)
  for (const span of [...MAP.zoom, 120, 60]) {
    const v = view(-200, -150, span), L = isle.level(v), dense = (P.tile * 2 ** L) / (2 * E);
    assert.ok((L === P.top || dense * P.over >= v.s) && (L === P.base || (dense / 2) * P.over < v.s), `at ${span} m across the map is drawn at level ${L}: ${dense.toFixed(2)} px a metre for ${v.s.toFixed(2)} on the screen`);
  }
  const near = view(-200, -150, 60), L = isle.level(near), laid = isle.want(near), first = isle.queue[0];
  assert.ok(L > P.base && laid.length && laid.every(p => p.L === P.base) && isle.queue.every(t => t.L === L), 'a view near does not lay the base while its own pictures are painted');
  assert.ok(first.x0 <= near.cx && near.cx < first.x0 + first.T && first.z0 <= near.cz && near.cz < first.z0 + first.T, 'the picture under the screen\'s middle is not painted first');
  isle.work(1e9);
  const own = isle.want(near);
  assert.ok(own.length && own.every(p => p.L === L && p.done), 'a view near whose pictures are painted does not lay them alone');
  // (many views far apart: the cache keeps `keep` of the finer pictures, the ones in view among them)
  for (let k = 0; k < 30; k++) isle.want(view(-1800 + k * 120, -1800 + k * 120, 60));
  const last = view(1700, 1700, 60);
  isle.want(last);
  assert.ok(isle.tiles.size <= P.keep && isle.queue.every(t => isle.tiles.get(t.key) === t), `the cache holds ${isle.tiles.size} pictures (at most ${P.keep}), or lost one in view`);
  console.log(`  ok  the island's pictures for the map: the base first and whole (${4 ** P.base}), a view near its own level's from its middle out (level ${L} at 60 m across), the base meanwhile; ${isle.painted} painted in ${isle.spent.toFixed(0)} ms here; the cache holds ${isle.tiles.size}`);
}

// (played last: its second and a half would shift every scene after it)
{
  const V = game.heroView, h = sim.hero, { HERO } = await import('../shared/config/core.js');
  // (alone on the runway, on her feet, whole)
  sim.monsters.loose = [];
  sim.monsters.packs = [];
  sim.raid.next = Infinity;
  const F = sim.world.decor.airfield;
  Object.assign(h, { inCar: false, x: F.x + 30, z: F.z, y: sim.world.surfaceAt(F.x + 30, F.z), vx: 0, vz: 0, vy: 0, air: false, dead: 0, hp: sim.loot.hpMax, spell: null, swing: -1, rush: null, again: 1, jumpCd: 0 });
  input.locked = true;
  input.held.clear();
  t = await runFrames(3, 16, t);
  input.pressed.add('Space');
  let turned = 0, most = 0;
  for (let i = 0; i < 20; i++) (t = await runFrames(1, 16, t)), (turned = Math.max(turned, Math.abs(V.root.rotation.x)));
  assert.ok(h.air && h.again === 1 && V.flip < 0 && turned === 0, 'her first jump is drawn as a somersault');
  input.pressed.add('Space');
  for (let i = 0; i < 34 && h.air; i++) {
    t = await runFrames(1, 16, t);
    most = Math.max(most, V.root.rotation.x);
    if (V.flip >= 0) assert.ok(Math.abs(V.root.position.y + (HERO.h / 2) * Math.cos(V.root.rotation.x) - (V.y + HERO.h / 2)) < 1e-6, 'in the somersault her middle leaves the place the Sim has it');
  }
  assert.ok(h.again === 0 && most > Math.PI * 1.9 && most <= Math.PI * 2, `her second jump turned her ${(most / Math.PI * 180).toFixed(0)} degrees, not once round`);
  for (let i = 0; i < 90 && h.air; i++) t = await runFrames(1, 16, t);
  t = await runFrames(2, 16, t);
  assert.ok(!h.air && V.flip < 0 && V.root.rotation.x === 0 && h.again === 1, 'landed, she is still turned over');
  console.log('  ok  her second jump in the air is drawn as a somersault about her middle; landed, she stands upright');
}

// Ctrl with A: she rolls to her left, drawn as one turn over her side about her middle (her head goes the way she
// rolls); the roll over, she stands upright; Ctrl alone rolls her nowhere
{
  const { HERO, ROLL } = await import('../shared/config/core.js'), h = sim.hero, V = game.heroView;
  input.held.clear();
  t = await runFrames(40, 16, t);
  input.pressed.add('ControlLeft');
  t = await runFrames(3, 16, t);
  assert.ok(!h.rush && V.roll < 0, 'Ctrl with no side rolled her');
  const from = { x: h.x, z: h.z };
  input.held.add('KeyA');
  input.pressed.add('ControlLeft');
  let most = 0;
  for (let i = 0; i < 40; i++) {
    t = await runFrames(1, 16, t);
    if (i === 2) input.held.delete('KeyA');
    most = Math.max(most, -V.root.rotation.z);
    if (V.roll >= 0) assert.ok(Math.abs(V.root.position.y + (HERO.h / 2) * Math.cos(V.root.rotation.z) - (V.y + HERO.h / 2)) < 1e-6, 'in the roll her middle leaves the place the Sim has it');
  }
  const left = { x: Math.cos(cam.yaw), z: -Math.sin(cam.yaw) }, went = (h.x - from.x) * left.x + (h.z - from.z) * left.z;
  assert.ok(most > Math.PI * 1.7 && most <= Math.PI * 2, `her roll turned her ${(most / Math.PI * 180).toFixed(0)} degrees, not once round to her left`);
  assert.ok(went > ROLL.far * 0.8 && V.roll < 0 && V.root.rotation.z === 0, `the roll took her ${went.toFixed(1)} m to the camera's left, or she is still turned over`);
  assert.ok(game.sound.played.includes('dash'), 'the roll is not heard');
  console.log('  ok  Ctrl with A rolls her to her left, drawn as one turn over her side about her middle; over, she stands upright');
}

// Her detailed model (client/hero-looks.js): worn on every graphics preset above «Низкие», the low-poly one on
// «Низкие»; with no detailed model (a class that has none, a file that did not come) the low-poly one on every preset.
// And she is alive while she stands (client/hero-life.js): now and then another idle of her model, blended in and
// back; her head turns to a creature near her; none of it piles up while the game stands.
// (Played last: she stands for many seconds.)
{
  const { HERO_FINE, useHeroLook, heroLookNow, loadFine } = await import('../client/hero-looks.js'), { IDLE } = await import('../client/hero-life.js');
  const fs = await import('node:fs'), V = game.heroView, h = sim.hero, has = fs.existsSync(HERO_FINE.archer), tris = R => { let n = 0; R.root.traverse(o => o.isMesh && (n += (o.geometry.index || o.geometry.attributes.position).count / 3)); return n; };
  sim.monsters.loose = [];
  input.held.clear();
  input.locked = true;
  game.classPick.pick('archer');
  Object.assign(h, { vx: 0, vz: 0, spell: null, swing: -1, rush: null });
  t = await runFrames(3, 16, t);
  assert.equal(heroLookNow(), 'fine', 'she is not drawn in her detailed model (on every preset, «Низкие» too)');
  assert.equal(!!V.fine.archer, has, 'her detailed model is there and was not loaded, or the other way round');
  assert.ok(h.cls === 'archer' && V.rig === (has ? V.fine.archer : V.rigs.archer) && V.root.visible && V.all.filter(R => R.root.visible).length === 1, 'above «Низкие» the archer is not drawn in her detailed model (or, with none, in the low-poly one), alone');
  if (has) {
    for (const clip of ['idle', 'walk', 'run', 'jump', 'attack']) assert.ok(V.fine.archer.clips[clip], `her detailed model has no clip «${clip}»`);
    assert.ok(V.fine.archer.grip && V.held(new THREE.Vector3(), new THREE.Vector3()), 'her detailed model holds no bow');
  }
  useHeroLook(true); // (the low-poly ones, as the tools that compare them ask)
  t = await runFrames(2, 16, t);
  assert.ok(V.rig === V.rigs.archer && V.root.visible && V.rig.now === 'idle' && V.all.filter(R => R.root.visible).length === 1, 'asked for the low-poly models she is not drawn in hers, standing, alone');
  useHeroLook(false);
  t = await runFrames(2, 16, t);
  assert.ok(V.rig === V.wears('archer') && V.root.visible && V.rig.now === 'idle', 'her detailed model does not come back');
  // (a file that is not there: no model, no error; and with no detailed model she wears the low-poly one)
  assert.deepEqual(await loadFine({ archer: 'assets/models/hero/fine/no-such-file.glb' }), {}, 'a detailed model whose file is missing is not left out quietly');
  const fine = V.fine;
  V.fine = {};
  t = await runFrames(2, 16, t);
  assert.ok(V.rig === V.rigs.archer && V.root.visible && V.all.filter(R => R.root.visible).length === 1, 'with no detailed model she is not drawn in the low-poly one');
  V.fine = fine;
  t = await runFrames(2, 16, t);
  // standing: the calm idle, then what she does, then the calm idle again
  const L = V.rig.life, more = IDLE.clips.filter(c => V.rig.clips[c]), seen = [];
  for (let i = 0; i < (IDLE.after + 8) * 62 && seen.length < 2; i++) {
    t = await runFrames(1, 16, t);
    if (V.rig.now !== (seen.length ? seen[seen.length - 1] : 'idle')) seen.push(V.rig.now);
  }
  if (more.length) assert.ok(seen.length === 2 && more.includes(seen[0]) && seen[1] === 'idle', `standing ${IDLE.after} s she did not do one of «${more}» (the next in turn) and come back to the calm idle: ${seen}`);
  else assert.deepEqual(seen, [], 'a model with the calm idle alone plays something else');
  // a creature at her left hand: her head turns to it, no further than a neck goes; the game paused, nothing piles up
  const left = { x: h.x + Math.cos(h.yaw) * 9, z: h.z - Math.sin(h.yaw) * 9 }, beast = sim.monsters.add('yeti', left.x, left.z, { home: left });
  for (let i = 0; i < 50; i++) t = await runFrames(1, 16, t);
  assert.ok(L.bones.head && L.yaw > 0.5 && L.yaw <= IDLE.head.yaw + 1e-9, `her head did not turn to the creature at her left: ${L.yaw.toFixed(2)} rad`);
  input.locked = false;
  t = await runFrames(2, 16, t);
  const was = L.bones.head.quaternion.clone(), chest = L.bones.chest.scale.clone();
  t = await runFrames(20, 16, t);
  assert.ok(L.bones.head.quaternion.angleTo(was) < 1e-6 && L.bones.chest.scale.distanceTo(chest) < 1e-9, 'the game paused, her head\'s turn or her breath piles up frame after frame');
  // she walks: the standing is over, her head goes back
  input.locked = true;
  sim.monsters.loose = sim.monsters.loose.filter(m => m !== beast);
  input.held.add('KeyW');
  t = await runFrames(40, 16, t);
  assert.ok(V.rig.now === 'walk' && L.stood === 0 && Math.abs(L.yaw) < 0.1, 'walking, she still does what she did standing, or her head stays turned');
  input.held.clear();
  console.log(`  ok  her model by the preset: ${has ? `detailed above «Низкие» (${tris(V.fine.archer)} triangles), ` : 'no detailed model yet: '}low-poly on «Низкие» (${tris(V.rigs.archer)}) and when the detailed one is missing; standing she ${more.length ? 'does «' + more.join('», «') + '» in turn' : 'has the calm idle alone'}, her head turns to a creature, nothing piles up on the pause`);
}

// the real cities' pictures for the map (client/map-paint.js paintCity): each city's map is painted, whatever layers its
// data has (Minsk's has no squares: its picture threw every frame once she stood in Minsk, through the portal from the
// island: shared/map-ways.js)
{
  const { paintCity } = await import('../client/map-paint.js');
  const { MINSK_MAP } = await import('../shared/world/minsk-data.js'), { WARSAW_MAP } = await import('../shared/world/warsaw-data.js');
  for (const [name, map] of [['Minsk', MINSK_MAP], ['Warsaw', WARSAW_MAP]]) assert.ok(paintCity({ half: map.half, map }), `${name}'s picture for the map is not painted`);
  console.log('  ok  the real cities are painted for the map, Minsk with no squares in its data too');
}

// a portal to the other map (shared/map-ways.js): F by it, while she plays, takes the page there (client/map-way.js),
// and nothing of the page holds its leaving: it never asks the browser to keep it (a game that asked as it closed,
// input.js beforeunload, kept the page, and she stood before the portal told «переход…» again and again)
{
  const { windowTold } = await import('./lib/page.js');
  const W = sim.world, p = W.portals.find(q => q.map && q.key === 'warsaw'), h = sim.hero;
  const x = p.x + Math.sin(p.yaw) * 3, z = p.z + Math.cos(p.yaw) * 3;
  Object.assign(h, { inCar: false, x, z, y: W.surfaceAt(x, z), vx: 0, vz: 0, vy: 0, air: false, dead: 0, hp: sim.loot.hpMax, yaw: p.yaw + Math.PI });
  input.locked = true;
  input.held.clear();
  input.pressed.add('KeyF');
  t = await runFrames(6, 16, t);
  assert.equal(location.href, './?map=island&at=warsaw', `F by the portal in Warsaw did not take the page to the island: ${location.href}`);
  assert.ok(input.playing && !(windowTold.beforeunload || []).length, 'the page asks the browser to keep it as it closes');
  console.log('  ok  F by a portal to the other map takes the page there, and nothing holds its leaving');
}
process.exit(0);
