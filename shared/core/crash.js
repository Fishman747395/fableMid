// Car against car, the engine (with ./car.js). A car's body is the same three circles that
// meet the walls, so two cars touch where a circle of one overlaps a circle of the other. Each such pair is pushed apart
// and trades speed as two balls would: the closing speed goes (a little comes back), a glancing blow drags along their
// sides, and a blow off a car's middle spins it. Nothing is scripted: a ram from behind shoves, a blow to the tail turns
// the car round, a sideswipe scrapes, all by the same few lines.
// The cars may weigh differently: each takes of the push and of the blow by its share, 1 / its weight.
import { body } from './car.js';

/** @typedef {{bounce:number, friction:number}} Crash  the share of the closing speed that comes back; how much of a glancing blow grips along their sides */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// One circle of a against one circle of b (atA, atB: m along each nose; ra, rb: their radii; ia, ib: 1 / each car's
// weight). Returns -1 if they do not overlap, else the speed they closed at, m/s (0: touching, already parting).
function meet(a, atA, ra, Sa, b, atB, rb, Sb, R, ia, ib) {
  const sa = Math.sin(a.yaw), ca = Math.cos(a.yaw), sb = Math.sin(b.yaw), cb = Math.cos(b.yaw);
  let nx = a.x + sa * atA - (b.x + sb * atB), nz = a.z + ca * atA - (b.z + cb * atB); // from b's circle to a's
  const d = Math.hypot(nx, nz), over = ra + rb - d;
  if (over <= 0) return -1;
  if (d < 1e-9) (nx = 1), (nz = 0); // (dead centre: any way apart is as good)
  else (nx /= d), (nz /= d);
  // apart: each by its share (two of the same weight: half the way each)
  const k = ia + ib;
  a.x += (nx * over * ia) / k;
  a.z += (nz * over * ia) / k;
  b.x -= (nx * over * ib) / k;
  b.z -= (nz * over * ib) / k;
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (closing >= 0) return 0; // already parting: no blow
  const j = (-(1 + R.bounce) * closing) / k; // the blow: each car's speed along n changes by this × its share
  const tx = -nz, tz = nx, sliding = (a.vx - b.vx) * tx + (a.vz - b.vz) * tz;
  const drag = clamp(-sliding / k, -R.friction * j, R.friction * j); // along their sides: no more than the blow can grip
  a.vx += (nx * j + tx * drag) * ia;
  a.vz += (nz * j + tz * drag) * ia;
  b.vx -= (nx * j + tx * drag) * ib;
  b.vz -= (nz * j + tz * drag) * ib;
  // off the middle the blow spins each, by the same lever as a wall's (./car.js hitWalls); b is pushed the other way
  a.spin = clamp(a.spin + Sa.hitSpin * j * ia * atA * (nx * ca - nz * sa), -Sa.spinMax, Sa.spinMax);
  b.spin = clamp(b.spin - Sb.hitSpin * j * ib * atB * (nx * cb - nz * sb), -Sb.spinMax, Sb.spinMax);
  return -closing;
}

/**
 * Two cars: every circle of one against every circle of the other. Returns -1 if they do not touch, else the hardest
 * closing speed of their circles, m/s (0: they touch and are parting).
 * @param {import('./car.js').Car} a @param {import('./car.js').Spec} Sa
 * @param {import('./car.js').Car} b @param {import('./car.js').Spec} Sb
 * @param {Crash} R @param {number} [ia] 1 / a's weight @param {number} [ib] 1 / b's weight
 */
export function meetCars(a, Sa, b, Sb, R, ia = 1, ib = 1) {
  const A = body(Sa), B = body(Sb);
  let v = -1;
  for (const atA of A.at) for (const atB of B.at) v = Math.max(v, meet(a, atA, A.r, Sa, b, atB, B.r, Sb, R, ia, ib));
  return v;
}

/**
 * Do two cars touch, and where: null, or the deepest overlap of their circles: n (from b to a), its depth, the point
 * between the two circles. Moves nothing.
 */
export function touch(a, Sa, b, Sb) {
  const A = body(Sa), B = body(Sb), sa = Math.sin(a.yaw), ca = Math.cos(a.yaw), sb = Math.sin(b.yaw), cb = Math.cos(b.yaw), reach = A.r + B.r;
  let best = null;
  for (const atA of A.at)
    for (const atB of B.at) {
      const ax = a.x + sa * atA, az = a.z + ca * atA, bx = b.x + sb * atB, bz = b.z + cb * atB, d = Math.hypot(ax - bx, az - bz);
      if (d >= reach || (best && reach - d <= best.depth)) continue;
      const nx = d < 1e-9 ? 1 : (ax - bx) / d, nz = d < 1e-9 ? 0 : (az - bz) / d;
      best = { nx, nz, depth: reach - d, px: bx + nx * (B.r - (reach - d) / 2), pz: bz + nz * (B.r - (reach - d) / 2) };
    }
  return best;
}
