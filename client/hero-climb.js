// Her body in a move of parkour, the picture's own (shared/parkour.js decides the move: `hero.park`): her hands on the
// edge of what she mantles, her arms up and her legs loose in a hang, hand over hand in a shimmy, a hand on the box
// and her legs swung over it in a vault. No clips: her arms' and legs' bones are turned to where they should point, in
// the world, over the pose her clip gave (as hero-life.js lays her head's turn), and what is laid is taken off before
// the mixer sets her bones again (undo). In a hang her model is moved so that her hands are on the ledge's edge,
// whatever her model's arms are. Fetched after the game has begun (late-models.js, views.js climbsBy): until then she holds her clip's pose.
import * as THREE from 'three';
import { HERO, PARKOUR as P } from '../shared/config/core.js';

// The picture's numbers. hands: m from her middle line to each hand on an edge; ease: s a hang's pose takes to come;
// swing: m of a shimmy in which her hands go once apart and together; legs: the share of a mantle from which her
// leg steps up; out: m her hands are over the edge, past the face; lean: rad she leans over her hand in a vault
export const LOOK = { hands: 0.22, ease: 0.12, swing: 0.9, legs: 0.5, out: 0.04, lean: 0.45 };
/** Her limbs' bones by their names in her model (Meshy's skeleton: tools/hf/heroes.py), each with the bone after it. */
const LIMBS = {
  armL: ['LeftArm', 'LeftForeArm'], foreL: ['LeftForeArm', 'LeftHand'], armR: ['RightArm', 'RightForeArm'], foreR: ['RightForeArm', 'RightHand'],
  legL: ['LeftUpLeg', 'LeftLeg'], shinL: ['LeftLeg', 'LeftFoot'], legR: ['RightUpLeg', 'RightLeg'], shinR: ['RightLeg', 'RightFoot'],
};

const qw = new THREE.Quaternion(), qp = new THREE.Quaternion(), turn = new THREE.Quaternion(), still = new THREE.Quaternion();
const now = new THREE.Vector3(), want = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
const smooth = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

export class HeroClimb {
  /** @param root  her model's root */
  constructor(root) {
    /** @type {Record<string, {bone:any, next:any, q:any, on:boolean}>} */
    this.limbs = {};
    for (const k in LIMBS) {
      const bone = root.getObjectByName(LIMBS[k][0]), next = root.getObjectByName(LIMBS[k][1]);
      if (bone && next) this.limbs[k] = { bone, next, q: new THREE.Quaternion(), on: false };
    }
  }

  /** Takes off what pose() turned: before the mixer sets her bones for the next frame. */
  undo() {
    for (const k in this.limbs) if (this.limbs[k].on) (this.limbs[k].bone.quaternion.copy(this.limbs[k].q), (this.limbs[k].on = false));
  }

  // turns the limb `k` to point along `want` in the world (the share w of the way from where its clip has it)
  aim(k, w) {
    const L = this.limbs[k];
    if (!L || w <= 0) return;
    if (!L.on) (L.q.copy(L.bone.quaternion), (L.on = true));
    L.bone.getWorldQuaternion(qw);
    now.copy(L.next.position).normalize().applyQuaternion(qw);
    turn.setFromUnitVectors(now, want.normalize());
    if (w < 1) (qp.copy(turn), turn.copy(still).slerp(qp, w));
    L.bone.parent.getWorldQuaternion(qp);
    L.bone.quaternion.copy(qp.invert()).multiply(turn).multiply(qw);
  }

