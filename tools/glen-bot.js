// The glens measured by the bot that plays (tools/lib/pace-bot.js): an archer of a glen's own level comes in at its
// end by the road and runs its bed, fighting each group as she comes to it, to its other end: a run through. The
// report: its groups and kills, the seconds from one fight's end to the next one's beginning, the kills a minute, her
// lowest health, the deaths; then the same archer stays in the glen for `--min` minutes (its groups come back) and
// one roams the land with the glens left out: the experience an hour of each. Deterministic.
//   node tools/glen-bot.js [--min 10] [--class archer] [--glen <n>] [--lvl <her level>] [--json <file>]
import fs from 'node:fs';
import { buildIsland } from '../shared/island.js';
import { ISLE } from '../shared/config/island.js';
import { Sim } from '../shared/sim.js';
import { TICK } from '../shared/config/core.js';
import { setClass } from '../shared/classes.js';
import { setLevel, need } from '../shared/progress.js';
import { Bot } from './lib/pace-bot.js';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true;
};
const mins = +arg('min', 10), cls = arg('class', 'archer'), one = arg('glen', null), lvlArg = arg('lvl', null), json = arg('json', null);
const W = buildIsland(ISLE.seed), out = [];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** The bot of a run through a glen: the next group along its bed that stands, her way the bed's own line. */
class Runner extends Bot {
  constructor(sim, glen, n) {
    super(sim, { only: p => p.layer === 'glen' && p.glen === n });
    this.glen = glen;
    // (from its end by the road to the other)
    this.line = flat(glen.line[0], glen.entry) < 1 ? glen.line : glen.line.slice().reverse();
    this.order = sim.monsters.packs.filter(p => p.layer === 'glen' && p.glen === n).sort((a, b) => this.along(a) - this.along(b));
    this.done = false;
  }
  along(p) {
    let best = 0;
    this.line.forEach((q, i) => (flat(q, p) < flat(this.line[best], p) ? (best = i) : 0));
    return best;
  }
  pick() {
    const next = this.order.find(p => p.wait <= 0 && p.members.some(m => !m.dead && !m.gone));
    if (!next) this.done = true;
    return next || null;
  }
  toward(goal, near, run) {
    if (!this.way && this.glen) {
      const a = this.along(this.sim.hero), b = this.along(goal), way = a <= b ? this.line.slice(a, b + 1) : this.line.slice(b, a + 1).reverse();
      this.way = [...way.map(q => ({ x: q.x, z: q.z })), { x: goal.x, z: goal.z }];
      this.at = 0;
      this.check = { x: this.sim.hero.x, z: this.sim.hero.z, t: this.n };
    }
    super.toward(goal, near, run);
  }
}
const begin = (lvl, at) => {
  const sim = new Sim(W);
  sim.levels = true;
  setClass(sim, cls);
  setLevel(sim, lvl);
  Object.assign(sim.hero, { x: at.x, z: at.z, y: W.groundAt(at.x, at.z), inCar: false });
  sim.hero.hp = sim.loot.hpMax;
  return sim;
};
const total = sim => {
  let x = sim.hero.xp;
  for (let l = 1; l < sim.hero.lvl; l++) x += need(l);
  return x;
};
const killsOf = R => Object.values(R.kills).reduce((a, n) => a + n, 0);
const median = a => (a.length ? a.slice().sort((p, q) => p - q)[a.length >> 1] : 0);

W.glens.forEach((g, n) => {
  if (one !== null && +one !== n + 1) return;
  const lvl = lvlArg ? +lvlArg : g.lv[0];
  // ---- a run through
  const sim = begin(lvl, g.entry), bot = new Runner(sim, g, n), gaps = [], creatures = bot.order.reduce((a, p) => a + p.members.length, 0);
  let low = 1, was = 'go', ended = 0, first = -1, last = 0, fights = 0;
  for (let s = 0; s < 900 && !bot.done; s += 0.25) {
    bot.play(bot.secs + 0.25);
    low = Math.min(low, sim.hero.hp / sim.loot.hpMax);
    if (bot.mode === 'fight' && was !== 'fight') {
      if (first < 0) first = bot.secs;
      else gaps.push(bot.secs - ended);
      fights++;
    }
    if (bot.mode !== 'fight' && was === 'fight') (ended = bot.secs), (last = bot.secs);
    was = bot.mode;
  }
  const R = bot.report(), kills = killsOf(R), took = Math.max(1, last - Math.max(0, first));
  const run = { lvl, groups: bot.order.length, creatures, kills, fights, secs: +took.toFixed(1), gap: +median(gaps).toFixed(1), gapMax: +Math.max(0, ...gaps).toFixed(1), perMin: +((kills / took) * 60).toFixed(1), low: Math.round(low * 100), deaths: R.deaths, done: bot.done };
  console.log(`${g.key} «${g.name}» (${Math.round(g.len)} m, levels ${g.lv.join('–')}; ${run.groups} groups, ${creatures} creatures), an archer of level ${lvl} runs it through:`);
  console.log(`  ${kills} kills in ${run.secs} s (${run.perMin} a minute) over ${fights} fights; between two fights ${run.gap} s (the longest ${run.gapMax}); her lowest health ${run.low} %; deaths ${R.deaths}${bot.done ? '' : '; NOT FINISHED in 15 min'}`);
  // ---- staying in it, and roaming without the glens
  const stay = (only) => {
    const s2 = begin(lvl, g.entry), x0 = total(s2), b = new Bot(s2, { only });
    b.play(mins * 60);
    const r = b.report();
    return { kills: killsOf(r), perMin: +(killsOf(r) / mins).toFixed(1), xpH: Math.round(((total(s2) - x0) / mins) * 60), deaths: r.deaths, to: s2.hero.lvl, t: Object.fromEntries(Object.entries(r.t).map(([k, v]) => [k, Math.round((100 * v) / r.secs)])) };
  };
  const here = stay(p => p.layer === 'glen' && p.glen === n), roam = stay(p => p.layer !== 'glen' && p.layer !== 'villa' && p.layer !== 'nook');
  const line = (name, r) => console.log(`  ${name.padEnd(9)} ${mins} min: ${r.kills} kills (${r.perMin} a min), ${r.xpH.toLocaleString('en')} XP an hour, level ${lvl} → ${r.to}, deaths ${r.deaths}; fighting ${r.t.fight} %, going ${r.t.go} %, waiting ${r.t.wait} %`);
  line('the glen', here);
  line('roaming', roam);
  console.log(`  the glen gives ×${(here.xpH / Math.max(1, roam.xpH)).toFixed(2)} the experience of roaming`);
  out.push({ glen: g.key, lv: g.lv, run, here, roam });
});
void TICK;
if (json) fs.writeFileSync(json, JSON.stringify(out));
