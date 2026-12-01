// The villas, run in Node:  node tools/villas-test.js ["a part of a test's name"]
// A big modern mansion at the end of a lane of its own in the first zone (shared/villas.js, config/villa.js): a crowd of
// the land's creatures on its grounds, stronger ones in its rooms, a boss on its top floor; she walks in by its door
// and up its stairs. Here: where they stand, that the house is walked as it is drawn (the same boxes), that creatures
// take the stairs, the crowd's rules (packs of 4–5 that notice as one, back in half a minute), what it costs a world
// with nobody there, and what a player is sent of it online. No luck: the island of the game's seed, fixed keys.
import { STOPS } from '../shared/config/worldgen.js';
import assert from 'node:assert/strict';
import { buildIsland } from '../shared/island.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { TICK, HERO, NET } from '../shared/config/core.js';
import { MON, SPECIES, TIER } from '../shared/config/bestiary.js';
import { GRADES } from '../shared/config/dungeon.js';
import { VILLA, VILLAS } from '../shared/config/villa.js';
import { LANDS } from '../shared/config/worldgen.js';
import { outOf, into } from '../shared/villas.js';
import { partsOf, floorOf } from '../shared/villa-parts.js';
import { stepsOn } from '../shared/villa-ways.js';
import { killXp } from '../shared/progress.js';
import { titleOf } from '../shared/dungeons.js';
import { packInput } from '../shared/protocol.js';
import { Room } from '../server/room.js';
import { placesOf } from '../client/map-cards.js';

const W = buildIsland(), tests = [], test = (name, fn) => tests.push({ name, fn });
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const H = VILLA.h, TOP = VILLA.storeys.length - 1;
// the villa the tests stand at: the first whose crowd is whole
const V = W.villas.find((v, n) => W.packs.filter(p => p.villa === n && p.y === undefined).length === VILLAS.packs.n) || W.villas[0], N = W.villas.indexOf(V);
/** A game with her at a place of the villa's own frame, y m over its lot; quiet: its creatures taken away. */
function game(a, b, y = 0, quiet = true) {
  const sim = new Sim(W);
  if (quiet) for (const p of sim.monsters.packs) if (p.layer === 'villa') (p.members = []), (p.wait = 1e9);
  put(sim, a, b, y);
  return sim;
}
function put(sim, a, b, y = 0) {
  const [x, z] = outOf(V, a, b);
  Object.assign(sim.hero, { x, z, y: V.y + y, vx: 0, vz: 0, vy: 0, air: false, inCar: false, safe: 0 });
}
/** She runs to a place of the villa's frame (straight: the keys held); how far from it she ends. */
function run(sim, a, b, secs = 12) {
  const h = sim.hero, [tx, tz] = outOf(V, a, b);
  for (let i = 0; i < secs / TICK && Math.hypot(tx - h.x, tz - h.z) > 0.3; i++) sim.step({ ...NO_INPUT, mx: tx - h.x, mz: tz - h.z, run: true });
  return Math.hypot(tx - h.x, tz - h.z);
}
const play = (sim, secs, inp = NO_INPUT) => { for (let i = 0; i < secs / TICK; i++) sim.step(inp); };
const up = sim => sim.hero.y - V.y;
const [S0, S1] = VILLA.stairs;

test('the layout is one thing for the Sim and the model: every part a box; each storey has walls, a floor and a way up; every floor is reached from the gate on foot', () => {
  const parts = partsOf();
  assert.ok(parts.every(p => p.x1 > p.x0 && p.z1 > p.z0 && p.y1 > p.y0), 'a part is no box');
  for (let k = 0; k <= TOP; k++) {
    assert.ok(parts.some(p => p.kind === 'wall' && p.storey === k), `storey ${k} has no wall`);
    if (k) assert.ok(parts.some(p => p.kind === 'slab' && Math.abs(p.y1 - floorOf(k)) < 1e-9), `storey ${k} has no floor`);
    if (k < TOP) assert.ok(parts.filter(p => p.kind === 'step' && p.storey === k).length === VILLA.stairs[k].steps, `no flight up from storey ${k}`);
  }
  // (a step is no higher than she steps)
  assert.ok(H / S0.steps <= HERO.step && H / S1.steps <= HERO.step, 'a tread is higher than a step');
  for (const [k, a, b] of [...VILLAS.inside.at, VILLAS.boss.at]) assert.ok(stepsOn(0, VILLA.gate.z - 2, 0, a, b, floorOf(k)) > 0, `no way on foot from the gate to (${a}, ${b}) on storey ${k}`);
});

