// A creature whose model has bones and clips (Mixamo's: tools/blender/mixamo-rig.py), played by the Sim's state: it
// walks by the way it has gone, winds its blow up with its arm and lets it go in the frame the Sim's blow lands,
// brings both fists down for its blow on a circle, leaps and comes down for a boss's crash, falls when it dies.
// It decides nothing: it reads the creature's state (swing, slam, feat, dash, act, after, dead: the Sim's, or the
// wire's online) and says which clip is shown at which of its seconds.
// It does not care who made the clips, nor how many there are. The names it knows: idle, walk, run, attack (and
// attack2: its plain blows by turns), slam, crash, roar, hit, death (ALIAS: another maker's name for one of them). A
// model says how each is to be played in its `marks`, by the clip's name (in its scene's extras, or given beside the
// file: rigOf): len: s; hit: s, where its blow lands; off, land: s, where it leaves the floor and comes down;
// stride: m one round of its walk or its run carries it at its kind's size. A wind-up is not played by
// the clock but laid over the Sim's own (the clip's 0..hit over the blow's 0..wind): whatever the kind's numbers,
// the arm arrives when the blow does. A clip a model has not is left out: the creature stands or walks through it.
// A kind with no clips never comes here (monster-views.js): it is drawn as it was.
import * as THREE from 'three';
import { RAID, FEATS } from '../shared/config/bestiary.js';
import { MOVES } from '../shared/config/daily.js';

// (the picture's own numbers) near: m from the camera its bones are moved within (further, it rocks whole as a model
// in one piece does: nobody sees an arm there); in, out: a second, how fast a blow's clip takes the body and gives it
// back; squash: the share of a leader's whole-body squash (boss-act.js) left to it as its blow lands; pace: its walk
// or run is played this many times its own speed at most (faster, its legs would blur: better its feet slide a
// little; after her a creature goes as fast as she runs, MON.chase, which is twice the wolf's and the skeleton's
// run: at 1.8 their feet slid 2 cm a step all the chase long, tools/anim-test.js); run: it runs when it goes this many times its walk's own speed; hold: s after a blow's mark the clip is
// its own even if the creature walks on (then the walk takes it back); flinch: the share of the body a flinch takes
export const RIG = { near: 70, in: 26, out: 9, squash: 0.35, pace: 2.1, run: 1.5, hold: 0.45, flinch: 0.7 };
// another maker's names for the clips (tools/blender/mixamo-mon.py: the orc's and the wolf's)
const ALIAS = { die: 'death' };
// which clip a trick is wound up with, by its sort (feats.js; a boss's move is `as` one of them)
const TRICK = { leap: 'crash', slam: 'slam', howl: 'roar', charge: 'roar', blink: 'roar' };

/**
 * The clips of a loaded model and how they are played: {clips: name → AnimationClip, marks: name → {len, hit?, off?,
 * land?, stride?}}; null: it has no clips (a model in one piece).
 * @param g  the loaded file (three.js's GLTF) @param [given]  its marks, if they are kept beside the file and not in it
 */
export function rigOf(g, given) {
  if (!g.animations || !g.animations.length) return null;
  let said = given || {};
  try {
    if (!given) said = JSON.parse(g.scene.userData.marks || '{}');
  } catch {}
  const clips = {}, marks = {};
  for (const c of g.animations) {
    const name = ALIAS[c.name] || c.name;
    (clips[name] = c), (marks[name] = { ...said[c.name], len: c.duration });
  }
  // (a skinned body is culled by the ball of its pose at rest: mid-blow it would vanish at the screen's edge. A ball
  // its arms cannot leave, once, for every copy)
  g.scene.traverse(o => {
    if (!o.isSkinnedMesh) return;
    o.geometry.computeBoundingBox();
    const box = o.geometry.boundingBox;
    o.boundingSphere = new THREE.Sphere(box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3()).length() * 0.75);
  });
  return { clips, marks, Player: MonsterRig };
}

export class MonsterRig {
  /** @param model  a copy of the model, its own skeleton (SkeletonUtils.clone) @param {{clips: any, marks: any}} rig */
  constructor(model, rig) {
    this.marks = rig.marks;
    this.mixer = new THREE.AnimationMixer(model);
    /** @type {Record<string, THREE.AnimationAction>} every clip runs all the time, by a weight and a second set here */
    this.acts = {};
    for (const [name, clip] of Object.entries(rig.clips)) {
      const a = (this.acts[name] = this.mixer.clipAction(clip));
      a.play();
      a.weight = name === 'idle' ? 1 : 0;
    }
    this.now = ''; // the blow's or the fall's clip shown ('': it stands or walks)
    this.at = 0; // s of it
    this.laid = false; // it is laid over the Sim's wind-up (then let go from its mark)
    this.air = 0; // s in the air
    this.fly = false; // it is in the air (then it comes down at its clip's `land`)
    this.idle = 0; // s of its standing
    this.gone = -1; // m it had gone at the last frame (-1: the first)
    this.pace = 0; // rounds of its walk gone through
    this.runs = 0; // 0: it walks, 1: it runs
    this.was = { swing: -1, hit: 0 };
    this.side = 1; // which of its plain blows it struck last (the first is `attack`)
    this.awake = true;
  }

  /** Its bones' texture is given back (drop.js freeBones does it for the model; this lets the clips go). */
  drop() {
    this.mixer.stopAllAction();
  }

