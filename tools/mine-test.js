// The mine, «Шахта», run in Node with no browser:  node tools/mine-test.js ["a part of a test's name"]
// The map (shared/mine-map.js; its plan: config/mine.js): the same from the same seed, small and closed (no walking out
// through its rock, no falling through its floor), two levels and a ramp, its chambers what they are taken for. Its
// ways in and out (shared/map-ways.js): the big island's door, where the map says (W.mine) or a stand-in by the start,
// and the mine's adit and lift back to it. Its creatures are a den (shared/dungeons.js): none while nobody is in;
// its seals: the hall's gate while its elites stand, the vault's grate while its boss does; its chest a chest of the
// map, each player's own, once. A bot clears it by the keys; and a guest plays it online, in its own room.
// Nothing here uses luck.
import assert from 'node:assert/strict';
import { buildMine } from '../shared/mine-map.js';
import { buildNoob } from '../shared/noob-island.js';
import { loadMap, MAPS } from '../shared/island.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { MINE } from '../shared/config/mine.js';
import { MAP_WAYS } from '../shared/config/map-ways.js';
import { GRADES } from '../shared/config/dungeon.js';
import { SLOPE } from '../shared/config/vehicles.js';
import { TICK, HERO } from '../shared/config/core.js';
import { startOf, carStartOf, riseOf, isFree, floorAt, freeSpot } from '../shared/map.js';
import { arrivalOf, wayName, mineWay } from '../shared/map-ways.js';
import { sealBit, titleOf } from '../shared/dungeons.js';
import { setClass } from '../shared/classes.js';
import { rng } from '../shared/noise.js';
import { packInput } from '../shared/protocol.js';
import { Room } from '../server/room.js';
import { MineBot, minutesOf } from './lib/mine-bot.js';

const W = buildMine(), S = W.shaft, D = W.dungeons[0];
const tests = [], test = (name, fn) => tests.push({ name, fn });
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const input = over => ({ ...NO_INPUT, ...over });
const told = (sim, kind) => sim.events.filter(e => e.kind === kind);
const cellOf = (x, z) => Math.floor((z - S.z0) / S.cell) * S.w + Math.floor((x - S.x0) / S.cell);
const onFloor = (x, z) => S.floor[cellOf(x, z)] === 1;
const room = key => S.rooms[key];
const inRoom = (key, p, pad = 0) => {
  const r = room(key);
  return r.box ? p.x >= r.box[0] - pad && p.x <= r.box[2] + pad && p.z >= r.box[1] - pad && p.z <= r.box[3] + pad : Math.hypot(p.x - r.round[0], p.z - r.round[1]) <= r.round[2] + pad;
};
const mid = key => (room(key).box ? { x: (room(key).box[0] + room(key).box[2]) / 2, z: (room(key).box[1] + room(key).box[3]) / 2 } : { x: room(key).round[0], z: room(key).round[1] });
/** A game alone in the mine as the page makes it: her level counts; an archer. */
function begun(lvl = 6, map = W) {
  const sim = new Sim(map);
  sim.levels = true;
  sim.drops.on = true;
  setClass(sim, 'archer');
  Object.assign(sim.hero, { lvl, xp: 0 });
  sim.step(NO_INPUT);
  sim.hero.hp = sim.loot.hpMax;
  return sim;
}
const put = (sim, p, yaw = 0) => Object.assign(sim.hero, { x: p.x, z: p.z, y: sim.world.floorAt(p.x, p.z, 1e9), vx: 0, vz: 0, vy: 0, air: false, yaw, inCar: false });
const steps = (sim, s, inp = NO_INPUT) => {
  for (let i = 0; i < Math.round(s / TICK); i++) sim.step(inp);
};
/** Fells every creature of the den's packs that pass `test`, as blows do (each blow through the game's damage). */
const fell = (sim, test) => {
  for (const p of sim.monsters.dens[0].packs || []) for (const m of p.members) for (let k = 0; k < 60 && !m.dead && test(p); k++) sim.monsters.damage(m, m.max, 'hero', false, 'heavy');
};

