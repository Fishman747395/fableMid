// A spirit is a flame: what its fire does, from the Sim's state. No bones (monster-rig.js is for bodies): a spirit
// burns. This file says, frame by frame, HOW it burns: how fast its tongues go, how far it is drawn in, how bright,
// how much of it has burnt away, and what sparks leave it. It draws nothing (wisp-fx.js does, from these numbers) and
// decides nothing: it reads the creature's state (swing, feat, dash, hit, dead: the Sim's, or the wire's online).
//   the blue one: a cold caster. It hovers calmly; winding its shot up it draws in, brightens and pulses, and in the
//     very frame the Sim's blow lands (the shot leaves it) it flares and is kicked back; its blink: it gutters out
//     while the trick is wound up and flares up where it comes out.
//   the red one: a hot biter. It never stands still; its short wind-up rears back and stretches, the bite is a lunge
//     of flame in the frame the blow lands; its charge is wound up coiled back, then it streams like a comet.
//   both: struck, the flame gutters and shudders; killed, it bursts into embers and burns away where it hung (it
//     never falls over); thrown down, it burns low.
import { FEATS } from '../shared/config/bestiary.js';

/**
 * The picture's own numbers, one set a kind (m are for a spirit of size 1; s; rad).
 *   rate: its tongues' speed at rest (1: a calm fire); sway, lick: m its tongues sway aside and lick upward;
 *   hover: [times in 2π s, m] it rises and sinks; jitter: [times in 2π s, m] a quick tremble over that;
 *   glow: times its own light at rest; shed: sparks a second at rest; lean: m its tongues are swept back as it goes;
 *   wind: its plain blow wound up (0 → 1 over the Sim's wind-up): in: the share its body draws in; tall: the share
 *     it grows taller; back: m it draws back; rear: rad it tips back; glow: its light, + this; pulse: the share its
 *     light beats by; rate: its tongues, + this many times faster; pull: how far its tongues are drawn to its core;
 *   flare: the blow landed, for `for` s (1 → 0): swell: the share it swells; glow: + this; kick: m it is thrown
 *     (− back: a shot's recoil; + forward: a bite's lunge); long: the share it stretches along its way; tip: rad it
 *     tips forward; sparks: how many leave it;
 *   out: its blink wound up: left: the share of its size left as it is gone; burn: the share burnt away by then;
 *   back: where it comes out, for `for` s: from: the size it flares up from; over: the share it overshoots; glow: + this;
 *   coil: its charge wound up (as `wind`); comet: its charge under way: tip: rad it lies back (its tongues behind
 *     it); long, thin: it stretches and narrows by these shares; glow: + this; shed: sparks a second; rate: as above;
 *   hurt: struck, for `for` s: small: the share it shrinks; dim: the share of its light lost; shake: times its sway;
 *   die: swell: s it swells before it bursts (to 1 + `by`); for: s till nothing is left; sparks: how many fly.
 */
