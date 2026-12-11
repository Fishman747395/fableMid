// The abandoned town by the Tract (shared/atown.js, its houses shared/town-parts.js, its numbers config/atown.js),
// run in Node with no browser:  node tools/atown-test.js ["a part of a test's name"]
// Where it stands (by the Tract within the range, on level dry ground, off Тихий Брод, whose people and tasks are as
// they were), what it is (a main street off the Tract to a square with a dead fountain, two side streets, some
// fifteen ruins of two to four storeys, NO wall round it: a way in from every side), that it is played (a bot goes
// in at every door and up every house; a creature inside comes out of the door to her), that nobody lives in it, and
// its hunt (the land's kinds three levels over the land's, every third a seasoned one, one boss kept to the town,
// no pack on the Tract). The same map from the same seed. Nothing uses luck.
import assert from 'node:assert/strict';
import { ATOWN as A } from '../shared/config/atown.js';
import { HERO, TICK } from '../shared/config/core.js';
import { SPECIES } from '../shared/config/bestiary.js';
import { LANDS } from '../shared/config/worldgen.js';
import { NPCS } from '../shared/config/quests.js';
import { LEAD } from '../shared/config/dungeon.js';
import { isFree } from '../shared/map.js';
import { levelIn } from '../shared/progress.js';
import { levelsOf } from '../shared/island-packs.js';
import { buildIsland } from '../shared/island.js';
import { Sim } from '../shared/sim.js';
import { npcAt, thingAt } from '../shared/quest-places.js';
import { frameOf, doorOf, roofed, leastLen } from '../shared/town-parts.js';
import { toMap, toFrame, isBoss } from '../shared/atown.js';

const houseAt = (W, x, z) => W.atown.houses.find(h => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1) || null;
import { W, test, run, alone, stand, input, until, flat, beast } from './lib/isle.js';
import { wayOver, follow, wayUp } from './lib/town-bot.js';

const T = W.atown, road = W.roads.find(r => r.id === A.road);
const at = (a, b) => {
  const [x, z] = toMap(T, a, b);
  return { x, z };
};
const mine = W.packs.filter(p => p.layer === 'atown');
/** A game with the town's packs alone: no street life, no other pack, no invasions. */
const townGame = () => {
  const sim = new Sim(W);
  sim.life = Infinity;
  sim.raid.next = Infinity;
  sim.monsters.packs = sim.monsters.packs.filter(p => p.layer === 'atown');
  return sim;
};
// where a person of a task stands, or null on a map that has not her place
const spot = key => {
  try {
    return npcAt(W, key);
  } catch {
    return null;
  }
};
// m from a place to the Tract's middle line
const toRoad = (x, z) => {
  const n = W.roadNear(x, z, 200);
  return n && n.road === road ? n.d : Infinity;
};

test('the town stands by the Tract within the range, on its side, on level dry ground, its junction on the road', () => {
  assert.ok(T, 'no room was found for the town');
  assert.ok(T.at >= 400 && T.at <= 1300 && T.at === A.find.at, `the town is ${T.at} m along the Tract`);
  assert.equal(T.side, A.find.side);
  assert.ok(toRoad(T.j.x, T.j.z) < 0.5, 'its junction is not on the Tract');
  const mid = at(0, A.find.mid);
  assert.ok(flat(mid, T) < 1.5, 'its middle is not where its frame says');
  // (its ground: level at the Tract's own height, dry; near the road the road's own banks are the land)
  let worst = 0;
  for (let a = -T.r; a <= T.r; a += 6)
    for (let b = -T.r; b <= T.r; b += 6) {
      if (a * a + b * b > (T.r - 8) ** 2) continue;
      const x = T.x + a, z = T.z + b;
      assert.ok(W.waterAt(x, z) < T.y && !W.seaAt(x, z), `water in the town at ${Math.round(a)}, ${Math.round(b)}`);
      if (toRoad(x, z) > road.w / 2 + 6) worst = Math.max(worst, Math.abs(W.groundAt(x, z) - T.y));
    }
  assert.ok(worst < 0.3, `the town's ground is ${worst.toFixed(2)} m off its level`);
  console.log(`      the town: ${T.x}, ${T.z}, ${T.at} m along the Tract from the harbour, on its ${T.side > 0 ? 'right' : 'left'} going to Город Надежды; its level ${T.y} m; ${T.houses.length} houses, ${T.parts.length} boxes`);
});

