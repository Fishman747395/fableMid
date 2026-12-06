// The checks of the creatures, run in Node with no browser:  node tools/monsters-test.js
// A pack's life, her fight, her fall and her rising, played on the island (tools/lib/isle.js: its field, a house of a
// town, its own packs: where they stand is tools/island-places-test.js). What only the old world has is played there
// (OLD: tools/lib/creatures.js): the packs round its cities, its airfield's portals and show, and the whole of it
// under wild keys in a city under invasion (an invasion comes into a city: the island has none yet). (The creatures
// of Warsaw: tools/warsaw-test.js. The cards, the taming, the pet, the invasions and the things that drop:
// tools/pet-test.js.) Like tools/sim-test.js: played by handing the Sim inputs; no luck (the creatures' random is
// seeded), no random places. A test of one thing has nobody else about: a game `alone()` has no packs and no
// invasions, only what the test puts on the field.
import assert from 'node:assert/strict';
import { TICK, HERO, SLASH } from '../shared/config/core.js';
import { MON, SPECIES, SUBS, TIER, TIERS, FIGHT, RAID } from '../shared/config/bestiary.js';
import { beastOf } from '../shared/subs.js';
import { packMon, readMon } from '../shared/protocol.js';
import { isFree, startOf, riseOf } from '../shared/map.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { kindsOf } from '../shared/monsters.js';
import { monGrow } from '../shared/progress.js';
import { BANDS } from '../shared/config/progress.js';
import { hurtHero } from '../shared/life.js';
import { W, test, input, play, until, flat, alone, stand, beast, go, cutAt, X0, Z0, HOUSE, run } from './lib/isle.js';
import * as OLD from './lib/creatures.js';

test('the places the tests are played at are what they are taken for', () => {
  for (let x = X0; x <= X0 + 130; x += 5) assert.ok(!W.col.blocked(x, Z0) && W.slopeAt(x, Z0).s < 0.06, `the field is not flat and empty at ${x}`);
  assert.ok(HOUSE && W.col.blocked(HOUSE.x, HOUSE.z) && HOUSE.w > 6 && HOUSE.d > 6, 'no house where the corner test wants one');
  for (let x = OLD.X0; x <= OLD.X0 + 130; x += 5) assert.ok(!OLD.W.col.blocked(x, OLD.Z0) && OLD.W.slopeAt(x, OLD.Z0).s < 0.06, `the old world's runway is not flat and empty at ${x}`);
  assert.ok(DPACK && W.col && DPACK.members.length === DPACK.size && flat(DPACK, QUIET) > 400 && !W.col.blocked(DPACK.x + 40, DPACK.z) && W.waterAt(DPACK.x + 40, DPACK.z) < W.groundAt(DPACK.x + 40, DPACK.z), 'no pack of the weakest tier far from the quiet place, open dry ground by it');
  assert.ok(QUIET.far > MON.wake + 20 && !W.seaAt(QUIET.x, QUIET.z) && !W.col.blocked(QUIET.x, QUIET.z), `the quietest place of the map has a pack ${QUIET.far.toFixed(0)} m from it`);
});

// ---- 1. the monsters round the cities ----
// the quietest place of the island: the dry, free ground furthest from every pack (the hunt is everywhere, pillar 2:
// a town's own round is what is left), far: m to the nearest pack
const QUIET = (() => {
  const packs = W.packs.filter(q => !q.dummy);
  let best = { x: 0, z: 0, far: 0 };
  for (let x = -W.edge; x <= W.edge; x += 40)
    for (let z = -W.edge; z <= W.edge; z += 40) {
      if (W.seaAt(x, z) || W.col.blocked(x, z) || W.waterAt(x, z) > W.groundAt(x, z)) continue;
      const far = Math.min(...packs.map(q => Math.hypot(q.x - x, q.z - z)));
      if (far > best.far && far < 400) best = { x, z, far }; // (not out on an isle nobody comes to)
    }
  return best;
})();
// a pack of the island's weakest tier, by its place in the list (the same in every game on this map): open dry ground east of it
const DPACK_I = new Sim(W).monsters.packs.findIndex(q => q.tier === 'D' && !q.dummy && Math.hypot(q.x - QUIET.x, q.z - QUIET.z) > 400 && !W.col.blocked(q.x + 40, q.z) && W.waterAt(q.x + 40, q.z) < W.groundAt(q.x + 40, q.z) && W.biomeW(q.x + 40, q.z).forest < 0.01);
const dpack = sim => sim.monsters.packs[DPACK_I], DPACK = dpack(new Sim(W));
const wild = p => OLD.W.cities.some(c => c.id === p.city); // a pack round a city of the old world (Warsaw's: tools/warsaw-test.js)
test('packs stand round every city, on open land outside it, apart; all eighteen kinds are there', () => {
  const { W } = OLD; // (the old world)
  const P = new Sim(W).monsters.packs.filter(wild); // (the pack by the portals and the show by the runway have their own tests)
  assert.equal(Object.keys(SPECIES).length, 18);
  for (const c of W.cities) assert.ok(P.filter(p => p.city === c.id).length >= MON.least, `${c.name} has too few packs`);
  for (const p of P) {
    assert.ok(!W.cityAt(p.x, p.z) && !W.seaAt(p.x, p.z) && !W.col.blocked(p.x, p.z), `a pack of ${p.kind} stands in a city, in the sea or in a wall`);
    assert.ok(p.out >= MON.ring[0] && p.out <= MON.ring[1] && p.members.length >= TIER[p.tier].pack[0] && p.members.length <= TIER[p.tier].pack[1]);
    assert.ok(P.every(q => q === p || flat(p, q) > MON.apart), 'two packs stand in one place');
    // (whole, of its pack's level, in its tier's band: its health grown by it)
    assert.ok(p.lv >= BANDS[p.tier][0] && p.lv <= BANDS[p.tier][1], `a pack of ${p.kind} is of level ${p.lv}, out of its tier's band`);
    for (const m of p.members) assert.ok(m.kind === p.kind && m.lv === p.lv && m.hp === m.max && m.max === Math.round(SPECIES[m.kind].hp * monGrow(m.tier, m.lv).hp) && !W.col.blocked(m.x, m.z) && flat(m, p) < MON.spread + 8, `a ${m.kind} is not with its pack`);
  }
  for (const kind in SPECIES) assert.ok(P.some(p => p.kind === kind), `no pack of ${kind} anywhere`);
});

