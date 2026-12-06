// The auto-battle's hand on her bag and at the smith (shared/autobattle.js; numbers: AUTOBATTLE.bag, .forge). Left to
// itself the auto-battle never opened the bag: it was full within the hour and nothing she found was ever worn or used.
// Now, when she has picked a thing up, it asks what a hand would, through the same word of her keys (Input.bag →
// loot.js act; online it goes to the room with her keys):
//   - a thing of her bag better than what she wears in its slot (loot.js itemDiff, the rule a pick-up wears by): worn;
//   - the things under the colour the player chose («разобрать всё ниже»; none locked, none she wears): into cubes;
//   - a bag all but full: the weakest things too, whatever their colour, so that there is room for the next;
// and with cubes for a try and a smith near, she walks to him and tries the things she wears.
// It plays no luck and reads no clock: the same game gives the same askings. Not on the trainee island (its bag
// lesson is a hand's).
import { NO_INPUT } from './sim.js';
import { TICK } from './config/core.js';
import { DROPS } from './config/bestiary.js';
import { AUTOBATTLE as B } from './config/autobattle.js';
import { ENCHANT } from './config/enchant.js';
import { SMITH_KEYS } from './config/quests.js';
import { itemDiff, itemWorth } from './loot.js';
import { tryOf } from './enchant.js';
import { npcAt } from './quest-places.js';

const steps = s => Math.round(s / TICK);

/**
 * What a careful hand would ask of her bag now, or null (it is in order). @param {import('./sim.js').Sim} sim
 * @param {number} under  the colour (a tier 2..5) under which things are broken; 0: none is
 * @returns {{do:import('./sim.js').BagDo, i:number} | null}
 */
export function bagAsk(sim, under) {
  const L = sim.loot, bag = L.bag;
  let best = -1;
  for (let i = 0; i < bag.length; i++) if (itemDiff(bag[i], L.worn[bag[i].slot]).better > 0 && (best < 0 || itemWorth(bag[i]) > itemWorth(bag[best]))) best = i;
  if (best >= 0) return { do: 'wear', i: best };
  if (!under) return null;
  if (bag.some(it => it.tier < under && !it.lk)) return { do: 'salvageUnder', i: under };
  if (bag.length <= DROPS.bag - B.bag.room) return null;
  let low = -1;
  for (let i = 0; i < bag.length; i++) if (!bag[i].lk && (low < 0 || itemWorth(bag[i]) < itemWorth(bag[low]))) low = i;
  return low < 0 ? null : { do: 'salvage', i: low };
}

/** The try at the anvil worth her cubes now: the least enchanted thing she wears that she has the cubes for; null: none. @param {import('./sim.js').Sim} sim */
export function forgeAsk(sim) {
  const L = sim.loot;
  let best = -1;
  L.worn.forEach((it, i) => {
    const next = it && tryOf(it);
    if (it && next && next.to <= B.forge.to && L.enchant.cubes[it.tier - 1] >= next.cost && (best < 0 || (it.en || 0) < (/** @type {any} */ (L.worn[best]).en || 0))) best = i;
  });
  return best < 0 ? null : /** @type {{do:'enchantWorn', i:number}} */ ({ do: 'enchantWorn', i: best });
}

/** The smith nearest to her within AUTOBATTLE.forge.far m, if a try is worth the walk now ({x, z}), or null. @param {import('./autobattle.js').AutoBattle} bot */
export function smithFor(bot) {
  const sim = bot.sim, h = sim.hero, T = bot.hand;
  if (!sim.drops.on || bot.n < T.forgeAt || !forgeAsk(sim)) return null;
  let best = null, bd = B.forge.far;
  for (const k of SMITH_KEYS) {
    const p = npcAt(sim.world, k), d = p ? Math.hypot(p.x - h.x, p.z - h.z) : Infinity;
    if (p && d < bd) (bd = d), (best = p);
  }
  return best;
}

/** The auto-battle's hand: what it has seen of her pick-ups, when it may ask again. */
export const newHand = () => ({ seen: 0, due: false, wait: 0, forgeAt: 0, counts: { wore: 0, salvaged: 0, tries: 0 } });

/**
 * Her walk to the smith and her stand at his anvil (the activity 'forge'): there, `at` is set and `tidy` asks the
 * tries. @param {import('./autobattle.js').AutoBattle} bot @param {any} a
 */
export function forge(bot, a) {
  const sim = bot.sim, h = sim.hero;
  if (a.at === undefined && sim.loot.enchant.atSmith()) a.at = bot.n;
  if (a.at !== undefined) {
    if (!forgeAsk(sim) && bot.n >= bot.hand.wait) a.done = true;
    return void (bot.inp = { ...NO_INPUT, aim: Math.atan2(a.to.x - h.x, a.to.z - h.z) });
  }
  bot.toward(a.to, ENCHANT.reach * 0.5);
  if (bot.blind) a.done = true;
}

/**
 * Her keys of a step with what her hand asks of her bag, or of the anvil, in them (one asking a step at most, a
 * while apart). @param {import('./autobattle.js').AutoBattle} bot @param {import('./sim.js').Input} out
 */
export function tidy(bot, out) {
  const sim = bot.sim, T = bot.hand, a = bot.act;
  for (const e of sim.events) if (e.n > T.seen && (e.kind === 'got' || e.kind === 'bagFull')) T.due = true;
  T.seen = sim.told;
  if (sim.hero.dead || out.bag || out.spec || out.daily || bot.n < T.wait) return out;
  const at = a && a.kind === 'forge' && a.at !== undefined && !a.done && sim.loot.enchant.atSmith();
  const ask = at ? forgeAsk(sim) : T.due ? bagAsk(sim, bot.salvage) : null;
  if (!ask) return (T.due = false), out;
  T.wait = bot.n + steps(at ? B.forge.every : B.bag.every);
  T.counts[at ? 'tries' : ask.do === 'wear' ? 'wore' : 'salvaged']++;
  return { ...out, bag: ask };
}
