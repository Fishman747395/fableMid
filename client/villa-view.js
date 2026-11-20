// The villas on the page (the Sim's: shared/villas.js W.villas; the layout: shared/config/villa.js): one model
// (tools/blender/villa.py made it from the very boxes the Sim walks between: assets/models/villa/villa.glb), stood at
// every villa, turned by its quarters. It decides nothing.
//   villa       near the camera: its walls, floors, stairs, glass, the pool (a few shapes, one a material)
//   villa-far   further off: a few boxes in the same materials
//   villa-glow  a sheet over every pane and under every lamp: by night it is lit (one shape, its own colour over the
//               dark glass; see-through from the start: only how much of it is seen changes with the night)
// The materials are made once with the model and shared by all the villas; one tiny villa of each kind is drawn under
// the camera for a while after the model has come (the seeds, as the kits'): its shaders are built and its shapes and
// pictures are on the video card before she first drives up to a villa. No lamp: a real light would rebuild every
// shader of the world.
import * as THREE from 'three';
import { stream, PRIO } from './stream-loader.js';

// (the picture's own numbers) near: m from the camera within which a villa wears its near shape; far: m past the
// haze's far edge it is still drawn; seeds: s the seeds are drawn; glow: the lit panes' colour and how much of it is
// seen deep in the night; from: the night (0..1) the panes begin to light at
export const VIEW = { near: 420, far: 120, seeds: 5, glow: 0xffd9a0, lit: 0.92, from: 0.25 };
const FILE = 'assets/models/villa/villa.glb';

export class VillaView {
  /** @param scene  the three.js scene @param W  the island (W.villas) */
  constructor(scene, W) {
    this.scene = scene;
    this.W = W;
    this.root = new THREE.Group();
    this.root.name = 'villas';
    scene.add(this.root);
    /** A villa's things: {v, near, far, glow}. */
    this.list = [];
    this.seeds = null;
    this.seedEnd = Infinity;
    this.glow = new THREE.MeshBasicMaterial({ color: VIEW.glow, transparent: true, opacity: 0, depthWrite: false, fog: true });
    this.ready = false;
    if (W.villas && W.villas.length && typeof document !== 'undefined') stream.glb(FILE, PRIO.land).then(g => this.arrived(g), e => console.warn('the villa\'s model did not load:', e && e.message));
  }

  // the model has come: its three shapes, each a material's piece; a set of them for every villa
  arrived(g) {
    const mats = new Map();
    // (the game's light is plain: a material that answers it as the rest of the map does, its picture the model's)
    const plain = m => {
      if (!mats.has(m.name)) mats.set(m.name, new THREE.MeshLambertMaterial({ name: m.name, color: m.color, map: m.map || null, side: THREE.DoubleSide }));
      return mats.get(m.name);
    };
    const pieces = name => {
      const out = [];
      const o = g.scene.getObjectByName(name);
      if (o) o.traverse(c => c.isMesh && out.push({ geometry: c.geometry, material: name === 'villa-glow' ? this.glow : plain(c.material) }));
      return out;
    };
    const P = { near: pieces('villa'), far: pieces('villa-far'), glow: pieces('villa-glow') };
    const made = []; // (put into the scene when their shaders are built: stream-loader.js built)
    const set = (list, v, shadow) => {
      const grp = new THREE.Group();
      for (const p of list) {
        const m = new THREE.Mesh(p.geometry, p.material);
        // (it throws its shadow on the lawn and takes none: under its own roof its rooms would be dark, and no lamp lights them)
        m.castShadow = shadow;
        m.receiveShadow = false;
        grp.add(m);
      }
      if (v) (grp.position.set(v.x, v.y, v.z), (grp.rotation.y = (v.q * Math.PI) / 2));
      grp.updateMatrixWorld(true);
      made.push(grp);
      return grp;
    };
    for (const v of this.W.villas) this.list.push({ v, near: set(P.near, v, true), far: set(P.far, v, false), glow: set(P.glow, v, false) });
    // the seeds: one tiny villa of each shape under the camera, drawn whatever it looks at
    this.seeds = new THREE.Group();
    for (const k of ['near', 'far', 'glow']) for (const p of P[k]) {
      const m = new THREE.Mesh(p.geometry, p.material);
      m.frustumCulled = false;
      m.castShadow = k === 'near';
      this.seeds.add(m);
    }
    this.seeds.scale.setScalar(0.001);
    made.push(this.seeds);
    stream.built(made).then(() => {
      this.root.add(...made);
      this.ready = true;
    });
  }

  /**
   * Once a frame. @param eye  the camera's place @param {number} t  the page's time, s
   * @param {number} night  0 by day .. 1 deep in the night
   */
  update(eye, t, night = 0) {
    if (!this.ready) return;
    const lit = Math.max(0, Math.min(1, (night - VIEW.from) / (1 - VIEW.from)));
    // (while the seeds are drawn the panes are lit a little: their shader is built with the others)
    this.glow.opacity = this.seeds ? Math.max(lit * VIEW.lit, 0.02) : lit * VIEW.lit;
    const fog = this.scene.fog, far = (fog ? fog.far : 2000) + VIEW.far;
    for (const o of this.list) {
      const d = Math.hypot(o.v.x - eye.x, o.v.z - eye.z);
      o.near.visible = d < VIEW.near;
      o.far.visible = d >= VIEW.near && d < far;
      o.glow.visible = lit > 0 && d < far;
    }
    if (this.seeds) {
      this.seeds.position.set(eye.x, eye.y - 40, eye.z);
      if (this.seedEnd === Infinity) this.seedEnd = t + VIEW.seeds;
      if (t > this.seedEnd) (this.root.remove(this.seeds), (this.seeds = null));
    }
  }
}
