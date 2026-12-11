// The half-abandoned town by Город Надежды (shared/town.js, its houses shared/town-parts.js, its numbers
// config/town.js), run in Node with no browser:  node tools/town-test.js ["a part of a test's name"]
// Where it stands (by the start's village, on level dry ground, clear of the roads, the portals, the drill line, the
// test field and the stops), what it is (a plaza, its blocks, houses with doors and stairs), and that it is played:
// a bot runs by her keys from where the game begins into its core and through every outer block (no spot she is stuck
// at), up every house to its top, into a wall that stops her; its packs are in the outer blocks and none on the plaza;
// a creature inside a house comes out of its door to her; its chests lie in its outer houses.
// And the small happenings by the first zone's roads (shared/road-events.js, config/road-events.js): one begins on the
// road ahead of her as she runs along it, is won when its creatures are felled (its reward hers, told) or is over
// unmet when she leaves it behind; the same trip, the same happenings. Nothing uses luck.
import assert from 'node:assert/strict';
import { HOPE_WALL } from '../shared/config/hope-town.js';
import { TOWN } from '../shared/config/town.js';
import { ISLE } from '../shared/config/island.js';
import { HERO } from '../shared/config/core.js';
import { SPECIES } from '../shared/config/bestiary.js';
import { ROAD_EVENTS } from '../shared/config/road-events.js';
import { setLevel } from '../shared/progress.js';
import { isFree, startOf, carStartOf } from '../shared/map.js';
import { buildIsland } from '../shared/island.js';
import { frameOf, doorOf, roofed, partsOf, leastLen } from '../shared/town-parts.js';
import { houseAt } from '../shared/town.js';
import { spotsOf, keyAt } from '../shared/chests.js';
import { W, test, run, alone, stand, input, play, until, flat, beast } from './lib/isle.js';
import { wayOver, follow, wayUp } from './lib/town-bot.js';

const T = W.town, mid = T ? { x: (T.plaza[0] + T.plaza[2]) / 2, z: (T.plaza[1] + T.plaza[3]) / 2 } : null;
const outer = T ? T.blocks.filter(b => b.ring === 2) : [];
/** She runs from a place to another by the way a bot finds; {ok, at, secs}, or a way not found. */
const runTo = (sim, to, pad = 40) => {
  const way = wayOver(W, sim.hero, to, 1, pad);
  if (!way) return { ok: false, at: sim.hero, none: true };
  return follow(sim, way.filter((p, i) => i % 3 === 0 || i === way.length - 1));
};

test('the town stands by the start\'s village, on level dry ground, clear of the roads, the portals, the drill line, the test field, the stops and the start', () => {
  assert.ok(T, 'no room was found for the town');
  const home = W.sites.find(s => s.key === ISLE.home), d = flat(T, home);
  assert.ok(d >= TOWN.find.from && d <= TOWN.find.to, `the town is ${Math.round(d)} m from the village`);
  console.log(`      the town: ${Math.round(T.x)}, ${Math.round(T.z)}, ${Math.round(d)} m from the village (${Math.round(flat(T, startOf(W)))} m from where the game begins), its level ${T.y} m; ${T.blocks.length} blocks, ${T.houses.length} houses, ${T.parts.length} boxes`);
  // (every thing of the start: its own round, the town's round and a few metres between them)
  const keep = [[startOf(W), 2], [carStartOf(W), 3], [W.start, 2], ...W.portals.map(p => [p, 6]), ...W.drill.list.map(q => [q, SPECIES[q.kind].r * q.k + 2]), ...W.packs.filter(p => p.layer === 'test').map(p => [p, 8]), ...W.stops.map(s => [s, s.r]), [W.dailyStone, 4]];
  for (const [p, r] of keep) assert.ok(flat(p, T) > T.r + r + 5, `something of the start stands in the town: ${JSON.stringify([Math.round(p.x), Math.round(p.z)])}, ${Math.round(flat(p, T))} m from its middle`);
  for (const s of W.sites) if (s.key !== ISLE.home) assert.ok(flat(s, T) > s.r + T.r, `the town is on ${s.name}`);
  // (its ground: level at its own height out to its paving's edge, dry, no road on it)
  for (let a = -T.r; a <= T.r; a += 6)
    for (let b = -T.r; b <= T.r; b += 6) {
      if (a * a + b * b > (T.r - 8) ** 2) continue;
      const x = T.x + a, z = T.z + b;
      assert.ok(Math.abs(W.groundAt(x, z) - T.y) < 0.05, `the ground at ${Math.round(a)}, ${Math.round(b)} is not the town's level: ${W.groundAt(x, z).toFixed(2)} (its level ${T.y})`);
      assert.ok(W.roadClear(x, z, TOWN.find.road - 2) && W.waterAt(x, z) < T.y && !W.seaAt(x, z), `a road or water in the town at ${Math.round(a)}, ${Math.round(b)}`);
      assert.equal(W.zoneAt(x, z), 'village', 'the town is not a place of the map there (W.zoneAt)');
    }
});

