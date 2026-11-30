// The island's places, run in Node with no browser:  node tools/island-places-test.js ["a part of a test's name"]
// Slice 4 of the island (shared/island.js): the plan's towns, villages and camps built by one template each
// (shared/island-places.js: a level lot by the road, houses, the name's board, a waiting car; safe), where she rises
// (the nearest place, alone and online), the six dungeons' doors at the plan's places and the dungeons past the
// island's edge (shared/island-doors.js), the portal to Warsaw's stone (its way not open yet), the packs by their
// lands' tiers and the first zone's own (shared/island-packs.js; the game's alone and the room's herd). Every place is found by what it is
// (the generator's G.places by key and kind); nothing here uses luck.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TICK, NET, HERO } from '../shared/config/core.js';
import { ISLE } from '../shared/config/island.js';
import { KITS, HOUSES } from '../shared/config/kits.js';
import { houseAt } from '../shared/island-places.js';
import { LANDS, PLACES, DOORS, RIM, fromMid } from '../shared/config/worldgen.js';
import { SPECIES, MON, FIGHT, TIER, WILDS } from '../shared/config/bestiary.js';
import { ARRIVE } from '../shared/config/quests.js';
import { BANDS } from '../shared/config/progress.js';
import { DUNGEONS, DUNGEON } from '../shared/config/dungeon.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { floorAt, isFree, startOf, riseOf } from '../shared/map.js';
import { hurtHero } from '../shared/life.js';
import { setLevel } from '../shared/progress.js';
import { sealsOf, sealBit } from '../shared/dungeons.js';
import { packInput } from '../shared/protocol.js';
import { buildIsland } from '../shared/island.js';
import { Room } from '../server/room.js';

const T0 = performance.now(), W = buildIsland(), BUILT = performance.now() - T0, G = W.island, S = ISLE.sites;
const tests = [], test = (name, fn) => tests.push({ name, fn });
const input = over => ({ ...NO_INPUT, ...over });
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const KIT_TREES = new Set(W.kits.trees.map(t => `${t.x},${t.z}`)); // (the trees the kits planted: shared/island-kits.js)
const planOf = key => G.places.find(p => p.key === key);
const siteOf = key => W.sites.find(s => s.key === key);
const BUILT_KINDS = Object.keys(S.kinds);
const stand = (sim, x, z, yaw = 0) => Object.assign(sim.hero, { x, z, yaw, y: floorAt(W, x, z, Infinity), vx: 0, vz: 0, vy: 0, air: false, inCar: false, safe: 0 });
const play = (sim, s, inp = NO_INPUT) => { for (let i = 0; i < s / TICK; i++) sim.step(typeof inp === 'function' ? inp(i) : inp); };
function until(sim, most, done, inp = NO_INPUT) {
  for (let i = 0; i < most / TICK; i++) {
    sim.step(typeof inp === 'function' ? inp(i) : inp);
    if (done()) return true;
  }
  return false;
}
const told = (sim, kind) => sim.events.filter(e => e.kind === kind);
const D = W.dungeons, INS = D.map(d => W.portals.find(p => p.id === d.id + '_in')), OUTS = D.map(d => W.portals.find(p => p.id === d.id + '_out'));
const ahead = (p, m) => ({ x: p.x + Math.sin(p.yaw) * m, z: p.z + Math.cos(p.yaw) * m }); // (a ring faces the way one comes to it)
// she walks into a ring from `m` m before it; returns once the step has taken her somewhere, or `most` s
function into(sim, p, m = 4, most = 3) {
  const at = ahead(p, m), h = stand(sim, at.x, at.z, p.yaw + Math.PI), dx = p.x - at.x, dz = p.z - at.z, d = Math.hypot(dx, dz);
  until(sim, most, () => flat(h, at) > m + 3, input({ mx: dx / d, mz: dz / d }));
  return h;
}
// a room's steps, each player pressing her keys
function steps(room, ps, n, keys = () => NO_INPUT) {
  for (let i = 0; i < n; i++) {
    ps.forEach((p, j) => room.input(p, [packInput(p.seq + 1, keys(j, i))]));
    room.step();
  }
}
function roomOf(n) {
  const room = new Room(W), got = [];
  const ps = Array.from({ length: n }, (_, i) => ((got[i] = []), room.join(m => got[i].push(JSON.parse(JSON.stringify(m))))));
  return { room, ps, got };
}
const putIn = (h, x, z, yaw = 0) => Object.assign(h, { x, z, yaw, y: floorAt(W, x, z, Infinity), vx: 0, vz: 0, vy: 0, air: false, safe: 0 });

// ------------------------------------------------------------------ 1. the places
// the packs that fight: the drill line's dummies (island-drill.js, last of W.packs) stand where the game begins, in its place, by their own rules (tools/drill-test.js)
const PACKS = W.packs.filter(p => !p.dummy && !p.test); // (the drill line's dummies and the test field: the developer's, by the start, out of the land's rules on purpose)