test('the map is the same from the same seed, another from another; it is a map of the game by its name, fetched only for it', async () => {
  const print = M => JSON.stringify([Array.from(M.shaft.floor).reduce((a, v, k) => (a + v * (k % 9973)) % 1000003, 0), M.shaft.w, M.shaft.h, M.shaft.sets.map(s => [s.x, s.z, s.left]), M.shaft.lamps.map(l => [l.x, l.z]), M.dungeons[0].spots.map(s => [s.kind, s.x, s.z, s.lv, s.n]), M.start, M.portals.map(p => [p.id, p.x, p.z]), M.solids.boxes.length]);
  assert.equal(print(buildMine()), print(W));
  assert.notEqual(print(buildMine(MINE.seed + 1)), print(W));
  assert.ok(MAPS.includes('mine') && MAPS[0] === 'island');
  const named = await loadMap('mine');
  assert.ok(named.shaft && named.island && print(named) === print(W));
  console.log(`       ${S.w} × ${S.h} m, ${S.floor.reduce((a, v) => a + v, 0)} m² of floor; ${S.walls} boxes of rock, ${W.solids.boxes.length - S.walls} more (the ceiling, the heap, the carts); ${S.sets.length} timber sets, ${S.lamps.length} lamps, ${S.crystals.length} crystals`);
});

test('it is small, on two levels joined by a ramp she walks: the upper floor at its level, the lower 12 m under it, the ramp no steeper than her feet take', () => {
  assert.ok(S.w * S.cell < 320 && S.h * S.cell < 220, `the mine is ${S.w} by ${S.h} m`);
  const [top, low] = MINE.levels;
  for (const key of ['entry', 'depot', 'flood']) assert.ok(Math.abs(W.groundAt(mid(key).x, mid(key).z) - top) < 0.7, `${key} is not on the upper level`);
  for (const key of ['shaft', 'vein', 'hall', 'vault']) assert.equal(W.groundAt(mid(key).x, mid(key).z), low, `${key} is not on the lower level`);
  let steep = 0;
  for (let z = MINE.ramp[0] - 5; z <= MINE.ramp[1] + 5; z += 0.5) steep = Math.max(steep, W.slopeAt(-45, z).s);
  assert.ok(steep > 0.1 && steep < SLOPE.walk * 0.4, `the ramp's steepest is ${steep.toFixed(2)}`);
  // she walks down it from the depot to the shaft's chamber, on her feet all the way
  const sim = begun();
  fell(sim, () => true); // (nobody in her way: the ramp's patrol is the bot's)
  steps(sim, 0.1);
  put(sim, { x: -45, z: -56 }, 0);
  let off = 0;
  for (let i = 0; i < 12 / TICK && sim.hero.z < 30; i++) {
    sim.step(input({ mx: 0, mz: 1, run: true, aim: 0 }));
    off = Math.max(off, Math.abs(sim.hero.y - W.groundAt(sim.hero.x, sim.hero.z)) * (sim.hero.air ? 0 : 1));
  }
  assert.ok(sim.hero.z >= 30 && Math.abs(sim.hero.y - low) < 0.1 && off < 0.05, `she did not walk down the ramp (at ${sim.hero.z.toFixed(1)}, ${sim.hero.y.toFixed(1)} m)`);
});

