// The first minutes of the game, run in Node with no browser:  node tools/pace-test.js ["a part of a test's name"]
// The pace (tools/pace-bot.js measures it all the way to level 21): a new heroine, as the page begins her, runs to the
// elder of Hope, takes the wolves and fells the first of them near the town; the bot that plays it does the same
// every time. Hope's notice board stands on the town's square and its signpost by where its way meets the road, clear
// of her way, walls to her; the signpost names the places its roads lead to. The village's would-be heroes are none
// now (shared/hope-village.js): the town's people who give tasks walk it (tools/hope-test.js).
import assert from 'node:assert/strict';
import { HERO } from '../shared/config/core.js';
import { HOPE } from '../shared/config/village.js';
import { ISLE } from '../shared/config/island.js';
import { Sim } from '../shared/sim.js';
import { setClass } from '../shared/classes.js';
import { isFree } from '../shared/map.js';
import { hopefulsOf, hopefulAt } from '../shared/hope-hopefuls.js';
import { setLevel } from '../shared/progress.js';
import { NOOB } from '../shared/config/noob.js';
import { toFrame } from '../shared/hope-town.js';
import { Bot } from './lib/pace-bot.js';
import { W, test, run, input, play, stand } from './lib/isle.js';

/** A new heroine of a class on the big island, as the ship from the trainee island lands her (client/game.js): of level NOOB.done, her level counts, her tasks are given. */
function newcomer(cls = 'archer') {
  const sim = new Sim(W);
  sim.levels = true;
  setClass(sim, cls);
  setLevel(sim, NOOB.done);
  sim.quests.begin();
  return sim;
}
const hope = () => W.sites.find(s => s.key === HOPE.place);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('the first minutes, played by the bot as an archer: on foot from the quay to the elder within three and a half minutes (the Tract\'s 1.8 km: a minute and a quarter by car), the 15 wolves within ten, a level gained by then, never fallen', () => {
  const bot = new Bot(newcomer()).play(10 * 60), R = bot.report();
  assert.ok(R.quests.hope < 210, `the elder at ${R.quests.hope} s`);
  assert.ok(R.quests.wolves < 600, `the wolves done at ${R.quests.wolves} s`);
  assert.ok(R.lvl >= NOOB.done + 1 && R.deaths === 0, `level ${R.lvl}, ${R.deaths} deaths in ten minutes`);
  // (the first wolves are the young ones round the village: weak, near)
  const first = bot.track.find(([, x, z, lvl]) => lvl >= NOOB.done + 1);
  assert.ok(first && Math.hypot(first[1] - hope().x, first[2] - hope().z) < ISLE.packs.first.ring[1] + 150, 'her first level was not earned round the village');
  console.log(`      (the elder ${(R.quests.hope / 60).toFixed(1)} min, the wolves ${(R.quests.wolves / 60).toFixed(1)} min, level ${R.lvl} at 10 min; ${Object.values(R.kills).reduce((a, n) => a + n, 0)} kills, ${(R.run / 1000).toFixed(1)} km run)`);
});

test('the bot plays the same game every time: the same inputs, the same report', () => {
  const a = new Bot(newcomer()).play(150).report(), b = new Bot(newcomer()).play(150).report();
  assert.deepEqual(a, b);
});

test('the notice board stands on the square, off her way from the road, clear of all that stands there; the signpost by where the way meets the road names the places its roads lead to; both are walls to her', () => {
  const s = hope(), { board, post } = W.hope, T = W.hopeTown;
  if (T) {
    // (in the town of Hope: on its square, by its main street, looking out over it: hope-town.js)
    const sq = T.paved.find(p => p[4] === 'square'), [a, b] = toFrame(T, board.x, board.z);
    assert.ok(board === T.board && a > sq[0] && a < sq[2] && b > sq[1] && b < sq[3], 'no board on the square');
    assert.ok(Math.sin(board.yaw) * -T.V[0] + Math.cos(board.yaw) * -T.V[1] > 0.99, 'the board does not look out over the square to the main street');
  } else {
    assert.ok(board && flat(board, s) >= HOPE.board.r[0] && flat(board, s) <= HOPE.board.r[1], 'no board on the square');
    assert.ok(Math.cos(board.yaw - Math.atan2(s.x - board.x, s.z - board.z)) > 0.7, 'the board does not look at the middle');
  }
  assert.ok(flat(post, { x: s.qx, z: s.qz }) < s.half + 12, `the signpost ${flat(post, { x: s.qx, z: s.qz }).toFixed(0)} m from where the way meets the road`);
  const names = post.arms.map(a => a.name);
  assert.ok(names.includes(s.name) && post.arms.length >= 2 && post.arms.every(a => a.name && (a.name === s.name || a.km > 0.3)), `the signpost says ${names.join(', ')}`);
  for (const a of post.arms) if (a.name !== s.name) assert.ok(W.sites.some(q => q.name === a.name && q !== s), `${a.name}: no such place`);
  // (walls: she runs into the board's face and stops before it)
  const sim = new Sim(W), h = sim.hero, ux = Math.sin(board.yaw), uz = Math.cos(board.yaw);
  stand(sim, board.x + ux * 4, board.z + uz * 4);
  play(sim, 2, input({ mx: -ux, mz: -uz }));
  assert.ok((h.x - board.x) * ux + (h.z - board.z) * uz > HOPE.board.deep / 2, 'she walked through the board');
  assert.ok(!isFree(W, post.x, post.z, HERO.r, post.y), 'the signpost is no wall');
  console.log(`      (the board ${flat(board, T || s).toFixed(1)} m from the middle; the signpost: ${post.arms.map(a => `${a.name}${a.km ? ' ' + a.km + ' km' : ''}`).join(', ')})`);
});

test('the would-be heroes of the village of Hope are none now: the town\'s own people walk it and give her tasks (hope-folk.js, tools/hope-test.js); the map answers none, the same every time', () => {
  const H = hopefulsOf(W), sites = JSON.stringify(W.sites);
  assert.ok(H && H.people.length === HOPE.folk.n && HOPE.folk.n === 0, 'would-be heroes walk the town');
  assert.equal(hopefulsOf(W), H, 'worked out again');
  assert.equal(hopefulAt(H, 0, 12.5, W), null);
  assert.equal(JSON.stringify(W.sites), sites, 'working them out wrote to the map');
});

run();
