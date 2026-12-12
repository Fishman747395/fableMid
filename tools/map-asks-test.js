// «A map answers what the game asks», on BOTH maps:  node tools/map-asks-test.js ["a part of a test's name"]
// The game has five maps: the old world (shared/old-map.js buildMap), the island (shared/island.js buildIsland), the
// trainee island (shared/noob-island.js buildNoob: an island as the big one is, held to its answers), the mine
// (shared/mine-map.js buildMine: an island's shell with the mine laid over it, held to the same answers) and the deep
// dungeons (shared/deep-map.js buildDeep: the same shell with MID's six dungeons laid over it). The Sim,
// the room and the page ask a map by the names of its members (`W.groundAt`, `W.roads`, ...). This holds both maps to
// the same answers:
//   1. every member the game's code reads of a map is there on both, of one kind (a function, a list, a number), or
//      is listed below with the reason one map has it and the other has not (and then the code asks behind a guard);
//      a new `W.something` in the game's code fails here until it is on both maps or in a list;
//   2. the same questions asked of each map get answers of the same form, and the game is played on each: the Sim
//      alone, and a room with a player.
// Nothing here uses luck.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TICK, HERO } from '../shared/config/core.js';
import { startOf, carStartOf, carLand, floorAt, footWall, pushOut, isFree, freeSpot } from '../shared/map.js';
import { buildMap } from '../shared/old-map.js';
import { buildIsland, loadMap, MAPS } from '../shared/island.js';
import { buildNoob } from '../shared/noob-island.js';
import { buildMine } from '../shared/mine-map.js';
import { buildDeep } from '../shared/deep-map.js';
import { buildNeon } from '../shared/neon-map.js';
import { buildGrapelz } from '../shared/grapelz-map.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { Room } from '../server/room.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAP = { world: buildMap(), island: buildIsland(), noob: buildNoob(), mine: buildMine(), deep: buildDeep(), neon: buildNeon(), grapelz: buildGrapelz() };
const tests = [], test = (name, fn) => tests.push({ name, fn });
const input = over => ({ ...NO_INPUT, ...over });

