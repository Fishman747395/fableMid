// What the pictures of the classes' blows share (blade-fx.js, archer-fx.js): a picture of light stretched along a
// line and turned about that line to face the camera (an arrow in flight, a lance, an arrow of a rain falling), the
// streaks a rush leaves behind, the paint of a picture drawn over the world, and the frames in which hidden things
// are given to the video card.
import * as THREE from 'three';
import { bright } from './glow.js';
import { stream, PRIO } from './stream-loader.js';

/** The streak's picture (Higgsfield's, tools/hf/): a tail from the share `tail` of its width to a bright head at `head`; four times as long as it is tall. */
export const STREAK = { pic: 'assets/fx/streak.png', head: 0.92, tail: 0.19 };
// A thing made hidden is first given to the video card (its shape, its picture, its shader) in the frame it is first
// drawn, and that frame hangs; first-sight.js, which draws everything once when it is made, does not find a hidden
// thing nor one that is never culled. So for `frames` frames, when a module is made and whenever a picture of its
// has come, its things are drawn `under` m below the world: past the camera's reach, nothing of them is seen.
export const HEAT = { frames: 3, under: 1e4 };

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Things of a pool jump from place to place: far-cull.js, which hides a thing by where it last stood, leaves them alone. */
export const free = o => (o.traverse(c => (c.frustumCulled = false)), o);
/**
 * The paint of a picture of light drawn over the world, not added to it: light that is only added is lost on what
 * is bright already (sand, the sky). The picture itself says how much of each point is seen: where Higgsfield drew
 * black it is see-through (tools/hf/light-pic.py makes it so), and a plain shape made here is the same.
 */
export const over = (map, color, see = 0) => ({ map, color: bright(color), transparent: true, opacity: see, depthWrite: false, side: THREE.DoubleSide });

/** One frame of the heat: the things are drawn far under the world (`on`), or hidden again. */
export function heat(things, on) {
  for (const o of things) {
    o.visible = on;
    if (on) o.position.y = -HEAT.under;
  }
}

/** Loads a picture of light; `put` gets it when it has come (one that never comes: its plain shape stays). */
export const loadPic = (url, put) => void stream.pic(url, PRIO.fx).then(tex => ((tex.colorSpace = THREE.SRGBColorSpace), put(tex)), () => {});

/**
 * The shape of a beam: a strip a unit long and a unit wide. The picture's left is its tail and its right its tip;
 * `tip` is the share of the picture's width at which the thing's very point is drawn (an arrowhead does not touch
 * the picture's edge): that point lies at the strip's own place, the rest runs back along -z.
 */
export function beamShape(tip = 1) {
  // (a plane stands in x and y, its picture's width along x: here its width runs along z and it faces +y)
  return new THREE.PlaneGeometry(1, 1).applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1)).translate(0, 0, 0.5 - tip);
}

const along = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3(), turn = new THREE.Matrix4();

/**
 * Puts a beam: its tip at (x, y, z), pointing along (dx, dy, dz), `len` m long and `wide` m wide, its face to the eye.
 * @param o  a mesh of beamShape() @param {{x:number, y:number, z:number}} eye  where the camera is
 */
export function layBeam(o, x, y, z, dx, dy, dz, len, wide, eye) {
  along.set(dx, dy, dz).normalize();
  side.crossVectors(up.set(eye.x - x, eye.y - y, eye.z - z), along);
  if (side.lengthSq() < 1e-9) side.set(along.z, 0, -along.x); // (looked at exactly along itself: any face will do)
  if (side.lengthSq() < 1e-9) side.set(1, 0, 0);
  up.crossVectors(along, side.normalize());
  o.quaternion.setFromRotationMatrix(turn.makeBasis(side, up, along));
  o.position.set(x, y, z);
  o.scale.set(wide, 1, len);
}

/** What stands for the streak until its picture has come: a soft line of light with a bright head, laid out as the picture is. */
export function plainStreak() {
  const w = 64, h = 16, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1), v = Math.abs(y / (h - 1) - 0.5) / 0.2;
      const a = u > STREAK.head + 0.03 ? 0 : Math.round(255 * clamp01((u - STREAK.tail) / (STREAK.head - STREAK.tail)) ** 1.5 * clamp01(1 - v) ** 2);
      data.set([255, 255, 255, a], (y * w + x) * 4);
    }
  const tex = new THREE.DataTexture(data, w, h);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** The streaks of light between two places, each going out in its time; one of them can follow her while she is carried. */
export class Streaks {
  /**
   * @param add  puts a thing among those that glow, hidden, and returns it
   * @param {number} n  how many at once @param {number} color
   * @param {{y:number, life:number, tail:number}} look  m over the floor a streak runs; s it is seen after its end; m its picture's tail is longer than the way
   */
  constructor(add, n, color, look) {
    const shape = beamShape(STREAK.head);
    this.look = look;
    this.line = plainStreak();
    this.list = Array.from({ length: n }, () => ({ mesh: add(new THREE.Mesh(shape, new THREE.MeshBasicMaterial(over(this.line, color)))), left: 0, wide: 1, from: new THREE.Vector3(), to: new THREE.Vector3() }));
    this.run = null; // the one that follows her now
  }

  /** A streak `wide` m wide from a place on the floor to another. */
  put(wide, x0, y0, z0, x1, y1, z1) {
    const s = this.list.find(o => o.left <= 0) || this.list[0], y = this.look.y;
    s.left = this.look.life;
    s.wide = wide;
    s.from.set(x0, y0 + y, z0);
    s.to.set(x1, y1 + y, z1);
    return s;
  }

  /**
   * While she is carried (`on`) one streak runs from where the rush began (`was`: where she was drawn a frame ago)
   * to where she is. Returns true in the frame it begins.
   */
  follow(on, wide, was, at) {
    if (!on) return (this.run = null), false;
    const began = !this.run;
    if (began) this.run = this.put(wide, was.x, was.y, was.z, at.x, at.y, at.z);
    this.run.to.set(at.x, at.y + this.look.y, at.z);
    this.run.left = this.look.life;
    return began;
  }

  update(dt, eye) {
    for (const s of this.list) {
      s.mesh.visible = s.left > 0;
      if (!s.mesh.visible) continue;
      const far = s.from.distanceTo(s.to);
      layBeam(s.mesh, s.to.x, s.to.y, s.to.z, s.to.x - s.from.x, s.to.y - s.from.y, s.to.z - s.from.z, (far + this.look.tail) / (STREAK.head - STREAK.tail), s.wide, eye);
      s.mesh.material.opacity = clamp01(s.left / this.look.life);
      s.left = Math.max(0, s.left - dt);
    }
  }
}
