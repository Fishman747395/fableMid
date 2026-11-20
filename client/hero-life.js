// She is alive while she stands: the picture's own, the Sim knows nothing of it.
//   what she does   after some seconds of standing her calm idle gives way, now and then, to another clip her model
//                   has (idle2: she looks about her; idle3), one in turn, blended in and out, and back to the calm one
//   her head        turns, with her neck, to what she looks at: a creature or a person near her, else where the
//                   camera looks; within what a neck can do, eased, never in a jerk
//   her breath      her chest rises and sinks, always (deeper while she stands)
// Her head and her breath are laid over the clip's pose after the mixer has set her bones, and taken off again
// before it sets them next (undo): three.js's mixer writes a bone only when its clip's value has changed, so over a
// pose that stands (the game paused, a blow held) what is laid would pile up frame after frame. No luck: the same
// standing gives the same picture.
import * as THREE from 'three';

export const IDLE = {
  after: 6, // s she stands before she first does something
  gaps: [7, 11, 9, 14], // s of calm between two things she does, in turn
  clips: ['idle2', 'idle3'], // what she does, in turn (those her model has)
  fade: 0.5, // s: the calm idle blends into what she does, and back
  head: {
    yaw: 1.1, // rad: her head turns this far to a side at most (with her neck)
    behind: 2.4, // rad: what is further round than this is behind her: she looks ahead
    up: 0.4, down: 0.35, // rad: and this far up and down
    neck: 0.4, // the share of the turn her neck takes (the rest is her head's)
    rate: 4, // a second: how fast her head goes to where it should be
    eyes: 0.92, // of her height: where her eyes are
  },
  gaze: {
    near: 16, // m: a creature or a person nearer than this is looked at
    far: 40, // m: with nobody near, she looks at a point this far along the camera's look
  },
  breath: {
    rate: 0.27, // breaths a second
    chest: 0.022, // the share her chest swells by at the top of a breath, standing
    moving: 0.4, // of that, while she walks, runs or strikes (her clip moves her chest itself)
    lean: 0.012, // rad: her chest tips back by this at the top of a breath
    rate2: 6, // a second: how fast the breath deepens and shallows
  },
};
/** The bones the life is laid over, by their names in her model (Meshy's skeleton: tools/hf/heroes.py). */
const BONES = { head: 'Head', neck: 'neck', chest: 'Spine02' };

const UP = new THREE.Vector3(0, 1, 0), axis = new THREE.Vector3(), turn = new THREE.Quaternion(), tilt = new THREE.Quaternion(), over = new THREE.Quaternion(), inv = new THREE.Quaternion();
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * What she looks at: the nearest creature that lives, or person, within IDLE.gaze.near; else a point far along the
 * camera's look (she looks where the player looks).
 * @param {import('../shared/sim.js').Sim} sim @param camera  the three.js camera
 * @param {{x:number, y:number, z:number}[]} [people]  where the people of the places stand
 * @param {{x:number, y:number, z:number}} [out]
 */
export function gazeOf(sim, camera, people = [], out = { x: 0, y: 0, z: 0 }) {
  const h = sim.hero, G = IDLE.gaze;
  let best = G.near * G.near, found = false;
  const see = (x, y, z) => {
    const d = (x - h.x) ** 2 + (z - h.z) ** 2;
    if (d >= best) return;
    best = d;
    found = true;
    out.x = x, out.y = y, out.z = z;
  };
  for (const m of sim.monsters.near) if (!m.dead && !m.gone) see(m.x, m.y + (m.h || 1) * 0.7, m.z);
  for (const p of people) see(p.x, p.y + 1.6, p.z);
  if (!found) {
    camera.getWorldDirection(axis);
    out.x = camera.position.x + axis.x * G.far, out.y = camera.position.y + axis.y * G.far, out.z = camera.position.z + axis.z * G.far;
  }
  return out;
}

/** The life of one model of hers (a rig of views.js HeroView). */
export class HeroLife {
  /** @param root  her model's root */
  constructor(root) {
    /** @type {Record<string, any>} */
    this.bones = {};
    for (const k in BONES) this.bones[k] = root.getObjectByName(BONES[k]) || null;
    this.stood = 0; // s she has stood since she last did anything else
    this.next = IDLE.after; // s of standing at which she does the next thing
    this.doing = ''; // the clip of what she does now ('' : the calm idle)
    this.left = 0; // s of it left
    this.n = 0; // how many things she has done (which is next, and the gap after it)
    this.yaw = 0; // rad: her head's turn to her left now
    this.pitch = 0; // rad: and up
    this.t = 0; // s of breath
    this.deep = 0; // 0..1: how deep she breathes now (1: standing)
    /** The bones the life has changed in this frame, each as its clip had it. @type {{bone:any, q:any, s:any, on:boolean}[]} */
    this.kept = [this.bones.chest, ...(this.bones.chest ? this.bones.chest.children : []), this.bones.neck, this.bones.head].filter((b, i, all) => b && all.indexOf(b) === i).map(bone => ({ bone, q: new THREE.Quaternion(), s: new THREE.Vector3(), on: false }));
  }

