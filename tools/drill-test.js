// The drill line, run in Node with no browser:  node tools/drill-test.js ["a part of a test's name"]
// Every kind of creature as a dummy in a row before where the game begins on the island (shared/island-drill.js,
// config/drill.js): it stands, strikes nobody, falls under her blows and stands again DRILL.back s after, where it
// stood; it gives nothing; every level sees it; three dragons of levels 1, 40 and 100, the last as big as an aeroplane.
import assert from 'node:assert/strict';
import { monGrow } from '../shared/progress.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { SPECIES } from '../shared/config/bestiary.js';
import { KITS } from '../shared/config/kits.js';
import { DRILL } from '../shared/config/drill.js';
import { HERO, NET } from '../shared/config/core.js';
import { startOf, carStartOf, isFree, riseOf } from '../shared/map.js';
import { packMon, readMon } from '../shared/protocol.js';
import { Room } from '../server/room.js';
import { QUESTS } from '../shared/config/quests.js';
import { W, test, run, flat } from './lib/isle.js';

const D = W.drill.list, G = W.drill.gate; // (the dummies; the yard's gate, off her way inland)
/** She is put at the yard's gate, before the line. */
const toGate = sim => (Object.assign(sim.hero, { x: G.x, z: G.z, y: W.surfaceAt(G.x, G.z) }), sim.step(NO_INPUT), sim);
/** A game at level 1 (her level counts: what she earns, the tiers she sees), standing where the game begins. */
function begun() {
  const sim = new Sim(W);
  sim.levels = true;
  sim.step(NO_INPUT);
  return sim;
}
const dummies = sim => sim.monsters.near.filter(m => m.dummy);
const steps = (sim, s) => {
  for (let i = 0; i < Math.round(s * 60); i++) sim.step(NO_INPUT);
};

test('the line: every kind once, weakest first, then the dragons of levels 1, 40 and 100 (small, as they are, as big as an aeroplane); each on free dry ground off the road, apart, facing the yard\'s gate', () => {
  const kinds = Object.keys(SPECIES).filter(k => k !== 'dragon');
  assert.deepEqual(D.slice(0, kinds.length).map(d => d.kind).sort(), kinds.sort());
  assert.deepEqual(D.slice(kinds.length).map(d => [d.kind, d.lv, d.k]), DRILL.dragons.map(d => ['dragon', d.lv, d.k]));
  assert.ok(SPECIES.dragon.h * D.at(-1).k > 25, 'the big dragon is not as big as an aeroplane');
  D.forEach((d, i) => {
    const r = SPECIES[d.kind].r * d.k, g = W.groundAt(d.x, d.z);
    assert.ok(isFree(W, d.x, d.z, r, g) && W.roadClear(d.x, d.z, r) && W.waterAt(d.x, d.z) <= g, `${d.kind} ${d.lv}: not on free dry ground off the road`);
    if (i) assert.ok(flat(d, D[i - 1]) >= r + SPECIES[D[i - 1].kind].r * D[i - 1].k + DRILL.gap - 0.01, `${d.kind} ${d.lv}: stands in the one before it`);
    assert.ok(flat({ x: d.x + Math.sin(d.yaw), z: d.z + Math.cos(d.yaw) }, G) < flat(d, G), `${d.kind} ${d.lv}: it does not face the yard's gate`);
  });
});

