// The game on a stage: everything is built here, and the frame loop runs here (main.js makes the stage: the canvas
// and the video card; a test runs this file on a stage without one, tools/page-test.js).
//
// The Sim moves in fixed steps of TICK seconds; the screen draws whenever it can (60, 144, 240 times a second).
// So a frame first runs as many whole steps as the time that passed, then draws everything BETWEEN the last two
// steps, by how far into the next one it already is. Why not simply step by the frame's own time? Then the physics
// would differ with the frame rate (a jump a little higher at 30 FPS, a car through a wall on a long frame) and
// could never be repeated: no tests, no replay, no server. Why not draw the last step as it is? At 144 Hz the picture
// would move 60 times a second and stand still in between: a visible judder.
//
// The map is drawn by the copied modules (scene.js, terrain.js, city-chunks.js, real-city-scene.js ...): each is
// built once here and told every frame where the camera is. Its trees (trees.js) and what moves (views.js) are
// this game's own.
import { TICK } from '../shared/config/core.js';
import { Sim } from '../shared/sim.js';
import { turnTo } from '../shared/hero.js';
import { forwardSpeed } from '../shared/car.js';
import { buildScene } from './scene.js';
import { FarCull } from './far-cull.js';
import { CityChunks, cityUniforms } from './city-chunks.js';
import { farMountain } from './farmountain.js';
import { buildStadium } from './stadium.js';
import { Terrain } from './terrain.js';
import { TreesView } from './trees.js';
import { ForestView } from './forest.js';
import { Gfx } from './gfx.js';
import { buildGtaScene } from './gta-scene.js';
import { buildDungeons } from './dungeon-scene.js';
import { buildRealCities } from './real-city-scene.js';
import { prewarm } from './prewarm.js';
import { FirstSight, FIRST } from './first-sight.js';
import { DayNight, DAY } from './daynight.js';
import * as THREE from 'three';
import { loadModels, HeroView, CarViews, DummyView } from './views.js';
import { MonsterViews } from './monster-views.js';
import { loadLooks, nextLook, LOOK_NAME } from './monster-looks.js';
import { FightFx } from './fight-fx.js';
import { BladeFx } from './blade-fx.js';
import { ArcherFx } from './archer-fx.js';
import { AssassinFx } from './assassin-fx.js';
import { HealerFx } from './healer-fx.js';
import { Sound } from './sound.js';
import { ClassPick } from './class-pick.js';
import { Glow } from './glow.js';
import { Saver } from './save.js';
import { FollowCam } from './camera.js';
import { Input } from './input.js';
import { WorldMap } from './world-map.js';
import { isDeveloper, devLine } from './dev.js';
import { openClasses } from '../shared/classes.js';
import { OPEN, CLASS_KEYS } from '../shared/config/classes.js';

const MAX_FRAME = 0.1; // s: a longer frame (the tab was hidden) is played as this much, not caught up step by step
const DRAW_CARS = 350; // m from her: the cars nearer than this are drawn
const LEAPT = 2; // m: a step of the Sim that moved her further put her elsewhere at once (the phantom rush, the shadow step): she is not drawn half-way
const NOON = (DAY * 3) / 24; // s of the day's clock: it stands at noon (the clock starts at nine; day and night come with the game's systems)
// the haze: where it hides everything, m (times the graphics setting's reach); higher up one sees further (perAlt m
// more for each m over `from`), `max` at most; near: where it begins, m; ease: a second, how fast it follows
const FOG = { far: 880, max: 1750, from: 40, perAlt: 3.2, near: 230, nearMin: 120, ease: 2, load: 80, loadMin: 950 };
// what of the camera goes into the F8 log: a turn of more than `yaw` rad, a change of its distance of more than `dist` m, in one frame
const JERK = { yaw: 0.5, dist: 1 };
// ms of a frame the map's builders may take: the land round the camera, the city's blocks
const BUDGET = { land: 5, city: 4 };
const TEXT = { world: 'Строю мир…', scene: 'Рисую карту…', models: 'Загружаю модели…', play: 'Выбери героя и кликни, чтобы играть' };

const nextFrame = () => new Promise(done => requestAnimationFrame(done));

/**
 * Builds the game on a stage and starts its frames.
 * @param {{renderer:any, scene:any, camera:any, sun:any}} stage  (scene.js makeRenderer)
 * @param {HTMLCanvasElement} canvas  what holds the mouse while the game is played
 * @param {import('./hud.js').Hud} hud
 */
