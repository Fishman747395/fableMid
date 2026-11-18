// The checks of her tasks (shared/quests.js), run in Node with no browser:  node tools/quests-test.js
// The elder stands by the middle of the village of Hope, on free ground, worked out from the map alone; a new heroine
// stands out of the town facing him, and her way to him on foot is open; walking up to him, on foot, ends the first
// task and turns her to him; the wolves and then the orcs are counted, others not; what she has done is kept between
// visits; a game that has not begun them has none.
// Online (server/room.js, client/link.js) the same tasks are the room's word: given as she comes in, her kills counted
// by the room, kept with her level by the server (server/players.js), foreseen by her page only as far as her own
// keys go (the walk up to the elder), on the island's room with a test's own creatures.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { QUESTS, ARRIVE, NPCS } from '../shared/config/quests.js';
import { HERO, NET, TICK } from '../shared/config/core.js';
import { KEEP } from '../shared/config/progress.js';
import { npcAt, spotOf } from '../shared/quests.js';
import { isFree, freeSpot, footWall, floorAt, startOf } from '../shared/map.js';
import { turnTo } from '../shared/hero.js';
import { killed } from '../shared/progress.js';
import { saveOf, loadSave } from '../shared/save.js';
import { packInput } from '../shared/protocol.js';
import { Room } from '../server/room.js';
import { Players } from '../server/players.js';
import { Link } from '../client/link.js';
import { W, test, run, go, input, X0, Z0 } from './lib/isle.js';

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

test('a game that has not begun the tasks (the older tests; online, a page before the server\'s word) has none and moves nobody', () => {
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

// ---- online: the room's word (server/room.js; her page: client/link.js) ----
const EAST = Math.PI / 2;
const put = (h, x, z, yaw = EAST) => Object.assign(h, { x, z, yaw, y: floorAt(W, x, z, W.groundAt(x, z) + 1), vx: 0, vz: 0, vy: 0, air: false, safe: 0 });
const shoot = (h, at) => input({ attack: true, aim: Math.atan2(at.x - h.x, at.z - h.z) });
const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), 'quests-')); // (a folder of the players' records of the test's own)
/** A room on the island with no creatures but those a test puts into it; store: where it keeps the players' records. */
function roomOf(store = null) {
  const room = new Room(W, store);
  room.herd.packs = [];
  return room;
}
/** A player comes in: the room's player, and what her page was sent (copies, as they go on the wire). */
function enter(room, record = null, o = {}) {
  const got = [], p = room.join(m => got.push(JSON.parse(JSON.stringify(m))), () => {}, record, o);
  return { p, got };
}
/** The room's steps, each player pressing her keys (a function of her place in `ps` and the step's number). */
function steps(room, ps, n, keys = (j, i) => NO_INPUT) {
  for (let i = 0; i < n; i++) {
    ps.forEach((p, j) => room.input(p, [packInput(p.seq + 1, keys(j, i))]));
    room.step();
  }
}
const snaps = got => got.filter(m => m.t === 's');
const news = (got, kind) => snaps(got).flatMap(m => m.news).filter(e => e.kind === kind);
/** A page (client/link.js) fed what she was sent: her game as her page has it. */
function pageOf(got) {
  const page = new Link(new Sim(W), () => {});
  for (const m of got) page.take(m);
  return page;
}

