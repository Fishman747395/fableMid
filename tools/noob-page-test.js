// The page's own code on the trainee island, run in Node:  node tools/noob-page-test.js
// As tools/island-page-test.js runs the page on the big island (a stand-in for the browser: tools/lib/page.js), this
// runs a NEW heroine's page: the server names the island, nothing is kept in the browser, and the page builds the
// trainee island by itself (client/which-game.js), shows her lesson, and at the end plays the sailing and goes on to
// the big island. It checks that nothing throws and that the page follows the Sim. How it LOOKS: noob-shots.mjs.
import assert from 'node:assert/strict';
import { frames, runFrames } from './lib/page.js';
import { NOOB, LESSONS } from '../shared/config/noob.js';

document.body.dataset.map = 'island';
NOOB.open = true; // (the island is shut to new heroines for now: config/noob.js open; its page is tried as when it is open)
const THREE = await import('three');
const { startGame } = await import('../client/game.js');
const { Hud } = await import('../client/hud.js');
const { mapName } = await import('../client/which-game.js');

assert.equal(mapName(), 'noob', 'a new heroine\'s page does not choose the trainee island');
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
// (the trainee island's builder and view are fetched as they are asked for: files read from the disk, real time)
for (let i = 0; i < 4000 && !game; i++) (t = await runFrames(1, 16, t)), await new Promise(done => setTimeout(done, 2));
await starting;
assert.ok(game && frames.length === 1, 'the game did not start its frames');
const { sim, input } = game, W = sim.world, h = sim.hero, box = document.getElementById('quest');
const named = name => scene.children.find(o => o.name === name);
assert.ok(W.noob && W.island && Math.hypot(h.x - W.start.x, h.z - W.start.z) < 1 && sim.levels && !sim.quests.on(), 'the page did not build the trainee island, or she does not begin in its camp');
assert.ok(named('noob-ship') && named('noob-mark') && !named('spire-beacon'), 'the ship or the lesson\'s marker is not on the stage');
console.log(`  ok  a new heroine's page builds the trainee island by itself: ${scene.children.length} things on the stage, the ship and the lesson's marker among them, no spire`);

// she plays: the lesson's words are on the screen, the marker stands where it leads
input.locked = true;
document.pointerLockElement = canvas;
t = await runFrames(30, 16, t);
const goal = sim.noob.target(), mark = named('noob-mark');
assert.ok(!box.hidden && box.innerHTML.includes(NOOB.name) && box.innerHTML.includes(`1/${LESSONS.length}`) && box.innerHTML.includes('WASD'), `her lesson is not on the screen: «${box.innerHTML}»`);
assert.ok(mark.visible && Math.hypot(mark.position.x - goal.x, mark.position.z - goal.z) < 0.01, 'the marker is not where the lesson leads');
// (its pillar leads her from afar and is gone by the place: it does not stand on what she strikes there)
{
  const pillar = () => mark.children[0].material.opacity, was = { x: h.x, z: h.z, y: h.y };
  assert.ok(Math.hypot(goal.x - h.x, goal.z - h.z) > 30 && pillar() > 0.4, `from afar the marker's pillar is ${pillar().toFixed(2)} seen`);
  Object.assign(h, { x: goal.x + 6, z: goal.z, y: W.groundAt(goal.x + 6, goal.z) });
  t = await runFrames(2, 16, t);
  assert.ok(sim.noob.target() === goal ? pillar() === 0 && mark.children[1].material.opacity > 0.2 : true, `6 m from the place the marker's pillar is ${pillar().toFixed(2)} seen`);
  Object.assign(h, was);
}
// she comes to the yard: the next lesson's words
Object.assign(h, { x: goal.x, z: goal.z, y: W.groundAt(goal.x, goal.z) });
t = await runFrames(30, 16, t);
assert.ok(sim.noob.now.id === 'strike' && box.innerHTML.includes(`2/${LESSONS.length}`) && box.innerHTML.includes('0 из 3'), `the second lesson is not on the screen: «${box.innerHTML}»`);
console.log('  ok  her lesson is on the screen with its keys, the marker where it leads; a lesson learnt, the next one\'s words');

// the island's boss has his own bar while she fights him: his name and his health, gone when he is whole and lets her be
{
  const P = W.noob.places.boss, bar = document.getElementById('boss'), text = document.getElementById('bossText'), was = { x: h.x, z: h.z, y: h.y };
  Object.assign(h, { x: P.x + 8, z: P.z, y: W.groundAt(P.x + 8, P.z) });
  t = await runFrames(4, 16, t);
  const boss = sim.monsters.near.find(m => W.bossName(m));
  assert.ok(boss && boss.max > 3000 && bar.hidden, `the boss is not on his hill with a long fight's health (${boss && boss.max}), or his bar is shown before the fight`);
  sim.monsters.damage(boss, 100, 'hero', false, 'cut');
  t = await runFrames(2, 16, t);
  assert.ok(!bar.hidden && text.textContent === `${NOOB.boss} · ${Math.ceil(boss.hp)} / ${boss.max}`, `the boss struck has no bar of his own: «${text.textContent}»`);
  Object.assign(h, was);
  t = await runFrames(2, 16, t);
  console.log(`  ok  ${NOOB.boss} has his own bar while she fights him (${boss.max} health)`);
}

// the lessons done: F on the pier is offered, the ship sails (the camera leaves her for it), then the page goes on to the big island
Object.assign(h, { lvl: NOOB.done, xp: 0, x: W.noob.pier.mid.x, z: W.noob.pier.mid.z, y: W.floorAt(W.noob.pier.mid.x, W.noob.pier.mid.z, 1e9) });
t = await runFrames(20, 16, t);
assert.ok(sim.noob.now.id === 'ship' && sim.noob.canUse() === 'ship' && box.innerHTML.includes('F'));
const ship = named('noob-ship'), was = { x: ship.position.x, z: ship.position.z }, href = location.href;
input.pressed.add('KeyF');
t = await runFrames(60, 16, t);
const moved = Math.hypot(ship.position.x - was.x, ship.position.z - was.z), cam = Math.hypot(camera.position.x - ship.position.x, camera.position.z - ship.position.z);
assert.ok(sim.events.some(e => e.kind === 'mapWay' && e.key === 'ship'), 'F on the pier did not take the ship');
assert.ok(moved > 0.5 && cam < 40 && !mark.visible && box.hidden && location.href === href, `the sailing is not played: the ship moved ${moved.toFixed(1)} m, the camera is ${cam.toFixed(0)} m from it`);
await runFrames(Math.ceil((NOOB.ship.sail / 0.016) * 1.3), 16, t);
assert.ok(String(location.href).includes('map=island') && String(location.href).includes('at=ship'), `the page did not go on to the big island: ${location.href}`);
console.log(`  ok  the lessons done, F on the pier: the ship stands out to sea with the camera on it, and after ${NOOB.ship.sail} s the page goes on to the big island (${location.href})`);
console.log('\nall ok');
process.exit(0);
