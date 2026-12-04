// The chests of the island, run in Node with no browser:  node tools/chests-test.js ["a part of a test's name"]
// (shared/chests.js, config/chests.js; the room's end: server/room.js unlock, the page's: client/link.js.)
// Where they lie (never in a wall, in water, on a road), the same from the same seed, one alive a square; she opens
// one once, with F; it comes back elsewhere after its wait; what is in it follows the config's shares over many
// openings; online two players open the same chest, each for herself, and the room refuses a second and a far one.
// No luck: every number is the seed's.
import assert from 'node:assert/strict';
import { TICK, NET } from '../shared/config/core.js';
import { CHESTS } from '../shared/config/chests.js';
import { DROPS, TIERS, SLOTS } from '../shared/config/bestiary.js';
import { LANDS } from '../shared/config/worldgen.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { buildIsland } from '../shared/island.js';
import { isFree, floorAt, startOf } from '../shared/map.js';
import { spotsOf, chestAt, chestOf, keyAt, Pool, give } from '../shared/chests.js';
import { packInput, PROTOCOL } from '../shared/protocol.js';
import { Room } from '../server/room.js';
import { Link } from '../client/link.js';
import { W, test, input, play, alone, stand, run } from './lib/isle.js';

const C = CHESTS, S = startOf(W);
// the squares round the start, `n` each way (a square's number: chests.js keyAt)
const round = n => {
  const out = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) out.push(keyAt(S.x + i * C.cell, S.z + j * C.cell));
  return out;
};
const NEAR = round(5), wet = (x, z) => W.seaAt(x, z) || W.waterAt(x, z) > W.groundAt(x, z);
// the first chest by the start that lies on level open ground (she can be stood by it), and its square
const FIRST = NEAR.map(k => chestAt(W, k, 0)).filter(Boolean).sort((a, b) => Math.hypot(a.x - S.x, a.z - S.z) - Math.hypot(b.x - S.x, b.z - S.z))[0];
/** A game alone, as the page's (the drops on the ground, her level counts), her by a chest. */
function by(c, off = 1.2) {
  const sim = alone();
  sim.drops.on = sim.levels = true;
  stand(sim, c.x + Math.sin(c.yaw) * off, c.z + Math.cos(c.yaw) * off);
  play(sim, 1); // (the chests near her are looked up)
  return sim;
}
const chestEvents = sim => sim.events.filter(e => e.kind === 'chest');

test('a chest\'s place is dry open ground off the roads, the stops and the places, not in a wall, not on a steep slope', () => {
  let n = 0;
  for (const key of NEAR)
    for (const s of spotsOf(W, key)) {
      n++;
      const at = `${s.by} ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`;
      assert.equal(keyAt(s.x, s.z), key, `${at}: not in its square`);
      assert.ok(!wet(s.x, s.z), `${at}: in water`);
      assert.ok(W.roadClear(s.x, s.z, C.spot.road), `${at}: by a road`);
      assert.ok(isFree(W, s.x, s.z, C.r, s.y), `${at}: in a wall`);
      assert.ok(s.by === 'town' || W.placeBy(s.x, s.z) >= C.spot.stop, `${at}: in a place of the plan`); // (but the town's, in its houses: tools/town-test.js)
      assert.ok(W.stops.every(p => Math.hypot(p.x - s.x, p.z - s.z) >= p.r + C.spot.stop), `${at}: in a stop's yard`);
      assert.ok(W.slopeAt(s.x, s.z).s <= C.spot.slope, `${at}: on a slope of ${W.slopeAt(s.x, s.z).s.toFixed(2)}`);
      assert.ok(Math.abs(s.y - floorAt(W, s.x, s.z, s.y)) < 0.01, `${at}: not on the ground`);
      assert.ok(Math.hypot(s.x - S.x, s.z - S.z) >= C.spot.start, `${at}: at the start`);
      assert.ok(s.lv >= 1 && TIERS.includes(s.tier), `${at}: no level`);
    }
  assert.ok(n > 200, `only ${n} places in the ${NEAR.length} squares round the start`);
  for (const key of NEAR) {
    const l = spotsOf(W, key);
    assert.ok(l.length <= C.pool, 'a square has more places than its pool');
    for (const a of l) for (const b of l) assert.ok(a === b || Math.hypot(a.x - b.x, a.z - b.z) >= C.spot.apart, 'two places of a square lie side by side');
  }
});

