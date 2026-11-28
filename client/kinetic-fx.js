// What Лерони's blade of light and her mind's push put into the picture: the blade itself (a white core in a halo of
// her colour, where her model's hand holds it), the light it throws on the ground under it, the wave of the push
// flying out before her, the sparks of the push and of where her surge ends. Her cuts' ribbon and waves, the streak
// of her surge and the bursts of her blows are blade-fx.js's (she fights with the blade's chain), in her colour.
// It decides nothing: it reads what the Sim has (her class, what was told in sim.events) and where her model holds
// its weapon in this frame (views.js `held`), and shows it. Everything here is made once, when the module is made,
// and shown or hidden: nothing is built in a frame. The blade goes into the group of what glows (glow.js `root`);
// the light on the ground and the wave are wide, so they lie in the scene, over the picture (fx-parts.js `over`).
import * as THREE from 'three';
import { KINETIC } from '../shared/config/classes.js';
import { bright } from './glow.js';
import { Sparks, softDot } from './archer-fx.js';
import { HEAT, free, heat, over, beamShape, layBeam } from './fx-parts.js';
import { lay } from './monster-views.js';
import { saberColor } from './saber.js';

// (the picture's own numbers, not the game's)
const LOOK = {
  // the blade of light: from the share `from` of the way from what her hand holds' one end to its other (the guard) to
  // the share `to` (past 1: beyond the katana's tip); its halo `halo` m wide, its white core `core` m; the halo
  // flickers by `flicker` of its light, `rate` times a second
  blade: { from: 0.24, to: 1.12, halo: 0.22, core: 0.055, see: 1, flicker: 0.12, rate: 31 },
  // the light it throws on the ground under it: a soft disc r m round, this well seen; nothing when the blade is
  // `high` m or more over her feet
  pool: { r: 1.7, see: 0.45, high: 2.6 },
  // the wave of the push: a curved wall `tall` m high, as wide round as the push's arc, standing on her feet's height
  // and flying out from `from` of the push's reach to all of it in `life` s (a wall, not a band lying flat: the camera
  // behind her sees a band lying at her chest edge-on)
  wave: { tall: 2.2, life: 0.32, see: 0.95, from: 0.15 },
  // the sparks: thrown out with the push, along her aim; where her surge ends
  sparks: { push: 40, surge: 22 },
  low: 0.5, // on the lowest graphics: this share of the sparks
};

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
// the blade's picture: along its length (the picture's width) solid with a soft round tip; across it bright in the
// middle and soft to its edges
function bladeLine() {
  const w = 64, h = 16, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1), v = Math.abs(y / (h - 1) - 0.5) * 2;
      const a = Math.round(255 * clamp01(1 - v) ** 1.6 * clamp01((1 - u) / 0.06 + 0.15) * clamp01(u / 0.03));
      data.set([255, 255, 255, a], (y * w + x) * 4);
    }
  const tex = new THREE.DataTexture(data, w, h);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// the wave's picture: round the arc (u) strongest in its middle and gone at its two ends; up the wall (v) strongest at
