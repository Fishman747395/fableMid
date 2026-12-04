// Her legs go by the ground she covers: the picture's own, the Sim knows nothing of it.
// Her model's walk and run are clips made in place, by somebody who did not know how fast she goes: played by the
// clock, her walk's feet go 1.2 m/s over a ground that goes 5.5 (they skate), and her run is a little off too.
// So her legs are not played by the clock:
//   which clip   by her real speed, not by the key held: slower than GAIT.run she walks, faster she runs (her «walk»
//                of 5.5 m/s is a jog: her run's clip, turned slower), one giving way to the other with their left
//                feet coming down together
//   how fast     by the way she has gone: each metre turns the clips on by as much as their planted foot goes back
//                in it (measured from the clips themselves as her model is dressed: no number of a clip is typed
//                here). A clip whose planted foot goes unevenly is turned on unevenly, so the foot stands (plant)
// A model with no run of its own walks the faster. No luck, no clock: the same way gone gives the same legs.
import * as THREE from 'three';

export const GAIT = {
  cycles: { walk: 3, run: 1 }, // rounds of her legs (two steps) in each clip (Meshy's walk is three rounds long)
  feet: [['LeftToeBase'], ['RightToeBase']], // where a foot stands: the ball of it, left and right (her heel is up as she runs)
  n: 48, // a round of a clip is measured at this many moments
  lift: 0.09, // m: a foot no higher than this over the lowest it gets in the clip stands on the ground (running, she lands on her toes)
  plant: 1, // how much of a planted foot's unevenness is followed (0: the clip is turned on evenly, 1: wholly by its foot)
  even: [0.4, 2.5], // and no slower or faster than this many times its even speed (a clip turned on in jerks is seen too)
  pace: 1.6, // her legs go round this many times their clips' own pace at most (faster, they would blur: her feet slide the rest)
  // faster than `run` m/s she runs, slower she walks (± slack). Her walk's own speed is 1.4 m/s and her run's 7.8, and
  // she has no jog between them: a run played slowly reads as long careful strides, a walk played fast as a blur, so
  // the run begins early. (The two blended into a jog was tried: their feet stand at different moments of a round,
  // and blended they stood at none: 2..4 cm of slide a step whichever way the rounds were laid on each other.)
  run: 2.4, slack: 0.3,
  ease: 12, // a second: how fast her walk gives way to her run and back
  slow: 0.2, // m/s: slower than this she does not step (her legs wait where they are)
  piece: 1 / 120, // s: a frame's way is turned in pieces no longer than this
};

const at = new THREE.Vector3();

/**
 * How a clip of her legs goes over the ground, measured from the clip on her own bones.
 * @param anim  hero-anim.js HeroAnim (its mixer poses her) @param root  her model @param {string} name  the clip
 * @returns {{dur:number, cycles:number, stride:number, rate:Float32Array, down:number}}  dur: s of the clip; stride:
 *   m a round of her legs carries her; rate: m of ground for a whole round, at each of the round's moments (its mean
 *   is the stride); down: the share of the first round at which her left foot comes down
 */
export function measure(anim, root, name) {
  const a = anim.acts[name], dur = a.getClip().duration, cycles = GAIT.cycles[name] || 1, N = GAIT.n * cycles;
  const feet = GAIT.feet.map(side => side.map(b => root.getObjectByName(b)).filter(Boolean));
  const kept = {};
  for (const k in anim.acts) (kept[k] = [anim.acts[k].weight, anim.acts[k].time]), (anim.acts[k].weight = 0);
  a.weight = 1;
  // where each foot is at each moment: how high its lowest bone, how far ahead of her (her model looks along +z)
  const y = [new Float32Array(N), new Float32Array(N)], z = [new Float32Array(N), new Float32Array(N)];
  let floor = Infinity;
  for (let i = 0; i < N; i++) {
    a.time = (i / N) * dur;
    anim.mixer.update(0);
    root.updateMatrixWorld(true);
    feet.forEach((side, f) => {
      y[f][i] = Infinity;
      for (const b of side) {
        root.worldToLocal(b.getWorldPosition(at));
        if (at.y < y[f][i]) (y[f][i] = at.y), (z[f][i] = at.z);
      }
      floor = Math.min(floor, y[f][i]);
    });
  }
  for (const k in anim.acts) [anim.acts[k].weight, anim.acts[k].time] = kept[k];
  anim.mixer.update(0); // (with no clip shown her bones go back to where they were: she is not left in a step)
  // the planted foot goes back as the ground does: m of ground for a whole round, where a foot stands
  const raw = new Float32Array(N), on = new Uint8Array(N);
  let sum = 0, n = 0, down = -1;
  for (let i = 0; i < N; i++) {
    const p = (i + N - 1) % N, q = (i + 1) % N, f = y[0][i] <= y[1][i] ? 0 : 1;
    if (down < 0 && y[0][i] <= floor + GAIT.lift && y[0][p] > floor + GAIT.lift) down = (i / GAIT.n) % 1;
    if (y[f][i] > floor + GAIT.lift || y[f][p] > floor + GAIT.lift || y[f][q] > floor + GAIT.lift) continue;
    raw[i] = ((z[f][p] - z[f][q]) / 2) * GAIT.n;
    if (raw[i] > 0) (on[i] = 1), (sum += raw[i]), n++;
  }
  // (in the air, and where the clip's foot goes forward, the ground goes by at the round's own speed)
  const stride = n ? sum / n : 1, rate = new Float32Array(N), [lo, hi] = GAIT.even;
  for (let i = 0; i < N; i++) rate[i] = stride * (1 + GAIT.plant * (Math.min(hi, Math.max(lo, on[i] ? raw[i] / stride : 1)) - 1));
  // (smoothed over its neighbours: a clip's keys are a thirtieth of a second apart, its foot's speed steps between them)
  const soft = rate.map((_, i) => (rate[(i + N - 1) % N] + 2 * rate[i] + rate[(i + 1) % N]) / 4);
  return { dur, cycles, stride, rate: soft, down: Math.max(0, down) };
}