test('most places are hidden: by a rock, a ruin, a tree or the water; in the open only where a square has too few', () => {
  const all = NEAR.flatMap(k => spotsOf(W, k)), open = all.filter(s => s.by === 'open').length;
  assert.ok(open / all.length < 0.25, `${open} of ${all.length} places lie in the open`);
  for (const sort of ['rock', 'tree']) assert.ok(all.some(s => s.by === sort), `no place by a ${sort}`);
});

test('the same seed gives the same places and the same chests', () => {
  const W2 = buildIsland();
  for (const key of round(2)) {
    assert.deepEqual(spotsOf(W2, key), spotsOf(W, key), 'a square\'s places differ between two islands of one seed');
    for (const g of [0, 1, 7]) assert.deepEqual(chestAt(W2, key, g), chestAt(W, key, g));
  }
});

test('one chest is alive a square of open land: the density is the config\'s', () => {
  const pool = new Pool(W);
  let land = 0, have = 0;
  for (const key of NEAR) {
    const x = (Math.floor(key / 128) - 64 + 0.5) * C.cell, z = ((key % 128) - 64 + 0.5) * C.cell;
    if (wet(x, z)) continue;
    land++;
    if (pool.chest(key)) have++;
  }
  assert.ok(have / land > 0.9, `${have} of ${land} land squares round the start have a chest`);
  // (round a place: every chest within sight, each of another square)
  // (round Город Надежды, inland: half of the same ring round the quay she begins on is sea)
  const H = W.cities.hope, seen = pool.near(H.x, H.z, 400, 0), keys = new Set(seen.map(c => c.key));
  assert.equal(keys.size, seen.length, 'two chests alive in one square');
  const per = seen.length / (800 * 800 / (C.cell * C.cell));
  assert.ok(per > 0.6 && per <= 1.3, `${per.toFixed(2)} chests a square of ${C.cell} m round Город Надежды`);
});

test('a chest\'s rarity follows its land\'s shares', () => {
  const n = [0, 0, 0, 0];
  let all = 0;
  // (the lands of tier D are the south coast: the squares from 2.5 km south of the middle on)
  for (let ix = -40; ix < 40; ix++)
    for (let iz = 10; iz < 40; iz++) {
      // (a square's chest and the fifteen that come after it: the south coast is a hundred squares, a share wants a thousand chests)
      for (let gen = 0; gen < 16; gen++) {
        const c = chestAt(W, (ix + 64) * 128 + iz + 64, gen);
        if (c && c.tier === 'D') (n[c.rare]++, all++);
      }
    }
  assert.ok(all > 1000, `only ${all} chests in the lands of tier D`);
  C.rare[0].forEach((share, r) => assert.ok(Math.abs(n[r] / all - share) < 0.03, `rarity ${r}: ${(n[r] / all).toFixed(3)} of the chests, the config says ${share}`));
  for (const row of [...C.rare, ...C.colors]) assert.ok(Math.abs(row.reduce((a, b) => a + b, 0) - 1) < 1e-9, 'a row of shares does not sum to 1');
});

