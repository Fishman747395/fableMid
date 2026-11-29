// The checks of her fight, run in Node with no browser:  node tools/fight-test.js
// The chain of three cuts, a creature thrown by her blows, her blows in the air, the dash, the mana and the three
// spells, a leader's guard and its rage. Played like tools/monsters-test.js, with the same helpers
// (tools/lib/creatures.js).
import assert from 'node:assert/strict';
import { TICK, HERO, SLASH, DASH, ROLL, MANA, SPELLS, PLUNGE } from '../shared/config/core.js';
import { SPECIES, RAID, KNOCK } from '../shared/config/bestiary.js';
import { NO_INPUT } from '../shared/sim.js';
import { isFree, floorAt } from '../shared/map.js';
import { weightOf } from '../shared/knock.js';
import { setClass } from '../shared/classes.js';
import { hurtHero } from '../shared/life.js';
import { W, test, input, play, until, flat, alone, stand, beast, go, cutAt, X0, Z0, HOUSE, run } from './lib/isle.js';

const EAST = Math.PI / 2, NORTH = Math.PI; // the yaws that look along +x (down the runway) and along −z
const WALL = HOUSE.z + HOUSE.d / 2; // the south wall of the house: she comes at it from the south, looking north
const near = (a, b, by = 1e-6) => Math.abs(a - b) <= by;
const once = (sim, over) => sim.step(input(over)); // a key pressed for one step
const tame = m => Object.assign(m, { dmg: 0 }); // a creature that does not hurt: the test counts her blows, not its
/** A game with her on the runway, looking down it, and strong creatures that do not hurt put `dx` m before her. */
function field(kind, ...dxs) {
  const sim = alone(), h = stand(sim, X0, Z0, EAST), them = dxs.map(dx => tame(beast(sim, kind, X0 + dx, Z0, { hp: 100 })));
  sim.step(NO_INPUT); // (the creatures about her are counted once a step: now her blows find them)
  return { sim, h, them, H: sim.monsters.hits };
}
/** An invasion's leader `dx` m before her. */
const leader = (sim, dx) => sim.monsters.add('orc', X0 + dx, Z0, { raid: true, boss: true, k: 3, hp: RAID.hp, dmg: RAID.dmg });
const lost = m => m.max - m.hp;

// ---- the chain ----
test('three cuts in a row are a chain: the second harder, the third a heavy one; then, or after a pause, it begins again', () => {
  const { sim, h, them: [yeti], H } = field('yeti', 2.5);
  assert.ok(SLASH.dmgK[0] < SLASH.dmgK[1] && SLASH.dmgK[1] < SLASH.dmgK[2] && SLASH.casts[2] > SLASH.casts[0], 'the chain does not grow');
  assert.ok(until(sim, 5, () => H.length >= 3, cutAt(sim, yeti)), 'three cuts did not land');
  H.slice(0, 3).forEach((b, i) => assert.ok(near(b.dmg, SLASH.dmg * SLASH.dmgK[i]) && b.kind === (i === 2 ? 'heavy' : 'slash'), `cut ${i + 1} of the chain took ${b.dmg} as a ${b.kind}`));
  assert.ok(h.combo === 2 && h.cast === SLASH.casts[2]);
  until(sim, 2, () => h.chainT === 0, cutAt(sim, yeti));
  assert.ok(h.combo === 0 && h.cast === SLASH.casts[0], 'after the third cut the chain does not begin again');

  // a pause longer than the chain allows: the first cut again; a shorter one: the second
  for (const [pause, combo] of [[SLASH.cd + SLASH.chain + 0.2, 0], [SLASH.cd + SLASH.chain - 0.35, 1]]) {
    const f = field('yeti', 2.5);
    until(f.sim, 2, () => f.H.length >= 1, cutAt(f.sim, f.them[0]));
    play(f.sim, pause);
    assert.ok(until(f.sim, 2, () => f.H.length >= 2, cutAt(f.sim, f.them[0])));
    assert.ok(f.h.combo === combo && near(f.H[1].dmg, SLASH.dmg * SLASH.dmgK[combo]), `after ${pause.toFixed(2)} s the cut is number ${f.h.combo + 1} of the chain`);
  }
});

