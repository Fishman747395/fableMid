// Her blows from the air, every class's, through the shared swing. A blow begun as she rises is her plain one, in the
// air: it finds what is level with her by height (monsters.js cut: a creature thrown up is struck where it flies). A
// blow begun as she falls, high enough over the floor, is a plunge: she dives straight down, and as she lands the
// ground round her is struck (PLUNGE): every creature there takes her blade's blow, of the kind 'plunge' (it throws them
// up: knock.js). Online the blows go through `sim.monsters.damage` as every blow of hers (rivals.js: the room deals them).
import { PLUNGE } from './config/core.js';
import { MON } from './config/bestiary.js';
import { floorAt } from './map.js';

/**
 * Her blow pressed as she falls, high enough: the plunge begins (before she moves). Returns true if it did: the press
 * is spent on it, no swing begins. @param {import('./sim.js').Sim} sim @param {import('./sim.js').Input} inp
 */
export function dive(sim, inp) {
  const h = sim.hero;
  if (!inp.attack || !h.air || h.plunge || h.vy > PLUNGE.rise || h.swing >= 0 || h.spell || h.rush || h.dead) return false;
  if (h.y - floorAt(sim.world, h.x, h.z, h.y) < PLUNGE.high) return false;
  h.plunge = true;
  h.vy = -PLUNGE.v;
  h.vx *= PLUNGE.keep;
  h.vz *= PLUNGE.keep;
  h.yaw = inp.aim;
  h.safe = 0; // (her own blow ends the peace she rose with)
  sim.tell('dive');
  return true;
}

/** After she moved: diving, she has landed, and the ground round her is struck. @param {import('./sim.js').Sim} sim */
export function landed(sim) {
  const h = sim.hero;
  if (!h.plunge || (h.air && !h.dead)) return;
  h.plunge = false;
  if (h.dead) return;
  const M = sim.monsters, blow = sim.loot.blow();
  for (const m of M.near) {
    if (m.dead || m.gone || Math.hypot(m.x - h.x, m.z - h.z) > PLUNGE.r + m.r || Math.abs(m.y + (m.lift || 0) - h.y) > MON.level * (m.k || 1)) continue;
    M.damage(m, blow.dmg * PLUNGE.dmg, 'hero', blow.crit, 'plunge');
  }
  sim.tell('slam', { x: h.x, y: h.y, z: h.z, r: PLUNGE.r });
}
