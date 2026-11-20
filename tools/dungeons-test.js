// The home city and the dungeons, run in Node with no browser:  node tools/dungeons-test.js ["a part of a test's name"]
// She starts in МИД by the Defenders' HQ (shared/hq.js); six portals stand in a row by the road out of the city, each
// taking her (from the first level of its range) into a dungeon laid by MID's plan past the world's edge
// (shared/world/dungeon.js, config/dungeon.js), whose creatures are this game's kinds, four times as strong, asleep while
// nobody is in; wardens hold the seals shut before the final boss; the fallen stand again (shared/dungeons.js); online the
// room's herd holds them, one world for all (server/room.js).
import assert from 'node:assert/strict';
import { NET, HQ } from '../shared/config/core.js';
import { SPECIES, MON } from '../shared/config/bestiary.js';
import { BANDS } from '../shared/config/progress.js';
import { DUNGEONS, DUNGEON, GRADES, DEN } from '../shared/config/dungeon.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { startOf, carStartOf, isFree } from '../shared/map.js';
import { setLevel, killXp } from '../shared/progress.js';
import { sealsOf, sealBit, titleOf } from '../shared/dungeons.js';
import { readMon } from '../shared/protocol.js';
import { W, test, input, play, until, flat, stand, run } from './lib/creatures.js';
import { roomOf, put, steps } from './lib/online.js';

const D = W.dungeons, RINGS = W.portals.filter(p => p.di !== undefined), INS = D.map(d => RINGS.find(p => p.id === d.id + '_in')), OUTS = D.map(d => RINGS.find(p => p.id === d.id + '_out'));
const ahead = (p, m) => ({ x: p.x + Math.sin(p.yaw) * m, z: p.z + Math.cos(p.yaw) * m }); // (a ring faces the way one comes to it)
// she walks into a ring from `m` m before it; returns once the step has taken her somewhere, or `most` s
function into(sim, p, m = 4, most = 3) {
  const at = ahead(p, m), h = stand(sim, at.x, at.z, p.yaw + Math.PI), dx = p.x - at.x, dz = p.z - at.z, d = Math.hypot(dx, dz);
  until(sim, most, () => flat(h, at) > m + 3, input({ mx: dx / d, mz: dz / d }));
  return h;
}
const told = (sim, kind) => sim.events.filter(e => e.kind === kind);
/** A game with her inside a dungeon (its creatures stood), at a place. */
function down(d, x = d.ent.x, z = d.ent.z) {
  const sim = new Sim(W);
  stand(sim, x, z);
  sim.step(NO_INPUT);
  return sim;
}
const denOf = (sim, d) => sim.monsters.dens[d.i];

