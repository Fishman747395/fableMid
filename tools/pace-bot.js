// The pace of the first zone, measured by a bot that plays it (tools/lib/pace-bot.js): a new heroine on the island,
// as the page's game alone begins her (her level counts, her tasks are given), plays the route by the Sim's inputs:
// to the elder of Hope, the talk, the wolves, the orcs, and on; the report is the minutes of game to each level, the
// tasks, the deaths, what she did with her time. Deterministic: the same island and options give the same numbers.
//   node tools/pace-bot.js [--class archer|blade] [--hours 3] [--to 21] [--log] [--json <file>] [--every <land>=<m>] [--seed <n>]
// (--every: the first zone's packs of a land a square of so many m instead of ISLE.packs.zone.lands': another density;
// --seed: another island of the generator than the game's, ISLE.seed: how much of a number is the island's luck)
// (The players' class is the archer: config/classes.js OPEN. ~1 minute of the machine for an hour of the game.)
import fs from 'node:fs';
import { buildIsland } from '../shared/island.js';
import { ISLE } from '../shared/config/island.js';
import { Sim } from '../shared/sim.js';
import { setClass } from '../shared/classes.js';
import { need } from '../shared/progress.js';
import { Bot } from './lib/pace-bot.js';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true;
};
const cls = arg('class', 'archer'), hours = +arg('hours', 3), to = +arg('to', 21), json = arg('json', null);

/** A new heroine of a class, as the page begins her alone: on the island, her level counting, her tasks given. */
export function newcomer(W, cls) {
  const sim = new Sim(W);
  sim.levels = true;
  setClass(sim, cls);
  sim.quests.begin();
  return sim;
}

for (const e of String(arg('every', '')).split(',').filter(Boolean)) ISLE.packs.zone.lands[e.split('=')[0]] = +e.split('=')[1];
const t0 = performance.now();
const W = buildIsland(+arg('seed', ISLE.seed));
const sim = newcomer(W, cls);
const bot = new Bot(sim, { log: arg('log', false) ? s => console.log(s) : undefined });
bot.play(hours * 3600, to);
const R = bot.report(), min = s => (s === undefined ? '—' : (s / 60).toFixed(1));

console.log(`\nThe first zone of island ${W.seed} (${W.packs.filter(p => p.layer).length} packs of its own, squares of ${Object.entries(ISLE.packs.zone.lands).map(([k, m]) => `${k} ${m}`).join(', ')} m), played by the bot as a ${cls} (${(R.secs / 60).toFixed(0)} min of game, ${((performance.now() - t0) / 1000).toFixed(0)} s of the machine)`);
console.log(`  tasks: the elder ${min(R.quests.hope)} min, 15 wolves ${min(R.quests.wolves)} min, 50 orcs ${min(R.quests.orcs)} min`);
console.log('  level:  ' + [2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 20, 21].map(l => `${l}: ${min(R.levels[l])}`).join('  '));
console.log(`  reached level ${R.lvl} (${Math.round((sim.hero.xp / Math.max(1, need(R.lvl))) * 100)} % of the next), deaths ${R.deaths}, ran ${(R.run / 1000).toFixed(1)} km`);
console.log(`  kills: ${Object.entries(R.kills).map(([k, n]) => `${k} ${n}`).join(', ')} (${Object.values(R.kills).reduce((a, n) => a + n, 0)} in all)`);
const gaps = R.peaks.map((s, i) => s - (i ? R.peaks[i - 1] : 0)).concat(R.secs - (R.peaks.at(-1) || 0)); // (from the start to the first, between two, from the last to the end)
console.log(`  elites (the peaks): ${R.peaks.length}, one every ${min(R.secs / Math.max(1, R.peaks.length))} min, the longest wait ${min(Math.max(...gaps))} min`);
console.log(`  time: ${Object.entries(R.t).map(([k, s]) => `${k} ${((100 * s) / R.secs).toFixed(0)} %`).join(', ')}`);
if (json) fs.writeFileSync(json, JSON.stringify({ cls, ...R }));
