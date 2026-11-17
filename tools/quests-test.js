// The checks of her tasks (shared/quests.js), run in Node with no browser:  node tools/quests-test.js
// The elder stands by the middle of the village of Hope, on free ground, worked out from the map alone; a new heroine
// stands out of the town facing him, and her way to him on foot is open; walking up to him, on foot, ends the first
// task and turns her to him; the wolves and then the orcs are counted, others not; what she has done is kept between
// visits; a game that has not begun them has none.
import assert from 'node:assert/strict';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { QUESTS, ARRIVE, NPCS } from '../shared/config/quests.js';
import { HERO } from '../shared/config/core.js';
import { npcAt, spotOf } from '../shared/quests.js';
import { isFree, freeSpot, footWall, floorAt } from '../shared/map.js';
import { turnTo } from '../shared/hero.js';
import { killed } from '../shared/progress.js';
import { saveOf, loadSave } from '../shared/save.js';
import { W, test, run, go, input } from './lib/isle.js';

const copy = x => JSON.parse(JSON.stringify(x)); // (as the browser keeps it)
const hope = () => W.sites.find(s => s.key === 'hope');
const elder = () => npcAt(W, 'elder');
const faces = (h, p) => Math.abs(turnTo(h.yaw, Math.atan2(p.x - h.x, p.z - h.z)));
/** The page's game alone: her level counts and the tasks are begun. */
function begun() {
  const sim = new Sim(W);
  sim.levels = true;
  sim.quests.begin();
  return sim;
}
const felled = (sim, kind, n) => {
  for (let k = 0; k < n; k++) killed(sim, { kind, lv: 1, tier: 'D' });
};
const told = (sim, kind) => sim.events.filter(e => e.kind === kind).map(e => e.q);

test('the places the tasks name are on the island, and the first task leads to the elder of Hope', () => {
  for (const q of QUESTS) if (q.go) assert.ok(W.sites.some(s => s.key === q.go), `no place «${q.go}» on the island`);
  for (const q of QUESTS) if (q.who) assert.ok(NPCS[q.who] && NPCS[q.who].at === q.go, `the task «${q.id}» names a person «${q.who}» who is not of its place`);
  const sim = begun();
  assert.equal(sim.quests.now.id, 'hope');
  assert.deepEqual(told(sim, 'questNew'), ['hope']);
  const g = sim.quests.target();
  assert.ok(g && g.key === 'elder' && g === elder(), 'the first task does not lead to the elder');
});

test('the elder stands by the middle of Hope, on free dry ground, facing its road: worked out from the map alone', () => {
  const s = hope(), P = NPCS.elder, sites = JSON.stringify(W.sites), n = spotOf(W, 'elder'), far = Math.hypot(n.x - s.x, n.z - s.z);
  assert.ok(far <= P.far, `he stands ${far.toFixed(1)} m from the village's middle`);
  assert.ok(isFree(W, n.x, n.z, P.room, n.y), `no room of ${P.room} m round him`);
  assert.ok(W.waterAt(n.x, n.z) <= W.groundAt(n.x, n.z) && Math.abs(n.y - W.groundAt(n.x, n.z)) < 0.5, 'he stands in water, or not on the ground');
  assert.ok(Math.sin(n.yaw) * (s.qx - n.x) + Math.cos(n.yaw) * (s.qz - n.z) > 0, 'he does not face the road');
  assert.deepEqual(spotOf(W, 'elder'), n, 'worked out again, he stands elsewhere');
  assert.deepEqual(npcAt(W, 'elder'), n);
  assert.equal(JSON.stringify(W.sites), sites, 'working out his spot wrote to the map');
  assert.equal(spotOf({ sites: [] }, 'elder'), null, 'a map with no village of Hope has an elder');
  console.log(`      (he stands ${far.toFixed(1)} m from the middle of ${s.name})`);
});

test('a new heroine stands out of the town, on dry ground, facing the elder', () => {
  const sim = begun(), h = sim.hero, s = hope(), far = Math.hypot(h.x - s.x, h.z - s.z);
  assert.ok(far > s.r + 100 && far < ARRIVE.far + 150, `she stands ${far.toFixed(0)} m from the town`);
  assert.ok(W.waterAt(h.x, h.z) <= W.groundAt(h.x, h.z), 'she stands in water');
  assert.ok(Math.abs(h.y - W.groundAt(h.x, h.z)) < 1.5, `she stands ${(h.y - W.groundAt(h.x, h.z)).toFixed(1)} m over the ground`);
  assert.ok(faces(h, elder()) < 0.01, 'she does not face the elder');
  sim.step(NO_INPUT);
  assert.ok(Math.hypot(sim.hero.x - h.x, sim.hero.z - h.z) < 0.5, 'she was moved off her place by the first step');
});

