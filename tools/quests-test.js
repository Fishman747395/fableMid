// The checks of her tasks (shared/quests.js), run in Node with no browser:  node tools/quests-test.js
// The elder stands on the square of the town of Hope, on free ground, worked out from the map alone; a new heroine
// stands out of the town facing him, and her way to him on foot is open; walking up to him, on foot, ends the first
// task and turns her to him; the wolves and then the orcs are counted, others not; what she has done is kept between
// visits; a game that has not begun them has none.
// Online (server/room.js, client/link.js) the same tasks are the room's word: given as she comes in, her kills counted
// by the room, kept with her level by the server (server/players.js), foreseen by her page only as far as her own
// keys go (the walk up to the elder), on the island's room with a test's own creatures.
import { ARCHER } from '../shared/config/classes.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { QUESTS, ARRIVE, NPCS, SIDES, SIDE } from '../shared/config/quests.js';
import { NOOB } from '../shared/config/noob.js';
import { TOWN_SIDES } from '../shared/config/town-quests.js';
import { SPECIES } from '../shared/config/bestiary.js';
import { HERO, NET, TICK } from '../shared/config/core.js';
import { KEEP } from '../shared/config/progress.js';
import { npcAt, spotOf } from '../shared/quests.js';
import { isFree, freeSpot, footWall, floorAt, startOf } from '../shared/map.js';
import { turnTo } from '../shared/hero.js';
import { killed, setLevel, need } from '../shared/progress.js';
import { placeOf, thingAt } from '../shared/quest-places.js';
import { sortOf, readSide } from '../shared/side-quests.js';
import { PEOPLE, TO, CHAT, SIDE_TEXT } from '../client/side-words.js';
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
  // (the elder stands on the square of the town of Hope: a place of the town, hope-town.js W.hopeTown.places)
  const townOf = at => (W.hopeTown && W.hopeTown.places.some(p => p.key === at) ? W.hopeTown.key : at);
  for (const q of QUESTS) if (q.who) assert.ok(NPCS[q.who] && townOf(NPCS[q.who].at) === q.go, `the task «${q.id}» names a person «${q.who}» who is not of its place`);
  const sim = begun();
  assert.equal(sim.quests.now.id, 'hope');
  assert.deepEqual(told(sim, 'questNew'), ['hope']);
  const g = sim.quests.target();
  assert.ok(g && g.key === 'elder' && g === elder(), 'the first task does not lead to the elder');
});

test('the elder stands on the square of the town of Hope, on free dry ground, looking out over it to the main street: worked out from the map alone', () => {
  const s = placeOf(W, NPCS.elder.at), P = NPCS.elder, T = W.hopeTown, sites = JSON.stringify(W.sites), n = spotOf(W, 'elder'), far = Math.hypot(n.x - s.x, n.z - s.z);
  assert.ok(far <= P.far && Math.hypot(n.x - T.x, n.z - T.z) < T.r, `he stands ${far.toFixed(1)} m from the town's square, or out of the town`);
  assert.ok(isFree(W, n.x, n.z, P.room, n.y), `no room of ${P.room} m round him`);
  assert.ok(W.waterAt(n.x, n.z) <= W.groundAt(n.x, n.z) && Math.abs(n.y - W.groundAt(n.x, n.z)) < 0.5, 'he stands in water, or not on the ground');
  assert.ok(Math.sin(n.yaw) * -s.nx + Math.cos(n.yaw) * -s.nz > 0.9, 'he does not look out over the square to the main street');
  assert.deepEqual(spotOf(W, 'elder'), n, 'worked out again, he stands elsewhere');
  assert.deepEqual(npcAt(W, 'elder'), n);
  assert.equal(JSON.stringify(W.sites), sites, 'working out his spot wrote to the map');
  assert.equal(spotOf({ sites: [] }, 'elder'), null, 'a map with no village of Hope has an elder');
  console.log(`      (he stands ${far.toFixed(1)} m from the square of ${T.name})`);
});

test('a new heroine begins where the island says the game begins (by the drill line, island-drill.js), on dry ground, given her first task; a map that says nothing puts her out of the town, facing the elder', () => {
  const sim = begun(), h = sim.hero, s = hope();
  assert.ok(Math.hypot(h.x - W.begin.x, h.z - W.begin.z) < 0.5 && Math.abs(h.yaw - W.begin.yaw) < 1e-9, 'she was moved off where the game begins');
  assert.ok(W.waterAt(h.x, h.z) <= W.groundAt(h.x, h.z), 'she stands in water');
  assert.ok(Math.abs(h.y - W.groundAt(h.x, h.z)) < 1.5, `she stands ${(h.y - W.groundAt(h.x, h.z)).toFixed(1)} m over the ground`);
  assert.ok(sim.events.some(e => e.kind === 'questNew'), 'she was given no task');
  // (a map with no spawn: out of the town, facing the elder, as before the drill line)
  const plain = new Sim(Object.create(W, { begin: { value: undefined }, beginCar: { value: undefined } }));
  plain.levels = true;
  plain.quests.begin();
  const p = plain.hero, far = Math.hypot(p.x - s.x, p.z - s.z);
  assert.ok(far > s.r + 100 && far < ARRIVE.far + 150, `she stands ${far.toFixed(0)} m from the town`);
  assert.ok(faces(p, elder()) < 0.01, 'she does not face the elder');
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
  const most = Math.ceil((way.length / 6 + 20) * 60); // (the way is the Tract's 1.8 km from the quay now: at her run of some 8 m/s over the land)
  let k = 0;
  for (; k < most && sim.quests.i === 0; k++) sim.step(steer());
  assert.equal(sim.quests.i, 1, `she did not reach the elder in ${(most / 60).toFixed(0)} s (stuck ${Math.hypot(n.x - h.x, n.z - h.z).toFixed(1)} m from him)`);
  assert.ok(faces(h, n) < 0.01, 'she does not face him as the talk begins');
  console.log(`      (a way of ${way.length} squares of a metre, run in ${(k / 60).toFixed(1)} s)`);
});