test('the villas stand in the first zone, each at its lane\'s end on a level lot, spread over the zone\'s levels; named on the map', () => {
  assert.ok(W.villas.length >= 3 && W.villas.length <= 8, `${W.villas.length} villas`); // (three in the dressed lands' 18 km²: there were seven in 114)
  const lands = new Set(W.villas.map(v => v.land));
  assert.ok(lands.size >= 2 && [...lands].every(k => STOPS.lands.includes(k)), `the villas stand in ${[...lands].join(', ')}`); // (spread over the lands the stops are set in, by the way's length: config/worldgen.js VILLA_STOPS.band)
  const lv = W.villas.map(v => v.lv).sort((a, b) => a - b);
  assert.ok(lv[0] <= 12 && lv[lv.length - 1] >= 20, `their crowds' levels: ${lv.join(', ')}`);
  const cards = placesOf(W);
  for (const v of W.villas) {
    const rd = W.roads.find(r => r.id === v.way);
    assert.ok(rd && rd.pts.some(p => Math.hypot(p[0] - v.gate.x, p[1] - v.gate.z) < 0.5), `${v.key}: its gate is not on its lane's end`);
    // (level within its house and garden; the lane's end at its level)
    let off = 0;
    for (let a = -36; a <= 36; a += 4) for (let b = -36; b <= 36; b += 4) if (a * a + b * b < 36 * 36) off = Math.max(off, Math.abs(W.groundAt(v.x + a, v.z + b) - v.y));
    assert.ok(off < 0.35 && Math.abs(W.groundAt(v.gate.x, v.gate.z) - v.y) < 0.5, `${v.key}: its lot is ${off.toFixed(2)} m off level`);
    // (no tree, no thing of a kit or of the land in the house, the pool or the drive)
    const near = (list, r) => (list || []).filter(p => Math.hypot(p.x - v.x, p.z - v.z) < r).length;
    assert.equal(near(W.kits.list, 40) + near(W.props && W.props.list, 40), 0, `${v.key}: a thing of the land stands on its lot`);
    for (let i = Math.floor((v.x - 30) / 64); i <= Math.floor((v.x + 30) / 64); i++)
      for (let k = Math.floor((v.z - 30) / 64); k <= Math.floor((v.z + 30) / 64); k++)
        for (const t of W.trees.cell(i, k).trees) {
          const [a, b] = into(v, t.x, t.z);
          assert.ok(!(Math.abs(a) < 17 && Math.abs(b) < 14) && !(Math.abs(a) < 3 && b > 0 && b < 40), `${v.key}: a tree stands in the house or on the drive`);
        }
    assert.ok(cards.some(c => c.name === v.name && c.sub.includes(String(v.lv))) && VILLAS.names.includes(v.name), `${v.key} is not on the map with its level`);
  }
});

