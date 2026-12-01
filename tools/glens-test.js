// The glens and the quiet nooks, run in Node:  node tools/glens-test.js ["a part of a test's name"]
// Winding troughs with a stream by the place the game begins in, the land's creatures in small groups along their beds,
// and quiet corners off every way (shared/glens.js, glen-kits.js, config/glens.js). Here: where they lie (by the rule,
// off the ways, the view, the places), that a trough is in the land she walks (its bed under its banks, walls she
// slides down, sides she climbs), the groups' rules (small, near, back in a minute, a fight wakes no next group), the
// dress, the map's cards, and that nothing older moved. No luck: the island of the game's seed, fixed keys.
import assert from 'node:assert/strict';
import { buildIsland } from '../shared/island.js';
import { generate, printOf, viewAt } from '../shared/worldgen/index.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { TICK } from '../shared/config/core.js';
import { SLOPE } from '../shared/config/vehicles.js';
import { SPECIES } from '../shared/config/bestiary.js';
import { LANDS } from '../shared/config/worldgen.js';
import { GLENS, NOOKS } from '../shared/config/glens.js';
import { troughAt } from '../shared/glens.js';
import { placesOf } from '../client/map-cards.js';
import { test, run } from './lib/run.js';

const W = buildIsland(), G = W.island, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const START = G.places.find(p => p.kind === 'start');
const troughs = [...W.glens, ...W.nooks.filter(q => q.line)];
const mine = p => p.layer === 'glen' || p.layer === 'nook';

test('the island has its glens and its nooks, each with a name of its own, by the place the game begins in', () => {
  assert.ok(W.glens.length >= 2 && W.glens.length <= GLENS.n, `${W.glens.length} glens`);
  assert.ok(W.nooks.length >= 3 && W.nooks.length <= NOOKS.kinds.length, `${W.nooks.length} nooks`);
  const names = [...W.glens, ...W.nooks].map(q => q.name);
  assert.equal(new Set(names).size, names.length);
  for (const g of W.glens) {
    for (const p of g.line) assert.ok(flat(p, START) >= GLENS.ring[0] - 1 && flat(p, START) < GLENS.ring[1] + GLENS.len[1], `${g.key} lies ${Math.round(flat(p, START))} m from the start`);
    assert.ok(g.len >= GLENS.len[0] - GLENS.seg && g.len <= GLENS.len[1] + GLENS.seg, `${g.key} is ${g.len} m long`);
  }
  for (const q of W.nooks) assert.ok(flat(q, START) >= NOOKS.ring[0] && flat(q, START) <= NOOKS.ring[1] + 1, `${q.key} lies ${Math.round(flat(q, START))} m from the start`);
});

test('none of them on a way, in a place, by a stop or a villa, in the view from the start; a glen\'s end is by a road', () => {
  for (const q of troughs)
    for (const p of q.line) {
      const K = q.kind ? NOOKS : GLENS;
      assert.ok(W.roadClear(p.x, p.z, K.road - 1), `${q.key}: a road by its bed`);
      assert.ok(viewAt(p.x, p.z) <= 0, `${q.key} lies in the view from the start`);
      assert.notEqual(W.zoneAt(p.x, p.z), 'village');
      for (const s of W.sites) assert.ok(flat(p, s) > s.r + K.place - 1, `${q.key} by ${s.key}`);
      for (const v of W.villas) assert.ok(flat(p, v) > K.villa - 1, `${q.key} by ${v.key}`);
      for (const s of G.stops) assert.ok(flat(p, s) > K.stop - 1, `${q.key} by ${s.key}`);
    }
  for (const q of W.nooks) assert.ok(W.roadClear(q.x, q.z, NOOKS.road - 1), `${q.key} is by a road`);
  for (const g of W.glens) assert.ok(W.roadNear(g.entry.x, g.entry.z, GLENS.reach), `${g.key}: no road by its end`);
  for (const a of W.glens) for (const b of W.glens) if (a !== b) for (const p of a.line) for (const o of b.line) assert.ok(flat(p, o) >= GLENS.apart - 1);
});

test('a trough is in the land she walks: its bed under the land beside it, level across, never deeper than said', () => {
  for (const q of troughs) {
    const most = q.kind ? NOOKS.ravine.most : GLENS.most;
    let deep = 0;
    q.line.forEach((p, i) => {
      if (i === 0 || i === q.line.length - 1) return;
      const n = q.line[i + 1], l = flat(p, n), px = -(n.z - p.z) / l, pz = (n.x - p.x) / l;
      // (the mesh's own ground on the bed: within a step of the bed's height, the mesh being 4 m wide)
      assert.ok(Math.abs(W.groundAt(p.x, p.z) - p.y) < 1.2, `${q.key} at ${p.s} m: the ground ${W.groundAt(p.x, p.z).toFixed(2)}, the bed ${p.y.toFixed(2)}`);
      for (const side of [1, -1]) {
        const w = side > 0 ? p.wr : p.wl, rim = W.heightAt(p.x + px * side * (p.b + w + 1), p.z + pz * side * (p.b + w + 1));
        assert.ok(rim >= p.y - 0.05, `${q.key} at ${p.s} m: its rim under its bed`);
        deep = Math.max(deep, rim - p.y);
        assert.ok(rim - p.y < most + 6, `${q.key} at ${p.s} m lies ${(rim - p.y).toFixed(1)} m deep`);
      }
    });
    assert.ok(deep > 2.5, `${q.key} is nowhere deeper than ${deep.toFixed(1)} m: no glen`);
  }
});