test('it is closed: from every part of its floor she runs into the rock every way, jumping, and stays on its floor, her feet on it; the rock is solid all through, and a free place looked for in it is on the floor', () => {
  const sim = begun(), h = sim.hero, cells = [];
  fell(sim, () => true); // (nobody in her way)
  for (let c = 0; c < S.w * S.h; c += 211) if (S.floor[c]) cells.push({ x: S.x0 + ((c % S.w) + 0.5) * S.cell, z: S.z0 + (Math.floor(c / S.w) + 0.5) * S.cell });
  assert.ok(cells.length > 40);
  let tried = 0;
  for (const p of cells) {
    if (!isFree(W, p.x, p.z, HERO.r, W.groundAt(p.x, p.z))) continue;
    for (let k = 0; k < 8; k += 3) {
      put(sim, p);
      const a = (k * Math.PI) / 4;
      for (let i = 0; i < 1.6 / TICK; i++) {
        sim.step(input({ mx: Math.sin(a), mz: Math.cos(a), run: true, jump: i % 40 === 5, aim: a }));
        assert.ok(onFloor(h.x, h.z) && h.y >= W.groundAt(h.x, h.z) - 0.01 && h.y < W.groundAt(h.x, h.z) + 8, `she left the floor from ${p.x.toFixed(0)}, ${p.z.toFixed(0)}: at ${h.x.toFixed(1)}, ${h.y.toFixed(1)}, ${h.z.toFixed(1)}`);
      }
      tried++;
    }
  }
  // (a camera's way up and a jump: the ceiling holds both under it; a ray at her height passes under it)
  const at = mid('depot'), g = W.groundAt(at.x, at.z);
  assert.ok(W.col.roof(at.x, at.z, g) < g + 12 && W.col.blocked(at.x, at.z, true, g + 30) && !W.col.blocked(at.x, at.z, true, g + 2), 'no ceiling over the depot');
  assert.ok(W.col.ray(at.x, at.z, 1, 0, 10, true, g + 1) === 10, 'a ray at her height meets the ceiling');
  // (the rock is solid all through: a free place looked for in it, as a creature's blink does, is on the floor)
  const q = { x: S.x0 + 3, z: S.z0 + 3 };
  assert.ok(W.col.blocked(q.x, q.z) && W.col.blocked(-100, 0) && W.col.blocked(0, 0), 'the rock between the tunnels is not solid');
  for (const [x, z] of [[-38.3, -20.3], [0.3, -89.7], [10.3, 52.4], [-72.3, 50.6], [60.3, 18.3]]) { // (off the cells' edges: a point on one is in no box, grid.js blocked)
    const f = freeSpot(W, x, z, 0.6, W.groundAt(x, z), 12);
    assert.ok(W.col.blocked(x, z) && f && onFloor(f.x, f.z), `a free place by ${x}, ${z} is not on the floor`);
  }
  console.log(`       ${tried} runs into the rock from ${cells.length} places of the floor`);
});

test('its chambers are what they are taken for: the adit\'s hall, the depot with rails and carts, the flooded gallery, the collapsed shaft open to daylight over its heap, the vein of crystals, the boss\'s hall behind its gate, the vault behind its grate', () => {
  // the hall: where she comes in, before the way out, her car beside her
  assert.ok(inRoom('entry', W.start) && inRoom('entry', carStartOf(W)) && inRoom('entry', S.mouth) && flat(S.mouth, W.start) === MINE.out.ahead && isFree(W, W.start.x, W.start.z, HERO.r, 0));
  // the depot: rails through it, carts on them (each a box she may stand on)
  const onRail = c => S.rails.some(r => Math.abs((c.x - r.a.x) * (r.b.z - r.a.z) - (c.z - r.a.z) * (r.b.x - r.a.x)) / flat(r.a, r.b) < 0.5);
  assert.ok(S.rails.filter(r => inRoom('depot', r.a) || inRoom('depot', r.b)).length >= 2 && S.carts.filter(c => inRoom('depot', c)).length >= 4 && S.carts.every(onRail), 'the depot has not its rails and carts');
  const cart = S.carts[0];
  assert.ok(floorAt(W, cart.x, cart.z, cart.y + 1.4) > cart.y + 1, 'a cart is no box she stands on');
  // the gallery: its water stands over a floor that falls under it
  const w = S.water[0];
  let deep = 0;
  for (let x = w.x0; x < w.x1; x += 2) deep = Math.max(deep, w.y - W.groundAt(x, (w.z0 + w.z1) / 2));
  assert.ok(inRoom('flood', { x: (w.x0 + w.x1) / 2, z: (w.z0 + w.z1) / 2 }) && deep > 0.4 && deep < 1, `the gallery's water is ${deep.toFixed(2)} m deep`);
  // the shaft: no ceiling over its hole (the daylight's way down), its heap a wall in the chamber's middle
  const H = S.hole;
  assert.ok(W.col.roof(H.x + 1, H.z + 1, W.groundAt(H.x, H.z)) === Infinity && W.col.roof(H.x + 12, H.z, W.groundAt(H.x, H.z)) < Infinity, 'the shaft\'s hole is not open, or the chamber has no ceiling');
  assert.ok(W.col.blocked(S.rubble.x, S.rubble.z) && inRoom('shaft', S.rubble), 'no heap under the shaft');
  // the vein: its crystals along its rock, all of them in it
  assert.ok(S.crystals.length >= 30 && S.crystals.every(c => inRoom('vein', c, 2)), 'the vein has not its crystals');
  // every chamber lit, and the tunnels a lamp at least every 20 m along
  for (const key of ['entry', 'depot', 'flood', 'shaft', 'vein', 'hall', 'vault']) assert.ok(S.lamps.some(l => inRoom(key, l, 1)), `${key} has no lamp`);
  for (const s of S.sets) assert.ok(S.lamps.some(l => flat(l, s) < 20) || inRoom('shaft', s, 8), `a tunnel is dark at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`);
  // the hall behind the first gate, the vault behind the second: the boss's spot and the chest
  const boss = D.spots.find(s => s.boss), vault = D.vault;
  assert.ok(D.sealAt(boss.x, boss.z) === 2 && inRoom('hall', boss) && D.sealAt(S.chest.x, S.chest.z) === 4 && inRoom('vault', S.chest) && D.sealAt(S.lift.x, S.lift.z) === 4 && vault === 1);
  assert.ok(D.sealAt(W.start.x, W.start.z) === 0 && D.spots.filter(s => !s.boss).every(s => D.sealAt(s.x, s.z) % 2 === 0));
});