test('six dungeons by MID\'s plans past the world\'s east edge: each its own name, its levels, its creatures of tiers its first level has opened (no S before the fourth); the wardens before the seals, the final boss behind them', () => {
  assert.equal(D.length, 6);
  assert.deepEqual(D.map(d => d.name), DUNGEONS.map(c => c.name));
  assert.deepEqual(D.map(d => d.lv), [[1, 22], [22, 45], [45, 60], [60, 75], [75, 90], [90, 100]]);
  for (const [i, d] of D.entries()) {
    assert.ok(d.x0 > W.edge && D.every(o => o === d || o.x1 <= d.x0 || o.x0 >= d.x1), `${d.id} is not past the edge, or lies in another`);
    assert.ok(d.isFloor(d.ent.x, d.ent.z) && W.dunAt(d.ent.x, d.ent.z) === d && W.floorAt(d.ent.x, d.ent.z, 50) === d.y && !W.col.blocked(d.ent.x, d.ent.z), `${d.id}: its entrance is no floor`);
    for (const s of d.spots) {
      const S = SPECIES[s.kind], B = BANDS[S.tier];
      assert.ok(B[0] <= d.lv[0] && s.lv >= Math.max(B[0], d.lv[0]) && s.lv <= Math.min(B[1], d.lv[1]), `${d.id}: a ${s.kind} of level ${s.lv}`);
      assert.ok(i >= 3 || S.tier !== 'S', `${d.id}: an S-tier creature in one of the first three dungeons`);
      assert.ok(d.isFloor(s.x, s.z) && d.sealAt(s.x, s.z) % 2 === 0, `${d.id}: a creature in the rock or in a gate`);
    }
    const wards = d.spots.filter(s => s.warden), boss = d.spots.find(s => s.boss);
    assert.ok(wards.length >= 5 && boss && boss.grade === 4 && boss.lv === Math.min(BANDS[SPECIES[boss.kind].tier][1], d.lv[1]), `${d.id}: no wardens, or no boss at its top level`);
    // (a warden of seal g stands before it: the seals before it are all it needs open; the boss is behind them all)
    wards.forEach((s, k) => {
      const g = d.gmb.findIndex(l => l.includes(k));
      assert.ok(g >= 0 && d.sealAt(s.x, s.z) <= 2 * g, `${d.id}: warden ${s.name} stands behind its own seal`);
    });
    assert.equal(d.sealAt(boss.x, boss.z), 2 * d.gates, `${d.id}: the boss is not behind the seals`);
    // (packs of 4–5 where MID had one creature in five; a pack here and there has a seasoned leader)
    const mobs = d.spots.filter(s => !s.warden && !s.boss && !s.way), led = mobs.filter(s => s.lead).length / mobs.length;
    assert.ok(mobs.length > 100 && mobs.every(s => s.grade === 1 && s.n >= DEN.pack[0] && s.n <= DEN.pack[1]) && mobs.some(s => s.n === DEN.pack[0]) && mobs.some(s => s.n === DEN.pack[1]) && led > 0.04 && led < 0.2, `${d.id}: ${mobs.length} packs, ${(led * 100).toFixed(0)}% with a seasoned leader`);
  }
  // (the sixth is Kyiv's plan, mirrored)
  assert.ok(D[5].w === D[4].w && D[5].ent.x - D[5].x0 === D[4].x1 - D[4].ent.x, 'the throne is not Kyiv\'s plan mirrored');
});

test('with HQ.spawn \'airfield\' she comes in at the airfield, by the pad, facing the show across the runway, her car by the pad', () => {
  if (HQ.spawn !== 'airfield') return;
  const sim = new Sim(W), h = sim.hero, A = W.decor.airfield, at = startOf(W);
  assert.ok(flat(h, at) < 0.01 && flat(h, A.hub) < 0.01, 'she does not start at the airfield');
  assert.ok(Math.abs(Math.atan2(A.x - h.x, A.z - A.w / 2 - h.z) - h.yaw) < 0.01, 'she does not face the show');
  assert.ok(sim.car && flat(sim.car, A.carAt) < 0.01, 'her car is not by the pad');
  play(sim, 3);
  assert.ok(flat(h, at) < 0.01 && !h.dead, 'standing where she came in she was moved or hurt');
});

test('she starts in МИД by the Defenders\' HQ: the tallest tower of its old middle before her, on free ground in the square, her car at the kerb by her right, the dummies by her', () => {
  if (HQ.spawn !== 'hq') return; // (she comes in at the airfield: the test above)
  const sim = new Sim(W), h = sim.hero, at = startOf(W), T = W.hq.tower, core = W.buildings.filter(b => Math.abs(b.x) < W.HALF && Math.abs(b.z) < W.HALF);
  assert.ok(flat(h, at) < 0.01 && W.zoneAt(h.x, h.z) === 'city' && W.cityAt(h.x, h.z).id === 'city' && !W.realCityAt(h.x, h.z), 'she does not start in МИД');
  assert.ok(core.some(b => b.x === T.x && b.z === T.z && b.h === T.h) && T.h > 150 && at.name === 'Штаб Defenders', 'the HQ is not a tower of МИД\'s old middle');
  assert.ok(Math.abs(Math.atan2(T.x - h.x, T.z - h.z) - h.yaw) < 0.01 && flat(h, T) < 120 && W.col.ray(h.x, h.z, Math.sin(h.yaw), Math.cos(h.yaw), flat(h, T)) > flat(h, T) - T.w, 'the HQ is not before her, in plain sight');
  assert.ok(isFree(W, h.x, h.z, 1, h.y) && Math.abs(h.y - W.surfaceAt(h.x, h.z)) < 1e-6, 'she does not stand on free ground');
  const c = sim.car, right = { x: -Math.cos(h.yaw), z: Math.sin(h.yaw) };
  assert.ok(c && flat(c, carStartOf(W)) < 0.01 && flat(c, h) < 16 && (c.x - h.x) * right.x + (c.z - h.z) * right.z > 2 && W.zoneAt(c.x, c.z) === 'city', 'her car does not wait by her right');
  assert.ok(sim.dummies.length && sim.dummies.every(d => flat(d, h) < 14), 'the dummies are not by her');
  play(sim, 3);
  assert.ok(flat(h, at) < 0.01 && !h.dead, 'standing where she came in she was moved or hurt');
});

