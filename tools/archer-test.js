// The checks of her classes and of the archer, run in Node with no browser:  node tools/archer-test.js
// The change of class (C), the bow and its arrows, the eagle's eye, the six spells of the archer. Played like
// tools/fight-test.js, with the same helpers (tools/lib/creatures.js).
import assert from 'node:assert/strict';
import { TICK, HERO, SLASH, DUMMY, MANA } from '../shared/config/core.js';
import { AIL, RAID, MON } from '../shared/config/bestiary.js';
import { CLASSES, CLASS_KEYS, ARCHER, OPEN, DEV_CLASSES } from '../shared/config/classes.js';
import { NO_INPUT } from '../shared/sim.js';
import { setClass, pickClass, openClasses, classesOf } from '../shared/classes.js';
import { hurtHero } from '../shared/life.js';
import { test, input, play, until, flat, alone, stand, beast, X0, Z0, HOUSE, hill, run, W, petOf } from './lib/isle.js';
import { SPECS, SPEC_SPELLS, SPEC_AT, SPEC_BY } from '../shared/config/classes.js';
import { Sim } from '../shared/sim.js';
import { setLevel, gainXp, need, spellLevel } from '../shared/progress.js';
import { npcAt } from '../shared/quests.js';
import { freeSpot } from '../shared/map.js';
import { spellsOf, rallyK, readSpec } from '../shared/spec.js';
import { saveOf, loadSave, readSave } from '../shared/save.js';
import { packInput, readInput, readArrow, othersOf } from '../shared/protocol.js';
import { tiltOf } from '../client/aim.js';

const EAST = Math.PI / 2, NORTH = Math.PI; // the yaws that look along +x (down the runway) and along −z
const near = (a, b, by = 1e-6) => Math.abs(a - b) <= by;
const once = (sim, over) => sim.step(input(over)); // a key pressed for one step
const tame = m => Object.assign(m, { dmg: 0 }); // a creature that does not hurt
const BLOW = SLASH.dmg, SHOT = BLOW * ARCHER.shot.dmg; // her blade's blow with nothing on her, and her bow's
const shoot = input({ attack: true, aim: EAST }); // her bow, every draw it can make, down the runway
/** An archer on the runway, looking down it, and strong creatures that do not hurt and do not move, `dx` m before her. */
function range(kind, ...dxs) {
  const sim = alone(), h = stand(sim, X0, Z0, EAST);
  setClass(sim, 'archer');
  const them = dxs.map(dx => tame(beast(sim, kind, X0 + dx, Z0, { hp: 100 })));
  for (const m of them) sim.monsters.afflict(m, 'stun', 600);
  sim.step(NO_INPUT); // (the creatures about her are counted once a step: now her arrows find them)
  return { sim, h, them, H: sim.monsters.hits };
}
/** A spell of hers, ready and paid for, cast along an aim. */
const cast = (sim, spell, aim = EAST) => ((sim.hero.cds[spell] = 0), (sim.hero.mp = MANA.max), once(sim, { spell, aim }));
const lost = m => m.max - m.hp;
/** A fight about her: a wolf that is after her (it does not hurt). And its end: nobody is about. */
const fight = sim => (tame(beast(sim, 'wolf', sim.hero.x + 6, sim.hero.z)), sim.step(NO_INPUT));
const peace = sim => ((sim.monsters.loose = []), sim.step(NO_INPUT));

// ---- the classes ----
test('a class is chosen from the game\'s first moment, but not in a fight; each class has its own spells, and no other\'s', () => {
  const sim = alone(), h = stand(sim, X0, Z0, EAST);
  assert.ok(h.cls === 'blade' && Object.keys(h.cds).join() === CLASSES.blade.spells.join(), 'a game does not begin with the blade');
  pickClass(sim, 'archer');
  assert.ok(h.cls === 'archer' && sim.events.at(-1).kind === 'class' && sim.events.at(-1).cls === 'archer', 'the choice did not make her the archer');
  assert.equal(Object.keys(h.cds).join(), CLASSES.archer.spells.join(), 'the archer waits for other spells than her own');
  // the blade's spell is not hers now
  const mp = h.mp;
  once(sim, { spell: 'lunge', aim: EAST });
  assert.ok(!h.rush && !h.spell && h.mp === mp, 'the archer lunged');
  fight(sim);
  pickClass(sim, 'blade');
  assert.ok(h.cls === 'archer' && sim.events.at(-1).kind === 'noSwap', 'she changed her class in a fight');
  peace(sim);
  assert.ok(pickClass(sim, 'blade') && h.cls === 'blade' && h.cds.lunge === 0, 'the choice did not bring the blade back');
  once(sim, { spell: 'aimed', aim: EAST });
  assert.ok(!h.spell && h.mp >= mp, 'the blade drew a bow');
});

test('C calls her car, never another class: alone it is the car that waited for her at the start, by her side', () => {
  const sim = alone(), h = stand(sim, X0, Z0, EAST), mine = sim.cars.find(c => c.hers), cars = sim.cars.length, cls = h.cls;
  assert.ok(mine && Math.hypot(mine.x - h.x, mine.z - h.z) > 50, 'her car does not wait for her somewhere else, as the test needs');
  once(sim, { swap: true, aim: EAST });
  const near = Math.hypot(mine.x - h.x, mine.z - h.z);
  assert.ok(h.cls === cls && sim.cars.length === cars && sim.car === mine && near < 4 && sim.events.at(-1).kind === 'ride', `C did not bring her car (${near.toFixed(1)} m), or it made one more, or changed her class`);
  once(sim, { use: true });
  assert.ok(h.inCar && sim.car === mine, 'she cannot get into the car C brought');
});