test('the higher the tier the stronger the creature, the fewer its packs and the further from the city', () => {
  const { W } = OLD; // (the old world)
  const P = new Sim(W).monsters.packs.filter(wild), mean = l => l.reduce((a, b) => a + b, 0) / l.length;
  const of = tier => P.filter(p => p.tier === tier);
  for (let i = 1; i < TIERS.length; i++) {
    const lo = TIERS[i - 1], hi = TIERS[i], power = t => mean(kindsOf(t).map(k => SPECIES[k].hp * SPECIES[k].dmg));
    assert.ok(power(hi) > power(lo) * 1.5, `tier ${hi} is not stronger than ${lo}`);
    assert.ok(of(hi).length < of(lo).length, `tier ${hi} has ${of(hi).length} packs, ${lo} has ${of(lo).length}`);
    assert.ok(mean(of(hi).map(p => p.out)) > mean(of(lo).map(p => p.out)), `tier ${hi} stands nearer to the cities than ${lo}`);
    assert.ok(TIER[hi].xp > TIER[lo].xp); // (its cards and the taming: tools/pet-test.js)
  }
  assert.ok(of('S').length >= W.cities.length && of('D').length > P.length * 0.4);
});

test('the old world\'s airfield, where the game began before Warsaw: a pack of yetis stands among its portals, near its pad but not upon it', () => {
  const { W, stand } = OLD; // (the old world)
  const sim = new Sim(W), A = W.decor.airfield, p = sim.monsters.packs.find(q => q.city === 'portals'), h = stand(sim, A.hub.x, A.hub.z, A.hub.yaw);
  sim.life = sim.raid.next = Infinity;
  const gates = W.portals.filter(g => flat(g, A.safe) < A.safe.r);
  assert.ok(gates.length >= 2 && gates.every(g => flat(g, h) < 80), 'the portals are not by the pad'); // (to Minsk and to Warsaw: the dungeons' stand by МИД)
  assert.ok(p && p.kind === MON.portals.kind && p.members.length === MON.portals.size && p.members.every(m => m.kind === 'yeti' && !W.col.blocked(m.x, m.z)), 'no pack of yetis by the portals');
  assert.ok(gates.every(g => flat(g, p) < 30), 'the yetis are not among the portals');
  assert.ok(p.members.every(m => flat(m, h) > SPECIES.yeti.aggro + 10), 'the yetis stand upon the pad');
  play(sim, 20);
  assert.ok(h.hp === FIGHT.hp && p.members.every(m => !m.foe), 'standing by the pad she is fought');
  // she walks to the portals: the fight begins
  const to = Math.atan2(p.x - h.x, p.z - h.z);
  assert.ok(until(sim, 20, () => p.members.some(m => m.foe === 'hero'), go(Math.sin(to), Math.cos(to))), 'she came to the portals and nobody went for her');
});

test('the old world\'s show: one creature of every kind stands along the runway, each alone; they go for nobody; one struck fights alone, and fallen it is back before her eyes', () => {
  const { W, stand } = OLD; // (the old world)
  const sim = new Sim(W), h = sim.hero, A = W.decor.airfield, show = sim.monsters.packs.filter(p => p.city === 'show' && !W.realCityAt(p.x, p.z));
  sim.life = sim.raid.next = Infinity;
  assert.deepEqual(show.map(p => p.kind), Object.keys(SPECIES), 'the show is not one of every kind');
  for (const p of show) {
    const m = p.members[0];
    assert.ok(p.members.length === 1 && flat(m, p) < 2 && !W.col.blocked(m.x, m.z), `the ${p.kind} of the show is not alone at its place`);
    assert.ok(Math.abs(p.x - A.x) < A.len / 2 && m.z + m.r < A.z - A.w / 2, `the ${p.kind} stands on the runway or past its end`);
    assert.ok(show.every(q => q === p || flat(p, q) >= MON.show.gap - 0.01), 'two of the show stand together');
    assert.ok(Math.abs(p.x - A.hub.x) < MON.wake && Math.abs(p.z - A.hub.z) < MON.wake, `the ${p.kind} of the show is too far to be seen from the airfield's pad`);
  }
  // she stands a step from the wolf: nobody goes for her, nobody strolls away
  const wolf = show[0].members[0], orc = show[1].members[0];
  stand(sim, wolf.x, wolf.z + 2.2, Math.PI);
  h.safe = 0;
  play(sim, 5);
  assert.ok(show.every(p => !p.members[0].foe && flat(p.members[0], p) < 2) && h.hp === FIGHT.hp, 'a creature of the show went for her, or strolled away');
  // she cuts the wolf: it fights her, its neighbour does not
  assert.ok(until(sim, 3, () => wolf.foe === 'hero', cutAt(sim, wolf)), 'struck, the wolf of the show does not fight');
  assert.ok(until(sim, 6, () => h.hp < FIGHT.hp), 'the wolf she struck does not strike back');
  assert.ok(!orc.foe && orc.hp === orc.max, 'the wolf\'s neighbour came to its help');
  // it falls, and is back while she stands there, looking its way, going for nobody
  assert.ok(until(sim, 30, () => show[0].wait > 0, cutAt(sim, wolf)), 'the wolf of the show did not fall');
  play(sim, TIER.D.respawn + 1);
  const back = show[0].members[0];
  assert.ok(back && back !== wolf && back.hp === back.max && back.stand === 0 && flat(h, show[0]) < MON.far, 'the wolf of the show is not back before her');
  play(sim, 3);
  assert.ok(!back.foe, 'the wolf that came back went for her');
});