test('six portals stand in a row just outside МИД by the road from its shop: in the order of the levels, apart, on open ground, each with its name and levels', () => {
  const k = W.kiosk;
  INS.forEach((p, i) => {
    assert.ok(p && p.name === D[i].name && p.sub === `ур. ${D[i].lv[0]}–${D[i].lv[1]}` && p.lv === D[i].lv, `portal ${i + 1} has not its name and levels`);
    assert.ok(!W.inCity(p.x, p.z) && W.zoneAt(p.x, p.z) !== 'city' && flat(p, k) < 260 && !W.col.blocked(p.x, p.z) && W.slopeAt(p.x, p.z).s < 0.15, `portal ${i + 1} is not on open ground by МИД's shop`);
    if (i) assert.ok(flat(p, INS[i - 1]) > DUNGEON.row.gap - 0.1 && flat(p, INS[i - 1]) < 2 * DUNGEON.row.gap + 1, `portal ${i + 1} is not in the row`);
    assert.ok(OUTS[i] && W.dunAt(OUTS[i].x, OUTS[i].z) === D[i] && flat(OUTS[i], D[i].ent) < 20, `dungeon ${i + 1} has no portal back by its entrance`);
  });
  // (a road leads there: the row stands beside it)
  const road = W.roads.find(r => r.pts.some(q => Math.hypot(q[0] - INS[0].x, q[1] - INS[0].z) < DUNGEON.row.side + 6));
  assert.ok(road && !road.id.startsWith('cz'), 'no road leads to the portals');
  assert.ok(flat(INS[0], W.hq.start) < 1500, 'the row is far from the HQ');
});

test('a level-10 hero is refused at the second portal and let into the first; through it she is at its entrance, and back out beside it by the portal there', () => {
  const sim = new Sim(W);
  sim.levels = true;
  setLevel(sim, 10);
  let h = into(sim, INS[1]);
  assert.ok(!W.dunAt(h.x, h.z) && flat(h, INS[1]) < 5 && told(sim, 'dunLocked').some(e => e.lv === 22 && e.name === D[1].name), 'a level-10 hero went into the second dungeon, or was not told why not');
  assert.equal(told(sim, 'dunLocked').length, 1, 'the refusal was told every step');
  h = into(sim, INS[0]);
  assert.ok(W.dunAt(h.x, h.z) === D[0] && flat(h, D[0].ent) < 1 && told(sim, 'dunIn').length === 1, 'she did not come into the first dungeon at its entrance');
  play(sim, 1); // (standing at the entrance she stays there: no ring under her)
  assert.ok(W.dunAt(h.x, h.z) === D[0] && !h.air && h.y === D[0].y, 'she does not stand on the dungeon\'s floor');
  h = into(sim, OUTS[0]);
  assert.ok(!W.dunAt(h.x, h.z) && flat(h, INS[0]) < DUNGEON.out + 1 && flat(h, INS[0]) > INS[0].r && told(sim, 'dunOut').length === 1, 'the portal back did not take her out beside the one she went in by');
  // (the last of them lets in a hero of the top level)
  const top = new Sim(W);
  top.levels = true;
  setLevel(top, 100);
  h = into(top, INS[5]);
  assert.ok(W.dunAt(h.x, h.z) === D[5], 'a level-100 hero was refused at the last portal');
});

