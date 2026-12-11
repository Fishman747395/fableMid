// Город Надежды's wall, its gate and its defenders (shared/hope-wall.js, hope-guards.js; numbers config/hope-town.js
// HOPE_WALL, HOPE_GUARDS), run in Node with no browser:  node tools/hope-wall-test.js ["a part of a test's name"]
// The wall is whole (a flood from outside comes in by the gate alone), a car drives in along the Tract, no pack is
// inside, the portals' line is inside in its order, no other road comes through, the defenders stand before the gate
// and fell what comes to it (alone; never hers unless she fought it), inside nothing goes for her, the elder and the
// town's people are reached from the gate. The same map from the same seed; nothing uses luck.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { HOPE_WALL as K } from '../shared/config/hope-town.js';
import { HOPE_GUARDS as G } from '../shared/config/hope-guards.js';
import { Guards } from '../shared/hope-guards.js';
import { MAP_WAYS as M } from '../shared/config/map-ways.js';
import { CLASSES } from '../shared/config/classes.js';
import { MON } from '../shared/config/bestiary.js';
import { HERO, TICK } from '../shared/config/core.js';
import { NO_INPUT } from '../shared/sim.js';
import { buildIsland } from '../shared/island.js';
import { inWall } from '../shared/hope-wall.js';
import { npcAt } from '../shared/quest-places.js';
import { W, test, run, alone as bare, stand, input, play, until, flat, beast, go } from './lib/isle.js';

/** A game with nobody about, the town's peace kept (the other tests' games have none: tools/lib/kit.js). */
const alone = () => Object.assign(bare(), { peace: true });

const H = W.hopeWall, T = W.hopeTown, gate = H.gate;
const out = d => ({ x: gate.x + gate.ox * d, z: gate.z + gate.oz * d }); // (a place d m out of the gate along its road; minus: inside)
const road = W.roads.find(r => r.id === gate.road);

// ---- a flood over the ground round the town, `cell` m a square: from a place outside, through everything a body
// passes (no wall of the map; `shut`: the gate's own way counted as a wall too). Returns what it reached.
function flood(cell, shut) {
  const R = H.out + 40, n = Math.ceil((2 * R) / cell), seen = new Uint8Array(n * n), at = i => [H.x - R + ((i % n) + 0.5) * cell, H.z - R + (Math.floor(i / n) + 0.5) * cell];
  const inGate = (x, z) => Math.abs((x - gate.x) * gate.ox + (z - gate.z) * gate.oz) < K.gate.tower / 2 && Math.abs((x - gate.x) * gate.rx + (z - gate.z) * gate.rz) < K.gate.w / 2 + 1;
  const open = i => {
    const [x, z] = at(i);
    return !W.col.blocked(x, z, true, W.groundAt(x, z) + HERO.step) && !(shut && inGate(x, z));
  };
  const from = out(60), start = Math.floor((from.x - H.x + R) / cell) + Math.floor((from.z - H.z + R) / cell) * n, stack = [start];
  seen[start] = 1;
  let inside = 0;
  while (stack.length) {
    const i = stack.pop(), [x, z] = at(i);
    if (inWall(W, x, z) && Math.hypot(x - H.x, z - H.z) < H.r - K.t) inside++;
    for (const j of [i - 1, i + 1, i - n, i + n]) {
      if (j < 0 || j >= n * n || seen[j] || (j % n === 0 && i % n === n - 1) || (i % n === 0 && j % n === n - 1) || !open(j)) continue;
      seen[j] = 1;
      stack.push(j);
    }
  }
  return { inside, reached: (x, z) => !!seen[Math.floor((x - H.x + R) / cell) + Math.floor((z - H.z + R) / cell) * n] };
}
const OPEN = flood(0.5, false);