test('its creatures are of levels 5–10, of the kinds that fit a mine, in packs; two elites hold the hall\'s gate, its boss the vault: a leader with its own name, as strong as a dungeon\'s boss of its share', () => {
  const kinds = new Set(D.spots.map(s => s.kind));
  assert.ok(D.spots.every(s => s.lv >= MINE.lv[0] && s.lv <= MINE.lv[1]) && [...kinds].every(k => ['skeleton', 'orc', 'yeti', 'kraken', 'wispRed', 'wispBlue'].includes(k)));
  assert.ok(D.spots.filter(s => !s.boss).every(s => s.n >= 3 && s.grade === 1), 'a pack of the mine is not a dungeon\'s');
  const wardens = D.spots.filter(s => s.warden);
  assert.ok(wardens.length === 3 && wardens.slice(0, 2).every(s => s.lead) && wardens[2].boss && D.gmb[0].length === 2 && D.gmb[1][0] === 2);
  const sim = begun(), boss = sim.monsters.dens[0].packs.find(p => p.ward === 2).members[0];
  assert.ok(boss.boss && boss.grade === GRADES.length - 1 && boss.lv === MINE.boss.lv && boss.guard > 0 && boss.worth === MINE.boss.hp, 'the boss is no leader');
  assert.equal(titleOf(W, boss), MINE.boss.name, 'the boss has not its name');
  console.log(`       ${D.spots.length - 1} packs (${D.spots.reduce((a, s) => a + s.n, 0) - 1} creatures), the boss ${boss.kind} of level ${boss.lv}: ${boss.max} health`);
});

test('nobody in, its creatures sleep: none is made, none is stepped, their time is counted; she comes in, they stand; she leaves, they stand still', () => {
  const sim = new Sim(W), den = sim.monsters.dens[0];
  sim.levels = true;
  put(sim, { x: 600, z: 600 }); // (out of the mine's box: on the land under it, far off)
  sim.hero.y = W.groundAt(600, 600);
  steps(sim, 2);
  assert.ok(!den.packs && den.slept > 1.9 && sim.monsters.near.length === 0 && sim.dungeons.shut === 3, 'the mine\'s creatures are made with nobody in');
  put(sim, W.start, W.start.yaw);
  steps(sim, 0.2);
  assert.ok(den.packs && den.packs.length === D.spots.length && den.slept === 0, 'she came in and nobody stands');
  const one = den.packs[1].members[0], was = { x: one.x, z: one.z };
  put(sim, { x: 600, z: 600 });
  sim.hero.y = W.groundAt(600, 600);
  steps(sim, 5);
  assert.ok(den.slept > 4.9 && one.x === was.x && one.z === was.z, 'a creature was stepped with nobody in');
  // online: the room's herd makes none until a player comes in
  const room = new Room(W);
  for (let i = 0; i < 30; i++) room.step();
  assert.ok(!room.herd.dens[0].packs && room.seals === 3, 'the room made the mine\'s creatures with nobody in');
});

