// The hour of the day, from a count of steps. Online the count is the room's (every player's page has it from the
// snapshots), alone the Sim's own: the same steps give the same hour, at both ends, with no clock (DAYTIME in
// config/core.js). The day (dawn to dusk) takes the share `day` of a cycle, the night the rest: on the clock the
// hours of the day pass slower than those of the night, so the night is shorter to live through.
// With `loop` the game never comes to the morning (the owner: «циклируем ночь», then «день от 15:30 до 20:30, примерно
// 1/5 всего геймплея»): the clock goes from the loop's afternoon to its evening (in the share `share` of the time),
// on through the night at the clock's own pace to its last hour, and back the same way, and again, so the picture never
// jumps (a step back from 05:00 to 15:30 would be a dawn and a day in one frame). The hour is the picture's only: the
// game itself knows no hour.
import { TICK, DAYTIME } from './config/core.js';

const wrap = (v, n) => ((v % n) + n) % n;

/** Where in a cycle (0..1) an hour stands: 0 at dawn, `day` at dusk. @param {number} hour @param {typeof DAYTIME} [D] */
export function phaseOf(hour, D = DAYTIME) {
  const LIGHT = D.dusk - D.dawn, h = wrap(hour - D.dawn, 24);
  return h < LIGHT ? (h / LIGHT) * D.day : D.day + ((h - LIGHT) / (24 - LIGHT)) * (1 - D.day);
}

/** The hour (0..24) at a place of a cycle (any number: its whole part is days). @param {number} phase @param {typeof DAYTIME} [D] */
export function hourOfPhase(phase, D = DAYTIME) {
  const LIGHT = D.dusk - D.dawn, p = wrap(phase, 1), h = p < D.day ? (p / D.day) * LIGHT : LIGHT + ((p - D.day) / (1 - D.day)) * (24 - LIGHT);
  return wrap(D.dawn + h, 24);
}

/**
 * The loop's way in s of steps, one way: its day's places in the cycle and s, its night's; null: no loop.
 * @param {typeof DAYTIME} D
 */
function wayOf(D) {
  if (!D.loop) return null;
  const { day, to, share } = D.loop, a = phaseOf(day[0], D), b = phaseOf(day[1], D);
  const night = wrap(phaseOf(to, D) - b, 1) * D.cycle, light = (night * share) / (1 - share);
  return { a, b, light, night };
}

/**
 * The hour at a step. A whole day: `start` at step 0, a day every `cycle` s of steps. A loop: its afternoon at step
 * 0, its evening in its share of the time, the night at the clock's pace to its last hour, and back. A fraction of a
 * step is welcome (the page draws between two). @param {number} step @param {typeof DAYTIME} [D]
 */
export function hourAt(step, D = DAYTIME) {
  const t = step * TICK, L = wayOf(D);
  if (!L) return hourOfPhase(phaseOf(D.start, D) + t / D.cycle, D);
  const one = L.light + L.night, u = wrap(t, 2 * one), w = u < one ? u : 2 * one - u; // (s along the way from the afternoon)
  return w < L.light ? hourOfPhase(L.a + wrap(L.b - L.a, 1) * (w / L.light), D) : hourOfPhase(L.b + (w - L.light) / D.cycle, D);
}

/**
 * The first step from 0 on at which the clock shows `hour` (a test's, a picture's); with a loop, -1 for an hour it
 * never shows. @param {number} hour @param {typeof DAYTIME} [D]
 */
export function stepOf(hour, D = DAYTIME) {
  const L = wayOf(D), p = phaseOf(hour, D);
  if (!L) return (wrap(p - phaseOf(D.start, D), 1) * D.cycle) / TICK;
  const lit = wrap(p - L.a, 1), span = wrap(L.b - L.a, 1), dark = wrap(p - L.b, 1) * D.cycle;
  if (lit <= span + 1e-12) return ((lit / span) * L.light) / TICK;
  return dark <= L.night + 1e-6 ? (L.light + dark) / TICK : -1;
}
