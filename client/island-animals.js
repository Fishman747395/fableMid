// The beasts of the farms' pens and of the pastures on the page (the Sim's: shared/island-fences.js, W.kits.animals:
// where each stands, its kind, how far it may stray). They decide nothing and nothing asks them anything: each stands
// at its place, plays its idle clip and grazes now and then, by its own number (`k`), the same on every page.
// A kind's model: assets/models/animal/<kind>.glb, rigged, its feet at 0, looking along +z, as long as KITS.animals
// says, with its clips (any of the names of LOOK.clips): made from Quaternius' «Farm Animals Animated» (CC0) by
// `python3 tools/blender/animals.py <the pack's folder>`. A kind with no model yet (LOOK.have) is not drawn: when its
// file is there, its name goes into LOOK.have.
// A few of each kind are made once, as the game begins (a pool: skinned models in the scene from the first frame, so
// their shaders are built then, never in the frame she first comes by a pen); each frame the pool stands at the
// places of that kind nearest the camera, within LOOK.near m, the rest of it hidden.
import * as THREE from 'three';
import { clone } from '../vendor/addons/utils/SkeletonUtils.js';
import { KITS } from '../shared/config/kits.js';
import { stream, PRIO } from './stream-loader.js';

// have: the kinds whose model is in assets/models/animal (none asked for is fetched: a missing file is an error of
// the page); near: m: a beast further from the camera is not drawn; pool: so many of a kind at most; clips: our name
// → the names a model's clip may have (the first found); graze: s, how long a beast grazes and stands, by turns
// (times 0.6..1.4, its own); fade: s, one clip into the next
export const LOOK = {
  have: ['cow', 'horse', 'sheep', 'pig', 'llama', 'pug'], near: 130, pool: 8, fade: 0.6, graze: [7, 9],
  clips: { idle: [/^idle$/i, /idle/i], graze: [/graz/i, /(^|[^a-z])eat/i] },
  file: kind => `assets/models/animal/${kind}.glb`,
};

export class IslandAnimals {
  /** @param scene @param W  the island (W.kits.animals) */
  constructor(scene, W) {
    this.scene = scene;
    this.all = (W.kits && W.kits.animals) || [];
    this.W = W;
    /** A kind's pool: [{root, mixer, clips, now, at}] (none: its model has not come). @type {Map<string, any[]>} */
    this.pools = new Map();
    this.t = 0;
    const kinds = [...new Set(this.all.map(a => a.kind))].filter(k => KITS.animals.kinds[k] && LOOK.have.includes(k));
    this.ready = Promise.all(kinds.map(kind => stream.glb(LOOK.file(kind), PRIO.land).then(g => stream.built([g.scene]).then(() => this.pool(kind, g)), e => console.warn('a beast\'s model did not load:', kind, e && e.message))));
  }

  // a kind's model has come: its pool, hidden under the land until it stands somewhere
  pool(kind, g) {
    const list = [], n = Math.min(LOOK.pool, this.all.filter(a => a.kind === kind).length);
    for (let i = 0; i < n; i++) {
      const root = clone(g.scene), mixer = new THREE.AnimationMixer(root), clips = {};
      root.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true;
        o.frustumCulled = false; // (a skinned model's box is its rest pose's)
      });
      for (const [name, tries] of Object.entries(LOOK.clips)) {
        const clip = tries.map(re => g.animations.find(c => re.test(c.name))).find(Boolean);
        if (clip) clips[name] = mixer.clipAction(clip);
      }
      root.position.set(0, -1e4, 0);
      this.scene.add(root);
      list.push({ root, mixer, clips, now: '', at: null });
    }
    this.pools.set(kind, list);
  }

  play(B, name) {
    const next = B.clips[name] || B.clips.idle;
    if (!next || B.now === name) return;
    if (B.now && B.clips[B.now]) B.clips[B.now].fadeOut(LOOK.fade);
    next.reset().fadeIn(LOOK.fade).play();
    next.time = (B.at ? B.at.k : 0) * next.getClip().duration; // (not all of a pen in step)
    B.now = name;
  }

  /** Once a frame. @param eye  the camera's place @param {number} t  the page's time, s */
  update(eye, t) {
    const dt = Math.min(0.1, Math.max(0, t - this.t));
    this.t = t;
    if (!this.pools.size) return;
    for (const [kind, list] of this.pools) {
      // the places of this kind nearest the camera, as many as the pool has
      const near = [];
      for (const a of this.all) {
        if (a.kind !== kind) continue;
        const d = Math.hypot(a.x - eye.x, a.z - eye.z);
        if (d < LOOK.near) near.push([d, a]);
      }
      near.sort((p, q) => p[0] - q[0]);
      const want = new Set(near.slice(0, list.length).map(q => q[1]));
      // (one that stands at a place still wanted stays there; the others go to the places left)
      for (const B of list) if (B.at && !want.has(B.at)) B.at = null;
      for (const B of list) if (B.at) want.delete(B.at);
      const left = [...want];
      for (const B of list) {
        if (!B.at && left.length) {
          B.at = left.shift();
          B.root.position.set(B.at.x, this.W.groundAt(B.at.x, B.at.z), B.at.z);
          B.root.rotation.y = B.at.yaw;
          B.now = '';
        }
        B.root.visible = !!B.at;
        if (!B.at) continue;
        // grazing and standing by turns, each beast by its own number
        const [g0, g1] = LOOK.graze, span = (g0 + g1) * (0.6 + 0.8 * B.at.k), phase = ((t / span + B.at.k * 7.31) % 1 + 1) % 1;
        this.play(B, phase < g0 / (g0 + g1) ? 'graze' : 'idle');
        B.mixer.update(dt);
      }
    }
  }
}
