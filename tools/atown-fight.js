// The abandoned town's danger, measured (shared/atown.js; numbers config/atown.js): a heroine of the land's own level,
// dressed in six blue things of her level, goes up the main street from the Tract by keys only, as the pace-bot
// fights (shared/bot-player.js: her spells, her roll out of a trick): she fells the street's packs and whatever comes
// at her, rests, then fights the boss by the fountain. It says the seconds and her lowest health of each fight.
// Hard but winnable is the aim. Seeded: the same fights, the same numbers.
//   node tools/atown-fight.js [--class archer] [--lvl <her level>] [--tier 3] [--rest 20]
import { buildIsland } from '../shared/island.js';
import { ISLE } from '../shared/config/island.js';
import { TICK } from '../shared/config/core.js';
import { BOT } from '../shared/config/bot.js';
import { SPECIES } from '../shared/config/bestiary.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { Player } from '../shared/bot-player.js';
import { setClass } from '../shared/classes.js';
import { setLevel } from '../shared/progress.js';
import { levelsOf } from '../shared/island-packs.js';
import { toMap, toFrame, isBoss } from '../shared/atown.js';
import { dress } from './lib/boss-duel.js';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : process.argv[i + 1];
};
const W = buildIsland(ISLE.seed), T = W.atown, G = W.island, n = G.g.n, cell = v => Math.max(0, Math.min(n - 1, Math.round((v + G.g.half) / G.g.cell)));
const land = G.land[cell(T.x) + cell(T.z) * n], base = levelsOf(W, G)(land, T.x, T.z, SPECIES[W.packs.find(p => p.layer === 'atown').kind].tier);
const cls = arg('class', 'archer'), lvl = +arg('lvl', base), tier = +arg('tier', 3), rest = +arg('rest', 20);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const sim = new Sim(W), h = sim.hero;
sim.life = Infinity;
sim.raid.next = Infinity;
sim.levels = true;
sim.drops.on = true;
sim.monsters.packs = sim.monsters.packs.filter(p => p.layer === 'atown');
setClass(sim, cls);
setLevel(sim, lvl);
dress(sim, tier, lvl);
const [sx, sz] = toMap(T, 0, 12);
Object.assign(h, { x: sx, z: sz, y: W.surfaceAt(sx, sz) + 0.05, vx: 0, vy: 0, vz: 0, air: false, inCar: false });
sim.step(NO_INPUT);
const bot = new Player(sim), ONCE = { spell: null, roll: 0, dash: false, jump: false };
const all = () => sim.monsters.packs.flatMap(p => p.members).filter(m => !m.dead && !m.gone);
let falls = 0;
const tell0 = sim.tell.bind(sim);
sim.tell = (kind, data) => (kind === 'died' && falls++, tell0(kind, data));

/** She fights `foes()` (and whatever has her for its foe) till none is left, `most` s at most: {secs, low, kills, fell}. */
function fight(foes, most) {
  let low = 1, k = 0;
  const seen = new Set(), fell0 = falls;
  for (; k < most / TICK && falls === fell0; k++) {
    const at = [...new Set([...foes(), ...all().filter(m => m.foe !== null && flat(m, h) < 30)])];
    if (!at.length) break;
    for (const m of at) seen.add(m);
    if (k % BOT.every === 0) bot.fight(at.sort((a, b) => flat(a, h) - flat(b, h)));
    const inp = bot.inp, len = Math.hypot(inp.mx, inp.mz);
    sim.step(len > 1 ? { ...inp, mx: inp.mx / len, mz: inp.mz / len } : { ...inp });
    bot.inp = { ...bot.inp, ...ONCE }; // (a key of one press is pressed once)
    bot.n++;
    low = Math.min(low, h.dead ? 0 : h.hp / sim.loot.hpMax);
  }
  return { secs: k * TICK, low, kills: [...seen].filter(m => m.hp <= 0).length, fell: falls > fell0 };
}
const say = (name, r) => console.log(`  ${name}: ${r.fell ? 'SHE FELL' : 'won'} in ${r.secs.toFixed(0)} s, ${r.kills} felled, her lowest health ${Math.round(r.low * 100)} %`);

console.log(`The abandoned town (${T.at} m along the Tract; the land's level ${base}): ${cls} of level ${lvl} in six things of tier ${tier}, ${Math.round(sim.loot.hpMax)} health`);
// (the main street from the Tract through the square to its end: the packs that stand in it, and whatever comes out of the houses at her)
const along = sim.monsters.packs.filter(p => !p.grade && p.house === undefined && Math.abs(toFrame(T, p.x, p.z)[0]) < 22).sort((a, b) => toFrame(T, a.x, a.z)[1] - toFrame(T, b.x, b.z)[1]);
const boss = () => all().filter(m => isBoss(W, m)), one = along[0].members;
const plain = one.find(m => !m.grade), lead = one.find(m => m.grade);
console.log(`  a creature of the town: ${plain.kind} of level ${plain.lv}, ${plain.max} health, ${plain.dmg.toFixed(0)} a blow; a seasoned one ${lead.max} health, ${lead.dmg.toFixed(0)} a blow; the boss ${boss()[0].max} health, ${boss()[0].dmg.toFixed(0)} a blow`);
const r1 = { secs: 0, low: 1, kills: 0, fell: false };
for (const p of along) {
  const r = fight(() => p.members.filter(m => !m.dead && !m.gone), 240);
  (r1.secs += r.secs), (r1.low = Math.min(r1.low, r.low)), (r1.kills += r.kills), (r1.fell = r1.fell || r.fell);
  if (process.argv.includes('--each')) say(`    a pack of ${p.kind} ${p.house === undefined ? 'in the street' : 'in house ' + p.house} at ${toFrame(T, p.x, p.z).map(Math.round).join(', ')}`, r);
  if (r.fell) break;
}
say(`the main street (its ${along.length} packs, and what came out of the houses at her)`, r1);
for (let t = 0; t < rest; t += TICK) sim.step(NO_INPUT); // (she rests: her health comes back as it does)
console.log(`  after ${rest} s of rest her health is ${Math.round((h.hp / sim.loot.hpMax) * 100)} %`);
const r2 = boss().length ? fight(boss, 420) : { secs: 0 };
if (r2.secs) say('the boss', r2);
else console.log('  the boss came at her from the square and fell among the street\'s packs: its fight is in the numbers above');
console.log(`  in all ${(r1.secs + r2.secs + rest).toFixed(0)} s, ${falls} falls`);
