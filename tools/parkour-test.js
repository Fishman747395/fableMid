// Parkour and the obstacle course, run in Node with no browser:  node tools/parkour-test.js ["a part of a test's name"]
// The rules (shared/parkour.js, numbers config/core.js PARKOUR) are tried on the course by Город Надежды
// (shared/island-course.js, config/course.js): each of its boxes is first checked to be what it is taken for. Then a
// bot runs the whole course by the keys alone (tools/lib/parkour-bot.js). Nothing here uses luck.
import assert from 'node:assert/strict';
import './lib/parkour-on.js'; // (first: the island below is built with its course)
import { HERO, PARKOUR as P, JUMP } from '../shared/config/core.js';
import { COURSE } from '../shared/config/course.js';
import { isFree, startOf } from '../shared/map.js';
import { W, test, run, alone, stand, input, play, until, flat, HOUSE } from './lib/isle.js';
import { runCourse } from './lib/parkour-bot.js';
import { courseBy } from '../shared/island-course.js';
import { CAM, standBack } from '../client/camera.js';

const C = W.course, part = Object.fromEntries((C ? C.parts : []).map(p => [p.id, p])), lane = C ? C.z + COURSE.lane : 0, EAST = Math.PI / 2;
const east = (more = {}) => input({ mx: 1, aim: EAST, ...more });
/** A game with her standing on the course's floor (or on a part's top), looking east. */
const at = (x, z = lane) => {
  const sim = alone();
  stand(sim, x, z, EAST);
  return sim;
};
const kind = h => (h.park ? h.park.k : '');
const high = p => p.top - C.y;

test('the course is by where the game begins, on free dry level ground off every road, clear of the start, the dummies and the portals; its parts are what they are taken for', () => {
  assert.ok(C, 'no room was found for the course by where the game begins');
  const S = startOf(W), mid = { x: C.x + C.len / 2, z: C.z + C.wide / 2 };
  assert.ok(flat(S, mid) < 250, `the course is ${Math.round(flat(S, mid))} m from where the game begins`);
  for (const p of [S, ...W.drill.list, ...W.portals]) assert.ok(p.x < C.x - 5 || p.x > C.x + C.len + 5 || p.z < C.z - 5 || p.z > C.z + C.wide + 5, 'something of the start stands on the course');
  for (let x = C.x; x <= C.x + C.len; x += 2)
    for (let z = C.z; z <= C.z + C.wide; z += 2.5) {
      const g = W.groundAt(x, z);
      assert.ok(g <= C.y && C.y - g < COURSE.level + COURSE.lift + 0.05, `the floor is ${(C.y - g).toFixed(2)} m over the ground`);
      assert.ok(W.roadClear(x, z, 1) && W.waterAt(x, z) < g, 'the course lies on a road or in water');
    }
  for (let ix = Math.floor(C.x / 64); ix <= Math.floor((C.x + C.len) / 64); ix++)
    for (let iz = Math.floor(C.z / 64); iz <= Math.floor((C.z + C.wide) / 64); iz++)
      for (const t of W.trees.cell(ix, iz).trees) assert.ok(t.x < C.x || t.x > C.x + C.len || t.z < C.z || t.z > C.z + C.wide, 'a tree grows through the course');
  assert.equal(C.parts.length, COURSE.parts.length + 1);
  assert.ok(Math.abs(high(part.vault1) - 1) < 1e-9 && part.vault1.maxX - part.vault1.minX <= P.vault.deep, 'vault1 is not a thin box of 1 m');
  assert.ok(Math.abs(high(part.block) - 2) < 1e-9 && Math.abs(high(part.tall) - 4) < 1e-9 && Math.abs(high(part.ledge1) - 2.6) < 1e-9 && part.ledge1.base > C.y + 2, 'the wall of 2 m, the wall of 4 m, the plank at 2.6 m');
  assert.ok(part.far.minX - part.step.maxX === 5 && part.far.top === part.step.top, 'the gap is not 5 m between two tops of one height');
  // (every box is in the map's walls: she stands on the floor, and a part is a wall to her feet)
  assert.equal(W.col.floor(C.x + 3, lane, Infinity, -Infinity), C.y);
  assert.ok(!isFree(W, part.block.minX + 1, lane, HERO.r, C.y), 'the block is no wall');
});

