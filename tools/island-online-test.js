// The game online on the island, run in Node:  node tools/island-online-test.js ["a part of a test's name"]
// The room and its pages on the second map (shared/island.js): the server builds the island for its room, each page
// builds the same island for her game (serve.js names the map; no word of the wire is another). As tools/online-test.js
// on the old map: a room with its players, and two pages against a room over a made-up network, seeded. No luck.
import assert from 'node:assert/strict';
import { TICK, NET, HERO } from '../shared/config/core.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { floorAt, startOf } from '../shared/map.js';
import { packInput } from '../shared/protocol.js';
import { printOf } from '../shared/worldgen/index.js';
import { buildIsland } from '../shared/island.js';
import { PLACES } from '../shared/config/worldgen.js';
import { roadsPrint } from '../shared/island-roads.js';
import { Room } from '../server/room.js';
import { duel } from './lib/online.js';
import { MON } from '../shared/config/bestiary.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Players } from '../server/players.js';
import { setLevel } from '../shared/progress.js';
import { KEEP } from '../shared/config/progress.js';
import { stonesOf } from '../shared/waystones.js';

const I = buildIsland(), PAGE = buildIsland(); // the room's island, and one a page built for itself
const tests = [], test = (name, fn) => tests.push({ name, fn });
const input = over => ({ ...NO_INPUT, ...over });
const put = (h, x, z, yaw) => Object.assign(h, { x, z, yaw, y: floorAt(I, x, z, Infinity), vx: 0, vz: 0, vy: 0, air: false, safe: 0 });
// where the pages' two players stand at first: by the island's start, 25 m apart along her look there
const S = startOf(I), AHEAD = { x: Math.sin(S.yaw), z: Math.cos(S.yaw) };
const apart = (A, B) => (put(A, S.x + AHEAD.x * 10, S.z + AHEAD.z * 10, S.yaw), put(B, S.x + AHEAD.x * 35, S.z + AHEAD.z * 35 + 4, S.yaw + Math.PI));
// keys: both run to and fro across the other's way and shoot at her; the first also jumps
const fight = (me, other, t, first) => {
  const turn = Math.floor(t / 1700) % 2 ? 1 : -1, act = Math.floor(t / 16.7), o = other && other.at;
  return input({ mx: -AHEAD.z * turn + (first ? 0.3 : -0.3) * AHEAD.x, mz: AHEAD.x * turn + (first ? 0.3 : -0.3) * AHEAD.z, run: true, attack: !!other && act % 20 === 0, aim: o ? Math.atan2(o.x - me.x, o.z - me.z) : S.yaw, jump: first && act % 97 === 0 });
};
// (the car's players: on open level ground near the start, nothing within 60 m of them (no wall, nor the test field's packs with their leash: config/test-packs.js): where the first two stand a
// car's circles reach Город Надежды's houses, and a crash into a wall is not what the car's test measures)
const OPEN = (() => {
  const R = 60; // m: her circles' reach from where she stands, with room to spare
  for (let r = 100; r < 4000; r += 50)
    for (let a = 0; a < 16; a++) {
      const x = S.x + r * Math.sin((a * Math.PI) / 8), z = S.z + r * Math.cos((a * Math.PI) / 8);
      let good = I.roadClear(x, z, R) && I.packs.every(p => !p.test || Math.hypot(p.x - x, p.z - z) > R + MON.leash);
      // (and no tree: a trunk's wall is a square under a metre, between the points asked, and a car that clips one is thrown off its foreseen way)
      for (let dx = -R; dx <= R && good; dx += 3) for (let dz = -R; dz <= R && good; dz += 3) good = !I.col.blocked(x + dx, z + dz) && !(I.waterAt(x + dx, z + dz) > I.groundAt(x + dx, z + dz) - 0.5) && I.slopeAt(x + dx, z + dz).s < 0.15;
      for (let ix = Math.floor((x - R) / 64); ix <= Math.floor((x + R) / 64) && good; ix++) for (let iz = Math.floor((z - R) / 64); iz <= Math.floor((z + R) / 64) && good; iz++) good = I.trees.cell(ix, iz).trees.every(t => Math.hypot(t.x - x, t.z - z) > R);
      if (good) return { x, z };
    }
  return null;
})();
const field = (A, B) => (put(A, OPEN.x + AHEAD.x * 10, OPEN.z + AHEAD.z * 10, S.yaw), put(B, OPEN.x + AHEAD.x * 35, OPEN.z + AHEAD.z * 35 + 4, S.yaw + Math.PI));
// keys: the first calls her car (C), gets in (F) and drives about: on, turning, back; the second stands
const cruise = (me, other, t, first, link) => {
  if (!first) return input({ aim: S.yaw + Math.PI });
  const i = link.seq, turn = Math.floor(i / 90) % 4;
  return input({ aim: S.yaw, swap: i === 30, use: i === 33, ...(i > 35 ? { throttle: turn === 3 ? -1 : turn === 2 ? 0 : 1, steer: turn === 0 ? 0 : 1, handbrake: i % 400 > 380 } : {}) });
};