test('the third cut throws a creature up: it flies back in an arc away from her, as high and as far as its weight lets it, strikes nothing the while, lands and lies a moment; a leader stands; never into a wall nor under the floor; the same cuts throw it the same way', () => {
  // (the place a creature was a step before the third cut landed, and the game when it has)
  const third = (sim, m) => {
    let was = { x: m.x, z: m.z };
    assert.ok(until(sim, 6, () => (sim.monsters.hits.length < 3 && (was = { x: m.x, z: m.z }), sim.monsters.hits.length >= 3), cutAt(sim, m)), 'three cuts did not land');
    return was;
  };
  // (its flight to where it lands, step by step: never in a wall, never under the floor)
  const fly = (sim, m) => {
    let top = 0, steps = 0;
    for (; m.knock && steps < 300; steps++) {
      sim.step(NO_INPUT);
      top = Math.max(top, m.lift);
      assert.ok(m.lift >= 0 && !W.col.blocked(m.x, m.z, true, m.y + HERO.step), `thrown, the ${m.kind} is in a wall or under the floor`);
    }
    return { top, steps };
  };
  const throwOf = () => {
    const { sim, h, them: [wolf] } = field('wolf', 2.5);
    wolf.dmg = SPECIES.wolf.dmg;
    const was = third(sim, wolf), hp = h.hp, w = weightOf(wolf);
    assert.ok(wolf.knock && wolf.knock.air && wolf.swing < 0 && wolf.cd > SLASH.stun[2] - 2 * TICK, 'the heavy cut did not throw the wolf up, or it may strike');
    const { top, steps } = fly(sim, wolf);
    assert.ok(near(top, Math.min(KNOCK.top, KNOCK.top / w), 0.15) && near(flat(wolf, was), Math.min(KNOCK.most, KNOCK.far / w), 0.4) && wolf.x > was.x, `the heavy cut threw the wolf ${top.toFixed(2)} m high and ${flat(wolf, was).toFixed(2)} m away`);
    assert.ok(near(steps * TICK, (2 * Math.sqrt(2 * KNOCK.g * Math.min(KNOCK.top, KNOCK.top / w))) / KNOCK.g, 0.05) && near(wolf.down, KNOCK.down, TICK + 1e-9) && wolf.lift === 0, `it flew ${(steps * TICK).toFixed(2)} s and lies ${wolf.down} s`);
    play(sim, KNOCK.down - 0.1);
    assert.equal(h.hp, hp, 'the wolf bit her as it flew or lay');
    return JSON.stringify(wolf);
  };
  assert.equal(throwOf(), throwOf(), 'the same cuts threw the wolf another way');

  const town = alone(), boss = (stand(town, X0, Z0, EAST), tame(leader(town, 4)));
  town.step(NO_INPUT);
  const stood = third(town, boss);
  assert.ok(flat(boss, stood) < 0.5 && !boss.knock && town.monsters.hits[2].kind === 'heavy', 'a leader was thrown');

  // (thrown at the wall of a house of Mid-City: it comes down before it)
  const city = alone(), hc = stand(city, HOUSE.x, WALL + 4, NORTH), pinned = tame(beast(city, 'wolf', HOUSE.x, WALL + 1.2, { hp: 100 }));
  city.step(NO_INPUT);
  third(city, pinned);
  assert.ok(pinned.knock, 'the wolf at the wall was not thrown');
  fly(city, pinned);
  assert.ok(!W.col.blocked(pinned.x, pinned.z, true, pinned.y + HERO.step) && pinned.z > WALL && isFree(W, hc.x, hc.z, 0.1, hc.y), 'the wolf was thrown into the house');
});

