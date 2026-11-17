// The checks of her classes and of the archer, run in Node with no browser:  node tools/archer-test.js
// The change of class (C), the bow and its arrows, the eagle's eye, the six spells of the archer. Played like
// tools/fight-test.js, with the same helpers (tools/lib/creatures.js).
import assert from 'node:assert/strict';
import { TICK, HERO, SLASH, DUMMY, MANA } from '../shared/config/core.js';
import { AIL, RAID } from '../shared/config/bestiary.js';
import { CLASSES, CLASS_KEYS, ARCHER, OPEN, DEV_CLASSES } from '../shared/config/classes.js';
import { NO_INPUT } from '../shared/sim.js';
import { setClass, pickClass, openClasses, classesOf } from '../shared/classes.js';
import { hurtHero } from '../shared/life.js';
import { test, input, play, until, flat, alone, stand, beast, X0, Z0, HOUSE, hill, run } from './lib/isle.js';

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

test('an arrow follows the land: it hits a creature up a hill', () => {
  // (a hill of the map: gentle ground that rises along ux, uz; tools/sim-test.js HILL)
  const HILL = hill();
  const sim = alone(), h = stand(sim, HILL.x, HILL.z, Math.atan2(HILL.ux, HILL.uz));
  setClass(sim, 'archer');
  const up = tame(beast(sim, 'yeti', HILL.x + HILL.ux * 18, HILL.z + HILL.uz * 18, { hp: 100 }));
  sim.monsters.afflict(up, 'stun', 600);
  assert.ok(up.y - h.y > 2, `the creature of this test stands ${(up.y - h.y).toFixed(1)} m over her: that is no hill`);
  sim.step(NO_INPUT);
  assert.ok(until(sim, 2, () => sim.monsters.hits.length === 1, input({ attack: true, aim: h.yaw })), 'her arrow did not reach a creature up the hill');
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
  const boss = tame(town.monsters.add('orc', X0 + 1, Z0, { raid: true, boss: true, k: 3, hp: RAID.hp, dmg: RAID.dmg }));
  stand(town, X0 - 30, Z0, EAST);
  play(town, S.arm + 0.1);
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

run();