  /** Takes off what pose() laid on her bones: before the mixer sets them for the next frame. */
  undo() {
    for (const k of this.kept) if (k.on) (k.bone.quaternion.copy(k.q), k.bone.scale.copy(k.s), (k.on = false));
  }

  /**
   * The clip she plays in this frame of standing.
   * @param dt  s @param {Record<string, any>} clips  her model's clips (three.js actions) by name
   * @returns {string}  'idle', or what she does now
   */
  idle(dt, clips) {
    this.stood += dt;
    if (this.doing) {
      if ((this.left -= dt) > 0) return this.doing;
      this.doing = '';
      this.next = this.stood + IDLE.gaps[this.n % IDLE.gaps.length];
    } else if (this.stood >= this.next) {
      const have = IDLE.clips.filter(c => clips[c]);
      if (have.length) {
        this.doing = have[this.n % have.length];
        // (it gives way to the calm one as its last moments blend out: played once through)
        this.left = clips[this.doing].getClip().duration - IDLE.fade;
        this.n++;
        return this.doing;
      }
      this.next = Infinity; // (a model with the calm idle alone)
    }
    return 'idle';
  }

  /** She does something else than stand: the standing begins anew. */
  stir() {
    this.stood = 0;
    this.next = IDLE.after;
    this.doing = '';
  }

  /**
   * Her head and her breath, laid over the pose the clip has just set.
   * @param dt  s @param {boolean} calm  she stands (her head may turn, her breath is deep)
   * @param {{x:number, y:number, z:number, yaw:number}} at  where she is drawn @param h  her height, m
   * @param {{x:number, y:number, z:number} | null} look  what she looks at
   */
  pose(dt, calm, at, h, look) {
    const H = IDLE.head, B = IDLE.breath, { head, neck, chest } = this.bones;
    for (const k of this.kept) (k.q.copy(k.bone.quaternion), k.s.copy(k.bone.scale), (k.on = true));
    // her breath
    this.t += dt;
    this.deep += ((calm ? 1 : B.moving) - this.deep) * ease(B.rate2, dt);
    const air = (0.5 - 0.5 * Math.cos(this.t * B.rate * 2 * Math.PI)) * this.deep;
    if (chest) {
      const k = 1 + B.chest * air;
      chest.scale.multiplyScalar(k);
      for (const c of chest.children) c.scale.multiplyScalar(1 / k); // (her chest swells, not her arms and her head)
      this.lay(chest, at.yaw, 0, B.lean * air);
    }
    // her head: to what she looks at, or back to where the clip has it
    let yaw = 0, pitch = 0;
    if (calm && look && !this.doing) { // (what she does turns her head itself: looking about, she is not held to a mark)
      const dx = look.x - at.x, dz = look.z - at.z, round = wrap(Math.atan2(dx, dz) - at.yaw);
      if (Math.abs(round) < H.behind) {
        yaw = clamp(round, -H.yaw, H.yaw);
        pitch = clamp(Math.atan2(look.y - (at.y + h * H.eyes), Math.hypot(dx, dz)), -H.down, H.up);
      }
    }
    const k = ease(H.rate, dt);
    this.yaw += (yaw - this.yaw) * k;
    this.pitch += (pitch - this.pitch) * k;
    if (Math.abs(this.yaw) < 1e-4 && Math.abs(this.pitch) < 1e-4) return;
    if (neck) this.lay(neck, at.yaw + this.yaw * H.neck, this.yaw * H.neck, this.pitch * H.neck);
    if (head) this.lay(head, at.yaw + this.yaw, this.yaw * (neck ? 1 - H.neck : 1), this.pitch * (neck ? 1 - H.neck : 1));
  }

  // turns a bone in the world, over what its clip gave it: `yaw` rad to her left round the world's up, then `pitch`
  // rad up round the axis across the way `facing` (rad, the world's yaw she or her head then looks)
  lay(bone, facing, yaw, pitch) {
    axis.set(Math.cos(facing), 0, -Math.sin(facing)); // (her right-hand side turned a quarter: up × forward)
    over.copy(tilt.setFromAxisAngle(axis, -pitch)).multiply(turn.setFromAxisAngle(UP, yaw));
    // (in the world: over × parent × own = parent × (parent⁻¹ × over × parent) × own)
    bone.parent.getWorldQuaternion(inv);
    over.premultiply(turn.copy(inv).invert()).multiply(inv);
    bone.quaternion.premultiply(over);
  }
}