export async function startGame({ renderer, scene, camera, sun }, canvas, hud) {
  const say = async text => (hud.start(text), await nextFrame(), await nextFrame()); // (two frames: the words are on the screen before the long work starts)
  await say(TEXT.world);
  const sim = new Sim(), W = sim.world;
  const saver = new Saver(sim); // her things, her cards and her pet, kept in this browser between visits
  saver.load();
  // the classes a player may be; the developer (client/dev.js: her wallet, or her own computer) may be every one
  openClasses(sim, OPEN);
  const develop = () => openClasses(sim, CLASS_KEYS);
  const devEl = document.getElementById('dev');
  isDeveloper().then(yes => (yes && develop(), devEl && devLine(devEl, yes)));
  addEventListener('pagehide', () => saver.flush());

  await say(TEXT.scene);
  const { outer, buildingMats } = buildScene(scene, W);
  const farCull = new FarCull(scene); // what stands past the haze is not drawn
  const city = new CityChunks(scene, W); // the cities and the roadsides, in squares round the camera
  const farMt = farMountain(scene, W);
  camera.far = 9000; // the mountain stands on the horizon from anywhere
  camera.updateProjectionMatrix();
  buildStadium(scene, W);
  const land = new Terrain(scene, W); // the land, its trees and grass, in squares round the camera
  const trees = new TreesView(scene, W); // every tree of the map, tall: the fields', the cities', the forest's
  const forest = new ForestView(scene, W, sun, trees); // the forest's own: the leaves on its ground, its haze, its falling leaves
  let fogK = 1, haze = scene.fog.far; // (haze: the open land's own far edge, m; in the forest the fog is nearer)
  const gfx = new Gfx(renderer, sun); // Low / Medium / High / Ultra: how the map is drawn, never what it is
  gfx.add({
    setQuality: q => {
      fogK = q.fog;
      land.vegR = q.vegR;
      if (land.grassK !== q.grass) for (const c of land.chunks.values()) if (c.grass) land.dropGrass(c);
      land.grassR = q.grassR;
      land.grassK = q.grass;
    },
  });
  gfx.add(city);
  gfx.add(trees);
  gfx.add(forest);
  const decor = buildGtaScene(scene, W, W.decor); // the sign on the hill, the pier, the airfield, the stunt ramps
  const dungeons = buildDungeons(scene, W);
  const realCities = buildRealCities(scene, W); // Minsk and Warsaw, each built when the camera comes into it
  gfx.add(realCities);
  gfx.apply();
  gfx.mount(document.getElementById('gfx'));
  const warm = prewarm(renderer, scene, camera); // shaders built before their things come into view
  const firstSight = new FirstSight(scene, camera); // and every thing drawn once when it is made, not when she turns to it
  const sky = new DayNight(scene, sun, W, buildingMats);
  land.update(sim.hero.x, sim.hero.z, 0, true); // (the land round where she starts, all at once)

  await say(TEXT.models);
  const models = await loadModels();
  await loadLooks(); // which look the creatures are drawn in, and the models there are for it
  const heroView = new HeroView(scene, models.hero);
  const carViews = new CarViews(scene, models.cars);
  const dummyViews = sim.dummies.map(d => new DummyView(scene, d));
  const monsterViews = new MonsterViews(scene);
  const glow = new Glow(renderer, scene, camera); // what is of magic and of a blow shines (not on the lowest graphics)
  gfx.add(glow);
  const fightFx = new FightFx(glow.root, document.getElementById('dmg'), document.getElementById('flash')); // the look of a blow
  gfx.add(fightFx);
  const bladeFx = new BladeFx(glow.root, sim, heroView); // the blade's katana: its ribbon, the waves of her cuts, the whirl, the streaks and after-images
  gfx.add(bladeFx);
  const archerFx = new ArcherFx(glow.root, sim, heroView); // the archer's arrows, traps and rains, their sparks and flashes
  gfx.add(archerFx);
  const assassinFx = new AssassinFx(glow.root, sim, W); // the assassin's daggers, marks, smoke and signs
  gfx.add(assassinFx);
  const healerFx = new HealerFx(glow.root, sim, W, heroView, (x, y, z, text, kind) => fightFx.number(x, y, z, text, kind)); // the healer's bolts, heals, shields and sanctuary
  gfx.add(healerFx);
  const classPick = new ClassPick(document.getElementById('classes'), document.getElementById('classNote'), sim); // the choice of her class, while the game stands
  // her order to the pet: the ray from the camera through the middle of the screen (the Sim finds what it meets)
  const aim = new THREE.Vector3(), ray = () => (camera.getWorldDirection(aim), { x: camera.position.x, y: camera.position.y, z: camera.position.z, dx: aim.x, dy: aim.y, dz: aim.z });
  const cam = new FollowCam(camera, W, sim.hero.yaw);
  const input = new Input(canvas);
  // V: the creatures' look, in turn (the picture's own choice: the Sim knows nothing of it)
  addEventListener('keydown', e => e.code === 'KeyV' && !e.repeat && !e.ctrlKey && input.locked && hud.note(`Вид монстров: ${LOOK_NAME[nextLook()]}`));
  // the sounds of what happens in the Sim; a browser lets them be heard only after her first click or key. N: off and on (M is the map)
  const sound = new Sound(sim);
  const worldMap = new WorldMap(document.getElementById('map'), W); // the map of the world, M
  for (const first of ['pointerdown', 'keydown']) addEventListener(first, () => sound.wake());
  addEventListener('keydown', e => e.code === 'KeyN' && !e.repeat && !e.ctrlKey && input.locked && hud.note(sound.toggle() ? 'Звук включён' : 'Звук выключен'));

  // where things are at a step: what is drawn is blended between two of them. Only the cars near her are kept
  const pose = () => {
    const { hero: h, cars } = sim, near = new Map();
    for (const c of cars)
      if (Math.abs(c.x - h.x) < DRAW_CARS && Math.abs(c.z - h.z) < DRAW_CARS) near.set(c.id, { c, x: c.x, y: c.y, z: c.z, yaw: c.yaw, speed: forwardSpeed(c) });
    return { hero: { x: h.x, y: h.y, z: h.z, yaw: h.yaw }, cars: near, inCar: h.inCar, air: h.air };
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const blend = (a, b, t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t), yaw: a.yaw + turnTo(a.yaw, b.yaw) * t });

  let before = pose(), now = before, owed = 0, last = performance.now();

  function frame(time) {
    requestAnimationFrame(frame);
    const dt = Math.min(Math.max(0, time - last) / 1000, MAX_FRAME), t = time / 1000;
    last = time;
    const playing = input.locked;
    hud.start(playing ? '' : TEXT.play);
    classPick.update(!playing, dt);
    if (playing) {
      owed += dt;
      for (; owed >= TICK; owed -= TICK) {
        before = now;
        sim.step(input.take(cam.yaw, ray, sim.hero.cls));
        now = pose();
      }
    }
    const part = owed / TICK;
    // (on the step she gets in or out she jumps between the seat and the door, and on the step she leaves the ground
    // or lands her height changes its rule: those steps are not blended)
    const leapt = Math.hypot(now.hero.x - before.hero.x, now.hero.z - before.hero.z) > LEAPT;
    const hero = before.inCar || now.inCar || before.air !== now.air || leapt ? now.hero : blend(before.hero, now.hero, part);
    // (a car that was not there a step ago, a new one of the street or one she has just come near, is drawn where it is)
    const cars = [...now.cars.values()].map(p => {
      const was = before.cars.get(p.c.id) || p;
      return { c: p.c, at: blend(was, p, part), speed: mix(was.speed, p.speed, part) };
    });
    fightFx.take(sim);
    const moved = playing ? dt : 0; // paused: nothing is animated either
    const lively = fightFx.stop > 0 ? 0 : moved; // (a blow has just landed: the creatures' picture stands a moment)
    heroView.update(sim.hero, hero, moved);
    carViews.update(cars, W, moved);
    sim.dummies.forEach((d, i) => dummyViews[i].update(d, moved));
    monsterViews.update(sim, camera.position, lively, t);
    const mine = now.inCar ? cars.find(k => k.c === sim.car) : null; // the one she drives
    const feet = mine ? { x: mine.at.x, y: carViews.of(mine.c).y, z: mine.at.z } : { x: hero.x, y: heroView.y, z: hero.z };
    const yawWas = cam.yaw, distWas = cam.dist, look = input.look();
    cam.update(dt, look, feet, mine ? { yaw: mine.at.yaw, speed: mine.speed } : null);
    // (a jerk of the camera goes into the F8 log with what it was: a turn, with the mouse's own move of that frame —
    // a hand's flick goes on the same way over several frames, a false move stands alone — or its distance)
    if (playing && Math.abs(turnTo(yawWas, cam.yaw)) > JERK.yaw) window.REC?.note('камера', `рывок ${turnTo(yawWas, cam.yaw).toFixed(2)} рад (${mine ? 'машина' : 'пешком'}), мышь за кадр ${look.x},${look.y}, кадр ${(dt * 1000).toFixed(0)} мс`);
    fightFx.update(sim, camera, { x: hero.x, y: heroView.y, z: hero.z, yaw: hero.yaw }, moved); // (after the camera is put: it shakes it)
    bladeFx.update(sim, camera, { x: hero.x, y: heroView.y, z: hero.z, yaw: hero.yaw }, moved);
    archerFx.update(sim, { x: hero.x, y: heroView.y, z: hero.z, yaw: hero.yaw }, moved, camera);
    assassinFx.update(sim, camera, { x: hero.x, y: heroView.y, z: hero.z, yaw: hero.yaw }, moved);
    healerFx.update(sim, camera, { x: hero.x, y: heroView.y, z: hero.z, yaw: hero.yaw }, moved);
    sound.update(sim);
    if (playing && Math.abs(cam.dist - distWas) > JERK.dist) window.REC?.note('камера', `скачок расстояния ${distWas.toFixed(2)} → ${cam.dist.toFixed(2)} м`);

    // the map round the camera
    const eye = camera.position, alt = Math.max(0, eye.y - FOG.from);
    const far = Math.min(FOG.max * fogK, FOG.far * fogK + alt * FOG.perAlt);
    haze += (far - haze) * Math.min(1, dt * FOG.ease);
    scene.fog.far = haze;
    scene.fog.near = Math.max(FOG.nearMin, FOG.near * fogK + (haze - FOG.far * fogK) * 0.5);
    land.loadR = Math.max(FOG.loadMin, haze + FOG.load);
    land.update(eye.x, eye.z, BUDGET.land);
    city.update(eye.x, eye.z, BUDGET.city);
    farMt.update(eye, land.loadR);
    sky.update(NOON, feet, eye);
    decor.update(t, eye, null, null, sky.night);
    if (outer) outer.update(eye, t, sky.night);
    dungeons.update(t, eye, sky);
    realCities.update(eye);
    forest.update(eye, feet, dt, moved, t, sky.night); // (after the sky and the dungeons have set the light and the haze: it blends its own in)
    trees.update(eye, dt); // (after the forest's haze: what stands behind it is not drawn)
    sound.air('forestAir', forest.deep);
    warm(time);
    cityUniforms.uNight.value = sky.night;

    hud.update(sim, dt, input.bag);
    worldMap.update(sim, input.map && playing, dt, !playing);
    saver.update(dt);
    camera.updateMatrixWorld();
    farCull.update(camera, scene.fog.far);
    firstSight.before(time, playing ? FIRST.play : FIRST.start);
    glow.render();
    firstSight.after();
    gfx.frame(playing, dt);
  }

  // a click takes the mouse
  const lock = () => input.capture();
  for (const el of [canvas, document.getElementById('start')]) el.addEventListener('click', lock);
  requestAnimationFrame(frame);

  // the F8 log's line a second: where she is and what the camera does (client/rec.js)
  if (window.REC)
    window.REC.state = () => ({
      x: sim.hero.x, y: sim.hero.y, z: sim.hero.z, inCar: sim.hero.inCar, air: sim.hero.air, kmh: sim.hero.inCar ? Math.hypot(sim.car.vx, sim.car.vz) * 3.6 : 0,
      camYaw: cam.yaw, camPitch: cam.pitch, camDist: cam.dist, fov: cam.fov, fog: scene.fog.far,
      hp: sim.hero.hp, monsters: sim.monsters.near.length, pet: sim.pet.it ? `${sim.pet.it.kind} ${sim.pet.it.lvl}` : '', raid: sim.raid.on ? sim.raid.on.boss.kind : '',
      cars: sim.cars.length, drivers: sim.cars.filter(c => c.driver).length, drawn: carViews.views.size, tick: sim.tick, notDrawnYet: firstSight.waiting,
    });

  // for the browser's console and the page's test: look at the game's state, or drive it by hand
  const game = { sim, cam, input, renderer, scene, camera, trees, forest, heroView, carViews, monsterViews, fightFx, bladeFx, archerFx, assassinFx, healerFx, sound, worldMap, develop, classPick, glow, firstSight, saver, frame };
  Object.assign(window, { game });
  return game;
}