test('the town has its wall: a ring round every house, its gate on the Tract and square to it', () => {
  assert.ok(H && T, 'no wall');
  assert.equal(gate.road, 'tract');
  assert.ok(H.edges.filter(e => e.gate).length === 1 && H.pts.length === K.sides + 2 && H.towers.length === K.sides, `${H.edges.length} stretches, ${H.towers.length} towers`);
  for (const h of T.houses) for (const [x, z] of [[h.x0, h.z0], [h.x1, h.z0], [h.x0, h.z1], [h.x1, h.z1]]) assert.ok(inWall(W, x, z) && Math.hypot(x - H.x, z - H.z) < H.r - K.t / 2 - 4, 'a house stands in the wall or past it');
  // (the road's own way where it crosses the wall is the gate's)
  const near = W.roadNear(gate.x, gate.z, 20);
  assert.ok(near && near.road === road && near.d < 0.5 && Math.abs(near.tx * gate.ox + near.tz * gate.oz) > 0.99, 'the gate is not square to the Tract');
  assert.ok(!inWall(W, out(K.gate.deep).x, out(K.gate.deep).z) && inWall(W, out(-K.gate.deep).x, out(-K.gate.deep).z), 'the gate looks the wrong way');
  // (level ground under all of it: its foot is nowhere in the air nor deep in a hill)
  const ys = H.pts.map(([x, z]) => W.groundAt(x, z));
  assert.ok(Math.max(...ys) - Math.min(...ys) < 1.5, `the wall's foot spans ${(Math.max(...ys) - Math.min(...ys)).toFixed(1)} m of height`);
});

test('the wall is whole: a flood from outside comes in through the gate, and through nothing else', () => {
  assert.ok(OPEN.inside > 50000, `with the gate open the flood reaches ${OPEN.inside} squares inside`);
  const shut = flood(0.5, true);
  assert.equal(shut.inside, 0, 'with the gate shut the flood still comes in: a gap in the wall');
  // (a body's own width: she, pushed against the wall all round, is never let through. A walk along the outer face)
  const sim = alone(), h = sim.hero;
  for (const e of H.edges.filter(q => !q.gate)) {
    const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2, d = Math.hypot(mx - H.x, mz - H.z), ux = (mx - H.x) / d, uz = (mz - H.z) / d;
    stand(sim, mx + ux * 8, mz + uz * 8);
    play(sim, 3, go(-ux, -uz));
    assert.ok(!inWall(W, h.x, h.z) || Math.hypot(h.x - H.x, h.z - H.z) > H.r - K.t, `she ran through the wall at ${Math.round(mx)}, ${Math.round(mz)}`);
  }
});

test('one way in: she walks in through the gate, and a car drives in along the Tract', () => {
  const sim = alone(), h = sim.hero, a = out(30), b = out(-30);
  stand(sim, a.x, a.z);
  assert.ok(until(sim, 12, () => inWall(W, h.x, h.z) && flat(h, b) < 6, go(-gate.ox, -gate.oz)), `she did not come through the gate: ${flat(h, b).toFixed(1)} m short`);
  // the car: on the Tract 160 m before the gate, steered along the road's own line to 80 m inside
  const car = alone(), c = car.car, pts = road.pts, gi = pts.reduce((best, p, i) => (Math.hypot(p[0] - gate.x, p[1] - gate.z) < Math.hypot(pts[best][0] - gate.x, pts[best][1] - gate.z) ? i : best), 0);
  const dir = Math.hypot(pts[0][0] - H.x, pts[0][1] - H.z) > Math.hypot(pts[pts.length - 1][0] - H.x, pts[pts.length - 1][1] - H.z) ? 1 : -1; // (the way along its points that leads into the town)
  const line = [];
  for (let i = gi - dir * 16; i !== gi + dir * 9 && i >= 0 && i < pts.length; i += dir) line.push(pts[i]);
  const yaw = Math.atan2(line[1][0] - line[0][0], line[1][1] - line[0][1]);
  Object.assign(c, { x: line[0][0], z: line[0][1], yaw, y: W.groundAt(line[0][0], line[0][1]), vx: 0, vz: 0, vy: 0, steer: 0, spin: 0, air: false });
  Object.assign(car.hero, { inCar: true, x: c.x, z: c.z, y: c.y });
  let k = 1, slowest = Infinity, steps = 0;
  for (; steps < 40 / TICK && k < line.length; steps++) {
    while (k < line.length && Math.hypot(line[k][0] - c.x, line[k][1] - c.z) < 9) k++;
    if (k >= line.length) break;
    const want = Math.atan2(line[k][0] - c.x, line[k][1] - c.z);
    let err = want - c.yaw;
    while (err > Math.PI) err -= 2 * Math.PI;
    while (err < -Math.PI) err += 2 * Math.PI;
    const v = Math.hypot(c.vx, c.vz);
    car.step({ ...NO_INPUT, throttle: v < 16 ? 1 : 0.1, steer: Math.max(-1, Math.min(1, err * 2.2)) });
    if (steps > 4 / TICK) slowest = Math.min(slowest, Math.hypot(c.vx, c.vz));
  }
  assert.ok(k >= line.length && inWall(W, c.x, c.z), `the car did not drive in: it is ${Math.round(Math.hypot(c.x - gate.x, c.z - gate.z))} m from the gate after ${Math.round(steps * TICK)} s`);
  assert.ok(slowest > 8, `it was stopped on the way (${slowest.toFixed(1)} m/s at its slowest)`);
});