test('the choice of a class (the start screen, the pause): not in a fight, not in a spell; what is no class is refused', () => {
  const sim = alone(), h = stand(sim, X0, Z0, EAST), told = () => sim.events.at(-1) && sim.events.at(-1).kind;
  assert.ok(pickClass(sim, 'blade') && !sim.events.length, 'choosing the class she is says something');
  assert.ok(pickClass(sim, 'archer') && h.cls === 'archer' && told() === 'class' && 'aimed' in h.cds, 'the archer could not be chosen as the game begins');
  for (const bad of ['mage', '', '__proto__', 'constructor', null, 7]) assert.ok(!pickClass(sim, bad) && h.cls === 'archer', `«${bad}» was taken for a class`);
  fight(sim);
  assert.ok(!pickClass(sim, 'blade') && h.cls === 'archer' && told() === 'noSwap', 'she chose another class in a fight');
  peace(sim);
  // at the wheel she may choose: nothing of a class is in use there
  h.inCar = true;
  assert.ok(pickClass(sim, 'blade') && h.cls === 'blade', 'at the wheel she cannot choose her class');
  h.inCar = false;
  once(sim, { spell: 'storm', aim: EAST });
  assert.ok(!pickClass(sim, 'archer') && h.cls === 'blade' && h.spell.kind === 'storm' && told() === 'noSwap', 'she chose another class in the middle of a spell');
});

// ---- the bow ----
test('a game open to some classes only (a player\'s: OPEN): she is one of them, the rest are refused; opening all opens all', () => {
  const sim = alone(), h = stand(sim, X0, Z0);
  assert.ok(OPEN.length >= 1 && OPEN.every(c => CLASS_KEYS.includes(c)) && classesOf(sim) === CLASS_KEYS, 'OPEN names a class there is not, or a game is not open to all from the start');
  assert.equal(h.cls, 'blade');
  openClasses(sim, OPEN);
  assert.ok(h.cls === OPEN[0] && sim.events.length === 0, 'she stays a class she may not be, or the start tells of a change');
  const shut = CLASS_KEYS.find(c => !OPEN.includes(c));
  assert.ok(!pickClass(sim, shut) && h.cls === OPEN[0] && sim.events.at(-1).kind === 'noClass', `the class ${shut} was taken, or she was not told why not`);
  openClasses(sim, DEV_CLASSES);
  assert.ok(h.cls === OPEN[0] && DEV_CLASSES.every(c => CLASS_KEYS.includes(c)), 'the developer\'s classes name one there is not, or opening them changed her class');
  openClasses(sim, CLASS_KEYS);
  assert.ok(h.cls === OPEN[0] && pickClass(sim, shut) && h.cls === shut, 'opening every class does not open them, or it changed her class');
  assert.ok(JSON.parse(JSON.stringify(sim.classes)).length === CLASS_KEYS.length, 'the open classes do not go into JSON');
});

test('the left button draws the bow: an arrow leaves, flies along her aim and stops in the first creature; there is no chain', () => {
  const { sim, h, them: [a, b], H } = range('yeti', ARCHER.eye.from - 2, ARCHER.eye.from + 2); // (the first so near that the eagle's eye adds nothing)
  once(sim, shoot);
  assert.ok(h.swing === 0 && near(h.cast, ARCHER.shot.cast) && !sim.archer.arrows.length, 'the click did not begin a draw');
  assert.ok(until(sim, 1, () => sim.archer.arrows.length === 1), 'no arrow left the bow');
  const arrow = sim.archer.arrows[0];
  assert.ok(!H.length && near(arrow.dx, 1) && near(arrow.dz, 0) && arrow.kind === 'arrow', 'the arrow does not fly along her aim, or has hit before it flew');
  assert.ok(until(sim, 1, () => H.length === 1), 'the arrow did not hit');
  assert.ok(H[0].kind === 'arrow' && near(H[0].dmg, SHOT) && lost(a) > 0 && lost(b) === 0 && !sim.archer.arrows.length, `the arrow took ${H[0].dmg} of the first creature, ${lost(b)} of the one behind it`);
  assert.ok(until(sim, 4, () => H.filter(x => x.kind === 'arrow').length >= 4, shoot), 'four arrows did not hit');
  assert.ok(h.combo === 0 && H.filter(x => x.kind === 'arrow').every(x => near(x.dmg, SHOT)), 'her arrows are a chain: one is harder than another');
  // she walks slower while she draws
  play(sim, ARCHER.shot.cd);
  once(sim, input({ attack: true, aim: EAST, mx: -1, mz: 0 }));
  play(sim, 0.15, input({ mx: -1, mz: 0 }));
  assert.ok(h.swing >= 0 && near(Math.hypot(h.vx, h.vz), HERO.walk * ARCHER.shot.move, 0.01), `drawing, she walks at ${Math.hypot(h.vx, h.vz).toFixed(2)} m/s`);
});