// a gate of a dungeon: a cell of it with the dungeon's way on one side and the room behind on the other, and a place of
// the way two cells before it
function gateOf(d) {
  const c = d.cell, w = d.w;
  for (let k = 0; k < d.w * d.h; k++) {
    if (d.seal[k] !== 1 || !d.floor[k]) continue;
    const i = k % w, j = (k - i) / w;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = (q, r) => d.x0 + (i + q * a + 0.5) * c, z = (q, r) => d.z0 + (j + q * b + 0.5) * c;
      if ([-1, -2, -3].every(q => d.sealAt(x(q), z(q)) === 0) && d.sealAt(x(1), z(1)) >= 1) return { from: { x: x(-3), z: z(-3) }, to: { x: x(0), z: z(0) }, u: { x: -a, z: -b } };
    }
  }
  return null;
}

test('a seal shuts the way to the final boss while a warden lives: she does not step into its gate; its wardens fallen, it opens (and is told), and she walks through', () => {
  const d = D[0], G = gateOf(d);
  assert.ok(G, 'no gate with the way before it');
  const sim = down(d, G.from.x, G.from.z), h = sim.hero, go = input({ mx: -G.u.x, mz: -G.u.z, run: true });
  assert.ok(sim.dungeons.isShut(d.i, 0) && (sealsOf(sim.monsters) & sealBit(d.i, 0)), 'the seal is open with its wardens standing');
  let deepest = 0;
  play(sim, 3, () => ((deepest = Math.max(deepest, d.sealAt(h.x, h.z))), go));
  assert.ok(deepest === 0 && told(sim, 'sealShut').length >= 1, `she stepped into the gate (${deepest}) while it was shut, or was not told why not`);
  for (const p of denOf(sim, d).packs) if (p.ward !== undefined) for (const m of p.members) sim.monsters.damage(m, 1e9, 'hero');
  sim.step(NO_INPUT);
  assert.ok(!sim.dungeons.isShut(d.i, 0) && told(sim, 'sealOpen').some(e => e.name === d.name), 'its wardens fallen, the seal is still shut, or it was not told');
  stand(sim, G.from.x, G.from.z);
  deepest = 0;
  play(sim, 3, () => ((deepest = Math.max(deepest, d.sealAt(h.x, h.z))), go));
  assert.ok(deepest >= 1, 'the seal open, she still does not walk into the gate');
  // (the Labyrinth's seal is its last pad: shut, it takes nobody)
  const L = D[2], pad = RINGS.find(p => p.di === L.i && p.seal === 0), lab = down(L, pad.x + 4, pad.z);
  assert.ok(lab.dungeons.isShut(L.i, 0));
  const at = into(lab, pad);
  assert.ok(W.dunAt(at.x, at.z) === L && L.sealAt(at.x, at.z) === 0 && told(lab, 'sealShut').length, 'the Labyrinth\'s last pad took her while its wardens stand');
});

test('a creature that falls stands again in its place after DEN.respawn s (a warden\'s and the boss\'s longer), even if she was out of the dungeon meanwhile', () => {
  const d = D[0], sim = down(d), den = denOf(sim, d);
  const p = den.packs.find(q => q.ward === undefined && q.respawn === DEN.respawn.mob && q.size >= DEN.pack[0] && flat(q, d.ent) > MON.far + 30 && flat(q, d.ent) < MON.wake);
  assert.ok(p, 'no creature of the dungeon to fell');
  assert.ok(den.packs.filter(q => q.ward !== undefined).every(q => q.respawn === DEN.respawn.warden) && den.packs.find(q => q.grade === 4).respawn === DEN.respawn.boss, 'a warden or the boss stands again as soon as a creature does');
  const was = p.members[0], size = p.size;
  for (const m of [...p.members]) sim.monsters.damage(m, 1e9, 'hero');
  play(sim, MON.corpse + 0.5);
  assert.ok(!p.members.length && Math.abs(p.wait - (DEN.respawn.mob - 0.5)) < 0.1, 'the fallen creature does not wait to stand again');
  // she goes up into МИД: the dungeon sleeps, its time is counted
  stand(sim, startOf(W).x, startOf(W).z);
  play(sim, DEN.respawn.mob / 2);
  assert.ok(!p.members.length, 'it stood again before its time');
  play(sim, DEN.respawn.mob / 2);
  stand(sim, d.ent.x, d.ent.z);
  sim.step(NO_INPUT);
  assert.ok(p.members.length === size && !p.members.includes(was) && p.members.every(m => m.hp === m.max && flat(m, p) < 3), 'it did not stand again in its place, whole');
});

