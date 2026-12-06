// The island's places, run in Node with no browser:  node tools/island-places-test.js ["a part of a test's name"]
// Slice 4 of the island (shared/island.js): the plan's towns, villages and camps built by one template each
// (shared/island-places.js: a level lot by the road, houses, the name's board, a waiting car; safe), where she rises
// (the nearest place, alone and online), the six dungeons' doors (the deep map's: shared/map-ways.js deepWays; the
// island lays no dungeon of its own), the portal to Warsaw's stone (its way not open yet), the packs by their
// lands' tiers and the first zone's own (shared/island-packs.js; the game's alone and the room's herd). Every place is found by what it is
// (the generator's G.places by key and kind); nothing here uses luck.
import assert from 'node:assert/strict';
import { TICK, NET, HERO } from '../shared/config/core.js';
import { beastOf, formSub } from '../shared/subs.js';
import { WILD } from '../shared/config/forms.js';
import { ridgeAt } from '../shared/worldgen/plan.js';
import { ISLE } from '../shared/config/island.js';
import { KITS, HOUSES } from '../shared/config/kits.js';
import { houseAt } from '../shared/island-places.js';
import { LANDS, PLACES, RIM, RIDGE, fromMid } from '../shared/config/worldgen.js';
import { MON, FIGHT, TIER, WILDS } from '../shared/config/bestiary.js';
import { DUNGEONS } from '../shared/config/dungeon.js';
import { ARRIVE } from '../shared/config/quests.js';
import { BANDS } from '../shared/config/progress.js';
import { DEEP, DEEP_MAP } from '../shared/config/deep.js';
import { deepWay } from '../shared/deep-map.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { floorAt, isFree, startOf, riseOf } from '../shared/map.js';
import { hurtHero } from '../shared/life.js';
import { setLevel } from '../shared/progress.js';
import { packInput } from '../shared/protocol.js';
import { buildIsland } from '../shared/island.js';
import { Room } from '../server/room.js';
// a land's own kind (LANDS kinds), or its guest: another land's kind in the form of this land's band (config/forms.js WILD)
const ofLand = (L, kind, sub) => L.kinds.some(k => k[0] === kind && (k[2] || undefined) === sub) || (WILD[L.key] || []).some(([k, f]) => k === kind && formSub(k, f) === sub);

