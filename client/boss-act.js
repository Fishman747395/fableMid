// A leader's acting (a boss of the day, a leader of an invasion): how its whole body is bent, squashed, stretched and
// thrown forward through a blow or a move. Its model is one piece with no bones, so the acting is of the body whole:
// it gathers itself (squashed, leaning away, trembling), snaps into the blow in a few frames (stretched, thrown at
// her), holds there a moment, and comes back slowly, swinging past where it stood. A common creature only leans
// (monster-views.js LOOK); a leader is big enough for this to be read from across an arena.
// It decides nothing: it reads the creature's state (swing, slam, feat, dash, lift, act, after: the Sim's, or the
// wire's online) and what has just ended, and says the pose; what ended is noted for the dust and the shake (boss-fx.js).
import { RAID, FEATS } from '../shared/config/bestiary.js';
import { MOVES } from '../shared/config/daily.js';
import { moveR } from '../shared/boss-moves.js';
import { slamR } from '../shared/monsters.js';

// (the picture's own numbers, not the game's) rad, shares of its size, s; fwd and coil: × its body's radius or its reach
export const ACT = {
  // its plain blow: wound up it leans `back`, squashes, draws `coil` back and turns its shoulder `twist` away; in the
  // last fifth it rises (`rise`); the blow: thrown `fore` and `reach` of its reach forward, stretched
  blow: { back: 0.5, squash: 0.2, coil: 0.45, twist: 0.45, rise: 0.14, fore: 0.6, stretch: 0.2, reach: 0.22 },
  // its blow on a circle (a leader's, a kind's slam): it rises tall, leaning back; then drops flat
  ring: { tall: 0.3, back: 0.3, flat: 0.42, fore: 0.28 },
  // a leap: crouched before it; in the air stretched, nose `up` as it rises and `down` as it falls; flat as it lands
  leap: { squash: 0.32, crouch: 0.2, stretch: 0.22, up: 0.4, down: 0.8, flat: 0.45, fore: 0.2 },
  // a charge: it leans back and paws the floor (`paw` of its radius, `rate` rad/s); runs low and long; skids, thrown back
  charge: { back: 0.4, squash: 0.12, paw: 0.22, rate: 20, fore: 0.6, long: 0.38, skid: 0.5 },
  blink: { thin: 0.7, tall: 0.35 }, // before it is gone: thin and tall
  howl: { back: 0.4, tall: 0.16, rate: 14, pulse: 0.05 }, // its head thrown back, swelling as it calls
  snap: 0.05, hold: 0.14, // s a blow takes to land in the picture, s it stays there
  back: 0.9, fade: 5, swing: 10, // s it comes back in; how fast the swing past its place dies (a second), rad/s of it
  quick: 50, // a second: how fast the body takes a new pose (a few frames: nothing pops)
  tremble: { rad: 0.035, rate: 55 }, // gathered, it trembles: rad, rad/s
  slump: 0.5, sway: 0.06, // rad an open leader hangs forward, and sways
  stagger: 0.08, // rad a blow of hers rocks it back (a leader stands)
};

const REST = { tilt: 0, sx: 1, sy: 1, sz: 1, fwd: 0, twist: 0 };
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const out = p => 1 - (1 - p) ** 3; // (fast, then settling)
const mix = (a, b, k) => ({ tilt: a.tilt + (b.tilt - a.tilt) * k, sx: a.sx + (b.sx - a.sx) * k, sy: a.sy + (b.sy - a.sy) * k, sz: a.sz + (b.sz - a.sz) * k, fwd: a.fwd + (b.fwd - a.fwd) * k, twist: a.twist + (b.twist - a.twist) * k });
// a body squashed by `q` of its height is as much wider (its bulk stays)
const squash = (q, more = {}) => ({ ...REST, sy: 1 - q, sx: 1 + q * 0.6, sz: 1 + q * 0.6, ...more });

/** One leader's acting: what it does now, and what it has just done. */
export class BossAct {
  constructor() {
    this.was = { swing: -1, slam: -1, feat: -1, dash: false, fly: false, lift: 0, sort: '' };
    /** The blow that has just landed: the pose it snapped from and into, s since. @type {{from:typeof REST, to:typeof REST, t:number} | null} */
    this.done = null;
    this.pose = { ...REST };
    this.side = 1; // which shoulder its next plain blow is thrown from
  }