test('Тихий Брод is as it was: its lot off the town, its houses, its innkeeper and its tasks\' places', () => {
  const ford = W.sites.find(s => s.key === 'ford');
  assert.ok(ford && ford.houses.length >= 2, 'Тихий Брод has no houses');
  assert.ok(flat(ford, T) > T.r + ford.r + 30, `the town is ${Math.round(flat(ford, T))} m from Тихий Брод's middle`);
  assert.equal(NPCS.innkeeper.at, 'ford');
  const inn = npcAt(W, 'innkeeper');
  assert.ok(inn && flat(inn, ford) < ford.r + 20, 'the innkeeper does not stand in Тихий Брод');
  assert.ok(flat(inn, T) > T.r + 20, 'the innkeeper stands in the abandoned town');
  // (the old castle of its task «banner» stands where it stood, off the town)
  const castle = thingAt(W, 'kit:castle@ford');
  assert.ok(castle && flat(castle, T) > T.r + 20, `the castle of Тихий Брод's task is ${castle ? Math.round(flat(castle, T)) + ' m from the town\'s middle' : 'not on the map'}`);
});

test('its plan: some fifteen ruins of two to four storeys, clear of the Tract and of each other; the streets and the square are open; a dead fountain in the square', () => {
  assert.ok(T.houses.length >= 15, `${T.houses.length} houses`);
  assert.equal(T.houses.length, A.houses.length, 'a house of the plan was left out');
  T.houses.forEach((h, i) => {
    assert.ok(h.n >= 2 && h.n <= 4, `house ${i} has ${h.n} storeys`);
    const F = frameOf(h);
    assert.ok(F.L >= leastLen(), `house ${i} is too short for its stairs`);
    for (const [x, z] of [[h.x0, h.z0], [h.x1, h.z0], [h.x0, h.z1], [h.x1, h.z1]]) assert.ok(toRoad(x, z) > road.w / 2 + A.clear - 0.01, `house ${i} stands ${(toRoad(x, z) - road.w / 2).toFixed(1)} m from the Tract's edge`);
    for (const o of T.houses.slice(0, i)) assert.ok(h.x0 >= o.x1 + 1 || h.x1 <= o.x0 - 1 || h.z0 >= o.z1 + 1 || h.z1 <= o.z0 - 1, `houses ${i} and ${T.houses.indexOf(o)} overlap`);
  });
  assert.ok(T.houses.some(h => h.kind === 'ruin') && T.houses.some(h => h.kind === 'shell'), 'no ruin or no roofed house');
  // (the streets' middle lanes and the square: no wall on them, but the fountain's)
  const M = A.main, Q = A.square, S = A.side, F = A.fountain, free = (a, b) => isFree(W, at(a, b).x, at(a, b).z, HERO.r, T.y);
  for (let b = road.w / 2 + 1; b < M.to; b += 2) if (Math.abs(b - Q.b) > F.r + 1) assert.ok(free(0, b), `the main street is blocked ${b} m off the Tract`);
  for (let a = -S.to + 1; a < S.to; a += 2) if (Math.abs(a) > F.r + 1) assert.ok(free(a, Q.b), `a side street is blocked at ${a} m`);
  for (let a = -Q.side / 2 + 2; a < Q.side / 2; a += 3) for (const b of [Q.b - Q.side / 2 + 2, Q.b + Q.side / 2 - 2]) assert.ok(free(a, b), `the square is blocked at ${a}, ${b}`);
  assert.ok(!free(0, Q.b), 'no fountain in the square\'s middle');
  assert.equal(T.props.filter(p => p.kind === 'fountain').length, 1);
  assert.equal(T.props.filter(p => p.kind === 'tower').length, 1, 'no fallen water tower');
  assert.ok(T.props.filter(p => p.kind === 'car').length >= 4, 'few burnt-out cars');
  assert.ok(T.props.filter(p => p.kind === 'rubble').length >= 20, 'little rubble');
  assert.ok(T.props.some(p => p.kind === 'keepout') && T.props.some(p => p.kind === 'name'), 'no signs');
  assert.equal(T.sign, 'BROD');
});