test('the page and the room build the same places: the lots, the houses, the boards, the cars; where one rises; the doors of the dungeons; the packs', () => {
  const plain = W => JSON.stringify([W.sites, W.cars, W.packs, W.portals, W.dungeons.map(d => [d.id, d.x0, d.z0, d.x1, d.z1, d.spots.length])]);
  assert.ok(I.sites.filter(s => !s.face).length === PLACES.length - 1 && I.packs.length > 250 && I.portals.filter(p => p.map === 'deep').length === 6 && plain(PAGE) === plain(I), 'the page\'s places, doors or packs are not the room\'s');
  for (let k = 0; k < 300; k++) {
    const x = ((k * 7919) % 9400) - 4700 + 0.37, z = ((k * 104729) % 9400) - 4700 + 0.61;
    assert.deepEqual(PAGE.riseAt(x, z), I.riseAt(x, z));
  }
  for (const s of I.sites) for (let a = -s.r; a <= s.r; a += 7) assert.equal(PAGE.groundAt(s.x + a, s.z - a), I.groundAt(s.x + a, s.z - a));
  // (and the room's herd stands the packs the page's own game would)
  const herd = new Room(I).herd.packs;
  assert.ok(herd.length === I.packs.length && herd.every((p, i) => p.x === I.packs[i].x && p.z === I.packs[i].z && p.kind === I.packs[i].kind && p.members.length > 0), 'the room\'s herd does not stand the island\'s packs');
});

test('the page and the room build one island: the same print, the same roads, the same ground, the same start', () => {
  assert.equal(printOf(PAGE.island), printOf(I.island));
  assert.ok(I.roads.length > 20 && roadsPrint(PAGE) === roadsPrint(I), `the roads differ: ${roadsPrint(PAGE)} on the page, ${roadsPrint(I)} in the room`);
  // (along the Tract too: its bed, its decks)
  const T = I.roads.find(r => r.id === 'tract');
  for (let i = 0; i < T.pts.length; i += 9) {
    const [x, z] = T.pts[i];
    assert.equal(PAGE.groundAt(x + 3, z - 2), I.groundAt(x + 3, z - 2));
    assert.equal(PAGE.floorAt(x, z, T.hs[i] + 1), I.floorAt(x, z, T.hs[i] + 1));
  }
  for (let k = 0; k < 500; k++) {
    const x = S.x + ((k * 7919) % 3000) - 1500 + 0.3, z = S.z + ((k * 104729) % 3000) - 1500 + 0.7;
    assert.equal(PAGE.groundAt(x, z), I.groundAt(x, z));
  }
  assert.deepEqual(startOf(PAGE), S);
});

