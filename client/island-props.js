// The lands' own things on the page (the Sim's: shared/island-props.js W.props): the canyons' hoodoos, the moon
// forest's mushrooms, the crystals, the skulls, the dead trees, the columns, the obsidian, the wrecked boats, the
// boulders. It decides nothing: where each stands, how big and which way is the Sim's; here they are only drawn.
//   a model      assets/models/prop/<kind>.glb (Higgsfield's, fitted by tools/hf/props.py): two meshes, `<kind>`
//                and `<kind>-far`, and one picture; a kind that shines (the mushrooms, the obsidian's veins, the
//                embers, the crystals) has a second picture of what does
//   a square     the things of a square of the map (ISLE.props.cell m) are two things of the scene a kind: all of
//                them near the camera with the near mesh, all of them further with the far one; nothing past the
//                kind's own reach (a mushroom is not looked for at 500 m) nor past the haze
// Never a mesh a thing; a thing's own yaw, size and a slight tint of its own are its instance's. A kind's material
// is one, made when its model has come (on the start screen), and one tiny thing of each kind and mesh is drawn
// under the camera from then on for a while (the seeds, as the trees'): its shader is built and its shapes and
// pictures are on the video card before the first square of it is made. What shines is the material's own light,
// more by night: no lamp, no pass over the picture.
import * as THREE from 'three';
import { ISLE } from '../shared/config/island.js';
import { stream, PRIO } from './stream-loader.js';

const DIR = 'assets/models/prop';
// (the picture's own numbers, not the game's)
// near: m from the camera to the nearest of a square's things of a kind: nearer (times the graphics' reach) they wear the near
// mesh; back: m further they turn far again (no flicker at the line); keep: m past the furthest reach a square's
// things are kept before they are given back to the video card; hide: m past the haze's far edge nothing is drawn;
// budget: ms of a frame the making of squares may take (one at least); sink: a thing stands this share of its size
// in the ground, under the lowest of the land round its foot (`foot`: of its kind's base that far out);
// tint: each thing is this much darker .. lighter than its picture; seeds: s the seeds are drawn after the last model has come
export const PROPS = { near: 70, back: 20, keep: 200, hide: 60, budget: 1, sink: 0.03, foot: 0.7, tint: [0.84, 1.08], seeds: 6 };
// A kind: see: m: how far it is drawn at all (at the graphics' full reach: a tall thing is a landmark, a small one
// is a dot); lift: its picture is drawn this many times lighter (the boulders' is dark: the concept's are grey); glow: how bright what shines of it is [by day, deep in the night]; dim: it throws no shadow (the
// mushrooms shine, and stand in the forest's shade: forty of them near the camera would be drawn twice)
const LOOK = {
  hoodoo: { see: 650 }, 'moon-shrooms': { see: 260, glow: [0.35, 1.25], dim: true }, crystals: { see: 480, glow: [0.25, 1] }, skull: { see: 380 },
  'swamp-tree': { see: 420 }, 'charred-tree': { see: 420, glow: [0.6, 1.6] }, column: { see: 520 }, obsidian: { see: 520, glow: [0.7, 1.8] },
  'boat-wreck': { see: 420 }, boulder: { see: 280, lift: 1.45 },
};

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);

export class IslandProps {
  /** @param scene  the three.js scene @param W  the island (W.props: shared/island-props.js) */
  constructor(scene, W) {
    this.scene = scene;
    this.W = W;
    this.size = ISLE.props.cell; // m: a square's side
    this.root = new THREE.Group(); // (one thing of the scene: what hides things past the haze leaves it alone, far-cull.js)
    this.root.name = 'island-props';
    scene.add(this.root);
    /** The kinds whose models have come: kind → {near, far: shapes, mat, unit: 1 / the model's size m}. */
    this.kinds = new Map();
    /** The squares round the camera, by their number: {x, z, things: [{kind, near, far: the two things, d: m from the camera, whole: the near one is shown}] | null}. */
    this.blocks = new Map();
    this.waiting = 0; // models asked for and not come yet
    this.seeds = [];
    this.seedEnd = Infinity; // the page's time, s, the seeds are drawn until
    this.built = 0; // squares made so far (for the tests)
    this.farR = 650;
    this.fogK = 1;
    if (W.props) this.load();
  }