test('the boss and its chest: the hall\'s gate holds her back while its elites stand; felled, it opens; the vault\'s grate holds while the boss stands; the boss felled, the vault opens, its chest is hers once (a thing and experience), and shut again when the boss stands again', () => {
  const sim = begun(9), h = sim.hero, den = sim.monsters.dens[0];
  const gate = (g, from, to) => {
    put(sim, from, Math.PI / 2);
    for (let i = 0; i < 3 / TICK && h.x < to; i++) sim.step(input({ mx: 1, mz: 0, run: true, aim: Math.PI / 2 }));
    return h.x;
  };
  // the elites stand: the hall's gate holds her
  assert.ok(sim.dungeons.isShut(0, 0) && sim.dungeons.isShut(0, 1));
  assert.ok(gate(0, { x: 24, z: 46 }, 40) < 29.5 && told(sim, 'sealShut').length, 'the hall\'s gate let her through while its elites stand');
  fell(sim, p => p.ward !== 2); // (the elites, and the packs on her way: the boss alone stands)
  steps(sim, 0.1);
  assert.ok(!sim.dungeons.isShut(0, 0) && sim.dungeons.isShut(0, 1) && told(sim, 'sealOpen').some(e => !e.vault), 'the elites felled, the hall\'s gate did not open');
  assert.ok(gate(0, { x: 24, z: 46 }, 40) >= 40, 'the gate open, she does not pass it');
  // the boss stands: the vault's grate holds her, and the chest is out of her reach
  assert.ok(gate(1, { x: 78, z: 46 }, 92) < 83.5 && told(sim, 'sealShut').some(e => e.vault), 'the vault let her in while its boss stands');
  sim.step(input({ use: true }));
  assert.ok(!told(sim, 'chest').length, 'the chest opened through the grate');
  fell(sim, p => p.ward === 2);
  steps(sim, 0.1);
  assert.ok(!sim.dungeons.isShut(0, 1) && told(sim, 'sealOpen').some(e => e.vault), 'the boss felled, the vault did not open');
  // in the vault: F by the chest gives what is in it, once
  put(sim, { x: S.chest.x - 1.6, z: S.chest.z }, Math.PI / 2);
  steps(sim, 0.6);
  const c = sim.chests.near(), xp = h.xp, lvl = h.lvl, bag = sim.loot.bag.length + sim.loot.worn.filter(Boolean).length;
  assert.ok(c && c.rare === MINE.vault.rare && c.by === 'vault', 'the vault\'s chest is not by her');
  sim.step(input({ use: true }));
  const e = told(sim, 'chest');
  assert.ok(e.length === 1 && e[0].got.some(g => g.what === 'item') && e[0].got.some(g => g.what === 'xp') && (h.xp > xp || h.lvl > lvl) && sim.loot.bag.length + sim.loot.worn.filter(Boolean).length > bag, 'the chest gave nothing');
  steps(sim, 1);
  sim.step(input({ use: true }));
  assert.equal(told(sim, 'chest').length, 1, 'the chest opened twice');
  // the boss stands again (its time out of everybody's sight): the vault shuts; the chest lies there again, shut
  const pack = den.packs.find(p => p.ward === 2);
  put(sim, W.start, W.start.yaw);
  pack.wait = 1;
  sim.chests.pool.moved[c.key].at = sim.tick + 2;
  steps(sim, 1.5);
  assert.ok(sim.dungeons.isShut(0, 1) && pack.members.some(m => !m.dead) && told(sim, 'sealBack').some(q => q.vault), 'the boss did not stand again, or the vault stayed open');
});