test('a pack far from her is not stepped; near her it lives: it strolls round its place and stays by it', () => {
  const sim = new Sim(W), p = dpack(sim), packs = () => JSON.stringify(sim.monsters.packs.filter(q => !q.dummy)), was = packs(); // (the drill line's dummies live by her: island-drill.js)
  sim.life = sim.raid.next = Infinity;
  stand(sim, QUIET.x, QUIET.z); // (the quietest place of the map: no pack within its waking)
  play(sim, 20);
  assert.equal(sim.monsters.near.filter(m => !m.dummy).length, 0, 'creatures live though no pack is near her');
  assert.equal(packs(), was, 'a pack far from her changed');
  stand(sim, p.x + 40, p.z); // (out of their sight)
  const from = p.members.map(m => ({ x: m.x, z: m.z }));
  play(sim, 30);
  assert.ok(sim.monsters.near.length >= p.members.length, 'the pack by her does not live');
  assert.ok(p.members.some((m, i) => flat(m, from[i]) > 0.5), 'nobody of the pack strolled in half a minute');
  assert.ok(p.members.every(m => flat(m, p) < MON.spread + MON.wander.r + 2 && !m.foe), 'a creature left its place, or went for her from 40 m');
  assert.equal(sim.hero.hp, FIGHT.hp);
});

// ---- 2. the fight ----
test('a creature goes for her when she is near, winds up and strikes; a blow she dashes out of misses', () => {
  const sim = alone(), h = stand(sim, X0, Z0), orc = beast(sim, 'orc', X0 + 30, Z0), S = SPECIES.orc;
  play(sim, 2);
  assert.ok(!orc.foe && h.hp === FIGHT.hp, 'it went for her from 30 m');
  stand(sim, X0 + 30 - S.aggro + 1, Z0);
  assert.ok(until(sim, 6, () => h.hp < FIGHT.hp), 'it never struck her');
  assert.equal(orc.foe, 'hero');
  assert.equal(h.hp, FIGHT.hp - S.dmg, 'its blow did not take what it should');
  assert.ok(flat(orc, h) <= S.range + HERO.r + MON.reach + 0.01, 'it struck from further than its reach');
  // the next blow: she dashes out of it as it is about to land (running alone no longer saves her: it winds up on the run, MON.chase)
  assert.ok(until(sim, 4, () => orc.swing >= S.wind - 0.15), 'it did not wind up again');
  const hp = h.hp, away = Math.sign(h.x - orc.x);
  sim.step(input({ mx: away, run: true, dash: true, aim: away > 0 ? Math.PI / 2 : -Math.PI / 2 }));
  play(sim, 0.25, go(away, 0));
  assert.equal(h.hp, hp, 'a blow she dashed out of landed');
});

test('what a creature shoots flies: standing she is hit; stepping aside she is not; behind a house it does not shoot', () => {
  const sim = alone(), h = stand(sim, X0, Z0), wisp = beast(sim, 'wispBlue', X0 + 10, Z0), S = SPECIES.wispBlue;
  wisp.featCd = 600; // (its blink comes by its number, which the map's packs move: this is a test of its shot)
  assert.ok(until(sim, 1, () => sim.monsters.shots.length === 1), 'it did not shoot');
  assert.equal(h.hp, FIGHT.hp, 'a shot hit her the moment it was let go');
  assert.ok(until(sim, 2, () => h.hp < FIGHT.hp) && h.hp === FIGHT.hp - S.dmg && !sim.monsters.shots.length, 'the shot did not hit her standing');
  assert.ok(flat(wisp, h) > 8, 'a shooter came up to her instead of shooting');
  assert.ok(until(sim, 3, () => sim.monsters.shots.length === 1), 'no second shot');
  const hp = h.hp;
  until(sim, 2, () => !sim.monsters.shots.length, go(0, 1));
  assert.ok(h.hp === hp && Math.abs(h.z - Z0) > 2, 'a shot she ran aside from hit her');
  // a house between them: it has no clear way for a shot
  const town = alone(), far = SPECIES.wispBlue.range - 1;
  stand(town, HOUSE.x, HOUSE.z + far / 2);
  beast(town, 'wispBlue', HOUSE.x, HOUSE.z - far / 2, { raid: true });
  play(town, 1.5);
  assert.ok(!town.monsters.shots.length && town.hero.hp === FIGHT.hp, 'it shot through a house');
});

test('a creature gets round the corner of a house to her', () => {
  const sim = alone(), h = stand(sim, HOUSE.x, HOUSE.z + HOUSE.d / 2 + 3), wolf = beast(sim, 'wolf', HOUSE.x, HOUSE.z - HOUSE.d / 2 - 3, { raid: true });
  assert.ok(until(sim, 25, () => h.hp < FIGHT.hp), `in 25 s it did not get to her: it is ${flat(wolf, h).toFixed(0)} m away`);
  assert.ok(!W.col.blocked(wolf.x, wolf.z), 'it ended in the wall');
});