test('its creatures are twice as strong as the open world\'s (twice the health, twice the blow, twice the experience; a pack\'s leader here and there seasoned, bigger), the wardens and the boss more; deeper is higher; a kill gives as much more experience; a warden and the boss are named', () => {
  const sim = new Sim(W), d = D[1];
  stand(sim, d.ent.x, d.ent.z);
  sim.step(NO_INPUT);
  const all = denOf(sim, d).packs.flatMap(p => p.members);
  for (const m of all) {
    const plain = sim.monsters.make(m.kind, m.x, m.z, { lv: m.lv }), Q = GRADES[m.grade];
    assert.ok(Math.abs(m.max / plain.max - Q.hp) < 0.02 && Math.abs(m.dmg / plain.dmg - Q.dmg) < 1e-9 && Math.abs(m.r / plain.r - Q.k) < 1e-9, `a ${m.kind} of grade ${m.grade} is not that much stronger`);
  }
  const mobs = all.filter(m => m.grade <= 2), mean = mobs.reduce((a, m) => a + GRADES[m.grade].hp, 0) / mobs.length;
  assert.ok(GRADES[1].hp === 2 && GRADES[1].dmg === 2 && GRADES[1].xp === 2 && mean >= 2 && mean < 2.2, `the mean creature has ×${mean.toFixed(2)} the health`);
  // (they stand in packs of 4–5 that notice as one: she comes near one of a pack, and all of it is after her)
  const pack = denOf(sim, d).packs.find(p => p.size >= DEN.pack[0] && !p.members[0].home.way && flat(p, d.ent) > 60 && flat(p, d.ent) < MON.wake);
  assert.ok(pack && pack.band, 'no pack that stands near the door');
  stand(sim, pack.members[0].x + DEN.aggro - 1.5, pack.members[0].z);
  sim.hero.y = d.y;
  play(sim, 0.2);
  assert.ok(pack.members.every(q => q.foe === 'hero'), `${pack.members.filter(q => q.foe === 'hero').length} of ${pack.size} of a pack are after her`);
  const near = mobs.filter(m => flat(m, d.ent) < 250), far = mobs.filter(m => flat(m, d.ent) > 600), lv = l => l.reduce((a, m) => a + m.lv, 0) / l.length;
  assert.ok(near.length && far.length && lv(far) > lv(near) + 4, `the levels do not rise inward: ${lv(near).toFixed(1)} near the door, ${lv(far).toFixed(1)} far in`);
  const m = mobs.find(q => q.grade === 1), boss = all.find(q => q.grade === 4);
  assert.ok(Math.abs(killXp(30, m) / killXp(30, { lv: m.lv, tier: m.tier }) - 2) < 0.05, 'a dungeon\'s kill does not give twice the experience');
  assert.equal(titleOf(W, boss), DUNGEONS[1].boss[1]);
  assert.ok(all.filter(q => q.grade === 3).every(q => DUNGEONS[1].minis.some(([, n]) => n === titleOf(W, q))) && titleOf(W, m) === null, 'a warden has not its own name');
});

test('a patrol walks its way and its place goes with it; one that stands keeps its place; a creature notices her only near', () => {
  const d = D[0], sim = down(d), den = denOf(sim, d), p = den.packs.find(q => d.spots[q.spot].way && d.spots[q.spot].way.length > 3);
  const s = d.spots[p.spot], m = p.members[0], still = den.packs.find(q => d.spots[q.spot].still && q.grade < 3).members[0], at = { x: still.x, z: still.z };
  stand(sim, p.x, p.z);
  // (out of its sight, but its dungeon awake: she stands off, far from it, in the dungeon)
  stand(sim, d.ent.x, d.ent.z);
  for (const q of den.packs) for (const o of q.members) if (o !== m && o !== still) o.dead = 1e9; // (only these two live: nobody else to be fought)
  m.home.aggro = still.home.aggro = 0.001;
  const from = { x: m.x, z: m.z }, home = s.way[m.home.i];
  play(sim, 20, () => {
    sim.hero.x = m.x + 60; // (she keeps near enough for the dungeon's creatures to live, out of their way)
    sim.hero.z = m.z;
    sim.hero.y = d.y;
    return NO_INPUT;
  });
  assert.ok(flat(m, from) > 8 && flat(m.home, m) < 1 && home, 'the patrol does not walk its way, or its place stays behind');
  assert.ok(Math.abs(DEN.aggro - Math.min(SPECIES[still.kind].aggro, DEN.aggro)) < 1e-9 && flat(still, at) < 0.5, 'one that stands walked off');
});

