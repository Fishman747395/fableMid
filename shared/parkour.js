// Parkour: her way over the things of the world (numbers: config/core.js PARKOUR). Called from hero.js stepHero, one
// pure step as hers: the same keys give the same climb on any machine (the room online steps this very file).
//   a vault    at a run, a low thing that is not deep (a crate, a garden wall): over it without stopping
//   a mantle   a jump pressed before a thing no higher than her hands reach from the ground (or met in the air, her
//              waist at its edge): hands on the edge, up, she stands on it (a thin wall: she goes over it)
//   a hang     in the air, a ledge at her hands' height: she holds it. From there: the keys along the wall shimmy
//              her; the key into it (or a jump) pulls her up where there is room to stand; a jump with a key along
//              the wall, or with none where she cannot stand above, leaps to the next ledge beside or above; the key
//              away lets go, with a jump she pushes off the wall
//   a roll     she lands from a height going somewhere: the roll carries her on (the page turns her over)
// A ledge is the top edge of a box of the map that has a top (grid.js: `top`; a house's wall has none: it cannot be
// climbed, nor can rock that is land). The boxes lie along the map's axes, so a ledge's face looks along x or z.
// What she is in is `hero.park` (null: nothing): plain numbers, so it goes into JSON and to the page as it is.
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.
import { HERO, JUMP, ROLL, PARKOUR as P } from './config/core.js';
import { floorAt, isFree } from './map.js';

/**
 * @typedef {Object} Park  the move of parkour she is in
 * @property {'vault' | 'mantle' | 'hang' | 'leap'} k
 * @property {number} t  s into it
 * @property {number} T  s it takes (a hang: 0)
 * @property {number} nx  the way the ledge's face looks (out of the wall, to her): 1, 0 or -1
 * @property {number} nz
 * @property {number} top  the height of the ledge's top, in the world
 * @property {number} s  a hang: 1 or -1 while she shimmies (along (-nz, nx)), 0: she holds still; a leap: the same, 0 for one up
 * @property {number} x0  where the move began
 * @property {number} y0
 * @property {number} z0
 * @property {number} x1  where it ends
 * @property {number} y1
 * @property {number} z1
 * @property {number} v  a vault: her speed over it, m/s
 */

const smooth = u => u * u * (3 - 2 * u);
const lerp = (a, b, u) => a + (b - a) * u;
const BODY = HERO.r + P.gap; // m from a ledge's face to her middle while she holds it

// The face, looking (nx, nz), of a box with a top between lo and hi that the point (x, z) is before, `a`..`b` m out
// of it and within its width: the nearest (of two as near, the lower). {f: where the face is on its axis, top, deep: m
// of the box behind it}, or null.
function edge(W, x, z, nx, nz, lo, hi, a, b) {
  let best = null, near = Infinity;
  W.col.near(x - 1.5, z - 1.5, x + 1.5, z + 1.5, c => {
    if (c.top === undefined || c.top < lo || c.top > hi) return;
    const f = nx ? (nx > 0 ? c.maxX : c.minX) : nz > 0 ? c.maxZ : c.minZ;
    const out = nx ? (x - f) * nx : (z - f) * nz, s = nx ? z : x;
    if (out < a || out > b || s < (nx ? c.minZ : c.minX) || s > (nx ? c.maxZ : c.maxX)) return;
    if (out < near - 1e-6 || (out < near + 1e-6 && c.top < best.top)) (near = out), (best = { f, top: c.top, deep: nx ? c.maxX - c.minX : c.maxZ - c.minZ });
  });
  return best;
}

// A ledge for both her hands (P.edge m to each side of her middle): the two faces found are one ledge if their tops
// are level. She holds the one that stands out more.
function grip(W, x, z, nx, nz, lo, hi, a = 0, b = HERO.r + P.near) {
  const L = edge(W, x - nz * P.edge, z + nx * P.edge, nx, nz, lo, hi, a, b), R = L && edge(W, x + nz * P.edge, z - nx * P.edge, nx, nz, lo, hi, a, b);
  if (!R || Math.abs(L.top - R.top) > P.level) return null;
  const sg = nx + nz, out = L.f * sg >= R.f * sg ? L : R;
  return { f: out.f, top: Math.max(L.top, R.top), deep: Math.min(L.deep, R.deep), nx, nz };
}