test('a 1 m box is vaulted at a run without stopping; at a walk it is a wall', () => {
  const sim = at(part.vault1.minX - 6), h = sim.hero;
  let slowest = Infinity, seen = false, over = 0;
  assert.ok(until(sim, 3, () => h.x > part.vault1.maxX + 1.5 && !h.park, () => {
    if (h.x > part.vault1.minX - 2) slowest = Math.min(slowest, Math.hypot(h.vx, h.vz));
    if (kind(h) === 'vault') (seen = true), (over = Math.max(over, h.y - part.vault1.top));
    return east({ run: true });
  }), 'she did not get past the box');
  assert.ok(seen && slowest >= P.vault.speed, `a vault: ${seen}; her slowest by the box ${slowest.toFixed(1)} m/s`);
  assert.ok(over > 0 && !h.air && h.y === C.y, 'her feet did not clear the top, or she did not land on the floor');
  const walk = at(part.vault1.minX - 3);
  play(walk, 2, east());
  assert.ok(walk.hero.x < part.vault1.minX && !walk.hero.park && walk.hero.y === C.y, 'walking, she went over the box');
});

test('the knee-high box a metre deep and the chest-high one are vaulted too; a box too deep is stepped onto at a run', () => {
  for (const id of ['vault2', 'vault3']) {
    const sim = at(part[id].minX - 6), h = sim.hero;
    let seen = false;
    assert.ok(until(sim, 3, () => h.x > part[id].maxX + 1.5 && !h.park, () => ((seen = seen || kind(h) === 'vault'), east({ run: true }))) && seen, `${id} was not vaulted`);
  }
  // (from the block's top the step is 1.2 m up and 3 m deep: no vault, she is up on it and runs on)
  const sim = at(part.block.minX + 0.6), h = sim.hero;
  let seen = '';
  assert.ok(until(sim, 3, () => !h.air && h.y === part.step.top, () => ((seen = kind(h) || seen), east({ run: true }))), 'she is not on the step');
  assert.equal(seen, 'mantle');
});

test('a 2 m wall is mantled at a jump from the ground: hands on the edge, up, she stands on it; with no jump it is a wall', () => {
  const sim = at(part.block.minX - HERO.r - 0.2), h = sim.hero;
  play(sim, 1, east());
  assert.ok(!h.park && h.y === C.y && h.x < part.block.minX, 'she went up the wall with no jump');
  sim.step(east({ jump: true }));
  assert.equal(kind(h), 'mantle');
  let t = 0, rose = true, last = h.y;
  assert.ok(until(sim, 2, () => !h.park, () => ((t += 1 / 60), (rose = rose && h.y >= last - 1e-9), (last = h.y), east())), 'the mantle never ended');
  assert.ok(!h.air && h.y === part.block.top && h.x > part.block.minX && rose, 'she does not stand on the wall');
  assert.ok(t > 0.4 && t < 1, `the mantle took ${t.toFixed(2)} s`);
});

test('with the parkour off (the game\'s own setting, PARKOUR.on) a jump at the 2 m wall is a plain jump (no mantle, no hang: she lands as any jump lands), and no course is laid', () => {
  P.on = false;
  try {
    const sim = at(part.block.minX - HERO.r - 0.2), h = sim.hero;
    sim.step(east({ jump: true }));
    play(sim, 2, () => (assert.equal(h.park, null), east()));
    const w = {};
    courseBy(w);
    assert.equal(w.course, null, 'a course was laid with the parkour off');
  } finally {
    P.on = true;
  }
});

test('a 4 m wall is not mantled, and a plain jump does not reach its top; her second jump does (the reach is PARKOUR\'s numbers)', () => {
  const x = part.tall.minX - HERO.r - 0.2, z = (part.tall.minZ + part.tall.maxZ) / 2;
  const sim = at(x, z), h = sim.hero;
  sim.step(east({ jump: true }));
  let top = 0;
  play(sim, 2, () => ((top = Math.max(top, h.y - C.y)), assert.equal(h.park, null), east()));
  assert.ok(!h.air && h.y === C.y && top < 4 - P.hands - P.over, `a plain jump lifted her feet ${top.toFixed(2)} m`);
  const two = at(x, z), g = two.hero;
  two.step(east({ jump: true }));
  play(two, 0.38, east());
  two.step(east({ jump: true }));
  assert.ok(until(two, 2, () => kind(g) === 'hang', east()), 'with her second jump she did not catch the top of the 4 m wall');
});

