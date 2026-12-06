// ANALYSIS ONLY: seconds from a new sitting to the first kill (shortcoming 7 of ANALYSIS.md), the game alone,
// headless, by the auto-battle's keys through the wire's words. A heroine of a far land's level, in blue things of
// that level, whose record says the town she left in (`at`: shared/waystones.js) sits down and hunts; and the same
// record with no place (as every record was before: the quay).   node tools/analysis/first-kill.mjs [most seconds: 900]
// Deterministic: the island's seed, the Sim's own streams.
import { TICK } from '../../shared/config/core.js';
import { ISLE } from '../../shared/config/island.js';
import { SLOTS } from '../../shared/config/bestiary.js';
import { buildIsland } from '../../shared/island.js';
import { Sim } from '../../shared/sim.js';
import { setClass } from '../../shared/classes.js';
import { setLevel } from '../../shared/progress.js';
import { packInput, readInput } from '../../shared/protocol.js';
import { AutoBattle } from '../../shared/autobattle.js';
import { saveOf, loadSave } from '../../shared/save.js';
import { levelShare } from '../../shared/loot.js';

const MOST = +(process.argv[2] || 900), W = buildIsland(ISLE.seed);
// the far towns and the level she is of there (the middle of the land's band: tools/analysis/out, ANALYSIS.md item 7)
const TOWNS = [['sands', 22], ['cove', 22], ['steppe', 35], ['refuge', 38], ['bastion', 40], ['winter', 48], ['west', 62]];
function sitting(lvl, at) {
  const made = new Sim(W);
  made.levels = true;
  setClass(made, 'archer');
  setLevel(made, lvl);
  made.loot.worn = SLOTS.map((s, slot) => ({ slot, tier: 3, lv: lvl, v: +(s.v[3] * levelShare(3, lvl)).toFixed(2), af: [] }));
  Object.assign(made.quests, { i: 3, got: 0 }); // (her main tasks done: nothing sends her back to the elder)
  const rec = { ...JSON.parse(JSON.stringify(saveOf(made))), at, found: [] };
  if (!at) delete rec.at;
  const sim = new Sim(W);
  sim.levels = true;
  sim.drops.on = sim.roadEvents.on = true;
  if (!loadSave(sim, rec)) throw new Error('the record was refused');
  sim.quests.begin();
  const bot = new AutoBattle(sim), from = { x: sim.hero.x, z: sim.hero.z };
  while (bot.n * TICK < MOST) {
    sim.step(readInput(packInput(bot.n + 1, bot.take())).inp);
    if (bot.kills > 0) return { s: bot.n * TICK, from };
  }
  return { s: Infinity, from };
}
console.log('town        level   s to the first kill: from the town kept   from the quay (no place kept)');
for (const [key, lvl] of TOWNS) {
  const s = W.sites.find(q => q.key === key), a = sitting(lvl, key), b = sitting(lvl, '');
  const near = Math.hypot(a.from.x - s.x, a.from.z - s.z) < 60 ? '' : ' (NOT there: ' + Math.round(a.from.x) + ', ' + Math.round(a.from.z) + ')';
  console.log(s.name.padEnd(20), String(lvl).padStart(3), String(Number.isFinite(a.s) ? a.s.toFixed(0) : `> ${MOST}`).padStart(22) + near, String(Number.isFinite(b.s) ? b.s.toFixed(0) : `> ${MOST}`).padStart(24));
}