// the point `off` m out of a face (inside it: below 0), at the place (x, z) along it
const by = (L, off, x, z) => (L.nx ? { x: L.f + L.nx * off, z } : { x, z: L.f + L.nz * off });
// is there room for her to stand at (x, z) with her feet at y?
const room = (W, x, z, y) => isFree(W, x, z, HERO.r * 0.9, y) && W.col.roof(x, z, y) - y >= HERO.h;
// where she stands once she is up on a ledge (just inside its edge), or null: no room there (a plank on a wall)
function upOn(W, L, x, z) {
  const p = by(L, -(HERO.r + P.in), x, z);
  return room(W, p.x, p.z, L.top) ? p : null;
}

// The ledge before her, the way (dx, dz) she goes: a face that looks back at her, its top lo..hi, within `near` m of her body.
function ahead(W, h, dx, dz, lo, hi, near) {
  const faces = Math.abs(dx) >= Math.abs(dz) ? [[-Math.sign(dx), 0, Math.abs(dx)], [0, -Math.sign(dz), Math.abs(dz)]] : [[0, -Math.sign(dz), Math.abs(dz)], [-Math.sign(dx), 0, Math.abs(dx)]];
  for (const [nx, nz, into] of faces) {
    const L = into >= P.face ? grip(W, h.x, h.z, nx, nz, lo, hi, 0, HERO.r + near) : null;
    if (L) return L;
  }
  return null;
}

const yawTo = L => Math.atan2(-L.nx, -L.nz);

/** @returns {Park} */
const move = (k, h, L, T, to, s = 0, v = 0) => ({ k, t: 0, T, nx: L.nx, nz: L.nz, top: L.top, s, x0: h.x, y0: h.y, z0: h.z, x1: to.x, y1: to.y, z1: to.z, v });

function begin(h, park, L) {
  h.park = park;
  h.yaw = yawTo(L);
  h.air = true;
  h.vy = 0;
  h.moving = h.run = h.slide = false;
  if (park.k !== 'vault') h.vx = h.vz = 0;
}

// hands on the edge, up, onto it
function mantle(h, L, to) {
  begin(h, move('mantle', h, L, P.mantle.time[0] + P.mantle.time[1] * Math.max(0, L.top - h.y), { x: to.x, y: L.top, z: to.z }), L);
}

// she holds the ledge: put to it (a short way: she was within reach)
function hang(W, h, L) {
  const p = by(L, BODY, h.x, h.z), y = L.top - P.hands;
  if (floorAt(W, p.x, p.z, y) > y || !isFree(W, p.x, p.z, HERO.r - 0.03, y)) return false; // (no room to hang: the floor is too near, a wall is in her body's place)
  begin(h, { k: 'hang', t: 0, T: 0, nx: L.nx, nz: L.nz, top: L.top, s: 0, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0, v: 0 }, L);
  (h.x = p.x), (h.z = p.z), (h.y = y);
  h.again = 1; // (as on the ground: her jump in the air is hers again)
  return true;
}

// she lets go: she is in the air, as she was
function free(h) {
  h.park = null;
  h.air = true;
  h.vy = Math.min(h.vy, 0);
}

// a vault over the low thing L, if it is not deep and the far side has room: true if it began
function vault(W, h, L, speed) {
  if (L.deep > P.vault.deep) return false;
  const to = by(L, -(L.deep + HERO.r + P.vault.past), h.x, h.z), mid = by(L, -L.deep / 2, h.x, h.z);
  const y = floorAt(W, to.x, to.z, h.y);
  if (y < h.y - P.vault.drop || !room(W, to.x, to.z, Math.max(y, h.y - HERO.step)) || !isFree(W, mid.x, mid.z, HERO.r * 0.9, L.top - HERO.step)) return false;
  const v = Math.max(speed, P.vault.speed), far = Math.hypot(to.x - h.x, to.z - h.z);
  begin(h, move('vault', h, L, far / v, { x: to.x, y, z: to.z }, 0, v), L);
  (h.vx = -L.nx * v), (h.vz = -L.nz * v);
  return true;
}

