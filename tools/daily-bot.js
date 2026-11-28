// The daily bosses measured (config/daily.js DAILY.bosses: are they as hard as they are worth?): the pace bot
// (tools/lib/pace-bot.js: the archer, as a player plays her) fights each boss again and again, at the boss's least
// level with gear of its least strength times 1, 1.5 and 2, each time with another luck (the creatures' and her
// things' streams seeded anew), and the table says how often she won and how long it took.
//   node tools/daily-bot.js [--boss <key>] [--tries <n>] [--json <file>]
// The aim (the road map's proof): the easiest ~90 % at its threshold, the hardest ~30 %; the harder the boss, the more
// its points over its risk. Deterministic: the same numbers give the same table.
import fs from 'node:fs';
import { buildIsland } from '../shared/island.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { setClass } from '../shared/classes.js';
import { setLevel } from '../shared/progress.js';
import { rng } from '../shared/noise.js';
import { SLOTS } from '../shared/config/bestiary.js';
import { DAILY } from '../shared/config/daily.js';
import { gearOf } from '../shared/daily.js';
import { Bot } from './lib/pace-bot.js';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : process.argv[i + 1];
};
const W = buildIsland(), S = W.dailyStone, TRIES = +arg('tries', 4), ONLY = arg('boss', null), GEAR = [1, 1.5, 2];

/** A fight: her at the boss's level, her gear `gear` strong, the luck `seed`. @returns {{won:boolean, secs:number, fell:boolean}} */
export function fight(B, gear, seed) {
  const sim = new Sim(W);
  sim.levels = true;
  setClass(sim, 'archer');
  setLevel(sim, B.lv);
  const per = gear / SLOTS.length;
  sim.loot.worn = SLOTS.map((Q, slot) => ({ slot, tier: 3, lv: B.lv, v: +(per * Q.v[5]).toFixed(4) + 0.0001, af: [] }));
  sim.loot.sum();
  Object.assign(sim.hero, { x: S.x + Math.sin(S.yaw) * 2, z: S.z + Math.cos(S.yaw) * 2, y: S.y, hp: sim.loot.hpMax, mp: sim.loot.mpMax, safe: 0 });
  sim.monsters.random = rng(seed * 7919 + 1);
  sim.loot.random = rng(seed * 104729 + 3);
  sim.daily.day = 1;
  sim.step({ ...NO_INPUT, daily: B.key });
  if (!sim.daily.fight) throw new Error(`${B.key}: the fight did not begin (gear ${gearOf(sim.loot.worn).toFixed(2)})`);
  sim.hero.safe = 0;
  const bot = new Bot(sim, { only: () => false }), ar = W.dailyArenas[sim.daily.slot], half = DAILY.arena.side / 2 - 0.6;
  bot.ways.ask = (x, z) => Math.abs(x - ar.x) < half && Math.abs(z - ar.z) < half; // (her ways are found on the land: in the arena, its floor is all there is)
  const t0 = bot.secs;
  for (let s = 0; s < DAILY.lasts + 2 && sim.daily.fight && sim.daily.fight.won < 0; s += 1) bot.play(bot.secs + 1);
  const F = sim.daily.fight; // (won: the fight stands won; in the game's test, DAILY.test, her record is not written)
  return { won: !!(F && F.won >= 0), secs: Math.round(bot.secs - t0), fell: bot.deaths > 0 };
}

const rows = [];
for (const B of DAILY.bosses) {
  if (ONLY && B.key !== ONLY) continue;
  for (const k of GEAR) {
    const runs = Array.from({ length: TRIES }, (_, i) => fight(B, B.gear * k, i + 1));
    const won = runs.filter(r => r.won), share = won.length / runs.length;
    rows.push({ boss: B.key, gear: +(B.gear * k).toFixed(2), share, secs: won.length ? Math.round(won.reduce((a, r) => a + r.secs, 0) / won.length) : null, points: B.points });
    console.log(`${B.name.padEnd(18)} lv ${B.lv}  gear ${(B.gear * k).toFixed(2).padStart(5)}  won ${String(won.length).padStart(2)}/${runs.length}  ${won.length ? `in ${rows.at(-1).secs} s` : ''}  ${B.points} pts → ${(share * B.points).toFixed(2)} a try`);
  }
}
if (arg('json', null)) fs.writeFileSync(arg('json'), JSON.stringify(rows, null, 1));