test('its bed never climbs on its way down but over a swell, and a glen\'s falls from end to end', () => {
  for (const q of troughs) {
    for (let i = 1; i < q.line.length; i++) assert.ok(q.line[i].y <= q.line[i - 1].y + GLENS.rise * GLENS.seg + 1e-9);
    if (!q.kind) assert.ok(q.line[0].y - q.line[q.line.length - 1].y >= GLENS.fall);
  }
});

test('she runs a glen\'s bed from end to end, and no wall stands in her way', () => {
  for (const g of W.glens) {
    const sim = new Sim(W), h = sim.hero, line = g.line;
    for (const p of sim.monsters.packs) if (mine(p)) (p.members = []), (p.wait = 1e9);
    Object.assign(h, { x: line[0].x, z: line[0].z, y: W.groundAt(line[0].x, line[0].z), inCar: false, air: false });
    let at = 1;
    for (let i = 0; i < 120 / TICK && at < line.length; i++) {
      while (at < line.length && flat(h, line[at]) < 2.5) at++;
      if (at < line.length) sim.step({ ...NO_INPUT, mx: line[at].x - h.x, mz: line[at].z - h.z, run: true });
    }
    assert.equal(at, line.length, `${g.key}: she got to ${Math.round(line[Math.min(at, line.length - 1)].s)} m of ${Math.round(g.len)}`);
  }
});

test('a glen has walls she slides down and sides she climbs; a ravine is walls but for its way in', () => {
  const steep = (x, z) => W.slopeAt(x, z).s;
  for (const q of troughs) {
    let walls = 0, easy = 0;
    q.line.forEach((p, i) => {
      if (i < 4 || i > q.line.length - 5) return;
      const n = q.line[i + 1], l = flat(p, n), px = -(n.z - p.z) / l, pz = (n.x - p.x) / l;
      for (const side of [1, -1]) {
        const w = side > 0 ? p.wr : p.wl;
        let s = 0;
        for (let d = p.b + 1; d < p.b + w; d += 1.5) s = Math.max(s, steep(p.x + px * side * d, p.z + pz * side * d));
        s > SLOPE.walk ? walls++ : easy++;
      }
    });
    assert.ok(walls > 0, `${q.key} has no wall`);
    if (!q.kind) assert.ok(easy > 0, `${q.key} has no side to climb`);
  }
});

test('a glen\'s creatures: the land\'s kinds at the land\'s level, 1–3 every 20–30 m, fewer by its ends, back in a minute', () => {
  const P = GLENS.packs;
  W.glens.forEach((g, n) => {
    const packs = W.packs.filter(p => p.layer === 'glen' && p.glen === n), kinds = LANDS.find(L => L.key === g.land).kinds.filter(k => !k[1]).map(k => k[0]);
    assert.ok(packs.length >= Math.floor((g.len - 2 * P.first) / P.every[1]), `${g.key}: ${packs.length} groups along ${Math.round(g.len)} m`);
    const along = packs.map(p => troughAt(g.line, p.x, p.z)).sort((a, b) => a.s - b.s);
    for (const t of along) assert.ok(t.d < 0.5, 'a group stands on the bed');
    for (let i = 1; i < along.length; i++) assert.ok(along[i].s - along[i - 1].s >= P.every[0] - 0.01 && along[i].s - along[i - 1].s <= 2 * P.every[1], `${g.key}: ${(along[i].s - along[i - 1].s).toFixed(1)} m between two groups`);
    for (const p of packs) {
      assert.ok(kinds.includes(p.kind) && p.size >= P.size[0] && p.size <= P.size[1] && p.respawn === P.respawn && p.keep.aggro <= SPECIES[p.kind].aggro);
      assert.ok(p.lv >= g.lv[0] && p.lv <= g.lv[1] && g.lv[1] <= LANDS.find(L => L.key === g.land).lv[1]);
      const s = troughAt(g.line, p.x, p.z).s;
      if (Math.min(s, g.len - s) < g.len * P.ends) assert.ok(p.size <= P.few, `${g.key}: ${p.size} creatures ${Math.round(s)} m from its end`);
    }
    // (the level is the land's own there: that of the nearest pack of the zone's own layer is no further than one from it)
    const near = W.packs.filter(p => p.layer === 'zone').sort((a, b) => flat(a, g) - flat(b, g))[0];
    assert.ok(Math.abs(near.lv - g.lv[0]) <= 2, `${g.key}: level ${g.lv[0]}, the land's by it ${near.lv}`);
  });
  for (const p of W.packs.filter(p => p.layer === 'nook')) assert.ok(p.size <= 2);
  assert.ok(W.packs.filter(p => p.layer === 'nook').length <= W.nooks.length);
});

