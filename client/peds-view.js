// The people of a real city's streets, drawn (the Sim's: shared/peds.js says where each is and what she does; nothing
// here moves them). Each is a copy of one of the people's two rigged models (config/world.js PEOPLE: ped-a, ped-b,
// with the clips walk, run, fall, idle), in her own colours, from a pool made when the model has come: a person the
// Sim has gets a free copy of her model, and gives it back when she is gone. Her colours: the models are painted white
// where a person's own colour goes (their eyes, belts, hair are their own); each copy has its own colours of its
// shape's points, and a person's skin, shirt, trousers and shoes are laid on them by the height of a point on the body. A copy not in use is hidden; one of each
// model is never hidden (shrunk to nothing), so its shader is built when it comes and none is built the frame a person
// is first seen. Far from the camera her clip is not stepped (she stands in her last pose: past LOOK.far nobody sees).
import * as THREE from 'three';
import { clone } from '../vendor/addons/utils/SkeletonUtils.js';
import { PEOPLE } from '../shared/config/world.js';
import { PEDS } from '../shared/config/city-life.js';
import { turnTo } from '../shared/hero.js';

// files: the models; far: m from the camera past which a clip is not stepped; turn: a second, how fast she turns to her
// way; stride: m/s at which the walk clip, and run: the run clip, look right (others: the clip sped or slowed to her pace);
// fade: s one clip blends into the next; skin, shirt, legs, shoes: the colours a person's are of (her number picks
// each); bands: m over the feet of the model at rest (1.82 m tall, arms down) where the shoes end, the trousers end, the
// head begins; arm: m from the middle out from which a point is an arm (a sleeve over `hand`, a hand under it)
export const LOOK = {
  files: [PEOPLE.glb.a, PEOPLE.glb.b],
  far: 70, turn: 10, stride: 1.4, run: 4.6, fade: 0.2,
  skin: [0xf1c9a5, 0xe0ac80, 0xc68642, 0x8d5524, 0xffdbac, 0xd9a07a],
  shirt: [0x2f5d9e, 0xb23a3a, 0x3c7a4a, 0xe6e6e6, 0x2b2b2b, 0xd8a23a, 0x7a4fa0, 0x3aa0a8, 0xc96f2c, 0x5a6470, 0x9e2f6a],
  legs: [0x23324f, 0x2b2b2b, 0x5a4a3a, 0x6b6b6b, 0x3b4a2a, 0x1f1f2a, 0x7a6a50, 0x3a5a8a],
  shoes: [0x1a1a1a, 0x5a3a22, 0xe0e0e0],
  hair: [0x2a1c12, 0x0f0d0c, 0x7a5230, 0xc9a560, 0x9a9a9a, 0x5a2a14],
  // (and the hair: the head's top over `crown`, its back over `nape` behind `back` m from the face's middle)
  bands: { shoes: 0.12, legs: 0.97, head: 1.52, crown: 1.71, nape: 1.58, back: -0.03 }, arm: 0.25, hand: 1.02,
};
const GONE = 1e-3;
const pick = (list, n) => new THREE.Color(list[n % list.length]);