test('no wall round it: from the fields on every side a way leads to the square, hardly longer than the straight line; a car\'s width is free along the main street', () => {
  const sq = at(-A.square.side / 2 + 3, A.square.b - A.square.side / 2 + 3), R = T.r + 14;
  const from = { 'the Tract': at(0, -3), 'the fields behind': at(6, A.find.mid + R), 'the Hope side': at(R, A.find.mid), 'the harbour side': at(-R, A.find.mid), 'the far corner': at(R * 0.7, A.find.mid + R * 0.7), 'the near corner': at(-R * 0.7, A.find.mid + R * 0.7) };
  let open = 0;
  const said = [];
  for (const [name, p] of Object.entries(from)) {
    const way = wayOver(W, p, sq, 1, 30);
    if (!way) continue;
    let len = 0;
    for (let i = 1; i < way.length; i++) len += flat(way[i], way[i - 1]);
    said.push(`${name} ${Math.round(len)} m (straight ${Math.round(flat(p, sq))})`);
    if (len < flat(p, sq) * 1.35 + 6) open++;
  }
  console.log('      ways to the square: ' + said.join('; '));
  assert.ok(open >= 5, `only ${open} of ${Object.keys(from).length} sides are open`);
  // (a car: 1.2 m each side of the main street's middle is free from the Tract to the square)
  for (let b = road.w / 2; b < A.square.b - A.fountain.r - 3; b += 1.5) for (const a of [-1.2, 0, 1.2]) assert.ok(isFree(W, at(a, b).x, at(a, b).z, 1, T.y), `no room for a car on the main street ${b} m in`);
});

test('every house is entered: a way leads from the square to inside each door; a bot goes in at the door of every house and up every flight to its top', () => {
  const sq = at(-A.square.side / 2 + 3, A.square.b - A.square.side / 2 + 3);
  let floors = 0;
  T.houses.forEach((h, i) => {
    for (const d of frameOf(h).doors) {
      const [[ix, iz]] = doorOf(h, d, 1.6);
      assert.equal(houseAt(W, ix, iz), h, `house ${i}: its door's inside is not inside it`);
      assert.ok(wayOver(W, sq, { x: ix, z: iz }, 0.5, 30), `house ${i} (${h.kind}): no way from the square in at its door`);
    }
    const sim = alone(), up = wayUp(h);
    stand(sim, up.pts[0].x, up.pts[0].z);
    const r = follow(sim, up.pts, { near: 0.5, run: false });
    assert.ok(r.ok, `house ${i} (${h.kind}, ${h.n} storeys): stuck at ${r.at.x.toFixed(1)}, ${r.at.z.toFixed(1)}, ${(r.at.y - T.y).toFixed(1)} m up`);
    assert.ok(Math.abs(sim.hero.y - (T.y + up.y)) < 0.1, `house ${i}: she is ${(sim.hero.y - T.y).toFixed(2)} m up, not on its top (${up.y} m)`);
    floors += roofed(h) ? h.n : h.n - 1;
  });
  console.log(`      ${T.houses.length} houses entered and climbed, ${floors} floors and roofs over the ground reached`);
});

test('a wall stops her: she runs into a house\'s wall and stays outside', () => {
  const h = T.houses.find(q => q.along === 'x'), F = frameOf(h), side = F.front ? -1 : 1, zb = F.front ? h.z0 : h.z1; // (its back wall: no door in its first bays)
  const sim = alone();
  stand(sim, h.x0 + 1.2, zb + side * 5, side > 0 ? Math.PI : 0);
  for (let t = 0; t < 3; t += TICK) sim.step(input({ mz: -side, run: true }));
  assert.ok(!houseAt(W, sim.hero.x, sim.hero.z), 'she ran through a wall');
});