test('online the room gives her the tasks as alone: a new heroine comes in out of the town, facing the elder, and her page is told her task; a second comes in beside her, not in her; one past the first task comes in by the start, on hers; the elder stands in the room\'s world', () => {
  const dir = scratch(), store = new Players(dir);
  fs.writeFileSync(path.join(dir, 'old.json'), JSON.stringify({ v: 1, lvl: 2, xp: 0 })); // (a record kept before there were tasks: she has played)
  const room = roomOf(store), A = enter(room), B = enter(room), C = enter(room, 'old'), [a, b, c] = [A, B, C].map(P => P.p.sim.hero);
  const alone = begun().hero, S = startOf(W);
  assert.ok(Math.hypot(a.x - alone.x, a.z - alone.z) < 1e-9 && faces(a, elder()) < 0.01 && A.p.sim.quests.now.id === 'hope', 'a new heroine online does not stand where she stands alone, facing the elder, on her first task');
  const ab = Math.hypot(a.x - b.x, a.z - b.z);
  assert.ok(ab >= 2 * HERO.r - 1e-9 && ab <= 2 * NET.entry && Math.abs(b.y - W.groundAt(b.x, b.z)) < 0.05 && B.p.sim.quests.now.id === 'hope', `the second new heroine stands ${ab.toFixed(2)} m from the first, or not on the ground, or not on her first task`);
  assert.ok(Math.hypot(c.x - S.x, c.z - S.z) < 3 * NET.entry && C.p.sim.quests.now.id === 'wolves' && C.p.sim.quests.got === 0, 'one who has played (a record kept before the tasks) does not come in by the start, on the wolves');
  steps(room, [A.p, B.p, C.p], NET.snap);
  for (const [P, q] of [[A, 'hope'], [B, 'hope'], [C, 'wolves']]) {
    const first = snaps(P.got)[0], page = pageOf(P.got);
    assert.ok(first.news.some(e => e.kind === 'questNew' && e.q === q) && first.me.quest[0] === QUESTS.findIndex(x => x.id === q), `her page is not told her task «${q}» in her first snapshot`);
    assert.ok(page.sim.quests.now?.id === q && page.sim.events.some(e => e.kind === 'questNew' && e.q === q), `her page does not show her task «${q}»`);
  }
  // (the elder stands in the room's world too: she does not walk through him there)
  const n = elder();
  put(c, n.x + 2 * Math.sin(n.yaw), n.z + 2 * Math.cos(n.yaw), n.yaw + Math.PI);
  steps(room, [C.p], 60, () => go(Math.sin(n.yaw + Math.PI), Math.cos(n.yaw + Math.PI), false));
  const near = Math.hypot(c.x - n.x, c.z - n.z);
  assert.ok(near >= HERO.r + n.r - 0.01 && near < HERO.r + n.r + 0.3, `walking into the elder online she stands ${near.toFixed(2)} m from him`);
  fs.rmSync(dir, { recursive: true });
});

test('online the room counts her kills for her task: a wolf of the room she struck counts for her (and for whoever struck it with her), not for one who did not, an orc not for the wolves; her page is told and shows the count; the fifteenth ends the task and gives the orcs', () => {
  const room = roomOf(), Ps = [enter(room), enter(room), enter(room)], ps = Ps.map(P => P.p), [a, b, c] = ps.map(p => p.sim.hero), [A, B, C] = Ps, H = room.herd;
  for (const p of ps) Object.assign(p.sim.quests, { i: 1, got: 0 }); // (the town reached: the wolves)
  put(a, X0, Z0);
  put(b, X0 + 40, Z0, -EAST);
  put(c, X0, Z0 + 30);
  const beast = (kind, x, hp = 0) => {
    const m = H.add(kind, x, Z0, { home: { x, z: Z0 } });
    if (hp) m.hp = hp;
    return m;
  };
  const got = () => ps.map(p => p.sim.quests.got);
  // (a wolf she alone fells)
  const w1 = beast('wolf', X0 + 20, 1);
  steps(room, ps, 40, (j, i) => (j === 0 && i === 0 ? shoot(a, w1) : NO_INPUT));
  assert.ok(w1.dead > 0, 'the first wolf did not fall');
  assert.deepEqual(got(), [1, 0, 0], 'the wolf she felled is not counted for her alone');
  // (a wolf both she and the second strike, and she fells: it counts for both, as its experience goes to both)
  const w2 = beast('wolf', X0 + 20);
  steps(room, ps, 40, (j, i) => (i === 0 && j < 2 ? shoot(j ? b : a, w2) : NO_INPUT));
  assert.ok(w2.hp < w2.max && !w2.dead, 'the two arrows did not both strike the second wolf');
  w2.hp = 1;
  steps(room, ps, 40, (j, i) => (j === 0 && i === 0 ? shoot(a, w2) : NO_INPUT));
  assert.ok(w2.dead > 0, 'the second wolf did not fall');
  assert.deepEqual(got(), [2, 1, 0], 'a wolf two struck is not counted for both, or is for the one who did not strike it');
  // (an orc is no wolf)
  const orc = beast('orc', X0 + 15, 1);
  steps(room, ps, 40, (j, i) => (j === 0 && i === 0 ? shoot(a, orc) : NO_INPUT));
  assert.ok(orc.dead > 0 && got()[0] === 2, 'the orc did not fall, or was counted for the wolves');
  steps(room, ps, NET.snap);
  // (what each page was told, and shows)
  assert.deepEqual(news(A.got, 'questGot').map(e => [e.q, e.got, e.of]), [['wolves', 1, 15], ['wolves', 2, 15]], 'her page was not told each wolf');
  assert.ok(news(B.got, 'questGot').length === 1 && !news(C.got, 'questGot').length, 'a page was told a wolf that was not hers');
  for (const [P, n] of [[A, 2], [B, 1], [C, 0]]) {
    const page = pageOf(P.got);
    assert.ok(page.sim.quests.now?.id === 'wolves' && page.sim.quests.got === n, `a page shows ${page.sim.quests.got} wolves, not ${n}`);
  }
  // (her task goes on the wire only when it changes: the one who did nothing was sent it once)
  const sent = P => snaps(P.got).filter(s => s.me.quest);
  assert.ok(sent(C).length === 1 && snaps(C.got)[0].me.quest && sent(A).length === 3, `her task was sent in ${sent(A).length} of ${snaps(A.got).length} snapshots, the idle one's in ${sent(C).length}`);
  console.log(`      (her task on the wire: ${JSON.stringify({ quest: sent(A)[0].me.quest }).length - 2} bytes, in ${sent(A).length} of her ${snaps(A.got).length} snapshots: the first, and two wolves)`);
  // (the fifteenth wolf: the task is done, the orcs are hers)
  A.p.sim.quests.got = 14;
  const w3 = beast('wolf', X0 + 20, 1);
  steps(room, ps, 40, (j, i) => (j === 0 && i === 0 ? shoot(a, w3) : NO_INPUT));
  steps(room, ps, NET.snap);
  assert.ok(A.p.sim.quests.now.id === 'orcs' && A.p.sim.quests.got === 0, 'the fifteenth wolf did not end her task');
  assert.ok(news(A.got, 'questDone').some(e => e.q === 'wolves') && news(A.got, 'questNew').some(e => e.q === 'orcs') && sent(A).at(-1).me.quest.join() === '2,0', 'her page was not told the task done and the next');
  assert.ok(pageOf(A.got).sim.quests.now?.id === 'orcs', 'her page does not show the orcs');
});