// What only the old world has: the game asks for it only where it has made sure it is there (the reason says where).
const OLD_ONLY = {
  decor: 'the airfield, the pier, the police station: monsters.js place() and map.js startOf ask behind `W.decor` / `W.start`; police.js bust() only with stars, which need drivers; the page draws it only on the old map (game.js)',
  home: 'Warsaw: traffic.js parkedLife and monsters.js place() return before it on a map without; the page asks `W.home &&`',
  hq: 'the Defenders\' HQ in МИД: map.js startOf asks it only of a map with no `W.start`; hq-view.js is built only on the old map (game.js)',
  stadium: 'the old city\'s stadium: built only on the old map (game.js)',
  kiosk: 'the old world\'s kiosk: scene.js, built only on the old map',
  lighthouse: 'the port\'s lighthouse: scene-outer.js, built only on the old map', CELL: 'the old city\'s grid: scene-outer.js', BLOCK: 'the old city\'s grid: scene-outer.js',
  rampAt: 'the stunt ramps: gta-scene/stunts.js, built only on the old map',
  under: 'what is dug under the land: only the old world digs (under.js, imported by old-map.js); the island answers W.underAt with null',
  underDoors: 'the entrances of Warsaw\'s underground: under-ways.js near() returns before it on a map without', subway: 'Warsaw\'s metro trains: metro-ride.js near() returns before it on a map without',
  shopRoom: 'the shop room under Warsaw: shops.js near() returns before it on a map without; the page builds it only `W.shopRoom ?` (real-city-scene.js)', shopDoors: 'the shops\' street doors in Warsaw: asked only after `W.shopRoom` (shops.js near)',
  stationHall: 'the Central station\'s hall under Warsaw: station.js near() returns before it on a map without; the page builds it only `W.stationHall ?`', stationDoors: 'the Central station\'s street doors: station.js, behind `W.stationHall`',
  pedLoops: 'the walks of the people of a city\'s streets: peds.js steps them only in a real city (W.realCityAt is null on the island)', peds: 'how many walk a city: peds.js, only in a real city',
  coastZ: 'the old world\'s builder (roadside.js)', lots: 'the old world\'s builder (roadside.js)', mesas: 'the old world\'s builder (roadside.js)',
};
// What another branch is giving the island now (merged: move it to ISLE_ONLY): on no map yet, never on the old world.
const COMING = {
  mine: 'the mine\'s door on the big island, where the island\'s plan puts it (the world\'s rebuild): map-ways.js mineWay asks `W.mine ||` and stands it by the start while it is not there',
  dunDoors: 'the deep dungeons\' doors on the big island, where the island\'s plan puts them (the world\'s rebuild): map-ways.js deepWays asks `W.dunDoors ?` and stands them in a row by the start while it is not there',
};
// What only the island has.
const ISLE_ONLY = {
  dailyStone: 'the challenge stone of the daily boss by Город Надежды (daily-arena.js): the old world has no such town; daily-fight.js asks `!!s &&`',
  mine: 'the mine\'s door by Тихая Гавань (island.js): the mine is a map of its own, entered from the big island alone',
  dunDoors: 'where she stands before each dungeon\'s door of the plan (island-doors.js): for the builder of the dungeons\' own map, entered from the big island alone',
  byHope: 'the plan\'s places by Город Надежды of the portals and of the daily boss\'s stone (island.js): read by the island\'s own builders alone (map-ways.js islandWays, daily-arena.js, town.js)',
  dailyArenas: 'the daily boss\'s arenas over the island\'s sea (daily-arena.js): reached only from the stone, which the old world has not',
  drill: 'the drill line of dummies (island-drill.js): the island\'s; the page names them (client/drill-names.js) where a map has one',
  begin: 'where the game begins on the island, by the drill line (island-drill.js); the old world begins at its HQ (map.js startOf)',
  harbour: 'the ruined port where the game begins on the big island (island-harbour.js): the island\'s alone; read only behind `W.harbour` (beach-scatter.js, client/beach-dress.js, client/harbour-view.js)',
  beginCar: 'her car where the island\'s game begins (island-drill.js); the old world\'s waits by its HQ (map.js carStartOf)',
  island: 'the generated world: the page draws its far land and its water from it (client/island.js), built only there (game.js)',
  start: 'a map that says where the game begins: map.js startOf asks `W.start ||`', carStart: 'as `start`: map.js carStartOf',
  waterAt: 'the island\'s water over a place (island-water.js: its edge, its zones); the page\'s grass asks `W.waterAt &&` (terrain.js, grass.js)',
  bedAt: 'the roads\' beds in the island\'s land: island-land.js heightAt asks `W.bedAt ?` (the old map cuts its roads\' beds in its own heightAt)',
  roadNotes: 'what of the generator\'s ways could not be made a road as it should: island-roads.js writes it for the tests',
  lotCut: 'the places\' lots levelled into the island\'s land: island-places.js gives it, island-land.js asks `W.lotCut ?`',
  sites: 'the island\'s places as they are built (island-places.js): the page draws them only there (client/island-places.js, game.js); the old map\'s are its villages and cities',
  props: 'the island\'s lands\' own things (island-props.js: hoodoos, crystals, dead trees), their walls in W.solids as every wall: the page draws them only there (client/island-props.js `W.props ?`)',
  kits: 'the first zone\'s kits (island-kits.js: houses, farms, camps, piers, what stands by a door), their walls in W.solids as every wall: the page draws them only there (client/island-kits.js `W.kits ?`)',
  dress: 'the ground the island\'s kits wear and what it says of what grows (island-kits.js W.dress): asked only by the island\'s own builders (island-flora.js, island-props.js) and its page (client/island-dress.js, island-ground.js `W.dress`)',
  placeBy: 'm to the nearest place of the island\'s plan: island.js gives it, island-props.js alone asks it',
  riseAt: 'where one who fell rises, on a map with safe places of its own: map.js riseOf asks `W.riseAt ?` (the old map: where the game begins)',
  packs: 'a map that says where its packs stand (island-packs.js): monsters.js place() asks `W.packs` first (the old map lays them round its cities)',
  packsLeft: 'how many of the generator\'s packs found no free place: island-packs.js writes it for the tests',
  street: 'false on the island: no traffic lives on its roads yet; traffic.js streetLife asks `=== false` (the old map says nothing: its street lives)',
  settlements: 'the zone\'s settlements as the quests name them (settle-places.js settleData): the island\'s alone; the map\'s card asks `W.settlements || []` (client/map-cards.js)',
  questPlaces: 'the zone\'s quest places (settle-places.js settleData): the island\'s alone; the map\'s card asks `W.questPlaces || []`',
  stops: 'the first zone\'s stops at their lanes\' ends (island-stops.js stopData): the island\'s alone; the quests and the map\'s card ask `W.stops || []`',
  stopLinks: 'which stop a host\'s task names (island-stops.js): the island\'s alone; quest-places.js asks `W.stopLinks || {}`',
  villas: 'the villas the creatures hold (villas.js villaLots): the island\'s alone; island.js, the page (client/villa-view.js) and the map\'s card ask `W.villas || []`',
  glens: 'the glens by the start (glens.js glenLots): the island\'s alone; its builders, the page (client/glens.js) and the map\'s card ask `W.glens || []`',
  nooks: 'the quiet nooks by the start (glens.js glenLots): the island\'s alone; asked as `W.glens`',
  villaAt: 'the villa a body is in (villas.js villaWalls): asked by villas.js alone',
  storeyOf: 'the storey of a house a body is on (villas.js): storeys.js sameStorey asks `!W.storeyOf ||` (a map with no such house: everybody is on the ground)',
  wayTo: 'a body\'s next place on its way to another through a house\'s door and stairs (villas.js): monsters.js asks `W.wayTo ?` (the old map: straight at it)',
  bossName: 'a villa\'s boss\'s own name (villas.js): dungeons.js titleOf asks `W.bossName ?`',
  questKits: 'what settle-places.js laid where, for its own settleData: the island\'s builders alone ask it',
  town: 'the half-abandoned town by Город Надежды (town.js: its houses\' boxes in W.solids as every wall, its packs in W.packs, its chests by chests.js townSpots): the island\'s alone; town.js and chests.js ask `if (!town)`, the page draws it only `W.town ?` (late-models.js, client/town-view.js)',
  infra: 'the infrastructure by the roads and round Город Надежды (infra.js: its walls in W.solids as every wall): the island\'s alone, laid over it last; infra.js sets it null on a map with no roads or packs of the island\'s, graves.js asks `I ?`, island-flora.js, client/terrain.js, grass.js and hope-late.js `W.infra &&`',
  atown: 'the abandoned town by the Tract, Old Brod (atown.js: its houses\' boxes in W.solids as every wall, its packs in W.packs): the island\'s alone; atown.js asks `if (!town)`, island-flora.js and client/terrain.js `W.atown &&`, the page draws it only `W.atown ?` (late-models.js, client/atown-view.js)',
  darkBoss: 'is a creature the abandoned town\'s boss (atown.js: the page draws it as a land\'s boss): the island\'s alone; client/monster-views.js asks `dark &&`',
  course: 'the obstacle course by Город Надежды (island-course.js courseBy, its boxes in W.solids as every wall): the island\'s alone; the page draws it only `W.course ?` (game.js, client/course-view.js)',
  hope: 'the village of Hope\'s notice board and signpost (hope-village.js settleHope, their walls in W.solids as every wall): its people and the page ask `W.hope ?` (client/hope-village.js)',
  hopeTown: 'Город Надежды, the town (hope-town.js: its houses\' boxes in W.solids as every wall, its parked cars in W.cars, its trees in W.trees): the island\'s alone; its builders, its people (hope-folk.js), quest-places.js and island-flora.js ask `W.hopeTown ?`, the page draws it only `W.hopeTown ?` (client/hope-village.js, hope-town-view.js)',
  hopeWall: 'Город Надежды\'s wall, its gate and its defenders\' posts (hope-wall.js: its stretches\' boxes in W.solids as every wall): the island\'s alone; hope-guards.js and inWall ask `W.hopeWall ?` (no walled town: nobody is kept safe, nobody guards), the page draws it only `W.hopeWall ?` (client/hope-village.js)',
};
// What only the trainee island has (shared/noob-island.js): it is an island as the big one is, and answers all the big
// one answers but what is listed in NOT_NOOB.
const NOOB_ONLY = {
  noob: 'the trainee island\'s own places, its chest, its pier and its ship (noob-island.js): the lessons ask `!!W.noob` (noob.js on), progress.js fallCost and the page (game.js, client/island.js) the same',
};
// What the big island has and the trainee island has not: asked only behind a guard, or by the big island's own builders.
const NOT_NOOB = {
  begin: 'the big island\'s drill line (island-drill.js): map.js startOf asks `W.begin || W.start`', beginCar: 'as `begin`: map.js carStartOf',
  harbour: 'the big island\'s ruined port (island-harbour.js): asked only behind `W.harbour`',
  lotCut: 'the places\' lots levelled into the land: island-land.js asks `W.lotCut ?`',
  mine: 'the mine\'s door: the big island\'s alone (island.js)',
  infra: 'the infrastructure: the big island\'s alone (infra.js); every reader asks `W.infra &&`',
  atown: 'the abandoned town by the Tract: the big island\'s alone (atown.js); island-flora.js and client/terrain.js ask `W.atown &&`',
  darkBoss: 'is a creature the abandoned town\'s boss (atown.js): client/monster-views.js asks `dark &&`',
  dunDoors: 'the dungeons\' doors of the plan: the big island\'s alone (island-doors.js)',
  byHope: 'the plan\'s places by Город Надежды: the big island\'s own builders alone (island.js); daily-arena.js asks `W.byHope &&`',
  questKits: 'settle-places.js\'s own, on the big island alone',
  villaAt: 'asked by villas.js alone', storeyOf: 'storeys.js asks `!W.storeyOf ||`', wayTo: 'monsters.js asks `W.wayTo ?`',
};
// What only the mine has (shared/mine-map.js): an island's shell, as the trainee island is, that answers all the big
// one answers but what is listed in NOT_MINE.
const MINE_ONLY = {
  shaft: 'the mine\'s plan as the page draws it (mine-map.js): the page fetches its view only `W.shaft ?` (game.js, client/island.js)',
};
// What only the deep dungeons' map has (shared/deep-map.js): the same shell as the mine's.
const DEEP_ONLY = {
  deep: 'the deep dungeons\' map (deep-map.js): the page fetches their view only `W.deep ?` (game.js, client/island.js)',
};
// What only Neon City has (shared/neon-map.js): the same shell as the mine's, a city over it.
const NEON_ONLY = {
  neon: 'Neon City\'s plan as the page draws it (neon-map.js): the page fetches its view only `W.neon ?` (game.js)',
  hour: 'the hour a map\'s sky stands at, whatever the look: Neon City\'s night; game.js asks `W.hour != null`',
};
// What only the starting world of Grapelz has (shared/grapelz-map.js): an island as the trainee island is, and of a
// night of its own as Neon City is (`hour`: Neon City's list names it; here it is this map's too).
const GRAPELZ_ONLY = {
  grapelz: 'the starting world of Grapelz: its plan as the page draws it (grapelz-map.js): the page fetches its view only `W.grapelz ?` (game.js), and draws no spire of МИД there (client/island.js)',
};
// What the maps under the ground have, the mine and the deep dungeons, and no other.
const UNDER_ONLY = {
  chestSpots: 'a map\'s own chests (the mine\'s vault, the deep dungeons\' chests by their bosses): chests.js spotsOf asks `W.chestSpots ?` before the island\'s hidden places',
};
// What the big island has and the mine and the deep dungeons have not: asked only behind a guard, or by the big island's own builders.
const TOWN = { hopeTown: 'Город Надежды, the town: the big island\'s (hope-town.js; the trainee island has it null), and every reader asks `W.hopeTown ?`', hopeWall: 'Город Надежды\'s wall: the big island\'s (hope-wall.js; the trainee island has it null), and every reader asks `W.hopeWall ?`' };
const NOT_MINE = { ...NOT_NOOB, ...TOWN }, NOT_DEEP = { ...NOT_NOOB, ...TOWN }, NOT_NEON = { ...NOT_NOOB, ...TOWN };
// (the maps of an island's shell: their own, what is not theirs, what is another's, and are they under the ground)
const SHELLS = [['mine', MINE_ONLY, NOT_MINE, { ...DEEP_ONLY, ...NEON_ONLY, ...GRAPELZ_ONLY }, true], ['deep', DEEP_ONLY, NOT_DEEP, { ...MINE_ONLY, ...NEON_ONLY, ...GRAPELZ_ONLY }, true], ['neon', NEON_ONLY, NOT_NEON, { ...MINE_ONLY, ...DEEP_ONLY, ...UNDER_ONLY, ...GRAPELZ_ONLY }, false], ['grapelz', { ...GRAPELZ_ONLY, hour: NEON_ONLY.hour }, NOT_NOOB, { ...MINE_ONLY, ...DEEP_ONLY, ...UNDER_ONLY, neon: NEON_ONLY.neon }, false]];
// Names read of another thing a file calls W (the warlock's state, a look's table, the car's Land), not of the map.
const NOT_THE_MAP = ['js', 'aimed', 'on', 'lay', 'plain', 'leech', 'curses', 'landAt', 'landWall', 'pushOut', 'sun', 'moon', 'texture', 'wider', 'outer', 'deep', 'size', 'speed', 'ripple', 'mirror', 'glint'];

