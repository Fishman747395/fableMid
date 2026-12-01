// The page's own code in the deep dungeons, run in Node:  node tools/deep-page-test.js
// As tools/mine-page-test.js runs the page that came through the mine's door, this runs the page that came through
// Казематы крепости's door (?map=deep&at=deep-bobr), a heroine of level 30 kept in this browser: it builds the deep
// map by itself (client/which-game.js, island.js loadMap), stands her at the dungeon's entrance, draws its rock, its
// things and its lamps (client/deep-view.js, deep-props.js: only the dungeon she is in, the far squares not drawn)
// under its dark air, says its levels and what holds the way top right, holds the grates while the seals are shut,
// draws its way back as a portal, and the way back leads to its door on the big island. It checks that nothing throws
// and that the page follows the Sim. How it LOOKS: tools/headless/deep-shots.mjs.
import assert from 'node:assert/strict';
import { frames, runFrames } from './lib/page.js';
import { DEEP, DEEP_MAP } from '../shared/config/deep.js';
import { buildDeep, deepWay } from '../shared/deep-map.js';
import { Sim } from '../shared/sim.js';
import { saveOf } from '../shared/save.js';
import { setLevel } from '../shared/progress.js';
import { sealBit } from '../shared/dungeons.js';

// (a heroine of level 30 kept in this browser, as the page writes her: client/save.js)
const kept = new Sim(buildDeep());
setLevel(kept, 30);
localStorage.setItem('gtamidfable.save', JSON.stringify(saveOf(kept)));
document.body.dataset.map = 'island';
location.search = `?map=deep&at=${deepWay('bobr')}`;
const THREE = await import('three');
const { startGame } = await import('../client/game.js');
const { Hud } = await import('../client/hud.js');
const { mapName } = await import('../client/which-game.js');

assert.equal(mapName(), 'deep', 'the page that came through a deep door does not choose the deep map');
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
// (the deep map's builder and view are fetched as they are asked for: files read from the disk, real time)
for (let i = 0; i < 4000 && !game; i++) (t = await runFrames(1, 16, t)), await new Promise(done => setTimeout(done, 2));
await starting;
assert.ok(game && frames.length === 1, 'the game did not start its frames');
const { sim, input } = game, W = sim.world, h = sim.hero, box = document.getElementById('quest'), d = W.dungeons[0];
const named = name => scene.getObjectByName(name);
assert.ok(W.deep && game.deepView && W.dunAt(h.x, h.z) === d && Math.hypot(h.x - d.arrive.x, h.z - d.arrive.z) < 1 && h.lvl === 30, `the page did not build the deep map, or she does not stand at the Casemates' entrance (${h.x.toFixed(1)}, ${h.z.toFixed(1)}, level ${h.lvl})`);
const v = game.deepView.built.get(0);
assert.ok(v && game.deepView.built.size === 1 && named('deep-bobr') && !named('deep-wars'), 'the page did not build the dungeon she is in alone');
for (const name of ['deep-floor', 'deep-roof', 'deep-walls', 'deep-things', 'deep-halos', 'deep-grate0', 'deep-grate1']) assert.ok(named(name), `${name} is not on the stage`);
assert.ok(v.lamps > 100 && v.things > 100, `${v.lamps} lamps and ${v.things} things in the Casemates`);
assert.ok(!named('spire-beacon') && sim.dummies.length === 0, 'the spire is over the dungeons, or dummies stand at the entrance');
let tris = 0;
v.group.traverse(o => o.isMesh && !o.isInstancedMesh && (tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3));
console.log(`  ok  the page that came through the door builds the Casemates alone: ${v.tiles.length} squares, ${Math.round(tris / 1000)}k triangles in all (floor, ceiling, walls, things), ${v.lamps} lamps, ${v.things} things`);

// she plays: the air is dark, the dungeon's line top right, the grates stand while the seals are shut, far squares not drawn
input.locked = true;
document.pointerLockElement = canvas;
t = await runFrames(30, 16, t);
const bg = scene.background;
assert.ok(bg.r + bg.g + bg.b < 0.1 && scene.fog.far < 150, `the air in the dungeon is not dark: background ${bg.getHexString()}, fog to ${scene.fog.far} m`);
assert.ok(!box.hidden && box.innerHTML.includes(DEEP[0].name) && box.innerHTML.includes(`${DEEP[0].lv[0]}–${DEEP[0].lv[1]}`) && box.innerHTML.includes('стражей'), `the dungeon's line is not on the screen: «${box.innerHTML}»`);
assert.ok(named('deep-grate0').visible && named('deep-grate1').visible, 'the grates are not there while the seals are shut');
const drawn = v.tiles.filter(g => g.visible).length;
assert.ok(drawn > 0 && drawn < v.tiles.length / 2, `${drawn} of ${v.tiles.length} squares drawn by her`);
console.log(`  ok  under the rock: a dark air (fog to ${scene.fog.far} m), «${box.innerHTML.replace(/<[^>]+>/g, ' ').trim()}» top right, both grates shut, ${drawn} squares of ${v.tiles.length} drawn`);

// the seals open (the Sim's word): the grates are gone, the line says what holds the way now
sim.step = () => {}; // (the Sim's own steps would work the seals out again from its creatures: here the page alone is tried)
sim.dungeons.shut &= ~sealBit(0, 0);
t = await runFrames(5, 16, t);
assert.ok(!named('deep-grate0').visible && named('deep-grate1').visible && box.innerHTML.includes(d.chiefs.find(s => s.boss).name), `the first seal open: the page does not follow (${box.innerHTML})`);
sim.dungeons.shut &= ~sealBit(0, 1);
t = await runFrames(5, 16, t);
assert.ok(!named('deep-grate1').visible && box.innerHTML.includes('сундук'), 'the cage open: the page does not follow');
console.log('  ok  a seal opens: its grate is gone, and the line names what holds the way now');

// the way back: a portal by the entrance (dungeon-scene.js), and the Sim's word takes the page to the island's door
assert.ok(W.portals.some(p => p.exit && p.dun === 'bobr' && p.name === DEEP_MAP.out), 'no way back by the entrance');
sim.tell('mapWay', { name: DEEP_MAP.out, map: 'island', key: deepWay('bobr') });
await runFrames(3, 16, t);
assert.ok(String(location.href).includes('map=island') && String(location.href).includes(`at=${deepWay('bobr')}`), `the page did not go back to the big island: ${location.href}`);
console.log(`  ok  the way back: the page goes to Казематы крепости's door on the big island (${location.href})`);
console.log('\nall ok');
process.exit(0);
