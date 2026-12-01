// What a dungeon pays against the open field (the owner's rule: dungeons pay more and are harder; config/dungeon.js
// DEN.pay, config/deep.js, config/mine.js):  node tools/dungeon-pay.js [--min 12] [--only mine|bobr]
// The same bot (tools/lib/pace-bot.js: the keys only; it hunts the pack worth the most, rests, flees, rises where the
// game puts it) plays the same minutes at the same level with the same weapon: in the big island's open field, started
// among the packs of her level; and in a dungeon at its first level, hunting its packs (the mine; Казематы крепости).
// Each run prints the experience a minute, kills, falls, how often her health ran under a third, the things dropped
// and the share of them blue or better. Then the runs that clear: the mine's bot (tools/lib/mine-bot.js) and the deep
// bot through Казематы крепости's first seal (tools/lib/deep-bot.js), three levels over each one's first.
// No luck and no clock: the same maps give the same runs.
import { buildIsland } from '../shared/island.js';
import { buildMine } from '../shared/mine-map.js';
import { buildDeep } from '../shared/deep-map.js';
import { Sim, NO_INPUT } from '../shared/sim.js';
import { setClass } from '../shared/classes.js';
import { setLevel, need } from '../shared/progress.js';
import { isFree } from '../shared/map.js';
import { rng } from '../shared/noise.js';
import { HERO } from '../shared/config/core.js';
import { MINE } from '../shared/config/mine.js';
import { DEEP } from '../shared/config/deep.js';
import { Bot } from './lib/pace-bot.js';
import { MineBot } from './lib/mine-bot.js';
import { DeepBot } from './lib/deep-bot.js';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? dflt : process.argv[i + 1];
};
const MIN = +arg('min', 12), ONLY = arg('only', '');
const total = h => {
  let x = h.xp;
  for (let l = 1; l < h.lvl; l++) x += need(l);
  return x;
};

/** A heroine of a level, an archer with a bow of a colour of her level, alone, the page's rules. */
function heroine(W, lvl, tier, at) {
  const sim = new Sim(W);
  sim.levels = true;
  sim.drops.on = true;
  setClass(sim, 'archer');
  setLevel(sim, lvl);
  Object.assign(sim.hero, { x: at.x, z: at.z, y: W.floorAt(at.x, at.z, 1e9), yaw: at.yaw || 0, inCar: false });
  sim.step(NO_INPUT);
  sim.loot.take({ ...sim.loot.roll(tier, lvl, rng(91)), slot: 0 });
  sim.hero.hp = sim.loot.hpMax;
  return sim;
}

/** What a run counts besides the bot: her health under a third (each time it goes under), the things dropped by colour. */
function watch(sim, bot) {
  const c = { low: 0, things: [0, 0, 0, 0, 0, 0], kills: 0 }, decide = bot.decide.bind(bot), item = sim.drops.item.bind(sim.drops);
  let was = false;
  bot.decide = () => {
    const low = !sim.hero.dead && sim.hero.hp < sim.loot.hpMax / 3;
    if (low && !was) c.low++;
    was = low;
    decide();
  };
  sim.drops.item = (it, by) => (c.things[it.tier]++, item(it, by));
  return c;
}

/** The pace bot hunting for `MIN` minutes: in the field (its packs), or in a den (its packs alone). */
function hunt(W, lvl, tier, at, den) {
  const sim = heroine(W, lvl, tier, at), xp0 = total(sim.hero), bot = new Bot(sim), c = watch(sim, bot);
  if (den !== undefined) {
    const pick = bot.pick.bind(bot);
    bot.pick = () => {
      const all = sim.monsters.packs, D = sim.monsters.dens[den];
      sim.monsters.packs = D && D.packs ? D.packs : [];
      const p = pick();
      sim.monsters.packs = all;
      return p;
    };
  }
  bot.play(MIN * 60);
  const R = bot.report(), kills = Object.values(R.kills).reduce((a, n) => a + n, 0), things = c.things.reduce((a, n) => a + n, 0);
  return { lvl: `${lvl} → ${sim.hero.lvl}`, xpMin: (total(sim.hero) - xp0) / MIN, killsMin: kills / MIN, falls: R.deaths, low: c.low, things: things / Math.max(1, kills), blue: c.things.slice(3).reduce((a, n) => a + n, 0) / Math.max(1, things) };
}

