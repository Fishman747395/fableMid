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
import { TICK, NET } from '../shared/config/core.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { loadMap } from '../shared/island.js';
import { turnTo } from '../shared/hero.js';
import { forwardSpeed } from '../shared/car.js';
import { buildScene } from './scene.js';
import { FarCull } from './far-cull.js';
import { mapName, buildIslandView, SEEN } from './island.js';
import { islandHaze, HAZE, HAZE_PAINT } from './island-haze.js';
import { Terrain } from './terrain.js';
import { TreesView, treePics } from './trees.js';
import { ForestView, PIC as FLOOR_PIC } from './forest.js';
import { Gfx, PRESETS, firstGfx } from './gfx.js';
import { Atmosphere } from './atmosphere.js';
import { Weather } from './weather.js';
import { chosenLook, mountLooks, clockAt } from './look.js';
import { DayClock } from './day-clock.js';
import { NightLights } from './night-lights.js';
import { Grass, dressLand } from './grass.js';
import { Birds, Fireflies } from './birds.js';
import { dressFigure } from './paint.js';
import { setPictures } from './real-city-pics.js';
import { buildDungeons } from './dungeon-scene.js';
import { prewarm } from './prewarm.js';
import { FirstSight, FIRST } from './first-sight.js';
import { DayNight, DAY } from './daynight.js';
import * as THREE from 'three';
import { loadModels, HeroView, CarViews, DummyView } from './views.js';
import { MonsterViews } from './monster-views.js';
import { loadLooks, warmLooks, useLook } from './monster-looks.js';
import { gazeOf } from './hero-life.js';
import { FightFx } from './fight-fx.js';
import { Numbers } from './numbers.js';
import { JuiceFx } from './juice-fx.js';
import { Kills } from './kills.js';
import { BladeFx } from './blade-fx.js';
import { ArcherFx } from './archer-fx.js';
import { AssassinFx } from './assassin-fx.js';
import { KineticFx } from './kinetic-fx.js';
import { HealerFx } from './healer-fx.js';
import { TameFx } from './tame-fx.js';
import { DropsView } from './drops-view.js';
import { LootFx } from './loot-fx.js';
import { ChestsView } from './chests-view.js';
import { RoadView } from './road-view.js';
import { ChestFeed } from './chest-feed.js';
import { Inventory } from './inventory.js';
import { EnchantFx } from './enchant-fx.js';
import { Sound } from './sound.js';
import { ClassPick } from './class-pick.js';
import { Glow } from './glow.js';
import { Saver } from './save.js';
import { ProgressHud } from './progress-hud.js';
import { FollowCam } from './camera.js';
import { tiltOf } from './aim.js';
import { Input } from './input.js';
import { isTouch } from './phone.js';
import { WorldMap } from './world-map.js';
import { QuestView } from './quest-view.js';
import { SpecView } from './spec-view.js';
import { dayOf } from '../shared/daily.js';
import { TalkScene } from './talk-scene.js';
import { Intro } from './intro.js';
import { JournalView } from './journal.js';
import { AutoView } from './autobattle.js';
import { MapZone } from './map-zone.js';
import { NpcViews } from './npc-view.js';
import { hopeLate } from './hope-late.js';
import { isDeveloper, devLine } from './dev.js';
import { stream, PRIO } from './stream-loader.js';
import { Loading } from './loading.js';
import { HERO_FINE } from './hero-looks.js';
import { loadModel } from './hero-model.js';
import { askKitPics } from './zone-kit.js';
import { lateModels, filesOf } from './late-models.js';
import { CityLifeView } from './city-life-view.js';
import { Online, isOnline, onlineOnly, isBot } from './online.js';
import { MapWay, arrive, wayAddress, inFlight } from './map-way.js';
import { splashStep, splashDone } from './splash.js';
import { buildDrillNames } from './drill-names.js';
import { rightMap, hearLevel } from './which-game.js';
import { outfit } from '../shared/noob.js';
import { openClasses } from '../shared/classes.js';
import { Menu } from './menu.js';
import { Clips } from './clip.js';
import { spellsOf } from '../shared/spec.js';
import { OPEN, DEV_CLASSES } from '../shared/config/classes.js';

const MAX_FRAME = 0.1; // s: a longer frame (the tab was hidden) is played as this much, not caught up step by step
const DRAW_CARS = 350; // m from her: the cars nearer than this are drawn
const LEAPT = 2; // m: a step of the Sim that moved her further put her elsewhere at once (the phantom rush, the shadow step): she is not drawn half-way
const NOON = (DAY * 3) / 24; // s of the day's clock: noon (the clock starts at nine), where the day of the look `low` stands
// the haze: where it hides everything, m (times the graphics setting's reach); higher up one sees further (perAlt m
// more for each m over `from`), `max` at most; near: where it begins, m; ease: a second, how fast it follows
const FOG = { far: 880, max: 1750, from: 40, perAlt: 3.2, near: 230, nearMin: 120, ease: 2, load: 80, loadMin: 950 };
// what of the camera goes into the F8 log: a turn of more than `yaw` rad, a change of its distance of more than `dist` m, in one frame
const JERK = { yaw: 0.5, dist: 1 };
// ms of a frame the map's builders may take: the land round the camera, the city's blocks
const BUDGET = { land: 5, city: 4 };
// The city she starts in is built behind the start's words, as far as the haze lets one see: real-city-scene.js
// builds the tiles by her at once and a further one every sixth time it is asked (a tile is a long frame); asked this
// many times, it has built every tile in sight (36 of them on the highest graphics) before the first picture
const CITY_ASKS = 300;
const TEXT = { world: 'Строю мир…', scene: 'Рисую карту…', city: 'Строю город…', models: 'Загружаю модели…', play: isTouch() ? 'Нажми на мир, чтобы играть' : 'Пауза', go: isTouch() ? 'Нажми, чтобы играть' : 'Кликни, чтобы играть', online: 'Меню · онлайн игра идёт дальше', menu: 'Как будешь играть?', again: isTouch() ? 'Нажми на экран, чтобы снова управлять' : 'Кликни в окно игры, чтобы снова управлять' };

