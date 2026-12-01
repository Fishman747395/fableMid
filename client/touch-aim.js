// Her aim on a phone. A thumb cannot point as a mouse does: a blow or a spell pressed while the stick is let go is
// aimed at the nearest creature before her, as a hand would turn the camera to it first. It only changes the aim (and
// the archer's tilt) her keys carry (client/input.js take): the Sim, the server and the wire know no aim assist, as
// they know no autopilot, and whatever comes of the blow (the blade's step into a cut: shared/close-in.js; an arrow's
// flight) is the Sim's own.
import { ARCHER, HEALER, WARLOCK } from '../shared/config/classes.js';
import { turnTo } from '../shared/hero.js';
import { sees } from '../shared/progress.js';

// arc: rad either side of where the camera looks that a creature may stand to be aimed at; near: m to its edge for a
// class that strikes up close (the blade's step into her third cut reaches ~7 m: SLASH.close); far: m at most for one
// that shoots (further, «the nearest before her» is a guess); up: m of height between them (a bridge over her)
export const ASSIST = { arc: 0.9, near: 8, far: 30, up: 6 };
// the reach of a class's own blow that flies, m (the rest strike up close)
const SHOOTS = { archer: ARCHER.shot.far, healer: HEALER.bolt.far, warlock: WARLOCK.shade.far };

/**
 * The creature her blow is turned to: the nearest one standing within ±ASSIST.arc of `aim` and her reach; or null.
 * (A player is one only while both have PvP on: shared/rivals.js marks her `gone` else; a tier her level has not
 * opened does not exist for her.)
 * @param {import('../shared/sim.js').Sim} sim @param {number} aim  where the camera looks (a hero's yaw)
 */
export function aimAt(sim, aim) {
  const h = sim.hero, reach = Math.min(ASSIST.far, SHOOTS[h.cls] || ASSIST.near);
  let best = null, near = Infinity;
  for (const m of sim.monsters.near) {
    if (m.dead || m.gone || Math.abs(m.y - h.y) > ASSIST.up || (/** @type {any} */ (m).tier && !sees(sim, /** @type {any} */ (m).tier))) continue;
    const dx = m.x - h.x, dz = m.z - h.z, d = Math.hypot(dx, dz) - m.r;
    if (d < near && d < reach && Math.abs(turnTo(aim, Math.atan2(dx, dz))) <= ASSIST.arc) (best = m), (near = d);
  }
  return best;
}

/**
 * A step's keys with a blow or a spell in them, the stick let go: their aim turned to the creature before her (the
 * archer's tilt to its middle, as client/aim.js would give it with the dot on it). Nothing to aim at, or the stick
 * held (she runs and strikes where the camera looks): the camera's way, as ever.
 * @param {import('../shared/sim.js').Sim} sim @param {import('../shared/sim.js').Input} inp
 * @param {{ahead:number, left:number} | null} stick  where the thumb holds the stick (client/input.js)
 */
export function assist(sim, inp, stick) {
  const h = sim.hero;
  if (!(inp.attack || inp.spell) || h.inCar || h.dead || (stick && (stick.ahead || stick.left))) return;
  const m = aimAt(sim, inp.aim);
  if (!m) return;
  const dx = m.x - h.x, dz = m.z - h.z;
  inp.aim = Math.atan2(dx, dz);
  if (h.cls === 'archer') inp.tilt = Math.atan2(m.y + (/** @type {any} */ (m).lift || 0) + m.h / 2 - (h.y + ARCHER.arrow.chest), Math.hypot(dx, dz));
}
