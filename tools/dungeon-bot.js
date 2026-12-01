// A dungeon measured by the bot that plays (tools/lib/pace-bot.js): an archer of a level walks in at its door and
// fights its packs as they come, for so many minutes; the report is the kills a minute, the experience an hour, the
// deaths, how far in she got. (Not a clearing of the whole dungeon: it is 800 m across, hours of play.) Deterministic.
//   node tools/dungeon-bot.js [--dungeon 0] [--lvl its first] [--min 15] [--class archer]   (the field against a dungeon: tools/dungeon-pay.js)
import { buildDeep } from '../shared/deep-map.js';
import { Sim } from '../shared/sim.js';
import { setClass } from '../shared/classes.js';
import { setLevel, need } from '../shared/progress.js';
import { Bot } from './lib/pace-bot.js';
import { isFree } from '../shared/map.js';
import { HERO } from '../shared/config/core.js';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : process.argv[i + 1];
};
const W = buildDeep(), d = W.dungeons[+arg('dungeon', 0)], lvl = +arg('lvl', d.lv[0]), mins = +arg('min', 15); // (the deep dungeons' map: shared/deep-map.js)
const sim = new Sim(W);
sim.levels = true;
setClass(sim, arg('class', 'archer'));
setLevel(sim, lvl);
Object.assign(sim.hero, { x: d.ent.x, z: d.ent.z, y: d.y, inCar: false });
sim.step({ ...(await import('../shared/sim.js')).NO_INPUT }); // (she is in: its creatures stand)
const den = sim.monsters.dens[d.i];
// the bot's packs are the dungeon's (no warden, no boss: `fits`), the nearest of her level first
class Diver extends Bot {
  pick() {
    const all = this.sim.monsters.packs;
    this.sim.monsters.packs = den.packs;
    const p = super.pick();
    this.sim.monsters.packs = all;
    return p;
  }
}
const total = () => { let x = sim.hero.xp; for (let l = 1; l < sim.hero.lvl; l++) x += need(l); return x; };
const xp0 = total(), bot = new Diver(sim);
// (her ways: the dungeon's floor, which lies past the world's edge, where the bot's own ways know no ground)
bot.ways.ask = (x, z) => d.isFloor(x, z) && isFree(W, x, z, HERO.r + 0.35, d.y);
bot.play(mins * 60);
const R = bot.report(), kills = Object.values(R.kills).reduce((a, n) => a + n, 0), far = Math.hypot(sim.hero.x - d.ent.x, sim.hero.z - d.ent.z);
console.log(`${d.name} (levels ${d.lv.join('–')}; ${den.packs.length} packs, ${den.packs.reduce((a, p) => a + p.size, 0)} creatures), an archer of level ${lvl}, ${mins} min:`);
console.log(`  ${kills} kills (${(kills / mins).toFixed(1)} a min), ${Math.round(((total() - xp0) / mins) * 60).toLocaleString('en')} XP an hour, level ${lvl} → ${sim.hero.lvl}, deaths ${R.deaths}, ${Math.round(far)} m from the door at the end`);
console.log(`  time: ${Object.entries(R.t).filter(([, s]) => s > 0).map(([k, s]) => `${k} ${Math.round((100 * s) / R.secs)} %`).join(', ')}; kills: ${Object.entries(R.kills).map(([k, n]) => `${k} ${n}`).join(', ')}`);