// one step of a move that carries her (a vault, a mantle, a leap)
function carry(W, h, p, dt) {
  p.t += dt;
  const u = Math.min(1, p.t / p.T);
  if (p.k === 'vault') {
    (h.x = lerp(p.x0, p.x1, u)), (h.z = lerp(p.z0, p.z1, u));
    const w = 2 * u - 1; // (her feet clear the top, level over it)
    h.y = lerp(p.y0, p.y1, u * u) + (p.top + P.vault.clear - p.y0) * (1 - w * w * w * w);
  } else if (p.k === 'mantle') {
    // up the face with her hands on the edge, then in over it
    const M = P.mantle, out = BODY + HERO.r + P.in, fx = p.x1 + p.nx * out, fz = p.z1 + p.nz * out;
    const a = Math.min(1, u / M.to), b = u <= M.up ? 0 : smooth((u - M.up) / (1 - M.up));
    (h.x = lerp(lerp(p.x0, fx, a), p.x1, b)), (h.z = lerp(lerp(p.z0, fz, a), p.z1, b));
    h.y = lerp(p.y0, p.y1, smooth(Math.min(1, u / M.up)));
  } else {
    const e = smooth(u);
    (h.x = lerp(p.x0, p.x1, e)), (h.z = lerp(p.z0, p.z1, e));
    h.y = lerp(p.y0, p.y1, e) + P.leap.arc * 4 * u * (1 - u);
  }
  if (u < 1) return;
  if (p.k === 'leap') {
    // (she holds the ledge she leapt to)
    h.park = { k: 'hang', t: 0, T: 0, nx: p.nx, nz: p.nz, top: p.top, s: 0, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0, v: 0 };
    (h.x = p.x1), (h.y = p.y1), (h.z = p.z1);
    return;
  }
  // on her feet again, if a floor is there (past a thin wall, or a vault's far side lower: she falls on)
  h.park = null;
  (h.x = p.x1), (h.z = p.z1), (h.y = p.y1);
  const floor = floorAt(W, h.x, h.z, h.y);
  if (floor >= h.y - JUMP.snap) (h.y = floor), (h.air = false), (h.jumpCd = JUMP.cd), (h.again = 1);
  if (p.k !== 'vault') h.vx = h.vz = 0;
}

// The next ledge from the one she holds: above her (side 0), or beside (side 1 or -1, along (-nz, nx)) past where
// hers ends. Where her body would hang there {x, z, L}, or null.
function next(W, h, p, side) {
  const R = P.leap, a = BODY - R.deep, b = BODY + R.deep;
  const fits = (x, z, L) => {
    const q = L && by(L, BODY, x, z);
    return q && isFree(W, q.x, q.z, HERO.r - 0.03, L.top - P.hands) ? { x: q.x, z: q.z, L } : null;
  };
  if (!side) return fits(h.x, h.z, grip(W, h.x, h.z, p.nx, p.nz, p.top + R.min, p.top + R.up, a, b));
  let past = false; // (past the end of the ledge she holds)
  for (let d = R.pace; d <= R.side + 1e-6; d += R.pace) {
    const x = h.x - p.nz * side * d, z = h.z + p.nx * side * d;
    if (!past) past = !grip(W, x, z, p.nx, p.nz, p.top - P.level, p.top + P.level);
    else {
      const to = fits(x, z, grip(W, x, z, p.nx, p.nz, p.top - R.dy, p.top + R.dy, a, b));
      if (to) return to;
    }
  }
  return null;
}

// one step of hanging from a ledge
function held(W, h, p, inp, dt) {
  p.t += dt;
  p.s = 0;
  h.vx = h.vz = h.vy = 0;
  let L = grip(W, h.x, h.z, p.nx, p.nz, p.top - P.level, p.top + P.level);
  if (!L) return free(h); // (pushed off it)
  const pin = by(L, BODY, h.x, h.z);
  (h.x = pin.x), (h.z = pin.z), (h.y = L.top - P.hands), (p.top = L.top), (h.yaw = yawTo(L));
  const len = Math.hypot(inp.mx, inp.mz), into = len ? -(inp.mx * p.nx + inp.mz * p.nz) / len : 0, along = len ? (-inp.mx * p.nz + inp.mz * p.nx) / len : 0;
  const side = Math.abs(along) > P.face ? Math.sign(along) : 0, up = () => upOn(W, L, h.x, h.z);
  if (inp.jump) {
    if (into < -P.face) {
      // off the wall: a jump away from it
      free(h);
      (h.vx = p.nx * P.off.v), (h.vz = p.nz * P.off.v), (h.vy = P.off.up), (h.yaw = Math.atan2(p.nx, p.nz));
      return;
    }
    const top = side ? null : up();
    if (top) return mantle(h, L, top);
    const to = next(W, h, p, side);
    if (to) begin(h, move('leap', h, to.L, P.leap.time, { x: to.x, y: to.L.top - P.hands, z: to.z }, side), to.L);
    return;
  }
  if (into < -P.hang.off) return free(h), void (h.yaw = Math.atan2(p.nx, p.nz)); // (she lets go, and looks away: she does not take it again as she falls)
  if (into > P.hang.off && p.t >= P.hang.wait) {
    const top = up();
    if (top) return mantle(h, L, top);
  }
  if (!side) return;
  // a shimmy: both hands must find the ledge where she goes, her body room by the wall
  const x = h.x - p.nz * side * P.hang.shimmy * dt, z = h.z + p.nx * side * P.hang.shimmy * dt;
  L = grip(W, x, z, p.nx, p.nz, p.top - P.level, p.top + P.level);
  const q = L && by(L, BODY, x, z);
  if (!q || !isFree(W, q.x, q.z, HERO.r - 0.03, L.top - P.hands)) return;
  (h.x = q.x), (h.z = q.z), (h.y = L.top - P.hands), (p.top = L.top), (p.s = side);
}

