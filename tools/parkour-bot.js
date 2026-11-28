// The obstacle course by Город Надежды, run by a bot (tools/lib/parkour-bot.js) that presses the keys a player would:
//   node tools/parkour-bot.js [--log]
// The report: whether it reached the end, the seconds of each stage, how many vaults, mantles, hangs, leaps and
// landing rolls it made. Deterministic: the same island gives the same numbers.
import './lib/parkour-on.js'; // (first: the island is built with its course)
import { buildIsland } from '../shared/island.js';
import { Sim } from '../shared/sim.js';
import { runCourse } from './lib/parkour-bot.js';

const W = buildIsland();
if (!W.course) throw new Error('the island has no course');
const sim = new Sim(W);
sim.life = Infinity;
sim.monsters.packs = []; // (nobody about: the course alone)
const R = runCourse(sim, { log: process.argv.includes('--log') ? s => console.log(s) : undefined });
console.log(`\nThe course at ${W.course.x}, ${W.course.z} (its floor ${W.course.y} m): ${R.done ? 'run to its end' : `STOPPED at «${R.at}»`} in ${R.secs.toFixed(1)} s`);
console.log('  stages, s: ' + Object.entries(R.stages).map(([k, s]) => `${k} ${s}`).join(', '));
console.log(`  vaults ${R.vaults}, mantles ${R.mantles}, hangs ${R.hangs}, leaps ${R.leaps}, landing rolls ${R.rolls}, shimmied ${R.shimmy.toFixed(2)} m, highest ${R.top.toFixed(2)} m over the floor`);
process.exit(R.done ? 0 : 1);