test('a blow pushes a creature by its strength over its weight: a plain cut moves a wolf further than a yeti; the strong (of the last tier, a warden, a leader) barely move; her pet\'s blows and the storm push none; a critical cut pops it up where it is', () => {
  const pushed = (kind, o = {}, blow = 'slash', crit = false, by = 'hero') => {
    const sim = alone(), m = (stand(sim, X0, Z0, EAST), tame(beast(sim, kind, X0 + 3, Z0, { hp: 100, ...o })));
    sim.step(NO_INPUT);
    const was = { x: m.x, z: m.z }, w = weightOf(m);
    sim.monsters.damage(m, 1, by, crit, blow);
    const thrown = !!m.knock;
    let top = 0;
    for (let i = 0; i < 120 && m.knock; i++) sim.step(NO_INPUT), (top = Math.max(top, m.lift));
    return { d: flat(m, was), top, w, thrown };
  };
  const wolf = pushed('wolf'), yeti = pushed('yeti');
  assert.ok(near(wolf.d, KNOCK.push.slash / wolf.w, 0.15) && near(yeti.d, KNOCK.push.slash / yeti.w, 0.15) && wolf.d > yeti.d * 2 && !wolf.top, `a cut pushed a wolf ${wolf.d.toFixed(2)} m, a yeti ${yeti.d.toFixed(2)} m`);
  const strong = [pushed('dragon', {}, 'heavy'), pushed('cerberus', {}, 'heavy'), pushed('orc', { grade: 3 }, 'heavy'), pushed('orc', { boss: true, raid: true, k: 3 }, 'heavy')];
  assert.ok(strong.every(o => o.d < 0.7 && o.top < KNOCK.low) && strong[0].d < 0.2 && !strong[3].thrown, `the heavy cut moved the strong ${strong.map(o => o.d.toFixed(2))} m`);
  const pet = pushed('wolf', {}, 'slash', false, 'pet'), storm = pushed('wolf', {}, 'storm');
  assert.ok(!pet.thrown && pet.d === 0 && !storm.thrown && storm.d === 0, 'her pet\'s blow or the storm\'s pushed a creature');
  const crit = pushed('wolf', {}, 'slash', true);
  assert.ok(near(crit.top, Math.min(KNOCK.top, (KNOCK.top * KNOCK.crit) / crit.w), 0.15) && near(crit.d, (KNOCK.push.slash * KNOCK.pop) / crit.w, 0.3), `a critical cut threw a wolf ${crit.top.toFixed(2)} m high, ${crit.d.toFixed(2)} m away`);
});

// ---- the roll ----
test('the roll carries her to her left or her right across her aim, whichever way she walks; nothing hurts her the while; it is ready again after its time, and is not the dash\'s wait', () => {
  const sim = alone(), h = stand(sim, X0, Z0, EAST);
  once(sim, { roll: 1, aim: EAST, mx: 1 }); // (looking east, her left is north: −z)
  assert.ok(h.rush && h.rush.roll === 1 && h.dodge > 0 && h.rollCd === ROLL.cd && sim.events.at(-1).kind === 'roll', 'Ctrl with A did not begin a roll to her left');
  assert.equal(hurtHero(sim, 50), 0, 'she was hurt in a roll');
  play(sim, ROLL.time + 0.05);
  assert.ok(!h.rush && near(Z0 - h.z, ROLL.far, 0.3) && near(h.x, X0, 0.3), `the roll carried her ${(Z0 - h.z).toFixed(2)} m to her left and ${(h.x - X0).toFixed(2)} m on, not ${ROLL.far} and 0`);
  play(sim, ROLL.safe);
  assert.equal(hurtHero(sim, 50), 50, 'after the roll she is still not hurt');
  once(sim, { roll: -1, aim: EAST });
  assert.ok(!h.rush, 'a second roll before its time');
  once(sim, { dash: true });
  assert.ok(h.rush && !h.rush.roll, 'the roll\'s wait kept her from a dash');
  play(sim, ROLL.cd);
  const z = h.z;
  once(sim, { roll: -1, aim: EAST });
  play(sim, ROLL.time + 0.05);
  assert.ok(near(h.z - z, ROLL.far, 0.3), 'the roll to her right did not go to her right');
  once(sim, { roll: 0, aim: EAST });
  assert.ok(!h.rush, 'she rolled with no side asked');
});

// ---- the dash ----
test('the dash carries her the way she goes, or looks; nothing hurts her the while; it is ready again after its time; a wall stops it', () => {
  const sim = alone(), h = stand(sim, X0, Z0, EAST), far = DASH.speed * DASH.time;
  once(sim, { dash: true });
  assert.ok(h.rush && h.dodge > 0 && h.dashCd === DASH.cd, 'Q did not begin a dash');
  assert.equal(hurtHero(sim, 50), 0, 'she was hurt in a dash');
  play(sim, DASH.time + 0.05);
  assert.ok(!h.rush && near(h.x - X0, far, 0.5) && near(h.z, Z0, 0.05) && h.vx === 0, `the dash carried her ${(h.x - X0).toFixed(2)} m, not ${far}`);
  play(sim, DASH.safe);
  assert.equal(hurtHero(sim, 50), 50, 'after the dash she is still not hurt');
  once(sim, { dash: true });
  assert.ok(!h.rush, 'a second dash before its time');
  play(sim, DASH.cd);
  once(sim, { dash: true, mx: -1, mz: 0 });
  assert.ok(h.rush && h.rush.vx < 0 && h.rush.vz === 0, 'the dash does not go the way of the keys');

  const city = alone(), hc = stand(city, HOUSE.x, WALL + 1.5, NORTH);
  once(city, { dash: true });
  play(city, DASH.time + 0.2);
  assert.ok(hc.z > WALL && isFree(W, hc.x, hc.z, 0.1, hc.y), 'the dash carried her into the house');
});