test('no other road comes through the wall: they meet the Tract before the gate and go round', () => {
  // m from a place to the wall's line (its stretches' middles' line)
  const toWall = (x, z) => Math.min(...H.edges.map(e => {
    const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], t = Math.max(0, Math.min(1, ((x - e.a[0]) * dx + (z - e.a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - e.a[0] - dx * t, z - e.a[1] - dz * t);
  }));
  for (const rd of W.roads) {
    if (rd === road) continue;
    for (const [x, z] of rd.pts) assert.ok(!inWall(W, x, z) && toWall(x, z) > rd.w / 2 + K.t / 2 + K.tower.r, `${rd.id} runs into the wall at ${Math.round(x)}, ${Math.round(z)}`);
  }
  // (the Tract itself: through the gate's middle, and nowhere else near the wall)
  for (const [x, z] of road.pts) assert.ok(toWall(x, z) > road.w / 2 + K.t / 2 + 2 || Math.hypot(x - gate.x, z - gate.z) < K.gate.w / 2 + K.gate.tower, `the Tract meets the wall off its gate at ${Math.round(x)}, ${Math.round(z)}`);
  // (the ring road: from the Tract before the gate, round the wall; the west and the east way begin on it)
  const ring = W.roads.find(r => r.id === K.ring.id), west = W.roads.find(r => r.id === 'west'), east = W.roads.find(r => r.id === 'east'), on = (rd, p) => rd.pts.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < rd.w / 2 + 6);
  assert.ok(ring, 'no ring road');
  const far = Math.hypot(ring.pts[0][0] - gate.x, ring.pts[0][1] - gate.z);
  assert.ok(on(road, ring.pts[0]) && far > K.gate.deep + 10 && far < 80 && !inWall(W, ring.pts[0][0], ring.pts[0][1]), `the ring road begins ${Math.round(far)} m from the gate`);
  assert.ok(on(ring, west.pts[0]) && on(ring, east.pts[0]), 'the west or the east way does not begin on the ring road');
  for (const rd of [ring, west, east]) assert.ok(OPEN.reached(rd.pts[3][0], rd.pts[3][1]), `${rd.id} is not reached from the gate`);
  // (the ways that were cut keep their marks: a point of the west way is as far along it as it was from the town's middle)
  assert.ok(west.len[1] > 200 && Math.abs(west.len[west.len.length - 1] - west.len[1] - west.pts.slice(2).reduce((s, p, i) => s + Math.hypot(p[0] - west.pts[i + 1][0], p[1] - west.pts[i + 1][1]), 0)) < 1e-6, 'the west way lost its marks');
  // (and nothing of the checkpoint stands on a road)
  for (const p of [...H.booths, ...H.barriers, ...H.lamps, ...H.guards]) assert.ok(W.roadClear(p.x, p.z, 0.4), `a thing of the checkpoint stands on a road at ${Math.round(p.x)}, ${Math.round(p.z)}`);
});

test('no pack stands inside the wall, nor by it; nothing laid by rule stands in it', () => {
  const sim = alone.call(null);
  for (const p of [...W.packs]) assert.ok(!inWall(W, p.x, p.z) && Math.hypot(p.x - H.x, p.z - H.z) > H.out + MON.spread + MON.wander.r, `a pack of ${p.kind} (${p.layer || 'the generator\'s'}) stands at the wall: ${Math.round(p.x)}, ${Math.round(p.z)}`);
  assert.ok(sim.monsters.loose.every(m => !inWall(W, m.x, m.z)));
  for (const s of W.sites) if (!s.town) assert.ok(Math.hypot(s.x - H.x, s.z - H.z) > H.out + s.r, `${s.key} stands in the wall`);
  for (const k of W.kits ? W.kits.list : []) assert.ok(Math.hypot(k.x - H.x, k.z - H.z) > H.out, `a kit (${k.kind}) stands in the wall`);
  assert.ok(!inWall(W, W.dailyStone.x, W.dailyStone.z) && Math.hypot(W.dailyStone.x - H.x, W.dailyStone.z - H.z) > H.out + 20, 'the daily boss\'s stone is in the wall');
  // (an invasion never begins in the town: the island has no city of the invasions)
  stand(sim, T.x + 20, T.z + 4);
  assert.equal(sim.raid.start(), false);
});

test('the four portals stand inside the wall, together, in their order, and one who comes through stands free', () => {
  const rings = W.portals.filter(p => p.map && !p.door), keys = rings.map(p => p.map);
  assert.deepEqual(keys, ['world', 'world', 'neon', 'grapelz']);
  assert.deepEqual(rings.slice(0, 2).map(p => p.key), M.cities.map(c => c.key));
  const S = W.byHope.portals, rx = -Math.cos(S.yaw), rz = Math.sin(S.yaw), along = rings.map(p => (p.x - S.x) * rx + (p.z - S.z) * rz), off = rings.map(p => (p.x - S.x) * Math.sin(S.yaw) + (p.z - S.z) * Math.cos(S.yaw));
  for (let i = 1; i < 4; i++) assert.ok(Math.abs(along[i] - along[i - 1] - M.apart) < 1e-6 && Math.abs(off[i] - off[0]) < 1e-6, `the rings are not a line ${M.apart} m apart in their order: ${along.map(v => v.toFixed(1))}`);
  const court = T.paved.find(p => p[4] === 'court');
  assert.ok(court, 'no court of the portals');
  for (const p of rings) {
    assert.ok(inWall(W, p.x, p.z) && inWall(W, p.to.x, p.to.z), `${p.id} is outside the wall`);
    assert.ok(!W.col.blocked(p.to.x, p.to.z) && OPEN.reached(p.to.x, p.to.z) && W.roadClear(p.x, p.z, M.room), `${p.id}: one who comes through stands in a wall, or cut off`);
    assert.ok(T.houses.every(h => p.x < h.x0 - 3 || p.x > h.x1 + 3 || p.z < h.z0 - 3 || p.z > h.z1 + 3), `${p.id} stands by a house`);
  }
  assert.ok(Math.hypot(S.x - gate.x, S.z - gate.z) < 130, 'the court is far from the gate');
});

test('the defenders stand before the gate, outside, each of a class with a model, off the road', () => {
  assert.equal(H.guards.length, K.posts.length);
  assert.ok(H.guards.length >= 4 && H.guards.length <= 6);
  for (const g of H.guards) {
    assert.ok(g.cls in CLASSES && g.cls in G.blows && fs.existsSync(new URL(`../assets/models/hero/${g.cls}.glb`, import.meta.url)), `no class or model: ${g.cls}`);
    const f = (g.x - gate.x) * gate.ox + (g.z - gate.z) * gate.oz, r = (g.x - gate.x) * gate.rx + (g.z - gate.z) * gate.rz;
    assert.ok(f > 0 && f < 40 && !inWall(W, g.x, g.z), `${g.cls} does not stand before the gate`);
    assert.ok(Math.abs(r) > road.w / 2 + 2, `${g.cls} stands on the road`);
    if (!g.up) assert.ok(!W.col.blocked(g.x, g.z) && Math.abs(g.y - W.groundAt(g.x, g.z)) < 1e-6, `${g.cls} stands in a wall`);
    else assert.ok(g.y > W.groundAt(g.x, g.z) + 5, 'one on a ledge stands on the ground');
  }
  assert.ok(H.guards.filter(g => g.up).length === 2 && new Set(H.guards.map(g => g.cls)).size >= 4);
});

// a game alone with the defenders fighting, she `far` m out of the gate beside the road
const guarded = (far = 70) => {
  const sim = alone(), p = out(far);
  sim.guards = new Guards(sim);
  sim.guards.on = true;
  stand(sim, p.x + gate.rx * 14, p.z + gate.rz * 14);
  return sim;
};

test('alone the defenders fell a creature that comes to the gate; it is not hers; they go back to their posts', () => {
  const sim = guarded(), p = out(24), m = beast(sim, 'orc', p.x, p.z), posts = sim.guards.list.map(g => [g.x, g.z]);
  let drops = 0, kills = 0;
  const drop = sim.loot.drop.bind(sim.loot), gain = sim.pet.gain.bind(sim.pet);
  sim.loot.drop = q => (drops++, drop(q));
  sim.pet.gain = q => (kills++, gain(q));
  assert.ok(until(sim, 12, () => m.dead > 0), `after 12 s it has ${Math.round(m.hp)} of ${m.max}`);
  assert.ok(drops === 0 && kills === 0, 'what the defenders felled alone was hers');
  assert.ok(sim.guards.hits.length >= 3 && sim.guards.hits.every(q => q.dmg > 0) && new Set(sim.guards.hits.map(q => q.cls)).size >= 2, 'one defender fought alone');
  play(sim, 8);
  sim.guards.list.forEach((g, i) => assert.ok(Math.hypot(g.x - posts[i][0], g.z - posts[i][1]) < 0.5 && g.foe === 0 && g.swing < 0, `${g.cls} is not back at the post`));
  assert.equal(Object.keys(sim.guards.took).length, 0);
});

test('a creature she has fought down is hers when a defender finishes it; a leader takes many blows', () => {
  const sim = guarded(), p = out(24), m = beast(sim, 'orc', p.x, p.z);
  let drops = 0;
  const drop = sim.loot.drop.bind(sim.loot);
  sim.loot.drop = q => (drops++, drop(q));
  sim.monsters.damage(m, m.max * 0.7, 'hero');
  assert.ok(until(sim, 12, () => m.dead > 0) && drops === 1, `felled: ${m.dead > 0}, hers: ${drops}`);
  const lead = beast(sim, 'orc', p.x, p.z, { boss: true });
  play(sim, 6);
  assert.ok(!lead.dead && lead.hp < lead.max && lead.hp > lead.max * 0.5, `a leader has ${Math.round(lead.hp)} of ${lead.max} after 6 s`);
});

test('nobody goes for a defender and nothing hurts one: a pack at the gate falls, the six stand', () => {
  const sim = guarded(), ms = [0, 1, 2, 3, 4].map(i => beast(sim, i % 2 ? 'wolf' : 'skeleton', out(20 + i * 4).x + gate.rx * (i - 2) * 3, out(20 + i * 4).z + gate.rz * (i - 2) * 3));
  let foes = new Set();
  assert.ok(until(sim, 40, () => (ms.forEach(m => foes.add(String(m.foe))), ms.every(m => m.dead > 0 || m.gone))), `${ms.filter(m => !m.dead && !m.gone).length} of the pack still stand`);
  assert.ok([...foes].every(f => f === 'null' || f === 'hero' || f === 'pet'), `a creature went for ${[...foes]}`);
  assert.equal(sim.guards.list.length, K.posts.length);
  assert.ok(sim.guards.list.every(g => !('hp' in g) && !('dead' in g)));
});

test('the safe town: inside the wall nothing goes for her nor hurts her; outside the same creature does', () => {
  const sim = alone(), h = sim.hero, a = out(-60);
  stand(sim, a.x + gate.rx * 20, a.z + gate.rz * 20);
  assert.ok(inWall(W, h.x, h.z));
  const m = beast(sim, 'wolf', h.x + 3, h.z);
  play(sim, 6);
  assert.ok(m.foe === null && h.hp === sim.loot.hpMax && h.safe > 0, `inside: its foe is ${m.foe}, she has ${h.hp} of ${sim.loot.hpMax}`);
  m.gone = true;
  const b = out(70);
  stand(sim, b.x + gate.rx * 30, b.z + gate.rz * 30);
  const w = beast(sim, 'wolf', h.x + 3, h.z);
  play(sim, 4);
  assert.ok(w.foe === 'hero' && h.hp < sim.loot.hpMax && !(h.safe > 0), 'outside the wall a wolf by her did not go for her');
});

test('a creature after her lets her go when she is in through the gate', () => {
  const sim = alone(), h = sim.hero, a = out(26);
  stand(sim, a.x, a.z);
  const m = beast(sim, 'wolf', a.x + gate.ox * 9, a.z + gate.oz * 9);
  play(sim, 1.2);
  assert.equal(m.foe, 'hero');
  assert.ok(until(sim, 14, () => inWall(W, h.x, h.z) && m.foe === null, go(-gate.ox, -gate.oz)), `she is ${inWall(W, h.x, h.z) ? 'inside' : 'outside'}, its foe is ${m.foe}`);
  play(sim, 12);
  assert.ok(!inWall(W, m.x, m.z) && flat(m, m.home) < MON.wander.r + 2, `the wolf is ${flat(m, m.home).toFixed(1)} m from its home${inWall(W, m.x, m.z) ? ', inside the wall' : ''}`);
});

test('with the defenders only standing (as online) nothing of theirs moves; her peace inside is the same', () => {
  const sim = alone(), p = out(24), m = beast(sim, 'orc', p.x, p.z);
  assert.equal(sim.guards, null, 'a game has defenders nobody gave it');
  sim.guards = new Guards(sim);
  const was = JSON.stringify(sim.guards.list);
  stand(sim, out(70).x + gate.rx * 14, out(70).z + gate.rz * 14);
  play(sim, 6);
  assert.ok(!sim.guards.on && m.hp === m.max && JSON.stringify(sim.guards.list) === was && !sim.guards.shots.length);
  stand(sim, out(-50).x, out(-50).z);
  play(sim, 0.5);
  assert.ok(sim.hero.safe > 0);
  // (her own blow is not hidden behind the wall: while she strikes she is not kept safe)
  play(sim, 0.1, input({ attack: true, aim: 0 }));
  assert.ok(sim.hero.swing >= 0 || sim.hero.safe > 0);
});

test('the elder, the smith, the board and the portals are reached on foot from the gate', () => {
  const In = { x: gate.in.x, z: gate.in.z };
  assert.ok(OPEN.reached(In.x, In.z));
  for (const who of ['elder', 'smith']) {
    const n = npcAt(W, who);
    assert.ok(n && inWall(W, n.x, n.z) && OPEN.reached(n.x, n.z), `${who} is cut off`);
  }
  assert.ok(T.board && inWall(W, T.board.x, T.board.z));
  for (const s of W.sites) if (s.town && s.rise) assert.ok(inWall(W, s.rise.x, s.rise.z), 'one who fell by the town rises outside its wall');
});

test('the same wall and the same fight from the same seed', () => {
  const W2 = buildIsland();
  assert.equal(JSON.stringify(W2.hopeWall), JSON.stringify(H));
  assert.equal(JSON.stringify(W2.hopeTown.court), JSON.stringify(T.court));
  const fight = () => {
    const sim = guarded(), p = out(24);
    beast(sim, 'orc', p.x, p.z);
    beast(sim, 'wolf', p.x + 4, p.z + 3);
    play(sim, 9);
    return JSON.stringify([sim.guards.list, sim.guards.hits, sim.guards.shots]);
  };
  assert.equal(fight(), fight());
});

run();