test('a fight with one group does not wake the next; the group is back a minute after its last fell, she out of sight', () => {
  const sim = new Sim(W), h = sim.hero, packs = sim.monsters.packs.filter(p => p.layer === 'glen' && p.glen === 0);
  const a = packs[2], b = packs[3];
  Object.assign(h, { x: a.x + 6, z: a.z, y: W.groundAt(a.x + 6, a.z), inCar: false, air: false });
  h.hp = 1e9;
  for (let i = 0; i < 6 / TICK; i++) sim.step(NO_INPUT);
  assert.ok(a.members.some(m => m.foe === 'hero'), 'the group she stands by does not go for her');
  assert.ok(packs.filter(p => p !== a && Math.hypot(p.x - h.x, p.z - h.z) > GLENS.packs.aggro + GLENS.packs.spread + 6).every(p => p.members.every(m => !m.foe)), 'another group woke');
  void b;
  for (const m of a.members) sim.monsters.damage(m, 1e9, 'hero', false, 'shot');
  for (let i = 0; i < 4 / TICK; i++) sim.step(NO_INPUT);
  assert.ok(a.wait > 0 && a.wait <= GLENS.packs.respawn);
  Object.assign(h, { x: a.x + 300, z: a.z, y: W.groundAt(a.x + 300, a.z) });
  for (let i = 0; i < (GLENS.packs.respawn + 1) / TICK; i++) sim.step(NO_INPUT);
  assert.ok(a.wait <= 0 && a.members.length === a.size, 'the group is not back');
});

test('they are dressed: something every few metres of a glen, trees on its rims, its bed laid, a path from its end to the road', () => {
  W.glens.forEach(g => {
    const sets = W.kits.sets.map((s, i) => (s.at === g.key ? i : -1)).filter(i => i >= 0), things = W.kits.list.filter(p => sets.includes(p.set));
    assert.ok(things.length >= g.len / 2.5, `${g.key}: ${things.length} things along ${Math.round(g.len)} m`);
    for (const kind of ['boulder', 'rock', 'reeds', 'log', 'stump', 'toadstool']) assert.ok(things.some(p => p.kind === kind), `${g.key} has no ${kind}`);
    assert.ok(W.kits.trees.filter(t => { const q = troughAt(g.line, t.x, t.z); return q.d < q.b + q.w + 16; }).length >= g.len / 12, `${g.key}: few trees on its rims`);
    for (const p of g.line.slice(2, -2)) assert.equal(W.dress.at(p.x, p.z), 'creek', `${g.key}: no bed laid at ${p.s} m`);
    // (her way along the bed is free: no wall of a thing within a step and a half of its middle)
    for (const p of g.line) assert.ok(!W.col.blocked(p.x, p.z), `${g.key}: a wall on the bed's middle at ${p.s} m`);
  });
  assert.ok(W.glens.filter(g => W.dress.list.some(p => p.t === 'path' && p.kind === 'trod' && flat({ x: p.pts[0][0], z: p.pts[0][1] }, g.entry) < 2)).length >= W.glens.length - 1, 'a glen has no path to the road');
  for (const q of W.nooks) assert.ok(q.dressed, `${q.key} (${q.kind}) is not dressed`);
});

test('a group\'s place is free ground: no wall within its creatures\' reach of standing', () => {
  for (const p of W.packs.filter(mine)) assert.ok(!W.col.resolve({ x: p.x, z: p.z }, 1.2), `a wall by the ${p.layer}'s group at ${Math.round(p.x)}, ${Math.round(p.z)}`);
});

test('the map (M) names them: a glen with its creatures\' levels, a nook as a quiet corner', () => {
  const marks = placesOf(W);
  for (const g of W.glens) {
    const m = marks.find(q => q.name === g.name);
    assert.ok(m && m.sub.startsWith(GLENS.word) && m.sub.includes(String(g.lv[0])), `${g.key} on the map: ${m && m.sub}`);
  }
  for (const q of W.nooks) assert.ok(marks.some(m => m.name === q.name && m.sub === NOOKS.word));
});

test('nothing of the generator\'s world moved, and no older pack: the glens are the island\'s own layer', () => {
  assert.equal(printOf(generate(W.seed)), printOf(G));
  // (the packs laid before them are where they were but those moved out of a trough or off a nook: each still in its land, off the beds)
  const packs = W.packs.filter(p => !p.dummy && !p.test), older = packs.filter(p => !mine(p)); // (the drill line's dummies and the test field come after every pack: island-drill.js, island-test-packs.js)
  assert.equal(packs.length - older.length, packs.filter(mine).length);
  assert.ok(packs.slice(older.length).every(mine), 'the glens\' packs are not the last');
  for (const p of older.filter(p => p.layer === 'zone' || p.layer === 'first')) for (const q of troughs) {
    const t = troughAt(q.line, p.x, p.z);
    assert.ok(t.d > t.b + 2, `an older pack's home on ${q.key}'s bed`);
  }
});

run();
