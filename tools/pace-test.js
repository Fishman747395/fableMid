// The first minutes of the game, run in Node with no browser:  node tools/pace-test.js ["a part of a test's name"]
// The pace (tools/pace-bot.js measures it all the way to level 21): a new heroine, as the page begins her, runs to the
// elder of Hope, takes the wolves and fells the first of them near the village; the bot that plays it does the same
// every time. The village of Hope alive (shared/hope-village.js): its would-be heroes walk its ways and stand at its
// spots, never in a wall, the same for every game at the same step; its notice board and its signpost stand clear of
// her way and are walls to her; the signpost names the places its roads lead to.
import assert from 'node:assert/strict';
import { TICK, HERO } from '../shared/config/core.js';
import { HOPE } from '../shared/config/village.js';
import { ISLE } from '../shared/config/island.js';
import { Sim } from '../shared/sim.js';
import { setClass } from '../shared/classes.js';
import { isFree } from '../shared/map.js';
import { npcAt } from '../shared/quests.js';
import { hopefulsOf, hopefulAt } from '../shared/hope-village.js';
import { Bot } from './lib/pace-bot.js';
import { W, test, run, input, play, stand } from './lib/isle.js';

/** A new heroine of a class, as the page begins her alone (client/game.js): her level counts, her tasks are given. */
function newcomer(cls = 'archer') {
  const sim = new Sim(W);
  sim.levels = true;
  setClass(sim, cls);
  sim.quests.begin();
  return sim;
}
const hope = () => W.sites.find(s => s.key === HOPE.place);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('the first minutes, played by the bot as an archer: the elder within a minute and a half, the 15 wolves within ten, level 4 by then, never fallen', () => {
  const bot = new Bot(newcomer()).play(10 * 60), R = bot.report();
  assert.ok(R.quests.hope < 90, `the elder at ${R.quests.hope} s`);
  assert.ok(R.quests.wolves < 600, `the wolves done at ${R.quests.wolves} s`);
  assert.ok(R.lvl >= 4 && R.deaths === 0, `level ${R.lvl}, ${R.deaths} deaths in ten minutes`);
  // (the first wolves are the young ones round the village: weak, near)
  const first = bot.track.find(([, x, z, lvl]) => lvl >= 2);
  assert.ok(first && Math.hypot(first[1] - hope().x, first[2] - hope().z) < ISLE.packs.first.ring[1] + 150, 'her first level was not earned round the village');
  console.log(`      (the elder ${(R.quests.hope / 60).toFixed(1)} min, the wolves ${(R.quests.wolves / 60).toFixed(1)} min, level ${R.lvl} at 10 min; ${Object.values(R.kills).reduce((a, n) => a + n, 0)} kills, ${(R.run / 1000).toFixed(1)} km run)`);
});

test('the bot plays the same game every time: the same inputs, the same report', () => {
  const a = new Bot(newcomer()).play(150).report(), b = new Bot(newcomer()).play(150).report();
  assert.deepEqual(a, b);
});

test('the notice board stands on the square, off her way from the road, clear of all that stands there; the signpost by where the way meets the road names the places its roads lead to; both are walls to her', () => {
  const s = hope(), { board, post } = W.hope;
  assert.ok(board && flat(board, s) >= HOPE.board.r[0] && flat(board, s) <= HOPE.board.r[1], 'no board on the square');
  assert.ok(Math.cos(board.yaw - Math.atan2(s.x - board.x, s.z - board.z)) > 0.7, 'the board does not look at the middle');
  assert.ok(flat(post, { x: s.qx, z: s.qz }) < s.half + 12, `the signpost ${flat(post, { x: s.qx, z: s.qz }).toFixed(0)} m from where the way meets the road`);
  const names = post.arms.map(a => a.name);
  assert.ok(names.includes(s.name) && post.arms.length >= 2 && post.arms.every(a => a.name && (a.name === s.name || a.km > 0.5)), `the signpost says ${names.join(', ')}`);
  for (const a of post.arms) if (a.name !== s.name) assert.ok(W.sites.some(q => q.name === a.name && q !== s), `${a.name}: no such place`);
  // (walls: she runs into the board's face and stops before it)
  const sim = new Sim(W), h = sim.hero, ux = Math.sin(board.yaw), uz = Math.cos(board.yaw);
  stand(sim, board.x + ux * 4, board.z + uz * 4);
  play(sim, 2, input({ mx: -ux, mz: -uz }));
  assert.ok((h.x - board.x) * ux + (h.z - board.z) * uz > HOPE.board.deep / 2, 'she walked through the board');
  assert.ok(!isFree(W, post.x, post.z, HERO.r, post.y), 'the signpost is no wall');
  console.log(`      (the board ${flat(board, s).toFixed(1)} m from the middle; the signpost: ${post.arms.map(a => `${a.name}${a.km ? ' ' + a.km + ' km' : ''}`).join(', ')})`);
});

test('the would-be heroes of Hope: worked out from the map alone, the same at the same step; on their ways never in a wall or water and never out of the village; they stand at the board, the fire, the dummies, the elder; none jumps', () => {
  const H = hopefulsOf(W), s = hope(), sites = JSON.stringify(W.sites);
  assert.ok(H && H.people.length === HOPE.folk.n, 'no would-be heroes');
  assert.equal(hopefulsOf(W), H, 'worked out again');
  assert.equal(JSON.stringify(W.sites), sites, 'working them out wrote to the map');
  const kinds = new Set(H.spots.map(p => p.kind));
  for (const k of ['board', 'fire', 'dummy', 'elder', 'door']) assert.ok(kinds.has(k), `no spot of ${k}`);
  const seen = new Set(), was = [];
  for (let t = 0; t < 900; t += TICK * 6)
    H.people.forEach((p, i) => {
      const a = hopefulAt(H, i, t, W);
      assert.ok(a, `the ${i}th is nowhere at ${t.toFixed(1)} s`);
      seen.add(a.act);
      if (a.act !== 'in') {
        assert.ok(isFree(W, a.x, a.z, HOPE.folk.r - HOPE.folk.cell * 0.75, a.y) && W.waterAt(a.x, a.z) < a.y, `the ${i}th in a wall or in water at ${t.toFixed(1)} s`);
        assert.ok(flat(a, s) < s.r + HOPE.folk.pad + ISLE.sites.zone, `the ${i}th ${flat(a, s).toFixed(0)} m from the village's middle`);
      }
      if (was[i]) assert.ok(Math.hypot(a.x - was[i].x, a.z - was[i].z) <= HOPE.folk.walk[1] * TICK * 6 + 1e-6, `the ${i}th jumped at ${t.toFixed(1)} s`);
      was[i] = a;
    });
  for (const act of ['walk', 'idle', 'attack', 'in']) assert.ok(seen.has(act), `nobody does ${act}`);
  // (the same at the same step, whichever game asks: nothing of them is kept)
  assert.deepEqual(hopefulAt(H, 3, 1234.5, W), hopefulAt(hopefulsOf(W), 3, 1234.5, W));
  // (none stands where she talks to the elder)
  const e = npcAt(W, 'elder');
  for (const p of H.spots) assert.ok(flat(p, e) > 2.2, `a spot of ${p.kind} ${flat(p, e).toFixed(1)} m from the elder`);
  console.log(`      (${H.people.length} of them, ${H.spots.length} spots; rounds of ${H.people.map(p => Math.round(p.T)).join(', ')} s)`);
});

run();