test('where the game begins and she rises: on the quay of the ruined port, looking along the shore towards Hope, her car by her on the quay road; the line on its yard out of her first look and off her way to Hope; a new heroine is not put out of the town', () => {
  const sim = begun(), h = sim.hero, S = startOf(W), c = carStartOf(W);
  // on Тихая Гавань's quay: by its pier's landward end (DRILL.quay m inland of it, then along the port's quay: island-harbour.js), looking
  // along the shore towards Город Надежды, never out to sea
  const pier = W.kits.sets.find(k => k.kind === 'pier' && k.at === 'harbour'), out = [[0, 1], [1, 0], [0, -1], [-1, 0]][pier.q], half = KITS.things.pier.w[1];
  const end = { x: pier.x - out[0] * half, z: pier.z - out[1] * half };
  assert.ok(S === W.begin && Math.abs(flat(S, end) - DRILL.quay) < 30 && isFree(W, S.x, S.z, HERO.r, W.groundAt(S.x, S.z)), `the game begins ${flat(S, end).toFixed(0)} m from the pier's landward end`);
  const city = W.sites.find(s => s.key === 'hope'), toHope = Math.atan2(city.x - S.x, city.z - S.z), off = Math.abs(Math.atan2(Math.sin(S.yaw - toHope), Math.cos(S.yaw - toHope)));
  assert.ok(W.harbour && off < 0.45, `she looks ${(off * 180 / Math.PI).toFixed(0)}° away from Город Надежды`);
  assert.ok(flat(h, S) < 0.5, `she came into the world ${flat(h, S).toFixed(1)} m from it`);
  assert.ok(flat(sim.car, c) < 0.5 && flat(c, S) < DRILL.car + 6, 'her car does not wait by her');
  // (it stands on the port's paving and looks along the quay road, as she does: the first drive needs no turning round)
  const turn = Math.abs(Math.atan2(Math.sin(c.yaw - S.yaw), Math.cos(c.yaw - S.yaw)));
  assert.ok(W.harbour.paved(c.x, c.z) && turn < 0.3 && Math.abs(sim.car.yaw - c.yaw) < 1e-6 && isFree(W, c.x, c.z, 2, W.groundAt(c.x, c.z)), `her car looks ${(turn * 180 / Math.PI).toFixed(0)}° away from the quay road`);
  assert.ok(D.every(d => flat(d, G) >= DRILL.ahead - 1 && flat(d, G) < 200), 'the line is not before the yard\'s gate');
  // (what a newcomer first sees of the island is the harbour: no dummy and no pack of the test field stands within
  // her first look, 60° either side of it (or lives there: none within DRILL.wake of her), nor within 150 m of her,
  // nor by her straight way to Hope)
  const hope = W.sites.find(s => s.key === 'hope'), way = { x: hope.x - S.x, z: hope.z - S.z }, len = Math.hypot(way.x, way.z);
  for (const p of [...D, ...W.packs.filter(q => q.test)]) {
    const dx = p.x - S.x, dz = p.z - S.z, far = Math.hypot(dx, dz), off = Math.acos((dx * Math.sin(S.yaw) + dz * Math.cos(S.yaw)) / far) * 180 / Math.PI;
    const t = Math.max(0, Math.min(1, (dx * way.x + dz * way.z) / (len * len))), aside = Math.hypot(dx - way.x * t, dz - way.z * t);
    assert.ok(far > 150 && (off > 60 || far > DRILL.wake) && aside > 150, `${p.kind}: ${far.toFixed(0)} m from where the game begins, ${off.toFixed(0)}° off her look, ${aside.toFixed(0)} m from her way to Hope`);
  }
  // (she rises by it after a fall near it: the start's own place rises her there, island-places.js)
  const up = riseOf(W, S.x + 20, S.z + 20);
  assert.ok(flat(up, S) < 0.5, `she rises ${flat(up, S).toFixed(0)} m from where the game begins`);
});

test('a dummy strikes nobody and stands where it is: by an orc for 10 s she takes nothing; a heavy blow does not throw it', () => {
  const sim = toGate(begun()), h = sim.hero, orc = dummies(sim).find(m => m.kind === 'orc');
  Object.assign(h, { x: orc.x + orc.r + 0.6, z: orc.z, y: W.surfaceAt(orc.x + orc.r + 0.6, orc.z) });
  const hp = h.hp, at = { x: orc.x, z: orc.z };
  sim.monsters.damage(orc, 1, 'hero', true, 'heavy');
  steps(sim, 10);
  assert.ok(h.hp === hp && !h.dead, `she took ${hp - h.hp} from a dummy`);
  assert.ok(flat(orc, at) < 0.01 && orc.foe === null, 'the dummy moved, or went for her');
});