// Her way on foot from (x, z), her feet at y, to within `reach` m of p: a search over a grid of 1 m (A*), each move one
// her feet can make (map.js footWall: no ledge, no rock too steep to walk up) onto the floor she would stand on there
// (a bridge's deck too: floorAt), with room for her, no deeper water than WADE and no edge to fall from within a metre
// (the deck's side). A square is two places: on the land and on what stands over it (a deck). The squares of the way, or null.
const WADE = 0.6; // m of water over her feet she may wade through (a river is no way: she would walk its bed under the water)
function wayOnFoot(x, z, y, p, reach) {
  const at = (i, k, fy) => `${i},${k},${fy > W.groundAt(i, k) + HERO.deck ? 1 : 0}`;
  const I = Math.round(x), K = Math.round(z), Y = floorAt(W, I, K, y), from = new Map([[at(I, K, Y), null]]), heap = [[0, I, K, 0, Y]];
  const push = e => {
    heap.push(e);
    for (let j = heap.length - 1; j > 0; ) {
      const up = (j - 1) >> 1;
      if (heap[up][0] <= heap[j][0]) break;
      [heap[up], heap[j]] = [heap[j], heap[up]];
      j = up;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let j = 0; ; ) {
        const a = 2 * j + 1, b = a + 1;
        let m = j;
        if (a < heap.length && heap[a][0] < heap[m][0]) m = a;
        if (b < heap.length && heap[b][0] < heap[m][0]) m = b;
        if (m === j) break;
        [heap[m], heap[j]] = [heap[j], heap[m]];
        j = m;
      }
    }
    return top;
  };
  while (heap.length && from.size < 400000) {
    const [, i, k, g, fy] = pop();
    if (Math.hypot(i - p.x, k - p.z) <= reach) {
      const way = [];
      for (let c = [i, k, fy]; c; c = from.get(at(...c))) way.push({ x: c[0], z: c[1] });
      return way.reverse();
    }
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const ni = i + di, nk = k + dk;
      if (footWall(W, i, k, ni, nk, fy, false)) continue;
      const ny = floorAt(W, ni, nk, fy), c = at(ni, nk, ny);
      if (from.has(c) || !isFree(W, ni, nk, HERO.r, ny) || W.waterAt(ni, nk) > ny + WADE) continue;
      if (ROUND.some(([ei, ek]) => floorAt(W, ni + ei, nk + ek, ny) < ny - HERO.step)) continue;
      from.set(c, [i, k, fy]);
      const step = g + Math.hypot(di, dk);
      push([step + Math.hypot(ni - p.x, nk - p.z), ni, nk, step, ny]);
    }
  }
  return null;
}
const ROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

test('her way on foot to the elder is open: she runs it, and walking up to him ends the task', () => {
  const sim = begun(), h = sim.hero, n = elder(), r = QUESTS[0].r, way = wayOnFoot(h.x, h.z, h.y, n, r - 0.5);
  assert.ok(way, 'no way on foot from where she stands to the elder');
  // she runs it: each step towards the next square of the way 2 m off
  let at = 0;
  const steer = () => {
    while (at < way.length - 1 && Math.hypot(way[at].x - h.x, way[at].z - h.z) < 2) at++;
    return go(way[at].x - h.x, way[at].z - h.z);
  };
  const most = Math.ceil((way.length / 10 + 20) * 60);
  let k = 0;
  for (; k < most && sim.quests.i === 0; k++) sim.step(steer());
  assert.equal(sim.quests.i, 1, `she did not reach the elder in ${(most / 60).toFixed(0)} s (stuck ${Math.hypot(n.x - h.x, n.z - h.z).toFixed(1)} m from him)`);
  assert.ok(faces(h, n) < 0.01, 'she does not face him as the talk begins');
  console.log(`      (a way of ${way.length} squares of a metre, run in ${(k / 60).toFixed(1)} s)`);
});

