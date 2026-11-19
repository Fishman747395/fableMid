// The people of the places, drawn: the elder of Hope and those who give side tasks. The Sim knows only where each
// stands (shared/quest-places.js npcAt, config/quests.js NPCS); he is the page's own body: he stands there, plays his
// idle clip, turns to her when she comes near, and plays his talk clip while he speaks in a talk (client/talk-scene.js).
// Over his head a gold «!» when he has a task for her, a «?» when she has one to hand in to him (side-quests.js mark);
// and the things her side tasks send her for lie where the Sim says (quest-places.js thingAt), a sack with a gold
// spark over it, while she is to pick them up. These are made once, in the scene from the first frame, and shrunk to
// nothing when not shown (never hidden: a hidden thing's shader would be built the frame it is first shown).
// His model is in the scene from the first frame, wherever she is: a skinned model is never culled (the box of its rest
// pose is not where its clip puts it), so it is drawn, and its shader built, as the game begins, never in the frame she
// first comes near him or a talk's camera first turns to him.
import * as THREE from 'three';
import { clone } from '../vendor/addons/utils/SkeletonUtils.js';
import { NPCS, SIDES } from '../shared/config/quests.js';
import { npcAt, thingAt } from '../shared/quest-places.js';
import { turnTo } from '../shared/hero.js';
import { loadModel } from './hero-model.js';
import { dressFigure } from './paint.js';

// Each person's model: a rigged .glb, its feet at 0, looking along +z, with the clip `idle` and, if it has one, `talk`
// (none: he plays idle as he speaks); hide: the names of its materials that are not drawn.
// A person's model is made by tools/hf/npc.py from Meshy's rigged files (one a clip): README «Модели, картинки и звук от Higgsfield».
export const LOOK = {
  elder: { model: 'assets/models/npc/elder.glb' }, // (Higgsfield: Meshy's rigged old man, his clips joined by tools/hf/npc.py)
  // the givers of side tasks: stand-ins until each has a model of his own (Higgsfield, as the elder's): the old man's,
  // and the heroines' of the classes (their weapons in hand: the hunter's bow, the scout's blade)
  goatwife: { model: 'assets/models/hero/healer.glb' },
  hunter: { model: 'assets/models/hero/archer.glb' },
  woodcutter: { model: 'assets/models/npc/elder.glb' },
  fisher: { model: 'assets/models/hero/summoner.glb' },
  innkeeper: { model: 'assets/models/hero/assassin.glb' },
  keeper: { model: 'assets/models/hero/warlock.glb' },
  scout: { model: 'assets/models/hero/blade.glb' },
  // the village of Hope's own (s: the model's size, a child's is smaller)
  smith: { model: 'assets/models/hero/blade.glb' },
  child: { model: 'assets/models/hero/archer.glb', s: 0.62 },
  farmer: { model: 'assets/models/hero/summoner.glb' },
  near: 9, // m: she is this near, he looks at her (further: he looks along his place's road again)
  turn: 4, // a second: how fast he turns
  fade: 0.3, // s: one clip blends into the next
  // the mark over a head: its foot `up` m over his feet, `size` m tall, gold with a dark rim `rim` times its size,
  // bobbing `bob` m `beat` times a second, turning `spin` rad a second
  mark: { up: 2.15, size: 0.42, gold: 0xffc93a, dark: 0x2a1a00, rim: 1.18, bob: 0.06, beat: 0.6, spin: 1.4 },
  // a task's thing on the ground: a sack `sack` m across, its spark `spark` m over the ground, `glint` m across
  thing: { sack: 0.42, cloth: 0x8a6a44, spark: 0.95, glint: 0.16 },
};
const GONE = 1e-3; // (the scale of what is not shown: drawn, all but nothing)

// «!» and «?»: a few simple shapes, standing (the «?»'s hook a bent tube), their foot at 0, `h` m tall
function markOf(kind, h, mat) {
  const g = new THREE.Group(), w = h * 0.11, dot = new THREE.Mesh(new THREE.SphereGeometry(w * 1.05, 10, 8), mat);
  dot.position.y = w;
  g.add(dot);
  if (kind === '!') {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(w * 1.25, w * 0.8, h * 0.62, 10), mat);
    bar.position.y = h * 0.62;
    g.add(bar);
  } else {
    const hook = new THREE.Mesh(new THREE.TorusGeometry(h * 0.2, w * 0.85, 8, 16, Math.PI * 1.5), mat);
    hook.position.y = h * 0.74;
    hook.rotation.z = -Math.PI * 0.5;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.85, w * 0.85, h * 0.2, 8), mat);
    stem.position.y = h * 0.42;
    g.add(hook, stem);
  }
  return g;
}
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

