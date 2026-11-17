// The people of the places, drawn: for now the elder of Hope. The Sim knows only where each stands (shared/quests.js
// npcAt, config/quests.js NPCS); he is the page's own body: he stands there, plays his idle clip, turns to her when she
// comes near, and plays his talk clip while he speaks in a talk (client/talk-scene.js).
// His model is in the scene from the first frame, wherever she is: a skinned model is never culled (the box of its rest
// pose is not where its clip puts it), so it is drawn, and its shader built, as the game begins, never in the frame she
// first comes near him or a talk's camera first turns to him.
import * as THREE from 'three';
import { clone } from '../vendor/addons/utils/SkeletonUtils.js';
import { NPCS } from '../shared/config/quests.js';
import { npcAt } from '../shared/quests.js';
import { turnTo } from '../shared/hero.js';
import { loadModel } from './hero-model.js';
import { dressFigure } from './paint.js';

// Each person's model: a rigged .glb, its feet at 0, looking along +z, with the clip `idle` and, if it has one, `talk`
// (none: he plays idle as he speaks); hide: the names of its materials that are not drawn.
// A person's model is made by tools/hf/npc.py from Meshy's rigged files (one a clip): README «Модели, картинки и звук от Higgsfield».
export const LOOK = {
  elder: { model: 'assets/models/npc/elder.glb' }, // (Higgsfield: Meshy's rigged old man, his clips joined by tools/hf/npc.py)
  near: 9, // m: she is this near, he looks at her (further: he looks along his place's road again)
  turn: 4, // a second: how fast he turns
  fade: 0.3, // s: one clip blends into the next
};
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

export class NpcViews {
  /** Loads the models of the people the map has a spot for, and stands them there. @param scene @param W  the map */
  static async load(scene, W) {
    const keys = Object.keys(NPCS).filter(k => npcAt(W, k) && LOOK[k]);
    const models = await Promise.all(keys.map(k => loadModel(LOOK[k].model)));
    dressFigure(models); // (the painted look's rim and light at night, as on her figure)
    return new NpcViews(scene, W, Object.fromEntries(keys.map((k, i) => [k, models[i]])));
  }

  /** @param scene @param W  the map @param {Record<string, any>} models  a loaded glTF for each person */
  constructor(scene, W, models) {
    /** Each person: his spot (the Sim's), his model's root, its clips, the clip it plays. @type {Record<string, {at:any, root:any, mixer:any, clips:Record<string, any>, now:string}>} */
    this.people = {};
    for (const key in models) {
      const at = npcAt(W, key), root = clone(models[key].scene), hide = LOOK[key].hide || [];
      root.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.frustumCulled = false; // (the box of its rest pose: mid-clip it would vanish at the screen's edge)
        if ([].concat(o.material).some(m => hide.includes(m.name))) o.visible = false;
      });
      root.position.set(at.x, at.y, at.z);
      root.rotation.y = at.yaw;
      scene.add(root);
      const mixer = new THREE.AnimationMixer(root), clips = Object.fromEntries(models[key].animations.map(c => [c.name, mixer.clipAction(c)]));
      this.people[key] = { at, root, mixer, clips, now: '' };
      this.play(this.people[key], 'idle');
    }
  }

  /** A person's place in the picture (a talk's camera frames him by it), or null: the map has no spot for him. */
  of(key) {
    const P = this.people[key];
    return P ? P.at : null;
  }

  play(P, name) {
    const clip = P.clips[name] ? name : 'idle', next = P.clips[clip];
    if (!next || P.now === clip) return;
    if (P.now) (P.clips[P.now].fadeOut(LOOK.fade), next.reset().fadeIn(LOOK.fade).play());
    else next.play();
    P.now = clip;
  }

  /**
   * @param dt  s of the picture (0: the game stands) @param {{x:number, z:number}} her  where she is drawn
   * @param {string | null} speaking  who speaks in a talk now (talk-scene.js)
   */
  update(dt, her, speaking) {
    for (const key in this.people) {
      const P = this.people[key], near = Math.hypot(her.x - P.at.x, her.z - P.at.z) < LOOK.near || speaking === key;
      const yaw = near ? Math.atan2(her.x - P.at.x, her.z - P.at.z) : P.at.yaw;
      P.root.rotation.y += turnTo(P.root.rotation.y, yaw) * ease(LOOK.turn, dt);
      this.play(P, speaking === key ? 'talk' : 'idle');
      P.mixer.update(dt);
    }
  }
}
