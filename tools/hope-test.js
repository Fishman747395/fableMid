// The checks of Город Надежды, the town (shared/hope-town.js) and of the people who walk it and give her tasks
// (shared/hope-folk.js, config/hope-quests.js), run in Node with no browser:  node tools/hope-test.js
// The town stands where the world names it, else by the village of Hope of the plan, on free level ground round its
// middle; its houses stand off its streets and apart, each a wall of the Sim, nothing of the land in it; her car
// drives its streets end to end and she runs round its blocks on its pavements; its people walk their rounds on the
// pavements, stop by her and wait, then go on back to the room's schedule (a step played again is not counted
// twice); they give tasks mostly to fell the creatures round the town, by her level, each counting only its own
// creatures near the town, rewarding once and coming back; her record keeps nothing new and an old one loads as it
// was; online the room's game has them where her page has them and takes her F by one; and a bot that plays by keys
// takes two of their tasks and finishes both.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { HOPE_TOWN as T } from '../shared/config/hope-town.js';
import { FOLK, HOPE_SIDES, HOPE_NPCS } from '../shared/config/hope-quests.js';
import { SIDES, NPCS } from '../shared/config/quests.js';
import { NET, TICK } from '../shared/config/core.js';
import { hopeAt, toMap, toFrame } from '../shared/hope-town.js';
import { roundsOf } from '../shared/hope-folk.js';
import { placeOf, thingAt, npcAt } from '../shared/quest-places.js';
import { isFree, floorAt } from '../shared/map.js';
import { killed, setLevel, need } from '../shared/progress.js';
import { saveOf, loadSave } from '../shared/save.js';
import { readSide } from '../shared/side-quests.js';
import { packInput } from '../shared/protocol.js';
import { Room } from '../server/room.js';
import { Players } from '../server/players.js';
import { Link } from '../client/link.js';
import { PEOPLE, TO, CHAT, SIDE_TEXT } from '../client/side-words.js';
import { HopeBot } from './lib/hope-bot.js';
import { W, test, run, go, input, until } from './lib/isle.js';

const H = W.hopeTown, F = input({ use: true });
const put = (h, x, z, yaw = h.yaw) => Object.assign(h, { x, z, yaw, y: floorAt(W, x, z, W.groundAt(x, z) + 1), vx: 0, vz: 0, vy: 0, air: false, inCar: false });
const at = (a, b) => toMap(H, a, b);
/** The page's game alone, past the elder (side tasks are given), at a level. */
function sided(lvl = 1) {
  const sim = new Sim(W);
  sim.levels = true;
  sim.quests.begin();
  sim.quests.done(); // (she has spoken with the elder)
  if (lvl !== 1) setLevel(sim, lvl);
  return sim;
}
/** She stands on foot `far` m before a person where he is now (he who walks stops for her), facing him. */
function standBy(sim, key, far = 1.6) {
  const n = sim.quests.who(key), x = n.x + far * Math.sin(n.yaw), z = n.z + far * Math.cos(n.yaw);
  put(sim.hero, x, z, Math.atan2(n.x - x, n.z - z));
  sim.step(NO_INPUT); // (he sees her: he stops)
  return sim.quests.who(key);
}
/** F by a person: what it told of her side tasks. */
function talkTo(sim, key) {
  standBy(sim, key);
  const was = sim.told;
  sim.step(F);
  return sim.events.filter(e => e.n > was && e.kind.startsWith('side'));
}
// m from a point to a round's nearest stretch
const offRound = (pts, x, z) =>
  Math.min(...pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dz = q[1] - p[1], l = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / l));
    return Math.hypot(x - p[0] - dx * k, z - p[1] - dz * k);
  }));

