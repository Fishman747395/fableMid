// The creatures' own tricks: one a kind (SPECIES feat), five sorts (FEATS): a leap at her, a charge, a slam of the
// ground round it, a blink to her back, a howl that calls the creatures round to the fight. Each is wound up where it is
// seen (the page draws where it will fall), so that she can step, dash or jump out of it; a leap's landing and a slam
// miss whoever is in the air.
// Called by monsters.js stepOne for a creature that has a foe. No luck is taken: when a creature first tries its
// trick is its own by its number, so the creatures' and the street's numbers are what they were without them.
import { FEATS, MON } from './config/bestiary.js';
import { beastOf } from './subs.js';
import { HERO } from './config/core.js';
import { floorAt, freeSpot } from './map.js';
import { turnTo } from './hero.js';
import { opens } from './progress.js';
import { beginMove, stepMove } from './boss-moves.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** s a new creature waits for its trick in its first fight: a share of the wait, its own (by its number). */
export const firstWait = (feat, id) => FEATS[feat].cd * (0.25 + 0.5 * ((id * 0.618034) % 1));

/** A trick wound up or under way is over (the creature is stunned, afraid, or after nobody). @param m  a creature */
export function stopFeat(m) {
  m.feat = -1;
  m.dash = null;
  m.lift = 0;
  m.act = ''; // (a boss's move, boss-moves.js: over with it)
  m.after = -1;
  m.chain = 0;
  m.waved = null;
}

// a blow of a trick: struck, and she thrown away from (fx, fz) at `v` m/s (her pet stands its ground)
export function hit(M, m, who, b, k, fx, fz, v = 0) {
  const before = b.hp;
  M.strike(who, m.dmg * k);
  if (who === 'pet' || !v || b.hp >= before) return;
  const dx = b.x - fx, dz = b.z - fz, d = Math.hypot(dx, dz) || 1;
  b.vx += (dx / d) * v;
  b.vz += (dz / d) * v;
}

// who is within r m of (x, z) on the level of y, and not in the air over it (online: and whose level has opened the
// tier of the creature `m`: one under it is not there for it)
export function within(M, x, y, z, r, m) {
  return M.bodies().filter(({ b, lvl }) => !b.inCar && Math.hypot(b.x - x, b.z - z) < r + (b.r || 0) && b.y - y < FEATS.jump && y - b.y < MON.level && (lvl === undefined || opens(lvl, m.tier)));
}

// what each trick does when its wind-up is over
const BEGIN = {
  leap(M, m, F) {
    const to = m.featAt;
    m.dash = { vx: (to.x - m.x) / F.time, vz: (to.z - m.z) / F.time, t: 0, left: F.time };
    m.yaw = Math.atan2(to.x - m.x, to.z - m.z);
  },
  charge(M, m, F) {
    const to = m.featAt, d = flat(m, to) || 1e-6, v = m.speed * F.speed;
    m.dash = { vx: ((to.x - m.x) / d) * v, vz: ((to.z - m.z) / d) * v, t: 0, left: (d + F.over) / v };
  },
  slam(M, m, F) {
    for (const { who, b } of within(M, m.x, m.y, m.z, F.r + m.r, m)) hit(M, m, who, b, F.dmg, m.x, m.z, F.throw);
  },
  blink(M, m, F, foe) {
    const W = M.sim.world, yaw = foe.yaw || 0;
    const x = foe.x - Math.sin(yaw) * (F.behind + m.r), z = foe.z - Math.cos(yaw) * (F.behind + m.r);
    const at = freeSpot(W, x, z, m.r, foe.y, 4);
    if (!at) return;
    m.x = at.x;
    m.z = at.z;
    m.y = floorAt(W, at.x, at.z, foe.y + HERO.step);
    m.yaw = Math.atan2(foe.x - m.x, foe.z - m.z);
    m.swing = 0; // (its blow begun at once: she has its wind-up to turn round in)
    m.cd = 0;
  },
  howl(M, m, F) {
    for (const o of M.near) {
      if (o.dead || o.gone || flat(o, m) > F.r) continue;
      if (!o.foe && !o.back && o.stand === null) o.foe = m.foe;
      if (o.foe) o.fury = F.secs;
    }
    M.sim.tell('howl', { name: beastOf(m.kind, m.sub).name });
  },
};