test('her blade hurts a creature in front of her and fells it: it lies, then it is gone', () => {
  const sim = alone(), h = stand(sim, X0, Z0), wolf = beast(sim, 'wolf', X0 + 2, Z0), behind = beast(sim, 'yeti', X0 - 2.5, Z0);
  const cuts = Math.ceil(SPECIES.wolf.hp / SLASH.dmg);
  h.safe = 5;
  play(sim, SLASH.cast, cutAt(sim, wolf));
  assert.equal(wolf.hp, SPECIES.wolf.hp - SLASH.dmg, 'one cut did not take the blade\'s blow');
  assert.equal(h.safe, 0, 'her own blow did not end the peace she rose with');
  assert.equal(behind.hp, SPECIES.yeti.hp, 'the blade hurt the one behind her');
  assert.ok(until(sim, cuts * SLASH.cd + 1, () => wolf.dead > 0, cutAt(sim, wolf)), `${cuts} cuts did not fell it`);
  assert.ok(sim.monsters.near.includes(wolf), 'it is gone at once: it should lie a moment');
  play(sim, MON.corpse + 0.1, go(1, 0)); // (she runs on, away from the other one)
  assert.ok(wolf.gone && !sim.monsters.near.includes(wolf) && !sim.monsters.loose.includes(wolf), 'the fallen one is still there');
  assert.ok(h.hp > 0);
});

test('every blow that lands on a creature is noted for the page: where, how much, by whom, a critical one, the one that fells', () => {
  const sim = alone(), h = stand(sim, X0, Z0), yeti = beast(sim, 'yeti', X0 + 2.5, Z0), H = sim.monsters.hits;
  yeti.dmg = 0;
  let at = null; // (where it stood as the cut landed: struck, it is pushed back since)
  play(sim, SLASH.cast, i => (H.length || (at = { x: yeti.x, y: yeti.y, z: yeti.z }), cutAt(sim, yeti)()));
  assert.equal(H.length, 1, 'one cut is not one blow noted');
  assert.deepEqual({ ...H[0], tick: 0 }, { n: 1, tick: 0, x: at.x - yeti.r, y: at.y + yeti.h * 0.6, z: at.z, dmg: SLASH.dmg, crit: false, by: 'hero', kind: 'slash', fell: false, boss: false, tier: 'D' });
  sim.loot.take({ slot: 4, tier: 3, lv: 10, v: 100, af: [] }); // (a ring: every blow a critical one)
  h.chainT = 99; // (a first cut of a chain again: its plain blow)
  until(sim, 2, () => H.length > 1, cutAt(sim, yeti));
  assert.ok(H[1].crit && H[1].dmg === SLASH.dmg * FIGHT.crit && H[1].n === 2, 'a critical blow is not noted as one');
  sim.monsters.damage(yeti, 5, 'pet');
  assert.ok(H[2].by === 'pet' && !H[2].crit && H[2].dmg === 5);
  yeti.hp = 3;
  sim.monsters.damage(yeti, 50, 'pet');
  assert.ok(H[3].fell && H[3].dmg === 3, 'the blow that felled it is not noted so, or takes more than was left');
  const wolf = beast(sim, 'wolf', X0 + 20, Z0, { hp: 1000 });
  for (let i = 0; i < 100; i++) sim.monsters.damage(wolf, 1, 'hero');
  assert.ok(H.length === MON.hits && H.at(-1).n === sim.monsters.struck && sim.monsters.struck === 104 && H[0].n === 104 - MON.hits + 1, 'the blows kept are not the last ones');
  assert.ok(h.hp > 0);
});

test('a fallen pack is back after its time, whole, and only when she is away', () => {
  const sim = new Sim(W), p = dpack(sim);
  sim.life = sim.raid.next = Infinity;
  stand(sim, p.x + 30, p.z);
  sim.step(NO_INPUT);
  for (const m of [...p.members]) sim.monsters.damage(m, 1e9, 'hero');
  play(sim, MON.corpse + 0.1);
  assert.ok(!p.members.length && p.wait > 0, 'the fallen pack is not waiting to come back');
  play(sim, TIER.D.respawn + 1);
  assert.ok(!p.members.length, 'the pack came back before her eyes');
  stand(sim, p.x + MON.far + 20, p.z);
  play(sim, 0.1);
  assert.ok(p.members.length === p.size && p.members.every(m => m.hp === m.max && !m.dead), 'the pack is not back, whole');
});

test('led too far from home a creature lets her go, walks back and is whole again', () => {
  const sim = alone(), h = stand(sim, X0 + 5, Z0), wolf = beast(sim, 'wolf', X0, Z0);
  play(sim, 0.5);
  sim.monsters.damage(wolf, 50, 'hero');
  play(sim, (MON.leash + 30) / HERO.run, go(1, 0));
  assert.ok(flat(wolf, wolf.home) <= MON.leash + 1 && !wolf.foe, `it followed her ${flat(wolf, wolf.home).toFixed(0)} m from home`);
  const hp = h.hp;
  play(sim, 15);
  // (home, it strolls round its place again: within its stroll's reach, whenever its luck sends it off)
  assert.ok(flat(wolf, wolf.home) < MON.wander.r + 0.5 && wolf.hp === wolf.max && !wolf.back, `it is not home and whole: ${flat(wolf, wolf.home).toFixed(1)} m from home, ${wolf.hp}/${wolf.max}`);
  assert.ok(h.hp >= hp, 'it went on hurting her');
});