test('a wall stops an arrow; an arrow fells a dummy; a leader\'s guard is worn by one', () => {
  // a house between her and a creature
  const city = alone(), wall = HOUSE.z + HOUSE.d / 2;
  stand(city, HOUSE.x, wall + 6, NORTH);
  setClass(city, 'archer');
  const hid = tame(beast(city, 'yeti', HOUSE.x, HOUSE.z - HOUSE.d / 2 - 4, { hp: 100 }));
  city.monsters.afflict(hid, 'stun', 600);
  assert.ok(flat(hid, city.hero) < ARCHER.shot.far && hid.z < HOUSE.z - HOUSE.d / 2, 'the creature of this test is not behind the house, within a bow\'s reach');
  play(city, 3, input({ attack: true, aim: NORTH }));
  play(city, 1);
  assert.ok(lost(hid) === 0 && !city.monsters.hits.length && !city.archer.arrows.length, 'an arrow went through a house');

  // the dummies by the start
  const sim = alone(), d = sim.dummies[0];
  stand(sim, d.x - 8, d.z, EAST);
  setClass(sim, 'archer');
  assert.ok(until(sim, 2, () => d.hp < DUMMY.hp, shoot) && d.hit > 0, 'an arrow did not hit a dummy');
  assert.ok(until(sim, 6, () => d.down > 0, shoot), 'her arrows did not fell a dummy');

  const town = alone();
  stand(town, X0, Z0, EAST);
  setClass(town, 'archer');
  const boss = tame(town.monsters.add('orc', X0 + 10, Z0, { raid: true, boss: true, k: 3, hp: RAID.hp, dmg: RAID.dmg }));
  town.step(NO_INPUT);
  assert.ok(until(town, 2, () => town.monsters.hits.length === 1, shoot));
  assert.ok(near(boss.guard, RAID.guard.max - RAID.guard.wear.arrow) && near(town.monsters.hits[0].dmg, SHOT * RAID.guard.shut), 'an arrow does not wear a leader\'s guard');
});

test('the eagle\'s eye: an arrow that has flown far hits harder', () => {
  const E = ARCHER.eye;
  const close = range('yeti', E.from - 1), far = range('yeti', E.full + 3), mid = range('yeti', (E.from + E.full) / 2 + 1);
  for (const f of [close, far, mid]) assert.ok(until(f.sim, 3, () => f.H.length === 1, shoot), 'the arrow did not hit');
  assert.ok(near(close.H[0].dmg, SHOT), `from near it took ${close.H[0].dmg}`);
  assert.ok(near(far.H[0].dmg, SHOT * (1 + E.k)), `from far it took ${far.H[0].dmg}, not ${SHOT * (1 + E.k)}`);
  assert.ok(mid.H[0].dmg > SHOT * 1.1 && mid.H[0].dmg < SHOT * (1 + E.k) * 0.95, `from half the way it took ${mid.H[0].dmg}`);
});

test('an arrow flies straight along her aim\'s slope: level at a hill it sticks in the hill, aimed up the hill it hits the creature there', () => {
  // (a hill of the map: gentle ground that rises along ux, uz; tools/sim-test.js HILL)
  const HILL = hill(), C = ARCHER.arrow.chest;
  const upHill = () => {
    const sim = alone(), h = stand(sim, HILL.x, HILL.z, Math.atan2(HILL.ux, HILL.uz));
    setClass(sim, 'archer');
    const up = tame(beast(sim, 'yeti', HILL.x + HILL.ux * 18, HILL.z + HILL.uz * 18, { hp: 100 }));
    sim.monsters.afflict(up, 'stun', 600);
    sim.step(NO_INPUT);
    return { sim, h, up };
  };
  const level = upHill();
  assert.ok(level.up.y - level.h.y > 2, `the creature of this test stands ${(level.up.y - level.h.y).toFixed(1)} m over her: that is no hill`);
  play(level.sim, 2, input({ attack: true, aim: level.h.yaw }));
  assert.ok(!level.sim.monsters.hits.length, 'an arrow aimed level followed the land up the hill');
  // (aimed at the creature's middle: the slope from her chest to it)
  const aimed = upHill(), { h, up } = aimed, tilt = Math.atan2(up.y + up.h / 2 - (h.y + C), flat(up, h));
  assert.ok(until(aimed.sim, 2, () => aimed.sim.monsters.hits.length === 1, input({ attack: true, aim: h.yaw, tilt })), 'her arrow aimed up the hill did not reach the creature there');
});

test('an arrow aimed down sticks in the ground before her; aimed high it flies over a creature; its slope goes on the wire to the others', () => {
  const down = range('yeti', 20);
  play(down.sim, 2, input({ attack: true, aim: EAST, tilt: -0.3 }));
  assert.ok(!down.H.length, 'an arrow aimed at the ground before her hit a creature 20 m away');
  const high = range('yeti', 20);
  play(high.sim, 2, input({ attack: true, aim: EAST, tilt: 0.6 }));
  assert.ok(!high.H.length, 'an arrow aimed high hit a creature it flew over');
  // (straight up is no further than her bow's slope allows; the arrow carries its rise, and the others are sent it)
  const sky = range('yeti', 20);
  once(sky.sim, input({ attack: true, aim: EAST, tilt: 3 }));
  assert.ok(until(sky.sim, 1, () => sky.sim.archer.arrows.length === 1, input({ aim: EAST, tilt: 3 })), 'no arrow left the bow');
  const a = sky.sim.archer.arrows[0];
  assert.ok(near(a.dy, Math.tan(ARCHER.arrow.tilt)), `an arrow aimed straight up rises ${a.dy.toFixed(2)} m a metre`);
  // (as her yaw, her slope is the click's: the arrow that leaves after the draw keeps it; so does the piercing one's)
  const click = range('yeti', 20);
  once(click.sim, input({ attack: true, aim: EAST, tilt: 0.2 }));
  assert.ok(until(click.sim, 1, () => click.sim.archer.arrows.length === 1) && near(click.sim.archer.arrows[0].dy, Math.tan(0.2)), 'the arrow left by another slope than the click\'s');
  const lance = range('yeti', 20);
  lance.h.mp = 999;
  once(lance.sim, { spell: 'pierce', aim: EAST, tilt: -0.1 });
  assert.ok(lance.sim.archer.arrows.length === 1 && near(lance.sim.archer.arrows[0].dy, Math.tan(-0.1)), 'the piercing arrow does not fly by her slope');
  const sent = readArrow(othersOf(sky.sim).archer.arrows[0]);
  assert.ok(near(sent.dy, a.dy, 1e-3) && near(sent.y, a.y, 1e-3), 'an arrow\'s rise does not go on the wire');
});