test('she walks in by the door, up both flights to the boss\'s floor and back out; a glass wall, a rail and a ceiling hold her', () => {
  const sim = game(0, 24);
  assert.ok(run(sim, 0, 5) < 0.4 && Math.abs(up(sim)) < 0.01 && W.storeyOf(sim.hero) === 0, 'she did not walk in by the door');
  run(sim, S0.from[0] + 1.5, S0.from[1]);
  assert.ok(run(sim, S0.to[0] - 2, S0.to[1]) < 0.4 && Math.abs(up(sim) - H) < 0.01 && W.storeyOf(sim.hero) === 1, `the first flight: she is ${up(sim).toFixed(2)} m up`);
  run(sim, S1.from[0], S1.from[1] + 1.5);
  assert.ok(run(sim, S1.to[0], S1.to[1] - 2) < 0.4 && Math.abs(up(sim) - 2 * H) < 0.01 && W.storeyOf(sim.hero) === 2, `the second flight: she is ${up(sim).toFixed(2)} m up`);
  assert.ok(run(sim, VILLAS.boss.at[1], VILLAS.boss.at[2]) < 0.4, 'she did not reach the boss\'s place');
  // a jump (and one more in the air) under the roof: she comes down on the same floor
  let top = 0;
  for (let i = 0; i < 150; i++) (sim.step({ ...NO_INPUT, jump: i % 12 === 0 }), (top = Math.max(top, up(sim))));
  play(sim, 1.5);
  assert.ok(top > 2 * H + 0.5 && top <= 3 * H - VILLA.slab - HERO.h + 1e-6 && Math.abs(up(sim) - 2 * H) < 0.01 && !sim.hero.air, `a jump under the roof took her to ${top.toFixed(2)} m, she stands at ${up(sim).toFixed(2)}`);
  // back down and out
  run(sim, S1.to[0], S1.to[1] - 2);
  assert.ok(run(sim, S1.from[0], S1.from[1] + 1.5) < 0.4 && Math.abs(up(sim) - H) < 0.01, 'she did not come down the second flight');
  run(sim, S0.to[0] - 2, S0.to[1]);
  assert.ok(run(sim, S0.from[0] + 1.5, S0.from[1]) < 0.4 && Math.abs(up(sim)) < 0.01, 'she did not come down the first flight');
  run(sim, 0, 5);
  assert.ok(run(sim, 0, 24) < 0.4 && W.storeyOf(sim.hero) === -1, 'she did not walk out by the door');
  // on the ground floor a double jump stays under the ceiling; a glass wall and a terrace's rail are walls
  put(sim, 3, 3);
  top = 0;
  for (let i = 0; i < 150; i++) (sim.step({ ...NO_INPUT, jump: i % 12 === 0 }), (top = Math.max(top, up(sim))));
  play(sim, 1.5);
  assert.ok(top > 0.5 && top <= H - VILLA.slab - HERO.h + 1e-6 && Math.abs(up(sim)) < 0.01, `a jump under the ceiling took her to ${top.toFixed(2)} m`);
  put(sim, 5, 5);
  run(sim, 5, 16, 4);
  assert.ok(into(V, sim.hero.x, sim.hero.z)[1] < VILLA.storeys[0].rect[3], 'she ran through the front\'s glass');
  put(sim, 13, 0, H);
  run(sim, 24, 0, 4);
  assert.ok(into(V, sim.hero.x, sim.hero.z)[0] < VILLA.storeys[0].rect[2] && Math.abs(up(sim) - H) < 0.01, 'she ran through a terrace\'s rail');
});

test('a creature takes the stairs: from the hall up two flights to her on the top floor, and from the top floor down and out by the door to her on the lawn', () => {
  for (const kind of ['wolf', 'orc', 'skeleton', 'wispRed']) {
    const sim = game(VILLAS.boss.at[1], VILLAS.boss.at[2], 2 * H);
    sim.hero.hp = 1e9;
    const [x, z] = outOf(V, -6, 4), m = sim.monsters.add(kind, x, z, { raid: true });
    m.foe = 'hero';
    m.featCd = 600;
    let t = 0;
    for (; t < 30 / TICK && !(Math.abs(m.y - sim.hero.y) < 0.1 && flat(m, sim.hero) < 4); t++) sim.step(NO_INPUT);
    assert.ok(t < 30 / TICK, `a ${kind} did not come up to her: it is ${(m.y - V.y).toFixed(1)} m up after 30 s`);
  }
  const sim = game(0, 22);
  sim.hero.hp = 1e9;
  const [x, z] = outOf(V, VILLAS.boss.at[1], VILLAS.boss.at[2]), m = sim.monsters.add('wolf', x, z, { raid: true, y: V.y + 2 * H });
  assert.ok(Math.abs(m.y - V.y - 2 * H) < 0.01, 'a creature said to stand on the top floor stands elsewhere');
  m.foe = 'hero';
  m.featCd = 600;
  let t = 0;
  for (; t < 30 / TICK && flat(m, sim.hero) > 3; t++) sim.step(NO_INPUT);
  assert.ok(t < 30 / TICK && Math.abs(m.y - V.y) < 0.2, `the wolf did not come down and out to her in 30 s (it is ${(m.y - V.y).toFixed(1)} m up, ${flat(m, sim.hero).toFixed(0)} m off)`);
});