test('her cut steps her to a creature a little beyond her reach: she turns to it and is carried to it before the blow lands, which lands on it; too far, or out of her aim, she cuts where she aimed; a wall stops the step; a dash breaks it', () => {
  const C = SLASH.close, edge = (h, m) => flat(h, m) - m.r - HERO.r;
  const { sim, h, them: [orc], H } = field('orc', SLASH.range + 1.5);
  once(sim, { attack: true, aim: EAST + 0.4 }); // (her aim a little off it: she turns to it)
  assert.ok(h.rush && h.rush.step && near(h.yaw, Math.atan2(orc.x - h.x, orc.z - h.z), 0.02), 'her cut did not step her to the orc');
  const was = h.x;
  assert.ok(until(sim, 1, () => H.length > 0) && lost(orc) > 0, 'the blow of her step did not land on the orc');
  assert.ok(!h.rush && h.x - was > 1 && edge(h, orc) < C.keep + 0.4, `her step left her ${edge(h, orc).toFixed(2)} m from the orc's edge`);

  const far = field('orc', SLASH.range + C.far + 2); // (beyond the step)
  once(far.sim, { attack: true, aim: EAST });
  assert.ok(!far.h.rush && far.h.yaw === EAST, 'her cut stepped to a creature beyond its reach');
  const aside = field('orc', 4); // (it is to her east; she aims north)
  once(aside.sim, { attack: true, aim: NORTH });
  assert.ok(!aside.h.rush && aside.h.yaw === NORTH, 'her cut stepped to a creature out of her aim');

  // (round the house's corner: the straight way to it goes through the house's south wall)
  const city = alone(), corner = HOUSE.x + HOUSE.w / 2, hc = stand(city, corner - 1.5, WALL + 0.8, NORTH);
  const by = tame(beast(city, 'orc', corner + 1.2, WALL - 2, { hp: 100 }));
  city.step(NO_INPUT);
  once(city, { attack: true, aim: Math.atan2(by.x - hc.x, by.z - hc.z) });
  assert.ok(hc.rush && hc.rush.step, 'her cut did not step to the orc round the corner');
  play(city, SLASH.cast);
  assert.ok(hc.z > WALL && isFree(W, hc.x, hc.z, 0.1, hc.y), 'her step carried her into the house');

  const broken = field('orc', 5);
  once(broken.sim, { attack: true, aim: EAST });
  once(broken.sim, { dash: true, mx: 0, mz: 1 });
  assert.ok(broken.h.rush && !broken.h.rush.step && broken.h.rush.vz > 0, 'a dash did not break her step');
});

// ---- the mana ----
test('a spell costs mana, which comes back; with too little she is told so; a spell is not cast again before its time; fallen, she casts nothing', () => {
  const sim = alone(), h = stand(sim, X0, Z0, EAST), S = SPELLS.storm;
  once(sim, { spell: 'storm' });
  assert.ok(h.spell && h.spell.kind === 'storm' && near(h.mp, MANA.max - S.mp, 0.01) && near(h.cds.storm, S.cd, 0.01), 'the storm was not cast, or not paid for');
  play(sim, S.time + 0.1);
  const mp = h.mp;
  assert.ok(!h.spell && near(mp, MANA.max - S.mp + MANA.regen * (S.time + 0.1), 0.2), `her mana is ${mp.toFixed(1)}`);
  once(sim, { spell: 'storm' });
  assert.ok(!h.spell && h.mp >= mp, 'the storm was cast again before its time');
  play(sim, S.cd);
  once(sim, { spell: 'storm' });
  assert.ok(h.spell, 'its time over, the storm is not cast');
  play(sim, S.time + 0.1);

  h.mp = SPELLS.lunge.mp - 5;
  once(sim, { spell: 'lunge', aim: EAST });
  assert.ok(!h.spell && !h.rush && h.cds.lunge === 0 && sim.events.at(-1).kind === 'noMana' && near(h.x, X0, 0.01), 'a spell was cast with too little mana, or she was not told');
  play(sim, 30);
  assert.equal(h.mp, MANA.max, 'the mana goes over its most');

  hurtHero(sim, 1e9);
  once(sim, { spell: 'storm', dash: true });
  assert.ok(h.dead && !h.spell && !h.rush && h.mp === MANA.max, 'fallen, she casts');
});