test('the page\'s aim (client/aim.js): the camera behind her looks at a creature up a hill: the slope it gives flies her arrow into it; looking at the ground, into the ground', () => {
  const HILL = hill(), sim = alone(), h = stand(sim, HILL.x, HILL.z, Math.atan2(HILL.ux, HILL.uz));
  setClass(sim, 'archer');
  const up = tame(beast(sim, 'yeti', HILL.x + HILL.ux * 18, HILL.z + HILL.uz * 18, { hp: 100 }));
  sim.monsters.afflict(up, 'stun', 600);
  sim.step(NO_INPUT);
  // (a camera 6 m behind her and 2 m over her eyes, looking at the creature's middle, as the follow camera does)
  const cam = { x: h.x - HILL.ux * 6, y: h.y + 3.5, z: h.z - HILL.uz * 6 }, to = { x: up.x - cam.x, y: up.y + up.h / 2 - cam.y, z: up.z - cam.z }, n = Math.hypot(to.x, to.y, to.z);
  const tilt = tiltOf(W, h, sim.monsters.near, { ...cam, dx: to.x / n, dy: to.y / n, dz: to.z / n });
  assert.ok(tilt > 0.05, `looking up the hill at it, her aim rises ${tilt.toFixed(3)} rad`);
  assert.ok(until(sim, 2, () => sim.monsters.hits.length === 1, input({ attack: true, aim: h.yaw, tilt })), 'her arrow by the page\'s aim did not reach the creature it looked at');
  // (looking down at the land 5 m before her: her arrow sticks there)
  const flatSim = range('yeti', 20), f = flatSim.sim.hero, eye = { x: f.x - 6, y: f.y + 3.5, z: f.z }, d = { x: 11, y: -3.5 - (W.surfaceAt(f.x + 5, f.z) - f.y), z: 0 }, dn = Math.hypot(d.x, d.y);
  const low = tiltOf(W, f, flatSim.sim.monsters.near, { ...eye, dx: d.x / dn, dy: d.y / dn, dz: 0 });
  assert.ok(low < -0.1, `looking at the ground before her, her aim falls ${low.toFixed(3)} rad`);
  play(flatSim.sim, 2, input({ attack: true, aim: EAST, tilt: low }));
  assert.ok(!flatSim.H.length, 'an arrow aimed at the ground before her hit the creature behind it');
});

// ---- the spells ----
test('the aimed shot: she draws, slow on her feet, turning with the camera; then one heavy arrow; it costs mana and waits', () => {
  const { sim, h, them: [yeti], H } = range('yeti', ARCHER.eye.from - 1), S = ARCHER.aimed;
  once(sim, { spell: 'aimed', aim: EAST });
  assert.ok(h.spell && h.spell.kind === 'aimed' && near(h.mp, MANA.max - S.mp, 0.2) && h.cds.aimed === S.cd, 'the right button did not begin the aimed shot');
  play(sim, 0.3, input({ aim: EAST, mx: -1, mz: 0, run: true }));
  assert.ok(near(Math.hypot(h.vx, h.vz), HERO.run * S.move, 0.01) && near(h.yaw, EAST), `aiming, she runs at ${Math.hypot(h.vx, h.vz).toFixed(2)} m/s and looks ${h.yaw.toFixed(2)}`);
  once(sim, shoot);
  assert.ok(h.swing < 0 && !sim.archer.arrows.length, 'her bow shot while she aimed');
  assert.ok(until(sim, 2, () => H.length === 1, input({ aim: EAST })), 'the aimed arrow did not hit');
  assert.ok(H[0].kind === 'aimed' && near(H[0].dmg, BLOW * S.dmg) && !h.spell && h.hold === 1 && lost(yeti) > 0, `the aimed arrow took ${H[0].dmg}`);
  once(sim, { spell: 'aimed', aim: EAST });
  assert.ok(!h.spell, 'the aimed shot was cast again before its time');

  // she turns with the camera: the arrow flies where it looks at the end
  const b = range('yeti', 6);
  once(b.sim, { spell: 'aimed', aim: EAST });
  until(b.sim, 2, () => b.sim.archer.arrows.length === 1, input({ aim: NORTH }));
  const arrow = b.sim.archer.arrows[0];
  assert.ok(arrow && near(arrow.dx, 0, 1e-9) && near(arrow.dz, -1), 'the aimed arrow does not fly where the camera looks');

  const c = range('yeti', 6);
  c.h.mp = S.mp - 1;
  once(c.sim, { spell: 'aimed', aim: EAST });
  assert.ok(!c.h.spell && c.h.cds.aimed === 0 && c.sim.events.at(-1).kind === 'noMana', 'with no mana the aimed shot was cast, or nothing was said');
});

