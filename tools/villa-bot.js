// The villas measured by the bot that plays (tools/lib/pace-bot.js): an archer of a villa's level stands on its grounds
// and fights its crowd, and the same archer roams the land by the same rules with the villas left out; the report is
// the kills a minute, the experience an hour, the deaths, what she did with her time. Deterministic.
//   node tools/villa-bot.js [--min 20] [--class archer] [--villa <n>] [--inside] [--json <file>]
// (--inside: the ground floor's packs too, twice as strong. ~10 s of the machine for 20 minutes of the game.)
import fs from 'node:fs';
import { buildIsland } from '../shared/island.js';
import { ISLE } from '../shared/config/island.js';
import { Sim } from '../shared/sim.js';
import { setClass } from '../shared/classes.js';
import { setLevel } from '../shared/progress.js';
import { need } from '../shared/progress.js';
import { Bot } from './lib/pace-bot.js';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true;
};
const mins = +arg('min', 20), cls = arg('class', 'archer'), one = arg('villa', null), inside = !!arg('inside', false), json = arg('json', null);
const W = buildIsland(ISLE.seed), out = [];

/** An archer of a level at a place, her level counting, no task; plays `mins`; what she earned. */
function run(lvl, at, only) {
  const sim = new Sim(W);
  sim.levels = true;
  setClass(sim, cls);
  setLevel(sim, lvl);
  Object.assign(sim.hero, { x: at.x, z: at.z, y: W.groundAt(at.x, at.z), inCar: false });
  sim.hero.hp = sim.loot.hpMax;
  const xp0 = total(sim), bot = new Bot(sim, { only, rooms: inside });
  bot.play(5 * 60);
  const at5 = total(sim) - xp0; // (the first five minutes: before she outgrows the place)
  bot.play(mins * 60);
  const R = bot.report(), kills = Object.values(R.kills).reduce((a, n) => a + n, 0);
  return { lvl, to: sim.hero.lvl, xp5: at5 * 12, kills, perMin: kills / mins, xpH: ((total(sim) - xp0) / mins) * 60, deaths: R.deaths, t: Object.fromEntries(Object.entries(R.t).map(([k, s]) => [k, Math.round((100 * s) / R.secs)])) };
}
// all the experience she has had: her levels' and what she has of the next
function total(sim) {
  let x = sim.hero.xp;
  for (let l = 1; l < sim.hero.lvl; l++) x += need(l);
  return x;
}
const line = (name, r) => console.log(`  ${name.padEnd(9)} ${String(r.kills).padStart(4)} kills (${r.perMin.toFixed(1)} a min), ${Math.round(r.xpH).toLocaleString('en')} XP an hour (the first 5 min: ${Math.round(r.xp5).toLocaleString("en")} an hour), level ${r.lvl} → ${r.to}, deaths ${r.deaths}; time: ${Object.entries(r.t).filter(([, v]) => v).map(([k, v]) => `${k} ${v} %`).join(', ')}`);

W.villas.forEach((v, n) => {
  if (one !== null && +one !== n + 1) return;
  const mine = p => p.layer === 'villa' && p.villa === n && (inside || p.y === undefined), lvl = v.lv - 2;
  console.log(`${v.key} «${v.name}» (${v.land}, its crowd of level ${v.lv}), an archer of level ${lvl}, ${mins} min:`);
  const here = run(lvl, v.gate, mine), roam = run(lvl, v.gate, p => p.layer !== 'villa');
  line('the villa', here);
  line('roaming', roam);
  console.log(`  the villa gives ×${(here.xpH / roam.xpH).toFixed(2)} the experience of roaming`);
  out.push({ villa: v.key, lv: v.lv, here, roam });
});
if (json) fs.writeFileSync(json, JSON.stringify(out));