const T0 = performance.now(), W = buildIsland(), BUILT = performance.now() - T0, G = W.island, S = ISLE.sites;
const tests = [], test = (name, fn) => tests.push({ name, fn });
const input = over => ({ ...NO_INPUT, ...over });
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const KIT_TREES = new Set(W.kits.trees.map(t => `${t.x},${t.z}`)); // (the trees the kits planted: shared/island-kits.js)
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
const D = W.dungeons;
const ahead = (p, m) => ({ x: p.x + Math.sin(p.yaw) * m, z: p.z + Math.cos(p.yaw) * m }); // (a ring faces the way one comes to it)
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
  assert.equal(plan.length, PLACES.length - 1, 'the plan\'s places are not all of the kinds that are built'); // (but the mine's door: the mine's builder's)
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
    // (a lot the town of Hope has taken has no houses of its own: the town's are its, hope-town.js, tools/hope-test.js)
    assert.ok(s.town ? !s.houses.length : s.houses.length >= K.houses - 2 && s.houses.length >= 2, `${p.name}: ${s.houses.length} houses of ${K.houses}`);
    assert.ok(s.sign.name === p.name && flat(s.sign, s) < s.r + 30 && (p.kind === 'start' ? s.car === null : s.car && W.cars.includes(s.car)), `${p.name}: no board, or no car of the map`);
    houses += s.houses.length;
  }
  assert.ok((siteOf('hope').town ? W.hopeTown.houses.length >= 40 : siteOf('hope').houses.length >= 6) && siteOf('harbour').houses.length >= S.kinds.hub.houses - 2, 'Город Надежды or Тихая Гавань is no town');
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
    for (let ix = Math.floor((s.x - s.r) / 64); ix <= Math.floor((s.x + s.r) / 64) && !s.town; ix++) // (the town of Hope's lot: its trees are the town's)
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
  for (const key of ['hope', 'harbour', 'ford', 'fishers', 'west'].filter(k => !siteOf(k).town)) { // (the town of Hope is walked by tools/hope-test.js)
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
test('fallen, she rises in the place nearest to where she fell: by a village in the village, in the crater in its camp, at the port where the game begins; whole, on free ground, told its name', () => {
  for (const [key, off] of [['ford', 150], ['fishers', 200], ['west', 100], ['hope', 150]]) {
    const s = siteOf(key), sim = new Sim(W), h = sim.hero;
    stand(sim, s.x + s.nx * off, s.z + s.nz * off);
    assert.equal(riseOf(W, h.x, h.z), s.rise, `${off} m behind ${s.name} the nearest place is ${riseOf(W, h.x, h.z).name}`);
    hurtHero(sim, 1e9);
    assert.ok(h.dead > 0);
    play(sim, FIGHT.down + 0.1);
    assert.ok(!h.dead && h.hp === sim.loot.hpMax && flat(h, s.rise) < 6 && isFree(W, h.x, h.z, h.r, h.y) && Math.abs(h.y - W.groundAt(h.x, h.z)) < 0.01, `she did not rise in ${s.name} (${flat(h, s.rise).toFixed(0)} m from it)`);
    assert.ok(told(sim, 'rose').some(e => e.place === s.name) && W.zoneAt(h.x, h.z) === 'village');
  }
  assert.equal(siteOf('harbour').rise, startOf(W), 'in Тихая Гавань she does not rise where the game begins');
});

test('a fall does not carry her over the mountains: in the crater she rises in the crater, outside it outside; west of the ridge on the west way, east of it on the east', () => {
  const inner = p => fromMid(p.x, p.z) < RIM.crest;
  // (by the ridge's whole length, clear of its own width: -1 west of it, 1 east; 0: at its ends, in a pass, nowhere near)
  const flank = p => { const R = ridgeAt(p.x, p.z); return R.end < 1 || Math.abs(R.d) < RIDGE.half ? 0 : R.d > 0 ? 1 : -1; };
  let west = 0, east = 0;
  for (let k = 0; k < 900; k++) {
    const x = ((k * 7919) % 9400) - 4700 + 0.37, z = ((k * 104729) % 9400) - 4700 + 0.61, at = riseOf(W, x, z), site = W.sites.find(s => s.rise === at);
    assert.equal(inner(site), inner({ x, z }), `fallen at ${x.toFixed(0)}, ${z.toFixed(0)} she rises in ${at.name}, over the ring of mountains`);
    assert.ok(flank({ x, z }) * flank(site) >= 0, `fallen at ${x.toFixed(0)}, ${z.toFixed(0)} she rises in ${at.name}, over the ridge`);
    if (flank({ x, z }) < 0) west++;
    if (flank({ x, z }) > 0) east++;
    const best = Math.min(...W.sites.filter(s => inner(s) === inner({ x, z }) && flank(s) * flank({ x, z }) >= 0).map(s => flat(s, { x, z })));
    assert.ok(Math.abs(flat(site, { x, z }) - best) < 1e-6, 'not the nearest place on her side of the mountains');
  }
  assert.ok(west > 40 && east > 40, `${west} falls west of the ridge, ${east} east of it`);
  // (a fall by the ridge's west foot, the east way's town nearer across it: she rises on the west way)
  const foot = { x: RIDGE.pts[3][0] - RIDGE.half - 60, z: RIDGE.pts[3][1] };
  assert.ok(flank(W.sites.find(s => s.rise === riseOf(W, foot.x, foot.z))) <= 0, 'fallen at the ridge\'s west foot she rises east of it');
});

test('online she rises there too, by the server\'s game: a player fallen by a village rises in it, another at the start where the game begins', () => {
  const { room, ps } = roomOf(2), [a, b] = ps, v = siteOf('gat');
  putIn(a.sim.hero, v.x + v.nx * 150, v.z + v.nz * 150);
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
test('the island lays no dungeon of its own: the six (MID\'s plans) are the deep map\'s, their doors at the plan\'s places (W.dunDoors: map-ways.js deepWays), each its dungeon\'s name and levels, its mouth before where she stands, looking back at her', () => {
  assert.ok(D.length === 0 && W.dunAt(W.start.x, W.start.z) === null && !W.portals.some(p => p.di !== undefined), 'the island lays a dungeon of its own');
  const doors = DEEP.map(c => W.portals.find(p => p.map === 'deep' && p.key === deepWay(c.key)));
  doors.forEach((p, i) => {
    const c = DEEP[i], at = W.dunDoors[c.key];
    assert.ok(p && p.name === c.name && p.lv === c.lv && p.need === c.lv[0] && p.dun === c.key, `${c.key}: no door`);
    assert.ok(p.to.x === at.x && p.to.z === at.z && Math.abs(flat(p, at) - DEEP_MAP.door.ahead) < 1e-6 && Math.cos(p.yaw - at.yaw) < -0.999, `${p.name}: its mouth is not ${DEEP_MAP.door.ahead} m before where the plan has her stand, looking back at her`);
    assert.ok(isFree(W, p.to.x, p.to.z, HERO.r, W.groundAt(p.to.x, p.to.z)), `${p.name}: one who comes back does not stand free before it`);
  });
});

test('online the server lets her through a door from its first level: a level-10 player is refused at Янтарный лабиринт\'s door (told from which), one of level 12 goes into Казематы крепости (told the way: her page loads the deep map)', () => {
  const { room, ps } = roomOf(2), [a, b] = ps;
  setLevel(a.sim, 10);
  setLevel(b.sim, 12);
  const walk = (p, ring) => {
    const at = ahead(ring, 4);
    putIn(p.sim.hero, at.x, at.z, ring.yaw + Math.PI);
    const dx = ring.x - at.x, dz = ring.z - at.z, n = Math.hypot(dx, dz);
    steps(room, [p], 90, () => input({ mx: dx / n, mz: dz / n }));
  };
  const door = k => W.portals.find(p => p.key === deepWay(k));
  walk(a, door('wars'));
  assert.ok(a.sim.events.some(e => e.kind === 'dunLocked' && e.lv === 20) && !a.sim.events.some(e => e.kind === 'mapWay'), 'the server let a level-10 player through the Labyrinth\'s door');
  walk(b, door('bobr'));
  assert.ok(b.sim.events.some(e => e.kind === 'mapWay' && e.map === 'deep' && e.key === deepWay('bobr')), 'the server did not let a level-12 player through the Casemates\' door');
});

test('W.dunDoors names where she stands before each dungeon\'s door of the plan: the six keys, each at its place on dry free ground, facing a door with free room behind it', () => {
  assert.deepEqual(Object.keys(W.dunDoors).sort(), DUNGEONS.map(d => d.key).sort());
  for (const cfg of DUNGEONS) {
    const d = W.dunDoors[cfg.key], p = G.places.find(q => q.kind === 'door' && q.key === cfg.key);
    assert.ok(d.x === p.x && d.z === p.z && d.y === W.groundAt(d.x, d.z) && Number.isFinite(d.yaw), `${cfg.key}: not at the plan's place, or not on its ground`);
    assert.ok(!W.col.blocked(d.x, d.z) && W.waterAt(d.x, d.z) < d.y, `${cfg.key}: she stands in a wall or in water`); // (a door at its lane's very end: she stands on the lane's last metres)
    // (9 m behind the door no trunk stands, and the land there is no lower than she is by more than a step a metre)
    for (let k = 2; k <= ISLE.dens.room; k += 1) {
      const x = d.x + Math.sin(d.yaw) * k, z = d.z + Math.cos(d.yaw) * k;
      assert.ok(W.trees.cell(Math.floor(x / 64), Math.floor(z / 64)).trees.every(t => Math.hypot(t.x - x, t.z - z) > 3), `${cfg.key}: a tree stands where its door is to be`);
      assert.ok(W.heightAt(x, z) > d.y - k * 0.3 && W.waterAt(x, z) < W.heightAt(x, z), `${cfg.key}: the land falls away, or is water, behind its door`);
    }
  }
});

// ------------------------------------------------------------------ 5. the portal to Warsaw
// ------------------------------------------------------------------ 4. the packs
test('the packs are the generator\'s, by their lands: a land\'s kinds and tier, levels in the land\'s and in the tier\'s band, rising along the player\'s way', () => {
  const gen = W.packs.filter(p => !p.layer); // (the first zone's own layers: the next test)
  assert.ok(gen.length >= G.packs.length * 0.8 && gen.length > 150 && W.packsLeft === G.packs.length - gen.length && W.packs.slice(0, gen.length).every(p => !p.layer), `${gen.length} packs of the generator's ${G.packs.length}, or not first in the list`);
  const byLand = new Map();
  // (a villa's packs are its land's kinds some levels over the land's: tools/villas-test.js; the town's, tools/town-test.js)
  for (const p of PACKS.filter(q => q.layer !== 'villa' && q.layer !== 'town' && q.layer !== 'first')) { // (and the young ones round Город Надежды are of her level as she arrives: the next test)
    const L = LANDS.find(l => l.key === p.city), c = Math.round((p.x + G.g.half) / G.g.cell) + Math.round((p.z + G.g.half) / G.g.cell) * G.g.n;
    // (a glen is one place with one land's creatures, its head's: its lower end may run out into the next land)
    assert.ok(L && (LANDS[G.land[c]] === L || p.layer === 'glen'), `a pack of ${p.city} stands in ${LANDS[G.land[c]].key}`);
    assert.ok(ofLand(L, p.kind, p.sub) && beastOf(p.kind, p.sub).tier === p.tier && BANDS[p.tier][0] <= L.lv[1] && BANDS[p.tier][1] >= L.lv[0], `a ${p.kind} (${p.tier}) in ${L.key} (${L.tier})`); // (its tier's levels meet its land's: the ice land's cerberus is of tier A, from level 45)
    const lo = Math.max(L.lv[0], BANDS[p.tier][0]), hi = Math.min(L.lv[1], BANDS[p.tier][1]);
    assert.ok(p.lv >= Math.min(lo, hi) && p.lv <= Math.max(hi, BANDS[p.tier][0]) && p.lv >= BANDS[p.tier][0] && p.lv <= BANDS[p.tier][1], `a ${p.kind} of level ${p.lv} in ${L.key} (${L.lv}; its tier's ${BANDS[p.tier]})`);
    (byLand.get(L) || byLand.set(L, []).get(L)).push(p);
  }
  for (const L of LANDS.filter(l => l.tier)) assert.ok((byLand.get(L) || []).length >= 3, `${L.key} has ${(byLand.get(L) || []).length} packs`);
  // (the first land: the weakest by the start, the stronger further along the way)
  const hope = byLand.get(LANDS.find(l => l.key === 'hope')), S0 = startOf(W), nearest = hope.reduce((a, p) => (flat(p, S0) < flat(a, S0) ? p : a));
  assert.ok(nearest.lv <= 6 && Math.max(...hope.map(p => p.lv)) >= 9, `the pack nearest the start is of level ${nearest.lv}`);
});

test('the lands have packs of their own: young ones of her level as she arrives round Город Надежды off her way up the Tract (a lone one in sight of it), and more between the generator\'s in every land, a pack near wherever she stands; on the south coast the levels rise along her way', () => {
  const F = ISLE.packs.first, Z = ISLE.packs.zone, home = siteOf(ISLE.home), S0 = W.start, tract = W.roads.find(r => r.id === 'tract').pts, homeLand = LANDS[G.land[Math.round((home.x + G.g.half) / G.g.cell) + Math.round((home.z + G.g.half) / G.g.cell) * G.g.n]].key;
  const young = W.packs.filter(p => p.layer === 'first'), zone = W.packs.filter(p => p.layer === 'zone');
  // the young: round the village, weak, small, wolves the most (the first task: 15 wolves)
  assert.equal(young.length, F.n, `${young.length} young packs`);
  const [ax, az] = tract[Math.max(0, tract.length - 1 - Math.round(ARRIVE.far / 10))], arrive = { x: ax, z: az }; // (the Tract's last stretch before the town)
  const offWay = p => { const dx = home.x - arrive.x, dz = home.z - arrive.z, t = Math.max(0, Math.min(1, ((p.x - arrive.x) * dx + (p.z - arrive.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(p.x - arrive.x - dx * t, p.z - arrive.z - dz * t); };
  for (const p of young) {
    const d = flat(p, home);
    assert.ok(d >= F.ring[0] - 1 && d <= F.ring[1] + 1 && F.lv.includes(p.lv) && p.size >= 1 && p.size <= 2 && F.kinds.includes(p.kind) && p.city === homeLand, `a young ${p.kind} of level ${p.lv} ×${p.size} ${d.toFixed(0)} m from the village`);
    assert.ok(offWay(p) > F.way, `a young ${p.kind} ${offWay(p).toFixed(0)} m from her first way`);
  }
  assert.ok(young[0].size === 1 && offWay(young[0]) < F.seen, `no lone one in sight of her first way (the nearest ${offWay(young[0]).toFixed(0)} m off it)`);
  assert.ok(young.filter(p => p.kind === 'wolf').length >= F.n / 2, 'the young are not mostly wolves');
  // the zone's: only in its lands, out of the young ones' ring, their kinds the land's, no wall within a pack's spread and stroll
  for (const p of zone) {
    assert.ok(p.city in Z.lands && flat(p, home) > F.ring[1] && ofLand(LANDS.find(L => L.key === p.city), p.kind, p.sub), `a ${p.kind} of the zone in ${p.city}, ${flat(p, home).toFixed(0)} m from the village`);
    // (a trunk or a post is no wall to a creature, monster-walk.js outOfWalls: island-packs.js room asks for walls as it does)
    assert.ok(!W.col.resolve({ x: p.x, z: p.z }, WILDS.clear + 0.5, -Infinity, true), `a wall by the home of a ${p.kind} of the zone`);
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
  for (const p of W.packs) if (ISLE.packs.near.includes(p.city) && p.layer !== 'first' && !p.dummy && !p.test) (byKm[Math.floor(flat(p, S0) / 1000)] ||= []).push(p.lv);
  const mean = byKm.map(a => (a ? a.reduce((s, v) => s + v, 0) / a.length : 0)).filter(Boolean);
  // (rising, but where it has reached the zone's top: the fields along the far roads stand at their land's highest level)
  assert.ok(mean.every((m, i) => i === 0 || m > mean[i - 1] || m === Math.max(...mean)) && mean[0] < 8 && mean.at(-1) > 13, `the levels by km from the start: ${mean.map(m => m.toFixed(1)).join(' ')}`);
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
    // (the zone's own packs stand ISLE.packs.zone.apart m apart, under two leashes on purpose: a fight may wake the next, the danger of a field)
    for (const q of PACKS.slice(i + 1)) assert.ok(near(p) || near(q) || flat(p, q) > (p.layer === 'zone' || q.layer === 'zone' ? P.zone.apart - 0.01 : 2 * MON.leash), `two packs ${flat(p, q).toFixed(0)} m apart`);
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