test(`a dummy falls under her blows and stands again ${DRILL.back} s after, where it stood, whole; it gives nothing: no experience, no thing, no card`, () => {
  const sim = toGate(begun()), h = sim.hero, wolf = dummies(sim).find(m => m.kind === 'wolf'), at = { x: wolf.x, z: wolf.z };
  const xp = h.xp, cards = JSON.stringify(sim.loot.cards);
  assert.ok(sim.monsters.damage(wolf, 1e6, 'hero', false, 'slash') === wolf.max && wolf.dead, 'the blow did not fell it');
  let t = 0;
  for (; t < 10 && !dummies(sim).some(m => m.kind === 'wolf' && !m.dead); t += 1 / 60) sim.step(NO_INPUT);
  const back = dummies(sim).find(m => m.kind === 'wolf' && !m.dead);
  assert.ok(back && Math.abs(t - DRILL.back) < 0.2, `it stood again after ${t.toFixed(2)} s`);
  assert.ok(flat(back, at) < 0.01 && back.hp === back.max, 'it stood again elsewhere, or not whole');
  assert.ok(h.xp === xp && !sim.drops.list.length && JSON.stringify(sim.loot.cards) === cards, 'a dummy gave her something');
  assert.ok(!sim.pet.mayTame(back), 'a dummy may be tamed');
});

test('every level sees every dummy, the dragon of level 100 too, and they are as strong as their level: at level 1 the big dragon is all but unbreakable', () => {
  const sim = toGate(begun()), seen = dummies(sim);
  assert.equal(sim.hero.lvl, 1);
  assert.equal(seen.length, D.length, `she sees ${seen.length} of ${D.length} dummies`);
  const dragons = seen.filter(m => m.kind === 'dragon').sort((a, b) => a.lv - b.lv);
  assert.deepEqual(dragons.map(m => m.lv), [1, 40, 100]);
  assert.ok(dragons[0].max < 400 && dragons[1].max === Math.round(SPECIES.dragon.hp * monGrow('S', 40).hp) && dragons[2].max > 2 * dragons[1].max, `the dragons' health: ${dragons.map(m => m.max).join(', ')}`);
  assert.ok(dragons[2].k === DRILL.dragons[2].k && dragons[0].k === DRILL.dragons[0].k, 'the dragons are not of their sizes');
});

test('online: the room\'s herd has the line, a player of level 1 is sent every dummy with its own size and health, and one felled is no kill of hers', () => {
  const room = new Room(W), p = room.join(() => {});
  assert.ok(flat(p.sim.hero, W.begin) < 3, 'a player does not come in where the game begins');
  Object.assign(p.sim.hero, { x: G.x, z: G.z, y: W.surfaceAt(G.x, G.z) }); // (she has walked to the yard)
  for (let i = 0; i < 3; i++) room.step();
  // (every dummy within her sight, NET.sight: the far end of the line comes as she comes nearer, as every creature does)
  const h = p.sim.hero, sent = room.herd.seen(h, room.tick, 1).filter(m => m.dummy);
  const within = room.herd.near.filter(m => m.dummy && Math.abs(m.x - h.x) <= NET.sight && Math.abs(m.z - h.z) <= NET.sight);
  assert.ok(within.length >= D.length - 5 && sent.length === within.length && within.some(m => SPECIES[m.kind].tier === 'S'), `a player of level 1 is sent ${sent.length} of the ${within.length} dummies in her sight`);
  const big = room.herd.near.find(m => m.dummy && m.lv === 100), wire = readMon(packMon(big));
  assert.ok(wire.dummy && wire.k === big.k && wire.max === big.max && wire.r === big.r, 'the wire loses the dummy\'s size or health');
  const wolf = room.herd.near.find(m => m.dummy && m.kind === 'wolf');
  room.herd.damage(wolf, 1e6, p.id, false, 'slash');
  assert.ok(wolf.dead && !room.herd.fallen.length, 'a dummy felled online is a kill');
});

test('a task to fell a kind leads her to its pack, never to the drill line\'s dummy of it (the gold mark: quests.js target; the map\'s marks of packs)', () => {
  const sim = begun(), i = QUESTS.findIndex(q => q.kill && q.kill.includes('wolf'));
  assert.ok(i >= 0, 'no task to fell wolves');
  Object.assign(sim.quests, { i, got: 0 }).begin(); // (her tasks are begun: the page's game, after her record is read)
  const goal = sim.quests.target(), dummy = D.find(d => d.kind === 'wolf');
  assert.ok(goal && !goal.dummy && flat(goal, dummy) > 1, 'the task to fell wolves leads her to the dummy wolf');
});

run();