/** Every member of a map the game's code reads: its name → the files that read it. */
function asked() {
  const dirs = ['shared', 'shared/core', 'server', 'client', 'client/gta-scene'], by = {};
  for (const dir of dirs)
    for (const f of fs.readdirSync(path.join(ROOT, dir)).filter(f => f.endsWith('.js'))) {
      const text = fs.readFileSync(path.join(ROOT, dir, f), 'utf8');
      for (const m of text.matchAll(/\b(?:W|world|this\.world|sim\.world|this\.W)\.([a-zA-Z_]\w*)/g)) (by[m[1]] ||= []).includes(`${dir}/${f}`) || by[m[1]].push(`${dir}/${f}`);
    }
  return by;
}
const kindOf = v => (Array.isArray(v) ? 'list' : v === null ? 'null' : typeof v);

test('every member the game reads of a map is on both maps, of one kind; or it is listed with its reason', () => {
  const by = asked(), names = Object.keys(by);
  assert.ok(names.length > 80, `only ${names.length} members found: the search is broken`);
  for (const name of names) {
    if (NOT_THE_MAP.includes(name)) continue;
    const a = kindOf(MAP.world[name]), b = kindOf(MAP.island[name]), where = by[name].slice(0, 3).join(', ');
    if (name in COMING) {
      assert.ok(a === 'undefined', `W.${name} is listed as coming to the island, and is ${a} on the old world`);
      continue;
    }
    if (name in OLD_ONLY) assert.ok(a !== 'undefined' && b === 'undefined', `W.${name} is listed as the old world's only, and is ${a} there, ${b} on the island`);
    else if (name in ISLE_ONLY) assert.ok(a === 'undefined' && b !== 'undefined', `W.${name} is listed as the island's only, and is ${a} on the old world, ${b} on the island`);
    else if (name in NOOB_ONLY) assert.ok(a === 'undefined' && b === 'undefined', `W.${name} is listed as the trainee island's only, and is ${a} on the old world, ${b} on the island`);
    else if (name in MINE_ONLY || name in DEEP_ONLY || name in UNDER_ONLY || name in NEON_ONLY || name in GRAPELZ_ONLY) assert.ok(a === 'undefined' && b === 'undefined', `W.${name} is listed as a map's of an island's shell, and is ${a} on the old world, ${b} on the island`);
    else assert.ok(a === b && a !== 'undefined', `W.${name} (read in ${where}) is ${a} on the old world and ${b} on the island: give it to both, or list it with its reason`);
    // (the trainee island: what the island has, of the same kind; or listed)
    const c = kindOf(MAP.noob[name]), same = c === b || (b === 'null' && c === 'object') || (b === 'object' && c === 'null'); // (a thing a map may have or not: `W.town`, `W.hope`)
    if (name in NOOB_ONLY) assert.ok(c !== 'undefined', `W.${name} is listed as the trainee island's, and it has none`);
    else if (name in NOT_NOOB) assert.ok(c === 'undefined' && b !== 'undefined', `W.${name} is listed as not the trainee island's, and is ${c} there, ${b} on the island`);
    else assert.ok(same || name in MINE_ONLY || name in DEEP_ONLY || name in UNDER_ONLY || name in NEON_ONLY || name in GRAPELZ_ONLY, `W.${name} (read in ${where}) is ${b} on the island and ${c} on the trainee island: give it to both, or list it with its reason`);
    // (the mine, the deep dungeons and Neon City: the same, but what is listed as their own or not theirs)
    for (const [map, own, not, other, under] of SHELLS) {
      const e = kindOf(MAP[map][name]), alike = e === b || (b === 'null' && e === 'object') || (b === 'object' && e === 'null');
      if (name in own || (under && name in UNDER_ONLY)) assert.ok(e !== 'undefined' && c === 'undefined', `W.${name} is listed as the ${map} map's, and it is ${e} there, ${c} on the trainee island`);
      else if (name in other) assert.ok(e === 'undefined', `W.${name} is listed as another map's, and is ${e} on the ${map} map`);
      else if (name in not) assert.ok(e === 'undefined' && b !== 'undefined', `W.${name} is listed as not the ${map} map's, and is ${e} there, ${b} on the island`);
      else if (!(name in NOOB_ONLY)) assert.ok(alike, `W.${name} (read in ${where}) is ${b} on the island and ${e} on the ${map} map: give it to both, or list it with its reason`);
      else assert.ok(e === 'undefined', `W.${name} is the trainee island's only, and is ${e} on the ${map} map`);
    }
  }
  // (a list that names what nobody reads any more is a list that lies)
  for (const name of [...Object.keys(OLD_ONLY), ...Object.keys(ISLE_ONLY), ...Object.keys(COMING), ...Object.keys(NOOB_ONLY), ...Object.keys(NOT_NOOB), ...Object.keys(MINE_ONLY), ...Object.keys(DEEP_ONLY), ...Object.keys(UNDER_ONLY), ...Object.keys(NEON_ONLY), ...Object.keys(GRAPELZ_ONLY), ...NOT_THE_MAP]) assert.ok(by[name], `W.${name} is listed, and no file reads it`);
});

