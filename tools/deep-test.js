// The deep dungeons, «Подземелья», run in Node with no browser:  node tools/deep-test.js ["a part of a test's name"]
// The map (shared/deep-map.js; the list: config/deep.js): the same from the same seed; MID's six plans laid in a row,
// each dungeon's floor exactly MID's (decoded here on its own from shared/world/dungeon-data.js, MID's plans as MID has
// them), its rock all wall; their levels and kinds by the list; their seals held by their wardens, the chest's cage by
// the boss; their creatures asleep while nobody is in. Their doors on the big island (shared/map-ways.js deepWays): at
// the map's W.dunDoors, or stand-ins in a row by the start; a door lets in from its first level and leads to its
// dungeon's entrance, its way back to the door. A bot walks Казематы крепости by the keys through its first seal; a
// guest plays one online, in the deep map's own room. Nothing here uses luck.
import assert from 'node:assert/strict';
import { buildDeep, deepWay } from '../shared/deep-map.js';
import { buildNoob } from '../shared/noob-island.js';
import { loadMap, MAPS } from '../shared/island.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { DEEP, DEEP_MAP } from '../shared/config/deep.js';
import { DUNGEON, GRADES } from '../shared/config/dungeon.js';
import { MAP_WAYS } from '../shared/config/map-ways.js';
import { BANDS } from '../shared/config/progress.js';
import { TICK, HERO } from '../shared/config/core.js';
import { DUNGEON_PLANS } from '../shared/world/dungeon-data.js';
import { pickKind } from '../shared/world/dungeon.js';
import { beastOf } from '../shared/subs.js';
import { startOf, riseOf, isFree } from '../shared/map.js';
import { arrivalOf, wayName, deepWays } from '../shared/map-ways.js';
import { sealBit, titleOf } from '../shared/dungeons.js';
import { setClass } from '../shared/classes.js';
import { setLevel, killXp } from '../shared/progress.js';
import { rng } from '../shared/noise.js';
import { packInput } from '../shared/protocol.js';
import { Room } from '../server/room.js';
import { DeepBot } from './lib/deep-bot.js';

const T0 = performance.now(), W = buildDeep(), BUILT = performance.now() - T0, D = W.dungeons;
const tests = [], test = (name, fn) => tests.push({ name, fn });
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const input = over => ({ ...NO_INPUT, ...over });
const told = (sim, kind) => sim.events.filter(e => e.kind === kind);
const put = (sim, p, yaw = 0) => Object.assign(sim.hero, { x: p.x, z: p.z, y: sim.world.floorAt(p.x, p.z, 1e9), vx: 0, vz: 0, vy: 0, air: false, yaw, inCar: false });
const steps = (sim, s, inp = NO_INPUT) => {
  for (let i = 0; i < Math.round(s / TICK); i++) sim.step(inp);
};
const cellMid = (d, c) => ({ x: d.x0 + ((c % d.w) + 0.5) * d.cell, z: d.z0 + (Math.floor(c / d.w) + 0.5) * d.cell });
/** A game alone in the deep map as the page makes it: her level counts; an archer. */
function begun(lvl, at = W.start) {
  const sim = new Sim(W);
  sim.levels = true;
  sim.drops.on = true;
  setClass(sim, 'archer');
  setLevel(sim, lvl);
  put(sim, at, at.yaw || 0);
  sim.step(NO_INPUT);
  sim.hero.hp = sim.loot.hpMax;
  return sim;
}
/** Fells every creature of a den's packs that pass `test`, as blows do (each blow through the game's damage). */
const fell = (sim, d, test) => {
  for (const p of sim.monsters.dens[d.i].packs || []) for (const m of p.members) for (let k = 0; k < 80 && !m.dead && test(p); k++) sim.monsters.damage(m, m.max, 'hero', false, 'heavy');
};
// MID's plan decoded here on its own (runs of rock and floor, rock first, base 36), mirrored for the throne
function midFloor(cfg) {
  const P = DUNGEON_PLANS[cfg.plan], f = new Uint8Array(P.w * P.h);
  let at = 0, on = 0;
  for (const run of P.g.split(',')) {
    const n = parseInt(run, 36);
    if (on) for (let k = at; k < at + n; k++) f[k] = 1;
    at += n;
    on = 1 - on;
  }
  if (!cfg.mirror) return f;
  const g = new Uint8Array(f.length);
  for (let j = 0; j < P.h; j++) for (let i = 0; i < P.w; i++) g[j * P.w + (P.w - 1 - i)] = f[j * P.w + i];
  return g;
}