test('the page and the room build one forest and one water: the same trees in the same cells, asked in another order; the same lakes and shores', () => {
  // the cells along the Tract (every 30th point) and round the start: the room asks them in order, the page backwards
  const T = I.roads.filter(r => r.kind === 'tract').flatMap(r => r.pts), VC = I.VC, cells = [];
  for (let i = 0; i < T.length; i += 30) cells.push([Math.floor(T[i][0] / VC), Math.floor(T[i][1] / VC + 1)]);
  for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) cells.push([Math.floor(S.x / VC) + a, Math.floor(S.z / VC) + b]);
  const print = (M, [ix, iz]) => M.trees.cell(ix, iz).trees.map(t => `${t.x},${t.z},${t.r},${t.h},${t.k},${t.kind},${t.c}`).join(';');
  const room = cells.map(c => print(I, c)), page = [...cells].reverse().map(c => print(PAGE, c)).reverse();
  let trees = 0, wooded = 0;
  cells.forEach((c, k) => {
    assert.equal(page[k], room[k], `the cell ${c} has other trees on the page than in the room`);
    const n = I.trees.cell(c[0], c[1]).trees.length;
    (trees += n), (wooded += n ? 1 : 0);
    // (and the trunks are walls in both: the same answer of the walls at each tree)
    for (const t of I.trees.cell(c[0], c[1]).trees.slice(0, 5)) assert.ok(I.col.blocked(t.x, t.z) && PAGE.col.blocked(t.x, t.z), 'a tree with no trunk');
  });
  assert.ok(trees > 1500 && wooded > 20, `${trees} trees in ${wooded} of ${cells.length} cells`);
  assert.deepEqual(PAGE.island.lakes, I.island.lakes);
  for (const L of I.island.lakes) // (round each lake, out over its shore)
    for (let a = 0; a < 64; a++)
      for (const r of [Math.sqrt(L.area / Math.PI) * 0.8, Math.sqrt(L.area / Math.PI) * 1.2]) {
        const x = L.x + r * Math.cos(a / 10), z = L.z + r * Math.sin(a / 10);
        assert.equal(PAGE.groundAt(x + 1, z + 2), I.groundAt(x + 1, z + 2));
        assert.equal(PAGE.waterAt(x, z), I.waterAt(x, z));
        assert.equal(PAGE.zoneAt(x + 30, z), I.zoneAt(x + 30, z));
        assert.equal(PAGE.forest.depth(x + 30, z), I.forest.depth(x + 30, z));
      }
  console.log(`      ${trees} trees in ${cells.length} cells, ${I.island.lakes.length} lakes: the same`);
});

test('a room on the island: new players come in where a new heroine stands alone (where the game begins, by the drill line: shared/island-drill.js; her first task, shared/quests.js), each on the ground and in nobody; the room has the island\'s packs (no dungeon: they are the deep map\'s room\'s), and steps them by their keys', () => {
  const room = new Room(I), got = [], alone = new Sim(I);
  alone.levels = true;
  alone.quests.begin();
  const A = alone.hero, ps = Array.from({ length: 4 }, (_, i) => ((got[i] = []), room.join(m => got[i].push(JSON.parse(JSON.stringify(m))))));
  assert.ok(room.herd.packs.length === I.packs.length && room.herd.dens.length === 0 && room.herd.near.length === 0, 'the room has not the island\'s packs, or a dungeon, or a pack lives before anybody is in');
  for (const p of ps) {
    const h = p.sim.hero;
    assert.ok(p.sim.world === I && Math.hypot(h.x - A.x, h.z - A.z) < NET.entry * 3 && Math.hypot(A.x - I.begin.x, A.z - I.begin.z) < 1 && Math.abs(h.y - I.groundAt(h.x, h.z)) < 0.01 && p.sim.quests.now?.id === 'hope', 'a new player is not where a new heroine stands alone, out of the town, on the ground, on her first task');
    for (const q of ps) if (q !== p) assert.ok(Math.hypot(q.sim.hero.x - h.x, q.sim.hero.z - h.z) >= 2 * HERO.r - 1e-6, 'two came into one place');
  }
  const was = ps.map(p => ({ x: p.sim.hero.x, z: p.sim.hero.z }));
  for (let i = 0; i < 4 / TICK; i++) {
    ps.forEach((p, j) => room.input(p, [packInput(p.seq + 1, input({ mx: Math.sin(S.yaw + j), mz: Math.cos(S.yaw + j), run: true, aim: S.yaw, jump: i % 60 === 0 }))]));
    room.step();
  }
  ps.forEach((p, j) => {
    const h = p.sim.hero;
    assert.ok(Math.hypot(h.x - was[j].x, h.z - was[j].z) > 15 && (h.air || Math.abs(h.y - I.groundAt(h.x, h.z)) < 0.01), `player ${j} did not run, or left the ground`);
    assert.ok(got[j].some(m => m.t === 'hi') && got[j].filter(m => m.t === 's').length > 50, `player ${j} was not let in, or got few snapshots`);
  });
});