// ---- the spells ----
test('the lunge carries her along her aim through the creatures: a strong blow to each by her way, once; unhurt the while; a wall stops it', () => {
  const sim = alone(), h = stand(sim, X0, Z0, 0), S = SPELLS.lunge, H = sim.monsters.hits;
  const [a, b, aside] = [[3, 0], [6, 1], [5, 9]].map(([dx, dz]) => tame(beast(sim, 'wolf', X0 + dx, Z0 + dz, { hp: 100 })));
  sim.step(NO_INPUT);
  once(sim, { spell: 'lunge', aim: EAST });
  assert.ok(h.spell && h.rush && h.yaw === EAST && near(h.mp, MANA.max - S.mp, 0.2) && near(h.cds.lunge, S.cd, 0.01), 'the lunge did not begin');
  assert.equal(hurtHero(sim, 50), 0, 'she was hurt in the lunge');
  play(sim, S.time + 0.1);
  assert.ok(!h.spell && !h.rush && near(h.x - X0, S.far, 1) && near(h.z, Z0, 0.3), `the lunge carried her ${(h.x - X0).toFixed(2)} m, ${(h.z - Z0).toFixed(2)} m aside`);
  assert.ok(near(lost(a), SLASH.dmg * S.dmg) && near(lost(b), SLASH.dmg * S.dmg) && lost(aside) === 0, `the wolves by her way lost ${lost(a)} and ${lost(b)}, the one aside ${lost(aside)}`);
  assert.ok(H.length === 2 && H.every(x => x.kind === 'lunge'));

  const city = alone(), hc = stand(city, HOUSE.x, WALL + 3, NORTH);
  once(city, { spell: 'lunge', aim: NORTH });
  play(city, S.time + 0.2);
  assert.ok(hc.z > WALL && isFree(W, hc.x, hc.z, 0.1, hc.y) && !hc.spell, 'the lunge carried her into the house');
});

test('the storm strikes everybody round her four times, a light blow each; she walks the while and does not swing', () => {
  const { sim, h, them: [ahead, behind, far], H } = field('wolf', 3, -3, 25), S = SPELLS.storm, blows = Math.round(S.time / S.every);
  once(sim, { spell: 'storm' });
  play(sim, S.time + 0.1);
  assert.ok(!h.spell && near(lost(ahead), blows * SLASH.dmg * S.dmg) && near(lost(behind), blows * SLASH.dmg * S.dmg) && lost(far) === 0, `the wolves by her lost ${lost(ahead)} and ${lost(behind)}, the far one ${lost(far)}`);
  assert.ok(H.length === 2 * blows && H.every(b => b.kind === 'storm'));

  const walk = alone(), hw = stand(walk, X0, Z0, EAST);
  once(walk, { spell: 'storm' });
  play(walk, S.time / 2, { ...go(1, 0, false), attack: true, aim: EAST });
  assert.ok(hw.spell && hw.swing < 0 && hw.x - X0 > HERO.walk * S.time * 0.4, 'in the storm she stands, or swings her blade');
});