test('its plan: a plaza in the middle with the core\'s places on it, inner and outer blocks round it, houses that keep to their blocks, each long and deep enough for its stairs, its doors open', () => {
  assert.ok(T.plaza && mid, 'no plaza');
  assert.equal(T.blocks.filter(b => b.ring === 0).length, 1);
  assert.ok(T.blocks.filter(b => b.ring === 1).length === 8 && outer.length === 12, `${T.blocks.length} blocks`);
  assert.ok(T.core.length >= 4 && ['elder', 'trader'].every(k => T.core.some(c => c.key === k)), 'the core has no places for the elder and the trader');
  for (const c of T.core) {
    assert.ok(c.x > T.plaza[0] && c.x < T.plaza[2] && c.z > T.plaza[1] && c.z < T.plaza[3], `${c.key} is not on the plaza`);
    assert.ok(isFree(W, c.x, c.z, 1, c.y), `${c.key}'s place is in a wall`);
  }
  T.houses.forEach((h, i) => {
    const b = T.blocks[h.block], L = h.along === 'x' ? h.x1 - h.x0 : h.z1 - h.z0, D = h.along === 'x' ? h.z1 - h.z0 : h.x1 - h.x0;
    assert.ok(h.x0 >= b.rect[0] - 0.01 && h.x1 <= b.rect[2] + 0.01 && h.z0 >= b.rect[1] - 0.01 && h.z1 <= b.rect[3] + 0.01, `house ${i} is out of its block`);
    assert.ok(L >= leastLen() && D >= 8, `house ${i} is ${L} x ${D} m: too small for its stairs`);
    for (const [j, o] of T.houses.entries()) if (j !== i) assert.ok(h.x1 <= o.x0 || o.x1 <= h.x0 || h.z1 <= o.z0 || o.z1 <= h.z0, `houses ${i} and ${j} overlap`);
    for (const d of frameOf(h).doors) {
      const [[ix, iz], [ox, oz]] = doorOf(h, d);
      assert.ok(isFree(W, ix, iz, HERO.r, T.y) && isFree(W, ox, oz, HERO.r, T.y), `house ${i}'s door at ${d.u.toFixed(1)} is shut`);
    }
  });
  const kinds = new Set(T.houses.map(h => h.kind)), tall = Math.max(...T.houses.map(h => h.n));
  assert.ok(kinds.has('shell') && (kinds.has('frame') || kinds.has('ruin')) && tall >= 4, `the town is all alike: ${[...kinds]}, the tallest of ${tall} storeys`);
});

test('the same seed builds the same town: its place, its plan, every box', () => {
  const again = buildIsland(ISLE.seed).town;
  assert.deepEqual([again.x, again.z, again.y, again.houses, again.core], [T.x, T.z, T.y, T.houses, T.core]);
  assert.deepEqual(again.parts, T.parts);
  assert.deepEqual(partsOf(T.houses[0]), partsOf(T.houses[0])); // (a house's own luck is its seed's)
});

test('a bot runs by her keys from Город Надежды\'s square into the town\'s plaza: no spot she is stuck at', () => {
  const sim = alone(), S = W.sites.find(s => s.key === ISLE.home).rise;
  stand(sim, S.x, S.z, S.yaw);
  // (Город Надежды is walled, hope-wall.js: her way leads along the main street and the Tract out of its one gate, then
  // round the wall; the portals' court by the gate is not walked through, a ring would take her away)
  const H = W.hopeWall, road = W.roads.find(q => q.id === 'tract').pts, out = [];
  for (let i = road.length - 1; i >= 0 && Math.hypot(road[i][0] - H.x, road[i][1] - H.z) < H.out + 40; i -= 3) out.push({ x: road[i][0], z: road[i][1] });
  const first = runTo(sim, out[0], 20), gate = first.ok ? follow(sim, out.slice(1)) : first;
  assert.ok(gate.ok, `stuck at ${gate.at.x.toFixed(1)}, ${gate.at.z.toFixed(1)} on her way out of the gate`);
  const r = runTo(sim, { x: mid.x + 6, z: mid.z + 6 }, H.out + 60), secs = first.secs + gate.secs + r.secs;
  assert.ok(r.ok, r.none ? 'no way from the gate to the plaza' : `stuck at ${r.at.x.toFixed(1)}, ${r.at.z.toFixed(1)} on her way to the plaza`);
  console.log(`      from the start to the plaza: ${Math.round(secs)} s on foot`);
  assert.ok(secs < 240, `${Math.round(secs)} s from the village's square to the plaza: not by the village`);
});