test('over a fair network (40 ms, 10 ms of jitter) each page foresees her own game on the island exactly: not one correction in 20 s of running, jumping and shooting; the other is drawn where the room had her', () => {
  const { pages } = duel(20, { base: 40, jitter: 10 }, fight, 7, () => {}, new Room(I), apart);
  const [a, b] = pages;
  assert.ok(a.link.id && b.link.id && a.link.stats.snaps > 350 && a.link.sim.world === I, 'the pages were not let in, or got few snapshots');
  assert.equal(a.link.stats.fixes + b.link.stats.fixes, 0, `the server put a page right ${a.link.stats.fixes + b.link.stats.fixes} times (by ${Math.max(a.link.stats.fixMax, b.link.stats.fixMax).toFixed(2)} m at most)`);
  const worst = Math.max(...a.drawn), mean = a.drawn.reduce((s, d) => s + d, 0) / a.drawn.length;
  assert.ok(a.drawn.length > 1000 && mean < 0.3 && worst < 1.5, `the other is drawn off where the room had her: ${mean.toFixed(2)} m on the mean, ${worst.toFixed(2)} m at worst`);
});

test('over a bad network (120 ms, 60 ms of jitter, a stall of 250 ms in 2% of messages) the pages are put right only by little, and come back to the room\'s game: no drift', () => {
  const { pages } = duel(20, { base: 120, jitter: 60, stall: 0.02 }, fight, 7, () => {}, new Room(I), apart);
  assert.ok(pages[0].link.stats.snaps > 300, 'the pages got few snapshots');
  for (const c of pages) assert.ok(c.link.stats.fixes < 40 && c.link.stats.fixMax < 2, `a page was put right ${c.link.stats.fixes} times in 20 s, by ${c.link.stats.fixMax.toFixed(2)} m at most`);
  const rest = duel(22, { base: 120, jitter: 60, stall: 0.02 }, (me, other, t, first) => (t < 20000 ? fight(me, other, t, first) : input({ aim: 0 })), 7, () => {}, new Room(I), apart);
  for (const [c, h] of [[rest.pages[0], rest.A], [rest.pages[1], rest.B]]) {
    const off = Math.hypot(c.link.sim.hero.x - h.x, c.link.sim.hero.z - h.z);
    assert.ok(off < 0.01, `a page stays ${off.toFixed(2)} m off the room's game`);
  }
});

test('her car online on the island\'s ground (C calls it): over a fair network her page foresees it exactly and the other page has it where the room had it; over a bad one her page is put right only by little', () => {
  const { pages } = duel(20, { base: 40, jitter: 10 }, cruise, 7, () => {}, new Room(I), field);
  const [a, b] = pages, c = a.p.sim.car, mine = a.link.sim.car;
  assert.ok(c && a.p.sim.hero.inCar && mine && a.link.sim.hero.inCar, 'she does not drive, in the room or on her page');
  assert.ok(Math.abs(c.y - I.groundAt(c.x, c.z)) < 0.01 || c.air, 'her car is not on the island\'s ground');
  assert.equal(a.link.stats.fixes + b.link.stats.fixes, 0, `the server put a page right ${a.link.stats.fixes + b.link.stats.fixes} times (by ${Math.max(a.link.stats.fixMax, b.link.stats.fixMax).toFixed(2)} m at most)`);
  const worst = Math.max(...b.rode), mean = b.rode.reduce((s, d) => s + d, 0) / b.rode.length;
  console.log(`      (her car on the other page, from where the room had it at that step: ${mean.toFixed(3)} m on the mean, ${worst.toFixed(2)} m at worst)`);
  assert.ok(b.rode.length > 1000 && mean < 0.35 && worst < 1.2, `her car is off where the room had it: ${mean.toFixed(2)} m on the mean, ${worst.toFixed(2)} m at worst`);
  // (the bad network: the same numbers as on the old map, where the other page's car is a metre and a half off on the mean)
  const bad = duel(20, { base: 120, jitter: 60, stall: 0.02 }, cruise, 7, () => {}, new Room(I), field).pages[0];
  assert.ok(bad.p.sim.hero.inCar && bad.link.stats.fixes < 40 && bad.link.stats.fixMax < 2, `over the bad network her page was put right ${bad.link.stats.fixes} times, by ${bad.link.stats.fixMax.toFixed(2)} m at most`);
});

