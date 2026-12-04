// She cuts as she runs: her blow's clip takes her body from the waist up, her legs go on with the ground.
// One clip moves her whole skeleton, so a blow struck on the move stood her legs still and slid her along. Here a
// clip is cut in two by its bones' names: `<clip>.low` (her hips and legs) and `<clip>.up` (her spine, arms, head),
// each a clip of its own that the view shows beside the other half of another (views.js); and her arms alone
// (`<clip>.arms`), for a pose of theirs laid over another clip.
// A blow's upper half would lose the turn of her hips (in a cut she turns her whole body into it, to shoot she stands
// side-on), and it would lean as her run leans (her bow aimed at the ground): so her hips' turn in the blow is given
// to the lowest bone of her spine (in the clip's half, upOf), and what her running hips lean by is taken off it
// again as she is drawn (Waist). Her body above her waist then stands in the world as in a blow struck standing.
import * as THREE from 'three';

export const SPLIT = {
  low: ['Hips', 'UpLeg', 'Leg', 'Foot', 'Toe'], // a bone whose name carries one of these is her legs' (Meshy's skeleton: tools/hf/heroes.py)
  arms: ['Shoulder', 'Arm', 'Hand'], // and one of these: her arms' (her shoulders with them)
  hips: 'Hips', spine: 'Spine02', // the bone her blow turns her by, and the lowest of her spine (Meshy numbers it from the top), which takes that turn
  carry: 1, // the share of her hips' turn in a blow given to her spine when her legs are another clip's
  upright: 0.85, // the share of her running hips' lean taken off her spine during such a blow (the rest: she still leans into her run a little)
};

const boneOf = track => THREE.PropertyBinding.parseTrackName(track.name).nodeName;
const isLow = name => SPLIT.low.some(part => name.includes(part));

/** A clip's arms alone: `<name>.arms` (her standing pose's, laid over her run so that her arms carry what she holds: views.js CARRY). @param clip */
export const armsOf = clip => new THREE.AnimationClip(clip.name + '.arms', clip.duration, clip.tracks.filter(t => SPLIT.arms.some(part => boneOf(t).includes(part))));

/** A clip's legs: `<name>.low`. @param clip  three.js AnimationClip */
export const lowOf = clip => new THREE.AnimationClip(clip.name + '.low', clip.duration, clip.tracks.filter(t => isLow(boneOf(t))));

/**
 * A clip from the waist up: `<name>.up`, a share of her hips' turn given to her spine.
 * @param clip  three.js AnimationClip @param rest  her hips' turn as her model stands at rest (a quaternion)
 */
export function upOf(clip, rest) {
  const tracks = clip.tracks.filter(t => !isLow(boneOf(t)));
  const hips = clip.tracks.find(t => t.name === SPLIT.hips + '.quaternion'), at = tracks.findIndex(t => t.name === SPLIT.spine + '.quaternion');
  if (hips && at >= 0) {
    const spine = tracks[at], turn = hips.createInterpolant(), values = new Float32Array(spine.values.length);
    const back = rest.clone().invert(), none = new THREE.Quaternion(), q = new THREE.Quaternion(), own = new THREE.Quaternion();
    for (let i = 0; i < spine.times.length; i++) {
      // (how her hips are turned from rest at this moment, a share of it, then her spine's own turn)
      q.fromArray(turn.evaluate(spine.times[i])).premultiply(back);
      none.identity().slerp(q, SPLIT.carry).multiply(own.fromArray(spine.values, i * 4)).toArray(values, i * 4);
    }
    tracks[at] = new THREE.QuaternionKeyframeTrack(spine.name, spine.times, values);
  }
  return new THREE.AnimationClip(clip.name + '.up', clip.duration, tracks);
}

const lean = new THREE.Quaternion(), none = new THREE.Quaternion();

/**
 * Her waist in a blow struck on the move: her spine is turned back by what her running hips lean, so her blow is
 * aimed as it is standing. Laid over the clip's pose after the mixer and taken off before it runs again (as her
 * breath is, hero-life.js: the mixer writes a bone only when its clip's value has changed).
 */
export class Waist {
  /** @param root  her model */
  constructor(root) {
    this.hips = root.getObjectByName(SPLIT.hips) || null;
    this.spine = root.getObjectByName(SPLIT.spine) || null;
    this.rest = this.hips ? this.hips.quaternion.clone() : null; // her hips' turn as her model stands at rest
    this.kept = new THREE.Quaternion(); // her spine as the clips had it
    this.on = false;
  }

  undo() {
    if (this.on) (this.spine.quaternion.copy(this.kept), (this.on = false));
  }

  /** @param {number} share  how much of her is a blow's upper half now (0: none, her spine is the clips') */
  pose(share) {
    if (!this.hips || !this.spine || share <= 0) return;
    this.kept.copy(this.spine.quaternion);
    this.on = true;
    // (her hips now, back to rest: hips⁻¹ × rest; a share of it before her spine's own turn)
    lean.copy(this.hips.quaternion).invert().multiply(this.rest);
    this.spine.quaternion.premultiply(none.identity().slerp(lean, Math.min(1, share) * SPLIT.upright));
  }
}