test('a bot runs through every outer block from the plaza and back: into its yard or its street, by her keys, no spot she is stuck at', () => {
  const sim = alone();
  stand(sim, mid.x + 6, mid.z + 6);
  for (const b of outer) {
    const [x0, z0, x1, z1] = b.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, s = TOWN.street / 2;
    const spot = [[cx, cz], [cx, z0 - s], [cx, z1 + s], [x0 - s, cz], [x1 + s, cz]].map(([x, z]) => ({ x, z })).find(p => isFree(W, p.x, p.z, 1, T.y));
    assert.ok(spot, `outer block ${b.i}, ${b.j} has no open ground`);
    for (const to of [spot, { x: mid.x + 6, z: mid.z + 6 }]) {
      const r = runTo(sim, to);
      assert.ok(r.ok, r.none ? `no way to outer block ${b.i}, ${b.j}` : `stuck at ${r.at.x.toFixed(1)}, ${r.at.z.toFixed(1)} on her way to outer block ${b.i}, ${b.j}`);
    }
  }
});

test('a wall stops her: she runs into a house\'s wall and stays outside; a window\'s sill does too', () => {
  const h = T.houses.find(q => q.kind === 'shell' && q.along === 'x'), F = frameOf(h), side = F.front ? 1 : -1; // (her face's side: +z if its face is the far edge)
  // (a pier between two bays of its face, a window's middle: she runs at each from 6 m out)
  const zf = F.front ? h.z1 : h.z0, door = F.doors[0].u;
  const at = [F.bw * 1, F.bw * 0.5].map(u => (Math.abs(u - door) < F.bw ? u + 2 * F.bw : u));
  for (const u of at) {
    const sim = alone();
    stand(sim, h.x0 + u, zf + side * 6, side > 0 ? Math.PI : 0);
    play(sim, 3, input({ mz: -side, run: true }));
    const past = side > 0 ? zf - sim.hero.z : sim.hero.z - zf;
    assert.ok(past < -HERO.r + 0.05, `she ran ${(past + HERO.r).toFixed(2)} m into house's wall at ${u.toFixed(1)} m along it`);
    assert.ok(!houseAt(W, sim.hero.x, sim.hero.z), 'she is inside the house');
  }
});

test('an upper floor is reached by the stairs: a bot goes in at the door of every house and up every flight to its top', () => {
  let floors = 0;
  T.houses.forEach((h, i) => {
    const sim = alone(), up = wayUp(h);
    stand(sim, up.pts[0].x, up.pts[0].z);
    const r = follow(sim, up.pts, { near: 0.5, run: false });
    assert.ok(r.ok, `house ${i} (${h.kind}, ${h.n} storeys): stuck at ${r.at.x.toFixed(1)}, ${r.at.z.toFixed(1)}, ${(r.at.y - T.y).toFixed(1)} m up`);
    assert.ok(Math.abs(sim.hero.y - (T.y + up.y)) < 0.1, `house ${i}: she is ${(sim.hero.y - T.y).toFixed(2)} m up, not on its top (${up.y} m)`);
    floors += roofed(h) ? h.n : h.n - 1;
  });
  console.log(`      ${T.houses.length} houses climbed, ${floors} floors and roofs over the ground reached`);
});