let failed = 0;
// ---- where she left, and the waystones, online (shared/waystones.js; her record: server/players.js) ----
const steps = (room, ps, n, keys = () => NO_INPUT) => {
  for (let i = 0; i < n; i++) (ps.forEach((p, j) => room.input(p, [packInput(p.seq + 1, keys(j, i))])), room.step());
};
test('her place is kept on the server: the key of the town she was by and the towns she has found, never her x and z; back, the room puts her there, a second one beside her; a new player, an old record, a spoiled or an unknown key, a land closed to her level: where the game begins, her level kept', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'room-')), room = new Room(I, new Players(dir));
  room.herd.packs = [];
  const winter = I.sites.find(s => s.key === 'winter'), file = k => JSON.parse(fs.readFileSync(path.join(dir, k + '.json'), 'utf8'));
  const p = room.join(() => {}, () => {}, 'k-place');
  assert.ok(Math.hypot(p.sim.hero.x - S.x, p.sim.hero.z - S.z) < 5, 'a new player does not come in where the game begins');
  steps(room, [p], 31); // (the port is found as she begins)
  setLevel(p.sim, 45);
  put(p.sim.hero, winter.x + 20, winter.z + 10, 0);
  steps(room, [p], Math.round(KEEP.every / TICK) + 1);
  const rec = file('k-place');
  assert.deepEqual([rec.at, rec.found], ['winter', ['harbour', 'winter']], 'her town and the towns she has found were not written');
  for (const word of ['x', 'z', 'y', 'pos']) assert.ok(!(word in rec), `her record keeps «${word}»`);
  room.leave(p.id);
  const got = [], q = room.join(m => got.push(JSON.parse(JSON.stringify(m))), () => {}, 'k-place'), far = h => Math.hypot(h.x - winter.rise.x, h.z - winter.rise.z);
  assert.ok(far(q.sim.hero) < 3 && Math.abs(q.sim.hero.y - I.surfaceAt(q.sim.hero.x, q.sim.hero.z)) < 0.5, `back, she is ${far(q.sim.hero).toFixed(0)} m from where Зимовье has her rise`);
  steps(room, [q], 3);
  assert.deepEqual(got.find(m => m.t === 's' && m.me.found).me.found, ['harbour', 'winter'], 'her page was not sent the towns she has found');
  // (another who left there comes in beside her, in nobody)
  fs.writeFileSync(path.join(dir, 'k-two.json'), JSON.stringify({ v: 1, lvl: 50, xp: 0, at: 'winter' }));
  const two = room.join(() => {}, () => {}, 'k-two'), gap = Math.hypot(two.sim.hero.x - q.sim.hero.x, two.sim.hero.z - q.sim.hero.z);
  assert.ok(far(two.sim.hero) < 8 && gap >= 2 * HERO.r, `a second one comes in ${gap.toFixed(2)} m from the first`);
  // (records that put her nowhere: where the game begins, with her level)
  const bad = { old: { v: 1, lvl: 45, xp: 3 }, unknown: { v: 1, lvl: 45, xp: 3, at: 'atlantis' }, spoiled: { v: 1, lvl: 45, xp: 3, at: { x: 9, z: 9 }, found: 'all' }, closed: { v: 1, lvl: 12, xp: 3, at: 'winter' }, port: { v: 1, lvl: 45, xp: 3, at: 'harbour' } };
  for (const k in bad) {
    fs.writeFileSync(path.join(dir, `k-${k}.json`), JSON.stringify(bad[k]));
    const r = room.join(() => {}, () => {}, `k-${k}`);
    assert.ok(Math.hypot(r.sim.hero.x - S.x, r.sim.hero.z - S.z) < 12 && r.sim.hero.lvl === bad[k].lvl && r.sim.stones.found.length === 0, `${k}: she is not where the game begins, or her level was lost`);
    room.leave(r.id);
  }
  // (come through a portal: before its twin, whatever her record keeps)
  const door = I.portals.find(o => o.map && o.key), came = room.join(() => {}, () => {}, 'k-two2', { from: 'k-two', at: door.key });
  assert.ok(Math.hypot(came.sim.hero.x - door.to.x, came.sim.hero.z - door.to.z) < 8, 'come through a portal, she was put in her town');
  fs.rmSync(dir, { recursive: true });
});