test('F by a chest opens it, once: what was in it is hers and told, and the chest is there for her no more', () => {
  const sim = by(FIRST);
  assert.equal(sim.chests.near(), sim.chests.list.find(c => c.id === FIRST.id), 'the chest by her is not the one F would open');
  const xp = sim.hero.xp, lvl = sim.hero.lvl;
  play(sim, 1, input({ use: true }));
  const e = chestEvents(sim);
  assert.equal(e.length, 1, 'the opening was not told');
  assert.ok(e[0].id === FIRST.id && e[0].rare === FIRST.rare && e[0].x === FIRST.x && e[0].got.length >= 1, 'the opening\'s word is not the chest\'s');
  assert.ok(e[0].got.some(g => g.what === 'xp' && g.v > 0) && (sim.hero.xp > xp || sim.hero.lvl > lvl), 'the chest gave no experience');
  const things = e[0].got.filter(g => g.what === 'item').length, cubes = e[0].got.filter(g => g.what === 'cube').length;
  assert.equal(sim.loot.worn.filter(Boolean).length + sim.loot.bag.length, things, 'the things told are not the things she has');
  assert.equal(sim.loot.enchant.cubes.reduce((a, b) => a + b, 0), cubes, 'the cubes told are not the cubes she has');
  assert.ok(!sim.hero.inCar, 'F by a chest took a car');
  assert.ok(!sim.chests.near() && !sim.chests.list.some(c => c.key === FIRST.key), 'the opened chest is still there for her');
  play(sim, 40, input({ use: true }));
  assert.equal(chestEvents(sim).length, 1, 'the chest opened twice');
});

test('F from too far, from a car, or fallen opens nothing', () => {
  const far = by(FIRST, C.reach + 0.5);
  play(far, 1, input({ use: true }));
  assert.equal(chestEvents(far).length, 0, 'a chest opened from out of reach');
  const dead = by(FIRST);
  dead.hero.dead = 5;
  assert.equal(dead.chests.near(), null, 'a fallen heroine has a chest to open');
  const high = by(FIRST);
  high.hero.y += C.up + 1;
  assert.equal(high.chests.near(), null, 'a chest is reached from metres over it');
});

test('an opened chest comes back after its wait, in another place of its square', () => {
  const sim = by(FIRST);
  play(sim, 1, input({ use: true }));
  const m = sim.chests.pool.moved[FIRST.key], wait = (m.at - sim.tick) * TICK;
  assert.ok(wait >= C.wait[0] - 1 && wait <= C.wait[1] + 1, `the chest comes back after ${wait.toFixed(0)} s`);
  sim.tick = m.at - 90; // (the wait is the Sim's steps: no clock; a second on it is still half a second short of its time)
  play(sim, 1);
  assert.ok(!sim.chests.list.some(c => c.key === FIRST.key), 'the chest is back before its time');
  play(sim, 3);
  const next = sim.chests.pool.chest(FIRST.key);
  assert.ok(next && next.g === 1 && next.id !== FIRST.id, 'the square\'s next chest did not come');
  assert.ok(spotsOf(W, FIRST.key).length < 2 || Math.hypot(next.x - FIRST.x, next.z - FIRST.z) >= C.spot.apart, 'the chest came back where it was');
  assert.deepEqual(next, chestAt(W, FIRST.key, 1), 'the next chest is not the seed\'s');
  stand(sim, next.x + 1, next.z);
  play(sim, C.look);
  assert.ok(sim.chests.list.some(c => c.id === next.id), 'the new chest is not there for her');
  play(sim, 1, input({ use: true }));
  assert.equal(chestEvents(sim).length, 2, 'the new chest does not open');
});