export const WISP = {
  wispBlue: {
    rate: 1, sway: 0.03, lick: 0.09, hover: [1.3, 0.12], jitter: [0, 0], glow: 1.1, shed: 2.5, lean: 0.1,
    wind: { in: 0.3, tall: -0.1, back: 0, rear: 0, glow: 0.9, pulse: 0.3, rate: 2.2, pull: 1 },
    flare: { for: 0.3, swell: 0.3, glow: 1.0, kick: -0.34, long: 0, tip: -0.18, sparks: 9 },
    out: { left: 0.12, burn: 0.8 }, back: { for: 0.32, from: 0.15, over: 0.28, glow: 0.9 },
    coil: { in: 0.1, tall: 0.1, back: 0.2, rear: 0.2, glow: 0.8, pulse: 0.2, rate: 2, pull: 0.5 },
    comet: { tip: 1.05, long: 0.5, thin: 0.22, glow: 0.7, shed: 60, rate: 3 },
    hurt: { for: 0.3, small: 0.26, dim: 0.5, shake: 3 }, die: { swell: 0.1, by: 0.3, for: 0.85, sparks: 26 },
  },
  wispRed: {
    rate: 2.3, sway: 0.045, lick: 0.14, hover: [3.1, 0.05], jitter: [17, 0.022], glow: 1.2, shed: 7, lean: 0.3,
    wind: { in: 0.14, tall: 0.3, back: 0.3, rear: 0.38, glow: 0.9, pulse: 0.15, rate: 2.5, pull: 0.3 },
    flare: { for: 0.2, swell: 0.22, glow: 1.1, kick: 0.6, long: 0.7, tip: 0.5, sparks: 10 },
    out: { left: 0.12, burn: 0.8 }, back: { for: 0.28, from: 0.15, over: 0.3, glow: 0.9 },
    coil: { in: 0.18, tall: 0.34, back: 0.45, rear: 0.45, glow: 0.9, pulse: 0.35, rate: 3.5, pull: 0.6 },
    comet: { tip: 1.15, long: 0.75, thin: 0.3, glow: 0.9, shed: 110, rate: 4 },
    hurt: { for: 0.26, small: 0.24, dim: 0.5, shake: 3.5 }, die: { swell: 0.08, by: 0.32, for: 0.75, sparks: 30 },
  },
};
// the share of a wind-up that must have been seen for its end to be the blow (online the last steps of it may not be
// sent); in, out: a second, how fast its charge's look takes it and lets it go; low: thrown down, the height left
const SEEN = 0.5, COMET = { in: 30, out: 7 }, LOW = { tall: 0.55, glow: 0.55 };

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

/** Is this kind a flame (it has a line in WISP)? */
export const isWisp = kind => kind in WISP;

/**
 * @typedef {object} Flame  how a spirit burns in this frame
 * @property {boolean} seen  false: nothing of it is left (it has burnt away)
 * @property {number} sx  its width, times its size  @property {number} sy  its height  @property {number} sz  its length along its way
 * @property {number} dy  m it hangs over its place in the air  @property {number} dz  m before (+) or behind (−) its place
 * @property {number} tilt  rad it tips forward (+) or lies back (−)
 * @property {number} phase  its tongues' own clock  @property {number} sway  m they sway  @property {number} lick  m they lick up
 * @property {number} pull  0..1: its tongues drawn in to its core  @property {number} lean  m its tongues are swept back
 * @property {number} glow  times its own light  @property {number} hot  0..1: white-hot  @property {number} burn  0..1: burnt away
 * @property {number} shed  sparks a second it sheds  @property {number} stream  0..1: its sparks stream behind it (its charge)
 * @property {'' | 'shot' | 'bite' | 'out' | 'in' | 'hurt' | 'burst'} spit  the sparks that leave it in this very frame
 * @property {number} sparks  how many  @property {{x: number, y: number, z: number} | null} from  where an `out` leaves from
 */

export class WispLife {
  /** @param {string} kind  wispBlue | wispRed @param {number} [seed]  its own number: no two burn in step */
  constructor(kind, seed = 0) {
    this.K = WISP[kind];
    this.bite = this.K.flare.kick > 0; // (its blow is a lunge, not a shot)
    this.seed = seed;
    this.clock = 0; // s it has burnt (its hover goes by it)
    this.phase = seed * 7.3; // its tongues' clock (it runs faster when the fire is roused)
    this.flare = -1; // s since its blow landed (-1: none)
    this.hurt = -1; // s since it was struck
    this.back = -1; // s since it came out of its blink
    this.dead = -1; // s since it was killed
    this.comet = 0; // 0..1: it streams (its charge)
    this.was = { swing: -1, feat: -1, hit: 0, x: 0, y: 0, z: 0, set: false };
    /** @type {Flame} */
    this.now = { seen: true, sx: 1, sy: 1, sz: 1, dy: 0, dz: 0, tilt: 0, phase: 0, sway: 0, lick: 0, pull: 0, lean: 0, glow: 1, hot: 0, burn: 0, shed: 0, stream: 0, spit: '', sparks: 0, from: null };
  }