export class NpcViews {
  /** Loads the models of the people the map has a spot for, and stands them there. @param scene @param W  the map */
  static async load(scene, W) {
    const keys = Object.keys(NPCS).filter(k => npcAt(W, k) && LOOK[k] && LOOK[k].model);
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
      if (LOOK[key].s) root.scale.setScalar(LOOK[key].s);
      scene.add(root);
      const mixer = new THREE.AnimationMixer(root), clips = Object.fromEntries(models[key].animations.map(c => [c.name, mixer.clipAction(c)]));
      this.people[key] = { at, root, mixer, clips, now: '', marks: this.marks(scene, at) };
      this.play(this.people[key], 'idle');
    }
    /** The things of the side tasks that send her to pick one up: each where it lies, its sack and its spark. @type {Record<string, {at:any, root:any, spark:any}>} */
    this.things = {};
    const T = LOOK.thing, cloth = new THREE.MeshStandardMaterial({ color: T.cloth, roughness: 0.95 }), spark = new THREE.MeshBasicMaterial({ color: LOOK.mark.gold, fog: false });
    for (const q of SIDES) {
      const at = q.bring && thingAt(W, q.bring);
      if (!at) continue;
      const root = new THREE.Group(), sack = new THREE.Mesh(new THREE.SphereGeometry(T.sack / 2, 10, 8), cloth), glint = new THREE.Mesh(new THREE.OctahedronGeometry(T.glint / 2), spark);
      sack.scale.y = 0.8;
      sack.position.y = T.sack * 0.36;
      sack.castShadow = true;
      glint.position.y = T.spark;
      root.add(sack, glint);
      root.position.set(at.x, at.y, at.z);
      root.scale.setScalar(GONE);
      scene.add(root);
      this.things[q.id] = { at, root, spark: glint };
    }
    this.t = 0;
  }

  // the «!» and the «?» over a person's head, each with its dark rim (its back faces, a little bigger)
  marks(scene, at) {
    const M = LOOK.mark, gold = (this.gold ||= new THREE.MeshBasicMaterial({ color: M.gold, fog: false }));
    const dark = (this.dark ||= new THREE.MeshBasicMaterial({ color: M.dark, fog: false, side: THREE.BackSide }));
    const out = {};
    for (const kind of ['!', '?']) {
      const g = new THREE.Group(), rim = markOf(kind, M.size, dark);
      rim.scale.setScalar(M.rim);
      rim.position.y = (M.size * (1 - M.rim)) / 2;
      g.add(markOf(kind, M.size, gold), rim);
      g.position.set(at.x, at.y + M.up, at.z);
      g.scale.setScalar(GONE);
      scene.add(g);
      out[kind] = g;
    }
    return out;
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
   * @param {import('../shared/side-quests.js').SideQuests} [side]  her side tasks: the marks over the heads, the things to pick up
   */
  update(dt, her, speaking, side) {
    const M = LOOK.mark, t = (this.t += dt), bob = Math.sin(t * M.beat * 2 * Math.PI) * M.bob;
    for (const key in this.people) {
      const P = this.people[key], mark = side && !speaking ? side.mark(key) : '';
      for (const kind in P.marks) {
        const g = P.marks[kind];
        g.scale.setScalar(kind === mark ? 1 : GONE);
        g.position.y = P.at.y + M.up + bob;
        g.rotation.y = t * M.spin;
      }
    }
    const open = side && side.open();
    for (const id in this.things) {
      const T = this.things[id], task = open && side.on.find(x => x.id === id);
      T.root.scale.setScalar(task && !task.got ? 1 : GONE);
      T.spark.rotation.y = t * M.spin * 2;
      T.spark.position.y = LOOK.thing.spark + bob;
    }
    for (const key in this.people) {
      const P = this.people[key], near = Math.hypot(her.x - P.at.x, her.z - P.at.z) < LOOK.near || speaking === key;
      const yaw = near ? Math.atan2(her.x - P.at.x, her.z - P.at.z) : P.at.yaw;
      P.root.rotation.y += turnTo(P.root.rotation.y, yaw) * ease(LOOK.turn, dt);
      this.play(P, speaking === key ? 'talk' : 'idle');
      P.mixer.update(dt);
    }
  }
}
