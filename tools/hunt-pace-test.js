// The hunt's pace and its danger on the island (pillar 2 «hunt, don't commute»; ANALYSIS.md, shortcomings 1 and 3):
// the fields are dense enough that a geared heroine fights a third of her clock and more, and the creatures know of
// her gear: bare she falls where dressed she sweats. Its numbers: ISLE.packs (zone, fields, size, respawn),
// MON_GROW.worn, NEED.hunt. The long form of these measures is tools/analysis/soak2.mjs (hours of game; its tables:
// tools/analysis/out/w1tune-*.txt); here short seeded hunts of the auto-battle hold them (a few minutes of game each).
//   node tools/hunt-pace-test.js ["a part of a test's name"]
import assert from 'node:assert/strict';
import { W, test, run } from './lib/isle.js';
import { TICK } from '../shared/config/core.js';
import { ISLE } from '../shared/config/island.js';
import { MON, TIER } from '../shared/config/bestiary.js';
import { NEED, MON_GROW, GROW, BANDS } from '../shared/config/progress.js';
import { Sim } from '../shared/sim.js';
import { setClass } from '../shared/classes.js';
import { need, setLevel, monGrow } from '../shared/progress.js';
import { packInput, readInput } from '../shared/protocol.js';
import { AutoBattle } from '../shared/autobattle.js';
import { itemWorth } from '../shared/loot.js';
import { rng } from '../shared/noise.js';

const P = ISLE.packs, OWN = ['zone', 'field', undefined], LANDS_OF = Object.keys(P.zone.lands);
const own = W.packs.filter(p => OWN.includes(p.layer) && p.y === undefined);

test('the lands\' packs stand a few seconds\' run apart: in every land of the hunt the next home is nearer than two leashes for most packs (a fight may wake the next)', () => {
  for (const land of LANDS_OF) {
    const mine = own.filter(p => p.city === land);
    assert.ok(mine.length >= 40, `${land}: only ${mine.length} packs`);
    const next = mine.map(p => Math.min(...mine.filter(q => q !== p).map(q => Math.hypot(q.x - p.x, q.z - p.z)))).sort((a, b) => a - b);
    const mid = next[next.length >> 1], far = next[Math.floor(next.length * 0.9)];
    assert.ok(mid <= 80, `${land}: the next pack ${mid.toFixed(0)} m off (the median)`);
    assert.ok(far <= 2 * MON.leash + 30, `${land}: a pack in ten has its neighbour ${far.toFixed(0)} m off`);
    assert.ok(next[0] >= Math.min(P.zone.apart, P.fields.apart) - 0.01, `${land}: two homes ${next[0].toFixed(1)} m apart`);
  }
});

test('a pack of the island is as many as its tier says and back as soon (ISLE.packs.size, .respawn); the young ones and the fields keep their own sizes', () => {
  const sim = new Sim(W);
  for (const p of sim.monsters.packs.filter(q => ['zone', 'field', 'first', undefined].includes(q.layer) && q.y === undefined && !q.dummy && !q.test)) {
    assert.equal(p.respawn, P.respawn[p.tier], `a ${p.tier} pack back in ${p.respawn} s`);
    if (p.layer === 'field') assert.ok(P.fields.size.includes(p.size));
    else if (p.layer === 'first') assert.ok(P.first.size.includes(p.size) || p.size === 1);
    else assert.ok(p.size >= P.size[p.tier][0] && p.size <= P.size[p.tier][1], `a ${p.tier} pack of ${p.size}`);
    assert.equal(p.members.length, p.size);
  }
  for (const t of Object.keys(TIER)) assert.ok(P.respawn[t] <= 120, `tier ${t} is back only after ${P.respawn[t]} s`);
});

test('a creature knows of her gear: for each of its levels it has MON_GROW.worn more health, whatever its tier; its blow grows within its tier\'s band, and from MON_GROW.late.from on by MON_GROW.late.dmg a level more', () => {
  assert.deepEqual(monGrow('D', 1), { hp: 1, dmg: 1 });
  assert.deepEqual(monGrow('B', undefined), monGrow('B', BANDS.B[0]));
  for (const [tier, lv] of [['D', 12], ['C', 26], ['B', 30], ['B', 50], ['A', 60], ['S', 100]]) {
    const over = lv - BANDS[tier][0], G = monGrow(tier, lv);
    assert.ok(Math.abs(G.hp - (1 + over * MON_GROW.hp) * (1 + (lv - 1) * MON_GROW.worn)) < 1e-9, `${tier} ${lv}: health x${G.hp}`);
    const late = 1 + Math.max(0, lv - MON_GROW.late.from) * MON_GROW.late.dmg;
    assert.ok(Math.abs(G.dmg - (1 + over * MON_GROW.dmg) * late) < 1e-9, `${tier} ${lv}: blow x${G.dmg}`);
    assert.ok(lv > MON_GROW.late.from || late === 1, `${tier} ${lv}: the late growth before its level`);
  }
  // (her things give her blow about as much again as her levels do by 60: the creatures' health keeps up with a part of it)
  assert.ok(MON_GROW.worn >= GROW.dmg / 2 && MON_GROW.worn <= GROW.dmg, `MON_GROW.worn ${MON_GROW.worn}`);
});

test('a level costs NEED.hunt.k times as much from level NEED.hunt.full on, the trainee island\'s levels what they did', () => {
  const plain = lvl => Math.round(NEED.base * lvl * NEED.grow ** lvl);
  for (let l = 1; l < NEED.hunt.from; l++) assert.equal(need(l), plain(l), `level ${l}`);
  for (const l of [NEED.hunt.full, 30, 60, 99]) assert.ok(Math.abs(need(l) / plain(l) - NEED.hunt.k) < 0.01, `level ${l}: ${need(l)}`);
  for (let l = 2; l < 100; l++) assert.ok(need(l) > need(l - 1), `level ${l} costs less than the one before`);
});