test('left alone her health comes back; in a fight it does not', () => {
  const sim = alone(), h = stand(sim, X0, Z0);
  hurtHero(sim, 300);
  play(sim, FIGHT.calm - 0.5);
  assert.equal(h.hp, FIGHT.hp - 300, 'her health came back at once');
  play(sim, 3);
  assert.ok(h.hp > FIGHT.hp - 300 + 30 && h.hp < FIGHT.hp, 'her health does not come back');
  play(sim, 1 / FIGHT.regen);
  assert.equal(h.hp, FIGHT.hp, 'her health is not whole again, or is over the top');
});

test('she falls: she lies and nothing she asks is done; then she rises whole where she came into the world, safe for a moment', () => {
  const sim = alone(), h = stand(sim, X0, Z0), orc = beast(sim, 'orc', X0 + 2, Z0);
  h.hp = 1;
  assert.ok(until(sim, 4, () => h.dead > 0), 'a blow that took all her health did not fell her');
  assert.ok(sim.events.some(e => e.kind === 'died') && h.hp === 0);
  const at = { x: h.x, z: h.z };
  play(sim, 1, input({ mx: 1, run: true, jump: true, attack: true, use: true }));
  assert.ok(flat(h, at) < 0.05 && !h.air && h.swing < 0, 'fallen, she moved');
  assert.ok(!orc.foe, 'it goes on at her though she lies');
  play(sim, FIGHT.down);
  assert.ok(!h.dead && h.hp === FIGHT.hp, 'she did not rise whole');
  // (on the island: in the place nearest to where she fell, map.js riseOf; where each place lets her rise: tools/island-places-test.js)
  assert.ok(flat(h, riseOf(W, at.x, at.z)) < 3 && !W.col.blocked(h.x, h.z), 'she did not rise in the place nearest to where she fell');
  assert.ok(sim.events.some(e => e.kind === 'rose') && h.safe > 0 && hurtHero(sim, 100) === 0, 'risen, she is not safe for a moment');
  play(sim, FIGHT.safe + 0.1);
  assert.ok(hurtHero(sim, 100) === 100, 'she stays safe for ever');
  // in the old world, wherever she falls (here: in Mid-City), she rises where the game begins
  const town = OLD.inCity(OLD.alone());
  hurtHero(town, 1e9);
  play(town, FIGHT.down + 0.1);
  assert.ok(flat(town.hero, startOf(OLD.W)) < 3 && town.events.at(-1).place === startOf(OLD.W).name, 'fallen in the old city she did not rise where the game begins');
});

test('at the wheel: her car run into a creature hurts it, the harder the faster; the creatures hit her there too, and fallen she is out of the car', () => {
  const sim = alone(), c = sim.car, yeti = beast(sim, 'yeti', X0 + 60, Z0);
  Object.assign(c, { x: X0, z: Z0, yaw: Math.PI / 2, y: W.groundAt(X0, Z0), vx: 0, vz: 0 });
  Object.assign(sim.hero, { inCar: true, x: c.x, z: c.z });
  assert.ok(until(sim, 8, () => yeti.hp < yeti.max, input({ throttle: 1 })), 'her car went through it and did not hurt it');
  const v = Math.hypot(c.vx, c.vz), took = yeti.max - yeti.hp;
  assert.ok(v > 15 && Math.abs(took - Math.min(yeti.max, v * FIGHT.runOver.dmg)) < FIGHT.runOver.dmg, `at ${v.toFixed(0)} m/s it took ${took.toFixed(0)}`);
  assert.equal(yeti.foe, 'hero');
  // standing by a creature in her car she is struck, and falls out of it
  const park = alone(), orc = beast(park, 'orc', X0 + 3, Z0);
  Object.assign(park.car, { x: X0, z: Z0, y: W.groundAt(X0, Z0), vx: 0, vz: 0 });
  Object.assign(park.hero, { inCar: true, x: X0, z: Z0, hp: 30 });
  assert.ok(until(park, 6, () => park.hero.dead > 0) && !park.hero.inCar, 'the creature did not get her at the wheel');
  assert.ok(orc.cd > 0);
});

test('she cannot walk through a creature, and two creatures do not stand in one place', () => {
  const sim = alone(), h = stand(sim, X0, Z0), yeti = beast(sim, 'yeti', X0 + 6, Z0), a = beast(sim, 'orc', X0 + 40, Z0), b = beast(sim, 'orc', X0 + 40.1, Z0);
  h.safe = 60; // (nobody goes for her: only the bodies are tried)
  play(sim, 3, go(1, 0, false));
  assert.ok(flat(h, yeti) >= HERO.r + yeti.r - 0.05 && h.x < yeti.x, 'she walked into a creature');
  assert.ok(flat(a, b) > (a.r + b.r) * 0.7, 'two creatures stand in one place');
});