test('the rain of arrows falls on the creature within her aim: volleys on everybody round it; nobody there: before her', () => {
  const S = ARCHER.rain, { sim, them: [a, b], H } = range('yeti', 15, 15 + S.r - 1.5);
  const aside = tame(beast(sim, 'yeti', X0 + 15, Z0 + S.r + 3, { hp: 100 }));
  sim.monsters.afflict(aside, 'stun', 600);
  sim.step(NO_INPUT);
  cast(sim, 'rain');
  const r = sim.archer.rains[0];
  assert.ok(r && near(r.x, a.x) && near(r.z, a.z) && !H.length, 'the rain is not called down on the creature before her');
  play(sim, S.every - 2 * TICK);
  assert.equal(H.length, 0, 'the first volley fell before its time');
  play(sim, S.hits * S.every + 0.1);
  const of = m => H.filter(x => x.kind === 'rain' && near(x.dmg, BLOW * S.dmg)).length && lost(m) / (BLOW * S.dmg);
  assert.ok(near(of(a), S.hits) && near(of(b), S.hits) && lost(aside) === 0 && !sim.archer.rains.length, `the rain's volleys: ${of(a)} and ${of(b)}, ${lost(aside)} off the one aside`);

  const empty = range('yeti');
  cast(empty.sim, 'rain');
  assert.ok(near(empty.sim.archer.rains[0].x - X0, S.ahead) && near(empty.sim.archer.rains[0].z, Z0), 'with nobody before her the rain does not fall before her');
});

test('the piercing arrow goes through everybody by its way, each once, and no further than its reach', () => {
  const S = ARCHER.pierce, { sim, them, H } = range('yeti', 8, 14, 20, S.far + 8);
  const aside = tame(beast(sim, 'yeti', X0 + 14, Z0 + 4, { hp: 100 }));
  sim.step(NO_INPUT);
  cast(sim, 'pierce');
  assert.ok(sim.archer.arrows.length === 1 && sim.archer.arrows[0].kind === 'pierce', 'R did not loose the piercing arrow');
  play(sim, 1.5);
  const hits = H.filter(x => x.kind === 'pierce');
  assert.ok(hits.length === 3 && them.slice(0, 3).every(m => lost(m) >= BLOW * S.dmg) && lost(them[3]) === 0 && lost(aside) === 0, `the piercing arrow hit ${hits.length} times; ${lost(them[3])} off the one out of its reach, ${lost(aside)} off the one aside`);
  assert.ok(hits[0].dmg < hits[2].dmg && !sim.archer.arrows.length, 'the eagle\'s eye is not in the piercing arrow, or it flies on for ever');
});

test('the trap: set after a moment, the first creature to step in it takes a blow and stands stunned; a leader stands; the oldest goes', () => {
  const S = ARCHER.trap, { sim, h, H } = range('wolf');
  cast(sim, 'trap');
  const trap = sim.archer.traps[0];
  assert.ok(trap && near(trap.x, X0) && near(trap.z, Z0) && h.swing < 0, 'the trap is not laid at her feet');
  // a creature on it before it is set is not caught; then it is
  const wolf = tame(beast(sim, 'wolf', X0 + 0.5, Z0, { hp: 100 }));
  stand(sim, X0 - 30, Z0, EAST);
  play(sim, S.arm - 0.1);
  assert.ok(sim.archer.traps.length === 1 && !H.length, 'the trap sprang before it was set');
  play(sim, 0.2);
  assert.ok(!sim.archer.traps.length && H.length === 1 && H[0].kind === 'trap' && near(H[0].dmg, BLOW * S.dmg) && near(wolf.ail.stun, S.hold, 0.2), `the trap: ${H.length} blows, the wolf stunned ${wolf.ail.stun.toFixed(2)} s`);
  const at = { x: wolf.x, z: wolf.z };
  play(sim, S.hold - 0.5);
  assert.ok(flat(wolf, at) < 0.01, 'the trapped wolf walked');

  const town = alone();
  stand(town, X0, Z0, EAST);
  setClass(town, 'archer');
  cast(town, 'trap');
  // (the leader comes for her through the trap no slower than she runs, MON.chase: it stands far enough to step in it once it is set)
  const boss = tame(town.monsters.add('orc', X0 + HERO.run * MON.chase * (S.arm + 0.2), Z0, { raid: true, boss: true, k: 3, hp: RAID.hp, dmg: RAID.dmg }));
  stand(town, X0 - 30, Z0, EAST);
  play(town, S.arm + 0.6);
  assert.ok(lost(boss) > 0 && boss.ail.stun === 0 && !town.archer.traps.length, 'a leader in a trap: no blow, or it stands stunned');

  const many = range('wolf');
  for (let i = 0; i <= S.most; i++) (stand(many.sim, X0 + i * 5, Z0, EAST), cast(many.sim, 'trap'));
  assert.ok(many.sim.archer.traps.length === S.most && near(many.sim.archer.traps[0].x, X0 + 5), 'one trap more than there may be, and the oldest stays');
  play(many.sim, S.life);
  assert.equal(many.sim.archer.traps.length, 0, 'a trap lies for ever');
});