test('her task is kept with her level on the server: back after she left, and after the server was stopped and started again, she is as far in it as she was; her wallet\'s new record begins with her browser\'s; a record of before the tasks is read by her level, and a spoiled word of it never loses her level', () => {
  const dir = scratch(), room = roomOf(new Players(dir)), A = enter(room, 'k1', { by: 'browser' }), file = name => path.join(dir, name + '.json');
  assert.ok(A.p.sim.quests.i === 0 && A.got[0].kept === 'browser');
  Object.assign(A.p.sim.quests, { i: 1, got: 7 });
  steps(room, [A.p], Math.round(KEEP.every / TICK));
  assert.deepEqual(JSON.parse(fs.readFileSync(file('k1'), 'utf8')), { v: 1, lvl: 1, xp: 0, quest: { i: 1, got: 7 } }, 'her task was not written within KEEP.every s');
  A.p.sim.quests.got = 8;
  room.leave(A.p.id);
  const back = enter(room, 'k1').p, S = startOf(W);
  assert.ok(back.sim.quests.now.id === 'wolves' && back.sim.quests.got === 8 && Math.hypot(back.sim.hero.x - S.x, back.sim.hero.z - S.z) < 3 * NET.entry, 'back with the same key, she is not on her task as far as she left it (or was put out of the town again)');
  // (the server is stopped: its stop writes every player's record, server/net.js save; started again, a new room on the same folder)
  back.sim.quests.got = 9;
  room.players.forEach(p => room.keep(p));
  const again = enter(roomOf(new Players(dir)), 'k1').p;
  assert.ok(again.sim.quests.i === 1 && again.sim.quests.got === 9, 'after the server was started again, her task is not where it was');
  const wallet = enter(roomOf(new Players(dir)), 'w1', { from: 'k1', by: 'wallet' }).p;
  assert.ok(wallet.sim.quests.i === 1 && wallet.sim.quests.got === 9, 'her wallet\'s new record does not begin with her browser\'s task');
  // (records kept before there were tasks: her level is kept, her task by it)
  const store = new Players(dir), keep = (name, rec) => fs.writeFileSync(file(name), JSON.stringify(rec));
  keep('o1', { v: 1, lvl: 4, xp: 10 });
  keep('o2', { v: 1, lvl: 1, xp: 0 });
  assert.deepEqual(store.read('o1'), { lvl: 4, xp: 10, quest: { i: 1, got: 0 } }, 'an older record of a heroine who has played is not on the wolves');
  assert.deepEqual(store.read('o2'), { lvl: 1, xp: 0, quest: { i: 0, got: 0 } }, 'an older record of a new heroine is not on her first task');
  for (const bad of ['x', null, 7, [1, 2], { i: -1, got: 0 }, { i: QUESTS.length + 1, got: 0 }, { i: 1, got: 1.5 }, { i: '1', got: 0 }, { i: 1, got: -2 }]) {
    keep('b', { v: 1, lvl: 3, xp: 5, quest: bad });
    assert.deepEqual(store.read('b'), { lvl: 3, xp: 5, quest: { i: 1, got: 0 } }, `a record with the task ${JSON.stringify(bad)} lost her level, or took the task`);
  }
  assert.ok(fs.existsSync(file('b')) && !fs.readdirSync(dir).some(f => f.includes('.bad-')), 'a record with a spoiled task was put aside');
  const old = enter(roomOf(store), 'o1').p;
  assert.ok(old.sim.hero.lvl === 4 && old.sim.quests.now.id === 'wolves' && Math.hypot(old.sim.hero.x - S.x, old.sim.hero.z - S.z) < 3 * NET.entry, 'one of an older record does not come in by the start, of her level, on the wolves');
  fs.rmSync(dir, { recursive: true });
});