test('the maps have their names: the first is the default, and each is built by its name', async () => {
  assert.deepEqual(MAPS, ['island', 'world', 'noob', 'mine', 'deep', 'neon', 'grapelz']);
  assert.ok((await loadMap('neon')).neon, 'Neon City is not built by its name');
  assert.ok((await loadMap('grapelz')).grapelz, 'the starting world of Grapelz is not built by its name');
  assert.ok((await loadMap('noob')).noob, 'the trainee island is not built by its name');
  assert.ok((await loadMap('mine')).shaft, 'the mine is not built by its name');
  assert.ok((await loadMap('deep')).deep, 'the deep dungeons are not built by their name');
  const [isle, world, none, nonsense] = await Promise.all(['island', 'world', undefined, 'nonsense'].map(name => loadMap(name)));
  assert.ok(isle.start && isle.island && !world.island && world.hq && none.island && nonsense.island);
  assert.ok(new Sim().world.island, 'a game given no map is not on the island');
});

for (const name of MAPS) {
  const W = MAP[name], at = startOf(W);
  // places to ask at: round the start, a point every 37 m of a square of 1.5 km, and the start itself
  const places = [{ x: at.x, z: at.z }];
  for (let k = 0; k < 300; k++) places.push({ x: at.x + ((k * 7919) % 1500) - 750 + 0.31, z: at.z + ((k * 104729) % 1500) - 750 + 0.77 });
  const num = v => typeof v === 'number' && Number.isFinite(v);

  test(`${name}: the ground answers: a height, a slope, a floor, a surface, everywhere asked; they agree with each other`, () => {
    for (const p of places) {
      const g = W.groundAt(p.x, p.z), s = W.slopeAt(p.x, p.z), top = W.surfaceAt(p.x, p.z);
      assert.ok(num(g) && num(top) && num(s.sx) && num(s.sz) && num(s.s) && s.s >= 0, `at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}: ground ${g}, surface ${top}, slope ${JSON.stringify(s)}`);
      assert.ok(top >= g - 1e-6 && top - g < 1, 'the surface is under the ground, or far over it');
      assert.ok(num(W.floorAt(p.x, p.z, g + 1)) && num(W.standAt(p.x, p.z, g + 1)) && num(floorAt(W, p.x, p.z, g)) && W.floorAt(p.x, p.z) === g);
      assert.ok(num(W.meshHeightAt(Math.round(p.x / 4) * 4, Math.round(p.z / 4) * 4)) && num(W.heightAt(p.x, p.z)));
      const d = W.deckAt(p.x, p.z, g + 1);
      assert.ok(d === null || num(d.h));
      assert.equal(typeof footWall(W, p.x, p.z, p.x + 0.1, p.z, g, false), 'boolean');
    }
  });

  test(`${name}: the land answers: what a place is, its shares of the kinds of ground (the forest's among them), the sea, a river, a city, a dungeon`, () => {
    for (const p of places) {
      const zone = W.zoneAt(p.x, p.z), land = W.biomeAt(p.x, p.z), w = W.biomeW(p.x, p.z);
      assert.ok(typeof zone === 'string' && zone && typeof land === 'string' && land);
      let sum = 0;
      for (const k in w) (assert.ok(num(w[k]) && w[k] >= 0), (sum += w[k]));
      assert.ok(num(w.forest) && Math.abs(sum - 1) < 1e-6, `the shares at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}: ${JSON.stringify(w)}`);
      assert.equal(typeof W.seaAt(p.x, p.z), 'boolean');
      const r = W.riverAt(p.x, p.z, 6);
      assert.ok(r === null || (num(r.d) && num(r.wl) && num(r.r.w)));
      for (const ask of ['cityAt', 'realCityAt', 'dunAt']) assert.ok(W[ask](p.x, p.z) === null || typeof W[ask](p.x, p.z) === 'object');
      assert.equal(typeof W.inCity(p.x, p.z, 3), 'boolean');
      assert.equal(typeof W.roadClear(p.x, p.z, 1.5), 'boolean');
      assert.ok(num(W.forest.depth(p.x, p.z)));
    }
    assert.ok(num(W.seed) && num(W.edge) && W.edge > 1000 && num(W.sea) && num(W.VC) && num(W.mountain.snow));
  });

  test(`${name}: the walls answer: a cell's own plants and boxes, the forest's and the trees' cells, a circle out of the walls, a free place`, () => {
    const VC = W.VC;
    for (const p of places.slice(0, 60)) {
      const ix = Math.floor(p.x / VC), iz = Math.floor(p.z / VC), c = W.vegCell(ix, iz);
      assert.ok(Array.isArray(c.objs) && Array.isArray(c.boxes) && Array.isArray(W.forest.cell(ix, iz).trees) && Array.isArray(W.trees.cell(ix, iz).trees));
      assert.equal(typeof W.col.blocked(p.x, p.z), 'boolean');
      assert.ok(num(W.col.ray(p.x, p.z, 1, 0, 10)) && num(W.col.floor(p.x, p.z, 1e9, W.groundAt(p.x, p.z))));
      const q = { x: p.x, z: p.z };
      assert.equal(typeof pushOut(W, q, HERO.r, W.groundAt(p.x, p.z)), 'boolean');
      assert.ok(num(q.x) && num(q.z));
      assert.equal(typeof isFree(W, p.x, p.z, HERO.r, W.groundAt(p.x, p.z)), 'boolean');
    }
    assert.ok(freeSpot(W, at.x, at.z, HERO.r, W.surfaceAt(at.x, at.z)), 'no free place at the start');
  });

  test(`${name}: the world has an edge: a body far outside is put back inside it`, () => {
    for (const [x, z] of [[1e6, 0], [-1e6, 0], [0, 1e6], [0, -1e6], [1e6, -1e6]]) {
      const p = { x, z };
      W.clampEdge(p);
      assert.ok(Math.abs(p.x) <= W.edge + 1e4 && Math.abs(p.z) <= W.edge + 1e4 && num(p.x) && num(p.z), `a body at ${x}, ${z} stays at ${p.x}, ${p.z}`);
    }
  });

  test(`${name}: the lists the game goes through are lists; her car waits on the map; the game begins at a free place on the ground`, () => {
    for (const list of ['roads', 'cities', 'villages', 'camps', 'ponds', 'arenas', 'cars', 'urb', 'lamps', 'portals', 'dungeons', 'realCities', 'safeSpots', 'rivers', 'houses', 'stations', 'wrecks', 'tires', 'stones', 'deadTrees', 'fires', 'noVeg'])
      assert.ok(Array.isArray(W[list]), `W.${list} is no list`);
    assert.equal(W.cars.filter(c => c.starter).length, 1, 'not one car of hers on the map');
    const car = carStartOf(W);
    assert.ok(num(at.x) && num(at.z) && num(at.yaw) && typeof at.name === 'string' && at.name && num(car.x) && num(car.z) && num(car.yaw));
    assert.ok(isFree(W, at.x, at.z, HERO.r, W.surfaceAt(at.x, at.z)) && !W.seaAt(at.x, at.z) && Math.hypot(car.x - at.x, car.z - at.z) < 40);
  });

  test(`${name}: a car asks its land: the ground under its wheels, a wall of the land, a circle out of the walls`, () => {
    const L = carLand(W), g = W.groundAt(at.x, at.z);
    assert.ok(num(L.landAt(at.x, at.z, g)));
    assert.equal(typeof L.landWall(at.x, at.z, at.x + 0.3, at.z, g), 'boolean');
    const p = { x: at.x, z: at.z };
    L.pushOut(p, 1, g);
    assert.ok(num(p.x) && num(p.z));
  });

  test(`${name}: the game is played on it: she walks and jumps, takes her car, drives; its state is plain data`, () => {
    const sim = new Sim(W), h = sim.hero, c = sim.car;
    assert.ok(c && c.hers && Math.hypot(h.x - at.x, h.z - at.z) < 1e-9);
    for (let i = 0; i < 3 / TICK; i++) sim.step(input({ mx: Math.sin(at.yaw), mz: Math.cos(at.yaw), run: true, aim: at.yaw, jump: i === 60, attack: i === 90 }));
    assert.ok(num(h.x) && num(h.y) && num(h.z) && Math.hypot(h.x - at.x, h.z - at.z) > 5, 'she did not walk');
    Object.assign(h, { x: c.x + 1.6, z: c.z, y: c.y, air: false, vy: 0 });
    sim.step(input({ use: true }));
    assert.ok(h.inCar, 'F did not take her into her car');
    for (let i = 0; i < 3 / TICK; i++) sim.step(input({ throttle: 1, steer: i > 90 ? 0.4 : 0 }));
    assert.ok(num(c.x) && num(c.y) && num(c.z) && Math.hypot(c.vx, c.vz) > 3, 'her car does not drive');
    for (const part of [sim.hero, sim.cars, sim.events, sim.monsters.near, sim.dummies]) assert.doesNotThrow(() => JSON.parse(JSON.stringify(part)));
  });

  test(`${name}: a room is played on it: a player comes in where the game begins (a new one where a new heroine stands alone: her first task, shared/quests.js) and is stepped by her keys`, () => {
    const room = new Room(W), got = [], p = room.join(m => got.push(m)), h = p.sim.hero, alone = new Sim(W);
    alone.levels = true;
    alone.quests.begin();
    assert.ok(p.sim.world === W && Math.hypot(h.x - alone.hero.x, h.z - alone.hero.z) < 30 && num(h.y));
    for (let i = 0; i < 2 / TICK; i++) room.step();
    assert.ok(got.some(m => m.t === 'hi') && got.some(m => m.t === 's') && num(h.x) && num(h.y));
  });
}

let failed = 0;
const only = process.argv[2];
for (const { name, fn } of tests) {
  if (only && !name.includes(only)) continue;
  try {
    await fn();
    console.log('  ok  ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0]);
  }
}
console.log(failed ? `\n${failed} of ${tests.length} failed` : `\nall ${only ? 'chosen' : tests.length} passed`);
process.exit(failed ? 1 : 0);