test('walking up to the elder, on foot, ends the first task; in her car, or anywhere else in the town, not', () => {
  const sim = begun(), h = sim.hero, n = elder(), s = W.hopeTown, r = QUESTS[0].r;
  for (let k = 0; k < 30; k++) sim.step(NO_INPUT);
  assert.equal(sim.quests.i, 0, 'the task ended before she came');
  // in the village, a few metres past his reach
  const by = freeSpot(W, n.x + (r + 4) * Math.sin(n.yaw), n.z + (r + 4) * Math.cos(n.yaw), HERO.r, n.y, 4);
  Object.assign(h, { x: by.x, z: by.z, y: W.surfaceAt(by.x, by.z), vx: 0, vz: 0 });
  sim.step(NO_INPUT);
  assert.ok(Math.hypot(h.x - s.x, h.z - s.z) < s.r && sim.quests.i === 0, 'the task ended in the town, away from him');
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

test('the wolves are counted, other creatures not; then the orcs; then her thread waits for her level at the first far town', () => {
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
  // (past the orcs her thread goes on to the far towns, each chapter waiting for her level: config/town-quests.js)
  const next = QUESTS[QUESTS.findIndex(q => q.id === 'orcs') + 1];
  assert.ok(sim.hero.lvl < next.lv && sim.quests.now === null && sim.quests.waits === next, 'past the orcs her thread does not wait for her level at the first far town');
  assert.equal(told(sim, 'questDone').at(-1), 'orcs'); // (the news keeps the last forty: the earlier ones are gone by now)
  felled(sim, 'orc', 3); // (no task for her level yet: nothing breaks, nothing counted)
  assert.equal(sim.quests.got, 0);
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
  assert.ok(Math.hypot(back.hero.x - startOf(W).x, back.hero.z - startOf(W).z) < 0.5, 'a heroine on her second task was moved off where the game begins');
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
// (her bow aimed at the creature's middle, as the page aims it: up or down too, client/aim.js)
const shoot = (h, at) => input({ attack: true, aim: Math.atan2(at.x - h.x, at.z - h.z), tilt: Math.atan2(at.y + at.h / 2 - (h.y + ARCHER.arrow.chest), Math.hypot(at.x - h.x, at.z - h.z)) });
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

test('online the room gives her the tasks as alone: a new heroine comes in where she does alone (where the game begins: the drill line), and her page is told her task; a second comes in beside her, not in her; one past the first task comes in by the start, on hers; the elder stands in the room\'s world', () => {
  const dir = scratch(), store = new Players(dir);
  fs.writeFileSync(path.join(dir, 'old.json'), JSON.stringify({ v: 1, lvl: 2, xp: 0 })); // (a record kept before there were tasks: she has played)
  const room = roomOf(store), A = enter(room), B = enter(room), C = enter(room, 'old'), [a, b, c] = [A, B, C].map(P => P.p.sim.hero);
  const alone = begun().hero, S = startOf(W);
  assert.ok(Math.hypot(a.x - alone.x, a.z - alone.z) < 1e-9 && Math.abs(a.yaw - alone.yaw) < 1e-9 && A.p.sim.quests.now.id === 'hope', 'a new heroine online does not stand where she stands alone, looking her way, on her first task');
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
  // (a new heroine, Росток shut, begins at its level in white things: shared/noob.js outfit; they are kept with her)
  const rec = JSON.parse(fs.readFileSync(file('k1'), 'utf8')), white = (rec.worn || []).length === 6 && rec.worn.every(it => it && it.tier === NOOB.kit.tier);
  assert.deepEqual({ ...rec, worn: undefined }, { v: 1, lvl: NOOB.open ? 1 : NOOB.done, xp: 0, quest: { i: 1, got: 7 }, side: { on: [], done: [] }, at: 'harbour', found: ['harbour'], worn: undefined }, 'her task was not written within KEEP.every s'); // (and the port she stands in: shared/waystones.js)
  assert.ok(NOOB.open || white, 'a new heroine\'s white things were not written with her');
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
  assert.deepEqual(store.read('o1'), { lvl: 4, xp: 10, quest: { i: 1, got: 0 }, side: { on: [], done: [] } }, 'an older record of a heroine who has played is not on the wolves');
  assert.deepEqual(store.read('o2'), { lvl: 1, xp: 0, quest: { i: 0, got: 0 }, side: { on: [], done: [] } }, 'an older record of a new heroine is not on her first task');
  for (const bad of ['x', null, 7, [1, 2], { i: -1, got: 0 }, { i: QUESTS.length + 1, got: 0 }, { i: 1, got: 1.5 }, { i: '1', got: 0 }, { i: 1, got: -2 }]) {
    keep('b', { v: 1, lvl: 3, xp: 5, quest: bad });
    assert.deepEqual(store.read('b'), { lvl: 3, xp: 5, quest: { i: 1, got: 0 }, side: { on: [], done: [] } }, `a record with the task ${JSON.stringify(bad)} lost her level, or took the task`);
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

// ---- side tasks (shared/side-quests.js): the people of the places give them, F by one talks to him ----
const F = input({ use: true });
const sideTold = (sim, kind) => sim.events.filter(e => e.kind === kind);
/** The page's game alone, past the elder (side tasks are given), at a level. */
function sided(lvl = 1) {
  const sim = begun();
  sim.quests.done(); // (she has spoken with the elder)
  if (lvl !== 1) setLevel(sim, lvl);
  return sim;
}
/** She stands on foot `far` m in front of a person, facing him (a free spot, on the ground). */
function standBy(sim, key, far = 1.6) {
  const n = sim.quests.who(key), at = freeSpot(W, n.x + far * Math.sin(n.yaw), n.z + far * Math.cos(n.yaw), HERO.r, n.y, 1) || n; // (one who walks the town: where he is now, hope-folk.js)
  put(sim.hero, at.x, at.z, Math.atan2(n.x - at.x, n.z - at.z));
  return n;
}
/** F by a person: the event it told (the last of a side kind). */
function talkTo(sim, key) {
  standBy(sim, key);
  const was = sim.told;
  sim.step(F);
  return sim.events.filter(e => e.n > was && e.kind.startsWith('side'));
}

test('the side tasks name places and people the island has: each giver stands on free dry ground by his place, apart from the others; each task\'s words are there, its levels within 1–20 (the far towns\' within their lands\')', () => {
  const ids = new Set(), kinds = new Set();
  const standing = Object.keys(NPCS).filter(k => !NPCS[k].walk), walker = sided(); // (those who walk the town of Hope: tools/hope-test.js)
  for (const key in NPCS) {
    const P = NPCS[key];
    assert.ok(PEOPLE[key] && TO[key] && CHAT[key], `«${key}» has no name or words`);
    if (P.walk) {
      const n = walker.quests.who(key);
      assert.ok(n && isFree(W, n.x, n.z, 0.35, n.y), `«${key}», who walks the town, is not in it or stands in a wall`);
      continue;
    }
    const n = npcAt(W, key), at = placeOf(W, P.at);
    assert.ok(at && n, `the person «${key}» has no place («${P.at}») or no spot on the island`);
    assert.ok(isFree(W, n.x, n.z, P.room, n.y) && W.waterAt(n.x, n.z) <= W.groundAt(n.x, n.z) && Math.abs(n.y - W.groundAt(n.x, n.z)) < 0.5, `«${key}» stands in a wall, in water or off the ground`);
    for (const k of standing) if (k !== key) assert.ok(Math.hypot(npcAt(W, k).x - n.x, npcAt(W, k).z - n.z) > 3, `«${key}» stands in «${k}»`);
  }
  for (const q of SIDES) {
    assert.ok(!ids.has(q.id) && SIDE_TEXT[q.id] && SIDE_TEXT[q.id].offer && SIDE_TEXT[q.id].done && SIDE_TEXT[q.id].wait, `the side task «${q.id}» is twice, or has no words`);
    ids.add(q.id);
    kinds.add(sortOf(q));
    assert.ok(NPCS[q.by] && (!q.to || NPCS[q.to]) && (q.after || []).every(id => SIDES.some(x => x.id === id)), `«${q.id}» names somebody or something that is not`);
    assert.ok(q.lv[0] >= 1 && q.lv[0] <= q.lv[1] && (q.lv[1] <= 20 || TOWN_SIDES.includes(q)), `«${q.id}» is for levels ${q.lv}`); // (the far towns' are of their lands' levels: tools/town-quests-test.js)
    assert.ok((!q.kill || q.kill.every(k => SPECIES[k])) && (!q.card || SPECIES[q.card]) && (!q.thing || (q.thing >= 1 && q.thing <= 5)), `«${q.id}» names a creature or a reward that is not`);
    const sim = sided(q.lv[0]);
    assert.ok(sim.quests.side.can(q), `the side task «${q.id}» cannot be had on the island (a place or a person is missing)`);
    if (q.bring) {
      const t = thingAt(W, q.bring), pl = placeOf(W, q.bring);
      assert.ok(t && Math.hypot(t.x - pl.x, t.z - pl.z) < 31 && isFree(W, t.x, t.z, 0.6, t.y), `the thing of «${q.id}» lies in a wall or far from its place`);
    }
  }
  assert.deepEqual([...kinds].sort(), ['bring', 'deliver', 'find', 'kill'], 'not every sort of side task is there');
  assert.ok(ids.size >= 10 && ids.size <= 100, `${ids.size} side tasks`); // (the stops' tasks among them: config/stop-quests.js; the town of Hope's: config/hope-quests.js; the far towns': config/town-quests.js)
  assert.equal(placeOf(W, 'kit:nothing@hope'), null);
  assert.equal(placeOf(W, 'nowhere'), null);
  assert.equal(placeOf({ sites: [], questPlaces: [{ key: 'cave', x: 1, z: 2, spots: [{ x: 3, z: 4 }] }] }, 'cave').key, 'cave', 'a quest place of the settlements is not found by its key');
  const lvls = SIDES.flatMap(q => [q.lv[0], q.lv[1]]);
  console.log(`      (${SIDES.length} side tasks for levels ${Math.min(...lvls)}–${Math.max(...lvls)}, given by ${Object.keys(NPCS).length - 1} people)`);
});

test('side tasks are given once she has spoken with the elder: before, F by a giver is only a word; after, a «!» over him, F takes his task, and she is turned to him and stands', () => {
  const sim = begun(), S = sim.quests.side;
  assert.equal(S.mark('hunter'), '');
  let said = talkTo(sim, 'hunter');
  assert.ok(said.length === 1 && said[0].kind === 'sideChat' && said[0].early && !S.on.length, 'a giver gave a task before she spoke with the elder');
  assert.ok(!sim.hero.inCar, 'F by a person put her in a car');
  sim.quests.done();
  assert.equal(S.mark('hunter'), '!');
  assert.equal(S.mark('woodcutter'), '', 'a task of levels 3–9 is offered at level 1');
  said = talkTo(sim, 'hunter');
  assert.deepEqual(said.map(e => [e.kind, e.q, e.by]), [['sideNew', 'wisps', 'hunter']]);
  assert.ok(faces(sim.hero, npcAt(W, 'hunter')) < 0.01 && Math.hypot(sim.hero.vx, sim.hero.vz) < 0.01, 'she is not turned to him, or walks on');
  assert.equal(S.mark('hunter'), '', 'a «!» over him while his only task is hers');
  said = talkTo(sim, 'hunter');
  assert.deepEqual(said.map(e => [e.kind, e.q]), [['sideWait', 'wisps']], 'asked again, he does not tell how it goes');
  standBy(sim, 'hunter', SIDE.talk + 1);
  const was = sim.told;
  sim.step(F);
  assert.ok(!sim.events.some(e => e.n > was && e.kind.startsWith('side')), 'F talked to a person out of reach');
});

test('a side task to fell creatures near a place counts only those that fall there; ready, a «?» over the giver; handed in, its experience and its card; the next of his is offered then, and taking a thing to another person is handed in to her', () => {
  const sim = sided(), S = sim.quests.side, hope = placeOf(W, 'hope'), q = SIDES.find(x => x.id === 'wisps');
  talkTo(sim, 'hunter');
  const kill = (kind, x, z) => killed(sim, { kind, lv: 1, tier: 'D', x, z });
  kill('wolf', hope.x, hope.z);
  kill('wispBlue', hope.x + q.r + 50, hope.z);
  assert.equal(S.on[0].got, 0, 'a wolf, or a wisp far from Hope, counted');
  for (let k = 0; k < q.n; k++) kill(k % 2 ? 'wispRed' : 'wispBlue', hope.x + 100, hope.z - 60);
  assert.ok(S.on[0].got === q.n && sideTold(sim, 'sideReady').length === 1 && sideTold(sim, 'sideGot').length === q.n - 1);
  kill('wispBlue', hope.x, hope.z);
  assert.equal(S.on[0].got, q.n, 'counted past what the task asks');
  assert.equal(S.mark('hunter'), '?');
  const xp = sim.hero.xp, lvl = sim.hero.lvl, cards = sim.loot.cards.wispBlue || 0;
  const said = talkTo(sim, 'hunter');
  assert.deepEqual(said.map(e => [e.kind, e.q]), [['sideDone', 'wisps']]);
  assert.ok(sim.hero.lvl > lvl || sim.hero.xp > xp, 'no experience for the task');
  assert.ok(sideTold(sim, 'xp').at(-1).xp === Math.round(need(lvl) * q.xp), 'the reward is not the share of her level\'s need');
  assert.equal(sim.loot.cards.wispBlue, cards + 1, 'no card for the task');
  assert.deepEqual(S.done, ['wisps']);
  assert.equal(S.mark('hunter'), '!', 'the next of his tasks is not offered');
  talkTo(sim, 'hunter');
  assert.ok(S.on.length === 1 && S.on[0].id === 'hides' && S.mark('fisher') === '?' && S.mark('hunter') === '', 'taking the hides to Рыбачий: no «?» over the fisher');
  assert.deepEqual(talkTo(sim, 'fisher').map(e => [e.kind, e.q, e.by]), [['sideDone', 'hides', 'fisher']]);
  assert.deepEqual(S.done, ['wisps', 'hides']);
  assert.equal(S.mark('fisher'), '', 'at level 1 the fisher offers a task of level 4');
});

test('a side task to bring a thing: F picks it up where it lies (only within reach), then it is handed in; to find a place: reaching it is enough, on foot or in her car', () => {
  const sim = sided(), S = sim.quests.side;
  talkTo(sim, 'goatwife');
  assert.equal(S.on[0].id, 'goat');
  const t = thingAt(W, 'kit:shepherd@hope'), was = { ...t };
  const at = [1, -1].map(e => freeSpot(W, t.x + e * (SIDE.pick + 1.5), t.z, HERO.r, t.y, 1)).find(Boolean) || freeSpot(W, t.x, t.z + SIDE.pick + 1.5, HERO.r, t.y, 1); // (out of reach, on whichever side of it is open: the hut stands by it)
  put(sim.hero, at.x, at.z);
  sim.step(F);
  assert.equal(S.on[0].got, 0, 'picked up from out of reach');
  const by = freeSpot(W, t.x + 1.2, t.z, HERO.r, t.y, 1.5);
  put(sim.hero, by.x, by.z);
  assert.equal(S.canUse(), 'pick');
  sim.step(F);
  assert.ok(S.on[0].got === 1 && sideTold(sim, 'sideReady').length === 1 && S.mark('goatwife') === '?', 'F by the thing did not pick it up');
  assert.deepEqual(thingAt(W, 'kit:shepherd@hope'), was, 'the thing lies elsewhere when worked out again');
  assert.deepEqual(talkTo(sim, 'goatwife').map(e => e.kind), ['sideDone']);
  // (to find a place: the door of the Казематы)
  const far = sided(6), D = far.quests.side, door = placeOf(W, 'door:bobr'), q = SIDES.find(x => x.id === 'door');
  talkTo(far, 'innkeeper');
  assert.equal(D.on[0].id, 'door');
  assert.ok(D.targets().some(g => g.id === 'door' && g.x === door.x && g.z === door.z), 'the map does not lead her to the door');
  const near = freeSpot(W, door.x + q.r - 4, door.z, HERO.r, W.groundAt(door.x + q.r - 4, door.z), 6);
  put(far.hero, near.x, near.z);
  far.step(NO_INPUT);
  assert.ok(D.on[0].got === 1 && D.mark('innkeeper') === '?' && D.targets()[0].x === npcAt(W, 'innkeeper').x, 'reaching the door did not make the task ready, or the map does not lead her back');
  assert.deepEqual(talkTo(far, 'innkeeper').map(e => e.kind), ['sideDone']);
});

test('the town of Hope has tasks of its own for her first minutes: the smith at his workshop, the child and the farmer walking its streets, the toy in its park, all on her way on foot from the elder; a toy fetched from the park, horseshoes taken to the farmer, then his wolves', () => {
  const T = W.hopeTown, e = elder(), walk = sided(), places = [npcAt(W, 'smith'), walk.quests.who('child'), walk.quests.who('farmer'), thingAt(W, 'hope-park')];
  for (const p of places) {
    assert.ok(p && Math.hypot(p.x - T.x, p.z - T.z) < T.r, 'a person or a thing of the town\'s tasks is not in the town');
    assert.ok(wayOnFoot(e.x + 1.5, e.z, e.y, p, 2.2), `no way on foot from the elder to (${(p.x - T.x).toFixed(0)}, ${(p.z - T.z).toFixed(0)})`);
  }
  const sim = sided(), S = sim.quests.side;
  // the child's toy: picked up in the park, given back
  assert.equal(S.mark('child'), '!');
  talkTo(sim, 'child');
  assert.ok(S.on.some(q => q.id === 'toy'), 'the child gave no task');
  const t = thingAt(W, 'hope-park'), by = freeSpot(W, t.x + 1.2, t.z, HERO.r, t.y, 1.5);
  put(sim.hero, by.x, by.z);
  sim.step(F);
  assert.equal(S.mark('child'), '?', 'the toy was not picked up');
  assert.ok(talkTo(sim, 'child').some(e => e.kind === 'sideDone' && e.q === 'toy'));
  // the smith's horseshoes: to the farmer; only then the farmer's own task
  assert.equal(S.mark('farmer'), '', 'the farmer offers his wolves before the horseshoes');
  talkTo(sim, 'smith');
  assert.equal(S.mark('farmer'), '?');
  assert.ok(talkTo(sim, 'farmer').some(e => e.kind === 'sideDone' && e.q === 'shoes'), 'the horseshoes were not handed in to the farmer');
  assert.equal(S.mark('farmer'), '!');
  talkTo(sim, 'farmer');
  assert.ok(S.on.some(q => q.id === 'sheep'));
  felled(sim, 'wolf', 3); // (felled anywhere in a test: killed() counts where she is: in the town)
  assert.equal(S.mark('farmer'), '?', 'three wolves by the town did not make the task ready');
  const cards = sim.loot.cards.wolf || 0;
  assert.ok(talkTo(sim, 'farmer').some(e => e.kind === 'sideDone' && e.q === 'sheep'));
  assert.equal(sim.loot.cards.wolf, cards + 1, 'no card for the wolves');
  assert.equal(sim.quests.i, 1, 'the town\'s tasks moved her main task'); // (the wolves count for the elder's too, as she fells them)
});

test('side tasks are offered at her level only; she has SIDE.most at most (then a giver says so); a thing given by a task is rolled by the tasks\' own luck: the drops\' stream is not shifted', () => {
  const high = sided(12);
  assert.ok(high.quests.side.mark('hunter') === '' && high.quests.side.mark('goatwife') === '', 'tasks of levels 1–6 are offered at level 12');
  assert.equal(high.quests.side.mark('scout'), '!');
  const busy = sided(6), B = busy.quests.side;
  B.load({ on: SIDES.filter(q => q.lv[0] <= 6 && q.lv[1] >= 6 && !q.after && q.by !== 'innkeeper').slice(0, SIDE.most).map(q => [q.id, 0]), done: [] });
  assert.equal(B.on.length, SIDE.most);
  assert.equal(B.mark('innkeeper'), '', 'a «!» over a giver while she can take no more');
  assert.deepEqual(talkTo(busy, 'innkeeper').map(e => e.kind), ['sideFull']);
  assert.equal(B.on.length, SIDE.most);
  // (the woodcutter's saw: a thing of tier 2)
  const a = sided(3), b = sided(3), A = a.quests.side, q = SIDES.find(x => x.id === 'saw');
  talkTo(a, 'woodcutter');
  A.on[0].got = 1;
  talkTo(a, 'woodcutter');
  const item = sideTold(a, 'item').at(-1);
  assert.ok(A.done.includes('saw') && item && item.tier === q.thing, 'no thing of its tier for the saw');
  assert.equal(a.loot.random(), b.loot.random(), 'the thing given shifted the drops\' luck');
});

test('her side tasks are kept between visits; a record kept before there were side tasks has none; a spoiled one is refused, a task the game no longer has is left out', () => {
  const sim = sided(4), S = sim.quests.side;
  talkTo(sim, 'fisher');
  killed(sim, { kind: 'wolf', lv: 4, tier: 'D', ...placeOf(W, 'pack:wolf@fishers') });
  S.done.push('wisps');
  const rec = copy(saveOf(sim));
  assert.deepEqual(rec.side, { on: [['den', 1]], done: ['wisps'] });
  const back = new Sim(W);
  back.levels = true;
  assert.ok(loadSave(back, rec));
  back.quests.begin();
  assert.deepEqual(back.quests.side.save(), rec.side);
  const old = copy(rec);
  delete old.side;
  const before = new Sim(W);
  assert.ok(loadSave(before, old), 'a record kept before there were side tasks is refused');
  assert.deepEqual(before.quests.side.save(), { on: [], done: [] });
  for (const bad of ['x', null, { on: [] }, { on: [['den', -1]], done: [] }, { on: [['den', 1.5]], done: [] }, { on: [['den']], done: [] }, { on: [], done: [3] }]) assert.equal(loadSave(new Sim(W), { ...rec, side: bad }), false, `a spoiled side record ${JSON.stringify(bad)} was taken`);
  const gone = new Sim(W);
  assert.ok(loadSave(gone, { ...rec, side: { on: [['lost', 3], ['den', 2], ['den', 5]], done: ['gone', 'wisps', 'wisps'] } }));
  assert.deepEqual(gone.quests.side.save(), { on: [['den', 2]], done: ['wisps'] }, 'a task the game does not have, or one twice, was kept');
  assert.deepEqual(readSide({ on: [['den', 1]], done: ['den'] }), { on: [], done: ['den'] }, 'a task both taken and done');
});

test('online her side tasks are the room\'s: her F by a giver takes his task in the server\'s game (her own key: her page is not told it again), the room counts a creature felled near the place for each who struck it, her page is sent them only when they change; a task\'s card is given by the room (her page hears of it as news and gives none itself); they are kept with her level', () => {
  const dir = scratch(), store = new Players(dir), room = roomOf(store), A = enter(room, 'k1'), B = enter(room), H = room.herd, [a, b] = [A, B].map(P => P.p.sim.hero);
  for (const P of [A, B]) (Object.assign(P.p.sim.quests, { i: 1, got: 0 }), setLevel(P.p.sim, 4));
  assert.ok(A.p.sim.quests.side.late, 'an online game gives a task\'s card in her key\'s step: her page would roll its own');
  // (her F by the fisher)
  const n = npcAt(W, 'fisher');
  standBy(A.p.sim, 'fisher');
  steps(room, [A.p, B.p], 2, (j, i) => (j === 0 && i === 0 ? F : NO_INPUT));
  assert.deepEqual(A.p.sim.quests.side.save(), { on: [['den', 0]], done: [] }, 'her F by the fisher did not take his task in the room\'s game');
  assert.ok(faces(a, n) < 0.01);
  steps(room, [A.p, B.p], NET.snap);
  assert.ok(!news(A.got, 'sideNew').length, 'the server told her page what her own key did');
  assert.deepEqual(pageOf(A.got).sim.quests.side.save(), { on: [['den', 0]], done: [] }, 'her page does not have the task');
  B.p.sim.quests.side.load({ on: [['den', 0]], done: [] });
  // (a wolf at the den, struck by both, felled by her; one far from it)
  const den = placeOf(W, 'pack:wolf@fishers'), spot = freeSpot(W, den.x + 12, den.z, 1, W.groundAt(den.x + 12, den.z), 20);
  put(a, spot.x - 20, spot.z);
  put(b, spot.x, spot.z + 20, Math.PI);
  const w = H.add('wolf', spot.x, spot.z, { home: { x: spot.x, z: spot.z } });
  steps(room, [A.p, B.p], 40, (j, i) => (i === 0 ? shoot(j ? b : a, w) : NO_INPUT));
  w.hp = 1;
  steps(room, [A.p, B.p], 40, (j, i) => (j === 0 && i === 0 ? shoot(a, w) : NO_INPUT));
  assert.ok(w.dead > 0, 'the wolf did not fall');
  assert.deepEqual([A, B].map(P => P.p.sim.quests.side.on[0].got), [1, 1], 'the wolf at the den is not counted for both who struck it');
  steps(room, [A.p, B.p], NET.snap);
  assert.ok(news(A.got, 'sideGot').some(e => e.q === 'den' && e.got === 1), 'her page was not told the wolf');
  assert.equal(pageOf(A.got).sim.quests.side.on[0].got, 1, 'her page does not show the wolf');
  const sent = snaps(A.got).filter(m => m.me.side);
  assert.ok(sent.length === 2 && sent[0] === snaps(A.got)[0], `her side tasks were sent in ${sent.length} of ${snaps(A.got).length} snapshots (the first, with the task she took, and the wolf)`);
  console.log(`      (her side tasks on the wire: ${JSON.stringify({ side: sent.at(-1).me.side }).length - 2} bytes, in ${sent.length} of her ${snaps(A.got).length} snapshots)`);
  // (ready: handed in online: experience, and the task's card from the room, told to her page as news)
  A.p.sim.quests.side.on[0].got = SIDES.find(q => q.id === 'den').n;
  const cards = { ...A.p.sim.loot.cards }, xp = A.p.sim.hero.xp, heard = news(A.got, 'card').length;
  standBy(A.p.sim, 'fisher');
  steps(room, [A.p, B.p], 2, (j, i) => (j === 0 && i === 0 ? F : NO_INPUT));
  assert.ok(A.p.sim.quests.side.done.includes('den') && A.p.sim.hero.xp > xp, 'handed in online: not done, or no experience');
  assert.deepEqual(A.p.sim.loot.cards, { ...cards, wolf: (cards.wolf || 0) + 1 }, 'the task\'s card was not given online, once');
  assert.ok(!A.p.sim.quests.side.owed.length, 'a gift still waits for the room');
  steps(room, [A.p, B.p], NET.snap);
  assert.equal(news(A.got, 'card').length, heard + 1, 'her page was not told the card (its own game gives none: the gift is the room\'s)');
  assert.deepEqual(pageOf(A.got).sim.loot.cards, A.p.sim.loot.cards, 'her page does not have her cards');
  // (kept with her level)
  room.players.forEach(p => room.keep(p));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'k1.json'), 'utf8')).side, { on: [], done: ['den'] }, 'her side tasks were not written');
  room.leave(A.p.id);
  const again = enter(roomOf(new Players(dir)), 'k1').p;
  assert.deepEqual(again.sim.quests.side.save(), { on: [], done: ['den'] }, 'back, her side tasks are not as she left them');
  fs.writeFileSync(path.join(dir, 'b.json'), JSON.stringify({ v: 1, lvl: 3, xp: 5, quest: { i: 1, got: 0 }, side: 'spoiled' }));
  assert.deepEqual(new Players(dir).read('b'), { lvl: 3, xp: 5, quest: { i: 1, got: 0 }, side: { on: [], done: [] } }, 'a spoiled side record lost her level');
  fs.rmSync(dir, { recursive: true });
});

test('online the smith\'s anvil is the room\'s luck: her key by the smith only asks, the room tries, her thing rises there and her page hears it as news; a page never tries its own luck', () => {
  const room = roomOf(null), A = enter(room), sim = A.p.sim, E = sim.loot.enchant, n = npcAt(W, 'smith'), at = freeSpot(W, n.x + 1.6 * Math.sin(n.yaw), n.z + 1.6 * Math.cos(n.yaw), HERO.r, n.y, 1) || n;
  const ask = input({ bag: { do: 'enchantWorn', i: 0 } });
  sim.loot.worn[0] = { slot: 0, tier: 2, lv: 5, v: 3, af: [] };
  E.cubes = [9, 9, 9, 9, 9];
  E.random = () => 0; // (luck made sure: the try is good)
  put(sim.hero, at.x, at.z);
  assert.ok(E.late && E.atSmith(), 'she is not at the anvil, or her key would try its luck itself');
  steps(room, [A.p], NET.snap, (j, i) => (i === 0 ? ask : NO_INPUT));
  assert.ok(sim.loot.worn[0].en === 1 && E.cubes[1] < 9 && !E.ask, 'the room did not try the anvil for her');
  assert.equal(news(A.got, 'enchanted').length, 1, 'her page was not told how the try went');
  const page = pageOf(A.got);
  assert.ok(page.sim.loot.worn[0].en === 1 && page.sim.loot.enchant.cubes[1] === E.cubes[1], 'her page does not have the thing and the cubes as the room has them');
  page.sim.loot.enchant.random = () => 0;
  page.step(ask);
  assert.ok(page.sim.loot.worn[0].en === 1 && !page.sim.loot.enchant.ask && page.sim.events.filter(e => e.kind === 'enchanted').length === 1, 'her page tried the anvil\'s luck itself');
});

// ---- the tasks of the first zone's stops (config/stop-quests.js, shared/island-stops.js) ----
test('the first inn\'s host sends her to the stops by his inn: the camp\'s creatures felled at the camp count, then what lies there is brought; the ruin\'s seal; the tower found; his miller\'s flour and the stone circle', () => {
  const sim = sided(3), S = sim.quests.side, camp = placeOf(W, 'inn-1.camp'), kill = (x, z) => sim.quests.felled({ kind: camp.kind === 'den' ? 'wolf' : 'orc', x, z });
  assert.ok(camp && (camp.kind === 'camp' || camp.kind === 'den') && W.stops.find(s => s.key === 'inn-1').kind === 'inn', 'the first inn or its camp is not on the island');
  assert.equal(S.mark('host1'), '!', 'no task over the host');
  talkTo(sim, 'host1');
  assert.equal(S.on[0].id, 'st-camp1');
  kill(camp.x + 500, camp.z);
  assert.equal(S.on[0].got, 0, 'an orc far from the camp counted');
  const q = S.task('st-camp1');
  for (let k = 0; k < q.n; k++) kill(camp.x + 10, camp.z - 5);
  assert.ok(S.on[0].got === q.n && S.mark('host1') === '?', 'the camp\'s orcs did not make the task ready');
  assert.deepEqual(talkTo(sim, 'host1').map(e => [e.kind, e.q]), [['sideDone', 'st-camp1']]);
  // (his other tasks, one F each; the chest among them now)
  for (let k = 0; k < 3; k++) talkTo(sim, 'host1');
  assert.deepEqual(S.on.map(t => t.id).sort(), ['st-chest1', 'st-keep1', 'st-view1']);
  for (const [id, name] of [['st-chest1', 'inn-1.camp'], ['st-keep1', 'inn-1.keep']]) {
    const t = thingAt(W, name), by = freeSpot(W, t.x + 1.2, t.z, HERO.r, t.y, 1.5);
    assert.ok(by, `no room by the thing of ${id}`);
    put(sim.hero, by.x, by.z);
    sim.step(F);
    assert.equal(S.on.find(o => o.id === id).got, 1, `F by the thing of ${id} did not pick it up`);
  }
  const tower = placeOf(W, 'inn-1.tower'), at = freeSpot(W, tower.x + 8, tower.z + 8, HERO.r, W.groundAt(tower.x + 8, tower.z + 8), 6);
  put(sim.hero, at.x, at.z);
  sim.step(NO_INPUT);
  assert.equal(S.on.find(o => o.id === 'st-view1').got, 1, 'reaching the tower did not count');
  for (let k = 0; k < 3; k++) talkTo(sim, 'host1');
  assert.deepEqual(S.done.slice().sort(), ['st-camp1', 'st-chest1', 'st-keep1', 'st-view1']);
  // the miller by the first inn: flour for the host, the stone circle
  talkTo(sim, 'miller1');
  talkTo(sim, 'miller1');
  assert.deepEqual(S.on.map(t => t.id).sort(), ['st-circle1', 'st-flour1']);
  assert.deepEqual(talkTo(sim, 'host1').map(e => [e.kind, e.q, e.by]), [['sideDone', 'st-flour1', 'host1']]);
  const ring = placeOf(W, 'inn-1.shrine'), r0 = freeSpot(W, ring.x + 6, ring.z + 6, HERO.r, W.groundAt(ring.x + 6, ring.z + 6), 6);
  put(sim.hero, r0.x, r0.z);
  sim.step(NO_INPUT);
  assert.deepEqual(talkTo(sim, 'miller1').map(e => [e.kind, e.q]), [['sideDone', 'st-circle1']]);
});

run();