// the ground and gone at its top
function wallPic() {
  const w = 64, h = 32, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1), v = y / (h - 1);
      data.set([255, 255, 255, Math.round(255 * Math.sin(Math.PI * u) ** 0.7 * (1 - v) ** 1.3 * clamp01(v / 0.06))], (y * w + x) * 4);
    }
  const tex = new THREE.DataTexture(data, w, h);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export class KineticFx {
  /**
   * @param root  the group of what glows (glow.js `root`) @param scene  the scene
   * @param {import('../shared/sim.js').Sim} sim @param W  the map (the light on the ground lies on its slope)
   * @param {import('./views.js').HeroView} heroView  says where her hand holds her blade
   */
  constructor(root, scene, sim, W, heroView) {
    const L = LOOK, glowing = o => (root.add(free(o)), (o.visible = false), o), lying = o => (scene.add(free(o)), (o.visible = false), o);
    this.heroView = heroView;
    this.W = W;
    this.k = 1; // the share of the sparks thrown (the graphics setting)
    this.clock = 0;
    this.warm = HEAT.frames; // frames left in which everything here is given to the video card (fx-parts.js HEAT)
    this.told = sim.told; // the number of the last event shown
    this.color = new THREE.Color();
    this.a = new THREE.Vector3();
    this.b = new THREE.Vector3();
    this.hilt = new THREE.Vector3();
    this.tip = new THREE.Vector3();
    const line = bladeLine(), shape = beamShape(1);
    this.halo = glowing(new THREE.Mesh(shape, new THREE.MeshBasicMaterial(over(line, 0xffffff, L.blade.see))));
    this.core = glowing(new THREE.Mesh(shape, new THREE.MeshBasicMaterial(over(line, 0xffffff, 1))));
    this.dot = softDot();
    this.pool = lying(new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(over(this.dot, 0xffffff))));
    const arc = KINETIC.push.arc;
    // (a cylinder's side round its axis from +z, her front: a unit round and a unit tall, its foot at 0)
    this.wave = { mesh: lying(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 32, 1, true, -arc, 2 * arc).translate(0, 0.5, 0), new THREE.MeshBasicMaterial(over(wallPic(), 0xffffff)))), left: 0 };
    this.sparks = new Sparks(root, this.dot);
    /** Everything here that is drawn and is made hidden: given to the video card in the frames of the heat. */
    this.things = [this.halo, this.core, this.pool, this.wave.mesh];
  }

  /** The graphics setting: on the lowest one, fewer sparks. */
  setQuality(q) {
    this.k = q.shadows ? 1 : LOOK.low;
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim @param camera  the three.js camera (the blade turns its face to it)
   * @param {{x:number, y:number, z:number, yaw:number}} at  where she is drawn
   * @param {number} dt  s of this frame (0: the game is paused)
   */
  update(sim, camera, at, dt) {
    const L = LOOK, h = sim.hero, eye = camera.position, k = this.k;
    this.clock += dt;
    if (this.warm > 0) {
      heat(this.things, --this.warm > 0);
      this.wave.left = 0;
      this.told = sim.told;
      return;
    }
    const color = this.color.copy(bright(saberColor())), hot = [color];

    // the blade, where her hand holds it
    const on = h.cls === 'kinetic' && !h.inCar && !h.dead && this.heroView.held(this.a, this.b);
    this.halo.visible = this.core.visible = on;
    this.pool.visible = false;
    if (on) {
      const B = L.blade, a = this.a, b = this.b;
      this.hilt.copy(a).lerp(b, B.from);
      this.tip.copy(a).lerp(b, B.to);
      const dx = this.tip.x - this.hilt.x, dy = this.tip.y - this.hilt.y, dz = this.tip.z - this.hilt.z, len = Math.hypot(dx, dy, dz);
      layBeam(this.halo, this.tip.x, this.tip.y, this.tip.z, dx, dy, dz, len, B.halo, eye);
      layBeam(this.core, this.tip.x, this.tip.y, this.tip.z, dx, dy, dz, len, B.core, eye);
      this.halo.material.color.copy(color);
      this.halo.material.opacity = B.see * (1 - B.flicker * (0.5 + 0.5 * Math.sin(this.clock * B.rate * 2 * Math.PI)));
      // its light on the ground: under its middle, the weaker the higher it is
      const mx = (this.hilt.x + this.tip.x) / 2, my = (this.hilt.y + this.tip.y) / 2, mz = (this.hilt.z + this.tip.z) / 2;
      const see = L.pool.see * clamp01(1 - (my - at.y) / L.pool.high);
      this.pool.visible = see > 0.01;
      if (this.pool.visible) {
        lay(this.pool, this.W, mx, at.y, mz);
        this.pool.scale.setScalar(L.pool.r);
        this.pool.material.color.copy(color);
        this.pool.material.opacity = see;
      }
    }

    // what she has just done (sim.events); not while the picture stands (a pause, the hold of a heavy blow: juice-fx.js),
    // so that it is shown when the picture moves again
    for (const e of dt > 0 ? sim.events : []) {
      if (e.n <= this.told) continue;
      if (e.kind === 'push') {
        const w = this.wave, sn = Math.sin(e.yaw), cs = Math.cos(e.yaw);
        w.left = L.wave.life;
        w.mesh.position.set(e.x, e.y, e.z);
        w.mesh.rotation.set(0, e.yaw, 0);
        for (let i = Math.round(L.sparks.push * k); i > 0; i--) {
          const side = (Math.random() - 0.5) * 2 * KINETIC.push.arc, v = 6 + Math.random() * 10, s = Math.sin(e.yaw + side), c = Math.cos(e.yaw + side);
          this.sparks.add(e.x + sn * 0.8, e.y + 1 + (Math.random() - 0.5) * 0.8, e.z + cs * 0.8, s * v, Math.random() * 2, c * v, 0.25 + Math.random() * 0.3, color);
        }
      } else if (e.kind === 'surge') this.sparks.puff(e.x, e.y + 1, e.z, L.sparks.surge * k, hot, [2, 6], [0.2, 0.45], 2);
    }
    if (dt > 0) this.told = sim.told;

    // the wave flies out to the push's reach, fading
    const w = this.wave;
    w.left = Math.max(0, w.left - dt);
    w.mesh.visible = w.left > 0;
    if (w.mesh.visible) {
      const age = 1 - w.left / L.wave.life;
      const r = KINETIC.push.far * (L.wave.from + (1 - L.wave.from) * (1 - (1 - age) ** 2)); // (fast at first, slower as it reaches the push's edge)
      w.mesh.scale.set(r, L.wave.tall * (1 - 0.4 * age), r);
      w.mesh.material.color.copy(color);
      w.mesh.material.opacity = L.wave.see * (1 - age);
    }
    this.sparks.update(dt);
  }
}