test('the crowd: packs of 4–5 of the land\'s kinds two levels over the land\'s, a bit stronger, each kill worth its share; inside twice as strong for twice the experience; a named boss on the top floor', () => {
  const sim = new Sim(W);
  W.villas.forEach((v, n) => {
    const mine = sim.monsters.packs.filter(p => p.layer === 'villa' && p.villa === n), out = mine.filter(p => p.y === undefined), ins = mine.filter(p => p.y !== undefined && p.grade === VILLAS.inside.grade), boss = mine.find(p => p.grade === VILLAS.boss.grade);
    const L = LANDS.find(q => q.key === v.land), kinds = L.kinds.filter(k => !k[1]).map(k => k[0]);
    assert.ok(out.length >= VILLAS.packs.n - 2 && ins.length === VILLAS.inside.at.length && boss, `${v.key}: ${out.length} packs outside, ${ins.length} inside`);
    for (const p of [...out, ...ins]) {
      assert.ok(p.members.length >= VILLAS.packs.size[0] && p.members.length <= VILLAS.packs.size[1] && kinds.includes(p.kind) && p.band && p.lv === v.lv, `${v.key}: a pack of ${p.members.length} ${p.kind} of level ${p.lv}`);
      assert.ok(SPECIES[p.kind].tier === L.tier, `${v.key}: a ${p.kind} is not of its land's tier`);
    }
    for (const p of out) {
      assert.ok(p.respawn === VILLAS.packs.respawn && p.respawn < TIER[p.tier].respawn && flat(p, v) >= VILLAS.packs.ring[0] - 1 && flat(p, v) <= VILLAS.packs.ring[1] + 1, `${v.key}: a pack of the crowd stands ${flat(p, v).toFixed(0)} m off`);
      for (const q of out) assert.ok(q === p || flat(p, q) >= VILLAS.packs.apart - 0.01, `${v.key}: two packs ${flat(p, q).toFixed(0)} m apart`);
      // (its last is of its own kind: its first one or two shoot, where its land has a kind that does, MON.shooters)
      const m = p.members[p.members.length - 1], plain = sim.monsters.make(p.kind, p.x, p.z, { lv: p.lv });
      assert.ok((v.land !== 'hope' || p.kind === 'wispBlue' || p.members[0].kind === 'wispBlue') && m.kind === p.kind, `${v.key}: a pack of ${p.kind} with nobody that shoots`);
      assert.ok(Math.abs(m.max / plain.max - VILLAS.packs.hp) < 0.02 && Math.abs(m.dmg / plain.dmg - VILLAS.packs.dmg) < 1e-9 && Math.abs(killXp(p.lv, m) / killXp(p.lv, plain) - VILLAS.packs.worth) < 0.06, `${v.key}: one of the crowd is not that much stronger, or worth another share`);
    }
    for (const p of ins) {
      const m = p.members[p.members.length - 1], plain = sim.monsters.make(p.kind, p.x, p.z, { lv: p.lv }), Q = GRADES[VILLAS.inside.grade];
      assert.ok(Q.hp === 2 && Q.dmg === 2 && Q.xp === 2 && Math.abs(m.max / plain.max - 2) < 0.02 && Math.abs(m.dmg / plain.dmg - 2) < 1e-9 && Math.abs(killXp(p.lv, m) / killXp(p.lv, plain) - 2) < 0.06, `${v.key}: a room's creature is not twice as strong for twice the experience`);
      for (const q of p.members) assert.ok(Math.abs(q.y - p.y) < 0.01 && W.storeyOf(q) === Math.round((p.y - v.y) / H), `${v.key}: a room's creature stands ${(q.y - v.y).toFixed(1)} m up, its floor is at ${(p.y - v.y).toFixed(1)}`);
    }
    const b = boss.members[0];
    assert.ok(boss.members.length === 1 && W.storeyOf(b) === TOP && titleOf(W, b) === v.boss && VILLAS.boss.names.includes(v.boss) && b.max > 10 * sim.monsters.make(b.kind, b.x, b.z, { lv: b.lv }).max, `${v.key}: its boss is not on the top floor, or has no name`);
  });
});