const rateAt = (M, phase) => {
  const N = M.rate.length, x = ((((phase / M.cycles) % 1) + 1) % 1) * N, i = Math.floor(x) % N, k = x - Math.floor(x);
  return M.rate[i] * (1 - k) + M.rate[(i + 1) % N] * k;
};

/** Her legs: where in their round they are, how much of her run is in her gait. One for each model of hers. */
export class HeroGait {
  /** @param anim  hero-anim.js HeroAnim @param root  her model */
  constructor(anim, root) {
    this.walk = anim.acts.walk ? measure(anim, root, 'walk') : null;
    this.run = anim.acts.run ? measure(anim, root, 'run') : this.walk; // (a model with no run of its own walks the faster)
    this.both = !!anim.acts.walk && !!anim.acts.run;
    // (her run's round is turned so that its left foot comes down when her walk's does: blended, they step together)
    this.lead = this.both ? this.run.down - this.walk.down : 0;
    this.phase = 0; // rounds of her legs gone through
    this.runs = false; // she runs (else she walks)
    this.share = 0; // 0: her walk is shown, 1: her run (between: one gives way to the other)
    this.fresh = true; // she has not gone yet since she last stood or was dressed: her gait is taken at once
  }

  /** Does she run at `v` m/s (else she walks)? Between the two a little way is left, so that she does not flicker from one to the other. */
  runsAt(v) {
    return this.both && v > GAIT.run + (this.runs ? -GAIT.slack : GAIT.slack);
  }

  /** She stands: her next step is taken as the speed then asks, with nothing of this one left. */
  rest() {
    this.fresh = true;
  }

  /**
   * One frame of her going. @param {number} v  m/s over the ground @param {number} dt  s
   * @returns {{share:number, walk:number, run:number}}  the share of her run, and the second of each clip to show
   */
  step(v, dt) {
    const A = this.walk, B = this.run;
    this.runs = this.runsAt(v);
    this.share = this.fresh ? +this.runs : this.share + (+this.runs - this.share) * (1 - Math.exp(-GAIT.ease * dt));
    this.fresh = false;
    const s = this.share, round = (1 - s) * (A.dur / A.cycles) + s * (B.dur / B.cycles);
    // (never faster than GAIT.pace times the gait's own speed: the rest of her way her feet slide)
    const top = (GAIT.pace * ((1 - s) * A.stride + s * B.stride)) / round;
    if (v > GAIT.slow) {
      // (in pieces no longer than GAIT.piece, the ground's rate taken at the middle of each: at a run a frame is a
      // tenth of a round, and the rate at its start alone would run past a foot that has just come down; so a slow
      // frame and a fast one turn her legs alike)
      const n = Math.max(1, Math.ceil(dt / GAIT.piece)), went = (Math.min(v, top) * dt) / n, rate = at => (1 - s) * rateAt(A, at) + s * rateAt(B, at + this.lead);
      for (let i = 0; i < n; i++) this.phase += went / rate(this.phase + (0.5 * went) / rate(this.phase));
    }
    const sec = (M, phase) => ((((phase / M.cycles) % 1) + 1) % 1) * M.dur;
    return { share: s, walk: sec(A, this.phase), run: sec(B, this.phase + this.lead) };
  }
}
