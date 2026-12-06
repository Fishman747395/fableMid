// A creature thrown by her blow: pushed back by the blow's strength over its weight, or — a heavy blow, a critical
// one, a class's ultimate — launched into the air: it flies an arc away from whoever struck it, lands, and lies a
// moment. The strong barely move: a creature's weight is its body's, times its tier's and its grade's, a leader's
// many times more (KNOCK in config/bestiary.js).
// A rule of the Sim, called by monsters.js `damage` (online the room's herd inherits it: every player sees the
// creature fly and land where the room has it). No luck is taken. It goes as it walks: in pieces no longer than its
// radius, stopped by a wall of the land and pushed out of the walls (monster-walk.js walk), its feet on the floor under
// it; in the air its height is the world's (`knock.y`), and it lands on whatever floor is under it, never under one.
import { KNOCK } from './config/bestiary.js';
import { walk } from './monster-walk.js';
import { stopFeat } from './feats.js';

/**
 * What throws it, while it does: m/s across and up, `y` the height of its feet in the world (in the air), `left` s
 * of a push that slides it along the ground (not in the air).
 * @typedef {{air:boolean, vx:number, vz:number, vy:number, y:number, left:number}} Knock
 */

/** How heavy a creature is to her blows (a wolf about 1). @param {import('./monsters.js').Mon} m */
export function weightOf(m) {
  const K = KNOCK;
  return Math.max(K.least, (m.r * m.h) / K.body) * K.tier[m.tier] * K.grade[m.grade || 0] * (m.boss ? K.boss : 1);
}

/**
 * Her blow (of `kind`, critical or not) throws a creature away from `from`: a push or a launch, by its weight. A
 * creature in the air is kept there by a blow that pushes (a juggle) and is thrown up again by one that launches,
 * never higher than a launch from the ground.
 * @param {import('./monsters.js').Mon} m @param {{x:number, z:number, yaw?:number}} from @param {string} kind @param {boolean} crit
 */
export function knock(m, from, kind, crit) {
  const K = KNOCK, push = K.push[kind] || 0, launch = K.launch.includes(kind) || (crit && push > 0);
  if (m.gone || (!push && !launch)) return;
  const w = weightOf(m), dx = m.x - from.x, dz = m.z - from.z, d = Math.hypot(dx, dz);
  // (struck from right where it stands: away along the way the striker looks)
  const ux = d > 1e-6 ? dx / d : Math.sin(from.yaw || 0), uz = d > 1e-6 ? dz / d : Math.cos(from.yaw || 0);
  // (a blow that launches throws it far; a critical one of a light blow pops it up where it is, carried `pop` times its push)
  const full = K.launch.includes(kind), fling = K.fling[kind] || 0;
  const far = Math.min(Math.max(K.most, fling), (full ? fling || K.far : launch ? push * K.pop : push) / w);
  const top = launch ? Math.min(K.top, (K.top * (full ? 1 : K.crit)) / w) : 0, was = m.knock, up = was && was.air ? Math.max(0, was.y - m.y) : 0;
  if (top >= K.low) {
    // the arc: up to `top` over the floor (one already flying, no higher), down to the floor `far` m away
    const vy = Math.sqrt(2 * K.g * Math.max(K.low, top - up)), T = (vy + Math.sqrt(vy * vy + 2 * K.g * up)) / K.g;
    m.knock = { air: true, vx: (ux * far) / T, vz: (uz * far) / T, vy, y: m.y + up, left: T };
    m.down = 0;
    m.swing = m.slam = -1; // (thrown, its blow and its trick are lost)
    stopFeat(m);
    m.lift = up;
    return;
  }
  if (far < K.still) return; // (too heavy: it stands)
  if (was && was.air) {
    // in the air: carried on, and kept up a while
    was.vx += ux * K.slide * K.carry;
    was.vz += uz * K.slide * K.carry;
    was.vy = Math.max(was.vy, K.hold);
    return;
  }
  m.knock = { air: false, vx: ux * K.slide, vz: uz * K.slide, vy: 0, y: m.y, left: far / K.slide };
}

/**
 * One step of a thrown creature: it slides, or flies and lands (then lies `KNOCK.down` s). Returns true while it is
 * held by it (it does nothing else). @param W  the map @param {import('./monsters.js').Mon} m
 */
export function knocked(W, m, dt) {
  const K = m.knock;
  if (!K) {
    if (!(m.down > 0)) return false;
    m.down = Math.max(0, m.down - dt);
    return true;
  }
  // across: walked in pieces no longer than its radius (a real city's house is a wall of many thin boxes)
  const v = Math.hypot(K.vx, K.vz);
  for (let left = v * dt; left > 1e-9; left -= m.r) if (walk(W, m, K.vx / v, K.vz / v, Math.min(left, m.r), 0) < 1e-6) break;
  if (!K.air) {
    if ((K.left -= dt) <= 0) m.knock = null;
    return true;
  }
  // up and down: the floor under it is where `walk` put its feet (on a deck, or the land under it past the edge)
  K.vy -= KNOCK.g * dt;
  K.y += K.vy * dt;
  if (K.y > m.y && (K.vy > 0 || K.y > m.y + 1e-3)) {
    m.lift = K.y - m.y;
    return true;
  }
  m.knock = null;
  m.lift = 0;
  m.down = KNOCK.down;
  return true;
}