// ---- running from a fight (MON.chase), and who shoots in a pack (MON.shooters) ----
// she runs straight away from a creature that is after her, no dash, no roll: how many of its blows land in `secs`
function fled(kind, secs = 3.5) {
  const sim = alone(), h = stand(sim, X0, Z0, Math.PI / 2), m = beast(sim, kind, X0 - 2, Z0);
  m.foe = 'hero';
  m.featCd = 600;
  let blows = 0, hp = h.hp, gap = 0;
  play(sim, secs, () => {
    if (h.hp < hp) blows++;
    hp = h.hp;
    gap = Math.max(gap, flat(m, h));
    return go(1, 0);
  });
  return { blows, gap, ran: h.x - X0 };
}
test('she cannot run from a blow: a creature after her goes no slower than she runs and winds its blow up on the run (each kind that strikes, of the first lands); strolling it walks as slowly as ever; led past its leash it goes home at its own speed', () => {
  for (const kind of ['wolf', 'wispRed', 'orc', 'skeleton', 'yeti', 'kraken']) {
    const r = fled(kind);
    assert.ok(r.ran > 30 && r.blows >= 2 && r.gap < SPECIES[kind].range + SPECIES[kind].r + 2.5, `running from a ${kind} for 3.5 s (${r.ran.toFixed(0)} m): ${r.blows} blows landed, it fell ${r.gap.toFixed(1)} m behind`);
  }
  // at home it strolls at its old share of its own speed
  const sim = alone(), h = stand(sim, X0 + 80, Z0), m = beast(sim, 'orc', X0, Z0);
  let was = { x: m.x, z: m.z }, top = 0;
  for (let i = 0; i < 12 / TICK; i++) (sim.step(NO_INPUT), (top = Math.max(top, flat(m, was) / TICK)), (was = { x: m.x, z: m.z }));
  assert.ok(top > 0.5 && top <= SPECIES.orc.speed * MON.wander.speed + 0.05, `a strolling orc walks at ${top.toFixed(1)} m/s`);
  // led further than its leash from home it lets her go and walks home at its own speed, whole again there
  stand(sim, X0 + 3, Z0, Math.PI / 2);
  m.foe = 'hero';
  m.featCd = 600;
  h.hp = 1e9;
  assert.ok(until(sim, 12, () => m.back, go(1, 0)), 'the orc is after her for good');
  assert.ok(flat(m, m.home) >= MON.leash - 1 && flat(m, m.home) < MON.leash + 6, `it let her go ${flat(m, m.home).toFixed(0)} m from home`);
  m.hp = 1;
  was = { x: m.x, z: m.z };
  top = 0;
  for (let i = 0; i < 3 / TICK; i++) (sim.step(go(1, 0)), (top = Math.max(top, flat(m, was) / TICK)), (was = { x: m.x, z: m.z }));
  assert.ok(Math.abs(top - SPECIES.orc.speed) < 0.1, `it walks home at ${top.toFixed(1)} m/s`);
  assert.ok(until(sim, 20, () => !m.back && m.hp === m.max, go(1, 0)), 'it is not home and whole');
});

test('a pack of three or more of a land that has a kind that shoots has one of them (two in a pack of five); a land with none has none; a pack of that kind is all of it', () => {
  const sim = new Sim(W), S = MON.shooters;
  let withShot = 0, big = 0;
  for (const p of sim.monsters.packs) {
    const kinds = new Set(p.members.map(m => m.kind)), shooters = p.members.filter(m => m.kind !== p.kind);
    if (p.grade >= 3 || p.layer === 'stop') continue; // (a boss; a den by a stop, whose wolves a task counts: all of its kind)
    if (p.city === 'hope' && p.kind !== 'wispBlue' && p.kind !== 'kraken' && p.members.length >= S.from) {
      big++;
      assert.ok(p.shot === 'wispBlue' && shooters.length === S.n[p.members.length >= S.more ? 1 : 0] && shooters.every(m => m.kind === 'wispBlue' && m.tier === p.tier && m.lv === p.lv), `a pack of ${p.members.length} ${p.kind} in ${p.city} has ${shooters.length} that shoot`);
      withShot++;
    } else if (p.city === 'meadows' || p.members.length < S.from || p.kind === 'wispBlue') assert.ok(kinds.size === 1 && kinds.has(p.kind), `a pack of ${p.members.length} ${p.kind} in ${p.city} has another kind in it`);
  }
  assert.ok(big > 20 && withShot === big, `${withShot} of ${big} big packs of Берег Надежды have one that shoots`);
});

test('the same inputs give the same fight (what a server and a replay need)', () => {
  const run = () => {
    const sim = new Sim(W), p = dpack(sim), m = p.members[0];
    stand(sim, p.x + 12, p.z);
    play(sim, 25, i => (i % 240 < 120 ? cutAt(sim, m)() : go(Math.sin(i / 50), Math.cos(i / 70))));
    return JSON.stringify([sim.hero, sim.monsters.packs, sim.monsters.shots, sim.pet.it, sim.loot.cards, sim.loot.worn, sim.events]);
  };
  assert.equal(run(), run());
});

// ---- the whole of it ----
test('the same inputs give the same game through an invasion (what a server and a replay need)', () => {
  const { W, inCity } = OLD; // (the old world)
  const run = () => {
    const sim = inCity(new Sim(W));
    play(sim, RAID.first + 40, i => input({ mx: Math.sin(i / 90), mz: Math.cos(i / 130), run: i % 400 < 300, attack: i % 50 === 0, aim: i / 100, tame: i % 97 === 0, jump: i % 211 === 0 }));
    return JSON.stringify([sim.hero, sim.monsters.loose, sim.monsters.shots, sim.monsters.hits, sim.pet.it, sim.loot.cards, sim.loot.worn, sim.events, sim.raid.next, sim.cars.length]);
  };
  const a = run();
  assert.ok(a.includes('"raid"'), 'no invasion came in the game played');
  assert.equal(a, run());
});