test('a waystone online: F by a town\'s stone shows its board (her own key: no news); her asking moves her in the room\'s game to a town she has found, never to one not found or closed; over a network her page foresees the step and both end in the same place', () => {
  const stones = stonesOf(I), at = k => stones.findIndex(s => s.key === k), room = new Room(I);
  room.herd.packs = [];
  const got = [], p = room.join(m => got.push(JSON.parse(JSON.stringify(m)))), h = p.sim.hero, hope = stones[at('hope')], sands = stones[at('sands')];
  setLevel(p.sim, 20);
  put(h, hope.x + 2, hope.z, 0);
  steps(room, [p], 31);
  assert.ok(p.sim.stones.found.includes('hope'), 'the town she stands in was not found in the room\'s game');
  steps(room, [p], 1, () => input({ use: true }));
  assert.equal(p.sim.events.at(-1).kind, 'wayBoard', 'F by the stone did not show its board');
  steps(room, [p], 1, () => input({ bag: { do: 'way', i: at('sands') } }));
  assert.ok(Math.hypot(h.x - hope.x, h.z - hope.z) < 4, 'the room took her to a town she has not stood in');
  p.sim.stones.found.push('sands', 'winter');
  steps(room, [p], 1, () => input({ bag: { do: 'way', i: at('winter') } }));
  assert.ok(Math.hypot(h.x - hope.x, h.z - hope.z) < 4, 'the room took her into a land her level has not opened');
  steps(room, [p], 2, (j, i) => (i ? NO_INPUT : input({ bag: { do: 'way', i: at('sands') } })));
  assert.ok(Math.hypot(h.x - sands.site.rise.x, h.z - sands.site.rise.z) < 3, 'the room did not take her to the town she chose');
  assert.ok(!got.filter(m => m.t === 's').flatMap(m => m.news).some(e => e.kind.startsWith('way')), 'what her own keys did at the stone came as news too');
  // two pages over a network: the first, by Hope's stone with Sands found, asks once
  let asked = false;
  const { pages } = duel(5, { base: 40, jitter: 10 }, (me, other, t, first) => (first && t > 2000 && !asked ? ((asked = true), input({ bag: { do: 'way', i: at('sands') } })) : NO_INPUT), 7, c => setLevel(c.p.sim, 20), (r => ((r.herd.packs = []), r))(new Room(I)), (A, B, cs) => {
    put(A, hope.x + 2, hope.z, 0);
    put(B, hope.x + 8, hope.z + 6, 0);
    cs[0].p.sim.stones.found = ['harbour', 'hope', 'sands'];
  });
  const [c] = pages, mine = c.link.sim.hero, hers = c.p.sim.hero;
  assert.ok(Math.hypot(hers.x - sands.site.rise.x, hers.z - sands.site.rise.z) < 3 && Math.hypot(mine.x - hers.x, mine.z - hers.z) < 0.01, `her page has her ${Math.hypot(mine.x - hers.x, mine.z - hers.z).toFixed(2)} m from where the room has her`);
  assert.ok(c.link.sim.events.filter(e => e.kind === 'wayTook').length === 1 && c.link.sim.stones.found.join() === 'harbour,hope,sands', 'her page told the step twice or never, or has not the towns she has found');
  assert.ok(c.link.stats.fixMax < 0.5, `her page was put right by ${c.link.stats.fixMax.toFixed(2)} m for the step`);
});

const only = process.argv[2];
for (const { name, fn } of tests) {
  if (only && !name.includes(only)) continue;
  try {
    fn();
    console.log('  ok  ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0]);
  }
}
console.log(failed ? `\n${failed} of ${tests.length} failed` : `\nall ${only ? 'chosen' : tests.length} passed`);
process.exit(failed ? 1 : 0);