/**
 * A hunt of the auto-battle: a heroine of level `lvl` put by a pack of her level in `land`, wearing six things of
 * `tier` and level `lv` (none: bare), a hand on her bag if `hand` (a better thing worn at once, the rest thrown away),
 * `mins` minutes of the game by keys only. Seeded: the same hunt, the same numbers.
 */
function hunt(land, lvl, mins, gear, hand = true) {
  const sim = new Sim(W), h = sim.hero, L = sim.loot;
  sim.levels = true;
  sim.drops.on = true;
  setClass(sim, 'archer');
  setLevel(sim, lvl);
  if (gear) {
    const R = rng(0x9ea4 + lvl);
    for (let slot = 0; slot < L.worn.length; slot++) {
      let it = L.roll(gear.tier, gear.lv, R);
      while (it.slot !== slot) it = L.roll(gear.tier, gear.lv, R);
      L.worn[slot] = it;
    }
    L.sum();
    h.hp = L.hpMax;
  }
  const home = own.filter(p => p.city === land && p.lv === lvl && p.layer === 'zone').sort((a, b) => a.x - b.x || a.z - b.z)[0];
  assert.ok(home, `no pack of level ${lvl} in ${land}`);
  Object.assign(h, { x: home.x + 25, z: home.z, y: W.surfaceAt(home.x + 25, home.z) + 0.05 });
  const bot = new AutoBattle(sim), gaps = [];
  let falls = 0, lastKill = 0, low = 0, minHp = 1, kills = 0;
  const drop0 = L.drop.bind(L), tell0 = sim.tell.bind(sim);
  L.drop = m => (gaps.push((sim.tick - lastKill) * TICK), (lastKill = sim.tick), kills++, drop0(m));
  sim.tell = (kind, data) => (kind === 'died' && falls++, tell0(kind, data));
  const minute = Math.round(60 / TICK);
  for (let n = 1; n <= mins * minute; n++) {
    const keys = bot.take(); // (through the wire's words, as online: protocol.js)
    sim.step(readInput(packInput(bot.n, keys)).inp);
    minHp = Math.min(minHp, h.dead ? 0 : h.hp / L.hpMax);
    if (hand && L.bag.length) {
      for (let i = L.bag.length - 1; i >= 0; i--) if (!L.worn[L.bag[i].slot] || itemWorth(L.bag[i]) > itemWorth(L.worn[L.bag[i].slot])) L.act({ do: 'wear', i });
      L.bag.length = 0;
    }
    if (n % minute === 0) (low += minHp < 0.5 ? 1 : 0), (minHp = 1);
  }
  const m = bot.report().m, all = Object.values(m).reduce((a, b) => a + b, 0);
  gaps.sort((a, b) => a - b);
  return { fight: m.fight / all, perMin: kills / mins, gap: gaps[gaps.length >> 1] ?? Infinity, low, falls, lvl: h.lvl };
}

// (a geared heroine's hunt in three lands of three tiers: what she wears is what run B of the analysis wore there)
const HUNTS = [['meadows', 12, { tier: 3, lv: 10 }], ['woods', 26, { tier: 3, lv: 30 }], ['swamps', 36, { tier: 4, lv: 50 }]];
for (const [land, lvl, gear] of HUNTS)
  test(`the hunt's pace in ${land} at level ${lvl}, dressed in what she found: she fights a third of her clock, a kill every few seconds, and does not fall`, () => {
    const r = hunt(land, lvl, 12, gear);
    console.log(`    ${land}: fights ${(r.fight * 100).toFixed(0)} %, ${r.perMin.toFixed(1)} kills a minute, ${r.gap.toFixed(1)} s between two (the median), ${r.low} of 12 minutes under half health, ${r.falls} falls`);
    assert.ok(r.fight >= 0.35, `she fights ${(r.fight * 100).toFixed(0)} % of her clock`);
    assert.ok(r.perMin >= 8, `${r.perMin.toFixed(1)} kills a minute`);
    assert.ok(r.gap <= 6, `${r.gap.toFixed(1)} s between two kills (the median)`);
    assert.equal(r.falls, 0, 'dressed, she fell');
  });

// (the owner's aim is «bare, she falls» — not reached yet: the auto-battle backs off and rests under BOT.flee, so a bare
// heroine spends most of her minutes under half health and stands; a creature's burst, or a price for backing off, is the
// next step: PLAN.md «wave 1». What holds now is held here.)
test('the danger: in the same field a bare heroine spends most of her minutes under half health, one dressed in what she found there sweats and stands', () => {
  const bare = hunt('woods', 28, 12, null, false), dressed = hunt('woods', 28, 12, { tier: 4, lv: 30 });
  console.log(`    bare: ${bare.falls} falls, ${bare.low} of 12 minutes under half health; dressed: ${dressed.falls} falls, ${dressed.low} minutes`);
  assert.ok(bare.falls >= 1 || bare.low >= 8, `bare, ${bare.low} of 12 minutes under half health and no fall: nothing hurts her`);
  assert.equal(dressed.falls, 0, 'dressed, she fell');
  assert.ok(dressed.low >= 1, 'dressed, her health was never under half: nothing can hurt her');
  assert.ok(dressed.low <= 6, `dressed, ${dressed.low} of 12 minutes under half health`);
});

run();