test('five minutes of wild keys in a city under invasion after invasion: never a NaN, nobody in a wall, she always rises', () => {
  const { W, inCity } = OLD; // (the old world)
  const sim = inCity(new Sim(W)), h = sim.hero;
  let a = 7, raids = 0, falls = 0, inp = NO_INPUT;
  const rnd = () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296), sound = b => Number.isFinite(b.x + b.y + b.z + b.yaw + b.hp);
  sim.pet.it = sim.pet.make('wolf', h); // (a pet from the start: its fights and its orders are tried too)
  play(sim, 300, i => {
    if (!sim.raid.on && sim.raid.next > 5) (sim.raid.next = 5), raids++;
    if (sim.raid.on && i % 3600 === 3599) sim.raid.end('raidGone'); // (a new one every minute)
    if (i % 30 === 0) {
      const yaw = rnd() * 6.28, order = rnd() < 0.1 ? { x: h.x, y: h.y + 5, z: h.z, dx: Math.sin(yaw) * 0.8, dy: -0.6, dz: Math.cos(yaw) * 0.8 } : null;
      inp = input({ mx: Math.sin(yaw), mz: Math.cos(yaw), run: rnd() < 0.7, attack: rnd() < 0.8, aim: rnd() * 6.28, jump: rnd() < 0.1, tame: rnd() < 0.3, order,
        dash: rnd() < 0.2, spell: rnd() < 0.4 ? ['lunge', 'storm', 'phantom'][Math.floor(rnd() * 3)] : null });
      assert.ok(sound(h) && (!sim.pet.it || sound(sim.pet.it)), `a NaN after ${(i * TICK).toFixed(1)} s`);
      assert.ok(isFree(W, h.x, h.z, 0.1, h.y) && h.hp >= 0 && h.hp <= sim.loot.hpMax + 1e-6, `she is in a wall, or her health is wrong, after ${(i * TICK).toFixed(1)} s`);
      for (const m of sim.monsters.near) assert.ok(sound(m) && !W.col.blocked(m.x, m.z, true, m.y + HERO.step), // (in no wall: a post, or what is low enough to step onto, is none to a creature)
        `a ${m.kind} is in a wall or a NaN after ${(i * TICK).toFixed(1)} s at ${m.x.toFixed(2)}, ${m.z.toFixed(2)}, its feet at ${m.y.toFixed(2)}, the ground at ${W.groundAt(m.x, m.z).toFixed(2)}, r ${m.r.toFixed(2)}, boss ${m.boss}, dead ${m.dead}, gone ${m.gone}, yaw ${m.yaw}, hp ${m.hp}`);
    }
    if (h.dead && h.dead <= TICK) falls++;
    if (h.safe > FIGHT.safe - 2 * TICK) inCity(sim); // (risen at the airfield, she is put back into the city: this test is of the invasions)
    return i % 30 === 0 ? inp : { ...inp, order: null, tame: false, dash: false, spell: null };
  });
  assert.ok(raids >= 3 && falls >= 1 && !h.dead === (h.hp > 0), `${raids} invasions, she fell ${falls} times`);
  assert.ok(sim.told > 20 && sim.monsters.shots.every(s => Number.isFinite(s.x + s.y + s.z)));
});

test('a sort of a kind (SUBS): a skeleton pirate is a skeleton three times as strong that shoots from afar and rushes in; the meadows\' coast has packs of them, and a big pack of its skeletons has one; the wire keeps the sort', () => {
  const sim = alone(), h = stand(sim, X0, Z0), plain = beast(sim, 'skeleton', X0 + 60, Z0 + 40), pir = beast(sim, 'skeleton', X0 + 9, Z0, { sub: 'pirate' }), U = SUBS.skeleton.pirate;
  assert.ok(pir.kind === 'skeleton' && pir.sub === 'pirate' && pir.tier === plain.tier, 'a pirate is not a skeleton of its own sort (its card and its taming are its kind\'s)');
  assert.ok(pir.max === plain.max * U.hp && Math.abs(pir.dmg - plain.dmg * U.dmg) < 1e-9 && pir.range === U.range, 'a pirate is not three times as strong, or does not reach as far as its pistol');
  assert.equal(beastOf('skeleton', 'pirate').feat, 'charge');
  pir.featCd = 600; // (this is a test of its shot; its rush is the feats' test)
  assert.ok(until(sim, 1.5, () => sim.monsters.shots.length === 1) && flat(pir, h) > 7, 'it did not shoot from afar');
  assert.ok(until(sim, 2, () => h.hp < FIGHT.hp) && h.hp === FIGHT.hp - pir.dmg, 'its shot did not hit her with its own blow');
  // its rush: a charge from afar, its own trick and not the skeleton's leap
  const rush = alone(), her = stand(rush, X0, Z0), p2 = beast(rush, 'skeleton', X0 + 10, Z0, { sub: 'pirate' });
  p2.featCd = 0;
  assert.ok(until(rush, 1, () => p2.feat >= 0) && until(rush, 3, () => her.hp < FIGHT.hp), 'it did not rush at her');
  // where they stand: packs of pirates by the meadows' sea; in the meadows a pack of three skeletons or more has its last one a pirate
  const coast = W.packs.filter(p => p.city === 'meadows');
  assert.ok(coast.some(p => p.kind === 'skeleton' && p.sub === 'pirate') && !W.packs.some(p => p.sub === 'pirate' && p.city !== 'meadows' && !p.test), 'no packs of pirates by the meadows\' sea, or some elsewhere');
  const mixed = { x: X0 + 80, z: Z0, out: 0, city: 'meadows', tier: 'D', kind: 'skeleton', size: 3, members: [], wait: 0, lv: 20 };
  sim.monsters.fill(mixed);
  assert.deepEqual(mixed.members.map(m => m.sub || ''), ['', '', 'pirate'], 'a big pack of the bay\'s skeletons has no pirate at its end');
  const small = { ...mixed, size: 2, members: [] }, meadow = { ...mixed, city: 'hope', members: [] };
  sim.monsters.fill(small), sim.monsters.fill(meadow);
  assert.ok(![...small.members, ...meadow.members].some(m => m.sub), 'a small pack, or one of another land, has a pirate');
  // the wire: the page gets the sort, and with it its whole health
  const back = readMon(packMon(pir));
  assert.ok(back.sub === 'pirate' && back.max === pir.max && !readMon(packMon(plain)).sub, 'the wire lost the sort');
});