test('every town, village and camp of the plan is built by its kind\'s template: a lot by its road, in the plan\'s clearing, all its houses, its board, its car', () => {
  const plan = G.places.filter(p => BUILT_KINDS.includes(p.kind));
  assert.equal(plan.length, PLACES.length, 'the plan\'s places are not all of the kinds that are built');
  assert.equal(W.sites.filter(s => !s.face).length, plan.length, `${W.sites.length} places built of the plan's ${plan.length}`); // (and the zone's settlements: zone-test.js)
  let houses = 0;
  for (const p of plan) {
    const s = siteOf(p.key), K = S.kinds[p.kind];
    assert.ok(s && s.name === p.name && s.kind === p.kind && s.r === K.r, `${p.key} is not built as a ${p.kind}`);
    assert.ok(flat(s, p) < ISLE.places.clear[p.kind], `${p.name}: its lot lies ${flat(s, p).toFixed(0)} m from the plan's place, outside its clearing`);
    // by its road: the lot's middle a road's half width, the shoulder and a share of its radius from the road's middle
    const rd = W.roads.find(r => r.id === s.road), by = W.roadNear(s.qx, s.qz, 5), off = Math.hypot(s.x - s.qx, s.z - s.qz);
    assert.ok(rd && !rd.rail && !rd.mouth && by && by.d < 0.5 && Math.abs(off - (rd.w / 2 + ISLE.roads.shoulder + s.r * S.in)) < 1e-6, `${p.name}: its lot is ${off.toFixed(1)} m from its road`);
    assert.ok(Math.abs(s.nx * s.tx + s.nz * s.tz) < 1e-9 && Math.abs(Math.hypot(s.nx, s.nz) - 1) < 1e-9, `${p.name}: its lot is not square to its road`);
    assert.ok(s.houses.length >= K.houses - 2 && s.houses.length >= 2, `${p.name}: ${s.houses.length} houses of ${K.houses}`);
    assert.ok(s.sign.name === p.name && flat(s.sign, s) < s.r + 30 && (p.kind === 'start' ? s.car === null : s.car && W.cars.includes(s.car)), `${p.name}: no board, or no car of the map`);
    houses += s.houses.length;
  }
  assert.ok(siteOf('hope').houses.length >= 6 && siteOf('port').houses.length === S.kinds.hub.houses, 'Город Надежды or Порт Рассвет is no town');
  console.log(`      (the island is built in ${BUILT.toFixed(0)} ms: ${W.sites.length} places, ${houses} houses, ${W.cars.length} cars of the map, ${W.packs.length} packs)`);
});

test('a lot is level dry ground at its road\'s height: off the road\'s bed no place of it is 0.6 m off its level; never on a river\'s bed, in water or on the rim\'s belt', () => {
  for (const s of W.sites) {
    assert.ok(s.y < ISLE.cliff.from - S.under, `${s.name} lies on the rim's belt`);
    for (let a = -s.r; a <= s.r; a += 3)
      for (let b = -s.r; b <= s.r; b += 3) {
        const x = s.x + a, z = s.z + b, d = Math.hypot(a, b);
        if (d > s.r + S.fade) continue;
        assert.ok(!W.riverAt(x, z, 1) && W.waterAt(x, z) < W.groundAt(x, z) && !W.seaAt(x, z), `${s.name}: water on its lot at ${x.toFixed(0)}, ${z.toFixed(0)}`);
        const by = W.roadNear(x, z, 60);
        if (d > s.r - 5 || (by && by.edge < ISLE.roads.shoulder + ISLE.roads.reach)) continue; // (the mesh's last cells; a road's bed and its banks are the road's)
        assert.ok(Math.abs(W.groundAt(x, z) - s.y) < 0.6, `${s.name}: the lot at ${x.toFixed(0)}, ${z.toFixed(0)} is ${(W.groundAt(x, z) - s.y).toFixed(2)} m off its level`);
      }
    // (and it meets the land: no step at its edge)
    for (let k = 0; k < 32; k++) {
      const a = (k / 32) * Math.PI * 2, x = s.x + Math.sin(a) * (s.r + S.fade / 2), z = s.z + Math.cos(a) * (s.r + S.fade / 2);
      assert.ok(W.slopeAt(x, z).s < 1.2, `${s.name}: a step at its lot's edge (${W.slopeAt(x, z).s.toFixed(2)})`);
    }
  }
});