test('what is in a chest follows the config over many openings, by the chest\'s own stream', () => {
  const N = 3000;
  for (let rare = 0; rare < 4; rare++) {
    const c = { ...FIRST, rare }, colors = [0, 0, 0, 0, 0];
    let things = 0, cubes = 0, cards = 0;
    const sim = alone();
    sim.drops.on = true;
    sim.tell = () => {};
    for (let who = 1; who <= N; who++) {
      sim.loot.bag.length = 0; // (her bag emptied: every thing of every chest is taken)
      for (const g of give(sim, c, who)) {
        if (g.what === 'item') (things++, colors[g.tier - 1]++);
        else if (g.what === 'cube') cubes++;
        else if (g.what === 'card') cards++;
      }
    }
    assert.ok(Math.abs(things / N - C.things[rare]) < 0.05, `rarity ${rare}: ${(things / N).toFixed(2)} things a chest, the config says ${C.things[rare]}`);
    assert.ok(Math.abs(cubes / N - C.cubes[rare]) < 0.05, `rarity ${rare}: ${(cubes / N).toFixed(2)} cubes a chest, the config says ${C.cubes[rare]}`);
    assert.ok(Math.abs(cards / N - C.card[rare]) < 0.03, `rarity ${rare}: a card in ${(cards / N).toFixed(3)} of the chests, the config says ${C.card[rare]}`);
    C.colors[rare].forEach((share, t) => assert.ok(Math.abs(colors[t] / things - share) < 0.04, `rarity ${rare}: colour ${t + 1} is ${(colors[t] / things).toFixed(3)} of the things, the config says ${share}`));
  }
  // the same chest for the same one: the same; and no other luck of her game is taken for it
  const a = alone(), b = alone();
  a.drops.on = b.drops.on = true;
  const before = [b.loot.random(), b.random()], same = alone();
  assert.deepEqual(give(a, FIRST, 5), give(b, FIRST, 5), 'one chest gave one player two different things');
  give(same, FIRST, 5);
  assert.deepEqual([same.loot.random(), same.random()], before, 'a chest took luck from another stream');
});

test('a thing of a chest is of its land\'s level; her bag full, it lies on the ground by the chest', () => {
  const sim = by(FIRST), c = { ...FIRST, rare: 3 };
  for (let slot = 0; slot < SLOTS.length; slot++) sim.loot.pick({ slot, tier: 1, lv: 1, v: 1, af: [] }); // (every slot worn: the next go into her bag)
  for (let i = 0; i < DROPS.bag; i++) sim.loot.pick({ slot: 0, tier: 1, lv: 1, v: 1, af: [] });
  assert.equal(sim.loot.bag.length, DROPS.bag);
  const got = give(sim, c, 1).filter(g => g.what === 'item');
  assert.ok(got.length >= 2 && sim.drops.list.length === got.length, `${got.length} things, ${sim.drops.list.length} on the ground`);
  assert.ok(sim.drops.list.every(d => d.item.lv === c.lv && Math.hypot(d.x - c.x, d.z - c.z) < 4), 'a thing of the chest is not of its level, or lies far from it');
  const L = LANDS.find(l => l.key === 'hope');
  assert.ok(FIRST.lv >= L.lv[0] && FIRST.lv <= L.lv[1], 'the first chest is not of the first land\'s levels');
});

// ---- online
const bare = () => {
  const room = new Room(W);
  room.herd.packs = [];
  return room;
};
const put = (h, c, off = 1.2, turn = 0) => Object.assign(h, { x: c.x + Math.sin(c.yaw + turn) * off, z: c.z + Math.cos(c.yaw + turn) * off, y: c.y, vx: 0, vz: 0, vy: 0, air: false, safe: 0 });
function roomOf(n) {
  const room = bare(), got = [];
  const ps = Array.from({ length: n }, (_, i) => ((got[i] = []), room.join(m => got[i].push(JSON.parse(JSON.stringify(m))))));
  return { room, ps, got };
}
const steps = (room, ps, n, keys = () => NO_INPUT) => {
  for (let i = 0; i < n; i++) (ps.forEach((p, j) => room.input(p, [packInput(p.seq + 1, keys(j, i))])), room.step());
};
const snaps = got => got.filter(m => m.t === 's'), newsOf = (got, kind) => snaps(got).flatMap(m => m.news).filter(e => e.kind === kind);