  /**
   * One frame. @param m  the creature (or the pet): swing, feat, dash, hit, dead, x, y, z; what a pet has not is none
   * @param S  its kind's numbers (wind, feat) @param {boolean} lies  it has fallen (killed, or thrown down)
   * @param {number} dt  s of the picture (0: the picture stands) @param {number} going  0: it hangs, 1: it goes
   * @returns {Flame}
   */
  step(m, S, lies, dt, going = 0) {
    const K = this.K, was = this.was, F = this.now, sort = S.feat, trick = FEATS[sort];
    const swing = m.swing >= 0 ? m.swing : -1, feat = m.feat >= 0 ? m.feat : -1, dead = m.dead > 0;
    const ail = m.ail || {}, held = ail.stun > 0 || ail.sleep > 0 || ail.fear > 0, struck = m.hit > 0 && !(was.hit > 0);
    F.spit = '', F.sparks = 0, F.from = null;
    const spit = (kind, n) => ((F.spit = kind), (F.sparks = n));

    // what has just happened (the Sim's state a frame ago against now)
    if (dead && this.dead < 0) (this.dead = 0), (this.flare = this.back = -1), spit('burst', K.die.sparks);
    else if (!dead && this.dead >= 0) this.dead = -1; // (it is up again: a pet raised)
    else if (dead) this.dead += dt;
    if (!dead) {
      // (its blow landed: its wind-up was well under way and nothing took it from it; a blink's own blow begins at
      // once where it comes out, so a wind-up that begins is never a blow)
      const landed = was.swing >= S.wind * SEEN && swing < 0 && !held && !struck;
      const came = was.feat >= 0 && feat < 0 && sort === 'blink' && !held && was.set;
      if (landed) (this.flare = 0), spit(this.bite ? 'bite' : 'shot', K.flare.sparks);
      else if (this.flare >= 0 && (this.flare += dt) > K.flare.for) this.flare = -1;
      if (came) (this.back = 0), (F.from = { x: was.x, y: was.y, z: was.z }), spit('in', 10);
      else if (this.back >= 0 && (this.back += dt) > K.back.for) this.back = -1;
      if (struck) (this.hurt = 0), F.spit || spit('hurt', 5);
      else if (this.hurt >= 0 && (this.hurt += dt) > K.hurt.for) this.hurt = -1;
    }
    this.comet += ((m.dash && sort === 'charge' && !dead ? 1 : 0) - this.comet) * ease(m.dash ? COMET.in : COMET.out, dt);
    Object.assign(was, { swing, feat, hit: m.hit || 0, x: m.x, y: m.y, z: m.z, set: true });

    // at rest: it hovers, its tongues go, it is swept back a little as it goes
    this.clock += dt;
    let sx = 1, sy = 1, sz = 1, dz = 0, tilt = 0, glow = K.glow, rate = K.rate, sway = K.sway, pull = 0, hot = 0, burn = 0, shed = K.shed;
    const dy = Math.sin(this.clock * K.hover[0] + this.seed) * K.hover[1] + Math.sin(this.clock * K.jitter[0] + this.seed * 3) * K.jitter[1];
    // a wind-up: its plain blow's, or its charge's (0 → 1 over the Sim's own seconds)
    const wound = (A, g) => {
      (sx *= 1 - A.in * g), (sz *= 1 - A.in * g), (sy *= 1 + A.tall * g), (dz -= A.back * g), (tilt -= A.rear * g);
      (glow += A.glow * g), (rate += A.rate * g), (pull = Math.max(pull, A.pull * g));
      glow *= 1 + A.pulse * g * Math.sin(this.phase * 9); // (its core beats, faster as the blow comes)
    };
    if (swing >= 0) wound(K.wind, clamp01(swing / S.wind));
    if (feat >= 0 && sort === 'charge') wound(K.coil, clamp01(feat / trick.wind));
    // its blink wound up: it gutters out
    if (feat >= 0 && sort === 'blink') {
      const g = clamp01(feat / trick.wind), left = 1 - (1 - K.out.left) * g * g;
      (sx *= left), (sy *= left), (sz *= left), (burn = K.out.burn * g), (rate += 3 * g), (sway *= 1 + 2 * g);
      glow *= 1 - 0.6 * g * (0.5 + 0.5 * Math.sin(this.clock * 45)); // (it flickers as it goes)
    }
    // where it comes out: it flares up from next to nothing, past its size, and settles
    if (this.back >= 0) {
      const a = this.back / K.back.for, up = a < 0.35 ? a / 0.35 : 1, over = a < 0.35 ? 0 : Math.sin(((a - 0.35) / 0.65) * Math.PI) * K.back.over;
      const s = K.back.from + (1 - K.back.from) * up + over;
      (sx *= s), (sy *= s), (sz *= s), (glow += K.back.glow * (1 - a)), (hot = Math.max(hot, 1 - a)), (burn = Math.max(burn, K.out.burn * (1 - up)));
    }
    // its charge under way: a comet, its tongues behind it
    if (this.comet > 0.001) {
      const c = this.comet, C = K.comet;
      (tilt -= C.tip * c), (sy *= 1 + C.long * c), (sx *= 1 - C.thin * c), (sz *= 1 - C.thin * c), (glow += C.glow * c), (rate += C.rate * c), (hot = Math.max(hot, 0.35 * c));
      shed += C.shed * c;
    }
    // the blow has landed: the flare, at its most in the very frame
    if (this.flare >= 0) {
      const k = (1 - this.flare / K.flare.for) ** 2, A = K.flare;
      (sx *= 1 + A.swell * k), (sy *= 1 + A.swell * k), (sz *= (1 + A.swell * k) * (1 + A.long * k)), (dz += A.kick * k), (tilt += A.tip * k);
      (glow += A.glow * k), (hot = Math.max(hot, k)), (pull *= 1 - k);
    }
    // struck: it gutters and shudders
    if (this.hurt >= 0) {
      const k = 1 - this.hurt / K.hurt.for, A = K.hurt;
      (sx *= 1 - A.small * k), (sy *= 1 - A.small * k), (sz *= 1 - A.small * k), (glow *= 1 - A.dim * k), (sway *= 1 + A.shake * k), (rate += 4 * k);
    }
    // thrown down (not killed): it burns low
    if (lies && !dead) (sy *= LOW.tall), (glow *= LOW.glow), (shed = 0);
    // killed: it swells, bursts and burns away where it hung
    if (this.dead >= 0) {
      const D = K.die, d = this.dead, a = d < D.swell ? 0 : clamp01((d - D.swell) / (D.for - D.swell)), s = 1 + D.by * clamp01(d / D.swell) + 0.2 * a;
      (sx = sy = sz = s), (dz = tilt = pull = 0), (burn = a), (hot = 1 - a), (glow = K.glow + 1.0 * (1 - a)), (rate = K.rate + 3), (shed = 0);
      sway = K.sway * (1 + 2 * a);
    }
    this.phase += dt * rate;
    return Object.assign(F, {
      seen: !(this.dead >= 0 && burn >= 1), sx, sy, sz, dy: this.dead >= 0 ? F.dy : dy, dz, tilt, phase: this.phase, sway, lick: K.lick * (1 + (rate - K.rate) * 0.25) * (1 - pull * 0.5),
      pull, lean: K.lean * going * (1 - this.comet), glow, hot, burn, shed, stream: this.comet,
    });
  }
}