test('nobody inside: the dungeons\' creatures are not even stood, and a step of the game costs what it did without them', () => {
  const sim = new Sim(W);
  play(sim, 5);
  assert.ok(sim.monsters.dens.length === 6 && sim.monsters.dens.every(den => den.packs === null) && sim.monsters.near.every(m => !m.grade), 'a dungeon\'s creatures were stood with nobody in it');
  const time = (s, n) => {
    const t0 = process.hrtime.bigint();
    for (let i = 0; i < n; i++) s.step(NO_INPUT);
    return Number(process.hrtime.bigint() - t0) / 1e6 / n;
  };
  const a = new Sim(W), b = new Sim(W);
  b.monsters.dens = [];
  time(a, 300), time(b, 300); // (warm)
  let withDens = Infinity, without = Infinity;
  for (let k = 0; k < 5; k++) (withDens = Math.min(withDens, time(a, 600))), (without = Math.min(without, time(b, 600)));
  const inside = new Sim(W);
  stand(inside, D[1].ent.x, D[1].ent.z);
  time(inside, 60);
  const there = time(inside, 600);
  console.log(`      (a step in МИД: ${withDens.toFixed(3)} ms with the dungeons, ${without.toFixed(3)} ms without them; in a dungeon by its entrance: ${there.toFixed(3)} ms, ${inside.monsters.near.length} creatures living)`);
  assert.ok(withDens < without * 1.3 + 0.03, `the dungeons cost a step ${(withDens - without).toFixed(3)} ms with nobody in them`);
});

test('online the room\'s herd holds the dungeons\' creatures: two players inside are sent the same creature; the server\'s game refuses a level-10 player at the second portal and lets her into the first; the seal is the room\'s word', () => {
  const d = D[0], { room, ps, got } = roomOf(2), [a, b] = ps;
  for (const p of ps) setLevel(p.sim, 10);
  put(a.sim.hero, d.ent.x, d.ent.z);
  put(b.sim.hero, d.ent.x + 3, d.ent.z);
  steps(room, ps, NET.snap * 2);
  const ids = got.map(l => new Set(l.filter(m => m.t === 's').flatMap(m => m.mons.map(w => w[0]))));
  const both = [...ids[0]].filter(id => ids[1].has(id));
  assert.ok(both.length > 3, `the two players are sent ${both.length} creatures in common`);
  const w = got[0].filter(m => m.t === 's').flatMap(m => m.mons).find(q => q[0] === both[0]), body = readMon(w), m = room.herd.near.find(o => -o.id === both[0]);
  assert.ok(m && m.grade >= 1 && body.grade === m.grade && body.max === m.max && Math.abs(body.r - m.r) < 1e-9, 'a dungeon\'s creature is not read on the page as it is in the room');
  const snap = got[0].filter(m => m.t === 's').at(-1);
  assert.ok(snap.sh & sealBit(d.i, 0) && a.sim.dungeons.isShut(d.i, 0), 'the seal is not the room\'s word in her game');
  // (the second portal: walked into by her keys, the server's game refuses her; the first lets her in)
  const walk = (p, ring) => {
    const at = ahead(ring, 4);
    put(p.sim.hero, at.x, at.z, ring.yaw + Math.PI);
    const dx = ring.x - at.x, dz = ring.z - at.z, n = Math.hypot(dx, dz);
    steps(room, [p], 90, () => input({ mx: dx / n, mz: dz / n }));
  };
  walk(a, INS[1]);
  assert.ok(!W.dunAt(a.sim.hero.x, a.sim.hero.z) && a.sim.events.some(e => e.kind === 'dunLocked'), 'the server let a level-10 player into the second dungeon');
  walk(a, INS[0]);
  assert.ok(W.dunAt(a.sim.hero.x, a.sim.hero.z) === d, 'the server did not let her into the first');
});

run();