  // the models, asked for with the game: nobody waits for them; a square is made of the kinds that have come when
  // all have (or have failed)
  load() {
    for (const kind in ISLE.props.kinds) {
      this.waiting++;
      stream.glb(`${DIR}/${kind}.glb`, PRIO.land).then(
        g => {
          const mesh = name => /** @type {import('three').Mesh} */ (g.scene.getObjectByName(name));
          const near = mesh(kind), far = mesh(kind + '-far');
          if (!near || !far) throw new Error('no mesh of that name in it');
          const from = /** @type {import('three').MeshStandardMaterial} */ (near.material), L = LOOK[kind], K = ISLE.props.kinds[kind];
          const mat = new THREE.MeshLambertMaterial({ map: from.map });
          if (from.emissiveMap && L.glow) Object.assign(mat, { emissiveMap: from.emissiveMap, emissive: new THREE.Color(0xffffff), emissiveIntensity: L.glow[0] });
          // (come while the game runs, its shader is built beside the frames before a thing of it is drawn: stream-loader.js built)
          const seeds = [near.geometry, far.geometry].map(shape => this.thing(shape, mat, 1, true));
          return stream.built(seeds).then(() => {
            this.kinds.set(kind, { near: near.geometry, far: far.geometry, mat, unit: 2 / (K.size[0] + K.size[1]), glow: mat.emissiveMap ? L.glow : null });
            for (const im of seeds) this.seed(im);
            this.arrived();
          });
        },
        e => (console.warn("a prop's model did not load:", kind, e && e.message), this.arrived()),
      );
    }
  }
  arrived() {
    if (--this.waiting === 0) for (const b of this.blocks.values()) this.drop(b); // (squares made before the last model came: made again, whole)
  }

  // an instanced thing of the props (every one takes shadows: a thing that did not would need another shader)
  thing(shape, mat, n, cast) {
    const im = new THREE.InstancedMesh(shape, mat, n);
    im.castShadow = cast;
    im.receiveShadow = true;
    return im;
  }
  /** One tiny thing under the camera's feet, drawn in every frame while the seeds are. */
  seed(im) {
    im.setMatrixAt(0, _m.makeScale(0.001, 0.001, 0.001));
    im.setColorAt(0, _c.set(0xffffff));
    im.frustumCulled = false;
    this.root.add(im);
    this.seeds.push(im);
  }

  /** The graphics setting: how far the plants are drawn, how far one sees. */
  setQuality(q) {
    this.farR = q.vegR;
    this.fogK = q.fog;
  }
  // m: how far a kind is drawn
  reach(kind) {
    return Math.min(this.farR, LOOK[kind].see * this.fogK);
  }

  // the things of a square, a kind at a time: its near things and its far ones, the same instances
  make(b) {
    const W = this.W, by = {};
    for (const p of W.props.cell(b.bi, b.bj)) if (this.kinds.has(p.kind)) (by[p.kind] ||= []).push(p);
    b.things = [];
    for (const kind in by) {
      const list = by[kind], K = this.kinds.get(kind), foot = ISLE.props.kinds[kind].base * PROPS.foot;
      const near = this.thing(K.near, K.mat, list.length, !LOOK[kind].dim), far = this.thing(K.far, K.mat, list.length, false);
      list.forEach((p, i) => {
        // (it stands on the lowest of the land round its foot, a little in it: on a slope no side of it hangs in the air)
        const d = foot * p.s;
        const y = Math.min(W.groundAt(p.x, p.z), W.groundAt(p.x + d, p.z), W.groundAt(p.x - d, p.z), W.groundAt(p.x, p.z + d), W.groundAt(p.x, p.z - d)) - PROPS.sink * p.s;
        const k = p.s * K.unit, t = (PROPS.tint[0] + (PROPS.tint[1] - PROPS.tint[0]) * p.k) * (LOOK[p.kind].lift || 1);
        _m.compose(_v.set(p.x, y, p.z), _q.setFromAxisAngle(UP, p.yaw), _s.set(k, k, k));
        // (a slight tint of its own: lighter or darker, and a touch warmer or colder by the same number's other digits)
        _c.setRGB(t * (1 + 0.04 * Math.sin(p.k * 97)), t, t * (1 - 0.04 * Math.sin(p.k * 97)));
        for (const im of [near, far]) im.setMatrixAt(i, _m), im.setColorAt(i, _c);
      });
      for (const im of [near, far]) {
        im.instanceMatrix.needsUpdate = true;
        im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        im.visible = false;
        this.root.add(im);
      }
      b.things.push({ kind, near, far, d: 0, whole: false });
    }
    this.built++;
  }
  // a square's things given back to the video card (the shapes and the materials are the kinds': they stay)
  drop(b) {
    for (const t of b.things || []) for (const im of [t.near, t.far]) this.root.remove(im), im.dispose();
    b.things = null;
  }

