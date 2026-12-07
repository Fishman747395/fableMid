// The people of the places, drawn: the elder of Hope and those who give side tasks. The Sim knows only where each
// stands (shared/quest-places.js npcAt, config/quests.js NPCS); he is the page's own body: he stands there, plays his
// idle clip, turns to her when she comes near, and plays his talk clip while he speaks in a talk (client/talk-scene.js).
// Over his head a gold «!» when he has a task for her, a «?» when she has one to hand in to him (side-quests.js mark);
// and the things her side tasks send her for lie where the Sim says (quest-places.js thingAt), a sack with a gold
// spark over it, while she is to pick them up. These are made once, in the scene from the first frame, and shrunk to
// nothing when not shown; hidden outright only after the first frames (WARM), when their shaders have been built.
// A person's model comes after the game has begun (late-models.js: the game does not wait for megabytes of people
// she is not yet near); until then his place, and the marks over it, are there without him. It is a skinned model with
// a picture, as her own is: it wears the shader built for hers at the start, so none is built when he comes.
import * as THREE from 'three';
import { clone } from '../vendor/addons/utils/SkeletonUtils.js';
import { NPCS, SIDES, SMITHS } from '../shared/config/quests.js';
import { STOP_LOOK } from './stop-words.js';
import { HOPE_LOOK } from './hope-words.js';
import { TOWN_LOOK } from './town-words.js';
import { paintCopy } from './peds-view.js';
import { npcAt, thingAt } from '../shared/quest-places.js';
import { turnTo } from '../shared/hero.js';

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
  oldfisher: { model: 'assets/models/npc/elder.glb' }, // (the Old Fisherman of the quay: the old man's, until his own)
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
for (const k of SMITHS) LOOK[`smith-${k}`] = LOOK.smith; // (the other towns' smiths: Демид's look, until each has his own)
Object.assign(LOOK, STOP_LOOK, HOPE_LOOK, TOWN_LOOK); // (the hosts and the millers of the first zone's stops: client/stop-words.js; the people who walk the town of Hope: client/hope-words.js)
const STRIDE = 1.4; // m/s at which the people's walk clip looks right (client/peds-view.js LOOK.stride): slower or faster, the clip is too
const GONE = 1e-3; // (the scale of what is not shown: drawn, all but nothing)
// frames, from the first, in which what is not shown is still drawn (at GONE): its shaders and shapes go to the video
// card then (first-sight.js, on the start screen as she plays). After them it is hidden outright: a mark or a sack
// drawn all but nothing is still a draw each, some ninety a frame in a town; the shader it needs when shown is the one
// built then (the marks share two materials, the sacks two)
const WARM = 30;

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
  /**
   * @param scene @param W  the map
   * @param {Record<string, any>} [models]  a model's file → its loaded glTF, of those that have come (the rest: dress)
   */
  constructor(scene, W, models = {}, quests = null) {
    this.scene = scene;
    /** Her tasks' system: where a person who walks the town of Hope is now (quests.js who: hope-folk.js); none: only the map's spots. */
    this.quests = quests;
    const where = k => (quests ? quests.who(k) : npcAt(W, k));
    /** Each person the map has a spot for: his spot (the Sim's; one who walks: where he is, put anew each frame), and when his model has come (dress) its root, its clips, the clip it plays. @type {Record<string, {at:any, walk:boolean, root:any, mixer:any, clips:Record<string, any>, now:string, marks:any}>} */
    this.people = {};
    for (const key of Object.keys(NPCS).filter(k => where(k) && LOOK[k] && LOOK[k].model)) {
      const at = { ...where(key) };
      this.people[key] = { at, walk: !!(NPCS[key].walk && quests), root: null, mixer: null, clips: {}, now: '', marks: this.marks(scene, at) };
      if (models[LOOK[key].model]) this.dress(key, models[LOOK[key].model]);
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

  /** The people whose model has not come, each with its file. @returns {[string, string][]} */
  waiting() {
    return Object.keys(this.people).filter(k => !this.people[k].root).map(k => [k, LOOK[k].model]);
  }

  /**
   * A person's model has come: a copy of it stands on his spot. (A copy as it was made: the model itself may be
   * her own class's, hidden and moved by her view.)
   * @param {string} key  the person @param g  the loaded glTF
   */
  dress(key, g) {
    const P = this.people[key];
    if (!P || P.root) return;
    const at = P.at, root = clone(g.scene), hide = LOOK[key].hide || [];
    if (LOOK[key].paint !== undefined) paintCopy(root, LOOK[key].paint); // (a townsman in today's clothes, his own colours: peds-view.js)
    root.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.frustumCulled = false; // (the box of its rest pose: mid-clip it would vanish at the screen's edge)
      if ([].concat(o.material).some(m => hide.includes(m.name))) o.visible = false;
    });
    root.visible = true;
    root.position.set(at.x, at.y, at.z);
    root.rotation.set(0, at.yaw, 0);
    root.scale.setScalar(LOOK[key].s || 1);
    this.scene.add(root);
    P.root = root;
    P.mixer = new THREE.AnimationMixer(root);
    P.clips = Object.fromEntries(g.animations.map(c => [c.name, P.mixer.clipAction(c)]));
    this.play(P, 'idle');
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

  play(P, name, pace = 1) {
    const clip = P.clips[name] ? name : 'idle', next = P.clips[clip];
    if (next) next.timeScale = pace;
    if (!next || P.now === clip) return;
    if (P.now) (P.clips[P.now].fadeOut(LOOK.fade), next.reset().fadeIn(LOOK.fade).play());
    else next.play();
    P.now = clip;
  }

  /**
   * @param dt  s of the picture (0: the game stands) @param {{x:number, z:number}} her  where she is drawn
   * @param {string | null} speaking  who speaks in a talk now (talk-scene.js)
   * @param {import('../shared/side-quests.js').SideQuests} [side]  her side tasks: the marks over the heads, the things to pick up
   * @param {number} [part]  a share of a step past the Sim's last: where the people who walk are drawn
   */
  update(dt, her, speaking, side, part = 0) {
    const M = LOOK.mark, t = (this.t += dt), bob = Math.sin(t * M.beat * 2 * Math.PI) * M.bob, warm = (this.frames = (this.frames || 0) + 1) <= WARM;
    for (const key in this.people) {
      const P = this.people[key], mark = side && !speaking ? side.mark(key) : '';
      if (P.walk) Object.assign(P.at, this.quests.who(key, part)); // (where he walks now: hope-folk.js)
      for (const kind in P.marks) {
        const g = P.marks[kind];
        g.scale.setScalar(kind === mark ? 1 : GONE);
        g.visible = warm || kind === mark;
        g.position.set(P.at.x, P.at.y + M.up * (LOOK[key].s || 1) + bob, P.at.z);
        g.rotation.y = t * M.spin;
      }
    }
    const open = side && side.open();
    for (const id in this.things) {
      const T = this.things[id], task = open && side.on.find(x => x.id === id);
      T.root.scale.setScalar(task && !task.got ? 1 : GONE);
      T.root.visible = warm || !!(task && !task.got);
      T.spark.rotation.y = t * M.spin * 2;
      T.spark.position.y = LOOK.thing.spark + bob;
    }
    for (const key in this.people) {
      const P = this.people[key], near = Math.hypot(her.x - P.at.x, her.z - P.at.z) < LOOK.near || speaking === key;
      if (!P.root) continue; // (his model has not come yet)
      const going = P.walk && P.at.act === 'walk', yaw = near && !going ? Math.atan2(her.x - P.at.x, her.z - P.at.z) : P.at.yaw; // (one walking looks where he goes)
      if (P.walk) P.root.position.set(P.at.x, P.at.y, P.at.z);
      P.root.rotation.y += turnTo(P.root.rotation.y, yaw) * ease(LOOK.turn, dt);
      if (speaking === key) this.play(P, LOOK[key].talk || 'talk');
      else if (going) this.play(P, 'walk', P.at.speed / STRIDE);
      else this.play(P, 'idle');
      P.mixer.update(dt);
    }
  }
}