test('the map is the same from the same seed; it is a map of the game by its name, fetched only for it; built in seconds', async () => {
  const print = M => JSON.stringify([M.dungeons.map(d => [d.id, d.x0, d.z0, d.w, d.h, d.walls.length, [...d.seal].reduce((a, v, k) => (a + v * (k % 9973)) % 1000003, 0), d.spots.map(s => [s.kind, s.sub, s.x, s.z, s.lv, s.n, s.grade]), d.chest]), M.start, M.portals.map(p => [p.id, p.key, p.x, p.z, p.to]), M.solids.boxes.length]);
  assert.equal(print(buildDeep()), print(W));
  assert.ok(MAPS.includes('deep') && MAPS[0] === 'island');
  const named = await loadMap('deep');
  assert.ok(named.deep && named.island && print(named) === print(W));
  assert.ok(BUILT < 8000, `the map took ${(BUILT / 1000).toFixed(1)} s to build`);
  console.log(`       built in ${(BUILT / 1000).toFixed(1)} s: ${D.length} dungeons, ${W.solids.boxes.length} boxes of rock, ${D.reduce((a, d) => a + d.spots.length, 0)} places of creatures`);
});

test('MID\'s six plans in a row, in the list\'s order, apart, inside the map; each dungeon\'s floor is MID\'s plan cell for cell, its rock all wall, its floor free and flat, a ceiling over it', () => {
  assert.deepEqual(D.map(d => d.id), DEEP.map(c => c.key));
  D.forEach((d, i) => {
    const cfg = DEEP[i], P = DUNGEON_PLANS[cfg.plan], f = midFloor(cfg);
    assert.ok(d.name === cfg.name && d.lv === cfg.lv && d.own && d.w === P.w && d.h === P.h && Math.abs(d.x1 - d.x0 - P.w * DUNGEON.cell) < 1e-6, `${d.id}: not its plan`);
    if (i) assert.ok(Math.abs(d.x0 - D[i - 1].x1 - DEEP_MAP.gap) < 1e-6, `${d.id}: not ${DEEP_MAP.gap} m past the one before`);
    assert.ok(d.x0 > -W.edge && d.x1 < W.edge && d.z0 > -W.edge && d.z1 < W.edge, `${d.id} is not inside the map`);
    let floor = 0;
    for (let c = 0; c < f.length; c++) {
      assert.equal(d.floor[c], f[c], `${d.id}: cell ${c % d.w}, ${Math.floor(c / d.w)} is not as MID's plan has it`);
      floor += f[c];
      // (on a stride: the map's answers there; the plan's edge is all rock, so nobody steps out of its box)
      if (c % 7) continue;
      const p = cellMid(d, c), i0 = c % d.w, j0 = Math.floor(c / d.w);
      if (i0 === 0 || j0 === 0 || i0 === d.w - 1 || j0 === d.h - 1) assert.equal(f[c], 0, `${d.id}: floor on its box's edge`);
      assert.equal(W.dunAt(p.x, p.z), d);
      if (f[c]) assert.ok(W.groundAt(p.x, p.z) === d.y && W.floorAt(p.x, p.z, 50) === d.y && !W.col.blocked(p.x, p.z) && W.col.roof(p.x, p.z, d.y) === d.y + DEEP_MAP.roof && W.waterAt(p.x, p.z) < d.y, `${d.id}: its floor at ${i0}, ${j0} is not free and flat under its ceiling`);
      else assert.ok(W.col.blocked(p.x, p.z), `${d.id}: its rock at ${i0}, ${j0} is no wall`);
    }
    console.log(`       ${d.name}: ${(d.x1 - d.x0).toFixed(0)} × ${(d.z1 - d.z0).toFixed(0)} m, ${floor} cells of floor (${((floor * DUNGEON.cell ** 2) / 1e4).toFixed(1)} ha), levels ${d.lv.join('–')}`);
  });
});