  /**
   * The pose of this frame, and what has ended in it (pushed to `ends`: boss-fx.js makes the dust of it).
   * @param m  the creature @param S  its kind's numbers @param lies  it has fallen @param {number} dt  s of the picture (0: it stands)
   * @param {number} t  s, for what trembles @param {{kind:string, x:number, y:number, z:number, yaw:number, r:number, power:number}[]} ends
   */
  step(m, S, lies, dt, t, ends) {
    const A = ACT, was = this.was, open = m.open > 0, move = m.act ? MOVES[m.act] : null, sort = move ? move.as : S.feat;
    const reach = (S.shot ? 1.5 : S.range) * (m.k || 1), trem = Math.sin(t * A.tremble.rate) * A.tremble.rad;
    if (!(dt > 0)) return this.pose; // (the picture stands: nothing ends, nothing is missed)
    const end = (kind, to, r, power) => ((this.done = { from: { ...this.pose }, to, t: 0 }), ends.push({ kind, x: m.x, y: m.y, z: m.z, yaw: m.yaw, r, power }));
    // what has just ended (its guard broken, a blow is lost: nothing lands)
    if (!open && dt > 0) {
      if (was.swing >= 0 && m.swing < 0) end('blow', { tilt: A.blow.fore, sy: 1 + A.blow.stretch, sx: 1 - A.blow.stretch * 0.4, sz: 1 - A.blow.stretch * 0.4, fwd: A.blow.reach * reach, twist: -this.side * A.blow.twist * 0.6 }, reach, 0.3), (this.side = -this.side);
      if (was.slam >= 0 && m.slam < 0) end('ring', squash(A.ring.flat, { tilt: A.ring.fore }), slamR(m), 1);
      if (was.feat >= 0 && m.feat < 0 && was.sort === 'slam') end('ring', squash(A.ring.flat, { tilt: A.ring.fore }), FEATS.slam.r + m.r, 0.8);
      if (was.dash && (!m.dash || m.feat >= 0) && was.fly) end('land', squash(A.leap.flat, { tilt: A.leap.fore }), was.r, Math.min(1, 0.25 + was.top / 6));
      if (was.dash && !m.dash && !was.fly) end('skid', squash(A.charge.squash, { tilt: -A.charge.skid }), m.r, 0.3);
    }
    let P = REST, snap = false;
    if (open || lies) (this.done = null), (P = lies ? REST : { ...REST, tilt: A.slump + Math.sin(t * 2) * A.sway, sy: 0.94 });
    else if (m.dash && sort !== 'charge') {
      // in the air: stretched, its nose up as it rises and down as it falls
      const k = clamp01(0.5 - (m.lift - was.lift) / Math.max(1e-3, dt) / 12);
      P = { ...REST, tilt: -A.leap.up + (A.leap.up + A.leap.down) * k, sy: 1 + A.leap.stretch, sx: 1 - A.leap.stretch * 0.4, sz: 1 - A.leap.stretch * 0.4 };
    } else if (m.dash) P = { ...REST, tilt: A.charge.fore, sz: 1 + A.charge.long, sy: 1 - A.charge.long * 0.3, sx: 1 - A.charge.long * 0.25 };
    else if (m.feat >= 0) {
      const p = clamp01(m.feat / (move ? move.winds[m.chain] : FEATS[sort].wind)), a = out(clamp01(p / 0.45));
      if (sort === 'leap') P = squash(A.leap.squash * a, { tilt: A.leap.crouch * a + trem * p });
      else if (sort === 'charge') P = squash(A.charge.squash * a, { tilt: -A.charge.back * a + trem * p, fwd: Math.sin(t * A.charge.rate) * A.charge.paw * m.r * a });
      else if (sort === 'slam') P = { ...REST, tilt: -A.ring.back * a + trem * p, sy: 1 + A.ring.tall * a, sx: 1 - A.ring.tall * 0.3 * a, sz: 1 - A.ring.tall * 0.3 * a };
      else if (sort === 'blink') P = { ...REST, sx: 1 - A.blink.thin * a, sz: 1 - A.blink.thin * a, sy: 1 + A.blink.tall * a };
      else P = { ...REST, tilt: -A.howl.back * a, sy: 1 + A.howl.tall * a + Math.sin(t * A.howl.rate) * A.howl.pulse * a };
    } else if (m.slam >= 0) {
      const p = clamp01(m.slam / RAID.slam.wind), a = out(clamp01(p / 0.45));
      P = { ...REST, tilt: -A.ring.back * a + trem * p, sy: 1 + A.ring.tall * a, sx: 1 - A.ring.tall * 0.3 * a, sz: 1 - A.ring.tall * 0.3 * a };
    } else if (m.swing >= 0) {
      const B = A.blow, p = clamp01(m.swing / S.wind), a = out(clamp01(p / 0.5)), late = clamp01((p - 0.8) / 0.2);
      P = squash(B.squash * a - B.rise * late, { tilt: -B.back * a + trem * p, fwd: -B.coil * m.r * a, twist: this.side * B.twist * a });
    } else if (this.done) {
      // the blow has landed: snapped into it, held, then back, swinging past its place
      const D = this.done, u = (D.t += dt) - A.snap - A.hold;
      snap = u <= 0;
      P = D.t < A.snap ? mix(D.from, D.to, D.t / A.snap) : u <= 0 ? D.to : mix(REST, D.to, Math.exp(-A.fade * u) * Math.cos(A.swing * u));
      if (u > A.back) this.done = null;
    }
    if (m.hit > 0 && !open) P = { ...P, tilt: P.tilt - A.stagger };
    this.pose = snap ? { ...P } : mix(this.pose, P, 1 - Math.exp(-A.quick * dt));
    Object.assign(was, { swing: m.swing, slam: m.slam, feat: m.feat, dash: !!m.dash, fly: !!m.dash && sort !== 'charge', lift: m.lift || 0, sort });
    if (m.dash || m.feat >= 0) (was.r = move && move.r ? moveR(m, move, m.chain) : sort === 'leap' ? FEATS.leap.r : m.r), (was.top = move && move.top ? move.top[m.chain] : FEATS.leap.top);
    return this.pose;
  }
}