test('the hunt: packs in the outer blocks\' streets, yards and houses, none on the plaza nor in the inner blocks; no pack of the land\'s in the town', () => {
  const mine = W.packs.filter(p => p.layer === 'town');
  assert.ok(mine.length >= outer.length, `${mine.length} packs in the town`);
  const inside = mine.filter(p => p.house !== undefined);
  assert.ok(inside.length >= 6, `only ${inside.length} packs inside the houses`);
  for (const p of mine) {
    assert.ok(flat(p, mid) > TOWN.quiet, `a pack ${Math.round(flat(p, mid))} m from the plaza's middle`);
    const b = outer.find(q => p.x > q.rect[0] - TOWN.street && p.x < q.rect[2] + TOWN.street && p.z > q.rect[1] - TOWN.street && p.z < q.rect[3] + TOWN.street);
    assert.ok(b, `a pack at ${Math.round(p.x)}, ${Math.round(p.z)} is not by an outer block`);
    assert.ok(T.blocks.filter(q => q.ring === 1).every(q => !(p.x > q.rect[0] && p.x < q.rect[2] && p.z > q.rect[1] && p.z < q.rect[3])), 'a pack in an inner block');
    if (p.house !== undefined) assert.equal(houseAt(W, p.x, p.z), T.houses[p.house], 'a pack of a house is not inside it');
    assert.ok(isFree(W, p.x, p.z, 1, T.y), 'a pack\'s home is in a wall');
  }
  const others = W.packs.filter(p => p.layer !== 'town' && flat(p, T) < T.r);
  assert.equal(others.length, 0, `${others.length} packs of the land in the town`);
  console.log(`      ${mine.length} packs (${inside.length} inside the houses), levels ${Math.min(...mine.map(p => p.lv))}..${Math.max(...mine.map(p => p.lv))}`);
});

test('a creature inside a house comes out of its door to her in the street', () => {
  for (const p of W.packs.filter(q => q.layer === 'town' && q.house !== undefined)) {
    const h = T.houses[p.house], [, [ox, oz]] = doorOf(h, frameOf(h).doors[0], 6);
    const sim = alone();
    stand(sim, ox, oz);
    sim.hero.hp = sim.hero.max = 1e9;
    const m = beast(sim, p.kind, p.x, p.z);
    m.foe = 'hero';
    assert.ok(until(sim, 20, () => flat(m, sim.hero) < m.r + HERO.r + 1.5), `a ${p.kind} in house ${p.house} did not come out to her: it is at ${m.x.toFixed(1)}, ${m.z.toFixed(1)}`);
  }
});

test('the chests of the town\'s squares lie in its outer houses, on a floor over the ground she climbs to, off the walls', () => {
  const keys = new Set();
  for (const h of T.houses) for (const x of [h.x0, h.x1]) for (const z of [h.z0, h.z1]) keys.add(keyAt(x, z));
  let n = 0;
  for (const key of keys)
    for (const s of spotsOf(W, key)) {
      if (s.by !== 'town') continue;
      n++;
      const h = houseAt(W, s.x, s.z);
      assert.ok(h && h.ring === 2, `a chest of the town at ${Math.round(s.x)}, ${Math.round(s.z)} is not in an outer house`);
      assert.ok(s.y > T.y + 1 && isFree(W, s.x, s.z, 0.55, s.y), `a chest of the town is in a wall or on the ground (${(s.y - T.y).toFixed(1)} m up)`);
    }
  assert.ok(n >= 2, `${n} chests' places in the town`);
});


// ---- the small happenings by the roads: a run along the Tract from where the game begins, 2.5 km
const tract = W.roads.find(r => r.id === 'tract'), S0 = startOf(W);
let i0 = 0;
tract.pts.forEach((p, i) => flat({ x: p[0], z: p[1] }, S0) < flat({ x: tract.pts[i0][0], z: tract.pts[i0][1] }, S0) && (i0 = i));
const along = [];
// (the Tract goes on through the gate of Город Надежды: the trip leaves it where the ring road does, before the gate, goes
// round the wall by the ring road and on up the west way, to 2.5 km in all)
const ring = W.roads.find(r => r.id === HOPE_WALL.ring.id), west = W.roads.find(r => r.id === 'west');
let iw = tract.pts.length - 1;
tract.pts.forEach((p, i) => Math.hypot(p[0] - ring.pts[0][0], p[1] - ring.pts[0][1]) < Math.hypot(tract.pts[iw][0] - ring.pts[0][0], tract.pts[iw][1] - ring.pts[0][1]) && (iw = i));
for (let i = i0; i <= iw && tract.len[i] - tract.len[i0] < 2500; i += 4) along.push({ x: tract.pts[i][0], z: tract.pts[i][1] });
for (let i = 2; i < ring.pts.length; i += 4) along.push({ x: ring.pts[i][0], z: ring.pts[i][1] });
const ran = tract.len[iw] - tract.len[i0] + ring.len[ring.len.length - 1];
for (let i = 4; i < west.pts.length && west.len[i] - west.len[1] < 2500 - ran; i += 4) along.push({ x: west.pts[i][0], z: west.pts[i][1] });
/** A game with the happenings on (or not), her level counting; she runs along the Tract until `stop` says so. */
function trip(on = true, stop = () => false) {
  const sim = alone();
  sim.roadEvents.on = on;
  sim.levels = true;
  setLevel(sim, 3);
  sim.hero.hp = sim.hero.max = 1e9;
  stand(sim, along[0].x, along[0].z);
  const seen = [];
  for (const p of along) {
    follow(sim, [p], { near: 2, stuck: 5 });
    const it = sim.roadEvents.it;
    if (it && !seen.includes(it)) seen.push(it);
    if (stop(sim)) break;
  }
  return { sim, seen };
}