test('its creatures are of the list\'s kinds, of tiers a heroine of its first level has opened, of levels in its range as their bands allow; its wardens and boss named as MID named them; packs of 3–4, as the mine\'s', () => {
  D.forEach((d, i) => {
    const cfg = DEEP[i], P = DUNGEON_PLANS[cfg.plan], fams = new Set(Object.values(cfg.fams).map(v => JSON.stringify(pickKind(v))));
    for (const s of d.spots) {
      const B = BANDS[beastOf(s.kind, s.sub).tier];
      assert.ok(B[0] <= d.lv[0] && d.lv[0] <= B[1], `${d.id}: a ${s.kind} of a tier a heroine of level ${d.lv[0]} has not opened`);
      assert.ok(s.lv >= Math.max(B[0], d.lv[0]) && s.lv <= Math.min(B[1], d.lv[1]), `${d.id}: a ${s.kind} of level ${s.lv}`);
      if (!s.warden && !s.boss) assert.ok(fams.has(JSON.stringify(s.sub ? { kind: s.kind, sub: s.sub } : { kind: s.kind })), `${d.id}: a ${s.kind} of no family of the list`);
    }
    const wards = d.spots.filter(s => s.warden && !s.boss), boss = d.spots.find(s => s.boss);
    assert.deepEqual(wards.map(s => s.name), cfg.minis.map(m => m[1]), `${d.id}: its wardens are not MID's`);
    assert.ok(wards.length === P.minis.length && wards.every((s, k) => JSON.stringify(pickKind(cfg.minis[k][0])) === JSON.stringify(s.sub ? { kind: s.kind, sub: s.sub } : { kind: s.kind })));
    assert.ok(boss.name === cfg.boss[1] && boss.kind === pickKind(cfg.boss[0]).kind && boss.grade === GRADES.length - 1 && boss.lv === Math.min(BANDS[beastOf(boss.kind, boss.sub).tier][1], d.lv[1]), `${d.id}: its boss`);
    const mobs = d.spots.filter(s => !s.warden && !s.boss && !s.way);
    assert.ok(mobs.length > 100 && mobs.every(s => s.n >= DEEP_MAP.pack[0] && s.n <= DEEP_MAP.pack[1] && s.grade === 1) && mobs.some(s => s.n === DEEP_MAP.pack[1]), `${d.id}: ${mobs.length} packs`);
    // (its wardens and boss of their own shares of their grades' strength, giving experience by it; the boss a leader; packs back in 5 min, wardens in an hour)
    assert.ok(wards.every(s => s.hp === DEEP_MAP.warden.hp && s.dmg === DEEP_MAP.warden.dmg && s.worth === s.hp && s.back === DEEP_MAP.back.warden) && boss.leader && boss.hp === DEEP_MAP.boss.hp && boss.back === DEEP_MAP.back.boss && mobs.every(s => s.back === DEEP_MAP.back.mob), `${d.id}: its wardens' or boss's own numbers`);
    console.log(`       ${d.name} ${d.lv.join('–')}: ` + Object.entries(d.spots.reduce((a, s) => ((a[s.kind + (s.sub ? '/' + s.sub : '')] = (a[s.kind + (s.sub ? '/' + s.sub : '')] || 0) + (s.n || 1)), a), {})).map(([k, n]) => `${k} ${n}`).join(', ') + `; wardens ${wards.map(s => s.kind).join(', ')}; the boss ${boss.kind} ${boss.lv}`);
  });
  // (no S before the throne: S opens at 60; the throne's all S)
  assert.ok(D.slice(0, 5).every(d => d.spots.every(s => beastOf(s.kind, s.sub).tier !== 'S')) && D[5].spots.every(s => beastOf(s.kind, s.sub).tier === 'S'));
});