const nextFrame = () => new Promise(done => requestAnimationFrame(done));
const QUIET = { update() {}, setQuality() {} }; // (a drawer of the old map's on the island: nothing to draw)

/**
 * Builds the game on a stage and starts its frames.
 * @param {{renderer:any, scene:any, camera:any, sun:any}} stage  (scene.js makeRenderer)
 * @param {HTMLCanvasElement} canvas  what holds the mouse while the game is played
 * @param {import('./hud.js').Hud} hud
 */
export async function startGame({ renderer, scene, camera, sun }, canvas, hud) {
  // (a step of the build: its words on the splash and the start screen, two frames before the long work starts, so that they are on the screen)
  const say = async key => (splashStep(key, TEXT[key]), hud.start(TEXT[key]), await nextFrame(), await nextFrame());
  const landed = inFlight(mapName()); // (come through a portal from the other map: the flight goes on while the map is built, client/map-way.js)
  // the look of the picture (client/look.js), before anything is built: it words the shaders every material gets
  const atmo = new Atmosphere(chosenLook(undefined, undefined, firstGfx(renderer))); // (none chosen: the look of her graphics preset)
  if (mapName() !== 'world') islandHaze(undefined, atmo.look.paint ? HAZE_PAINT : HAZE); // (the island's haze lies low: worded into the shaders after the look's, before any is built)
  mountLooks(document.getElementById('look'), atmo.key);
  // the menu (client/menu.js): whom she plays and the settings, chosen while the world is built; online she joins the
  // room only once she has chosen (who she is goes with her first word)
  const clips = new Clips(canvas, hud); // F6: a vertical clip for TikTok, X, Telegram (the developer's: client/clip.js)
  const menu = new Menu(document.getElementById('menu'), document.getElementById('settings'), ['gfx', 'look', 'jolt'].map(id => document.getElementById(id)), { online: isOnline() });
  const pilotComing = isBot() ? (menu.done || menu.choose(isOnline() ? 'guest' : ''), import('./autopilot.js')) : null; // (?bot: the game plays itself)
  const touchComing = !pilotComing && isTouch() ? import('./touch.js') : null; // (a phone: its stick and buttons, fetched only there)
  const day = new DayClock(!!atmo.look.cycle); // the hour (client/day-clock.js): the room's online, the Sim's alone; `low`'s stands
  // What the game is not built without (her low-poly model, the cars') is fetched while the map is built: the
  // network works while the processor builds; awaited where it is needed. Everything else is a detail: fetched after
  // these, read after the first frame, put in when it has come (stream-loader.js); she is let in once all have
  // (loading.js: the start screen says how much has come; the line top right is the stream's from then on)
  stream.stage(renderer, null, scene, camera);
  // (her class is known when her game is read, after the map: a player's is the first open one, asked for now)
  const looksComing = loadLooks();
  loadModels([OPEN[0]]).catch(() => {}); // (one that fails is told where it is awaited, not as a promise nobody waited for)
  // (and her detailed model: fetched while the map is built, from the start screen on, not once the game has begun;
  // read after the first frame as every detail. late-models.js asks for it again and gets this very fetch)
  if (HERO_FINE[OPEN[0]]) loadModel(HERO_FINE[OPEN[0]], PRIO.hers).catch(() => {});
  // (the trees' pictures and the island kit's: they change shaders or are cut into a big texture, so the game begins
  // with them, never puts them on in play; asked for now, they come while the map is built)
  for (const pic of [...treePics(), FLOOR_PIC]) stream.pic(pic, PRIO.first).catch(() => {});
  if (mapName() !== 'world') askKitPics();
  await say('world');
  const sim = new Sim(await loadMap(mapName())), W = sim.world; // (the map this page's server names: client/island.js; the old world's code and data are fetched only for it)
  if (W.hour != null) day.fixed = W.hour; // (a map whose sky stands at its own hour: Neon City's night)
  const old = !W.island; // the old map's own things (its houses and signs, its mountain, its stadium, its decor, the HQ's sign): the island has none
  const view = old ? await import('./old-world-view.js') : null; // (and their drawers: fetched only for it)
  sim.levels = true; // (her level counts: what she earns, the creatures she sees, the spells she has: shared/progress.js)
  // the game online (?online: client/online.js): her game is the arena's, and the server's word puts it right
  const net = isOnline() ? new Online(sim) : null;
  let heardLvl = 0; // her level as the server last said it (0: not yet)
  if (net) sim.noob.mirror = true; // (the trainee island's lessons are judged by her game on the server: shared/noob.js)
  sim.drops.on = true; // (what kills leave lies on the ground: shared/drops.js; online it lies in her game on the server, and her page is sent it: link.js)
  sim.roadEvents.on = !net; // (the road's happenings, alone: shared/road-events.js)
  if (!net) sim.bosses.begin(); // (the field bosses, alone: shared/field-bosses.js; their ways are worked out now, not in her first step)
  // (the start screen's way to the other game: alone → online, online → alone; a click on it is no click into the game)
  // (where the game is online only, the public server, there is no other game to go to)
  Object.assign(document.getElementById('mode'), { href: net ? (onlineOnly() ? './?solo' : './') : './?online', textContent: net ? 'Одиночная игра' : 'Играть онлайн — с другими игроками', hidden: false, onclick: e => e.stopPropagation() });
  // her things, her cards and her pet, kept in this browser between visits (not online: there nothing of hers is hers yet)
  const saver = net ? null : new Saver(sim);
  // (nothing kept: a new game; while the trainee island is shut she begins on the big island in white things: noob.js outfit)
  if (saver) saver.load(new URLSearchParams(location.search).has('at')) === 'none' && outfit(sim), addEventListener('pagehide', () => saver.flush()), menu.whose(sim.hero); // («Продолжить: Лучник · ур. 18»)
  if (!net) sim.quests.begin(); // her tasks (shared/quests.js); a new heroine stands out of the town (online the server begins them: link.js takes its word)
  // the portals to the other map (shared/map-ways.js): she goes through one (the page loads that map; online the room
  // of that map, server/net.js), and one who came through stands before its twin here (online the room's word as well)
  arrive(sim); // (after her first task's start, which puts a new heroine out of the town; her pet comes to her side by itself)
  // (the ship from the trainee island: its sailing is played first, client/noob-view.js)
  const byShip = e => e.key === 'ship' && !!noobView;
  const mapWay = new MapWay(sim, e => (saver && saver.flush(), byShip(e) ? noobView.sail(() => (location.href = wayAddress(e.map, e.key))) : (location.href = wayAddress(e.map, e.key))), byShip);
  // the classes a player may be; the developer (client/dev.js: her wallet, or her own computer) may be DEV_CLASSES
  // (online the server's: NET.classes); online the developer sees the wire's numbers
  if (!net) openClasses(sim, OPEN);
  const develop = () => net || openClasses(sim, DEV_CLASSES);
  const devEl = document.getElementById('dev'), netEl = document.getElementById('net');
  isDeveloper().then(yes => (yes && develop(), yes && clips.start(), (day.dev = yes), devEl && yes && devLine(devEl, yes), netEl && (netEl.hidden = !(yes && net))));
  if (net) menu.ready.then(() => net.connect());

  await say('scene');
  const { outer, buildingMats } = old ? buildScene(scene, W) : { outer: null, buildingMats: [] };
  const farCull = new FarCull(scene); // what stands past the haze is not drawn
  const city = view ? new view.CityChunks(scene, W) : QUIET; // the cities and the roadsides, in squares round the camera
  const farMt = view ? view.farMountain(scene, W) : buildIslandView(scene, W); // (what stands past the loaded land: the old map's mountain; the island whole, and its water)
  camera.far = old ? 9000 : SEEN; // the mountain stands on the horizon from anywhere; on the island, the half-ring of mountains
  camera.updateProjectionMatrix();
  if (view) view.buildStadium(scene, W);
  const land = new Terrain(scene, W); // the land, its trees and grass, in squares round the camera
  const trees = new TreesView(scene, W, renderer); // every tree of the map, tall: the fields', the cities', the forest's
  const forest = new ForestView(scene, W, sun, trees); // the forest's own: the leaves on its ground, its haze, its falling leaves
  const grass = atmo.look.paint ? new Grass(scene, W, atmo.look.paint.grass, land) : null; // the painted look's grass in the wind
  if (grass) dressLand(land.mat, atmo.look.paint.grass); // (and its waves on the meadows past the blades)
  const birds = atmo.look.paint ? new Birds(scene, W) : null; // (and birds over the open land by day)
  const flies = atmo.look.paint ? new Fireflies(scene, W) : null; // (fireflies over the grass by night)
  let fogK = 1, haze = scene.fog.far; // (haze: the open land's own far edge, m; in the forest the fog is nearer)
  atmo.box(sun); // (how far the sun's shadows reach, before the graphics setting fits their edge to it)
  const gfx = new Gfx(renderer, sun); // Low / Medium / High / Ultra: how the map is drawn, never what it is
  gfx.add({
    setQuality: q => {
      fogK = q.fog;
      land.vegR = q.vegR;
      if (land.grassK !== q.grass) for (const c of land.chunks.values()) if (c.grass) land.dropGrass(c);
      land.grassR = atmo.look.paint ? 0 : q.grassR; // (a painted look has its own grass in the wind: grass.js)
      land.grassK = q.grass;
    },
  });
  gfx.add({ setQuality: q => useLook(q === PRESETS.low) }); // the creatures: low-poly models only on «Низкие» (monster-looks.js)
  gfx.add(city);
  gfx.add(trees);
  gfx.add(forest);
  if (!old) gfx.add(/** @type {any} */ (farMt)); // (the island's own things, the lands' and the kits': how far they are drawn)
  if (grass) gfx.add(grass);
  const decor = view ? view.buildGtaScene(scene, W, W.decor) : QUIET; // the sign on the hill, the pier, the airfield, the stunt ramps
  // (the portals inside a real city are not drawn: the game starts in Warsaw now, and a portal there leads nowhere — the
  // copied dungeon-scene.js draws what it is given, so it is given the map with those left out; but the one back to the
  // island, shared/map-ways.js)
  const dungeons = buildDungeons(scene, Object.create(W, { portals: { value: W.portals.filter(p => p.map || !W.realCityAt(p.x, p.z)) } }), () => sim.dungeons.shut); // (the seals: the Sim's word, online the room's)
  if (view) view.buildHq(scene, W); // the sign over the Defenders' HQ in МИД, where she starts
  const noobView = W.noob ? new (await import('./noob-view.js')).NoobView(scene, sim, hud, camera) : null; // the trainee island's lessons, their marker, its chest and its ship (client/noob-view.js)
  const mineView = W.shaft ? new (await import('./mine-view.js')).MineView(scene, sim, hud) : null; // the mine: its rock, its things, its air under the rock, its line (client/mine-view.js)
  const deepView = W.deep ? new (await import('./deep-view.js')).DeepView(scene, sim, hud) : null; // the deep dungeons: the one she is in, its rock, things, air and line (client/deep-view.js)
  if (W.neon) (await import('./neon-view.js')).neonView(scene, W); // Neon City: its greybox (client/neon-view.js)
  if (W.grapelz) (await import('./grapelz-view.js')).grapelzView(scene, W); // the starting world of Grapelz: the port, the Tract's things, Город Надежды's wall and towers (client/grapelz-view.js)
  buildDrillNames(scene, W); // (the names and levels over the drill line's dummies: client/drill-names.js)
  gfx.add({ setQuality: q => setPictures(q.pics) }); // the pictures of the land and of the real cities: none on «Низкие» (real-city-pics.js), on either map
  const realCities = view ? view.buildRealCities(scene, W, atmo) : QUIET; // Minsk and Warsaw, each built when the camera comes into it
  gfx.apply();
  gfx.mount(document.getElementById('gfx'));
  const warm = prewarm(renderer, scene, camera); // shaders built before their things come into view
  const firstSight = new FirstSight(scene, camera); // and every thing drawn once when it is made, not when she turns to it
  const loading = new Loading(stream, firstSight, document.getElementById('details')); // the start screen holds her until all of it is done
  const sky = new DayNight(scene, sun, W, buildingMats);
  atmo.stage({ renderer, scene, sun }, sky); // its light by the hour, its sky, the sky's pictures its cars mirror
  const weather = atmo.look.paint && atmo.look.paint.weather ? new Weather(scene, atmo, W.seed) : null; // a storm front comes and goes, by the room's step (shared/weather.js): the painted looks'
  const gloom = old || !atmo.look.paint ? null : (await import('./gloom.js')).gloomSky(atmo, scene); // the sky by the land: heavier and darker towards МИД (client/gloom.js; the painted looks')
  land.update(sim.hero.x, sim.hero.z, 0, true); // (the land round where she starts, all at once)
  if (grass) grass.update(sim.hero, true); // (and its grass: it takes the land's colours)
  await say('city');
  scene.fog.far = haze = FOG.far * fogK; // (the haze of the graphics chosen, from the first frame: the city is built as far as it lets one see)
  for (let i = 0; i < CITY_ASKS; i++) realCities.update(sim.hero); // (not a tile at a time before her eyes as the game begins)

  await say('models');
  const models = await loadModels([...new Set([OPEN[0], sim.hero.cls])]); // (asked for at the start; the developer's other class now)
  const npcs = new NpcViews(scene, W, filesOf(models.hero), sim.quests); // the people of the places (the elder of Hope; those who walk the town: hope-folk.js): their marks from the first frame, each when his model has come
  await looksComing; // which look the creatures are drawn in, and the models there are for it
  await stream.first(); // (and the trees' pictures: put on their materials before the first frame builds their shaders)
  atmo.dress(models.cars);
  dressFigure(Object.values(models.hero)); // (the painted look: her figure's rim and its light at night)
  const night = atmo.look.lights ? new NightLights(scene, W, atmo.look.lights, models.cars) : null; // the city's lights (and her headlights: a light the shaders are built with from the first frame)
  const heroView = new HeroView(scene, models.hero, models.fine);
  const folk = Object.values(npcs.people).map(p => p.at), gaze = { x: 0, y: 0, z: 0 }; // (whom she may look at while she stands: hero-life.js)
  const carViews = new CarViews(scene, models.cars);
  const cityLife = new CityLifeView(scene); // a real city's people and trams (city-life-view.js; their models come after the game has begun)
  const dummyViews = sim.dummies.map(d => new DummyView(scene, d));
  const monsterViews = new MonsterViews(scene);
  warmLooks(model => renderer.compileAsync && renderer.compileAsync(model, camera, scene).catch(() => {})); // (the creatures' shaders, built as their models come: not at the first fight)
  const glow = new Glow(renderer, scene, camera); // what is of magic and of a blow shines (not on the lowest graphics)
  monsterViews.glow = glow.root; // (the spirits' sparks and lights are of what glows: wisp-fx.js)
  gfx.add(glow);
  const hopeVillage = hopeLate(scene, W, models.hero, atmo.look.lights ? atmo.look.lights.neon : null, glow.root, sim, !net); // the village of Hope alive (its would-be heroes, its board and signpost), the town, its wall and gate: all fetched after the game has begun
  gfx.add(hopeVillage); // (its walls' dress by the preset)
  const beach = W.begin && !old ? new (await import('./beach-dress.js')).BeachDress(scene, W, glow.root) : null; // the beach where the game begins: its grass, shells, stones, tracks, signpost and lights (client/beach-dress.js)
  if (beach) gfx.add(beach);
  const fightFx = new FightFx(glow.root, new Numbers(scene), document.getElementById('flash')); // the look of a blow
  gfx.add(fightFx);
  const bladeFx = new BladeFx(glow.root, sim, heroView); // the blade's katana: its ribbon, the waves of her cuts, the whirl, the streaks and after-images
  gfx.add(bladeFx);
  const archerFx = new ArcherFx(glow.root, sim, heroView); // the archer's arrows, traps and rains, their sparks and flashes
  gfx.add(archerFx);
  const assassinFx = new AssassinFx(glow.root, sim, W); // the assassin's daggers, marks, smoke and signs
  gfx.add(assassinFx);
  const kineticFx = new KineticFx(glow.root, scene, sim, W, heroView); // Лерони's blade of light, its light on the ground, the wave of her push
  gfx.add(kineticFx);
  const healerFx = new HealerFx(glow.root, sim, W, heroView, (x, y, z, text, kind) => fightFx.number(x, y, z, text, kind)); // the healer's bolts, heals, shields and sanctuary
  gfx.add(healerFx);
  const tameFx = new TameFx(glow.root, W, monsterViews); // the taming: the circle under the creature, the thread to it, her mark
  const dropsView = new DropsView(glow.root, scene, document.getElementById('hud')); // what lies on the ground: the thing, its beam in its tier's colour
  let things = /** @type {import('./things.js').Things | null} */ (null); // the things' models, a thing's card, what she wears seen on her: they come after the page's start, as bossFx
  import('./things.js').then(m => (game.things = things = new m.Things(scene, heroView, dropsView, /** @type {HTMLElement} */ (document.getElementById('thing')), !!renderer.isWebGLRenderer)), e => console.error('things.js', e)); // what lies on the ground: the thing, its beam in its tier's colour
  const chestsView = new ChestsView(glow.root, scene, sim); // the chests lying about the island: shut, opening, their burst (shared/chests.js)
  const roadView = new RoadView(scene); // the road's small happenings: their things by the road (shared/road-events.js)
  const chestFeed = new ChestFeed(document.getElementById('loot'), sim); // what came out of a chest, listed on the right
  const enchantFx = new EnchantFx(glow.root, scene, heroView); // her weapon's glow by its enchanting (shared/enchant.js)
  const juice = new JuiceFx(glow.root, sim, heroView, fightFx); // a blow felt: its star, the shock rings, the ribbons, the picture held a moment
  let bossFx = null; // a leader's blows felt: dust, cracks, the shake (its acting: boss-act.js); it comes after the page's start, long before a fight
  import('./boss-fx.js').then(m => (game.bossFx = bossFx = new m.BossFx(scene, fightFx)), () => {});
  juice.mount(document.getElementById('jolt')); // (the player's choice: the picture held and shaken, or not)
  const kills = new Kills(document.getElementById('kills'), sim); // the creatures she has felled since the page was opened
  const classPick = new ClassPick(document.getElementById('classes'), document.getElementById('classNote'), sim); // the choice of her class, while the game stands
  // her order to the pet: the ray from the camera through the middle of the screen (the Sim finds what it meets)
  const aim = new THREE.Vector3(), ray = () => (camera.getWorldDirection(aim), { x: camera.position.x, y: camera.position.y, z: camera.position.z, dx: aim.x, dy: aim.y, dz: aim.z });
  const cam = new FollowCam(camera, W, sim.hero.yaw);
  const aimDot = /** @type {HTMLElement} */ (document.getElementById('aimDot')); // the archer's dot in the middle of the screen: where her arrows go
  const input = new Input(canvas);
  const inventory = new Inventory(/** @type {HTMLElement} */ (document.getElementById('inv')), input, hud); // her bag's window (I)
  const talk = new TalkScene(W, camera); // a talk played as a scene (client/talk-scene.js): while it plays it holds her keys and the camera
  const questView = new QuestView(sim, hud, talk); // her task's line, the news of it, the talk's lines (client/quest-view.js)
  const specView = new SpecView(sim, talk); // the elder's ways at the change of class, and her answer (client/spec-view.js)
  // the daily boss's board by the challenge stone, and her choice (client/daily-view.js: fetched after the game has begun)
  let dailyView = /** @type {import('./daily-view.js').DailyView | null} */ (null);
  if (W.dailyStone) import('./daily-view.js').then(m => (dailyView = new m.DailyView(sim, talk))).catch(e => console.error('daily-view.js', e));
  // a waystone's board, and the town she chose (client/way-board.js: fetched after the game has begun)
  let wayBoard = /** @type {import('./way-board.js').WayBoard | null} */ (null);
  if (W.sites && W.sites.length) import('./way-board.js').then(m => (wayBoard = new m.WayBoard(sim, talk))).catch(e => console.error('way-board.js', e));
  const intro = new Intro(sim, talk, !!net); // a new heroine's opening film, once (client/intro.js)
  const journal = new JournalView(sim, hud, talk); // her journal on J: her tasks, the world's notes (client/journal.js)
  const progressHud = new ProgressHud(sim, net, input); // her rank, level and experience; the developer's keys for her level
  // V: the creatures' look, in turn (the picture's own choice: the Sim knows nothing of it)
  // the sounds of what happens in the Sim; a browser lets them be heard only after her first click or key. N: off and on (M is the map)
  const sound = new Sound(sim);
  menu.sound = sound; // (the settings' sound line)
  const lootFx = new LootFx(dropsView, juice, sound, document.getElementById('hud')); // the moment a drop becomes hers: its pop, its line, a rare one's wave and glow, a gold one's fanfare
  const pilot = pilotComing ? new (await pilotComing).Pilot({ sim, net, input, cam, talk, sound, hud: /** @type {HTMLElement} */ (document.getElementById('hud')), ready: loading.ready }) : null;
  const worldMap = new WorldMap(document.getElementById('map'), W); // the map of the world, M
  const touch = touchComing ? new (await touchComing).Touch({ sim, input, cam, talk, journal, worldMap }) : null; // (a phone: fingers give the keys)
  const farm = new MapZone(worldMap, mapName()); // the auto-battle's farm zone, painted on the map (client/map-zone.js)
  const auto = pilot ? null : new AutoView({ sim, net, input, cam, hud, journal, touch, farm }); // the auto-battle: B, a phone's «Ещё»; a task pressed in the journal (client/autobattle.js)
  if (auto) questView.auto = () => auto.on; // (its side tasks' talks are no scenes while it plays)
  for (const first of ['pointerdown', 'keydown', 'touchend']) addEventListener(first, () => sound.wake()); // (a finger lets the sound be heard only as it is lifted)
  addEventListener('keydown', e => e.code === 'KeyN' && !e.repeat && !e.ctrlKey && input.locked && hud.note(sound.toggle() ? 'Звук включён' : 'Звук выключен'));
  // the step the day's hour is of: the room's online (as her page draws the others, and on to now), the Sim's alone
  const dayStep = () => (net ? Math.max(0, net.link.at) + NET.behind : sim.tick);
  addEventListener('keydown', e => { const said = !e.repeat && (day.key(e.code, dayStep()) || (weather && weather.key(e.code, day.dev))); if (said) hud.note(said); }); // (the developer's: client/day-clock.js, client/weather.js)
  if (net) net.dress({ scene, glow, models, gfx, sound, hud: document.getElementById('hud'), net: netEl, players: document.getElementById('players') }); // (the others are drawn with what is built)
  lateModels({ models, heroView, npcs, hopeVillage, bladeFx, net, cityLife, W }, sim.hero.cls); // (her detailed model, the other classes', the people's: after the game has begun)

  // where things are at a step: what is drawn is blended between two of them. Only the cars near her are kept
  const pose = () => {
    const { hero: h, cars } = sim, near = new Map();
    for (const c of cars)
      if (Math.abs(c.x - h.x) < DRAW_CARS && Math.abs(c.z - h.z) < DRAW_CARS) near.set(c.id, { c, x: c.x, y: c.y, z: c.z, yaw: c.yaw, speed: forwardSpeed(c) });
    return { hero: { x: h.x, y: h.y, z: h.z, yaw: h.yaw }, cars: near, inCar: h.inCar, air: h.air };
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const blend = (a, b, t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t), yaw: a.yaw + turnTo(a.yaw, b.yaw) * t });

  let before = pose(), now = before, owed = 0, last = performance.now(), played = false, wasPlaying = false;

  function frame(time) {
    requestAnimationFrame(frame);
    if (gfx.pace.skip(time)) return; // «Кадры»: this refresh is not drawn (its time goes to the next frame's dt)
    const dt = Math.min(Math.max(0, time - last) / 1000, MAX_FRAME), t = time / 1000;
    last = time;
    const playing = input.playing; // (the mouse is the game's, or the map's while it is open: the game runs on under it)
    // (online, once she has played the start screen does not come back over the game: the others play on, and two
    // windows of one computer are two players side by side; a click into the window takes the mouse again)
    if (net && wasPlaying && !playing) hud.note(TEXT.again);
    wasPlaying = playing;
    played = played || playing;
    if (playing) menu.played(); // (a new heroine, or one off the ship, has clicked into the game: the start screen is the pause's from now on)
    // (online, after Esc the menu comes back over the game, which plays on: input.paused)
    // (and until the game is whole her start screen says how much has come: client/loading.js)
    const whole = loading.update(time);
    hud.start(!menu.done ? (whole ? TEXT.menu : `${TEXT.menu} · ${loading.text()}`) : (net && net.wait) || (playing || (net && played && !input.paused) ? '' : !whole ? loading.text() : menu.go ? TEXT.go : net ? TEXT.online : TEXT.play));
    classPick.update(!playing, dt);
    // (online the game does not stand while she is on the start screen: the others play on, and so does her game,
    // with no key pressed; what the server said since the last frame puts it right first)
    if (net) net.receive();
    // (the server's word of her level, once it has come: noted for this browser's next visit; and a page that guessed
    // her map wrong, a new heroine on the big island or an old one on the trainee island, goes to the right one)
    if (net && net.link.stats.snaps && sim.hero.lvl !== heardLvl) {
      const to = heardLvl ? (hearLevel(sim.hero.lvl), null) : rightMap(sim.hero.lvl);
      heardLvl = sim.hero.lvl;
      if (to) return void location.replace(to);
    }
    intro.update(playing && !sim.hero.dead); // (the film begins as she first plays: from this frame her keys are held)
    const bow = sim.hero.cls === 'archer' && !sim.hero.inCar && !sim.hero.dead;
    aimDot.hidden = !bow || !playing || talk.on;
    if (playing || net) {
      owed += dt * (net ? net.link.pace : 1);
      if (talk.on) input.pressed.clear(); // (what she presses during a talk is not done after it)
      if (talk.swallow) input.pressed.delete(talk.swallow), (talk.swallow = ''); // (nor the key that answered its question)
      // (the archer's aim up or down: the slope to what the middle of the screen looks at, once a frame; client/aim.js)
      const tilt = bow && playing ? tiltOf(W, sim.hero, sim.monsters.near, ray()) : 0;
      for (; owed >= TICK; owed -= TICK) {
        before = now;
        const inp = playing && !talk.on && !(noobView && noobView.sailing) ? (pilot ? pilot.take() : input.take(cam.yaw, ray, spellsOf(sim.hero), tilt)) : { ...NO_INPUT, aim: cam.yaw };
        inp.spec = specView.take(); // (her answer to the elder: a key of hers, sent online as the rest)
        inp.daily = dailyView ? dailyView.take() : null; // (the boss of the day she chose at the stone: the same)
        const way = wayBoard && wayBoard.take(); // (the town she chose at a waystone: an asking, as her bag's)
        if (way) inp.bag = way;
        if (net) net.step(inp);
        else sim.step(inp);
        now = pose();
      }
    }
    const part = owed / TICK;
    juice.take(sim); // (a heavy blow has just landed: what is drawn now is held a moment, juice-fx.js)
    // (on the step she gets in or out she jumps between the seat and the door, and on the step she leaves the ground
    // or lands her height changes its rule: those steps are not blended)
    const leapt = Math.hypot(now.hero.x - before.hero.x, now.hero.z - before.hero.z) > LEAPT;
    const hero = juice.keep('hero', before.inCar || now.inCar || before.air !== now.air || leapt ? now.hero : blend(before.hero, now.hero, part));
    // (a car that was not there a step ago, a new one of the street or one she has just come near, is drawn where it is)
    const cars = juice.keep('cars', [...now.cars.values()].map(p => {
      const was = before.cars.get(p.c.id) || p;
      return { c: p.c, at: blend(was, p, part), speed: mix(was.speed, p.speed, part) };
    }));
    fightFx.take(sim);
    const moved = (playing || net) && !juice.holding ? dt : 0; // paused, or the picture held at a heavy blow: nothing is animated either (online nothing is paused)
    const lively = fightFx.stop > 0 ? 0 : moved; // (a blow has just landed: the creatures' picture stands a moment)
    heroView.look = gazeOf(sim, camera, folk, gaze);
    if (!juice.holding) heroView.update(sim.hero, hero, moved); // (held: her pose too)
    carViews.update(cars, W, moved);
    if (net) sim.peds.list = /** @type {any} */ (net.link.pedsAt(dayStep() + part)); // (online the street's people are the room's: link.js)
    cityLife.update(sim, camera.position, moved, ((sim.trams.at ?? sim.tick) + part) * TICK);
    sim.dummies.forEach((d, i) => dummyViews[i].update(d, moved));
    if (!juice.holding) monsterViews.update(sim, camera.position, lively, t);
    if (bossFx) bossFx.take(sim, monsterViews, camera, lively);
    npcs.update(moved, hero, talk.speaker, sim.quests.side, part); // (and the marks over their heads, the things of her side tasks; those who walk, where they are)
    if (beach) beach.update(sky.night, t);
    hopeVillage.update(moved, (net ? dayStep() : sim.tick + part) * TICK, hero, sky.night); // (the people's step is the game's: the room's online; the town's lamps by the hour)
    const mine = now.inCar ? cars.find(k => k.c === sim.car) : null; // the one she drives
    const feet = mine ? { x: mine.at.x, y: carViews.of(mine.c).y, z: mine.at.z } : { x: hero.x, y: heroView.y, z: hero.z };
    const yawWas = cam.yaw, distWas = cam.dist, look = pilot ? pilot.look(dt) : touch ? touch.look(dt) : input.look();
    if (!talk.on && !(noobView && noobView.sailing)) cam.update(dt, look, feet, mine ? { yaw: mine.at.yaw, speed: mine.speed } : null); // (a talk holds the camera)
    // (a jerk of the camera goes into the F8 log with what it was: a turn, with the mouse's own move of that frame —
    // a hand's flick goes on the same way over several frames, a false move stands alone — or its distance)
    if (playing && Math.abs(turnTo(yawWas, cam.yaw)) > JERK.yaw) window.REC?.note('камера', `рывок ${turnTo(yawWas, cam.yaw).toFixed(2)} рад (${mine ? 'машина' : 'пешком'}), мышь за кадр ${look.x},${look.y}, кадр ${(dt * 1000).toFixed(0)} мс`);
    talk.update(dt, cam, { x: hero.x, y: heroView.y, z: hero.z, yaw: hero.yaw }, playing && !sim.hero.dead); // (the talk's camera, bars and line; it ends if the game stands)
    fightFx.update(sim, camera, { x: hero.x, y: heroView.y, z: hero.z, yaw: hero.yaw }, moved); // (after the camera is put: it shakes it)
    bladeFx.update(sim, camera, { x: hero.x, y: heroView.y, z: hero.z, yaw: hero.yaw }, moved);
    archerFx.update(sim, { x: hero.x, y: heroView.y, z: hero.z, yaw: hero.yaw }, moved, camera);
    assassinFx.update(sim, camera, { x: hero.x, y: heroView.y, z: hero.z, yaw: hero.yaw }, moved);
    kineticFx.update(sim, camera, { x: hero.x, y: heroView.y, z: hero.z, yaw: hero.yaw }, moved);
    healerFx.update(sim, camera, { x: hero.x, y: heroView.y, z: hero.z, yaw: hero.yaw }, moved);
    tameFx.update(sim, { x: hero.x, y: heroView.y, z: hero.z }, camera.position, moved);
    dropsView.update(sim, t, camera, { x: hero.x, y: heroView.y, z: hero.z }, moved);
    lootFx.update(sim, camera, { x: hero.x, y: heroView.y, z: hero.z }, moved, things && things.wear);
    chestsView.update(sim, { x: hero.x, y: heroView.y, z: hero.z }, camera.position, moved, t);
    roadView.update(sim);
    chestFeed.update(sim);
    enchantFx.update(sim, camera.position, dt, t);
    juice.update(sim, camera, { x: hero.x, y: heroView.y, z: hero.z, yaw: hero.yaw }, dt, moved);
    if (bossFx) bossFx.update(moved);
    if (net) net.update(moved, camera, hero); // (her keys go; the others are drawn, heard, named)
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
    farMt.update(eye, land.loadR, t, sky.night); // (the island's spire glows by the hour: the night of the frame before)
    if (day.on) game.clock = clockAt(day.hour(net ? dayStep() : sim.tick + part), DAY); // (a look whose day goes round)
    if (gloom) gloom.update(eye.x, eye.z, dt); // (after the map's fog is set, before the weather's murk and the day's light)
    if (weather) weather.update(net ? dayStep() : sim.tick + part, !!W.dunAt(eye.x, eye.z), camera); // (after the map's fog is set, before the day's light: the rain's murk, the storm's tint)
    sky.update(game.clock, feet, eye);
    atmo.update(); // (the look's light: after the day has set its own, before the forest and a dungeon blend theirs in)
    decor.update(t, eye, null, null, sky.night);
    if (outer) outer.update(eye, t, sky.night);
    dungeons.update(t, eye, sky);
    if (mineView) mineView.update(t, eye, sky); // (after the sky and the dungeons: the dark under the rock is its own)
    if (deepView) deepView.update(t, eye, sky);
    realCities.update(eye);
    forest.update(eye, feet, dt, moved, t, sky.night); // (after the sky and the dungeons have set the light and the haze: it blends its own in)
    trees.update(eye, dt); // (after the forest's haze: what stands behind it is not drawn)
    if (grass) grass.update(eye);
    if (birds) birds.update(eye, t, dt, sky.night);
    if (flies) flies.update(eye, t, sky.night);
    sound.air('forestAir', forest.deep);
    if (night) night.update(sky.night, eye, scene.fog.far, dt, cars, carViews, mine && { at: mine.at, view: carViews.of(mine.c) });
    warm(time);
    dungeons.warm(renderer, camera); // (once: what the map hides while it is far, the portals and the dungeons, has its shaders built now)
    if (view) view.cityUniforms.uNight.value = sky.night;

    hud.update(sim, dt);
    if (auto) auto.update();
    if (touch) touch.update(playing);
    if (pilot) pilot.update(dt);
    mapWay.update();
    inventory.update(sim, input.bag && playing);
    if (things) things.update(sim, { x: hero.x, y: heroView.y, z: hero.z }, t, inventory, camera.position);
    progressHud.update(dt);
    questView.update();
    if (noobView) noobView.update(dt, t);
    specView.update();
    if (dailyView) dailyView.update();
    if (wayBoard) wayBoard.update();
    if (!net) sim.daily.day = dayOf(Date.now()); // (today, alone by the browser's clock; online the room's word: the Sim has no clock)
    journal.update();
    kills.update(sim, dt);
    worldMap.update(sim, input.map && playing, dt, !playing);
    if (saver) saver.update(dt);
    camera.updateMatrixWorld();
    farCull.update(camera, scene.fog.far);
    firstSight.before(time, playing ? FIRST.play : FIRST.start);
    glow.render();
    window.REC?.drawn?.(); // (the F8 video copies the frame just drawn: client/rec.js)
    clips.drawn(); // (and F6's clip: client/clip.js)
    firstSight.after();
    gfx.frame(playing, dt);
    stream.frame(time, playing); // (the details that have come: one read, one picture sent, the line of how much is left)
  }

  // a click takes the mouse (not before she has chosen whom she plays, nor before the game is whole: loading.js)
  const lock = () => menu.done && loading.done && input.capture();
  for (const el of [canvas, document.getElementById('start')]) el.addEventListener('click', lock);
  // the pause's menu (client/menu.js): what its lines do (once the game is whole: the map and the bag run it under them)
  loading.ready.then(() => menu.give({ resume: lock, map: () => input.openFree('map'), bag: () => input.openFree('bag'), journal: () => (journal.open || journal.toggle(), lock()), keep: () => saver && saver.flush() }));
  requestAnimationFrame(frame);
  landed();
  splashDone(); // (the menu answers from now on: client/splash.js)
  const landmarks = view ? view.buildLandmarks(scene, W) : null; // (the city's known buildings: they come when they come, nobody waits)

  // the F8 log's line a second: where she is and what the camera does (client/rec.js)
  if (window.REC) window.REC.mouse = from => input.trace.since(from); // (the mouse frame by frame: client/mouse-trace.js)
  if (window.REC)
    window.REC.state = () => ({
      x: sim.hero.x, y: sim.hero.y, z: sim.hero.z, inCar: sim.hero.inCar, air: sim.hero.air, kmh: sim.hero.inCar ? Math.hypot(sim.car.vx, sim.car.vz) * 3.6 : 0,
      camYaw: cam.yaw, camPitch: cam.pitch, camDist: cam.dist, fov: cam.fov, fog: scene.fog.far,
      hp: sim.hero.hp, monsters: sim.monsters.near.length, pet: sim.pet.it ? `${sim.pet.it.kind} ${sim.pet.it.lvl}` : '', raid: sim.raid.on ? sim.raid.on.boss.kind : '',
      cars: sim.cars.length, drivers: sim.cars.filter(c => c.driver).length, drawn: carViews.views.size, tick: sim.tick, notDrawnYet: firstSight.waiting, hour: +sky.hour.toFixed(2),
      ...(net ? net.rec() : {}),
    });

  // for the browser's console and the page's test: look at the game's state, or drive it by hand
  // (clock: the hour shown, s of the day's clock; a picture-taker sets it: tools/headless/city-shots.mjs)
  // (the day's clock: it goes round in a look with a `cycle`, from the room's step — `day`; in `low` it stands at noon)
  const game = { menu, pilot, auto, touch, clips, clock: W.hour != null ? clockAt(W.hour, DAY) : atmo.clock(NOON), day, weather, gloom, night, grass, birds, flies, look: atmo, sim, cam, input, renderer, scene, camera, trees, isle: old ? null : farMt, land, talk, specView, npcs, forest, heroView, carViews, cityLife, monsterViews, fightFx, bossFx: null, bladeFx, archerFx, assassinFx, kineticFx, healerFx, tameFx, dropsView, lootFx, chestsView, chestFeed, inventory, sound, worldMap, develop, classPick, glow, firstSight, loading, saver, net, landmarks, progressHud, juice, kills, frame, intro, journal, farm, enchantFx, mineView, deepView, things: /** @type {any} */ (null), details: stream, get wayBoard() { return wayBoard; } };
  Object.assign(window, { game });
  return game;
}