test('a happening begins on the road ahead of her as she runs along a road of the first zone, by its side, its creatures there; none in a game where it is off', () => {
  const { sim, seen } = trip(true, s => !!s.roadEvents.it);
  const it = seen[0];
  assert.ok(it, 'no happening in 2.5 km of the Tract');
  const h = sim.hero, by = W.roadNear(it.x, it.z, 40);
  assert.ok(flat(it, h) >= ROAD_EVENTS.ahead[0] - 20 && flat(it, h) <= ROAD_EVENTS.ahead[1] + 30, `it began ${Math.round(flat(it, h))} m from her`);
  assert.ok(by && by.edge >= ROAD_EVENTS.off[0] - 0.5 && by.edge <= ROAD_EVENTS.off[1] + 0.5, `it is ${by && by.edge.toFixed(1)} m off the road's edge`);
  assert.ok(it.mobs.length >= 1 && it.mobs.every(m => !m.dead && flat(m, it) < 30 && sim.monsters.loose.includes(m)), 'its creatures are not by it');
  assert.ok(sim.events.some(e => e.kind === 'road' && e.what === 'begin' && e.of === it.kind), 'its beginning was not told');
  assert.equal(trip(false).seen.length, 0, 'a happening in a game where they are off');
  console.log(`      a ${it.kind} by the Tract ${Math.round(flat(it, S0))} m from where the game begins, ${it.mobs.length} creatures (${it.mobs.map(m => m.kind).join(', ')})`);
});

test('it plays out: its creatures felled, its reward is hers and told (a chest\'s loot by the thing), it lingers a while and is gone; the next one later on', () => {
  const { sim } = trip(true, s => !!s.roadEvents.it), it = sim.roadEvents.it, xp = sim.hero.xp;
  for (const m of it.mobs) sim.monsters.damage(m, 1e9, 'hero');
  play(sim, ROAD_EVENTS.look * 2);
  assert.ok(it.won >= 0 && sim.events.some(e => e.kind === 'road' && e.what === 'won' && e.of === it.kind), 'it was not won');
  const chest = sim.events.find(e => e.kind === 'chest' && e.id === -it.n);
  assert.ok(chest && chest.got.length && flat(chest, it) < 1, 'its reward was not given by it');
  assert.ok(sim.hero.xp > xp || sim.hero.lvl > 3, 'she earned nothing');
  play(sim, ROAD_EVENTS.linger + 1);
  assert.equal(sim.roadEvents.it, null, 'it lingers on');
  // (the way she ran on to the trip's next point after it began is counted as it ends, road-events.js `was`: the points are 4 of the road's apart)
  const ran = Math.max(...along.slice(1).map((p, k) => flat(p, along[k])));
  assert.ok(sim.roadEvents.next >= ROAD_EVENTS.every[0] - ran - 2, 'the next one is not a way off');
});

test('left behind, it is over: its creatures are gone and nothing is told', () => {
  const { sim } = trip(true, s => !!s.roadEvents.it), it = sim.roadEvents.it;
  stand(sim, it.x + ROAD_EVENTS.far + 50, it.z);
  play(sim, ROAD_EVENTS.look * 2);
  assert.equal(sim.roadEvents.it, null, 'it is still on');
  play(sim, 1);
  assert.ok(it.mobs.every(m => m.gone) && it.mobs.every(m => !sim.monsters.loose.includes(m)), 'its creatures are still about');
  assert.ok(!sim.events.some(e => e.kind === 'road' && e.what === 'won'), 'it was told won');
});

test('the same trip gives the same happenings: their kinds, places and creatures', () => {
  const sum = r => r.seen.map(it => [it.kind, it.x.toFixed(2), it.z.toFixed(2), it.mobs.map(m => m.kind + m.lv)].join(' '));
  const a = sum(trip()), b = sum(trip());
  assert.ok(a.length >= 2, `${a.length} happenings in 2.5 km`);
  assert.deepEqual(a, b);
  console.log(`      in 2.5 km of the Tract: ${a.map(l => l.split(' ')[0]).join(', ')}`);
});

run();