test('its way: from the entrance by the floor to every warden, the boss and the chest; the seals: a warden of seal g stands before it, the boss behind them all, the chest in a cage behind the boss\'s seal', () => {
  D.forEach(d => {
    const at = c => d.seal[Math.floor((c.z - d.z0) / d.cell) * d.w + Math.floor((c.x - d.x0) / d.cell)];
    const wards = d.spots.filter(s => s.warden && !s.boss), boss = d.spots.find(s => s.boss), cage = d.gates - 1;
    wards.forEach((s, k) => {
      const g = d.gmb.findIndex(l => l.includes(k));
      assert.ok(g >= 0 && g < cage && at(s) <= 2 * g && at(s) % 2 === 0, `${d.id}: warden ${s.name} stands behind its own seal`);
    });
    assert.ok(d.vault === cage && d.gmb[cage].length === 1 && d.gmb[cage][0] === wards.length && boss.warden, `${d.id}: the cage is not the boss's`);
    assert.equal(at(boss), 2 * cage, `${d.id}: the boss is not behind MID's seals, before its cage`);
    assert.equal(at(d.chest), 2 * d.gates, `${d.id}: the chest is not behind the cage`);
    assert.ok(d.spots.filter(s => !s.boss && !s.warden).every(s => at(s) % 2 === 0 && at(s) < 2 * d.gates), `${d.id}: a creature in a gate or in the cage`);
    // (every cell of it reached from the entrance with the seals open; the arrival is the entrance, free, its way back 5 cells off)
    const far = new Int32Array(d.w * d.h).fill(-1), c0 = Math.floor((d.ent.z - d.z0) / d.cell) * d.w + Math.floor((d.ent.x - d.x0) / d.cell), q = [c0];
    far[c0] = 0;
    const links = new Map(W.portals.filter(p => p.inner && p.di === d.i).map(p => [Math.floor((p.z - d.z0) / d.cell) * d.w + Math.floor((p.x - d.x0) / d.cell), p.to]));
    for (let k = 0; k < q.length; k++) {
      const c = q[k], i = c % d.w, next = [i > 0 ? c - 1 : -1, i < d.w - 1 ? c + 1 : -1, c - d.w, c + d.w];
      if (links.has(c)) next.push(Math.floor((links.get(c).z - d.z0) / d.cell) * d.w + Math.floor((links.get(c).x - d.x0) / d.cell));
      for (const n of next) if (n >= 0 && n < d.w * d.h && d.floor[n] && far[n] < 0) (far[n] = far[c] + 1), q.push(n);
    }
    const reach = s => far[Math.floor((s.z - d.z0) / d.cell) * d.w + Math.floor((s.x - d.x0) / d.cell)] >= 0;
    assert.ok([...wards, boss, d.chest].every(reach), `${d.id}: a warden, the boss or the chest is not reached from the entrance`);
    assert.ok(flat(d.arrive, d.ent) < 1e-9 && isFree(W, d.arrive.x, d.arrive.z, HERO.r, d.y) && d.out.exit && d.out.map === 'island' && d.out.key === deepWay(d.id) && arrivalOf(W, deepWay(d.id)) === d.arrive, `${d.id}: its entrance or its way back`);
    assert.ok(riseOf(W, d.chest.x, d.chest.z).x === d.arrive.x && titleOf(W, { ...boss, grade: 4 }) === boss.name, `${d.id}: fallen in it she does not rise at its entrance`);
  });
  assert.ok(startOf(W) === W.start && flat(W.start, D[0].arrive) < 1e-9 && W.cars.length === 1 && W.cars[0].starter && D[0].isFloor(W.carStart.x, W.carStart.z) && flat(W.carStart, W.start) > 4, 'where one comes in, or her car');
});