test('a ledge at 2.6 m is hung from: a jump at the wall and she holds it, her hands at its edge; she shimmies along it to its end; the key away lets her go', () => {
  const L = part.ledge1, sim = at(L.minX - HERO.r - 0.3, L.minZ + 1.5), h = sim.hero;
  sim.step(east({ jump: true }));
  assert.ok(until(sim, 1, () => kind(h) === 'hang'), 'she did not catch the ledge');
  assert.ok(Math.abs(h.y + P.hands - L.top) < 1e-9 && Math.abs(L.minX - h.x - HERO.r - P.gap) < 1e-9 && h.air, 'she does not hang at the ledge\'s edge');
  const held = { x: h.x, y: h.y, z: h.z };
  play(sim, 2);
  play(sim, 1, east()); // (the key into the wall: no room to stand on a plank, she stays)
  assert.deepEqual({ x: h.x, y: h.y, z: h.z }, held, 'she did not hold still');
  play(sim, 0.5, input({ mz: 1 }));
  assert.ok(Math.abs(h.z - held.z - 0.5 * P.hang.shimmy) < 0.03 && h.park.s === -1 && h.x === held.x && h.y === held.y, `she shimmied ${(h.z - held.z).toFixed(2)} m in half a second`);
  play(sim, 4, input({ mz: 1 }));
  assert.ok(Math.abs(L.maxZ - P.edge - h.z) < 0.03 && h.park.s === 0, 'she did not stop at the ledge\'s end, both hands on it');
  play(sim, 4, input({ mz: -1 }));
  assert.ok(Math.abs(L.minZ + P.edge - h.z) < 0.03, 'nor at its other end');
  sim.step(input({ mx: -1 }));
  assert.equal(h.park, null);
  assert.ok(until(sim, 1, () => !h.air, input({ mx: -1 })) && h.y === C.y && !h.park, 'she did not drop to the floor');
});

test('from a hang: a jump with the key along the wall leaps to the ledge beside, a jump leaps to the ledge above, then to the wall\'s top, and there she pulls herself up; a jump with the key away pushes her off', () => {
  const sim = at(part.ledge1.minX - HERO.r - 0.3, part.ledge1.maxZ - 0.5), h = sim.hero, hung = p => kind(h) === 'hang' && Math.abs(h.park.top - p.top) < 1e-9;
  sim.step(east({ jump: true }));
  assert.ok(until(sim, 1, () => hung(part.ledge1)), 'no hang');
  sim.step(input({ mz: 1, jump: true }));
  assert.equal(kind(h), 'leap');
  assert.ok(until(sim, 1, () => hung(part.ledge2)) && h.z > part.ledge2.minZ + P.edge - 1e-6, 'she did not leap to the ledge beside');
  sim.step(input({ jump: true }));
  assert.ok(until(sim, 1, () => hung(part.ledge3)), 'she did not leap to the ledge above');
  sim.step(input({ jump: true }));
  assert.ok(until(sim, 1, () => hung(part.wall)), 'she did not leap to the wall\'s top');
  sim.step(input({ jump: true }));
  assert.equal(kind(h), 'mantle');
  assert.ok(until(sim, 2, () => !h.park) && !h.air && h.y === part.wall.top, 'she does not stand on the wall');
  // off the wall
  const off = at(part.ledge1.minX - HERO.r - 0.3, part.ledge1.minZ + 1.5), g = off.hero;
  off.step(east({ jump: true }));
  until(off, 1, () => kind(g) === 'hang');
  off.step(input({ mx: -1, jump: true }));
  assert.ok(!g.park && g.vx === -P.off.v && g.vy === P.off.up, 'no jump off the wall');
  assert.ok(until(off, 2, () => !g.air, input({ mx: -1 })) && g.x < part.ledge1.minX - 2 && !g.park, 'she did not land away from the wall');
});

test('a gap of 5 m is jumped at a run; short of it, at a walk, she falls into it', () => {
  const sim = at(part.step.minX + 0.5), h = sim.hero;
  assert.ok(until(sim, 2, () => h.x > part.step.maxX - 0.6, east({ run: true })));
  sim.step(east({ run: true, jump: true }));
  assert.ok(until(sim, 2, () => !h.air, east({ run: true })) && h.y === part.far.top && h.x >= part.far.minX, `she landed at ${(h.x - C.x).toFixed(1)} m, ${(h.y - C.y).toFixed(1)} m up`);
  const walk = at(part.step.maxX - 0.3), g = walk.hero;
  walk.step(east({ jump: true }));
  assert.ok(until(walk, 3, () => !g.air && !g.park, east()) && g.y === C.y, 'walking, she crossed the gap');
});

test('a drop from the tower at a run ends in a roll that carries her on; stepping off it slowly, she only lands', () => {
  const T = part.tower, sim = at(T.minX + 0.5, T.minZ + 2), h = sim.hero;
  assert.equal(h.y, T.top);
  let roll = 0, fell = 0;
  assert.ok(until(sim, 4, () => !h.air && h.x > T.maxX && !h.rush, () => ((fell = Math.min(fell, h.vy)), h.rush && h.rush.roll === 2 && roll++, east({ run: true }))), 'she did not come down');
  assert.ok(roll > 0 && fell < -P.roll.v && h.y === C.y, `no roll (she fell at ${(-fell).toFixed(1)} m/s)`);
  assert.ok(Math.abs(roll / 60 - 0.35) < 0.04, `the roll took ${roll} steps`);
  const slow = at(T.maxX - 0.2, T.minZ + 2), g = slow.hero;
  let any = false;
  assert.ok(until(slow, 1, () => g.air, east()));
  assert.ok(until(slow, 4, () => !g.air && g.x > T.maxX, () => ((any = any || !!g.rush), input({}))) && !any && g.y === C.y, 'she rolled with no speed');
});