test('a house is a building of the kit, its walls boxes along the map\'s axes on its lot, its door at the square: off every road, apart from the others, no tree at it; the board\'s posts are small walls', () => {
  for (const s of W.sites) {
    s.houses.forEach((b, i) => {
      assert.ok(flat(b, s) < s.r && W.zoneAt(b.x, b.z) === 'village', `${s.name}: a house off its lot`);
      // a building of the kit, turned by quarters: its walls are that building's boxes, along the map's axes
      const H = HOUSES[b.kind], again = houseAt(b.kind, b.x, b.z, b.q, b.s);
      assert.ok(H && [0, 1, 2, 3].includes(b.q) && b.yaw === (b.q * Math.PI) / 2 && b.s >= KITS.sites.s[0] && b.s <= KITS.sites.s[1], `${s.name}: a house is no building of the kit (${b.kind}, turned ${b.q}, ${b.s} times its size)`);
      assert.deepEqual(b.walls, again.walls);
      assert.ok(b.walls.length === H.walls.length && Math.abs(b.w - (b.box[2] - b.box[0])) < 1e-9 && Math.abs(b.d - (b.box[3] - b.box[1])) < 1e-9 && Math.abs(b.x - (b.box[0] + b.box[2]) / 2) < 1e-6 && Math.abs(b.z - (b.box[1] + b.box[3]) / 2) < 1e-6 && Math.abs(b.h - H.top * b.s) < 1e-9);
      for (const w of b.walls) {
        const cx = (w[0] + w[2]) / 2, cz = (w[1] + w[3]) / 2, hw = w[2] - w[0], hd = w[3] - w[1];
        for (const [ex, ez] of [[0, 0], [0.49, 0.49], [-0.49, 0.49], [0.49, -0.49], [-0.49, -0.49]]) assert.ok(W.col.blocked(cx + ex * hw, cz + ez * hd, true), `${s.name}: a house is no wall`);
        for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) assert.ok(W.roadClear(cx + (ex * hw) / 2, cz + (ez * hd) / 2, S.other - 0.01), `${s.name}: a house on a road`);
      }
      assert.ok(!W.col.blocked(b.box[2] + 0.3, b.box[1] - 0.3, true) && !W.col.blocked(b.box[0] - 0.3, b.box[3] + 0.3, true), `${s.name}: a house's wall is wider than the house`);
      // its door: on its wall, looking out (at the square: nearer the lot's middle than the house's own middle is)
      const d = b.door;
      assert.ok(W.col.blocked(d.x - d.nx * 0.3, d.z - d.nz * 0.3, true) && !W.col.blocked(d.x + d.nx * 0.4, d.z + d.nz * 0.4, true), `${s.name}: a house's door is not on its wall`);
      assert.ok(flat({ x: d.x + d.nx * 2, z: d.z + d.nz * 2 }, s) < flat({ x: d.x - d.nx * 2, z: d.z - d.nz * 2 }, s), `${s.name}: a house's door does not look at the square`);
      for (const q of s.houses.slice(i + 1)) assert.ok(b.box[0] - q.box[2] >= S.gap - 1e-9 || q.box[0] - b.box[2] >= S.gap - 1e-9 || b.box[1] - q.box[3] >= S.gap - 1e-9 || q.box[1] - b.box[3] >= S.gap - 1e-9, `${s.name}: two houses in each other`);
    });
    assert.ok(s.houses.filter(b => b.hall).length <= 1 && new Set(s.houses.map(b => b.kind)).size >= Math.min(2, s.houses.length), `${s.name}: its houses are all alike, or it has two halls`);
    // no tree of the forest on the lot (the forest keeps clear of a place); the trees on it are the place's own
    // dress (island-kit-places.js): the land's trees between and behind its houses, none on its square, none
    // before a door, none within three metres of a house's wall, none in the yard of a house that has one
    const square = KITS.sites[s.kind].ring - KITS.dress.strip;
    let own = 0;
    for (let ix = Math.floor((s.x - s.r) / 64); ix <= Math.floor((s.x + s.r) / 64); ix++)
      for (let iz = Math.floor((s.z - s.r) / 64); iz <= Math.floor((s.z + s.r) / 64); iz++)
        for (const t of W.trees.cell(ix, iz).trees) {
          if (flat(t, s) > s.r) continue;
          own++;
          assert.ok(t.kind !== 'gold' && KIT_TREES.has(`${t.x},${t.z}`), `${s.name}: a tree of the forest on its lot`);
          assert.ok(flat(t, s) > square + 4, `${s.name}: a tree on its square`);
          for (const b of s.houses) {
            const d = Math.hypot(Math.max(b.box[0] - t.x, 0, t.x - b.box[2]), Math.max(b.box[1] - t.z, 0, t.z - b.box[3]));
            assert.ok(d >= Math.max(3, b.yard || 0) && Math.hypot(b.door.x + b.door.nx * 2 - t.x, b.door.z + b.door.nz * 2 - t.z) > 3, `${s.name}: a tree ${d.toFixed(1)} m from a house, or before its door`);
          }
        }
    assert.ok(own <= KITS.dress.trees[0] + 2, `${s.name}: ${own} trees on its lot`);
    for (const e of [-1, 1]) {
      const px = s.sign.x + (s.sign.nx * e * S.sign.w) / 2, pz = s.sign.z + (s.sign.nz * e * S.sign.w) / 2;
      assert.ok(W.col.blocked(px, pz) && !W.col.blocked(px, pz, true), `${s.name}: the board's post is no small wall`);
      assert.ok(W.roadClear(px, pz, 0.8), `${s.name}: a post of its board stands on the road`);
    }
    const by = W.roadNear(s.sign.x, s.sign.z, 40);
    assert.ok(by && by.edge > 1 && by.edge < 8, `${s.name}: its board stands ${by && by.edge.toFixed(1)} m from the carriageway`);
  }
});

test('a car of the map waits at every place but the start (her own waits there): the Sim makes it a car, on the shoulder off the carriageway, at rest, and she drives it off', () => {
  const sim = new Sim(W);
  assert.equal(sim.cars.length, W.cars.length);
  for (const s of W.sites) {
    if (!s.car) continue;
    const c = sim.cars.find(q => flat(q, s.car) < 0.01), by = W.roadNear(s.car.x, s.car.z, 40);
    assert.ok(c && !c.hers && c.type === S.kinds[s.kind].car, `${s.name}: its car is not in the game`);
    assert.ok(by && by.edge > 2 && by.edge < ISLE.roads.shoulder && W.roadClear(c.x, c.z, 2) && isFree(W, c.x, c.z, 1.2, W.groundAt(c.x, c.z)), `${s.name}: its car stands ${by && by.edge.toFixed(1)} m off the carriageway, or in a wall`);
  }
  play(sim, 2);
  for (const s of W.sites) if (s.car) assert.ok(flat(sim.cars.find(q => q.type === S.kinds[s.kind].car && flat(q, s.car) < 0.5) || { x: 1e9, z: 0 }, s.car) < 0.5, `${s.name}: its car does not stand still`);
  // a village's car: she gets in and drives off along the road
  const v = siteOf('ford'), c = sim.cars.find(q => flat(q, v.car) < 0.5), h = sim.hero;
  stand(sim, c.x - Math.cos(c.yaw) * 1.6, c.z + Math.sin(c.yaw) * 1.6);
  sim.step(input({ use: true }));
  assert.ok(h.inCar && sim.car === c, 'F did not take her into the village\'s car');
  play(sim, 5, input({ throttle: 1 }));
  assert.ok(flat(c, v.car) > 30 && Math.abs(c.y - W.floorAt(c.x, c.z, c.y + 1)) < 0.6, `the village's car drove ${flat(c, v.car).toFixed(0)} m in 5 s`);
});

