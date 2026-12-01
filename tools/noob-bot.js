// The trainee island played from the landing to the ship by a bot, keys only:  node tools/noob-bot.js [class]
// Prints the minutes each lesson took (the plan: 10 to 20 minutes in all). The bot: tools/lib/noob-bot.js.
import { buildNoob } from '../shared/noob-island.js';
import { Sim } from '../shared/sim.js';
import { setClass } from '../shared/classes.js';
import { NoobBot, minutesOf } from './lib/noob-bot.js';

const cls = process.argv[2] || 'archer', sim = new Sim(buildNoob());
sim.levels = true;
sim.drops.on = true;
setClass(sim, cls);
const bot = new NoobBot(sim, { log: s => console.log('  ' + s) }).play(40 * 60);
console.log(`\n${cls}: ${bot.sailed ? 'the ship sailed' : 'NOT DONE: on «' + (sim.noob.now || {}).id + '»'} after ${(bot.secs / 60).toFixed(1)} min, level ${sim.hero.lvl}, falls ${bot.deaths}`);
for (const r of minutesOf(bot)) console.log(`  ${r.id.padEnd(8)} ${r.min.toFixed(1).padStart(5)} min   (at ${r.at.toFixed(1)})`);