test('the phantom rush: six blows, she by a creature at each, unhurt; one creature takes them all; a fallen one ends it; nobody near, it is not cast', () => {
  const S = SPELLS.phantom, blow = SLASH.dmg * S.dmg;
  const lone = alone(), hl = stand(lone, X0, Z0, EAST);
  once(lone, { spell: 'phantom' });
  assert.ok(!hl.spell && hl.mp === MANA.max && hl.cds.phantom === 0 && lone.events.at(-1).kind === 'noFoe', 'the rush was cast at nobody, or paid for');

  const { sim, h, them: [a, b], H } = field('wolf', 6, 11);
  once(sim, { spell: 'phantom' });
  assert.ok(h.spell && near(flat(h, a), a.r + 1, 0.3) && near(h.mp, MANA.max - S.mp, 0.2), `at the first blow she is ${flat(h, a).toFixed(2)} m from the nearest wolf`);
  assert.equal(hurtHero(sim, 50), 0, 'she was hurt in the rush');
  play(sim, S.hits * S.every + 0.2);
  assert.ok(!h.spell && H.length === S.hits && H.every(x => x.kind === 'phantom' && near(x.dmg, blow)), `${H.length} blows of the rush`);
  assert.ok(near(lost(a), 3 * blow) && near(lost(b), 3 * blow), `the two wolves lost ${lost(a)} and ${lost(b)}: not three blows each`);

  const one = field('wolf', 6);
  once(one.sim, { spell: 'phantom' });
  play(one.sim, S.hits * S.every + 0.2);
  assert.ok(near(lost(one.them[0]), S.hits * blow), 'a creature alone does not take all the blows');

  const weak = alone(), hw = stand(weak, X0, Z0, EAST), wolf = tame(beast(weak, 'wolf', X0 + 6, Z0));
  weak.step(NO_INPUT);
  once(weak, { spell: 'phantom' });
  play(weak, 3 * S.every);
  assert.ok(wolf.dead && !hw.spell && weak.monsters.hits.length === 2, 'the wolf fallen, the rush goes on');
});

// ---- in the air ----
test('in the air her blow finds what is level with her: a creature thrown high is out of reach from the ground and struck from her jump', () => {
  const hang = jump => {
    const sim = alone(), h = stand(sim, X0, Z0, EAST), wolf = tame(beast(sim, 'wolf', X0 + 2.2, Z0, { hp: 100 }));
    sim.step(NO_INPUT);
    if (jump) once(sim, { jump: true, aim: EAST }), play(sim, 2 * TICK);
    // (thrown up: at the top of its arc, 4.2 m over the floor)
    Object.assign(wolf, { knock: { air: true, vx: 0, vz: 0, vy: 0, y: wolf.y + 4.2, left: 1 }, lift: 4.2 });
    once(sim, { attack: true, aim: EAST });
    assert.ok(h.swing >= 0 && !h.plunge, 'her blow as she rises is not her plain one');
    play(sim, SLASH.cast);
    return { H: sim.monsters.hits, floor: wolf.y };
  };
  assert.equal(hang(false).H.length, 0, 'her cut from the ground struck a creature 4 m over her');
  const { H, floor } = hang(true);
  assert.ok(H.length === 1 && H[0].kind === 'slash' && H[0].y > floor + 3, 'her cut from her jump did not strike the creature in the air');
});

test('her plunge: her blow as she falls dives her straight down; landing, every creature round her is struck and thrown up; too low, or rising, it is her plain blow; every class has it', () => {
  const S = PLUNGE;
  for (const cls of ['blade', 'archer']) {
    const { sim, h, them: [a, b, far], H } = field('wolf', 2, -2.5, 25);
    setClass(sim, cls);
    once(sim, { jump: true, aim: EAST });
    assert.ok(until(sim, 1, () => h.vy <= 0) && h.y - floorAt(W, h.x, h.z, h.y) > S.high, 'she did not rise high enough');
    once(sim, { attack: true, aim: EAST });
    assert.ok(h.plunge && h.swing < 0 && h.vy < -S.v + 1 && sim.events.some(e => e.kind === 'dive') && !sim.archer.arrows.length, `${cls}: her blow as she falls is no plunge`);
    assert.ok(until(sim, 1, () => !h.air), 'she did not come down');
    const slam = sim.events.find(e => e.kind === 'slam');
    assert.ok(!h.plunge && slam && near(slam.r, S.r) && H.length === 2 && H.every(x => x.kind === 'plunge' && near(x.dmg, SLASH.dmg * S.dmg)), `${cls}: landing, her plunge struck ${H.length} (${H.map(x => x.kind)})`);
    assert.ok(a.knock && a.knock.air && b.knock && b.knock.air && lost(far) === 0 && !far.knock, 'the plunge did not throw up those round her, or struck the far one');
  }
  // (too low over the floor as she falls, or still rising: her plain blow, in the air)
  const low = field('wolf', 2);
  once(low.sim, { jump: true, aim: EAST });
  until(low.sim, 2, () => low.h.vy < 0 && low.h.y - floorAt(W, low.h.x, low.h.z, low.h.y) < S.high * 0.7);
  once(low.sim, { attack: true, aim: EAST });
  assert.ok(!low.h.plunge && low.h.swing >= 0, 'from too low her blow is a plunge');
  const up = field('wolf', 2);
  once(up.sim, { jump: true, aim: EAST });
  once(up.sim, { attack: true, aim: EAST });
  assert.ok(!up.h.plunge && up.h.swing >= 0 && up.h.vy > 0, 'rising, her blow is a plunge');
});