test('a dungeon pays more than the field (the owner\'s rule: config/dungeon.js DEN.pay): its creature, twice as strong, gives twice the experience, drops a thing twice as often, more than twice the blue or better a kill (4000 kills each, the same luck)', () => {
  const field = { kind: 'orc', tier: 'D', lv: 14, grade: 0, x: 0, y: 0, z: 0, r: 0.5 }, den = { ...field, grade: 1, dun: true };
  const roll = m => {
    const sim = new Sim(W), got = [];
    sim.loot.take = it => void got.push(it.tier);
    for (let k = 0; k < 4000; k++) sim.loot.drop({ ...m, id: k + 1 });
    return { n: got.length, blue: got.filter(t => t >= 3).length };
  };
  const a = roll(field), b = roll(den);
  assert.ok(Math.abs(killXp(14, den) - 2 * killXp(14, field)) <= 1, 'a dungeon\'s creature does not give the experience of its strength'); // (each rounded)
  // (a share of blue among the drops grows with every drop under it, LOOT.pity: what counts is what a kill gives)
  assert.ok(b.n > 1.7 * a.n && b.n < 2.3 * a.n && b.blue > 2 * a.blue, `the field's things: ${a.n} (${a.blue} blue or better), the dungeon's: ${b.n} (${b.blue})`);
  console.log(`       of 4000 kills of a level-14 orc: the field's ${a.n} things (${a.blue} blue or better), the dungeon's ${b.n} (${b.blue}); and a chest by each boss`);
});

test('nobody in, its creatures sleep: she in one dungeon, only its den stands and is stepped; she goes into another, the first sleeps and counts its time', () => {
  const sim = begun(30, D[2].arrive), dens = sim.monsters.dens;
  steps(sim, 0.5);
  assert.ok(dens[2].packs && dens.every((n, i) => i === 2 || !n.packs), 'a den stands with nobody in it');
  assert.ok(sim.dungeons.shut === D.reduce((a, d) => a | [...Array(d.gates).keys()].reduce((b, g) => b | sealBit(d.i, g), 0), 0), 'a seal is open with its wardens standing');
  const one = dens[2].packs.find(p => !p.ward && p.members.length).members[0], was = { x: one.x, z: one.z };
  put(sim, D[1].arrive);
  steps(sim, 3);
  assert.ok(dens[1].packs && dens[2].slept > 2.9 && one.x === was.x && one.z === was.z, 'the first dungeon was stepped with nobody in');
});