test('she walks about a place: from its middle to its road; a house stops her; the place is hers to stand in (free ground at its middle)', () => {
  for (const key of ['hope', 'port', 'ford', 'fishers', 'west']) {
    const s = siteOf(key), sim = new Sim(W), h = stand(sim, s.x, s.z);
    assert.ok(isFree(W, s.x, s.z, HERO.r, W.groundAt(s.x, s.z)), `${s.name}: its middle is in a wall`);
    const ok = until(sim, 30, () => { const by = W.roadNear(h.x, h.z, 30); return !!by && by.edge < 0; }, input({ mx: -s.nx, mz: -s.nz, run: true }));
    assert.ok(ok, `${s.name}: she did not reach the road from the lot's middle (she is ${flat(h, s).toFixed(0)} m from it)`);
    // into a house's wall from 3 m before its west side (a house with nothing standing there: by a door stand barrels and benches)
    const west = q => { for (let d = 0.5; d <= 3.5; d += 0.5) if (!isFree(W, q.box[0] - d, q.z, HERO.r, W.groundAt(q.box[0] - d, q.z))) return false; return W.col.blocked(q.box[0] + 0.3, q.z, true); };
    const b = s.houses.find(west);
    assert.ok(b, `${s.name}: no house with its west side open`);
    stand(sim, b.box[0] - 3, b.z);
    play(sim, 3, input({ mx: 1, mz: 0, run: true }));
    assert.ok(h.x < b.box[0] && h.x > b.box[0] - 1.5, `${s.name}: a house did not stop her (she is ${(h.x - b.box[0]).toFixed(2)} m past its wall)`);
  }
});

test('a place is safe: no pack\'s home within a creature\'s leash of its edge, and no creature of a full game stands in one', () => {
  const sim = new Sim(W);
  for (const s of W.sites) {
    const near = Math.min(...PACKS.map(p => flat(p, s)));
    assert.ok(near > s.r + S.zone + MON.leash + MON.spread, `${s.name}: a pack's home ${near.toFixed(0)} m from its middle`);
  }
  // (a villa's grounds are its crowd's, and no pack of the land's stands there: tools/villas-test.js; the town's outer blocks are its packs': tools/town-test.js)
  for (const p of sim.monsters.packs) for (const m of p.members) assert.ok(p.layer === 'villa' || p.layer === 'town' || p.dummy || p.test || W.zoneAt(m.x, m.z) !== 'village', `a ${m.kind} stands in a place`);
});

// ------------------------------------------------------------------ 2. where she rises
test('fallen, she rises in the place nearest to where she fell: by a village in the village, in the crater in a camp, at the start by the start; whole, on free ground, told its name', () => {
  for (const [key, off] of [['ford', 400], ['fishers', 300], ['west', 250], ['hope', 200]]) {
    const s = siteOf(key), sim = new Sim(W), h = sim.hero;
    stand(sim, s.x + s.nx * off, s.z + s.nz * off);
    assert.equal(riseOf(W, h.x, h.z), s.rise, `${off} m behind ${s.name} the nearest place is ${riseOf(W, h.x, h.z).name}`);
    hurtHero(sim, 1e9);
    assert.ok(h.dead > 0);
    play(sim, FIGHT.down + 0.1);
    assert.ok(!h.dead && h.hp === sim.loot.hpMax && flat(h, s.rise) < 6 && isFree(W, h.x, h.z, h.r, h.y) && Math.abs(h.y - W.groundAt(h.x, h.z)) < 0.01, `she did not rise in ${s.name} (${flat(h, s.rise).toFixed(0)} m from it)`);
    assert.ok(told(sim, 'rose').some(e => e.place === s.name) && W.zoneAt(h.x, h.z) === 'village');
  }
  assert.equal(siteOf('hope').rise, startOf(W), 'in Город Надежды she does not rise where the game begins');
});

test('a fall does not carry her over the ring of mountains: in the crater she rises in the crater, outside it outside; fallen in a dungeon, by the place nearest to its door', () => {
  const inner = p => fromMid(p.x, p.z) < RIM.crest;
  for (let k = 0; k < 600; k++) {
    const x = ((k * 7919) % 19000) - 9500 + 0.37, z = ((k * 104729) % 19000) - 9500 + 0.61, at = riseOf(W, x, z);
    assert.equal(inner(at), inner({ x, z }), `fallen at ${x.toFixed(0)}, ${z.toFixed(0)} she rises in ${at.name}, over the mountains`);
    const best = Math.min(...W.sites.filter(s => inner(s) === inner({ x, z })).map(s => flat(s, { x, z })));
    assert.ok(Math.abs(flat(W.sites.find(s => s.rise === at), { x, z }) - best) < 1e-6, 'not the nearest place');
  }
  D.forEach((d, i) => {
    const sim = new Sim(W), h = stand(sim, d.ent.x, d.ent.z);
    assert.equal(riseOf(W, h.x, h.z), riseOf(W, INS[i].x, INS[i].z));
    hurtHero(sim, 1e9);
    play(sim, FIGHT.down + 0.1);
    assert.ok(!h.dead && !W.dunAt(h.x, h.z) && flat(h, riseOf(W, INS[i].x, INS[i].z)) < 6, `fallen in ${d.name} she did not rise by its door's place`);
  });
});

test('online she rises there too, by the server\'s game: a player fallen by a village rises in it, another at the start where the game begins', () => {
  const { room, ps } = roomOf(2), [a, b] = ps, v = siteOf('yar');
  putIn(a.sim.hero, v.x + v.nx * 300, v.z + v.nz * 300);
  steps(room, ps, 5);
  b.sim.hero.safe = 0; // (she has just come in: nothing would hurt her yet)
  hurtHero(a.sim, 1e9);
  hurtHero(b.sim, 1e9);
  assert.ok(a.sim.hero.dead > 0 && b.sim.hero.dead > 0);
  steps(room, ps, Math.ceil((FIGHT.down + 0.3) / TICK));
  assert.ok(!a.sim.hero.dead && flat(a.sim.hero, v.rise) < 6, `the room's player rose ${flat(a.sim.hero, v.rise).toFixed(0)} m from ${v.name}`);
  assert.ok(!b.sim.hero.dead && flat(b.sim.hero, startOf(W)) < 8, 'the player at the start did not rise there');
});