  /**
   * Her pose in the move she is in, laid over her clip's.
   * @param {import('../shared/hero.js').Hero} h  (with `park`) @param root  what is moved to where she is drawn (views.js HeroView.root)
   * @param {{x:number, y:number, z:number, yaw:number}} at  where she is drawn
   */
  pose(h, root, at) {
    const p = h.park, fx = -p.nx, fz = -p.nz, rx = -fz, rz = fx; // (into the wall; her right)
    const to = (k, r, u, f, w = 1) => (want.set(rx * r + fx * f, u, rz * r + fz * f), this.aim(k, w));
    // an arm (side: -1 her left, 1 her right) to a point of the world
    const reach = (side, x, y, z, w) => {
      const arm = this.limbs[side < 0 ? 'armL' : 'armR'], fore = this.limbs[side < 0 ? 'foreL' : 'foreR'];
      if (!arm || !fore) return;
      for (const k of [arm, fore]) (k.bone.getWorldPosition(a), want.set(x - a.x, y - a.y, z - a.z), this.aim(k === arm ? (side < 0 ? 'armL' : 'armR') : side < 0 ? 'foreL' : 'foreR', w));
    };
    // her hands' middle in the world, and how far it is from where it should be
    const hands = () => {
      const L = this.limbs.foreL, R = this.limbs.foreR;
      if (!L || !R) return null;
      L.next.getWorldPosition(a), R.next.getWorldPosition(b);
      return c.addVectors(a, b).multiplyScalar(0.5);
    };
    if (p.k === 'hang' || p.k === 'leap') {
      const w = p.k === 'hang' ? smooth(p.t / LOOK.ease + 0.4) : 1, s = p.k === 'hang' && p.s ? Math.sin(((p.nx ? at.z : at.x) / LOOK.swing) * 2 * Math.PI) : 0;
      to('armL', -0.16 - 0.3 * Math.max(0, s), 1, 0.1, w), to('foreL', -0.04, 1, 0.22, w);
      to('armR', 0.16 + 0.3 * Math.max(0, -s), 1, 0.1, w), to('foreR', 0.04, 1, 0.22, w);
      to('legL', -0.08 + 0.12 * s, -1, 0.14, w), to('shinL', 0, -1, -0.28, w);
      to('legR', 0.08 + 0.12 * s, -1, 0.05, w), to('shinR', 0, -1, -0.4, w);
      // her hands on the edge: her model is moved by what they lack (her feet hang where her arms' length puts them)
      const m = hands();
      if (m) {
        const up = at.y + P.hands - m.y, into = HERO.r + P.gap + LOOK.out - ((m.x - at.x) * fx + (m.z - at.z) * fz);
        root.position.x += fx * into, root.position.y += up, root.position.z += fz * into;
      }
    } else if (p.k === 'mantle') {
      const u = Math.min(1, p.t / p.T), out = HERO.r + P.in, ex = p.x1 + p.nx * out, ez = p.z1 + p.nz * out; // (the edge, before where she will stand)
      const w = 1 - smooth((u - 0.75) / 0.25), step = u > LOOK.legs ? Math.sin((Math.PI * (u - LOOK.legs)) / (1 - LOOK.legs)) : 0, loose = 1 - smooth(u / LOOK.legs);
      reach(-1, ex - rx * LOOK.hands, p.top, ez - rz * LOOK.hands, w), reach(1, ex + rx * LOOK.hands, p.top, ez + rz * LOOK.hands, w);
      to('legL', -0.08, -1, 0.14, loose), to('shinL', 0, -1, -0.28, loose);
      to('legR', 0.08, -1, 0.05, loose), to('shinR', 0, -1, -0.4, loose);
      to('legR', 0.1, 0.25, 1, step), to('shinR', 0, -1, 0.15, step); // (a knee onto the edge as she comes up)
    } else if (p.k === 'vault') {
      const u = Math.min(1, p.t / p.T), w = Math.sin(Math.PI * u);
      reach(-1, at.x - rx * 0.35, p.top, at.z - rz * 0.35, w); // (her left hand on the box)
      to('armR', 0.8, 0.5, 0.1, w), to('foreR', 0.6, 0.7, 0.3, w);
      to('legL', 0.55, -0.15, 0.8, w), to('shinL', 0.3, -0.5, 0.7, w);
      to('legR', 0.7, -0.05, 0.6, w), to('shinR', 0.4, -0.6, 0.5, w);
      root.rotation.z += LOOK.lean * w;
    }
  }
}