/** The field's place for a level: by the nearest pack of that level to where the game begins, 40 m off it on free ground. */
function fieldAt(W, lvl) {
  const S = W.start, ps = W.packs.filter(p => !p.dummy && !p.test && p.lv === lvl && !(p.grade >= 2) && p.y === undefined).sort((a, b) => Math.hypot(a.x - S.x, a.z - S.z) - Math.hypot(b.x - S.x, b.z - S.z));
  for (const p of ps)
    for (let k = 0; k < 8; k++) {
      const x = p.x + Math.sin(k) * 40, z = p.z + Math.cos(k) * 40;
      if (isFree(W, x, z, HERO.r, W.groundAt(x, z)) && !(W.waterAt(x, z) > W.groundAt(x, z) - 0.3)) return { x, z, yaw: Math.atan2(p.x - x, p.z - z) };
    }
  throw new Error('no pack of level ' + lvl + ' on the island');
}

const row = (name, r, base) => console.log(`  ${name.padEnd(24)} lv ${r.lvl.padEnd(8)} ${r.xpMin.toFixed(0).padStart(6)} XP/min${base ? ` (×${(r.xpMin / base.xpMin).toFixed(2)})` : '        '}  ${r.killsMin.toFixed(1).padStart(4)} kills/min  falls ${r.falls}  health under a third ${r.low}×  things ${(r.things * 100).toFixed(0)}% of kills, blue+ ${(r.blue * 100).toFixed(0)}%`);

console.log(`The field against a dungeon: an archer, the same bot (tools/lib/pace-bot.js), ${MIN} min each`);
const ISLE = !ONLY || ONLY === 'mine' || ONLY === 'bobr' ? buildIsland() : null;
if (!ONLY || ONLY === 'mine') {
  // the mine at its first level: the trainee island's graduate (its chest's green bow: config/noob.js NOOB.chest)
  const W = buildMine(), L = MINE.lv[0];
  const field = hunt(ISLE, L, 2, fieldAt(ISLE, L)), mine = hunt(W, L, 2, W.start, 0);
  row(`field, level ${L}`, field);
  row(MINE.name, mine, field);
  row(`${MINE.name}, level ${L + 3}`, hunt(W, L + 3, 2, W.start, 0), field);
  const sim = heroine(W, L + 3, 2, W.start), bot = new MineBot(sim).play(25 * 60);
  console.log(`  ${MINE.name}: the mine's bot at level ${L + 3} clears it (the boss, the chest, out): ${bot.out ? 'yes' : 'NO'} in ${(bot.secs / 60).toFixed(1)} min, ${bot.deaths} falls, level ${L + 3} → ${sim.hero.lvl}`);
  const six = heroine(W, L + 1, 2, W.start), b6 = new MineBot(six).play(25 * 60);
  console.log(`  ${MINE.name}: the trainee island's graduate (level ${L + 1}, green bow) clears it: ${b6.out ? 'yes' : 'NO'} in ${(b6.secs / 60).toFixed(1)} min, ${b6.deaths} falls, level ${L + 1} → ${six.hero.lvl}`);
}
if (!ONLY || ONLY === 'bobr') {
  // Казематы крепости at its first level: a heroine of that level with a blue bow of it
  const W = buildDeep(), d = W.dungeons[0], L = DEEP[0].lv[0];
  const field = hunt(ISLE, L, 3, fieldAt(ISLE, L)), dun = hunt(W, L, 3, d.arrive, 0);
  row(`field, level ${L}`, field);
  row(DEEP[0].name, dun, field);
  row(`${DEEP[0].name}, level ${L + 3}`, hunt(W, L + 3, 3, d.arrive, 0), field);
  for (const lvl of [L, L + 3]) {
    const sim = heroine(W, lvl, 3, d.arrive), bot = new DeepBot(sim).play(60 * 60);
    console.log(`  ${DEEP[0].name}: the deep bot at level ${lvl} through its first seal (five wardens): ${bot.through > 0 ? 'yes' : 'NO'} in ${(bot.secs / 60).toFixed(1)} min, ${bot.deaths} falls, level ${lvl} → ${sim.hero.lvl}`);
  }
}