// ------------------------------------------------------------------ 3. the dungeons' doors
test('the six dungeons lie past the island\'s east edge, out at sea, as they are on the old map (the same plans, names, levels); each one\'s door stands at the plan\'s place, in its clearing, looking at its road', () => {
  assert.equal(D.length, 6);
  D.forEach((d, i) => {
    const cfg = DUNGEONS[i], door = planOf(cfg.key), ring = INS[i];
    assert.ok(d.id === cfg.key && d.name === cfg.name && d.lv === cfg.lv && door.kind === 'door' && door.name === cfg.name && DOORS.some(q => q.key === cfg.key), `${cfg.key}: not the plan's dungeon`);
    assert.ok(d.x0 >= ISLE.dens.x0 && d.x0 > G.g.half + 500 && W.seaAt(d.x0 - 100, 0), `${cfg.key} does not lie past the island's edge`);
    assert.ok(ring.x === door.x && ring.z === door.z && ring.di === i && Math.abs(ring.y - W.groundAt(ring.x, ring.z)) < 1e-9 && ring.lv === cfg.lv, `${cfg.key}: its ring is not at its door`);
    assert.ok(W.zoneAt(ring.x, ring.z) === 'village' && isFree(W, ring.x, ring.z, HERO.r, ring.y) && W.waterAt(ring.x, ring.z) < ring.y, `${cfg.name}: its door is not on free dry ground in a clearing`);
    const out = OUTS[i].to, by = W.roadNear(out.x, out.z, 60);
    assert.ok(isFree(W, out.x, out.z, HERO.r, W.groundAt(out.x, out.z)) && by && by.d <= W.roadNear(ring.x, ring.z, 60).d + 0.5, `${cfg.name}: she comes out away from its road`);
    for (let ix = Math.floor((ring.x - 9) / 64); ix <= Math.floor((ring.x + 9) / 64); ix++)
      for (let iz = Math.floor((ring.z - 9) / 64); iz <= Math.floor((ring.z + 9) / 64); iz++)
        for (const t of W.trees.cell(ix, iz).trees) assert.ok(flat(t, ring) > 8, `${cfg.name}: a tree at its door`);
  });
  // (inside one the map answers as a dungeon: its floor, no water, no road; the world's edge leaves her there)
  const d = D[0], p = { x: d.ent.x, z: d.ent.z, y: d.y };
  W.clampEdge(p);
  assert.ok(p.x === d.ent.x && W.groundAt(p.x, p.z) === d.y && W.meshHeightAt(Math.round(p.x / 4) * 4, Math.round(p.z / 4) * 4) === d.y && W.waterAt(p.x, p.z) === -Infinity && !W.seaAt(p.x, p.z) && W.roadNear(p.x, p.z, 50) === null && W.zoneAt(p.x + 30, p.z + 30).startsWith(d.id));
});

test('she steps into each door and is in its dungeon, at its entrance; its creatures stand when she comes; the way back brings her out beside the door', () => {
  D.forEach((d, i) => {
    const sim = new Sim(W);
    assert.equal(sim.monsters.dens[i].packs, null, 'a dungeon\'s creatures stand before anybody came');
    let h = into(sim, INS[i]);
    assert.ok(W.dunAt(h.x, h.z) === d && flat(h, d.ent) < 1 && told(sim, 'dunIn').length === 1 && h.y === d.y, `${d.name}: she did not come in at its entrance`);
    play(sim, 0.5);
    const den = sim.monsters.dens[i];
    assert.ok(den.packs && den.packs.length === d.spots.length && sim.monsters.densUp.includes(den) && sim.monsters.near.some(m => m.grade >= 1), `${d.name}: its creatures did not wake`);
    assert.ok(W.dunAt(h.x, h.z) === d && !h.air, 'she does not stand in the dungeon');
    h = into(sim, OUTS[i]);
    assert.ok(!W.dunAt(h.x, h.z) && flat(h, INS[i]) < DUNGEON.out + 1 && flat(h, INS[i]) > INS[i].r && told(sim, 'dunOut').length === 1, `${d.name}: the way back did not bring her out beside its door`);
    assert.ok(Math.abs(h.y - W.floorAt(h.x, h.z, h.y + 1)) < 0.05 && W.zoneAt(h.x, h.z) === 'village', 'she is not on the ground by the door');
    play(sim, 1);
    assert.ok(!sim.monsters.densUp.length && !sim.monsters.near.some(m => den.packs.some(p => p.members.includes(m))), 'the dungeon is stepped with nobody in it'); // (its own creatures: a land's elite pack may stand by its door)
  });
});

test('a door lets in from its first level: a level-10 hero is refused at the second and let into the first; a seal is shut while its wardens stand and opens when they fall', () => {
  const sim = new Sim(W);
  sim.levels = true;
  setLevel(sim, 10);
  let h = into(sim, INS[1]);
  assert.ok(!W.dunAt(h.x, h.z) && flat(h, INS[1]) < 5 && told(sim, 'dunLocked').some(e => e.lv === DUNGEONS[1].lv[0] && e.name === D[1].name), 'a level-10 hero went into the second dungeon, or was not told why not');
  h = into(sim, INS[0]);
  assert.ok(W.dunAt(h.x, h.z) === D[0], 'a level-10 hero was refused at the first door');
  play(sim, 0.2);
  const d = D[0], den = sim.monsters.dens[0];
  assert.ok(d.gates >= 1 && sim.dungeons.isShut(0, 0) && sealsOf(sim.monsters) & sealBit(0, 0), 'the first dungeon\'s seal is not shut with its wardens standing');
  for (const p of den.packs) if (p.ward !== undefined && d.gmb[0].includes(p.ward)) for (const m of p.members) sim.monsters.damage(m, 1e9, 'hero', false, 'cut');
  play(sim, 0.2);
  assert.ok(!sim.dungeons.isShut(0, 0) && told(sim, 'sealOpen').length === 1, 'its wardens fallen, the seal did not open');
});