// a leap or a charge under way: it flies (a leap: over what is in its way), and strikes as it lands or runs into her
function stepDash(M, m, F, sort, dt) {
  const W = M.sim.world, D = m.dash;
  D.t += dt;
  D.left -= dt;
  const step = Math.hypot(D.vx, D.vz) * dt, dx = D.vx / (Math.hypot(D.vx, D.vz) || 1), dz = D.vz / (Math.hypot(D.vx, D.vz) || 1);
  if (sort === 'charge') {
    // (a wall ends it; so does the first it runs into)
    if (W.col.blocked(m.x + dx * (step + m.r), m.z + dz * (step + m.r), true, m.y + HERO.step)) return stopFeat(m);
    m.x += D.vx * dt;
    m.z += D.vz * dt;
    m.y = floorAt(W, m.x, m.z, m.y + HERO.step);
    m.moving = true;
    const struck = within(M, m.x, m.y, m.z, m.r + 0.3, m)[0];
    if (struck) return hit(M, m, struck.who, struck.b, F.dmg, m.x - dx, m.z - dz, F.throw), stopFeat(m), void (m.cd = beastOf(m.kind, m.sub).bat);
    if (D.left <= 0) stopFeat(m);
    return;
  }
  // the leap: an arc over the ground; it lands where it aimed
  const T = D.t + D.left;
  m.x += D.vx * dt;
  m.z += D.vz * dt;
  m.lift = D.left > 0 ? (4 * F.top * D.t * (T - D.t)) / (T * T) : 0;
  if (D.left > 0) return;
  m.y = floorAt(W, m.x, m.z, m.y + F.top);
  W.col.resolve(m, m.r, m.y + HERO.step, true); // (out of the walls, as when it walks: monsters.js)
  W.clampEdge(m);
  m.y = floorAt(W, m.x, m.z, m.y);
  for (const { who, b } of within(M, m.x, m.y, m.z, F.r, m)) hit(M, m, who, b, F.dmg, m.x, m.z, F.r * 3);
  stopFeat(m);
  m.cd = beastOf(m.kind, m.sub).bat; // (it gathers itself before its plain blow)
}

/**
 * A creature's trick, this step. Returns true while the trick holds it (wound up, or under way): its plain fight
 * waits. @param M  the monsters (monsters.js) @param m  a creature with a foe @param foe  the foe's body
 */
export function stepFeat(M, m, foe, dt) {
  if (m.act) return stepMove(M, m, foe, dt), true; // (a boss's own move under way: boss-moves.js)
  const sort = beastOf(m.kind, m.sub).feat, F = FEATS[sort];
  if (m.dash) return stepDash(M, m, F, sort, dt), true;
  if (m.feat >= 0) {
    const to = sort === 'slam' || sort === 'howl' ? foe : m.featAt;
    m.yaw += clamp(turnTo(m.yaw, Math.atan2(to.x - m.x, to.z - m.z)), -MON.turn * dt, MON.turn * dt);
    if ((m.feat += dt) < F.wind) return true;
    m.feat = -1;
    m.featCd = F.cd;
    M.sim.tell('featGo', { sort, x: m.x, z: m.z });
    BEGIN[sort](M, m, F, foe);
    return true;
  }
  if ((m.featCd = Math.max(0, m.featCd - dt)) > 0 || m.swing >= 0 || m.slam >= 0) return false;
  if (m.moves && beginMove(M, m, foe)) return true; // (a boss with moves of its own: they and its trick take turns)
  const W = M.sim.world, d = flat(m, foe);
  if (d < F.near || d > F.far || Math.abs(foe.y - m.y) > MON.level) return false;
  // (a leap and a charge need a clear way: what stands between is a wall to them)
  if ((sort === 'leap' || sort === 'charge') && W.col.ray(m.x, m.z, (foe.x - m.x) / d, (foe.z - m.z) / d, d, true, m.y + 1) < d) return false;
  m.feat = 0;
  m.featAt = { x: foe.x, z: foe.z };
  M.sim.tell('feat', { sort, x: m.x, z: m.z });
  return true;
}