test('Город Надежды stands where the world names it, else by the village of Hope of the plan: on free, dry, level ground round its middle, its frame along the map\'s axes', () => {
  const A = hopeAt(W), s = W.sites.find(q => q.key === T.key), C = W.cities && W.cities.hope;
  assert.ok(H && A && H.x === A.x && H.z === A.z && H.r === A.r && H.r === (C ? C.r : T.fallback.r), 'the town is not where hopeAt says');
  if (!C) assert.ok(Math.hypot(H.x - s.x, H.z - s.z) < H.r && s.houses.length === 0 && s.town, 'the town does not take the village of Hope\'s lot, or the village keeps its houses');
  for (const q of W.sites) if (Math.hypot(q.x - H.x, q.z - H.z) < H.r) assert.ok(!q.houses.length && q.town, `the place «${q.key}» keeps its houses in the town`);
  assert.deepEqual(hopeAt({ cities: { hope: { x: 10, z: 20, r: 100, yaw: 1 } }, sites: [s] }), { key: 'hope', name: T.name, x: 10, z: 20, r: 100, yaw: 1 }, 'the world\'s word (W.cities.hope) is not taken');
  assert.equal(hopeAt({ sites: [] }), null);
  assert.equal(Math.abs(H.U[0]) + Math.abs(H.U[1]), 1, 'its main street is not along an axis of the map');
  assert.equal(H.U[0] * H.V[0] + H.U[1] * H.V[1], 0);
  let lo = Infinity, hi = -Infinity;
  for (let a = -H.r; a <= H.r; a += 4)
    for (let b = -H.r; b <= H.r; b += 4) {
      if (a * a + b * b > H.r * H.r) continue;
      const [x, z] = at(a, b), g = W.groundAt(x, z);
      (lo = Math.min(lo, g)), (hi = Math.max(hi, g));
      assert.ok(W.waterAt(x, z) < g && !W.seaAt(x, z), `water in the town at (${a}, ${b})`);
    }
  assert.ok(hi - lo < 0.5, `the town's ground spans ${(hi - lo).toFixed(2)} m`);
  for (const p of [W.start, W.carStart]) assert.ok(Math.hypot(p.x - H.x, p.z - H.z) > H.r, 'where the game begins is inside the town');
  console.log(`      (r ${H.r} m, its ground level within ${(hi - lo).toFixed(2)} m, ${C ? 'where the world names it' : `${Math.round(Math.hypot(H.x - s.x, H.z - s.z))} m from the plan's village`})`);
});

test('its houses stand in its round, off its streets and pavements and apart, as many storeys as its street gives (HOPE_TOWN.house.n), each a wall of the Sim; no thing of the land, no pack, no tree of the forest in it', () => {
  const on = (h, r) => h.a0 < r[2] && h.a1 > r[0] && h.b0 < r[3] && h.b1 > r[1];
  assert.ok(H.houses.length >= 40, `${H.houses.length} houses`);
  for (const h of H.houses) {
    for (const [a, b] of [[h.a0, h.b0], [h.a1, h.b0], [h.a0, h.b1], [h.a1, h.b1]]) assert.ok(a * a + b * b < H.r * H.r, 'a house past the town\'s round');
    assert.ok(!H.streets.some(r => on(h, r)) && !H.walks.some(w => on(h, w.r)), `a house on a street (${h.row} at ${h.a0.toFixed(0)}, ${h.b0.toFixed(0)})`);
    for (const o of H.houses) if (o !== h && h.row !== 'tower' && o.row !== 'tower') assert.ok(!on(h, [o.a0, o.b0, o.a1, o.b1]), 'two houses in one another');
    const [least, most] = T.house.n[h.row] || [1, 12]; // (the hall, its tower, the park's café: their own)
    assert.ok(h.n >= least && h.n <= most && h.h > h.n * 3, `a house of ${h.n} storeys, ${h.h} m (${h.row})`);
    const x = (h.x0 + h.x1) / 2, z = (h.z0 + h.z1) / 2;
    assert.ok(W.col.blocked(x, z) && !isFree(W, x, z, 0.5, h.y), 'a house is no wall');
    assert.ok(W.roadClear(x, z, 1), 'a house on a road of the map');
  }
  const rows = new Set(H.houses.map(h => h.row)), fronts = new Set(H.houses.map(h => h.front));
  assert.ok(['main', 'cross', 'back', 'hall', 'tower', 'park'].every(r => rows.has(r)) && fronts.size >= 5, 'the town has not every sort of house');
  assert.ok(H.houses.some(h => h.roof === 'pitched') && H.houses.some(h => h.roof === 'flat'));
  assert.equal(W.kits.list.filter(p => Math.hypot(p.x - H.x, p.z - H.z) < H.r).length, 0, 'a kit\'s thing stands in the town');
  assert.equal(W.packs.filter(p => Math.hypot(p.x - H.x, p.z - H.z) < H.r + 20).length, 0, 'a pack lives in the town');
  let trees = 0;
  for (let ix = Math.floor((H.x - H.r) / 64); ix <= Math.floor((H.x + H.r) / 64); ix++)
    for (let iz = Math.floor((H.z - H.r) / 64); iz <= Math.floor((H.z + H.r) / 64); iz++) trees += W.trees.cell(ix, iz).trees.filter(t => Math.hypot(t.x - H.x, t.z - H.z) < H.r - 2).length;
  assert.equal(trees, H.trees.filter(([x, z]) => Math.hypot(x - H.x, z - H.z) < H.r - 2).length, 'a tree not of the town\'s stands in it');
  const kinds = new Set(H.props.map(p => p.kind));
  for (const k of ['lamp', 'bench', 'bed', 'bus-stop', 'fountain', 'playground', 'anvil']) assert.ok(kinds.has(k), `no ${k} in the town`);
  assert.ok(H.cars >= 4 && W.cars.filter(c => Math.hypot(c.x - H.x, c.z - H.z) < H.r).length === H.cars, 'no cars parked in the town');
  for (const p of ['hope-square', 'hope-smithy', 'hope-park']) assert.ok(placeOf(W, p), `no place «${p}» in the town`);
  console.log(`      (${H.houses.length} houses, ${H.props.length} things, ${H.trees.length} trees, ${H.cars} parked cars)`);
});

test('her car drives the main street and each cross street end to end in its lane, hitting nothing (the parked cars at the kerb)', () => {
  const M = T.main, C = T.cross;
  const ways = [[-H.r + 4, -M.road / 3, 1, 0, H.r - 12], [H.r - 4, M.road / 3, -1, 0, H.r - 12], ...[-1, 1].map(e => [-60, e * C.at[0] - C.road / 3, 0, 1, 60]).map(([b0, a, da, db, end]) => [a, b0, da, db, end, true])];
  for (const [a0, b0, da, db, end, across] of ways) {
    const sim = new Sim(W), c = sim.car, [x, z] = across ? at(a0, b0) : at(a0, b0), yaw = Math.atan2(H.U[0] * da + H.V[0] * db, H.U[1] * da + H.V[1] * db);
    Object.assign(c, { x, z, yaw, y: W.groundAt(x, z), vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
    Object.assign(sim.hero, { inCar: true, x, z });
    let was = 0, lost = 0, off = 0;
    const there = until(sim, 30, () => {
      const v = Math.hypot(c.vx, c.vz), [a, b] = toFrame(H, c.x, c.z);
      lost = Math.max(lost, was - v); // (a blow takes metres a second in one step; braking takes a fraction)
      was = v;
      off = Math.max(off, across ? Math.abs(a - a0) : Math.abs(b - b0));
      return (across ? b : a) * Math.sign(da + db) > end;
    }, input({ throttle: 0.7 }));
    assert.ok(there, `her car did not get through the ${across ? 'cross' : 'main'} street`);
    assert.ok(lost < 1.5 && off < 1.5, `it lost ${lost.toFixed(1)} m/s in a step, or went ${off.toFixed(1)} m off its lane`);
  }
});

test('she runs round the blocks on the pavements, and nothing of the street stands in her way', () => {
  const sim = new Sim(W), h = sim.hero; // (a game with no tasks: the townsfolk, who would stand in her way as any person, are not here)
  for (const pts of H.loops) {
    put(h, pts[0][0], pts[0][1]);
    for (let i = 1; i <= pts.length; i++) {
      const [x, z] = pts[i % pts.length];
      const got = until(sim, 60, () => Math.hypot(h.x - x, h.z - z) < 1.2, () => go(x - h.x, z - h.z));
      assert.ok(got, `she did not get along the pavement to (${toFrame(H, x, z).map(v => v.toFixed(0))})`);
    }
  }
});

test('the neon streets\' small things: bins at the kerbs, in each alley vending machines and a dumpster off the pavement, each a wall of the Sim; she walks into every alley from the pavement past them', () => {
  const of = k => H.props.filter(p => p.kind === k), on = (a, b) => H.walks.some(w => a > w.r[0] && a < w.r[2] && b > w.r[1] && b < w.r[3]);
  assert.ok(of('bin').length >= 10 && of('vending').length >= 8 && of('dumpster').length >= 4 && H.alleys.length === of('dumpster').length, `${of('bin').length} bins, ${of('vending').length} vending machines, ${of('dumpster').length} dumpsters, ${H.alleys.length} alleys`);
  for (const p of [...of('bin'), ...of('vending'), ...of('dumpster')]) assert.ok(W.col.blocked(p.x, p.z) && !isFree(W, p.x, p.z, 0.3, p.y), `a ${p.kind} is no wall`);
  for (const p of [...of('vending'), ...of('dumpster')]) assert.ok(!on(...toFrame(H, p.x, p.z)), `a ${p.kind} on a pavement`);
  const sim = new Sim(W), h = sim.hero;
  for (const y of H.alleys) {
    assert.ok(on(...toFrame(H, ...y.mouth)), 'an alley\'s mouth is not on a pavement');
    put(h, ...y.mouth);
    const got = until(sim, 20, () => Math.hypot(h.x - y.end[0], h.z - y.end[1]) < 1, () => go(y.end[0] - h.x, y.end[1] - h.z));
    assert.ok(got, `she did not get into the alley at (${toFrame(H, ...y.mouth).map(v => v.toFixed(0))})`);
  }
  console.log(`      (${of('bin').length} bins, ${of('vending').length} vending machines and ${of('dumpster').length} dumpsters in ${H.alleys.length} alleys)`);
});

test('the townsfolk walk their rounds on the pavements, never in a wall; one she stands by stops, faces her and waits; she goes, he walks on and is back on the room\'s schedule; a step played again is not counted twice', () => {
  const sim = sided(), Q = sim.quests, R = roundsOf(W), keys = Object.keys(R);
  assert.deepEqual(keys, FOLK.who, 'not every townsman walks a round');
  for (const k of keys) assert.ok(NPCS[k].walk && HOPE_NPCS[k] && PEOPLE[k] && TO[k] && CHAT[k] && !npcAt(W, k), `«${k}» is not one who walks, or has no words`);
  const from = Object.fromEntries(keys.map(k => [k, Q.who(k)])), went = Object.fromEntries(keys.map(k => [k, 0]));
  put(sim.hero, H.x + H.r * 3, H.z); // (far away: nobody waits for her)
  const was = { ...from };
  for (let i = 0; i < 90 / TICK; i++) {
    sim.step(NO_INPUT);
    if (i % 6) continue;
    keys.forEach((k, j) => {
      const p = Q.who(k);
      went[k] += Math.hypot(p.x - was[k].x, p.z - was[k].z);
      was[k] = p;
      assert.ok(offRound(H.loops[j % H.loops.length], p.x, p.z) < 0.05, `«${k}» is off his round`);
      assert.ok(isFree(W, p.x, p.z, 0.3, p.y), `«${k}» walks into a wall at (${toFrame(H, p.x, p.z).map(v => v.toFixed(1))})`);
    });
  }
  for (const k of keys) assert.ok(went[k] > 6 * 10 && Math.hypot(Q.who(k).x - from[k].x, Q.who(k).z - from[k].z) > 1, `«${k}» walked ${went[k].toFixed(0)} m in 90 s`);
  // she stands by the doctor: he stops, faces her and waits
  const n = standBy(sim, 'medic', 2);
  for (let i = 0; i < 20 / TICK; i++) sim.step(NO_INPUT);
  const m = Q.who('medic'), h = sim.hero;
  assert.ok(Math.hypot(m.x - n.x, m.z - n.z) < 1e-6 && Q.folk.held.medic && m.act === 'idle', 'he did not stop and wait for her');
  assert.ok(Math.abs(Math.sin(m.yaw) * (h.x - m.x) + Math.cos(m.yaw) * (h.z - m.z) - Math.hypot(h.x - m.x, h.z - m.z)) < 1e-6, 'he does not face her');
  // (her page plays steps again over the server's word: a step already stepped is not counted twice)
  const lag = Q.folk.lag.medic, tick = sim.tick;
  sim.tick -= 10;
  for (let i = 0; i < 10; i++) sim.step(NO_INPUT);
  assert.ok(sim.tick === tick && Math.abs(Q.folk.lag.medic - lag) < 1e-9, 'a step played again added to his wait');
  // she goes: he walks on, and cuts his stays short until he is back on the schedule
  put(h, H.x + H.r * 3, H.z);
  const T2 = R.medic.T;
  for (let i = 0; i < (3 * T2) / TICK && Q.folk.lag.medic > 0; i++) sim.step(NO_INPUT);
  assert.equal(Q.folk.lag.medic, 0, 'he is not back on the schedule three rounds after she went');
  // (every game of the room has him on the same schedule: two games at one step, nobody by them)
  const other = sided();
  put(other.hero, H.x + H.r * 3, H.z);
  other.tick = sim.tick;
  other.step(NO_INPUT);
  sim.step(NO_INPUT);
  for (const k of keys) assert.deepEqual(other.quests.who(k), sim.quests.who(k), `two games have «${k}» in two places at one step`);
  console.log(`      (in 90 s they walked ${keys.map(k => went[k].toFixed(0)).join(', ')} m; rounds of ${keys.map(k => R[k].T.toFixed(0)).join(', ')} s)`);
});

test('they give tasks mostly to fell the creatures round the town, by her level; a kill task counts only its own creatures near the town, is handed in once for its reward, and comes back', () => {
  assert.ok(HOPE_SIDES.filter(q => q.kill).length >= 6 && HOPE_SIDES.every(q => SIDE_TEXT[q.id] && NPCS[q.by] && q.lv[1] <= 20), 'the town\'s tasks are not mostly kills, or have no words');
  for (const q of HOPE_SIDES.filter(x => x.again)) {
    const sim = sided(q.lv[0]);
    if (q.kill.includes('orc') && !sim.quests.side.can(q)) continue; // (no orcs within its reach of the town on this island: not offered)
    assert.ok(sim.quests.side.can(q) && sim.quests.side.offers(q.by).some(x => x.id === q.id), `«${q.id}» is not offered at level ${q.lv[0]}`);
    assert.ok(!sided(q.lv[1] + 1).quests.side.offers(q.by).some(x => x.id === q.id), `«${q.id}» is offered past its levels`);
  }
  const sim = sided(2), S = sim.quests.side, h = sim.hero, q = SIDES.find(x => x.id === 'h-wolves'), sq = placeOf(W, q.near);
  assert.equal(S.mark('warden'), '!');
  assert.deepEqual(talkTo(sim, 'warden').map(e => e.kind + ' ' + e.q), ['sideNew h-wolves']);
  killed(sim, { kind: 'wispBlue', lv: 1, tier: 'D', x: sq.x + 50, z: sq.z });
  killed(sim, { kind: 'wolf', lv: 1, tier: 'D', x: sq.x + q.r + 50, z: sq.z });
  assert.equal(S.on[0].got, 0, 'another creature, or a wolf far from the town, was counted');
  for (let i = 0; i < q.n + 2; i++) killed(sim, { kind: 'wolf', lv: 1, tier: 'D', x: sq.x + 100, z: sq.z });
  assert.ok(S.on[0].got === q.n && S.mark('warden') === '?', 'the wolves by the town did not make it ready');
  const xp = h.xp, lvl = h.lvl;
  const back = talkTo(sim, 'warden');
  assert.deepEqual(back.map(e => e.kind), ['sideDone'], 'handed in: not once');
  assert.ok(h.lvl > lvl || h.xp - xp === Math.round(need(lvl) * q.xp), 'its experience was not given');
  assert.ok(!S.done.includes(q.id) && !S.on.length, 'a task that comes back was kept as done');
  assert.deepEqual(talkTo(sim, 'warden').map(e => e.kind + ' ' + e.q), ['sideNew h-wolves'], 'the task did not come back');
  assert.deepEqual(talkTo(sim, 'warden').map(e => e.kind), ['sideWait'], 'not felled again, it was handed in again');
});

test('her record keeps nothing new: the town\'s tasks are kept in the words a record had; a record of before the town loads as it was, and its tasks can be done in the town', () => {
  const sim = sided(3);
  talkTo(sim, 'warden');
  sim.quests.side.on[0].got = 2;
  const rec = JSON.parse(JSON.stringify(saveOf(sim))), plain = JSON.parse(JSON.stringify(saveOf(sided(3))));
  assert.deepEqual(Object.keys(rec).sort(), Object.keys(plain).sort(), 'the record has a word it had not');
  assert.deepEqual(Object.keys(rec.side).sort(), ['done', 'on']);
  assert.deepEqual(rec.side.on, [['h-wolves', 2]]);
  const back = new Sim(W);
  back.levels = true;
  assert.ok(loadSave(back, rec) && back.quests.side.on[0].got === 2, 'the town\'s task did not come back from the record');
  // (a record of the village of Hope's days: its child's toy taken, the goat brought, the horseshoes given)
  const old = { ...plain, lvl: 3, xp: 12, quest: { i: 1, got: 4 }, side: { on: [['toy', 0], ['goat', 1]], done: ['shoes'] } };
  assert.deepEqual(readSide(old.side), old.side);
  const was = new Sim(W);
  was.levels = true;
  assert.ok(loadSave(was, old), 'a record of before the town is refused');
  was.quests.given = true;
  assert.deepEqual(was.quests.side.save(), old.side, 'a record of before the town does not load as it was');
  // (and its tasks are done in the town: the toy in its park, the goat handed in to the goatwife, the farmer's wolves offered)
  const toy = thingAt(W, 'hope-park');
  assert.ok(toy && Math.hypot(toy.x - H.x, toy.z - H.z) < H.r, 'the child\'s toy is not in the town');
  put(was.hero, toy.x + 1.2, toy.z);
  was.step(F);
  assert.equal(was.quests.side.on.find(t => t.id === 'toy').got, 1, 'the toy was not picked up');
  assert.ok(talkTo(was, 'child').some(e => e.kind === 'sideDone' && e.q === 'toy'));
  assert.ok(talkTo(was, 'goatwife').some(e => e.kind === 'sideDone' && e.q === 'goat'));
  assert.ok(was.quests.side.offers('farmer').some(x => x.id === 'sheep'), 'the farmer does not offer his wolves');
});

test('online the room\'s game has the townsfolk where her page has them, and her F by one takes his task in the server\'s game; the creatures felled near the town are counted', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hope-')), room = new Room(W, new Players(dir));
  room.herd.packs = [];
  const got = [], p = room.join(m => got.push(JSON.parse(JSON.stringify(m))), () => {}, 'k1'), sim = p.sim;
  Object.assign(sim.quests, { i: 1, got: 0 });
  setLevel(sim, 2);
  const steps = (n, keys = () => NO_INPUT) => {
    for (let i = 0; i < n; i++) room.input(p, [packInput(p.seq + 1, keys(i))]), room.step();
  };
  steps(NET.snap * 2);
  const page = new Link(new Sim(W), () => {});
  for (const m of got) page.take(m);
  for (const k of FOLK.who) {
    const a = sim.quests.who(k), b = page.sim.quests.who(k);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.05, `«${k}» stands ${Math.hypot(a.x - b.x, a.z - b.z).toFixed(2)} m from where her page has him`);
  }
  standBy(sim, 'warden');
  steps(2, i => (i === 0 ? F : NO_INPUT));
  assert.deepEqual(sim.quests.side.save(), { on: [['h-wolves', 0]], done: [] }, 'her F by the warden did not take his task in the room\'s game');
  killed(sim, { kind: 'wolf', lv: 1, tier: 'D', x: H.x + 120, z: H.z });
  assert.equal(sim.quests.side.on[0].got, 1, 'a wolf felled by the town was not counted');
  room.players.forEach(q => room.keep(q));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'k1.json'), 'utf8')).side, { on: [['h-wolves', 1]], done: [] }, 'her task was not kept in the words of her record');
  fs.rmSync(dir, { recursive: true });
});

test('a bot playing by keys alone takes the warden\'s task and the doctor\'s, fells their creatures round the town and hands both in', () => {
  const sim = sided(5), h = sim.hero, sq = placeOf(W, 'hope-square'); // (she comes to the big island from Росток at level 5: the young packs round the town are of it)
  put(h, sq.x, sq.z);
  const bot = new HopeBot(sim, ['h-wolves', 'h-glow']).play(15 * 60);
  assert.ok(bot.done, `the bot did not finish both: ${JSON.stringify(bot.when)} after ${bot.secs.toFixed(0)} s, ${bot.deaths} falls`);
  assert.ok(bot.deaths <= 2, `it fell ${bot.deaths} times`);
  assert.ok(!sim.quests.side.done.includes('h-wolves') && !sim.quests.side.on.length, 'a bounty was kept as done, or one is left');
  console.log(`      (${Object.entries(bot.when).map(([id, [a, b]]) => `${id}: taken at ${a.toFixed(0)} s, handed in at ${b.toFixed(0)} s`).join('; ')}; level ${h.lvl}, ${bot.deaths} falls)`);
});

await run();