test('a pack of the crowd notices as one; a fallen pack is back half a minute later, once she is 45 m off, and not before her eyes', () => {
  const sim = new Sim(W), packs = sim.monsters.packs.filter(p => p.layer === 'villa' && p.villa === N && p.y === undefined);
  const p = packs[0], h = sim.hero;
  // she comes within the nearest one's sight from outside the pack: the others, further off, are after her too
  const far = p.members.reduce((a, m) => (flat(m, V) > flat(a, V) ? m : a)), d = flat(far, p) || 1, aggro = SPECIES[p.kind].aggro;
  Object.assign(h, { x: far.x + ((far.x - p.x) / d) * (aggro - 1), z: far.z + ((far.z - p.z) / d) * (aggro - 1), inCar: false, safe: 0 });
  h.y = W.groundAt(h.x, h.z);
  h.hp = 1e9;
  for (const m of p.members) (m.to = null), (m.stroll = 99);
  assert.ok(p.members.some(m => flat(m, h) > aggro), 'the whole pack is within its sight of her: nothing to show');
  play(sim, 0.1);
  assert.ok(p.members.every(m => m.foe === 'hero'), `${p.members.filter(m => m.foe === 'hero').length} of ${p.members.length} of the pack are after her`);
  const others = packs.filter(q => q !== p).flatMap(q => q.members);
  assert.ok(others.length && others.every(m => !m.foe), 'another pack came with it');
  // felled: back after its half minute, and only with her 45 m off
  for (const m of [...p.members]) sim.monsters.damage(m, 1e9, 'hero');
  play(sim, MON.corpse + 0.5);
  assert.ok(!p.members.length && Math.abs(p.wait - (VILLAS.packs.respawn - 0.5)) < 0.1, 'the fallen pack does not wait its half minute');
  Object.assign(h, { x: p.x + VILLAS.packs.far - 5, z: p.z });
  for (const q of sim.monsters.packs) if (q !== p && q.layer === 'villa') (q.members = []), (q.wait = 1e9);
  play(sim, VILLAS.packs.respawn + 5);
  assert.ok(!p.members.length, 'it came back before her eyes');
  Object.assign(h, { x: p.x + VILLAS.packs.far + 5, z: p.z });
  play(sim, 0.2);
  assert.ok(p.members.length >= VILLAS.packs.size[0] && p.members.every(m => m.hp === m.max), 'it is not back, whole, with her 50 m off');
});

test('nobody by the villa: its rooms\' creatures are not stepped; she comes to its door: they are, and do not notice her through a floor', () => {
  const sim = new Sim(W), h = sim.hero, inside = m => sim.monsters.packs.some(p => p.villa === N && p.y !== undefined && p.members.includes(m));
  Object.assign(h, { x: V.door.x, z: V.door.z, y: V.y, inCar: false });
  for (const p of sim.monsters.packs) if (p.layer === 'villa' && p.y === undefined) (p.members = []), (p.wait = 1e9);
  sim.step(NO_INPUT);
  assert.ok(sim.monsters.near.filter(inside).length > 15, 'the rooms\' creatures sleep with her at the door');
  Object.assign(h, { x: V.x + VILLAS.inside.wake + 30, z: V.z });
  sim.step(NO_INPUT);
  assert.equal(sim.monsters.near.filter(inside).length, 0, 'the rooms\' creatures are stepped with her far off');
  // under the boss: on the ground floor right below its place, none of the upper floors is after her
  put(sim, VILLAS.boss.at[1], VILLAS.boss.at[2], 0);
  h.hp = 1e9;
  for (const p of sim.monsters.packs) if (p.villa === N && p.y !== undefined && Math.abs(p.y - V.y) < 1) (p.members = []), (p.wait = 1e9); // (the ground floor's own packs away)
  play(sim, 3);
  const upper = sim.monsters.near.filter(inside);
  assert.ok(upper.length > 5 && upper.every(m => !m.foe), `${upper.filter(m => m.foe).length} creatures of the floors above are after her through the floor`);
});