test('her way in and out: the door stands at W.mine where a map\'s plan puts it (its mouth looking off the rock), by where the game begins on a map that puts it nowhere; a step into it, or F by it, leads into the mine, before its adit\'s mouth; the mouth and the lift lead back before the door', () => {
  // (the big island's builders lay it last: here on a small island of the same shell, the trainee one, built twice)
  const isle = buildNoob(), door = (mineWay(isle), isle.portals.find(p => p.map === 'mine'));
  assert.ok(door && door.key === MINE.key && door.name === MINE.name && door.lv[0] === MINE.lv[0] && flat(door, isle.start) >= MINE.door.from && flat(door, isle.start) <= MINE.door.to, 'no stand-in door by the start');
  assert.ok(isFree(isle, door.to.x, door.to.z, HERO.r, isle.groundAt(door.to.x, door.to.z)) && Math.abs(flat(door.to, door) - MAP_WAYS.out) < 1e-6, 'one who comes out does not stand free before it');
  assert.ok(isle.col.blocked(door.x - Math.sin(door.yaw) * 5, door.z - Math.cos(door.yaw) * 5), 'the door\'s mound is no wall behind it');
  const placed = buildNoob(), at = { x: door.x + 30, z: door.z - 20, y: 3, yaw: 1 };
  placed.mine = at;
  mineWay(placed);
  const there = placed.portals.find(p => p.map === 'mine');
  assert.ok(there.x === at.x && there.z === at.z && there.y === at.y && Math.abs(there.yaw - at.yaw - Math.PI) < 1e-12, 'the door is not where the map says, or its mouth does not look away from the rock W.mine faces');
  // a step into it, F by it: the way into the mine
  for (const how of ['step', 'F']) {
    const sim = new Sim(isle), h = sim.hero, d = how === 'F' ? MAP_WAYS.use - 1 : 4;
    put(sim, { x: door.x + Math.sin(door.yaw) * d, z: door.z + Math.cos(door.yaw) * d }, door.yaw + Math.PI);
    if (how === 'F') sim.step(input({ use: true }));
    else for (let i = 0; i < 2 / TICK && !told(sim, 'mapWay').length; i++) sim.step(input({ mx: -Math.sin(door.yaw), mz: -Math.cos(door.yaw), aim: door.yaw + Math.PI }));
    const e = told(sim, 'mapWay');
    assert.ok(e.length === 1 && e[0].map === 'mine' && e[0].key === MINE.key && !h.inCar, `${how}: she did not go into the mine`);
  }
  // in the mine: before its mouth, looking in; the mouth and the lift lead back to the door
  const inAt = arrivalOf(W, MINE.key), back = arrivalOf(isle, MINE.key);
  assert.ok(inAt && flat(inAt, S.mouth) === MINE.out.ahead && flat(inAt, W.start) < 1e-9 && back === door.to);
  assert.ok(wayName('mine', MINE.key) === MINE.name && wayName('island', MINE.key) === MINE.out.name && riseOf(W, 0, 0) === W.start && startOf(W) === W.start);
  for (const ring of [S.mouth, S.lift]) {
    const sim = begun();
    if (ring === S.lift) fell(sim, () => true), steps(sim, 0.1);
    put(sim, { x: ring.x + Math.sin(ring.yaw) * 4, z: ring.z + Math.cos(ring.yaw) * 4 }, ring.yaw + Math.PI);
    for (let i = 0; i < 2 / TICK && !told(sim, 'mapWay').length; i++) sim.step(input({ mx: -Math.sin(ring.yaw), mz: -Math.cos(ring.yaw), aim: ring.yaw + Math.PI }));
    const e = told(sim, 'mapWay');
    assert.ok(e.length === 1 && e[0].map === 'island' && e[0].key === MINE.key && e[0].name === ring.name, `${ring.name}: she did not go out`);
  }
});

