// A daily boss's own moves (config/daily.js MOVES; which boss has which: its line's `moves`), beside its kind's trick
// (feats.js): a crash (a great leap that comes down with a shock wave rolling out over the floor), a rush (a dash
// across the arena, and back), a combo (a chain of pounding hops, the last the heaviest). A move is made of parts,
// and every part is wound up where she sees it before it goes: its mark lies on the floor (the page draws it from
// `featAt`, as a trick's), so she can run, roll or jump out of it; the wave is jumped over.
// A move is a creature's state, as a trick is: `act` its key, `chain` which part of it, `feat` s into that part's
// wind-up, `dash` the part under way, `after` s since its last part ended (the wave rolls, the boss gathers itself).
// Called by feats.js for a creature with `moves`, in its trick's turn (the moves and the trick take turns). No luck
// is taken. Online the room's herd runs this very code; the page is told the state (protocol.js packMon).
import { MOVES } from './config/daily.js';
import { FEATS, MON, RAID } from './config/bestiary.js';
import { HERO } from './config/core.js';
import { beastOf } from './subs.js';
import { floorAt } from './map.js';
import { turnTo } from './hero.js';
import { opens } from './progress.js';
import { hit, within, stopFeat } from './feats.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
/** How far from a boss's middle a part of its move reaches: the part's own width from its body's edge. */
export const moveR = (m, F, i) => F.r[Math.min(i, F.r.length - 1)] + m.r;

// where a part is aimed: at its foe, no further than the part goes
function aim(m, F, foe) {
  const far = F.step ? F.step[m.chain] : Infinity, dx = foe.x - m.x, dz = foe.z - m.z, d = Math.hypot(dx, dz) || 1e-6, k = Math.min(1, far / d);
  m.featAt = { x: m.x + dx * k, z: m.z + dz * k };
}

/**
 * A boss with moves begins what its turn says, if its foe stands where that can be done: a move (true: it is wound
 * up), or its kind's own trick (false: feats.js goes on with it). @param M  the monsters @param m  a creature with `moves`
 */
export function beginMove(M, m, foe) {
  const list = ['', ...m.moves], d = flat(m, foe);
  for (let i = 0; i < list.length; i++) {
    const key = list[(m.turn + i) % list.length], F = key ? MOVES[key] : FEATS[beastOf(m.kind, m.sub).feat];
    if (d < F.near || d > F.far) continue;
    m.turn += i + 1;
    if (!key) return false;
    Object.assign(m, { act: key, chain: 0, feat: 0, after: -1, featCd: F.cd * RAID.rage ** m.stage });
    aim(m, F, foe);
    M.sim.tell('feat', { sort: F.as, x: m.x, z: m.z });
    return true;
  }
  return false;
}

// a part's wind-up is over: it goes (a hop or a leap: an arc; a rush: along the floor)
function go(m, F) {
  const to = m.featAt, dx = to.x - m.x, dz = to.z - m.z, d = Math.hypot(dx, dz) || 1e-6, T = F.fly ? F.time[m.chain] : (d + F.over) / F.v;
  m.yaw = Math.atan2(dx, dz);
  m.dash = F.fly ? { vx: dx / T, vz: dz / T, t: 0, left: T } : { vx: (dx / d) * F.v, vz: (dz / d) * F.v, t: 0, left: T, hit: [] };
}

// a part is over: the next one is wound up at once, or (the last) the boss gathers itself
function next(m, F, foe) {
  m.dash = null;
  m.lift = 0;
  if (m.chain + 1 < F.winds.length) return void ((m.chain += 1), (m.feat = 0), aim(m, F, foe));
  m.after = 0;
  m.waved = F.wave ? [] : null;
}

