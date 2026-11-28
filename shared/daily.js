// The daily boss challenge's rules (numbers: config/daily.js DAILY), pure: what a record of it is, whether she may
// fight a boss today and why not, what a fight's end makes of the record. The day comes from outside (the server's
// clock online, the browser's alone: dayOf); the Sim has no clock. The fight itself: shared/daily-fight.js.
//   Daily   {day: the day of her last attempt (-1: none yet), boss: the boss she tried that day ('' none),
//            won: whether she won it, points: all her wins' points}
// Plain functions: no DOM, no Math.random, no clock.
import { DAILY } from './config/daily.js';
import { itemWorth } from './loot.js';

/** @typedef {{day:number, boss:string, won:boolean, points:number}} Daily */
/** @typedef {typeof DAILY.bosses[number]} Boss */

/** A boss by its key, or null. @param {unknown} key @returns {Boss | null} */
export const bossOf = key => DAILY.bosses.find(b => b.key === key) || null;

/** Her gear's strength: the sum of what each thing she wears is worth (loot.js itemWorth, the rule that tells the better of two). */
export const gearOf = worn => worn.reduce((sum, it) => sum + (it ? itemWorth(it) : 0), 0);

/** The day of a moment (ms since 1970, UTC): it turns at DAILY.reset o'clock UTC. */
export const dayOf = ms => Math.floor((ms - DAILY.reset * 3600e3) / 86400e3);

/** A record of nobody who has tried yet. @returns {Daily} */
export const noDaily = () => ({ day: -1, boss: '', won: false, points: 0 });

/**
 * A record read: a clean copy, or null if a word of it is not what the game could have written. A record kept
 * before the challenge (undefined) has tried nothing. @returns {Daily | null}
 */
export function readDaily(o) {
  if (o === undefined) return noDaily();
  if (!o || typeof o !== 'object' || !Number.isInteger(o.day) || o.day < -1 || o.day > 1e6) return null;
  if (typeof o.boss !== 'string' || (o.boss !== '' && !bossOf(o.boss)) || typeof o.won !== 'boolean' || (o.won && !o.boss)) return null;
  if (!Number.isInteger(o.points) || o.points < 0 || o.points > 1e9) return null;
  return { day: o.day, boss: o.boss, won: o.won, points: o.points };
}

/**
 * Why she may not fight the boss `key` today: '' she may; 'none' no such boss; 'tried' today's attempt is spent;
 * 'level' her level is under its; 'gear' what she wears is weaker than it asks.
 * @param {Daily} rec @param {string} key @param {number} lvl @param {number} gear  gearOf of what she wears @param {number} day  today (dayOf)
 */
export function barOf(rec, key, lvl, gear, day) {
  const B = bossOf(key);
  if (!B) return 'none';
  if (rec.day === day) return 'tried';
  if (lvl < B.lv) return 'level';
  if (gear < B.gear) return 'gear';
  return '';
}

/** The record after a fight with the boss `key` on `day`: today's attempt spent; a win adds its points. @returns {Daily} */
export function settle(rec, key, won, day) {
  const B = bossOf(key);
  return { day, boss: key, won: !!won, points: rec.points + (won && B ? B.points : 0) };
}