test('a bot clears it by the keys, chamber by chamber, from its entry to the boss\'s chest and out by the lift: a heroine of level 6 with a bow from the trainee island', () => {
  const sim = begun(6), R = rng(77);
  sim.loot.take({ ...sim.loot.roll(2, 6, R), slot: 0 }); // (the trainee island's chest gives a green weapon: config/noob.js NOOB.chest)
  sim.hero.hp = sim.loot.hpMax;
  const bot = new MineBot(sim).play(25 * 60), rows = minutesOf(bot), min = bot.secs / 60;
  assert.ok(bot.out && bot.chest > 0 && bot.got.some(g => g.what === 'item'), `the bot did not finish: on spot ${bot.k} of ${bot.order.length} after ${min.toFixed(1)} min`);
  const order = rows.map(r => r.place);
  assert.ok(['depot', 'flooded gallery', 'collapsed shaft', 'vein'].every(p => order.includes(p)) && order[order.length - 1] === 'boss hall' && order.indexOf('depot') < order.indexOf('vein'), `the chambers were cleared in another order: ${order.join(', ')}`);
  assert.ok(min >= 5 && min <= 14 && bot.deaths <= 5, `the bot's run took ${min.toFixed(1)} min and ${bot.deaths} falls`);
  console.log(`       the bot (archer, level 6 → ${sim.hero.lvl}, ${bot.deaths} falls): ` + rows.map(r => `${r.place} ${r.min.toFixed(1)}`).join(' · ') + ` · the chest and out: all ${min.toFixed(1)} min`);
});

test('online: a guest comes into the mine\'s room through its door and stands before its mouth; the server steps her by her keys; the room\'s creatures stand for her; its seals are the room\'s word in her snapshot; the boss felled, the vault\'s chest is hers once', () => {
  const room = new Room(W), got = [];
  const p = room.join(m => got.push(m), () => {}, null, { at: MINE.key });
  const h = p.sim.hero, inAt = arrivalOf(W, MINE.key);
  assert.ok(flat(h, inAt) < 1, `she does not come in before the mouth (${flat(h, inAt).toFixed(1)} m off)`);
  const play = (n, keys = NO_INPUT) => {
    for (let i = 0; i < n; i++) room.input(p, [packInput(p.seq + 1, keys)]), room.step();
  };
  play(60, input({ mx: 1, mz: 0, run: true, aim: Math.PI / 2 }));
  assert.ok(h.x > inAt.x + 5 && onFloor(h.x, h.z), 'the server did not step her by her keys');
  const den = room.herd.dens[0];
  assert.ok(den.packs && den.packs.length === D.spots.length && room.seals === (sealBit(0, 0) | sealBit(0, 1)), 'the room\'s creatures did not stand for her');
  const snap = got.filter(m => m.t === 's').pop();
  assert.ok(snap && snap.sh === room.seals, 'her snapshot does not carry the seals');
  // she walks to the depot's first pack: the room's creatures come for her, she is sent them
  Object.assign(h, { x: -70, z: -78, y: 0 });
  play(120);
  const sent = got.filter(m => m.t === 's').flatMap(m => m.mons || []);
  assert.ok(sent.length > 0, 'she is sent none of the room\'s creatures by the depot');
  // the room's creatures felled (by her blows, as the room deals them): its seals open; in the vault her F opens the
  // vault's chest in her game on the server, once (the chests are the room's: shared/chests.js Pool)
  for (const pk of den.packs) for (const m of pk.members) for (let k = 0; k < 60 && !m.dead; k++) room.herd.damage(m, m.max, p.id, false, 'heavy');
  Object.assign(h, { x: S.chest.x - 1.6, z: S.chest.z, y: W.groundAt(S.chest.x, S.chest.z) });
  play(40);
  assert.ok(room.seals === 0 && got.filter(m => m.t === 's').some(m => (m.ch || []).length), 'the vault did not open for her, or she is not sent its chest');
  play(2, input({ use: true }));
  play(10);
  play(2, input({ use: true }));
  play(10);
  const chests = p.sim.events.filter(e => e.kind === 'chest');
  assert.ok(chests.length === 1 && chests[0].got.some(g => g.what === 'xp'), `her F by the chest opened it ${chests.length} times online`);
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