test('the leap back carries her away from her aim, unhurt; the creatures that stood by her are slow', () => {
  const S = ARCHER.leap, sim = alone(), h = stand(sim, X0, Z0, EAST);
  setClass(sim, 'archer');
  const wolf = tame(beast(sim, 'wolf', X0 + 2, Z0, { hp: 100 })), far = tame(beast(sim, 'wolf', X0 + S.r + 3, Z0, { hp: 100 }));
  sim.step(NO_INPUT);
  cast(sim, 'leap');
  assert.ok(h.rush && h.rush.vx < 0 && near(h.rush.vz, 0) && near(wolf.ail.slow, S.slow, 0.1) && far.ail.slow === 0, 'the leap does not begin, or does not slow those by her (and only them)');
  assert.equal(hurtHero(sim, 50), 0, 'she was hurt in the leap');
  play(sim, S.time + 0.05);
  assert.ok(!h.rush && near(X0 - h.x, S.far, 0.6) && near(h.z, Z0, 0.05), `the leap carried her ${(X0 - h.x).toFixed(2)} m back, not ${S.far}`);

  // slow, a creature comes at her at the share of its speed
  const run2 = slow => {
    const g = alone();
    stand(g, X0, Z0, EAST);
    const m = tame(beast(g, 'wolf', X0 + 40, Z0, { hp: 100 }));
    m.foe = 'hero';
    if (slow) g.monsters.afflict(m, 'slow', 5);
    play(g, 2);
    return X0 + 40 - m.x;
  };
  const quick = run2(false), slowed = run2(true);
  assert.ok(near(slowed / quick, AIL.slow, 0.05), `slowed, the wolf came ${slowed.toFixed(1)} m in the time it comes ${quick.toFixed(1)} m`);
});

test('the quiver: fire burns (the fire is hers), ice slows, venom makes every blow take more; 3 turns them', () => {
  const Q = ARCHER.quiver, { sim, h, them: [yeti], H } = range('yeti', 6);
  const hitOnce = () => {
    const n = H.filter(x => x.kind === 'arrow').length;
    assert.ok(until(sim, 2, () => H.filter(x => x.kind === 'arrow').length > n, shoot), 'the arrow did not hit');
    return H.filter(x => x.kind === 'arrow').at(-1);
  };
  assert.equal(Q.kinds[h.quiver], 'fire');
  hitOnce();
  assert.ok(yeti.ail.burn > 0 && near(yeti.burn, SHOT * Q.fire.k) && yeti.burnBy === 'hero', 'a fire arrow did not set the creature on fire');
  play(sim, 1.2);
  const bites = H.filter(x => x.kind === 'burn');
  assert.ok(bites.length >= 2 && bites.every(x => x.by === 'hero') && yeti.foe === 'hero' && !yeti.back, 'the burn is not hers: the creature she set on fire forgets her');
  play(sim, Q.fire.secs);

  cast(sim, 'quiver');
  assert.ok(Q.kinds[h.quiver] === 'ice' && sim.events.at(-1).kind === 'quiver' && sim.events.at(-1).el === 'ice', '3 did not turn the quiver to ice');
  hitOnce();
  assert.ok(near(yeti.ail.slow, Q.ice.secs, 0.1) && yeti.ail.burn === 0, 'an ice arrow did not slow the creature');

  cast(sim, 'quiver');
  hitOnce();
  assert.ok(Q.kinds[h.quiver] === 'venom' && near(yeti.ail.soft, Q.venom.secs, 0.1), 'a venom arrow did not soften the creature');
  assert.ok(near(hitOnce().dmg, SHOT * AIL.soft), 'the softened creature takes no more from the next arrow');
  cast(sim, 'quiver');
  assert.equal(Q.kinds[h.quiver], 'fire', 'the quiver does not come round to fire');
});

test('the same inputs give the same archer\'s fight (what a server and a replay need)', () => {
  const game = () => {
    const sim = alone();
    stand(sim, X0, Z0, EAST);
    setClass(sim, 'archer');
    for (const dx of [9, 12, 16, 25]) beast(sim, 'wolf', X0 + dx, Z0 + (dx % 3) - 1, { hp: 6 });
    const keys = { 20: 'trap', 60: 'rain', 130: 'aimed', 260: 'pierce', 300: 'leap', 330: 'quiver' };
    for (let i = 0; i < 480; i++) sim.step(input({ attack: i % 3 === 0, aim: EAST + Math.sin(i / 40) * 0.2, spell: keys[i] || null, mx: i > 300 ? -1 : 0 }));
    return JSON.stringify([sim.hero, sim.archer.arrows, sim.archer.traps, sim.archer.rains, sim.monsters.loose, sim.monsters.hits, sim.events]);
  };
  const a = game();
  assert.ok(a === game() && JSON.parse(a)[5].length > 5, 'two games of the same inputs differ, or nothing was hit in them');
});


// ---- the change of class (shared/spec.js): the archer's two ways, chosen at the elder at level 10 ----
const F = input({ use: true });
/** The page's game alone, past the elder's first talk, an archer of level `lvl`, standing on foot by the elder. */
function atElder(lvl) {
  const sim = new Sim(W);
  sim.levels = true;
  sim.quests.begin();
  sim.quests.done(); // (she has spoken with the elder: side tasks are given)
  setClass(sim, 'archer');
  setLevel(sim, lvl);
  byElder(sim);
  return sim;
}
/** She stands `far` m in front of the elder, facing him. */
function byElder(sim, far = 1.6) {
  const n = npcAt(W, SPEC_BY), h = sim.hero, at = freeSpot(W, n.x + far * Math.sin(n.yaw), n.z + far * Math.cos(n.yaw), HERO.r, n.y, 1) || n;
  Object.assign(h, { x: at.x, z: at.z, y: W.surfaceAt(at.x, at.z), yaw: Math.atan2(n.x - at.x, n.z - at.z), vx: 0, vz: 0, vy: 0, air: false });
  return n;
}
const told = (sim, kind, from) => sim.events.filter(e => e.n > from && e.kind === kind);