test('the seals: a gate holds her back while one of its wardens stands; its wardens felled, it opens; the cage holds the chest while the boss stands; the boss felled, the chest is hers once, and shut again when the boss stands again', () => {
  const d = D[0], sim = begun(20, d.arrive), h = sim.hero, den = sim.monsters.dens[d.i];
  steps(sim, 0.2);
  // (the gate of seal 0: a cell of it with a cell before it; she walks from the one into the other)
  let gate = -1, before = -1;
  for (let c = 0; c < d.w * d.h && gate < 0; c++)
    if (d.floor[c] && d.seal[c] === 1) for (const n of [c - 1, c + 1, c - d.w, c + d.w]) if (d.floor[n] && d.seal[n] === 0 && d.floor[2 * n - c] && d.seal[2 * n - c] === 0) (gate = c), (before = 2 * n - c);
  const g = cellMid(d, gate), b = cellMid(d, before), yaw = Math.atan2(g.x - b.x, g.z - b.z), walkIn = () => {
    put(sim, b, yaw);
    for (let i = 0; i < 1.5 / TICK; i++) sim.step(input({ mx: g.x - b.x, mz: g.z - b.z, aim: yaw }));
    return d.sealAt(h.x, h.z);
  };
  fell(sim, d, p => p.ward === undefined); // (nobody in her way)
  assert.ok(sim.dungeons.isShut(d.i, 0) && walkIn() === 0 && told(sim, 'sealShut').length, 'the gate let her in while its wardens stand');
  fell(sim, d, p => p.ward !== undefined && d.gmb[0].includes(p.ward));
  steps(sim, 0.1);
  assert.ok(!sim.dungeons.isShut(d.i, 0) && sim.dungeons.isShut(d.i, 1) && told(sim, 'sealOpen').length, 'its wardens felled, the gate did not open');
  assert.ok(walkIn() >= 1, 'the gate open, she does not walk into it');
  steps(sim, 2.1); // (a refusal is told again after a pause: shared/dungeons.js TOLD)
  // the cage: shut while the boss stands, the chest out of her reach; the boss felled, the chest is hers once
  const c = d.chest, side = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, e]) => ({ x: c.x + a * 2 * d.cell, z: c.z + e * 2 * d.cell })).find(p => d.sealAt(p.x, p.z) === 2 * (d.gates - 1));
  put(sim, side, Math.atan2(c.x - side.x, c.z - side.z));
  for (let i = 0; i < 1.5 / TICK; i++) sim.step(input({ mx: c.x - side.x, mz: c.z - side.z, use: i % 20 === 0 }));
  assert.ok(sim.dungeons.isShut(d.i, d.vault) && d.sealAt(h.x, h.z) === 2 * (d.gates - 1) && told(sim, 'sealShut').some(e => e.vault) && !told(sim, 'chest').length, `the cage let her in, or the chest opened through it, while the boss stands (${sim.dungeons.isShut(d.i, d.vault)}, ${d.sealAt(h.x, h.z)}, ${told(sim, 'sealShut').map(e => e.vault)}, ${told(sim, 'chest').length})`);
  fell(sim, d, p => p.ward === d.gmb[d.vault][0]);
  steps(sim, 0.1);
  assert.ok(!sim.dungeons.isShut(d.i, d.vault) && told(sim, 'sealOpen').some(e => e.vault), 'the boss felled, the cage did not open');
  put(sim, { x: c.x - 1.4, z: c.z }, Math.PI / 2);
  steps(sim, 0.6);
  const ch = sim.chests.near(), xp = h.xp, lvl = h.lvl;
  assert.ok(ch && ch.rare === DEEP_MAP.chest.rare && ch.by === 'vault', 'the chest is not by her');
  sim.step(input({ use: true }));
  steps(sim, 1);
  sim.step(input({ use: true }));
  const e = told(sim, 'chest');
  assert.ok(e.length === 1 && e[0].got.some(q => q.what === 'item') && (h.xp > xp || h.lvl > lvl), `the chest opened ${e.length} times, or gave nothing`);
  // the boss stands again (out of everybody's sight): the cage shuts
  const boss = den.packs.find(p => p.ward === d.gmb[d.vault][0]);
  put(sim, d.arrive);
  boss.wait = 1;
  steps(sim, 1.5);
  assert.ok(sim.dungeons.isShut(d.i, d.vault) && told(sim, 'sealBack').some(q => q.vault), 'the boss stood again and the cage stayed open');
});