// One page (client/link.js) against a room over a fair wire: every message `ms` late, in its order (a WebSocket's);
// the page's frames 60 a second, the room's steps by its clock (no luck: the same every run). keys(link, t): what
// she presses at a step of her page. Returns the page, her player in the room, what her page was sent, and a run of
// so many seconds more.
function wired(room, keys, ms = 40) {
  let t = 0, frame = 0, step = 0, owed = 0;
  const up = [], down = [], got = [];
  const link = new Link(new Sim(W), s => up.push({ at: t + ms, s }), () => t);
  const p = room.join(m => (got.push(JSON.parse(JSON.stringify(m))), down.push({ at: t + ms, s: JSON.stringify(m) })));
  const go = seconds => {
    for (const end = t + seconds * 1000; t < end; t++) {
      while (up.length && up[0].at <= t) {
        const o = JSON.parse(up.shift().s);
        if (o.t === 'i') room.input(p, o.k, o.at, o.c);
      }
      for (; step <= t; step += TICK * 1000) room.step();
      if (t < frame) continue;
      frame += 1000 / 60;
      while (down.length && down[0].at <= t) link.take(down.shift().s);
      for (owed += link.pace / 60; owed >= TICK; owed -= TICK) link.step(keys(link, t));
      link.flush();
      link.draw(1 / 60);
    }
  };
  return { link, p, got, go };
}

test('online her page foresees her walk up to the elder: the talk begins on her page at once (told once, never again by the server), and the server\'s game ends the task by the same keys; while the talk plays her page sends keys that press nothing, and the server steps her by no key she did not press', () => {
  const room = roomOf(), n = elder(), r = QUESTS[0].r, by = freeSpot(W, n.x + (r + 4) * Math.sin(n.yaw), n.z + (r + 4) * Math.cos(n.yaw), HERO.r, n.y, 4);
  let talk = null; // (the moment her page began the talk: the room's game then, and the steps it had taken by no key of hers)
  const { link, p, got, go: play } = wired(room, (L, t) => {
    const h = L.sim.hero;
    if (!L.quest) return NO_INPUT; // (not her game yet: the server's word has not come)
    if (!talk && L.sim.events.some(e => e.kind === 'questDone' && e.q === 'hope')) talk = { t, seq: L.seq, room: p.sim.quests.i, still: p.sim.tick - p.ack };
    // (the talk: game.js steps her game with nothing pressed, looking where the camera looks, and sends that)
    if (talk) return { ...NO_INPUT, aim: h.yaw };
    const d = Math.hypot(n.x - h.x, n.z - h.z);
    return go((n.x - h.x) / d, (n.z - h.z) / d, false); // (a way of keys is a unit's length at most: protocol.js readInput)
  });
  put(p.sim.hero, by.x, by.z, Math.atan2(n.x - by.x, n.z - by.z));
  const SECONDS = 12;
  play(SECONDS);
  assert.ok(talk && talk.room === 0, 'her page did not begin the talk, or not before the server\'s game knew she was there');
  assert.ok(p.sim.quests.now.id === 'wolves' && link.sim.quests.now.id === 'wolves' && faces(p.sim.hero, n) < 0.01, 'the room\'s game did not end her task by her keys, or her page does not have the next one');
  const mine = link.sim.events.filter(e => e.kind === 'questDone'), its = p.sim.events.filter(e => e.kind === 'questDone');
  assert.ok(mine.length === 1 && its.length === 1 && mine[0].tick === its[0].tick, 'her page told the task done twice, or at another step of her game than the server did');
  assert.ok(!news(got, 'questDone').length, 'the server told her page the task her own keys had done (the talk would begin again)');
  assert.equal(link.stats.fixes, 0, 'her page was put right: it did not foresee her walk to him');
  // (the talk, to the end of the run: her page took a step and sent its keys every step, the server stepped her by
  // each of them, a wire's time later, and took no step without them)
  const talked = (SECONDS * 1000 - talk.t) / (TICK * 1000), late = 1 + NET.queue.aim + Math.ceil(40 / (TICK * 1000));
  assert.ok(p.sim.tick - p.ack === talk.still && p.ack - talk.seq > talked - late - 2, `the server stepped her ${p.sim.tick - p.ack - talk.still} times by keys she did not press, or stepped her by ${p.ack - talk.seq} keys of a talk of ${talked.toFixed(0)} steps`);
});

run();