test('the ways are the archer\'s two, each with its spell on the free key after hers, with numbers and words', () => {
  const ways = Object.keys(SPECS.archer);
  assert.deepEqual(ways, ['tracker', 'sniper']);
  for (const w of ways) {
    const S = SPECS.archer[w], sp = SPEC_SPELLS[S.spell];
    assert.ok(S.name && sp && sp.mp > 0 && sp.cd > 0 && !CLASSES.archer.spells.includes(S.spell), `the way «${w}» has no spell of its own, or it has no numbers`);
    assert.ok(RAID.guard.wear[S.spell] !== undefined || S.spell === 'pack', `the blow of «${S.spell}» does not wear a leader's guard`);
    const h = { cls: /** @type {const} */ ('archer'), spec: w, lvl: SPEC_AT };
    assert.deepEqual(spellsOf(h), [...CLASSES.archer.spells, S.spell], 'her way\'s spell is not on the key after her class\'s');
    assert.ok(spellsOf(h).length <= 7 && spellLevel(h, S.spell) === SPEC_AT, 'her way\'s spell has no key, or is not hers from the change of class');
  }
  assert.ok(SPEC_AT === 10 && spellsOf({ cls: 'archer', spec: '' }).length === CLASSES.archer.spells.length, 'without a way she has a spell more');
});

test('at level 10 the elder offers the archer her two ways (never before); she chooses by her key at him, once: it stays', () => {
  const sim = atElder(SPEC_AT - 1), h = sim.hero;
  let was = sim.told;
  sim.step(F);
  assert.ok(!told(sim, 'specOffer', was).length, 'the elder offered the ways before level 10');
  once(sim, { spec: 'sniper' });
  assert.equal(h.spec, '', 'she chose a way before level 10');
  was = sim.told;
  gainXp(sim, need(h.lvl));
  assert.ok(h.lvl === SPEC_AT && told(sim, 'specReady', was).length === 1, 'rising to level 10 does not tell her the elder waits');
  byElder(sim);
  was = sim.told;
  sim.step(F);
  const offer = told(sim, 'specOffer', was);
  assert.ok(offer.length === 1 && offer[0].cls === 'archer' && offer[0].by === SPEC_BY, 'F by the elder at level 10 does not offer the ways');
  // (Esc: no answer; F again: he asks again)
  play(sim, 1);
  was = sim.told;
  sim.step(F);
  assert.ok(h.spec === '' && told(sim, 'specOffer', was).length === 1, 'she has a way without an answer, or he does not ask again');
  // (an answer far from him, or no way of hers, is not taken)
  const at = { x: h.x, z: h.z };
  Object.assign(h, { x: X0, z: Z0, y: W.surfaceAt(X0, Z0) });
  once(sim, { spec: 'sniper' });
  assert.equal(h.spec, '', 'she chose her way far from the elder');
  Object.assign(h, { x: at.x, z: at.z, y: W.surfaceAt(at.x, at.z) });
  once(sim, { spec: 'wizard' });
  assert.equal(h.spec, '', 'a way that is no way was taken');
  was = sim.told;
  once(sim, { spec: 'sniper' });
  const chose = told(sim, 'spec', was);
  assert.ok(h.spec === 'sniper' && chose.length === 1 && chose[0].spell === 'heart' && h.cds.heart === 0, 'her answer by the elder did not make her a sniper');
  once(sim, { spec: 'tracker' });
  assert.equal(h.spec, 'sniper', 'her way changed: it must stay');
  was = sim.told;
  sim.step(F);
  assert.ok(!told(sim, 'specOffer', was).length, 'the elder offers the ways again after she has chosen');
});

test('a way\'s spell is cast only by her who walks it, and only from level 10 in a game with levels', () => {
  const { sim, h } = range('yeti', 30);
  const mp = (h.mp = MANA.max);
  once(sim, { spell: 'heart', aim: EAST });
  once(sim, { spell: 'pack', aim: EAST });
  assert.ok(!h.spell && h.mp === mp && !h.rally, 'a way\'s spell was cast by an archer with no way');
  const L = atElder(SPEC_AT), was = L.told;
  L.hero.spec = 'sniper';
  setLevel(L, SPEC_AT - 1);
  L.hero.mp = MANA.max;
  once(L, { spell: 'heart', aim: EAST });
  const locked = told(L, 'spellLocked', was);
  assert.ok(!L.hero.spell && locked.length === 1 && locked[0].lvl === SPEC_AT, 'the shot to the heart is hers before level 10, or she is not told from which');
});