test('her ways in and out: the big island\'s six doors stand in a row by where the game begins while its plan puts them nowhere, at W.dunDoors once it does; each lets her in from its first level (a step or F), into its dungeon\'s entrance; its way back leads before its door', () => {
  // (the big island's builders lay them last: here on a small island of the same shell, the trainee one)
  const isle = buildNoob();
  deepWays(isle);
  const doors = DEEP.map(c => isle.portals.find(p => p.map === 'deep' && p.key === deepWay(c.key)));
  assert.ok(doors.every((p, i) => p && p.name === DEEP[i].name && p.lv === DEEP[i].lv && p.need === DEEP[i].lv[0] && p.dun === DEEP[i].key && p.door === 'deep'), 'not six doors to the deep map');
  doors.forEach((p, i) => {
    const to = arrivalOf(isle, p.key);
    assert.ok(to === p.to && Math.abs(flat(to, p) - DEEP_MAP.door.ahead) < 1e-6 && isFree(isle, to.x, to.z, HERO.r, isle.groundAt(to.x, to.z)), `${p.name}: one who comes back does not stand free before it`);
    assert.ok(isle.col.blocked(p.x - Math.sin(p.yaw) * 5, p.z - Math.cos(p.yaw) * 5), `${p.name}: its mound is no wall behind it`);
    if (i) assert.ok(Math.abs(flat(to, doors[i - 1].to) - DEEP_MAP.door.apart) < 1e-6, `${p.name}: not in the row`);
    assert.ok(wayName('deep', p.key) === DEEP[i].name && wayName('island', p.key) === DEEP_MAP.out && wayName('island', 'minsk') !== DEEP_MAP.out);
  });
  assert.ok(flat(doors[0].to, isle.start) >= DEEP_MAP.door.from && flat(doors[0].to, isle.start) <= DEEP_MAP.door.to, 'the row is not by the start');
  // (where the map's plan puts them: there, facing each door)
  const placed = buildNoob(), plan = {};
  DEEP.forEach((c, i) => (plan[c.key] = { x: doors[0].to.x + 40 * i, z: doors[0].to.z - 30, y: placed.groundAt(doors[0].to.x + 40 * i, doors[0].to.z - 30), yaw: 0.3 * i }));
  placed.dunDoors = plan;
  deepWays(placed);
  for (const c of DEEP) {
    const p = placed.portals.find(q => q.key === deepWay(c.key)), at = plan[c.key];
    assert.ok(p.to.x === at.x && p.to.z === at.z && Math.abs(p.x - (at.x + Math.sin(at.yaw) * DEEP_MAP.door.ahead)) < 1e-9 && Math.abs(Math.cos(p.yaw - at.yaw) + 1) < 1e-9, `${c.key}: the door is not where the map says, facing her`);
  }
  // a step into a door, F by it: in from its first level; under it, she is told from which, and stays
  const ring = doors[1];
  for (const [how, lvl] of [['step', 19], ['F', 19], ['step', 20], ['F', 20]]) {
    const sim = new Sim(isle), h = sim.hero, d = how === 'F' ? MAP_WAYS.use - 1 : 4;
    sim.levels = true;
    setLevel(sim, lvl);
    put(sim, { x: ring.x + Math.sin(ring.yaw) * d, z: ring.z + Math.cos(ring.yaw) * d }, ring.yaw + Math.PI);
    if (how === 'F') sim.step(input({ use: true }));
    else for (let i = 0; i < 2 / TICK && !told(sim, 'mapWay').length && !told(sim, 'dunLocked').length; i++) sim.step(input({ mx: -Math.sin(ring.yaw), mz: -Math.cos(ring.yaw), aim: ring.yaw + Math.PI }));
    const go = told(sim, 'mapWay'), no = told(sim, 'dunLocked');
    if (lvl < ring.need) assert.ok(!go.length && no.length === 1 && no[0].lv === ring.need && no[0].name === ring.name && flat(h, ring) > ring.r - 0.4, `${how} at level ${lvl}: she was let in`);
    else assert.ok(go.length === 1 && go[0].map === 'deep' && go[0].key === ring.key && !no.length, `${how} at level ${lvl}: she did not go in`);
  }
  // in the deep map: before its entrance, its way back leads to its door; under its level she is taken out by it
  for (const d of D) {
    const sim = begun(d.lv[0], d.arrive), o = d.out;
    put(sim, { x: o.x + Math.sin(o.yaw) * 4, z: o.z + Math.cos(o.yaw) * 4 }, o.yaw + Math.PI);
    for (let i = 0; i < 2 / TICK && !told(sim, 'mapWay').length; i++) sim.step(input({ mx: -Math.sin(o.yaw), mz: -Math.cos(o.yaw), aim: o.yaw + Math.PI }));
    const e = told(sim, 'mapWay');
    assert.ok(e.length === 1 && e[0].map === 'island' && e[0].key === deepWay(d.id) && arrivalOf(isle, e[0].key) === doors[d.i].to, `${d.name}: its way back does not lead to its door`);
  }
  const under = begun(D[5].lv[0] - 1, D[5].arrive), was = { x: under.hero.x, z: under.hero.z };
  steps(under, 1, input({ mx: 1, mz: 0, run: true }));
  const out = told(under, 'mapWay');
  assert.ok(out.length >= 1 && out[0].map === 'island' && out[0].key === deepWay('throne') && flat(under.hero, was) < 0.01, 'a heroine under the throne\'s level was kept in it, or walked about');
});

