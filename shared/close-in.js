// Her step into a cut (the blade's chain, Лерони's too): a swing begun with a creature a little beyond her blow's
// reach and before her turns her to it and carries her to it while she winds the cut up, so that her blade is seen to
// meet what it strikes, not to wave at the air three metres away. She is carried as by a dash (her `rush`, marked
// `step`: the page draws it as no dash), and a wall stops her as ever. With nobody there, she cuts where she aimed.
import { HERO, SLASH } from './config/core.js';
import { MON } from './config/bestiary.js';
import { turnTo } from './hero.js';

const CUTS = new Set(['blade', 'kinetic']); // (the classes whose left button is the katana's chain)

/**
 * The creature her cut steps to: the nearest on her level within the blow's reach and `far` m more, ±`wide` × the
 * blow's arc of her aim; or null. @param {import('./sim.js').Sim} sim
 */
export function stepTarget(sim) {
  const h = sim.hero, C = SLASH.close, reach = SLASH.range * SLASH.reach[h.combo] + C.far;
  let best = null, near = Infinity;
  for (const m of sim.monsters.near) {
    if (m.dead || m.gone || Math.abs(m.y - h.y) >= MON.level * 2 * m.k) continue;
    const dx = m.x - h.x, dz = m.z - h.z, d = Math.hypot(dx, dz) - m.r;
    if (d < near && d < reach && Math.abs(turnTo(h.yaw, Math.atan2(dx, dz))) <= SLASH.arc * C.wide) (best = m), (near = d);
  }
  return best;
}

/** On the step her cut begins: she turns to the creature it steps to and is carried there. @param {import('./sim.js').Sim} sim */
export function closeIn(sim) {
  const h = sim.hero, C = SLASH.close;
  if (h.swing !== 0 || !CUTS.has(h.cls) || h.air || h.rush || h.spell) return;
  const m = stepTarget(sim);
  if (!m) return;
  const dx = m.x - h.x, dz = m.z - h.z, d = Math.hypot(dx, dz), go = d - m.r - HERO.r - C.keep, time = h.cast * C.by;
  h.yaw = Math.atan2(dx, dz);
  if (go > 0) h.rush = { vx: ((dx / d) * go) / time, vz: ((dz / d) * go) / time, left: time, step: 1 };
}