test('nobody lives in it: no place of the map, no person of a task, no house of the living in its round; no thing or tree of the land inside its houses', () => {
  for (const s of W.sites) assert.ok(flat(s, T) > T.r + s.r, `${s.name} is in the town`);
  for (const [key, n] of Object.entries(NPCS)) {
    const p = spot(key);
    if (p) assert.ok(flat(p, T) > T.r, `${key} (${n.at}) stands in the abandoned town`);
  }
  // (what the land had there stays, a cart's camp by the road among it; none of it in a house or on a street's lane)
  for (const k of W.kits.list.filter(q => flat(q, T) < T.r)) {
    assert.ok(!houseAt(W, k.x, k.z), `a ${k.kind} of the land's stands inside a house`);
    assert.ok(!['house', 'cottage', 'farmhouse', 'tent', 'well'].includes(k.kind), `a ${k.kind}, a thing of the living, stands in the town`);
  }
  if (W.hopeTown) assert.ok(flat(W.hopeTown, T) > T.r + W.hopeTown.r, 'Город Надежды is in the town');
  // (no tree of the map inside a house)
  for (const h of T.houses) for (let ix = Math.floor(h.x0 / 64); ix <= Math.floor(h.x1 / 64); ix++) for (let iz = Math.floor(h.z0 / 64); iz <= Math.floor(h.z1 / 64); iz++) for (const t of W.trees.cell(ix, iz).trees) assert.ok(!houseAt(W, t.x, t.z), 'a tree stands inside a house');
  const sim = alone();
  assert.ok(!sim.peds || !sim.peds.list || sim.peds.list.length === 0, 'people walk the island');
});