test('online two players open the same chest, each for herself; the room refuses a second opening', () => {
  const { room, ps, got } = roomOf(2), [a, b] = ps;
  put(a.sim.hero, FIRST);
  put(b.sim.hero, FIRST, 1.2, 1);
  steps(room, ps, 6);
  for (const g of got) assert.ok(snaps(g).some(m => m.ch && m.ch.includes(FIRST.id)), 'a player by a chest was not sent it');
  steps(room, ps, 6, (j, i) => input({ use: j === 0 && i === 0 }));
  assert.equal(newsOf(got[0], 'chest').length, 1, 'the first player\'s chest did not open');
  assert.ok(snaps(got[0]).some(m => m.chx && m.chx.includes(FIRST.id)), 'the one who opened it still has the chest');
  assert.ok(!snaps(got[1]).some(m => m.chx) && newsOf(got[1], 'chest').length === 0, 'the chest is gone for the other, or opened for her');
  assert.ok(room.chests.byId(FIRST.id), 'the chest is not there for the others');
  steps(room, ps, 6, (j, i) => input({ use: i === 0 })); // (both press F: the first again)
  assert.equal(newsOf(got[0], 'chest').length, 1, 'the room opened a chest twice for one player');
  const mine = newsOf(got[1], 'chest');
  assert.equal(mine.length, 1, 'the second player\'s chest did not open');
  assert.deepEqual(mine[0].got.filter(g => g.what !== 'xp'), give(by(FIRST), FIRST, b.who).filter(g => g.what !== 'xp'), 'her things are not her own roll: what the game alone gives her from it (things into her bag, cubes, a card)');
  for (const p of ps) assert.ok(p.sim.hero.xp > 0 || p.sim.hero.lvl > 1, 'a chest online gave no experience');
  assert.ok(!ps.some(p => p.sim.hero.inCar), 'F by a chest took a car');
});

test('online the room refuses a far opening, one from a car, and a chest that is not there', () => {
  const { room, ps, got } = roomOf(1), [p] = ps;
  put(p.sim.hero, FIRST, C.reach + C.slack + 0.5);
  steps(room, ps, 3);
  p.sim.chests.ask = FIRST.id; // (a page that lies: her game would not ask from here)
  steps(room, ps, 3);
  assert.equal(newsOf(got[0], 'chest').length, 0, 'the room opened a chest from out of reach');
  put(p.sim.hero, FIRST);
  for (const id of [FIRST.id + 1, -5, 1e12, NaN, FIRST.id + 0.5]) {
    p.sim.chests.ask = id;
    steps(room, ps, 2);
  }
  assert.equal(newsOf(got[0], 'chest').length, 0, 'the room opened a chest that is not there');
  p.sim.hero.inCar = true;
  p.sim.chests.ask = FIRST.id;
  assert.equal(room.unlock(p), false, 'the room opened a chest from a car');
  p.sim.hero.inCar = false;
  p.sim.chests.ask = FIRST.id;
  assert.equal(room.unlock(p), true, 'the room does not open a chest she stands by');
  assert.equal(p.sim.chests.ask, 0, 'the note was not cleared');
});

test('online a chest moves on after its wait for everybody; one who comes in again by her record opens none anew', () => {
  const room = bare(), got = [[], []];
  const a = room.join(m => got[0].push(JSON.parse(JSON.stringify(m))), () => {}, 'ab'.repeat(32));
  put(a.sim.hero, FIRST);
  steps(room, [a], 3, (j, i) => input({ use: i === 1 }));
  assert.equal(newsOf(got[0], 'chest').length, 1);
  room.leave(a.id);
  const again = room.join(m => got[1].push(JSON.parse(JSON.stringify(m))), () => {}, 'ab'.repeat(32));
  put(again.sim.hero, FIRST);
  steps(room, [again], 6, (j, i) => input({ use: i === 1 }));
  assert.equal(newsOf(got[1], 'chest').length, 0, 'coming in again opened the chest anew');
  assert.ok(!snaps(got[1]).some(m => m.ch && m.ch.includes(FIRST.id)), 'she was sent a chest she has opened');
  room.tick = room.chests.moved[FIRST.key].at - 1;
  steps(room, [again], 6);
  const next = room.chests.chest(FIRST.key);
  assert.ok(next.g === 1 && !room.chests.byId(FIRST.id), 'the chest did not move on');
});