test('online: the room\'s herd holds the villas\' packs; a player on the grounds is sent its crowd once, then little; the room steps no more than those near her', () => {
  const room = new Room(W), got = [], p = room.join(m => got.push(JSON.parse(JSON.stringify(m))));
  assert.equal(room.herd.packs.filter(q => q.layer === 'villa').length, W.packs.filter(q => q.layer === 'villa').length);
  const h = p.sim.hero, size = m => JSON.stringify([m.mons, m.gone, m.shots]).length;
  Object.assign(h, { x: V.gate.x, z: V.gate.z, y: W.groundAt(V.gate.x, V.gate.z), safe: 0 });
  h.lvl = V.lv;
  const step = (n, inp = NO_INPUT) => { for (let i = 0; i < n; i++) (room.input(p, [packInput(p.seq + 1, inp)]), room.step()); };
  step(3);
  const first = got.find(m => m.t === 's' && m.mons && m.mons.length);
  assert.ok(first && first.mons.length >= 8 && size(first) < 70 * first.mons.length, `the first snapshot: ${first && first.mons.length} creatures`);
  got.length = 0;
  step(600);
  const calm = got.filter(m => m.t === 's'), calmB = calm.reduce((s, m) => s + size(m), 0) / calm.length;
  // she fights: shoots at the nearest pack and walks to and fro
  got.length = 0;
  const pack = room.herd.packs.filter(q => q.villa === N && q.y === undefined).reduce((a, q) => (flat(q, h) < flat(a, h) ? q : a));
  h.hp = 1e9;
  for (let k = 0; k < 600; k++) step(1, { ...NO_INPUT, attack: k % 30 === 0, aim: Math.atan2(pack.x - h.x, pack.z - h.z), mx: Math.sin(k / 40), mz: k < 200 ? pack.z - h.z : 0, run: false });
  const hot = got.filter(m => m.t === 's'), hotB = hot.reduce((s, m) => s + size(m), 0) / hot.length, worst = Math.max(...hot.map(size)), all = hot.reduce((s, m) => s + JSON.stringify(m).length, 0) / hot.length;
  const live = room.herd.near.length, there = room.herd.packs.filter(q => q.layer === 'villa' && q.villa === N).reduce((a, q) => a + q.members.length, 0);
  console.log(`      (at ${V.key}: ${first.mons.length} creatures in the first snapshot, ${size(first)} bytes; then ${calmB.toFixed(0)} bytes a snapshot calm, ${hotB.toFixed(0)} in a fight, ${worst} at worst, a whole snapshot ${all.toFixed(0)}; the room steps ${live} creatures, the villa has ${there}; she is sent those within ${NET.sight} m)`);
  assert.ok(calmB < 500 && hotB < 900 && worst < 2500 && live <= there + 60, `creatures in a snapshot: ${calmB.toFixed(0)} bytes calm, ${hotB.toFixed(0)} in a fight, ${worst} at worst; ${live} stepped`);
});

const only = process.argv[2];
let failed = 0;
for (const { name, fn } of tests) {
  if (only && !name.includes(only)) continue;
  try {
    fn();
    console.log('  ok  ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL  ' + name + '\n      ' + (e && e.message));
  }
}
console.log(failed ? `\n${failed} of ${tests.length} failed` : `\nall ${tests.length} passed`);
process.exit(failed ? 1 : 0);
