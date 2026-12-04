// Struck, she gives: her body rocks back from the blow and comes upright again. The picture's own: the Sim only says
// that she still shows a blow (hero.hurt), and that begins anew with every blow that lands.
// Laid over the clip's pose after the mixer has set her bones and taken off before it sets them next (as her breath
// is: hero-life.js), so it is seen whatever she does: standing, running, in the middle of her own cut.
import * as THREE from 'three';
import { layOn } from './hero-life.js';

export const FLINCH = {
  bone: 'Spine02', // the lowest of her spine (Meshy numbers it from the top): her whole body above her waist rocks with it
  time: 0.32, // s the whole of it takes
  rise: 0.05, // s to its deepest (a blow lands fast; she comes back slowly)
  back: 0.3, // rad she rocks back at its deepest
  twist: 0.18, // rad her shoulders are turned by it, to one side and to the other in turn
  sink: 0.07, // m her whole body sinks at its deepest (her knees give)
};

export class HeroFlinch {
  /** @param root  her model */
  constructor(root) {
    this.bone = root.getObjectByName(FLINCH.bone) || null;
    this.kept = new THREE.Quaternion(); // her bone as the clip had it
    this.on = false; // it is laid on her bone now
    this.t = -1; // s into it, -1: none
    this.side = 1; // which way her shoulders turn this time
    this.hurt = 0; // the Sim's `hurt` when she was last drawn
  }

  /** Takes off what pose() laid on her: before the mixer sets her bones for the next frame. */
  undo() {
    if (this.on) (this.bone.quaternion.copy(this.kept), (this.on = false));
  }

  /**
   * One frame, after the mixer. @param {number} hurt  the Sim's: s she still shows a blow @param {boolean} dead
   * @param {number} dt  s @param {number} yaw  rad: the way she looks in the world
   * @returns {number}  m her body sinks in this frame
   */
  pose(hurt, dead, dt, yaw) {
    if (hurt > this.hurt && !dead) (this.t = 0), (this.side = -this.side); // (it grew: a blow has just landed)
    this.hurt = hurt;
    if (this.t < 0 || !this.bone) return 0;
    this.t += dt;
    if (this.t >= FLINCH.time || dead) return (this.t = -1), 0;
    // (to its deepest at once, back slowly and softly at the end)
    const x = this.t < FLINCH.rise ? this.t / FLINCH.rise : 1 - (this.t - FLINCH.rise) / (FLINCH.time - FLINCH.rise), deep = x * x * (3 - 2 * x);
    this.kept.copy(this.bone.quaternion);
    this.on = true;
    layOn(this.bone, yaw, FLINCH.twist * deep * this.side, FLINCH.back * deep);
    return FLINCH.sink * deep;
  }
}