// ---- a leader ----
test('a leader\'s guard: a blow takes half and wears it, a heavy one the more; worn through, the leader stands stunned and takes double; then it is whole again', () => {
  const sim = alone(), h = stand(sim, X0, Z0, EAST), boss = leader(sim, 4), G = RAID.guard, M = sim.monsters;
  sim.step(NO_INPUT);
  assert.equal(M.damage(boss, 100, 'hero'), 100 * G.shut);
  assert.equal(boss.guard, G.max - G.wear.slash);
  assert.equal(M.damage(boss, 100, 'pet'), 100 * G.shut);
  M.damage(boss, 100, 'hero', false, 'heavy');
  assert.ok(near(boss.guard, G.max - G.wear.slash - G.wear.pet - G.wear.heavy) && boss.open === 0 && G.wear.heavy > G.wear.slash);
  while (boss.open === 0) M.damage(boss, 100, 'hero', false, 'lunge');
  assert.ok(boss.open === G.open && boss.guard === G.max && sim.events.at(-1).kind === 'raidOpen', 'its guard worn through, the leader is not open');
  assert.equal(M.damage(boss, 100, 'hero'), 100 * G.openK);
  assert.equal(boss.guard, G.max, 'a blow at the open leader wears the guard it has not got back yet');
  const at = { x: boss.x, z: boss.z }, hp = h.hp;
  play(sim, G.open - 0.2);
  assert.ok(flat(boss, at) === 0 && h.hp === hp && boss.open > 0, 'stunned, the leader walks or strikes');
  play(sim, 0.4);
  assert.ok(boss.open === 0 && M.damage(boss, 100, 'hero') === 100 * G.shut, 'its time over, the leader is still open');
  assert.ok(until(sim, 12, () => h.hp < hp), 'awake again, the leader does not strike');
  assert.equal(M.damage(beast(sim, 'wolf', X0 - 20, Z0), 100, 'hero', false, 'heavy'), 100, 'a plain creature has a guard');
});

test('a leader\'s rage: under two thirds and under a third of its health she is told, once each, and it strikes the oftener', () => {
  const sim = alone(), boss = (stand(sim, X0, Z0, EAST), leader(sim, 4)), M = sim.monsters, S = SPECIES.orc;
  const told = s => s.events.filter(e => e.kind === 'raidStage').map(e => e.stage);
  boss.hp = boss.max * RAID.stages[0] + 1;
  M.damage(boss, 10, 'hero');
  M.damage(boss, 10, 'hero');
  assert.ok(boss.stage === 1);
  assert.deepEqual(told(sim), [1]);
  boss.hp = boss.max * RAID.stages[1] + 1;
  M.damage(boss, 10, 'hero');
  assert.deepEqual(told(sim), [1, 2]);
  boss.hp = 1;
  M.damage(boss, 10, 'hero');
  assert.ok(boss.dead && told(sim).length === 2, 'the blow that fells it is told as a rage');

  // one blow through both marks: told once, of the last
  const big = alone(), b2 = (stand(big, X0, Z0, EAST), leader(big, 4));
  b2.open = 1;
  b2.hp = b2.max * RAID.stages[0] + 1;
  big.monsters.damage(b2, b2.max * 0.25, 'hero');
  assert.ok(b2.stage === 2);
  assert.deepEqual(told(big), [2]);

  // the s from one of its blows to the next, by its rage
  const pace = stage => {
    const s = alone(), b = (stand(s, X0, Z0, EAST), tame(leader(s, 4)));
    b.slamCd = 1e9; // (its plain blows only: their pace is what is measured)
    b.stage = stage;
    s.monsters.damage(b, 1, 'hero');
    assert.ok(until(s, 10, () => b.swing >= 0) && until(s, 5, () => b.swing < 0), 'the leader does not strike');
    return b.cd;
  };
  assert.ok(RAID.rage < 1 && near(pace(0), S.bat, 0.05) && near(pace(2), S.bat * RAID.rage ** 2, 0.05), `calm it strikes every ${pace(0).toFixed(2)} s, in its last rage every ${pace(2).toFixed(2)} s`);
});

run();
