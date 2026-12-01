// The page's own code in the mine, run in Node:  node tools/mine-page-test.js
// As tools/noob-page-test.js runs a new heroine's page on the trainee island (a stand-in for the browser:
// tools/lib/page.js), this runs the page that came in through the mine's door (?map=mine&at=entry): it builds the mine
// by itself (client/which-game.js, island.js loadMap), stands her before the adit's mouth, draws the rock and its
// things (client/mine-view.js, mine-props.js) under a dark air, says the mine's levels top right, holds the grates
// while the seals are shut, and its ways out lead back to the big island's door. It checks that nothing throws and
// that the page follows the Sim. How it LOOKS: tools/headless/mine-shots.mjs.
import assert from 'node:assert/strict';
import { frames, runFrames } from './lib/page.js';
import { MINE } from '../shared/config/mine.js';

document.body.dataset.map = 'island';
location.search = `?map=mine&at=${MINE.key}`;
const THREE = await import('three');
const { startGame } = await import('../client/game.js');
const { Hud } = await import('../client/hud.js');
const { mapName } = await import('../client/which-game.js');

assert.equal(mapName(), 'mine', 'the page that came through the mine\'s door does not choose the mine');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9cc3e6);
scene.fog = new THREE.Fog(0x9cc3e6, 230, 880);
const camera = new THREE.PerspectiveCamera(62, 4 / 3, 0.1, 1500);
const sun = new THREE.DirectionalLight(0xffffff, 2);
scene.add(sun, sun.target);
const renderer = { shadowMap: {}, properties: { get: () => ({}) }, capabilities: { getMaxAnisotropy: () => 1 }, setPixelRatio() {}, setSize() {}, getContext: () => null, render() {} };
const canvas = document.getElementById('view'), hud = new Hud();
const starting = startGame({ renderer, scene, camera, sun }, canvas, hud);
let game = null, t = 0;
starting.then(g => (game = g));
// (the mine's builder and view are fetched as they are asked for: files read from the disk, real time)
for (let i = 0; i < 4000 && !game; i++) (t = await runFrames(1, 16, t)), await new Promise(done => setTimeout(done, 2));
await starting;
assert.ok(game && frames.length === 1, 'the game did not start its frames');
const { sim, input } = game, W = sim.world, h = sim.hero, box = document.getElementById('quest');
const named = name => scene.getObjectByName(name);
const inAt = W.portals.find(p => p.id === 'mine_out').to;
assert.ok(W.shaft && W.island && game.mineView && Math.hypot(h.x - inAt.x, h.z - inAt.z) < 1, `the page did not build the mine, or she does not stand before its mouth (${h.x.toFixed(1)}, ${h.z.toFixed(1)})`);
for (const name of ['mine-floor', 'mine-roof', 'mine-walls', 'mine-wood', 'mine-iron', 'mine-glass', 'mine-rock', 'mine-water', 'mine-shaft', 'mine-beam', 'mine-daylight', 'mine-grate0', 'mine-grate1']) assert.ok(named(name), `${name} is not on the stage`);
assert.ok(!named('spire-beacon') && sim.dummies.length === 0, 'the spire is over the mine, or dummies stand at its entry');
const tris = ['mine-floor', 'mine-roof', 'mine-walls'].map(n => named(n).geometry.attributes.position.count / 3);
console.log(`  ok  the page that came through the door builds the mine by itself: ${scene.children.length} things on the stage, the rock (${tris.map(Math.round).join(' + ')} triangles: floor, ceiling, walls) and its things`);

// she plays: the air is dark, the mine's line top right, the grates stand while the seals are shut
input.locked = true;
document.pointerLockElement = canvas;
t = await runFrames(30, 16, t);
const bg = scene.background;
assert.ok(bg.r + bg.g + bg.b < 0.1 && scene.fog.far < 150, `the air in the mine is not dark: background ${bg.getHexString()}, fog to ${scene.fog.far} m`);
assert.ok(!box.hidden && box.innerHTML.includes(MINE.name) && box.innerHTML.includes(`${MINE.lv[0]}–${MINE.lv[1]}`), `the mine's line is not on the screen: «${box.innerHTML}»`);
assert.ok(sim.dungeons.shut === 3 && named('mine-grate0').visible && named('mine-grate1').visible, 'the grates are not there while the seals are shut');
console.log(`  ok  under the rock: a dark air (fog to ${scene.fog.far} m), «${box.innerHTML.replace(/<[^>]+>/g, ' ').trim()}» top right, both grates shut`);

// M: the map of the world opens over the mine (its plan is the island's shell under it: nothing throws)
input.toggleMap();
t = await runFrames(3, 16, t);
assert.ok(game.worldMap.open, 'M did not open the map in the mine');
input.toggleMap();
t = await runFrames(2, 16, t);
console.log('  ok  M opens the map of the world over the mine, and shuts it');

// the seals open (the Sim's word): the grates are gone, the line says what holds the way now
sim.dungeons.shut = 2;
sim.step = () => {}; // (the Sim's own steps would work the seals out again from its creatures: here the page alone is tried)
t = await runFrames(5, 16, t);
assert.ok(!named('mine-grate0').visible && named('mine-grate1').visible && box.innerHTML.includes(MINE.boss.name), `the first gate open: the page does not follow (${box.innerHTML})`);
sim.dungeons.shut = 0;
t = await runFrames(5, 16, t);
assert.ok(!named('mine-grate1').visible && box.innerHTML.includes('Хранилище'), 'the vault open: the page does not follow');
console.log('  ok  a seal opens: its grate is gone, and the line names what holds the way now');

// the way out: the Sim tells it (as a step into the mouth does), and the page goes back to the big island's door
sim.tell('mapWay', { name: MINE.out.name, map: 'island', key: MINE.key });
await runFrames(3, 16, t);
assert.ok(String(location.href).includes('map=island') && String(location.href).includes(`at=${MINE.key}`), `the page did not go back to the big island: ${location.href}`);
console.log(`  ok  the way out: the page goes back to the big island's door (${location.href})`);
console.log('\nall ok');
process.exit(0);