test('a bot walks Казематы крепости by the keys, from its entrance through its first seal: an archer of the dungeon\'s middle levels with a blue bow', () => {
  const d = D[0], sim = begun(16, d.arrive), R = rng(91);
  sim.loot.take({ ...sim.loot.roll(3, 16, R), slot: 0 });
  sim.hero.hp = sim.loot.hpMax;
  const bot = new DeepBot(sim).play(60 * 60), min = bot.secs / 60;
  const lines = bot.marks.map(([what, s]) => `${what} ${(s / 60).toFixed(1)}`).join(' · ');
  assert.ok(bot.through > 0 && bot.open > 0, `the bot did not get through: ${lines}, ${bot.left.length} wardens left after ${min.toFixed(1)} min`);
  console.log(`       the bot (archer, level 16 → ${sim.hero.lvl}, ${bot.deaths} falls): ${lines}; all ${min.toFixed(1)} min`);
});

test('online: a guest comes into the deep map\'s room through Казематы крепости\'s door and stands at its entrance; the server steps her by her keys; only its den stands, its seals the room\'s word in her snapshot; a guest under the throne\'s level is taken out of it', () => {
  const d = D[0], room = new Room(W), got = [];
  const p = room.join(m => got.push(m), () => {}, null, { at: deepWay('bobr') });
  const h = p.sim.hero;
  setLevel(p.sim, 14);
  assert.ok(flat(h, d.arrive) < 1 && W.dunAt(h.x, h.z) === d, `she does not come in at the entrance (${flat(h, d.arrive).toFixed(1)} m off)`);
  const play = (n, keys = NO_INPUT, who = p) => {
    for (let i = 0; i < n; i++) room.input(who, [packInput(who.seq + 1, keys)]), room.step();
  };
  const a = Math.atan2(d.arrive.x - d.out.x, d.arrive.z - d.out.z), x0 = { x: h.x, z: h.z };
  play(40, input({ mx: Math.sin(a), mz: Math.cos(a), run: true, aim: a }));
  assert.ok(flat(h, x0) > 3 && W.dunAt(h.x, h.z) === d, 'the server did not step her by her keys');
  const dens = room.herd.dens, all = D.reduce((s, q) => s | [...Array(q.gates).keys()].reduce((b, g) => b | sealBit(q.i, g), 0), 0);
  assert.ok(dens[0].packs && dens.slice(1).every(n => !n.packs) && room.seals === all, 'the room did not stand her dungeon alone');
  const snap = got.filter(m => m.t === 's').pop();
  assert.ok(snap && snap.sh === room.seals, 'her snapshot does not carry the seals');
  // a second guest, of level 1, by the address alone at the throne: the room's game keeps her where she stands and tells her the way out
  const q = room.join(() => {}, () => {}, null, { at: deepWay('throne') }), th = q.sim.hero, at = { x: th.x, z: th.z };
  play(30, input({ mx: 1, mz: 0, run: true }), q);
  assert.ok(W.dunAt(th.x, th.z) === D[5] && flat(th, at) < 0.01 && q.sim.events.some(e => e.kind === 'mapWay' && e.key === deepWay('throne')), 'a level-1 guest walks about the throne');
});

const only = process.argv[2];
let failed = 0;
for (const t of tests) {
  if (only && !t.name.includes(only)) continue;
  try {
    await t.fn();
    console.log('  ok   ' + t.name);
  } catch (e) {
    failed++;
    console.log('  FAIL ' + t.name + '\n       ' + String(e.stack || e.message).split('\n').slice(0, 3).join('\n       '));
  }
}
console.log(failed ? `\n${failed} failed` : '\nall ok');
process.exit(failed ? 1 : 0);
