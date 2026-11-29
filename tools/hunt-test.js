// The hunt's rhythm on the island (the road map's stage 2.2, pillar 2): the fields along the first zone's ways, the
// elites that lead a share of the packs, the camps whose chest they guard (shared/island-packs.js zonePacks, elites;
// shared/chests.js; shared/loot.js drop; their numbers ISLE.packs.fields, .elite, .camp; config/dungeon.js LEAD).
//   node tools/hunt-test.js ["a part of a test's name"]
// How often a player meets a peak is measured by the bot that plays the zone: node tools/pace-bot.js (its «elites»
// line); how much of the roads a pack stands by: node tools/density-bot.js («along the roads»).
import assert from 'node:assert/strict';
import { W, test, run, alone, stand, beast, X0, Z0 } from './lib/isle.js';
import { ISLE } from '../shared/config/island.js';
import { LANDS } from '../shared/config/worldgen.js';
import { MON } from '../shared/config/bestiary.js';
import { GRADES, LEAD } from '../shared/config/dungeon.js';
import { Sim } from '../shared/sim.js';
import { chestAt, keyAt } from '../shared/chests.js';
import { along } from '../shared/island-places.js';

const P = ISLE.packs, G = W.island, g = G.g;
const landAt = (x, z) => LANDS[G.land[Math.max(0, Math.min(g.n - 1, Math.round((x + g.half) / g.cell))) + Math.max(0, Math.min(g.n - 1, Math.round((z + g.half) / g.cell))) * g.n]].key;
const driven = W.roads.filter(rd => !rd.rail && !rd.mouth);
/** m from a place to the nearest road that is driven, past its carriageway's edge. */
function offRoad(x, z) {
  let best = Infinity;
  for (const rd of driven)
    for (let i = 1; i < rd.pts.length; i++) {
      const [ax, az] = rd.pts[i - 1], [bx, bz] = rd.pts[i], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - rd.w / 2);
    }
  return best;
}
const FIELDS = W.packs.filter(p => p.layer === 'field');

test('the fields: packs along the roads of the first zone\'s lands, a little off the carriageway, apart from every other pack, off the places and the villas', () => {
  assert.ok(FIELDS.length > 200, `only ${FIELDS.length} fields`);
  const lands = Object.keys(P.zone.lands);
  for (const p of FIELDS) {
    assert.ok(lands.includes(landAt(p.x, p.z)), `a field in ${landAt(p.x, p.z)} at ${Math.round(p.x)}, ${Math.round(p.z)}`);
    const d = offRoad(p.x, p.z);
    assert.ok(d >= P.clear - 0.5 && d <= P.fields.off[1] + 1, `a field ${d.toFixed(1)} m off the road at ${Math.round(p.x)}, ${Math.round(p.z)}`);
    assert.ok(W.packs.every(q => q === p || q.layer === 'villa' || q.layer === 'glen' || q.layer === 'nook' || q.layer === 'drill' || q.layer === 'test' || Math.hypot(q.x - p.x, q.z - p.z) > P.fields.apart - 0.01), `a pack within ${P.fields.apart} m of a field at ${Math.round(p.x)}, ${Math.round(p.z)}`);
    assert.ok(W.sites.every(s => Math.hypot(p.x - s.x, p.z - s.z) > s.r + ISLE.sites.zone + MON.leash + MON.spread), 'a field in a place\'s leash');
    assert.ok((W.villas || []).every(v => Math.hypot(p.x - v.x, p.z - v.z) > v.r + MON.leash + MON.spread), 'a field on a villa\'s grounds');
    assert.ok(P.fields.size.includes(p.size), `a field of ${p.size}`);
  }
});

test('the elites: a share of the packs is led (never the young ones round the village the game begins in); every camp\'s pack is', () => {
  const may = W.packs.filter(p => !P.elite.skip.includes(p.layer || '') && ['zone', 'field', 'stop', undefined].includes(p.layer));
  const led = may.filter(p => p.lead && !p.camp).length / may.filter(p => !p.camp).length;
  assert.ok(Math.abs(led - P.elite.share) < 0.05, `${(led * 100).toFixed(1)} % of the packs led (the share: ${P.elite.share})`);
  assert.ok(W.packs.filter(p => p.layer === 'first').every(p => !p.lead), 'a young pack is led');
  const camps = W.packs.filter(p => p.camp);
  assert.ok(camps.length >= 60, `only ${camps.length} camps`);
  for (const p of camps) assert.ok(p.lead && !p.layer && W.kits.sets.some(s => P.camp.kits.includes(s.kind) && Math.hypot(s.x - p.x, s.z - p.z) <= P.camp.at), 'a camp\'s pack with no kit, or not led');
});