test('online the room\'s herd holds the dungeons: two players inside are sent the same creatures, the seal is the room\'s word; the server refuses a level-10 player at the second door', () => {
  const d = D[0], { room, ps, got } = roomOf(2), [a, b] = ps;
  for (const p of ps) setLevel(p.sim, 10);
  putIn(a.sim.hero, d.ent.x, d.ent.z);
  putIn(b.sim.hero, d.ent.x + 3, d.ent.z);
  steps(room, ps, NET.snap * 2);
  const ids = got.map(l => new Set(l.filter(m => m.t === 's').flatMap(m => m.mons.map(w => w[0]))));
  const both = [...ids[0]].filter(id => ids[1].has(id));
  assert.ok(both.length > 3, `the two players are sent ${both.length} creatures in common`);
  const snap = got[0].filter(m => m.t === 's').at(-1);
  assert.ok(snap.sh & sealBit(d.i, 0) && a.sim.dungeons.isShut(d.i, 0) && room.herd.dens[0].packs, 'the seal is not the room\'s word in her game');
  const walk = (p, ring) => {
    const at = ahead(ring, 4);
    putIn(p.sim.hero, at.x, at.z, ring.yaw + Math.PI);
    const dx = ring.x - at.x, dz = ring.z - at.z, n = Math.hypot(dx, dz);
    steps(room, [p], 90, () => input({ mx: dx / n, mz: dz / n }));
  };
  walk(a, INS[1]);
  assert.ok(!W.dunAt(a.sim.hero.x, a.sim.hero.z) && a.sim.events.some(e => e.kind === 'dunLocked'), 'the server let a level-10 player into the second dungeon');
  walk(a, INS[0]);
  assert.ok(W.dunAt(a.sim.hero.x, a.sim.hero.z) === d, 'the server did not let her into the first');
});

// ------------------------------------------------------------------ 5. the portal to Warsaw
test('the portal to Warsaw stands at the plan\'s place by Порт Рассвет; its way is not open yet: she steps at it, stays before it and is told so (once, in Russian on the page)', () => {
  const P = planOf('warsaw'), ring = W.portals.find(p => p.id === 'warsaw_in'), sim = new Sim(W);
  assert.ok(P.kind === 'portal' && ring && ring.closed && ring.x === P.x && ring.z === P.z && ring.di === undefined && ring.name === P.name && ring.lv === P.lv, 'no stone of the portal at the plan\'s place');
  assert.ok(flat(P, planOf('port')) < 2500 && W.zoneAt(ring.x, ring.z) === 'village' && isFree(W, ring.x, ring.z, HERO.r, ring.y), 'it does not stand free in its clearing by Порт Рассвет');
  assert.equal(W.portals.filter(p => p.di === undefined && !p.map).length, 1); // (and the two to the old world by Город Надежды: map-ways-test.js)
  const h = into(sim, ring, 4, 2);
  assert.ok(flat(h, ring) >= ring.r - 0.3 && flat(h, ring) < 5 && !W.dunAt(h.x, h.z), `she is ${flat(h, ring).toFixed(1)} m from the stone: taken somewhere, or not stopped`);
  assert.ok(told(sim, 'wayShut').length === 1 && told(sim, 'wayShut')[0].name === P.name, `told ${told(sim, 'wayShut').length} times that the way is shut`);
  assert.ok(/wayShut: e => `[^`]*[а-я]/.test(fs.readFileSync(new URL('../client/hud.js', import.meta.url), 'utf8')), 'the page has no Russian words for it');
});

// ------------------------------------------------------------------ 4. the packs
test('the packs are the generator\'s, by their lands: a land\'s kinds and tier, levels in the land\'s and in the tier\'s band, rising along the player\'s way', () => {
  const gen = W.packs.filter(p => !p.layer); // (the first zone's own layers: the next test)
  assert.ok(gen.length >= G.packs.length - 8 && gen.length > 250 && W.packsLeft === G.packs.length - gen.length && W.packs.slice(0, gen.length).every(p => !p.layer), `${gen.length} packs of the generator's ${G.packs.length}, or not first in the list`);
  const byLand = new Map();
  // (a villa's packs are its land's kinds some levels over the land's: tools/villas-test.js; the town's, tools/town-test.js)
  for (const p of PACKS.filter(q => q.layer !== 'villa' && q.layer !== 'town')) {
    const L = LANDS.find(l => l.key === p.city), c = Math.round((p.x + G.g.half) / G.g.cell) + Math.round((p.z + G.g.half) / G.g.cell) * G.g.n;
    assert.ok(L && LANDS[G.land[c]] === L, `a pack of ${p.city} stands in ${LANDS[G.land[c]].key}`);
    assert.ok(L.kinds.some(k => k[0] === p.kind) && SPECIES[p.kind].tier === p.tier && p.tier === L.tier, `a ${p.kind} (${p.tier}) in ${L.key} (${L.tier})`);
    const lo = Math.max(L.lv[0], BANDS[p.tier][0]), hi = Math.min(L.lv[1], BANDS[p.tier][1]);
    assert.ok(p.lv >= Math.min(lo, hi) && p.lv <= Math.max(hi, BANDS[p.tier][0]) && p.lv >= BANDS[p.tier][0] && p.lv <= BANDS[p.tier][1], `a ${p.kind} of level ${p.lv} in ${L.key} (${L.lv}; its tier's ${BANDS[p.tier]})`);
    (byLand.get(L) || byLand.set(L, []).get(L)).push(p);
  }
  for (const L of LANDS.filter(l => l.tier)) assert.ok((byLand.get(L) || []).length >= 3, `${L.key} has ${(byLand.get(L) || []).length} packs`);
  // (the first land: the weakest by the start, the stronger further along the way)
  const hope = byLand.get(LANDS.find(l => l.key === 'hope')), S0 = startOf(W), nearest = hope.reduce((a, p) => (flat(p, S0) < flat(a, S0) ? p : a));
  assert.ok(nearest.lv <= 4 && Math.max(...hope.map(p => p.lv)) >= 8, `the pack nearest the start is of level ${nearest.lv}`);
});