test('the wire: a chest is sent once, as its number; what she wears when it changes; the bytes are few', () => {
  const { room, ps, got } = roomOf(1), [p] = ps;
  put(p.sim.hero, FIRST);
  steps(room, ps, 300, (j, i) => input({ use: i === 150 }));
  const S = snaps(got[0]), ch = S.filter(m => m.ch), chx = S.filter(m => m.chx);
  assert.ok(S.length >= 95, `${S.length} snapshots`);
  assert.equal(ch.length, 1, `the chests were sent in ${ch.length} snapshots`);
  assert.ok(ch[0].ch.every(Number.isSafeInteger) && ch[0].ch.length === new Set(room.chests.near(p.sim.hero.x, p.sim.hero.z, NET.sight, -1).map(c => c.id)).size, 'not every chest in her sight was sent, or more');
  assert.deepEqual(chx.map(m => m.chx), [[FIRST.id]], 'the opened chest was not taken from her page once');
  const bytes = S.reduce((n, m) => n + (m.ch ? JSON.stringify(m.ch).length + 6 : 0) + (m.chx ? JSON.stringify(m.chx).length + 7 : 0), 0);
  assert.ok(bytes < 120, `${bytes} bytes of chests in ${S.length} snapshots`);
  const worn = S.filter(m => m.me.worn), things = newsOf(got[0], 'chest')[0].got.filter(g => g.what === 'item').length;
  assert.ok(worn.length <= things, `what she wears was sent ${worn.length} times for ${things} things`);
  if (things) assert.deepEqual(worn.at(-1).me.worn, p.sim.loot.worn, 'what she wears is not what her page was sent');
  assert.ok(PROTOCOL >= 14, 'the chests are on the wire: the protocol\'s number must have grown');
});

test('the page: the room\'s chests are in her game by their numbers, her F is the room\'s to answer, her things come', () => {
  const room = bare(), up = [];
  const link = new Link(new Sim(W), s => up.push(s), () => room.tick * TICK * 1000);
  const p = room.join(m => link.take(JSON.stringify(m)));
  // (a rare chest by hand: a thing surely; its square's chest is the room's)
  put(p.sim.hero, FIRST);
  const frame = inp => {
    if (inp) link.step(inp);
    link.flush();
    for (const s of up.splice(0)) {
      const o = JSON.parse(s);
      if (o.t === 'i') room.input(p, o.k, o.at, o.c);
    }
    room.step();
  };
  for (let i = 0; i < 20; i++) frame(NO_INPUT);
  const G = link.sim;
  assert.ok(Math.hypot(G.hero.x - p.sim.hero.x, G.hero.z - p.sim.hero.z) < 0.01, 'the page has her elsewhere');
  assert.deepEqual(G.chests.list.find(c => c.id === FIRST.id), chestOf(W, FIRST.id), 'the page\'s chest is not the room\'s');
  assert.equal(G.chests.near() && G.chests.near().id, FIRST.id, 'the page has no chest for F');
  link.step(input({ use: true })); // (her page's own step: before the room has her key)
  assert.ok(!G.hero.inCar && G.chests.ask === FIRST.id, 'the page\'s F by a chest is not a note for the room');
  assert.equal(chestEvents(G).length, 0, 'the page opened the chest itself');
  assert.ok(G.chests.list.some(c => c.id === FIRST.id), 'the page took the chest away before the room said so');
  frame(null);
  for (let i = 0; i < 20; i++) frame(NO_INPUT);
  const e = chestEvents(G);
  assert.equal(e.length, 1, 'the room\'s opening was not told on the page');
  assert.ok(e[0].id === FIRST.id && e[0].got.length, 'the opening told is not the chest\'s');
  assert.ok(!G.chests.list.some(c => c.id === FIRST.id) && !G.chests.near(), 'the opened chest is still on the page');
  assert.deepEqual(JSON.parse(JSON.stringify(G.loot.worn)), JSON.parse(JSON.stringify(p.sim.loot.worn)), 'the page does not wear what the room gave her');
  assert.ok(Math.abs(G.loot.hpMax - p.sim.loot.hpMax) < 1e-9 && G.hero.lvl === p.sim.hero.lvl && G.hero.xp === p.sim.hero.xp, 'her health, level or experience differ between the page and the room');
});

run();