test('an elite pack stands with its leader seasoned: bigger, stronger, the only one of its pack; a pack with no lead has none', () => {
  const sim = new Sim(W), led = sim.monsters.packs.filter(p => p.lead && p.size > 1).slice(0, 40), plain = sim.monsters.packs.filter(p => !p.lead && !p.grade && p.layer === 'zone').slice(0, 40);
  assert.ok(led.length >= 20);
  for (const p of led) {
    const top = p.members.filter(m => m.grade === LEAD);
    assert.equal(top.length, 1, `a led pack of ${p.kind} has ${top.length} seasoned`);
    const m = top[0], o = p.members.find(q => q !== m && q.kind === m.kind && !q.sub && !m.sub);
    if (o) (assert.ok(m.k > o.k * (GRADES[LEAD].k - 0.01)), assert.ok(m.max > o.max * (GRADES[LEAD].hp - 0.6)));
  }
  assert.ok(plain.every(p => p.members.every(m => !m.grade)), 'a plain pack has a seasoned one');
});

test('an elite\'s kill surely leaves a thing; a plain one\'s, with no luck, nothing', () => {
  const kill = grade => {
    const sim = alone();
    stand(sim, X0, Z0);
    const m = beast(sim, 'wolf', X0 + 20, Z0, { grade });
    sim.loot.random = () => 0.999; // (no luck at all)
    sim.loot.enchant.deck = () => 0.999;
    const was = sim.told;
    sim.monsters.damage(m, 1e9, 'hero');
    return sim.events.filter(e => e.n > was && e.kind === 'item').length;
  };
  assert.equal(kill(0), 0, 'a plain wolf with no luck left a thing');
  assert.equal(kill(LEAD), 1, 'an elite wolf left no thing');
});

test('a camp\'s chest lies by its fire, and comes back there each time it moves on', () => {
  const camps = W.packs.filter(p => p.camp);
  let held = 0;
  for (const p of camps) {
    const key = keyAt(p.x, p.z), first = chestAt(W, key, 0);
    if (!first || first.by !== 'camp') continue;
    held++;
    for (let gen = 0; gen < 4; gen++) {
      const c = chestAt(W, key, gen), d = Math.hypot(c.x - p.x, c.z - p.z);
      assert.ok(c.by === 'camp' && d >= P.camp.r[0] - 0.01 && d <= P.camp.r[1] + 0.3, `a camp's chest ${d.toFixed(1)} m off (its ${gen}th)`);
    }
  }
  assert.ok(held >= camps.length * 0.8, `only ${held} of ${camps.length} camps have their chest`);
});

test('the fields lie along the roads: a point of a road of the first zone every so far has one near', () => {
  // (along the whole of a road's length in the zone's lands, but in the places and the young ones' ring, a field or another pack within 2 × the fields' step)
  let n = 0, near = 0;
  const home = W.sites.find(s => s.key === ISLE.start.place), lands = Object.keys(P.zone.lands);
  for (const rd of driven)
    for (let s = 0, total = rd.len[rd.len.length - 1]; s < total; s += 25) {
      const q = along(rd, s);
      if (!lands.includes(landAt(q.x, q.z)) || W.sites.some(o => Math.hypot(q.x - o.x, q.z - o.z) < o.r + 120) || (home && Math.hypot(q.x - home.x, q.z - home.z) < P.first.ring[1] + P.zone.apart)) continue;
      n++;
      if (W.packs.some(p => p.layer !== 'drill' && p.layer !== 'test' && Math.hypot(p.x - q.x, p.z - q.z) < P.fields.every * 2)) near++;
    }
  assert.ok(near / n > 0.75, `only ${((100 * near) / n).toFixed(0)} % of the zone's roads out of the places have a pack near`);
});

run();