test('the ice band\'s sorts: an ice wolf and a snow yeti are a wolf and a yeti of tier B, as strong as the kinds they hunt beside; their packs stand in the tundra and the ice land, of its levels; a heroine under level 30 does not meet them', () => {
  const sim = alone(), h = stand(sim, X0, Z0), wolf = beast(sim, 'wolf', X0 + 60, Z0 + 40), ice = beast(sim, 'wolf', X0 + 9, Z0, { sub: 'ice' }), yeti = beast(sim, 'yeti', X0 + 60, Z0 - 40), snow = beast(sim, 'yeti', X0 + 70, Z0 - 40, { sub: 'snow' });
  for (const [m, plain, U, kind] of [[ice, wolf, SUBS.wolf.ice, 'wolf'], [snow, yeti, SUBS.yeti.snow, 'yeti']]) {
    const B = beastOf(kind, m.sub);
    assert.ok(m.kind === kind && B.tier === 'B' && SPECIES[kind].tier === 'D' && B.name === U.name, `${U.name} is not a ${kind} of tier B`);
    // (of tier B, so of level 30 at least: what a creature of that level has for her gear, MON_GROW.worn, is its too)
    const G = monGrow(B.tier, m.lv);
    assert.ok(m.max === Math.round(SPECIES[kind].hp * U.hp * G.hp) && plain.max === SPECIES[kind].hp && Math.abs(m.dmg - plain.dmg * U.dmg * G.dmg) < 1e-9, `${U.name}: ${m.max} health, a blow of ${m.dmg}`);
    // as strong as tier B's own kinds: between a half and twice a centaur's and a naga's
    for (const k of ['centaur', 'naga']) assert.ok(B.hp > SPECIES[k].hp / 2 && B.hp < SPECIES[k].hp * 2 && B.dmg > SPECIES[k].dmg / 2 && B.dmg < SPECIES[k].dmg * 2, `${U.name} beside a ${k}`);
    const back = readMon(packMon(m));
    assert.ok(back.sub === m.sub && back.max === m.max, 'the wire lost the sort');
  }
  ice.featCd = 600;
  assert.ok(until(sim, 6, () => h.hp < FIGHT.hp), 'the ice wolf did not come for her');
  // where they stand: the ice wolves in the tundra and the ice land, the snow yetis in the ice land; each of its land's levels, within tier B's band
  const packs = W.packs.filter(p => p.layer !== 'test' && ((p.kind === 'wolf' && p.sub === 'ice') || (p.kind === 'yeti' && p.sub === 'snow'))); // (the developer's test field has one of every sort: config/test-packs.js)
  const of = (kind, city) => packs.filter(p => p.kind === kind && p.city === city);
  assert.ok(of('wolf', 'tundra').length >= 5 && of('wolf', 'ice').length >= 5 && of('yeti', 'ice').length >= 5, `${of('wolf', 'tundra').length} packs of ice wolves in the tundra, ${of('wolf', 'ice').length} in the ice land, ${of('yeti', 'ice').length} of snow yetis there`);
  assert.ok(packs.every(p => ['tundra', 'ice'].includes(p.city) && p.tier === 'B' && p.lv >= BANDS.B[0] && p.lv <= BANDS.B[1]), 'a pack of them out of the ice band, or out of its levels');
  assert.ok(of('wolf', 'tundra').every(p => p.lv >= 30 && p.lv <= 40) && packs.filter(p => p.city === 'ice').every(p => p.lv >= 40 && p.lv <= 55), 'their levels are not their lands\'');
  // (the plain wolves and yetis stay where they were: none in the ice band)
  assert.ok(!W.packs.some(p => ['tundra', 'ice'].includes(p.city) && ['wolf', 'yeti'].includes(p.kind) && !p.sub && !p.dummy), 'a plain wolf or yeti in the ice band');
  // her level: tier B is there from level 30 on (progress.js sees)
  const low = new Sim(W), p = low.monsters.packs.find(q => q.sub === 'ice' && q.layer !== 'test');
  low.levels = true;
  low.hero.lvl = 20;
  stand(low, p.x + 6, p.z);
  play(low, 3);
  assert.equal(low.monsters.near.filter(m => m.sub === 'ice' && !m.dead).length, 0, 'at level 20 an ice wolf is there for her');
  low.hero.lvl = 32;
  play(low, 3);
  assert.ok(low.monsters.near.some(m => m.sub === 'ice'), 'at level 32 no ice wolf is there for her');
  console.log(`      ${of('wolf', 'tundra').length} + ${of('wolf', 'ice').length} packs of ice wolves (levels ${Math.min(...packs.filter(p => p.kind === 'wolf').map(p => p.lv))}–${Math.max(...packs.filter(p => p.kind === 'wolf').map(p => p.lv))}), ${of('yeti', 'ice').length} of snow yetis (${Math.min(...packs.filter(p => p.kind === 'yeti').map(p => p.lv))}–${Math.max(...packs.filter(p => p.kind === 'yeti').map(p => p.lv))})`);
});

run();