test('a house\'s wall is not climbed (it has no top to reach): a jump at it is a jump', () => {
  const sim = alone(), h = sim.hero;
  stand(sim, HOUSE.x, HOUSE.z + HOUSE.d / 2 + HERO.r + 0.2, Math.PI); // (by its south wall, looking north at it)
  const y = h.y;
  sim.step(input({ mz: -1, aim: Math.PI, jump: true }));
  let top = 0;
  play(sim, 2, () => ((top = Math.max(top, h.y - y)), assert.equal(h.park, null), input({ mz: -1, aim: Math.PI })));
  assert.ok(top > 1.5 && !h.air && Math.abs(h.y - y) < 0.3, 'her jump at the house\'s wall was no plain jump');
});

test('a blow lets go of the ledge: low, her blade swings as she drops; high, it is her plunge', () => {
  const low = at(part.ledge1.minX - HERO.r - 0.3, part.ledge1.minZ + 1.5), h = low.hero;
  low.step(east({ jump: true }));
  until(low, 1, () => kind(h) === 'hang');
  low.step(input({ attack: true, aim: EAST }));
  assert.ok(!h.park && h.swing >= 0, 'her blade did not swing');
  const sim = at(part.ledge1.minX - HERO.r - 0.3, part.ledge2.minZ + 1), g = sim.hero;
  sim.step(east({ jump: true }));
  until(sim, 1, () => kind(g) === 'hang');
  sim.step(input({ jump: true }));
  assert.ok(until(sim, 1, () => kind(g) === 'hang' && g.park.top === part.ledge3.top));
  sim.step(input({ attack: true, aim: EAST }));
  assert.ok(!g.park && g.plunge, 'no plunge from the high ledge');
  assert.ok(until(sim, 2, () => !g.air) && g.y === C.y);
});

test('the camera stays out of the wall she hangs on and of the box she mantles, whichever way it is turned (the page\'s own way back from a wall)', () => {
  // (where client/camera.js FollowCam puts it: standBack)
  const out = (h, name) => {
    const at = { x: h.x, y: h.y + CAM.foot.lift, z: h.z };
    assert.ok(!W.col.blocked(at.x, at.z, true, at.y), `${name}: the point the camera looks at is in a wall`);
    for (let yaw = 0; yaw < 2 * Math.PI; yaw += Math.PI / 24)
      for (const pitch of [-0.3, 0, 0.2, 0.6]) {
        const back = { x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
        const d = standBack(W, at, back, CAM.foot.dist), c = { x: at.x + back.x * d, y: at.y + back.y * d, z: at.z + back.z * d };
        assert.ok(!W.col.blocked(c.x, c.z, true, c.y), `${name}: turned ${yaw.toFixed(2)}, ${pitch} up, the camera is in a wall (${d.toFixed(2)} m back)`);
      }
  };
  const sim = at(part.ledge1.minX - HERO.r - 0.3, part.ledge1.minZ + 1.5), h = sim.hero;
  sim.step(east({ jump: true }));
  assert.ok(until(sim, 1, () => kind(h) === 'hang'));
  out(h, 'hanging');
  const up = at(part.block.minX - HERO.r - 0.2), g = up.hero;
  up.step(east({ jump: true }));
  assert.equal(kind(g), 'mantle');
  until(up, 2, () => !g.park, () => (out(g, 'in a mantle'), east()));
  out(g, 'on the block');
});

test('what she is in is plain numbers (it goes to the page as it is), and the same keys give the same climb', () => {
  const a = alone(), b = alone();
  const A = runCourse(a), B = runCourse(b, { each: () => assert.deepEqual(JSON.parse(JSON.stringify(b.hero.park)), b.hero.park) });
  assert.deepEqual(A, B);
  assert.equal(JSON.stringify(a.hero), JSON.stringify(b.hero));
});

test('a bot runs the whole course by the keys alone: three vaults, the mantle, the gap, the roll, the hang, the shimmy, the leaps aside and up, the wall, the tower, the roll', () => {
  const R = runCourse(alone());
  assert.ok(R.done, `the bot stopped at «${R.at}» after ${R.secs.toFixed(1)} s`);
  assert.equal(R.vaults, 3);
  assert.ok(R.mantles >= 3 && R.hangs >= 4 && R.leaps === 3 && R.rolls === 2, JSON.stringify(R));
  assert.ok(R.shimmy > 0.2 && Math.abs(R.top - (part.wall.top - C.y)) < 0.3 && R.secs < 20, JSON.stringify(R));
  void JUMP;
});

run();