// her colours on her copy: each white point of the model by where on the body it is (the model's own colours stay)
function dressIn(v, look) {
  const B = LOOK.bands, hair = pick(LOOK.hair, Math.floor(look / 11)), skin = pick(LOOK.skin, look), shirt = pick(LOOK.shirt, Math.floor(look / 6)), legs = pick(LOOK.legs, Math.floor(look / 66)), shoes = pick(LOOK.shoes, Math.floor(look / 7));
  for (const { col, base, pos } of v.paints) {
    for (let i = 0; i < col.count; i++) {
      const r = base[i * 3], g = base[i * 3 + 1], b = base[i * 3 + 2];
      if (Math.min(r, g, b) < 0.99) {
        col.setXYZ(i, r, g, b);
        continue;
      }
      const y = pos.getY(i), arm = Math.abs(pos.getX(i)) > LOOK.arm;
      const c = y >= B.crown || (y >= B.nape && pos.getZ(i) < B.back) ? hair : y >= B.head ? skin : arm ? (y < LOOK.hand ? skin : shirt) : y >= B.legs ? shirt : y >= B.shoes ? legs : shoes;
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
  }
}
// a copy's shapes that take a person's own colours (their points' colours cloned: the rest is the model's, shared)
function paintsOf(root) {
  const paints = [];
  root.traverse(o => {
    if (!o.isMesh) return;
    const col = o.geometry.getAttribute('color');
    if (!col) return;
    o.geometry = o.geometry.clone();
    paints.push({ col: o.geometry.getAttribute('color'), base: Float32Array.from({ length: col.count * 3 }, (_, k) => col.getComponent(Math.floor(k / 3), k % 3)), pos: o.geometry.getAttribute('position') });
  });
  return paints;
}
/** A copy of a person's model (clone of ped-a, ped-b) in the colours of her number: a townsman of Hope (npc-view.js). */
export const paintCopy = (root, look) => dressIn({ paints: paintsOf(root) }, look);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
// the clip of what she is doing
const CLIP = { walk: 'walk', door: 'walk', out: 'walk', back: 'walk', flee: 'run', down: 'fall' };

export class PedViews {
  /** @param {THREE.Scene} scene */
  constructor(scene) {
    this.scene = scene;
    /** The copies of each model: free, or a person's. @type {{root:THREE.Object3D, mixer:THREE.AnimationMixer, clips:Record<string, THREE.AnimationAction>, paints:any[], now:string, id:number, yaw:number}[][]} */
    this.pools = [];
    /** A person's number → her copy. @type {Map<number, any>} */
    this.by = new Map();
  }

  /** The files to ask for: the game's map has a real city (the island has none: nothing is asked for). @param {any} W */
  wanted(W) {
    return W.realCities && W.realCities.length ? LOOK.files : [];
  }

  /** A model has come: its pool of copies, one for every person there may be. @param {any} g its glTF @param {number} i which model */
  dress(g, i) {
    const pool = [];
    for (let n = 0; n < PEDS.most; n++) {
      const root = clone(g.scene);
      root.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.frustumCulled = false; // (the box of its rest pose: mid-clip it would vanish at the screen's edge)
      });
      const paints = paintsOf(root); // (her own colours: the shape's points' colours of her own; the rest of the shape and the material are shared)
      const mixer = new THREE.AnimationMixer(root), clips = Object.fromEntries(g.animations.map(c => [c.name, mixer.clipAction(c)]));
      if (clips.fall) (clips.fall.setLoop(THREE.LoopOnce, 1), (clips.fall.clampWhenFinished = true));
      // (the first is never hidden, shrunk to nothing when nobody wears it: its shader is built now, not when a person comes)
      root.visible = n === 0;
      root.scale.setScalar(GONE);
      this.scene.add(root);
      pool.push({ root, mixer, clips, paints, now: '', id: 0, yaw: 0 });
    }
    this.pools[i] = pool;
  }

  /**
   * @param {import('../shared/sim.js').Sim} sim @param {THREE.Vector3} eye the camera @param {number} dt s of the picture
   * (0: the game stands, nothing is animated)
   */
  update(sim, eye, dt) {
    if (!this.pools.length) return;
    const list = sim.peds.list, here = new Set();
    for (const p of list) {
      if (p.state === 'in') continue; // (inside a house: not seen)
      let v = this.by.get(p.id);
      if (!v) {
        const pool = this.pools[p.look % this.pools.length] || this.pools.find(Boolean), free = pool && pool.find(o => !o.id);
        if (!free) continue;
        v = free;
        v.id = p.id;
        v.yaw = p.yaw;
        v.now = '';
        v.root.visible = true;
        v.root.scale.setScalar(1);
        dressIn(v, p.look);
        this.by.set(p.id, v);
      }
      here.add(p.id);
      v.yaw += turnTo(v.yaw, p.yaw) * (dt ? ease(LOOK.turn, dt) : 1);
      v.root.position.set(p.x, p.y, p.z);
      v.root.rotation.set(0, v.yaw, 0);
      const clip = p.state === 'walk' && p.v === 0 ? 'idle' : CLIP[p.state] || 'idle';
      this.play(v, clip);
      // (her pace: the walk clip's own speed is LOOK.stride m/s)
      const a = v.clips[v.now];
      if (a && clip !== 'fall') a.timeScale = clip === 'run' ? PEDS.run / LOOK.run : clip === 'walk' ? p.v / LOOK.stride : 1;
      if (dt && eye.distanceToSquared(v.root.position) < LOOK.far * LOOK.far) v.mixer.update(dt);
    }
    // who is gone, or went in through a door: her copy is free again
    for (const [id, v] of this.by)
      if (!here.has(id)) {
        this.by.delete(id);
        v.id = 0;
        v.root.scale.setScalar(GONE);
        v.root.visible = this.pools.some(pool => pool[0] === v);
      }
  }

  // a clip begins, the last one fading out into it (the fall from its start, once)
  play(v, name) {
    if (v.now === name || !v.clips[name]) return;
    const next = v.clips[name], was = v.clips[v.now];
    next.reset().play();
    if (was) was.crossFadeTo(next, LOOK.fade, false);
    v.now = name;
  }
}