// a hop or a leap under way: over what is in its way; where it lands, all within its ring are struck and thrown
function fly(M, m, F, foe, dt) {
  const W = M.sim.world, D = m.dash, i = m.chain;
  D.t += dt;
  D.left -= dt;
  const T = D.t + D.left;
  m.x += D.vx * dt;
  m.z += D.vz * dt;
  m.lift = D.left > 0 ? (4 * F.top[i] * D.t * (T - D.t)) / (T * T) : 0;
  if (D.left > 0) return;
  m.y = floorAt(W, m.x, m.z, m.y + F.top[i]);
  W.col.resolve(m, m.r, m.y + HERO.step, true); // (out of the walls, as when it walks: monsters.js)
  W.clampEdge(m);
  m.y = floorAt(W, m.x, m.z, m.y);
  for (const { who, b } of within(M, m.x, m.y, m.z, moveR(m, F, i), m)) hit(M, m, who, b, F.dmg[i], m.x, m.z, F.throw);
  next(m, F, foe);
}

// a rush under way: along the floor in pieces no longer than its radius, through whoever stands in its way (each
// struck once a pass, and thrown); a wall ends the pass
function run(M, m, F, foe, dt) {
  const W = M.sim.world, D = m.dash, v = Math.hypot(D.vx, D.vz), dx = D.vx / v, dz = D.vz / v;
  let wall = false;
  for (let left = v * dt; left > 1e-9 && !wall; left -= m.r) {
    const s = Math.min(left, m.r);
    if (W.col.blocked(m.x + dx * (s + m.r), m.z + dz * (s + m.r), true, m.y + HERO.step)) wall = true;
    else (m.x += dx * s), (m.z += dz * s);
  }
  m.y = floorAt(W, m.x, m.z, m.y + HERO.step);
  m.moving = true;
  D.t += dt;
  for (const { who, b } of within(M, m.x, m.y, m.z, m.r + F.side, m)) {
    if (D.hit.includes(who)) continue;
    D.hit.push(who);
    hit(M, m, who, b, F.dmg[m.chain], m.x - dx * m.r, m.z - dz * m.r, F.throw);
  }
  if (wall || (D.left -= dt) <= 0) next(m, F, foe);
}

// after its last part: the wave of a crash rolls out from where it landed (who stands on the floor as it passes is
// struck; in the air over it, or in a roll, she is not), and the boss gathers itself: her time to strike
function rest(M, m, F, dt) {
  const was = m.after;
  m.after += dt;
  if (F.wave) {
    const edge = moveR(m, F, m.chain), r0 = edge + was * F.waveV, r1 = Math.min(edge + m.after * F.waveV, F.wave + m.r);
    for (const { who, b, lvl } of M.bodies()) {
      const d = flat(b, m);
      if (d > r0 && d <= r1 && !m.waved.includes(who) && !b.inCar && b.y - m.y < F.jump && m.y - b.y < MON.level && (lvl === undefined || opens(lvl, m.tier))) m.waved.push(who), hit(M, m, who, b, F.waveDmg, m.x, m.z, F.waveThrow); // (once: thrown on before its front, she is not struck again)
    }
  }
  if (m.after < F.rest) return;
  stopFeat(m);
  m.cd = beastOf(m.kind, m.sub).bat * F.then; // (then its plain blow, not at once)
}

/** A move under way, this step (feats.js: the boss does nothing else meanwhile). @param M  the monsters @param m  a creature with `act` @param foe  its foe's body */
export function stepMove(M, m, foe, dt) {
  const F = MOVES[m.act];
  if (m.dash) return F.fly ? fly(M, m, F, foe, dt) : run(M, m, F, foe, dt);
  if (m.after >= 0) return rest(M, m, F, dt);
  // wound up: its aim follows her for the part's first `track` s, then stands (the mark on the floor is where it will go)
  if (m.feat < F.track[Math.min(m.chain, F.track.length - 1)]) aim(m, F, foe);
  const to = m.featAt;
  m.yaw += clamp(turnTo(m.yaw, Math.atan2(to.x - m.x, to.z - m.z)), -F.turn * dt, F.turn * dt);
  if ((m.feat += dt) < F.winds[m.chain]) return;
  m.feat = -1;
  M.sim.tell('featGo', { sort: F.as, x: m.x, z: m.z });
  go(m, F);
}
