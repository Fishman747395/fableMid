// A hero drawn as a 3D model (HEROES[hk].model, a .glb made in Blender by tools/models/*.py) instead of a sheet of sprites.
// It plays the model's clips (idle, walk, run, attack, jump) by what the snapshot says she does, and turns with her.
// The same face to the rest of the client as HeroSprite: `spr` (where she is), `hk`, update(), dispose(), the wings.
import * as THREE from 'three';
import { clone } from '../vendor/addons/utils/SkeletonUtils.js';
import { HEROES, MON, OWN_CAR, PEOPLE, TRAFFIC, heroModel, heroModels } from '../shared/config.js';
import { HeroSprite, blobMat } from './sprites.js';
import { freeBones } from './drop.js';
import { stream, PRIO } from './stream-loader.js';

/** @param {string} url @param {number} [prio]  how soon it is wanted (stream-loader.js PRIO): the game waits only for the first */
export const loadModel = (url, prio = PRIO.first) => stream.glb(url, prio); // (asked for twice, fetched once: the queue's)
// at boot: load the models (the heroes', the monsters', the cars', the people's) and build their shaders before anyone shows up (built at the first frame
// one is seen, they froze the page)
export function warmModels(renderer, camera, scene) {
  const urls = new Set([...heroModels(), ...Object.values(MON).map(m => m.glb), OWN_CAR.glb, ...Object.values(PEOPLE.glb), ...Object.values(TRAFFIC)].filter(Boolean));
  for (const url of urls)
    loadModel(url)
      .then(g => renderer.compileAsync && renderer.compileAsync(g.scene, camera, scene))
      .catch(e => console.warn('model', url, e));
}

const FADE = 0.15; // s: one clip blends into the next
const HIT = new THREE.Color(1, 0.55, 0.55);

export class HeroModel {
  constructor(scene, hk, skin = '') {
    this.hk = hk;
    this.H = HEROES[hk].sheet; // (the wings sit at the height of her sheet)
    this.spr = new THREE.Group(); // where she stands; the model goes in when it has loaded
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1), blobMat);
    this.blob.rotation.x = -Math.PI / 2;
    scene.add(this.spr, this.blob);
    this.hs = 1;
    this.t = 0;
    this.mats = [];
    this.gone = false;
    loadModel(heroModel(hk, skin)).then(g => !this.gone && this.dress(g)); // (her look: another model, the same clips)
  }
  dress(g) {
    const m = clone(g.scene);
    m.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.frustumCulled = false; // (a skinned mesh's bounds are those of its rest pose)
      o.material = o.material.clone(); // her own: to flash red when hit, to fade as a phantom
      this.mats.push(o.material);
    });
    this.spr.add(m);
    this.mixer = new THREE.AnimationMixer(m);
    this.acts = {};
    for (const c of g.animations) this.acts[c.name] = this.mixer.clipAction(c);
    this.acts.attack.clampWhenFinished = true;
    this.play('idle');
  }
  // once: the clip stops on its last frame (the cut), else it loops
  play(name, speed = 1, once = false) {
    const a = this.acts[name];
    a.timeScale = speed;
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.paused = false;
    if (this.cur === name) return a;
    if (this.cur) this.acts[this.cur].fadeOut(FADE);
    a.reset().fadeIn(FADE).play();
    this.cur = name;
    return a;
  }
  dispose(scene) {
    this.gone = true;
    scene.remove(this.spr, this.blob);
    if (this.wings) scene.remove(this.wings);
    if (this.mixer) this.mixer.stopAllAction();
    freeBones(this.spr);
    for (const m of this.mats) m.dispose();
  }
  // h: the hero from the snapshot; y: where her feet are, gy: the floor under her (the shadow)
  update(h, camYaw, dt, y, gy = y) {
    const vis = !h.dead && !h.car;
    this.spr.visible = this.blob.visible = vis;
    if (this.wings) this.wings.visible = vis && !!h.wing;
    if (!vis) return;
    this.t += dt;
    this.spr.position.set(h.x, y, h.z);
    this.spr.rotation.y = h.yaw || 0;
    if (this.mixer) {
      this.pose(h);
      this.mixer.update(dt);
      const ghost = h.phantom ? 0.45 + Math.sin(this.t * 30) * 0.15 : 1; // untouchable: half a ghost
      for (const m of this.mats) {
        m.color.copy(m.userData.base || (m.userData.base = m.color.clone()));
        if (h.hit) m.color.multiply(HIT);
        m.transparent = ghost < 1;
        m.opacity = ghost;
      }
    }
    if (h.wing) HeroSprite.prototype.updWings.call(this, h, y, 1, dt);
    const bs = Math.max(0.45, 1 - Math.max(0, y - gy) * 0.3);
    this.blob.scale.set(bs, bs, 1);
    this.blob.position.set(h.x, gy + 0.02, h.z);
  }
  // which clip, how fast, from what she does
  pose(h) {
    if (h.cast) {
      // a spell: the cut, timed to the cast
      const a = this.play('attack', 1, true);
      a.paused = true;
      a.time = Math.min(1, h.cast.t / h.cast.dur) * a.getClip().duration;
    } else if (h.phantom) this.play('attack', 3); // strikes in a row
    else if (h.storm > 0) {
      this.play('attack', 2);
      this.spr.rotation.y += this.t * 14; // the bladestorm: she spins as she walks
    } else if (h.dash) this.play('run', 1.6);
    else if (h.climb !== undefined || h.air) this.play('jump');
    else if (h.stun > 0 || !h.moving) this.play('idle');
    else this.play(h.run ? 'run' : 'walk', h.heat > 0 ? 1.3 : 1);
  }
}