test('the hunt: the land\'s own kinds three levels over the land\'s, three to a pack; in the streets and inside the walled houses; none of the land\'s packs in its round; none on the Tract', () => {
  assert.ok(mine.length >= 12, `${mine.length} packs`);
  const G = W.island, n = G.g.n, cell = v => Math.max(0, Math.min(n - 1, Math.round((v + G.g.half) / G.g.cell))), land = G.land[cell(T.x) + cell(T.z) * n], L = LANDS[land], levelOf = levelsOf(W, G);
  const kinds = L.kinds.filter(([, where]) => !where).map(k => k[0]), boss = mine.filter(p => p.chief);
  assert.equal(boss.length, 1, 'not one boss');
  for (const p of mine) {
    assert.ok(kinds.includes(p.kind), `a ${p.kind} is no kind of ${L.key}`);
    const lv = levelIn(SPECIES[p.kind].tier, levelOf(land, T.x, T.z, SPECIES[p.kind].tier) + (p.chief ? A.boss.up : A.up));
    assert.equal(p.lv, lv, `a ${p.kind} of level ${p.lv}, not ${lv}`);
    assert.equal(p.tier, SPECIES[p.kind].tier, 'a pack of another tier than its kind\'s: her level\'s gate is by the tier');
    if (!p.chief) assert.ok(p.size >= 2 && p.size <= 5 && p.lead === true, 'a pack with no seasoned one first'); // (three; a pack that took a land's pack's place in the list keeps that one's size)
    assert.ok(isFree(W, p.x, p.z, 1, T.y), 'a pack\'s home is in a wall');
    const d = toRoad(p.x, p.z);
    assert.ok(d >= (p.house === undefined ? A.tract : A.room), `a pack ${d.toFixed(1)} m from the Tract's middle`);
    if (p.house !== undefined) assert.equal(houseAt(W, p.x, p.z), T.houses[p.house], 'a pack of a house is not inside it');
    assert.ok(p.keep && p.keep.leash <= 40, 'a pack with no leash');
  }
  const walled = T.houses.filter(h => h.kind !== 'frame' && toFrame(T, (h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2)[1] > 0).length, inside = mine.filter(p => p.house !== undefined).length;
  assert.equal(inside, walled, `${inside} packs inside ${walled} walled houses on the town's side of the Tract`);
  assert.equal(W.packs.filter(p => p.layer !== 'atown' && flat(p, T) < T.r).length, 0, 'a pack of the land\'s stands in the town');
  const base = levelOf(land, T.x, T.z, SPECIES[kinds[0]].tier);
  console.log(`      ${mine.length} packs (${inside} inside, ${mine.length - inside - 1} in the streets, the boss): ${kinds.join(', ')} of ${L.key}, the land's level there ${base}, theirs ${[...new Set(mine.filter(p => !p.chief).map(p => p.lv))].join('/')}, the boss ${boss[0].kind} ${boss[0].lv}`);
});

test('in a game: every third creature of the town is a seasoned one, one is the boss (a warden, named); none of a tier her level has not opened is seen', () => {
  const sim = townGame();
  const sq = at(0, A.square.b - 8);
  stand(sim, sq.x, sq.z);
  sim.hero.hp = sim.hero.max = 1e9;
  for (let t = 0; t < 1; t += TICK) sim.step(input({}));
  const all = sim.monsters.packs.filter(p => p.layer === 'atown').flatMap(p => p.members);
  assert.ok(all.length >= 30, `only ${all.length} creatures of the town live while she stands on its square`);
  const lead = all.filter(m => m.grade === LEAD), boss = all.filter(m => m.grade === A.boss.grade);
  assert.equal(boss.length, 1, `${boss.length} bosses`);
  assert.ok(Math.abs(lead.length / (all.length - 1) - 1 / 3) < 0.04, `${lead.length} seasoned of ${all.length - 1}`);
  assert.ok(isBoss(W, boss[0]) && W.bossName(boss[0]) === A.boss.name, 'the boss has no name');
  assert.ok(boss[0].max > 8 * Math.max(...all.filter(m => !m.grade).map(m => m.max)), 'the boss is hardly stronger than a common one');
  console.log(`      ${all.length} creatures: ${lead.length} seasoned, the boss ${boss[0].kind} of level ${boss[0].lv} with ${boss[0].max} health (a common one ${all.find(m => !m.grade).max}, a seasoned one ${lead[0].max})`);
});

test('the boss keeps to the town: it comes at her on the square, and as she runs off down the Tract it turns back; no creature of the town is on the carriageway after', () => {
  const sim = townGame(), near = at(A.boss.at[0] - 6, A.boss.at[1] - 6);
  stand(sim, near.x, near.z);
  sim.hero.hp = sim.hero.max = 1e9;
  const all = () => sim.monsters.packs.flatMap(p => p.members), boss = () => all().find(m => isBoss(W, m) && !m.dead);
  assert.ok(until(sim, 12, () => boss() && boss().foe !== null), 'the boss did not go for her');
  // (she runs to the Tract and 80 m along it)
  const out = [at(0, A.square.b - A.fountain.r - 4), at(0, 2), at(40, 0), at(80, 0)];
  let far = 0, onRoad = 0;
  for (const p of out) {
    for (let t = 0; t < 30 && flat(sim.hero, p) > 1; t += TICK) {
      sim.step(input({ mx: p.x - sim.hero.x, mz: p.z - sim.hero.z, run: true, aim: Math.atan2(p.x - sim.hero.x, p.z - sim.hero.z) }));
      const b = boss();
      if (b) far = Math.max(far, flat(b, T.boss));
    }
  }
  for (let t = 0; t < 25; t += TICK) {
    sim.step(input({}));
    const b = boss();
    if (b) far = Math.max(far, flat(b, T.boss));
  }
  assert.ok(far <= A.boss.leash + 12, `the boss went ${far.toFixed(1)} m from its place (its leash ${A.boss.leash})`);
  const b = boss();
  assert.ok(b && flat(b, T.boss) < A.boss.leash, 'the boss did not come back');
  for (const m of all()) if (!m.dead && toRoad(m.x, m.z) < road.w / 2) onRoad++;
  assert.equal(onRoad, 0, `${onRoad} creatures of the town stand on the Tract`);
  console.log(`      the boss went ${far.toFixed(1)} m from its place at most and came back`);
});

test('a creature inside a house comes out of its door to her in the street', () => {
  for (const p of mine.filter(q => q.house !== undefined)) {
    const h = T.houses[p.house], [, [ox, oz]] = doorOf(h, frameOf(h).doors[0], 6);
    const sim = alone();
    stand(sim, ox, oz);
    sim.hero.hp = sim.hero.max = 1e9;
    const m = beast(sim, p.kind, p.x, p.z);
    m.foe = 'hero';
    assert.ok(until(sim, 20, () => flat(m, sim.hero) < m.r + HERO.r + 1.5), `a ${p.kind} in house ${p.house} did not come out to her: it is at ${m.x.toFixed(1)}, ${m.z.toFixed(1)}`);
  }
});

test('the same seed, the same town: its place, its houses, its boxes and its packs', () => {
  const V = buildIsland(), print = w => JSON.stringify([w.atown, w.packs.filter(p => p.layer === 'atown')]);
  assert.equal(print(V), print(W));
});

run();