/**
 * One step of parkour, before her feet's own step. True: she is in a move (it has carried her, hero.js does no more).
 * @param {import('./hero.js').Hero} h @param {import('./sim.js').Input} inp @param W  the map @param {number} dt
 */
export function stepPark(h, inp, W, dt) {
  if (!P.on) return false;
  const p = h.park, busy = !!h.rush || !!h.spell || h.plunge || h.dead > 0;
  if (p) {
    if (busy || h.swing >= 0) return free(h), false; // (a blow, a spell, a dash: she lets go)
    if (p.k === 'hang') held(W, h, p, inp, dt);
    else carry(W, h, p, dt);
    return true;
  }
  if (busy || h.slide || h.hold !== 1 || h.swing >= 0 || W.underAt(h.x, h.z, h.y)) return false;
  const len = Math.hypot(inp.mx, inp.mz), dx = len ? inp.mx / len : Math.sin(h.yaw), dz = len ? inp.mz / len : Math.cos(h.yaw);
  if (!h.air) {
    const speed = Math.hypot(h.vx, h.vz), runs = len > 0 && inp.run && speed >= P.vault.speed, jumps = inp.jump && h.jumpCd === 0;
    if (!runs && !jumps) return false;
    const L = ahead(W, h, dx, dz, h.y + HERO.step + 0.01, h.y + P.mantle.hi, runs ? P.vault.near : P.near);
    if (!L || (!jumps && L.top - h.y > P.vault.hi)) return false;
    if (runs && L.top - h.y <= P.vault.hi && vault(W, h, L, speed)) return true;
    const top = upOn(W, L, h.x, h.z);
    if (!top) return false;
    // (with no jump she only steps up onto what she will stand on: past a thin wall or a terrace's rail the far side may
    // be a storey down, so over it she goes at a jump, as she meant to)
    if (!jumps && floorAt(W, top.x, top.z, L.top) < L.top - P.level) return false;
    return mantle(h, L, top), true;
  }
  if (h.vy < -P.fall) return false;
  const L = ahead(W, h, dx, dz, h.y + HERO.step + 0.01, h.y + P.hands + P.over, P.near);
  if (!L) return false;
  if (L.top - h.y >= P.hands - P.under && hang(W, h, L)) return true;
  // her waist at the edge, the key into it: straight up onto it
  const top = len > 0 && L.top - h.y < P.hands ? upOn(W, L, h.x, h.z) : null;
  if (!top) return false;
  return mantle(h, L, top), true;
}

/**
 * She lands, falling at `vy` m/s (below 0): from a height, going somewhere, she rolls on (the roll's own carrying:
 * spells.js stepSpells' `rush`, `roll` 2: forward, the page turns her head over heels).
 * @param {import('./hero.js').Hero} h @param {number} vy
 */
export function touchDown(h, vy) {
  if (!P.on) return;
  const v = Math.hypot(h.vx, h.vz);
  if (vy > -P.roll.v || v < P.roll.speed || h.rush || h.plunge || h.dead || h.spell) return;
  const k = P.roll.far / ROLL.time / v;
  h.rush = { vx: h.vx * k, vz: h.vz * k, left: ROLL.time, roll: 2 };
  h.yaw = Math.atan2(h.vx, h.vz);
}