test('walking up to the elder, on foot, ends the first task; in her car, or anywhere else in the village, not', () => {
  const sim = begun(), h = sim.hero, n = elder(), s = hope(), r = QUESTS[0].r;
  for (let k = 0; k < 30; k++) sim.step(NO_INPUT);
  assert.equal(sim.quests.i, 0, 'the task ended before she came');
  // in the village, a few metres past his reach
  const by = freeSpot(W, n.x + (r + 4) * Math.sin(n.yaw), n.z + (r + 4) * Math.cos(n.yaw), HERO.r, n.y, 4);
  Object.assign(h, { x: by.x, z: by.z, y: W.surfaceAt(by.x, by.z), vx: 0, vz: 0 });
  sim.step(NO_INPUT);
  assert.ok(Math.hypot(h.x - s.x, h.z - s.z) < s.r && sim.quests.i === 0, 'the task ended in the village, away from him');
  // in her car beside him
  Object.assign(sim.car, { x: by.x, z: by.z, y: W.surfaceAt(by.x, by.z), vx: 0, vz: 0, yaw: n.yaw });
  Object.assign(h, { x: by.x + 1.6, z: by.z });
  sim.step(input({ use: true }));
  assert.ok(h.inCar, 'she did not get into her car');
  Object.assign(sim.car, { x: n.x + 1.5 * Math.sin(n.yaw), z: n.z + 1.5 * Math.cos(n.yaw) });
  sim.step(NO_INPUT);
  assert.equal(sim.quests.i, 0, 'the task ended with her in her car');
  // on foot by him: done, and she faces him
  Object.assign(sim.car, { x: by.x, z: by.z });
  h.inCar = false;
  Object.assign(h, { x: n.x + 2 * Math.sin(n.yaw + 0.5), z: n.z + 2 * Math.cos(n.yaw + 0.5), y: n.y, yaw: n.yaw, vx: 0, vz: 0 });
  sim.step(NO_INPUT);
  assert.equal(sim.quests.now.id, 'wolves');
  assert.ok(faces(h, n) < 0.01, 'she does not face him');
  assert.deepEqual(told(sim, 'questDone'), ['hope']);
  assert.deepEqual(told(sim, 'questNew'), ['hope', 'wolves']);
  assert.ok(sim.quests.target().kind === 'wolf', 'the map does not lead her to wolves');
  // and she does not walk through him
  for (let k = 0; k < 60; k++) sim.step(go(n.x - h.x, n.z - h.z, false));
  const near = Math.hypot(h.x - n.x, h.z - n.z);
  assert.ok(near >= HERO.r + n.r - 0.01 && near < HERO.r + n.r + 0.3, `walking into him she stands ${near.toFixed(2)} m from him`);
});

test('the wolves are counted, other creatures not; then the orcs', () => {
  const sim = begun();
  sim.quests.done(); // (the town reached)
  felled(sim, 'orc', 5);
  assert.equal(sim.quests.got, 0, 'an orc counted for the wolves');
  felled(sim, 'wolf', 14);
  assert.equal(sim.quests.got, 14);
  assert.equal(sim.quests.now.id, 'wolves');
  felled(sim, 'wolf', 1);
  assert.equal(sim.quests.now.id, 'orcs');
  assert.equal(sim.quests.got, 0);
  felled(sim, 'orc', 50);
  assert.equal(sim.quests.now, null, 'the tasks did not end');
  assert.equal(told(sim, 'questDone').at(-1), 'orcs'); // (the news keeps the last forty: the earlier ones are gone by now)
  assert.equal(sim.quests.i, QUESTS.length);
  felled(sim, 'orc', 3); // (no task: nothing breaks)
});

test('what she has done is kept between visits; an older record is read the right way', () => {
  const sim = begun();
  sim.quests.done();
  felled(sim, 'wolf', 7);
  const rec = copy(saveOf(sim));
  assert.deepEqual(rec.quest, { i: 1, got: 7 });
  const back = new Sim(W);
  back.levels = true;
  assert.ok(loadSave(back, rec));
  back.quests.begin();
  assert.equal(back.quests.now.id, 'wolves');
  assert.equal(back.quests.got, 7);
  assert.ok(Math.hypot(back.hero.x - sim.hero.x, back.hero.z - sim.hero.z) > 1, 'a heroine on her second task was put out of the town again');
  const old = copy(rec);
  delete old.quest;
  const played = new Sim(W);
  played.levels = true;
  assert.ok(loadSave(played, { ...old, lvl: 4 }), 'a record kept before there were tasks is refused');
  assert.equal(played.quests.i, 1, 'a heroine who has played already is sent to the town again');
  const fresh = new Sim(W);
  assert.ok(loadSave(fresh, { ...old, lvl: 1, xp: 0 }));
  assert.equal(fresh.quests.i, 0);
  for (const bad of [{ i: -1, got: 0 }, { i: QUESTS.length + 1, got: 0 }, { i: 1, got: 1.5 }, 'x', null]) assert.equal(loadSave(new Sim(W), { ...rec, quest: bad }), false, `a spoiled task ${JSON.stringify(bad)} was taken`);
});

test('a game that has not begun the tasks (online, the older tests) has none and moves nobody', () => {
  const sim = new Sim(W);
  sim.levels = true;
  const at = { x: sim.hero.x, z: sim.hero.z };
  felled(sim, 'wolf', 20);
  sim.step(NO_INPUT);
  assert.equal(sim.quests.now, null);
  assert.equal(sim.quests.got, 0);
  assert.ok(Math.hypot(sim.hero.x - at.x, sim.hero.z - at.z) < 0.5);
  const bare = new Sim(W);
  bare.quests.begin();
  assert.equal(bare.quests.now, null, 'a game where her level does not count was given tasks');
});

run();