test('the first zone has packs of its own: young ones of levels 1–2 round the village of Hope off her first way (a lone one in sight of it), and more between the generator\'s, a pack near wherever she stands, the levels rising along her way', () => {
  const F = ISLE.packs.first, Z = ISLE.packs.zone, home = siteOf(ISLE.start.place), S0 = W.start;
  const young = W.packs.filter(p => p.layer === 'first'), zone = W.packs.filter(p => p.layer === 'zone');
  // the young: round the village, weak, small, wolves the most (the first task: 15 wolves)
  assert.equal(young.length, F.n, `${young.length} young packs`);
  const arrive = { x: S0.x + Math.sin(S0.yaw) * ARRIVE.far, z: S0.z + Math.cos(S0.yaw) * ARRIVE.far };
  const offWay = p => { const dx = home.x - arrive.x, dz = home.z - arrive.z, t = Math.max(0, Math.min(1, ((p.x - arrive.x) * dx + (p.z - arrive.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(p.x - arrive.x - dx * t, p.z - arrive.z - dz * t); };
  for (const p of young) {
    const d = flat(p, home);
    assert.ok(d >= F.ring[0] - 1 && d <= F.ring[1] + 1 && p.lv <= 2 && p.size >= 1 && p.size <= 2 && F.kinds.includes(p.kind) && p.city === 'hope', `a young ${p.kind} of level ${p.lv} ×${p.size} ${d.toFixed(0)} m from the village`);
    assert.ok(offWay(p) > F.way, `a young ${p.kind} ${offWay(p).toFixed(0)} m from her first way`);
  }
  assert.ok(young[0].size === 1 && offWay(young[0]) < F.seen, `no lone one in sight of her first way (the nearest ${offWay(young[0]).toFixed(0)} m off it)`);
  assert.ok(young.filter(p => p.kind === 'wolf').length >= F.n / 2, 'the young are not mostly wolves');
  // the zone's: only in its lands, out of the young ones' ring, their kinds the land's, no wall within a pack's spread and stroll
  for (const p of zone) {
    assert.ok(p.city in Z.lands && flat(p, home) > F.ring[1] && LANDS.find(L => L.key === p.city).kinds.some(k => k[0] === p.kind), `a ${p.kind} of the zone in ${p.city}, ${flat(p, home).toFixed(0)} m from the village`);
    assert.ok(isFree(W, p.x, p.z, WILDS.clear, W.groundAt(p.x, p.z) + 0.5), `a wall by the home of a ${p.kind} of the zone`);
  }
  // a pack near wherever she stands on the zone's open land: points every 200 m, the nearest pack's home (before: ~800 m apart)
  const near = [];
  for (let x = -W.edge; x < W.edge; x += 200)
    for (let z = -W.edge; z < W.edge; z += 200) {
      const L = LANDS[G.land[Math.round((x + G.g.half) / G.g.cell) + Math.round((z + G.g.half) / G.g.cell) * G.g.n]];
      if (!L || !(L.key in Z.lands) || W.seaAt(x, z) || W.waterAt(x, z) > W.groundAt(x, z) || W.zoneAt(x, z) === 'village') continue;
      near.push(Math.min(...W.packs.map(p => flat(p, { x, z }))));
    }
  near.sort((a, b) => a - b);
  const median = near[near.length >> 1], p90 = near[Math.floor(near.length * 0.9)];
  assert.ok(median < 260 && p90 < 420, `the nearest pack: ${median.toFixed(0)} m at the median, ${p90.toFixed(0)} m for nine in ten`);
  // the levels rise along her way: by the km from the start, the mean level of the zone's lands' packs
  const byKm = [];
  for (const p of W.packs) if (p.city in Z.lands) (byKm[Math.floor(flat(p, S0) / 1000)] ||= []).push(p.lv);
  const mean = byKm.map(a => (a ? a.reduce((s, v) => s + v, 0) / a.length : 0)).filter(Boolean);
  // (rising, but where it has reached the zone's top: the fields along the far roads stand at their land's highest level)
  assert.ok(mean.every((m, i) => i === 0 || m > mean[i - 1] || m === Math.max(...mean)) && mean[0] < 3 && mean.at(-1) > 17, `the levels by km from the start: ${mean.map(m => m.toFixed(1)).join(' ')}`);
  console.log(`      (${young.length} young packs, ${zone.length} of the zone; the nearest pack ${median.toFixed(0)} m at the median, ${p90.toFixed(0)} m for nine in ten; levels by km: ${mean.map(m => m.toFixed(0)).join(' ')})`);
});

test('a pack stands where it may: in no place, off the roads, out of the water, all on one bank, on no wall nor steep land, apart from the others; in the game its creatures stand round it', () => {
  const sim = new Sim(W), P = ISLE.packs;
  assert.equal(sim.monsters.packs.length, W.packs.length);
  PACKS.forEach((p, i) => {
    assert.ok((p.layer === 'villa' || p.layer === 'town' || !['village', 'water'].includes(W.zoneAt(p.x, p.z))) && !W.seaAt(p.x, p.z) && W.waterAt(p.x, p.z) < W.groundAt(p.x, p.z), `a pack of ${p.city} in a place or in water`);
    assert.ok(W.roadClear(p.x, p.z, P.clear - 0.01) && !W.riverAt(p.x, p.z, P.water - 0.01) && (p.y !== undefined || !W.col.blocked(p.x, p.z, true)), `a pack of ${p.city} on a road, by a river or in a wall`);
    assert.ok(Math.abs(p.x) < W.edge - 60 && Math.abs(p.z) < W.edge - 60 && !W.dunAt(p.x, p.z));
    // (a villa's crowd stands close together on its grounds, and its rooms' packs in its rooms: tools/villas-test.js; the town's in its streets and houses: tools/town-test.js;
    // a glen's groups every few steps of its bed, on a short leash, and a nook's: tools/glens-test.js; the fields along
    // the ways one after another, over two aggros apart: tools/hunt-test.js)
    const near = o => o.layer === 'villa' || o.layer === 'town' || o.layer === 'glen' || o.layer === 'nook' || o.layer === 'field';
    for (const q of PACKS.slice(i + 1)) assert.ok(near(p) || near(q) || flat(p, q) > 2 * MON.leash, `two packs ${flat(p, q).toFixed(0)} m apart`);
    const g = sim.monsters.packs[i], T = TIER[p.tier].pack;
    assert.ok(g.x === p.x && g.z === p.z && g.kind === p.kind && g.lv === p.lv && (p.size ? g.members.length === p.size : g.members.length >= T[0] && g.members.length <= T[1]), 'the game\'s pack is not the map\'s');
    for (const m of g.members) {
      assert.ok(m.lv === p.lv && (m.kind === p.kind || m.kind === p.shot) && flat(m, p) < MON.spread + MON.room + 1 && W.waterAt(m.x, m.z) < W.groundAt(m.x, m.z) + ISLE.wade, `a ${m.kind} of ${p.city} stands ${flat(m, p).toFixed(1)} m from its pack's place, or in deep water`);
      const r = W.riverAt(m.x, m.z, 40), home = W.riverAt(p.x, p.z, 40);
      if (r && home && r.d < 40 && home.d < 40 && Math.abs(r.wl - home.wl) < 0.5) assert.equal(r.side, home.side, `a ${m.kind} of ${p.city} stands across the river from its pack's place`);
    }
  });
});

test('a pack fights her on the island: by a pack of the first land its creatures go for her and strike; with levels, a pack of a tier her level has not opened does not live for her', () => {
  const sim = new Sim(W), h = sim.hero, S0 = startOf(W);
  const p = sim.monsters.packs.filter(q => q.city === 'hope' && q.kind === 'wolf').reduce((a, q) => (flat(q, S0) < flat(a, S0) ? q : a));
  stand(sim, p.x + 7, p.z);
  const struck = until(sim, 25, () => h.hp < sim.loot.hpMax);
  assert.ok(struck && sim.monsters.near.some(m => m.foe === 'hero' && p.members.includes(m)), 'the wolves by the start did not go for her and strike her');
  // she strikes back: a blow lands
  const m = p.members.find(q => !q.dead), before = sim.monsters.struck;
  until(sim, 10, () => sim.monsters.struck > before, () => input({ attack: true, aim: Math.atan2(m.x - h.x, m.z - h.z) }));
  assert.ok(sim.monsters.struck > before, 'her blow did not land on a wolf');
  // with levels: level 1 by a pack of the canyons (tier C)
  const low = new Sim(W);
  low.levels = true;
  const c = low.monsters.packs.find(q => q.tier === 'C');
  stand(low, c.x + 7, c.z);
  play(low, 3);
  assert.ok(!low.monsters.near.some(q => c.members.includes(q)) && low.hero.hp === low.loot.hpMax, 'a pack of a tier her level has not opened lives for her');
  setLevel(low, 30);
  play(low, 1);
  assert.ok(low.monsters.near.some(q => c.members.includes(q)), 'at level 30 the canyons\' pack does not live for her');
});

test('online the room\'s herd has the same packs from the same seed; a step of a full room (NET.players) among them, everybody striking, takes well under a step\'s time', () => {
  const { room, ps } = roomOf(NET.players), sim = new Sim(W);
  assert.equal(room.herd.packs.length, sim.monsters.packs.length);
  room.herd.packs.forEach((p, i) => {
    const q = sim.monsters.packs[i];
    assert.ok(p.x === q.x && p.z === q.z && p.kind === q.kind && p.lv === q.lv && p.members.length === q.members.length && p.members.every((m, k) => m.x === q.members[k].x && m.z === q.members[k].z), 'the room\'s pack is not the game\'s');
  });
  // the players by the packs of two lands that lie thickest (each by a pack of her own)
  // the players by the biggest packs of the first lands, each by a pack of her own and of its level (the fight lasts)
  const homes = room.herd.packs.filter(p => p.members.length >= 3).slice(0, NET.players);
  assert.equal(homes.length, NET.players);
  ps.forEach((p, i) => (setLevel(p.sim, homes[i].lv), putIn(p.sim.hero, homes[i].x + 6, homes[i].z), (p.sim.hero.safe = 0)));
  const keys = (j, i) => input({ mx: Math.sin(i / 30 + j), mz: Math.cos(i / 30 + j), attack: i % 10 === j % 10, aim: (i + j) * 0.7 });
  steps(room, ps, 60, keys);
  const t0 = performance.now();
  steps(room, ps, 600, keys);
  const ms = (performance.now() - t0) / 600;
  console.log(`      (a step of ${NET.players} players and ${room.herd.near.length} living creatures of the island: ${ms.toFixed(2)} ms)`);
  assert.ok(room.herd.near.length >= 2 * NET.players && room.herd.near.some(m => m.foe) && ms < 4, `a step takes ${ms.toFixed(2)} ms with ${room.herd.near.length} creatures`);
});

test('nobody near: the island\'s packs cost a step nothing to speak of (a pack far from her is not stepped)', () => {
  const sim = new Sim(W);
  stand(sim, siteOf('hope').x, siteOf('hope').z);
  play(sim, 1);
  assert.equal(sim.monsters.near.filter(m => !m.dummy).length, 0);
  const t0 = performance.now();
  play(sim, 10);
  const ms = (performance.now() - t0) / (10 / TICK);
  assert.ok(ms < 0.5, `a step with ${W.packs.length} packs far off takes ${ms.toFixed(3)} ms`);
});

let failed = 0;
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
