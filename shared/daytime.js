// The hour of the day, from a count of steps. Online the count is the room's (every player's page has it from the
// snapshots), alone the Sim's own: the same steps give the same hour, at both ends, with no clock (DAYTIME in
// config/core.js). The day (dawn to dusk) takes the share `day` of a cycle, the night the rest: on the clock the
// hours of the day pass slower than those of the night, so the night is shorter to live through.
import { TICK, DAYTIME } from './config/core.js';

const D = DAYTIME;
const LIGHT = D.dusk - D.dawn; // h of the clock from dawn to dusk
const DARK = 24 - LIGHT; // h of the clock from dusk to dawn
const wrap = (v, n) => ((v % n) + n) % n;

/** Where in a cycle (0..1) an hour stands: 0 at dawn, `day` at dusk. @param {number} hour */
export function phaseOf(hour) {
  const h = wrap(hour - D.dawn, 24);
  return h < LIGHT ? (h / LIGHT) * D.day : D.day + ((h - LIGHT) / DARK) * (1 - D.day);
}

/** The hour (0..24) at a place of a cycle (any number: its whole part is days). @param {number} phase */
export function hourOfPhase(phase) {
  const p = wrap(phase, 1), h = p < D.day ? (p / D.day) * LIGHT : LIGHT + ((p - D.day) / (1 - D.day)) * DARK;
  return wrap(D.dawn + h, 24);
}

/** The hour at a step: `start` at step 0, a whole day every `cycle` s of steps. A fraction of a step is welcome (the page draws between two). @param {number} step */
export const hourAt = step => hourOfPhase(phaseOf(D.start) + (step * TICK) / D.cycle);

/** The first step from 0 on at which the clock shows `hour` (a test's, a picture's). @param {number} hour */
export const stepOf = hour => (wrap(phaseOf(hour) - phaseOf(D.start), 1) * D.cycle) / TICK;