test('the sniper: her arrows fly a quarter further and strike harder, her eagle\'s eye sees more; the shot to the heart is drawn, strikes 6× and stuns', () => {
  const S = SPECS.archer.sniper, H2 = SPEC_SPELLS.heart;
  // (her plain arrow: as far as it flies with nothing in its way, and its blow near, where the eagle's eye adds nothing)
  const { sim, h, H } = range('yeti', 6);
  sim.archer.loose('arrow');
  const plain = sim.archer.arrows.at(-1).left;
  h.spec = 'sniper';
  sim.archer.loose('arrow');
  const far = sim.archer.arrows.at(-1).left;
  assert.ok(near(plain, ARCHER.shot.far, 0.5) && near(far, ARCHER.shot.far * (1 + S.far), 0.5), `the sniper's arrow does not fly ${ARCHER.shot.far * (1 + S.far)} m (${far.toFixed(1)})`);
  play(sim, 0.5);
  const n = H.length;
  assert.ok(until(sim, 2, () => H.slice(n).some(x => x.kind === 'arrow'), shoot), 'the sniper\'s arrow did not hit');
  const hit = H.slice(n).find(x => x.kind === 'arrow');
  assert.ok(near(hit.dmg, SHOT * (1 + S.dmg)), `the sniper's arrow does not strike ×${1 + S.dmg} (${hit.dmg} of ${SHOT})`);
  // (her eagle's eye at its full: × (1 + eye.k + S.eye) of the blow, not × (1 + eye.k))
  const E = range('yeti', ARCHER.eye.full + 4);
  E.h.spec = 'sniper';
  assert.ok(until(E.sim, 3, () => E.H.some(x => x.kind === 'arrow'), shoot), 'the far arrow did not hit');
  assert.ok(near(E.H.find(x => x.kind === 'arrow').dmg, SHOT * (1 + S.dmg) * (1 + ARCHER.eye.k + S.eye)), 'the sniper\'s eagle\'s eye does not see more');
  // (the shot to the heart: she draws, slow, turning with the camera; then one arrow: ×6, ×(1 + dmg), and the struck stands stunned)
  const T = range('yeti', 6), y = T.them[0];
  y.ail.stun = 0;
  T.h.spec = 'sniper';
  cast(T.sim, 'heart');
  assert.ok(T.h.spell && T.h.spell.kind === 'heart' && T.h.mp === MANA.max - H2.mp && T.h.cds.heart === H2.cd, 'the shot to the heart is not drawn, or not paid for');
  play(T.sim, H2.time * 0.8, input({ aim: EAST, mx: 1 }));
  assert.ok(T.h.spell && near(T.h.hold, H2.move), 'she is not slow while she draws, or the arrow left early');
  play(T.sim, H2.time * 0.2 + 0.4, input({ aim: EAST }));
  const heart = T.H.filter(x => x.kind === 'heart');
  assert.ok(heart.length === 1 && near(heart[0].dmg, BLOW * H2.dmg * (1 + S.dmg)), `the shot to the heart did not strike ${BLOW * H2.dmg * (1 + S.dmg)} (${heart.map(x => x.dmg)})`);
  assert.ok(y.ail.stun > H2.hold - 0.5, 'the shot to the heart did not stun the struck');
});

test('the tracker: her pet is stronger and tames likelier; the call of the pack heals it and makes its blows harder for a while, and needs a pet on its feet', () => {
  const S = SPECS.archer.tracker, P = SPEC_SPELLS.pack, sim = atElder(SPEC_AT), h = sim.hero, p = petOf(sim, 'wolf');
  const max = p.max, dmg = p.dmg, chance = sim.pet.chance('wolf');
  once(sim, { spec: 'tracker' });
  assert.ok(h.spec === 'tracker' && near(p.max, Math.round(max * (1 + S.petHp)), 1) && near(p.dmg, dmg * (1 + S.petDmg)), `choosing the way did not make her pet stronger at once (${p.max} of ${max}, ${p.dmg} of ${dmg})`);
  assert.ok(near(sim.pet.chance('wolf'), Math.min(1, chance * (1 + S.tame))), 'the tracker\'s card does not tame likelier');
  // (the call: the pet healed, its blows harder for P.secs s)
  p.hp = p.max * 0.5;
  h.mp = MANA.max;
  once(sim, { spell: 'pack', aim: EAST });
  assert.ok(near(p.hp, p.max * (0.5 + P.heal), p.max * 0.01) && near(h.rally, P.secs, 0.05) && near(rallyK(sim), 1 + P.dmg) && h.mp < MANA.max, 'the call of the pack did not heal her pet, or make its blows harder');
  play(sim, P.secs + 0.1);
  assert.ok(h.rally === 0 && rallyK(sim) === 1, 'the call of the pack does not run out');
  // (no pet on its feet: nothing is cast, nothing is paid)
  p.down = 5;
  h.cds.pack = 0;
  h.mp = MANA.max;
  const was = sim.told;
  once(sim, { spell: 'pack', aim: EAST });
  assert.ok(!h.rally && h.mp >= MANA.max && h.cds.pack === 0 && told(sim, 'noPet', was).length === 1, 'the call was cast with no pet on its feet, or she was not told');
});

test('her way is kept between visits and online on the wire: a record before the ways loads with none, a spoiled word refuses the record', () => {
  const sim = atElder(SPEC_AT);
  petOf(sim, 'wolf');
  once(sim, { spec: 'tracker' });
  const rec = JSON.parse(JSON.stringify(saveOf(sim)));
  assert.equal(rec.spec, 'tracker');
  const back = atElder(1);
  assert.ok(loadSave(back, rec) && back.hero.spec === 'tracker' && back.hero.lvl === SPEC_AT, 'her way did not come back');
  assert.ok(near(back.pet.it.max, sim.pet.it.max, 1), 'her pet came back without the tracker\'s strength');
  const old = { ...rec };
  delete old.spec;
  assert.equal(readSave(old)?.spec, '', 'a record kept before the ways does not load with none');
  assert.equal(readSave({ ...rec, spec: 'wizard' }), null, 'a record with a way that is none was taken');
  assert.ok(readSpec('sniper') === 'sniper' && readSpec(undefined) === '' && readSpec(7) === null);
  // (the wire: her answer is a word of her keys of that step; a word that is no way refuses the keys)
  const keys = packInput(5, input({ spec: 'sniper', aim: 1 }));
  assert.ok(keys.length === 8 && readInput(keys)?.inp.spec === 'sniper', 'her answer does not go on the wire with her keys');
  assert.ok(packInput(6, input({ aim: 1 })).length === 7 && readInput(packInput(6, input({ aim: 1 })))?.inp.spec === null, 'keys with no answer are longer, or read as one');
  assert.equal(readInput([...packInput(7, input({})), 'wizard']), null, 'keys with a way that is none were taken');
  assert.equal(readInput(packInput(8, input({ spell: 'heart' })))?.inp.spell, 'heart', 'a way\'s spell is refused on the wire');
});

run();
