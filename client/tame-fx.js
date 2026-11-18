// The taming's picture (shared/pet.js): while she casts it, a circle of leaves under the creature that grows and
// brightens as the cast goes, and a thread of light from her to it; the creature that bears her mark has the circle
// under it, turning, and a light over its head that beats. It decides nothing: it reads sim.pet.cast and sim.pet.mark,
// and where the creature is drawn (monster-views.js). The circle is the healer's circle of leaves (Higgsfield's:
// assets/fx/circle-heal.png), the thread the streak's picture; until one has come, a soft plain shape stands for it.
// Everything is made once and shown or hidden; it is first drawn far under the world in the frames of the heat
// (fx-parts.js HEAT), so that nothing of it is first sent to the video card at her first cast. It glows (glow.js root).
import * as THREE from 'three';
import { PET } from '../shared/config/bestiary.js';
import { softDot } from './archer-fx.js';
import { STREAK, HEAT, beamShape, free, heat, layBeam, loadPic, over, plainStreak } from './fx-parts.js';
import { lay } from './monster-views.js';

// (the picture's own numbers, not the game's)
const LOOK = {
  color: 0x7dffa0, // the taming's green: her pet's
  // the circle: m wider than the creature's body; as the cast goes it grows from the share `from` of that and is seen
  // from `dim` to `see`; it turns `spin` rad/s; under the marked one it is seen `mark`
  circle: { r: 1.1, from: 0.35, dim: 0.35, see: 0.95, spin: 0.6, mark: 0.7 },
  // the thread: m wide; m over her feet it leaves her; how well it is seen; it flickers `flicker` rad/s by `by`
  thread: { wide: 0.32, chest: 1.15, see: 0.85, flicker: 23, by: 0.25 },
  // the light over the marked one's head: m across, m over its head, rad/s it beats, by this share, how well it is seen
  sign: { size: 0.8, over: 0.55, beat: 4.5, by: 0.18, see: 0.95 },
};
const PIC = { circle: 'assets/fx/circle-heal.png' };
const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); // (a square lying on the ground, a unit from its middle to its side)
const tmp = new THREE.Vector3();

export class TameFx {
  /**
   * @param root  where its things go: the group of what glows (glow.js `root`)
   * @param W  the map (the ground's slope under the circle)
   * @param {import('./monster-views.js').MonsterViews} views  where each creature is drawn
   */
  constructor(root, W, views) {
    const add = o => (root.add(free(o)), (o.visible = false), o);
    this.W = W;
    this.views = views;
    this.clock = 0;
    this.warm = HEAT.frames; // frames left in which everything here is given to the video card (fx-parts.js HEAT)
    const dot = softDot();
    // the circle: a group laid as the ground lies, and in it the picture, which turns (drawn after the runway's marks)
    this.pic = new THREE.Mesh(flat, new THREE.MeshBasicMaterial(over(dot, LOOK.color)));
    this.pic.renderOrder = 1;
    this.circle = add(new THREE.Group().add(this.pic)); // (the picture in the group before it is put: `free` must reach it)
    this.thread = add(new THREE.Mesh(beamShape(STREAK.head), new THREE.MeshBasicMaterial(over(plainStreak(), LOOK.color))));
    this.sign = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: new THREE.Color(LOOK.color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    /** Everything here that is drawn and is made hidden: given to the video card in the frames of the heat. */
    this.things = [this.circle, this.thread, this.sign];
    // the pictures, each put where its plain shape was as soon as it has come
    loadPic(PIC.circle, tex => ((this.pic.material.map = tex), this.pic.material.color.set(0xffffff), (this.warm = HEAT.frames))); // (its own colours)
    loadPic(STREAK.pic, tex => ((this.thread.material.map = tex), (this.warm = HEAT.frames)));
  }

  // where a creature is drawn (its view's place: the page smooths it), or where the Sim has it
  at(m) {
    const v = this.views.views.get(m.id);
    return v ? v.root.position : m;
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim
   * @param {{x:number, y:number, z:number}} her  where she is drawn
   * @param {{x:number, y:number, z:number}} eye  where the camera is (the thread turns its face to it)
   * @param {number} dt  s of this frame (0: the game is paused)
   */
  update(sim, her, eye, dt) {
    const P = sim.pet, L = LOOK, c = P.cast, m = c ? c.m : P.mark;
    this.clock += dt;
    if (this.warm > 0) return void heat(this.things, --this.warm > 0);
    const shown = !!m && !m.dead && !m.gone && this.views.views.has(m.id);
    this.circle.visible = shown;
    this.thread.visible = shown && !!c;
    this.sign.visible = shown && !c;
    if (!shown) return;
    const a = this.at(m), k = c ? Math.min(1, c.t / PET.tame.cast) : 1;
    // the circle under it: growing with the cast, steady under the marked one; turning
    lay(this.circle, this.W, a.x, a.y, a.z);
    this.circle.scale.setScalar((m.r + L.circle.r) * (L.circle.from + (1 - L.circle.from) * k));
    this.pic.rotation.y = -this.clock * L.circle.spin;
    this.pic.material.opacity = c ? L.circle.dim + (L.circle.see - L.circle.dim) * k : L.circle.mark;
    if (c) {
      // the thread: from her chest to the creature's middle, its bright head at the creature
      const to = tmp.set(a.x, a.y + m.h * 0.5, a.z), fy = her.y + L.thread.chest, d = Math.hypot(to.x - her.x, to.y - fy, to.z - her.z) || 1e-3;
      layBeam(this.thread, to.x, to.y, to.z, to.x - her.x, to.y - fy, to.z - her.z, d / (STREAK.head - STREAK.tail), L.thread.wide, eye); // (the picture's light lies between its tail and its head)
      this.thread.material.opacity = L.thread.see * (1 - L.thread.by + L.thread.by * Math.sin(this.clock * L.thread.flicker));
    } else {
      // the light over its head
      this.sign.position.set(a.x, a.y + m.h + L.sign.over, a.z);
      this.sign.scale.setScalar(L.sign.size * (1 + L.sign.by * Math.sin(this.clock * L.sign.beat)));
      this.sign.material.opacity = L.sign.see;
    }
  }
}