  /**
   * Once a frame.
   * @param eye  the camera's place @param {number} t  the page's time, s @param {number} night  0 by day .. 1 deep in the night
   */
  update(eye, t, night = 0) {
    if (!this.W.props) return;
    const B = this.size, half = B * 0.7072, fog = this.scene.fog, all = !this.waiting;
    let far = 0;
    for (const kind of this.kinds.keys()) far = Math.max(far, this.reach(kind));
    // the squares in reach: what is still to be made, the nearest first, as many as the frame's budget lets
    if (all && far > 0) {
      const ci = Math.floor(eye.x / B), cj = Math.floor(eye.z / B), n = Math.ceil((far + half) / B), work = [];
      for (let bi = ci - n; bi <= ci + n; bi++)
        for (let bj = cj - n; bj <= cj + n; bj++) {
          const x = (bi + 0.5) * B, z = (bj + 0.5) * B, d = Math.hypot(x - eye.x, z - eye.z);
          if (d > far + half) continue;
          const key = bi * 4096 + bj;
          let b = this.blocks.get(key);
          if (!b) this.blocks.set(key, (b = { bi, bj, x, z, things: null }));
          if (!b.things) work.push({ b, d });
        }
      if (work.length) {
        work.sort((p, q) => p.d - q.d);
        const t0 = performance.now();
        for (const { b } of work) {
          this.make(b);
          if (performance.now() - t0 > PROPS.budget) break;
        }
      }
    }
    // what is shown: a square's things with the near mesh near the camera, with the far one further, as far as the
    // kind is drawn and the haze lets see; what is far behind is given back
    const nearR = PROPS.near * this.fogK;
    for (const [key, b] of this.blocks) {
      const d = Math.hypot(b.x - eye.x, b.z - eye.z);
      if (d > far + half + PROPS.keep) {
        this.drop(b);
        this.blocks.delete(key);
        continue;
      }
      if (!b.things) continue;
      // (m from the camera to the ball round a kind's things of the square: a group fills a corner of its square, not the square)
      for (const t of b.things) {
        const s = t.near.boundingSphere;
        t.d = Math.max(0, Math.hypot(s.center.x - eye.x, s.center.z - eye.z) - s.radius);
        t.whole = t.d < nearR || (t.whole && t.d < nearR + PROPS.back);
        const shown = t.d < fog.far + PROPS.hide && t.d < this.reach(t.kind);
        t.near.visible = shown && t.whole;
        t.far.visible = shown && !t.whole;
      }
    }
    // what shines: brighter by night
    for (const K of this.kinds.values()) if (K.glow) K.mat.emissiveIntensity = K.glow[0] + (K.glow[1] - K.glow[0]) * night;
    if (this.seeds.length) {
      for (const s of this.seeds) s.position.set(eye.x, eye.y - 40, eye.z);
      if (all && this.seedEnd === Infinity) this.seedEnd = t + PROPS.seeds;
      if (t > this.seedEnd) {
        for (const s of this.seeds) this.root.remove(s), s.dispose();
        this.seeds.length = 0;
      }
    }
  }
}