  /** Is its death a clip of its own (then the view does not lay it on its side)? */
  get dies() {
    return this.now === 'death';
  }

  /** The share of a leader's whole-body squash left to it as its blow lands. */
  get squash() {
    return RIG.squash;
  }

  /** Is it in a clip of a blow, a trick or a flinch (then the view adds no lean of its own)? */
  get busy() {
    return this.now !== '';
  }

  /**
   * One frame. @param m  the creature @param S  its kind's numbers @param {number} dt  s of the picture
   * @param {number} walked  m it has gone so far @param {number} going  0: it stands, 1: it walks
   * @param {number} away  m from the camera @param {boolean} lead  a leader (it does not flinch)
   * @returns {boolean} its bones were moved (false: far, the view rocks it whole)
   */
  step(m, S, dt, walked, going, away, lead) {
    this.awake = away < RIG.near * Math.max(1, m.k || 1);
    if (!this.awake) return false;
    const M = this.marks, A = this.acts, move = m.act ? MOVES[m.act] : null, sort = move ? move.as : S.feat;
    const lay = (name, upto, p) => ((this.now = name), (this.at = upto * Math.min(1, Math.max(0, p))), (this.laid = true));
    const end = n => (M[n].off !== undefined ? M[n].off : M[n].hit !== undefined ? M[n].hit : M[n].len);
    const trick = TRICK[sort], was = this.now, laid = this.laid;
    this.laid = false;
    if (m.dead > 0) {
      if (A.death && this.now !== 'death') (this.now = 'death'), (this.at = 0);
      else if (!A.death) this.now = '';
    } else if (m.open > 0) this.now = ''; // (its guard broken: whatever it was at is lost; the view hangs it forward)
    else if (m.dash && sort === 'leap' && A.crash) {
      // in the air: from where it left the floor to where it comes down, over the flight's own time
      const T = move ? move.time[m.chain] : FEATS.leap.time;
      this.air = was === 'crash' && !laid ? this.air + dt : 0;
      (this.now = 'crash'), (this.at = M.crash.off + (M.crash.land - M.crash.off) * Math.min(1, this.air / T)), (this.fly = true);
    } else if (m.feat >= 0 && A[trick]) lay(trick, end(trick), m.feat / (move ? move.winds[m.chain] : FEATS[sort].wind));
    else if (m.slam >= 0 && A.slam) lay('slam', end('slam'), m.slam / RAID.slam.wind);
    else if (m.swing >= 0 && A.attack) {
      if (this.was.swing < 0) this.side = A.attack2 ? 1 - this.side : 0;
      lay(this.side ? 'attack2' : 'attack', end(this.side ? 'attack2' : 'attack'), m.swing / S.wind);
    } else if (this.now) {
      // let go: from its mark on by the clock (the blow has landed; it holds, and comes back), then it stands again
      if (laid) this.at = Math.max(this.at, end(this.now));
      else if (this.fly) (this.at = Math.max(this.at, M.crash.land)), (this.fly = false);
      // (it walks on before the clip has come back: the walk takes the body, or its feet would slide)
      if (this.now !== 'death' && ((this.at += dt) >= M[this.now].len - 1 / RIG.out || (going > 0.6 && this.at > end(this.now) + RIG.hold))) this.now = '';
    } else if (m.hit > 0 && !this.was.hit && A.hit && !lead && going < 0.5) (this.now = 'hit'), (this.at = 0);
    if (this.now === 'death') this.at = Math.min(M.death.len, this.at + (was === 'death' ? dt : 0));
    if (!m.dash) this.fly = false;
    this.was.swing = m.swing;
    this.was.hit = m.hit;

    // its legs: by the way gone (its feet do not slide), at its size; never faster than RIG.pace times the clip's own
    // speed; a model with a run runs when it goes faster than its walk does
    const went = this.gone < 0 ? 0 : Math.max(0, walked - this.gone), size = m.k || 1;
    this.gone = walked;
    if (A.walk) {
      const walkM = M.walk, fast = !!A.run && dt > 0 && went / dt > ((walkM.stride || 2) * size / walkM.len) * RIG.run, L = fast ? M.run : walkM;
      this.runs += ((fast ? 1 : 0) - this.runs) * (1 - Math.exp(-RIG.out * dt));
      this.pace = (this.pace + Math.min(went / ((L.stride || 2) * size), (RIG.pace * dt) / L.len)) % 1;
    }
    // every clip's weight goes to what it should be: the blow's clip takes the body fast and gives it back slowly
    this.idle += dt;
    const walk = A.walk ? going : 0, k = 1 - Math.exp(-(this.now ? RIG.in : RIG.out) * dt), top = this.now === 'hit' ? RIG.flinch : 1;
    for (const name in A) {
      const a = A[name], base = name === 'walk' ? walk * (1 - this.runs) : name === 'run' ? walk * this.runs : name === 'idle' ? 1 - walk : 0;
      const want = this.now ? (name === this.now ? top : base * (1 - top)) : base;
      a.weight += (want - a.weight) * k;
      if (name === this.now) a.time = Math.min(this.at, M[name].len - 1e-3);
      else if (name === 'walk' || name === 'run') a.time = this.pace * M[name].len;
      else if (name === 'idle') a.time = this.idle % M.idle.len;
    }
    this.mixer.update(0);
    return true;
  }
}
