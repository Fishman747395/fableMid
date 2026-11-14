// The trees' picture: every tree of the map, whatever put it there, drawn tall. It decides nothing: the trees are the
// Sim's (shared/trees.js, W.trees: the very ones a car crashes into) and are only drawn here, round the camera.
//   near the camera    a block of trees is two things a kind: its trunks (bark, branches) and its crowns (leaves cut
//                      out of a picture, high over the camera's usual look)
//   further            one thing for all its kinds: a plain stem with a blob on it for each tree
//   past the haze      nothing
// Never a mesh a tree: a block is 128 m, in the forest some five hundred trees in one call. A block is built a step
// a frame, the nearest first; every material is drawn from the first frame on (the seeds), so no shader is built on
// the way to a tree. A kind of tree is a line of LOOK: its trunk's shape, its bark's colour, its crown's picture
// and where its clusters of leaves sit. The bark and the crowns are Higgsfield's pictures (assets/tex/forest-bark,
// forest-crown, tree-crown-*); until one has come, or if it never does, its plain colour is drawn.
// What lies under the trees of a land is that land's own (the forest's fallen leaves: forest.js, `ground` here).
import * as THREE from 'three';
import { lightThrough } from './forest-air.js';
import { trunkShapes, crownShapes, farShape, shadowOf, thinsNearEye, WHITE } from './tree-shapes.js';

const TAU = Math.PI * 2;
// (the picture's own numbers, not the game's)
export const WOOD = {
  block: 2, // cells of the trees (64 m) along a block's side
  // m from the camera to a block's nearest point: nearer than `near` (times the graphics setting's reach) its trees
  // are drawn whole, so every tree that near is (a far block draws a share of its trees: a trunk she could run into
  // must never be one left out); a block of no more than `few` trees (the open land, a street: not the forest) is
  // whole `open` times as far, its trees stand alone against the sky and a plain one is seen for what it is;
  // `back` m further a whole one turns plain again (no flicker at the line); a thing is kept `keep` m further than
  // it is drawn before it is given back to the video card; `hide`: m past the haze's far edge a block is not drawn
  near: 90, few: 160, open: 2, back: 30, keep: 150, hide: 60,
  budget: 2.5, // ms of a frame the building of blocks may take (one step at least)
  // a trunk: rad it leans at most; m it goes on into the ground (a slope); the bark's picture is laid this many
  // times up its height and `round` times round it; its colour with no picture; how much lighter the picture is drawn;
  // shadow: its shadow is this many times as wide as itself (a thin one is blurred away by the shadows' soft edge);
  // eye: m in front of the camera: nearer than the first a trunk is not drawn, from there to the second it thins out
  // in dots (the camera goes through trunks, and one between it and her would hide her)
  trunk: { tilt: 0.04, sink: 0.5, tile: 5, round: 2, plain: 0x4b3b40, lit: 2, shadow: 2, eye: [1.2, 5] },
  // the crowns: cut: how clear a point of the picture may be and still be drawn; shade: in a crown's shadow its
  // picture is this many times smaller, so the sun comes through between the clusters and lies on the ground in
  // patches (whole, they roof the forest and all under them is shade)
  crown: { cut: 0.35, shade: 1.8 },
  // a far tree: its stem's colour and its width in trunk's radii
  far: { stem: 0x3d3136, thick: 0.8 },
  seeds: 4, // s after the pictures have come that the seeds are still drawn
};
// The kinds of trees (shared/config/core.js TREES.kinds), as they are drawn.
//   trunk  its shape (tree-shapes.js); bark: its colour over the bark's picture, from the darkest to the lightest
//          (as light is counted, not as it looks: twice the number is far from twice as light)
//   c      m from the trunk to the crown's edge of a tree that has no `c` of its own (the forest's)
//   shape  its cluster of leaves (tree-shapes.js)
//   at     its clusters of leaves, at these shares of its height; w: each this share of `c` from its middle to its
//          edge at most, `vary` of that less at the least; off: up to this share of `c` aside of the trunk (the top
//          one `tip` of that); pic: the cluster's picture; plain: its colour with no picture; tints: a tree is of one
//          of these colours
//   far    the blob of a far tree: at this share of its height, `wide` of `c` to its sides, `tall` of its height up
//          and down; color; share: of the trees that many are drawn far away (the forest's blobs are wide: through
//          the haze it is as thick)
const LOOK = {
  gold: {
    trunk: 'bent', bark: [[0.78, 0.76, 0.8], [1.15, 1.13, 1.18]], c: 5.4, shape: 'roof',
    at: [0.76, 0.88, 0.98], w: [0.93, 0.93, 0.93], vary: 0.32, off: 0.44, tip: 0.35, pic: 'assets/tex/forest-crown.png', plain: 0xe0b040,
    tints: [0xffffff, 0xffffff, 0xffffff, 0xffffff, 0xfff0c0, 0xffd9a0, 0xffbe80, 0xff8f66, 0xe8ffb0],
    far: { at: 0.86, wide: 0.9, tall: 0.1, color: 0xe8bc50, share: 0.6 },
  },
  oak: {
    trunk: 'oak', bark: [[0.7, 0.6, 0.52], [1, 0.86, 0.72]], c: 7, shape: 'ball',
    at: [0.52, 0.66, 0.8, 0.93], w: [0.85, 1, 0.9, 0.62], vary: 0.2, off: 0.28, tip: 0.3, pic: 'assets/tex/tree-crown-oak.png', plain: 0x4f8a34,
    tints: [0xffffff, 0xffffff, 0xf0ffd8, 0xe4f2c4, 0xfff6c8],
    far: { at: 0.72, wide: 0.9, tall: 0.27, color: 0x86b84a, share: 1 },
  },
  pine: {
    trunk: 'mast', bark: [[0.95, 0.62, 0.5], [1.25, 0.84, 0.66]], c: 4.2, shape: 'roof',
    at: [0.4, 0.54, 0.68, 0.82, 0.95], w: [1, 0.85, 0.66, 0.46, 0.24], vary: 0.12, off: 0.06, tip: 0, pic: 'assets/tex/tree-crown-pine.png', plain: 0x2f6a4a,
    tints: [0xffffff, 0xffffff, 0xe6fff0, 0xf4ffd8],
    far: { at: 0.68, wide: 0.62, tall: 0.31, color: 0x3c8560, share: 1 },
  },
  birch: {
    // (its bark is the same dark picture, lit so much that only its darkest strokes are left: a birch's marks)
    trunk: 'bent', bark: [[6, 6, 5.8], [8.5, 8.5, 8.2]], c: 4.5, shape: 'ball',
    at: [0.58, 0.76, 0.93], w: [0.9, 1, 0.65], vary: 0.25, off: 0.3, tip: 0.3, pic: 'assets/tex/tree-crown-birch.png', plain: 0xa6cc48,
    tints: [0xffffff, 0xffffff, 0xf6ffd0, 0xfff4b0, 0xffe890],
    far: { at: 0.76, wide: 0.85, tall: 0.24, color: 0xb6d858, share: 1 },
  },
  palm: {
    trunk: 'palm', bark: [[1.05, 0.9, 0.74], [1.4, 1.2, 1]], c: 4.5, shape: 'roof',
    at: [0.955, 0.985], w: [1, 0.8], vary: 0.1, off: 0, tip: 0, pic: 'assets/tex/tree-crown-palm.png', plain: 0x4e8c3a,
    tints: [0xffffff, 0xf2ffd4, 0xfff8cc],
    far: { at: 0.97, wide: 0.9, tall: 0.05, color: 0x74aa48, share: 1 },
  },
  // (bare: its branches are all it has)
  dead: { trunk: 'bare', bark: [[0.62, 0.6, 0.58], [0.95, 0.92, 0.88]], c: 3.5, at: [], far: { share: 1 } },
};
const BARK = 'assets/tex/forest-bark.jpg';

const mix = (a, b, k) => a + (b - a) * k;
// a tree's own numbers for its picture, the same at every visit: a small stream begun from the tree's own number
const streamOf = k => {
  let s = (k * 4294967296) >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);

export class TreesView {
  /** @param scene  the three.js scene @param W  the map (W.trees) */
  constructor(scene, W) {
    this.scene = scene;
    this.W = W;
    this.size = W.VC * WOOD.block; // m: a block's side
    this.root = new THREE.Group(); // (one thing of the scene: what hides things past the haze leaves it alone, far-cull.js)
    scene.add(this.root);
    /** The blocks round the camera, by their number. */
    this.blocks = new Map();
    this.farR = 650; // m: how far the trees are drawn at all (the graphics setting: as the map's own plants)
    this.nearR = WOOD.near;
    this.treesK = 1; // the share of the far trees drawn (the graphics setting)
    this.built = 0; // steps of building done so far (for the tests)
    /** What lies under a block's trees near the camera, a land's own: (block) => void, a step at a time; it sets `floored` when done and may leave `floor`, a thing of `root`. */
    this.ground = null;

    const T = WOOD.trunk, C = WOOD.crown;
    this.kinds = Object.keys(LOOK);
    this.trunks = trunkShapes(T.tile, T.round);
    this.clusters = crownShapes();
    this.blob = farShape();
    this.bark = thinsNearEye(new THREE.MeshLambertMaterial({ color: T.plain }), T.eye);
    this.farMat = new THREE.MeshLambertMaterial();
    // the shadows: a trunk's is wider than the trunk; a crown's is its picture drawn smaller about its middle (three.js
    // cuts a shadow out by the thing's own picture), so the sun comes through between the clusters. One a kind of
    // crown: three.js hands a shadow's material its thing's picture, and one shared by two pictures would keep the first
    this.trunkShadow = shadowOf('forest-trunk', v => v.replace('#include <begin_vertex>', `#include <begin_vertex>\n\ttransformed.xz *= ${T.shadow.toFixed(2)};`));
    const crownShadow = () => shadowOf('forest-crown', v => v.replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\n\tvMapUv = ( vMapUv - 0.5 ) * ${C.shade.toFixed(2)} + 0.5;\n#endif`));
    /** A kind's crown: its material, its shadow's, its tints (before its picture has come it is flat pieces and throws no shadow: it would be one roof). */
    this.crowns = {};
    for (const k of this.kinds) {
      const L = LOOK[k];
      if (L.at.length) this.crowns[k] = { mat: lightThrough(new THREE.MeshLambertMaterial({ color: L.plain, side: THREE.DoubleSide })), shadow: crownShadow(), tints: L.tints.map(hex => new THREE.Color(hex)), leafy: false };
    }
    this.pending = 0; // pictures still on their way
    this.seedT = 0;
    this.load();
    this.makeSeeds();
  }

  // the pictures, each asked for once; a material wears its picture from the frame it has come
  load() {
    const get = (url, put) => {
      this.pending++;
      new THREE.TextureLoader().load(url, tex => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        put(tex);
        this.pending--;
      }, undefined, () => void this.pending--);
    };
    get(BARK, tex => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      this.bark.map = tex;
      this.bark.color.setScalar(WOOD.trunk.lit);
      this.bark.needsUpdate = true;
    });
    for (const k in this.crowns) {
      const K = this.crowns[k];
      get(LOOK[k].pic, tex => {
        Object.assign(K.mat, { map: tex, alphaTest: WOOD.crown.cut, needsUpdate: true });
        K.mat.color.set(0xffffff);
        K.leafy = true;
        this.root.traverse(o => o.material === K.mat && (o.castShadow = true));
      });
    }
  }

  /** The graphics setting: how far the trees are drawn, and how many of them. */
  setQuality(q) {
    this.farR = q.vegR;
    this.nearR = WOOD.near * q.fog;
    if (this.treesK === q.trees) return;
    this.treesK = q.trees;
    // (the far trees are made again with the new share)
    for (const b of this.blocks.values()) {
      if (b.far) this.root.remove(b.far), b.far.dispose();
      b.far = null;
      b.farMade = false;
    }
  }

  // an instanced thing of the trees
  thing(shape, mat, n, cast, receive, shadow) {
    const im = new THREE.InstancedMesh(shape, mat, n);
    im.castShadow = cast;
    im.receiveShadow = receive;
    if (shadow) im.customDepthMaterial = shadow;
    return im;
  }
  trunksOf(kind, n) {
    return this.thing(this.trunks[LOOK[kind].trunk], this.bark, n, true, true, this.trunkShadow);
  }
  crownsOf(kind, n) {
    const K = this.crowns[kind];
    return this.thing(this.clusters[LOOK[kind].shape], K.mat, n, K.leafy, false, K.shadow);
  }
  /** A thing made, its instances set: into the scene. */
  put(im) {
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    this.root.add(im);
    return im;
  }
  /** One tiny thing under the camera's feet, drawn in every frame while the seeds are (see makeSeeds). */
  seed(im) {
    im.setMatrixAt(0, _m.makeScale(0.01, 0.01, 0.01));
    im.setColorAt(0, WHITE);
    im.frustumCulled = false;
    this.root.add(im);
    this.seeds.push(im);
  }

  // One tiny thing of each kind under the camera's feet, drawn in every frame from the first: so the shaders of the
  // trees (and of their shadows, and those with the pictures once they have come) are built and every shape and
  // picture is sent to the video card on the start screen, not in the frame the first tree comes into view. They go
  // when the pictures have settled.
  makeSeeds() {
    this.seeds = [];
    this.seed(this.thing(this.blob, this.farMat, 1, false, false));
    for (const k of this.kinds) {
      this.seed(this.trunksOf(k, 1));
      if (this.crowns[k]) this.seed(this.crownsOf(k, 1));
    }
  }

  // ---- a block's things ----
  // the far trees: a stem and a blob each, all the kinds in one thing
  makeFar(b) {
    const W = this.W, F = WOOD.far, sink = WOOD.trunk.sink, list = b.trees.filter(t => t.k <= this.treesK * LOOK[t.kind].far.share);
    if (!list.length) return null;
    const im = this.thing(this.blob, this.farMat, list.length * 2, false, false);
    let n = 0;
    for (const t of list) {
      const L = LOOK[t.kind], R = streamOf(t.k), y = t.y ?? W.groundAt(t.x, t.z), turn = R() * TAU, c = t.c ?? L.c;
      im.setMatrixAt(n, _m.compose(_v.set(t.x, y + (t.h - sink) / 2, t.z), _q.setFromAxisAngle(UP, turn), _s.set(t.r * F.thick, (t.h + sink) / 2, t.r * F.thick)));
      im.setColorAt(n++, _c.set(F.stem));
      if (!L.at.length) continue;
      const K = this.crowns[t.kind], f = L.far;
      im.setMatrixAt(n, _m.compose(_v.set(t.x, y + t.h * f.at, t.z), _q, _s.set(c * f.wide, t.h * f.tall, c * f.wide)));
      im.setColorAt(n++, _c.set(f.color).multiply(K.tints[(R() * K.tints.length) | 0]).multiplyScalar(mix(0.85, 1.1, R())));
    }
    im.count = n;
    return this.put(im);
  }

  // the trunks and the crowns of a block, a kind at a time
  makeTrees(b) {
    const W = this.W, T = WOOD.trunk, by = {};
    for (const t of b.trees) (by[t.kind] ||= []).push(t);
    b.kinds = [];
    for (const kind in by) {
      const L = LOOK[kind], K = this.crowns[kind], list = by[kind], per = L.at.length;
      const trunks = this.trunksOf(kind, list.length), crowns = per ? this.crownsOf(kind, list.length * per) : null;
      list.forEach((t, i) => {
        const R = streamOf(t.k), y = t.y ?? W.groundAt(t.x, t.z), shade = R(), c = t.c ?? L.c;
        _q.setFromEuler(_e.set((R() * 2 - 1) * T.tilt, R() * TAU, (R() * 2 - 1) * T.tilt, 'YXZ'));
        trunks.setMatrixAt(i, _m.compose(_v.set(t.x, y - T.sink, t.z), _q, _s.set(t.r, t.h + T.sink, t.r)));
        trunks.setColorAt(i, _c.setRGB(mix(L.bark[0][0], L.bark[1][0], shade), mix(L.bark[0][1], L.bark[1][1], shade), mix(L.bark[0][2], L.bark[1][2], shade)));
        if (!per) return;
        const hue = K.tints[(R() * K.tints.length) | 0]; // (a tree is of one colour, its clusters a little apart)
        L.at.forEach((share, k) => {
          const a = R() * TAU, off = R() * L.off * c * (k === per - 1 ? L.tip : 1), r = c * L.w[k] * mix(1 - L.vary, 1, R());
          _q.setFromEuler(_e.set((R() * 2 - 1) * 0.2, R() * TAU, (R() * 2 - 1) * 0.2, 'YXZ'));
          crowns.setMatrixAt(i * per + k, _m.compose(_v.set(t.x + Math.cos(a) * off, y + t.h * share, t.z + Math.sin(a) * off), _q, _s.set(r, r, r)));
          crowns.setColorAt(i * per + k, _c.copy(hue).multiplyScalar(mix(0.84, 1.12, R())));
        });
      });
      b.kinds.push({ kind, trunks: this.put(trunks), crowns: crowns && this.put(crowns) });
    }
  }

  // one step of a block's building: its trees found (a cell a step), then its far look, then, near the camera, its
  // trunks and crowns, then what lies under them (some rows a step)
  build(b) {
    this.built++;
    if (!b.trees) {
      // (a cell of the trees a step: one nobody has asked for yet is made now, shared/trees.js)
      const N = WOOD.block, got = (b.got ||= []), a = (b.cells / N) | 0, c = b.cells % N;
      got.push(...this.W.trees.cell(b.bi * N + a, b.bj * N + c).trees);
      if (++b.cells === N * N) (b.trees = got), (b.got = null);
    } else if (!b.farMade) (b.far = this.makeFar(b)), (b.farMade = true);
    else if (!b.kinds) this.makeTrees(b);
    else this.ground(b);
  }
  // m from the camera a block's trees are drawn whole
  reach(b) {
    return this.nearR * (b.trees && b.trees.length <= WOOD.few ? WOOD.open : 1);
  }
  // is anything still to be built of a block? (one with no tree is done at once)
  todo(b) {
    if (!b.trees) return true;
    if (!b.trees.length) return false;
    return !b.farMade || (b.near < this.reach(b) && (!b.kinds || (!!this.ground && !b.floored)));
  }
  // a block's near things (or all of it) given back to the video card
  drop(b, all) {
    const things = [b.floor, all && b.far];
    for (const k of b.kinds || []) things.push(k.trunks, k.crowns);
    for (const im of things) if (im) this.root.remove(im), im.dispose();
    b.kinds = b.floor = null;
    b.floored = false;
    b.rows = 0;
    b.patches = null;
    if (all) (b.far = null), (b.farMade = false);
  }

  /**
   * Once a frame.
   * @param eye  the camera's place @param {number} dt  s of the frame
   */
  update(eye, dt) {
    const B = this.size, half = B * 0.7072, fog = this.scene.fog, far = this.farR + half;
    // the blocks in reach: what is still to be built, the nearest first, as many steps as the frame's budget lets
    const ci = Math.floor(eye.x / B), cj = Math.floor(eye.z / B), n = Math.ceil(far / B), work = [];
    for (let bi = ci - n; bi <= ci + n; bi++)
      for (let bj = cj - n; bj <= cj + n; bj++) {
        const x = (bi + 0.5) * B, z = (bj + 0.5) * B, d = Math.hypot(x - eye.x, z - eye.z);
        if (d > far) continue;
        const key = bi * 4096 + bj;
        let b = this.blocks.get(key);
        if (!b) this.blocks.set(key, (b = { bi, bj, x, z, near: 0, trees: null, cells: 0, far: null, farMade: false, kinds: null, floor: null, floored: false, rows: 0, whole: false }));
        b.near = Math.hypot(Math.max(0, Math.abs(x - eye.x) - B / 2), Math.max(0, Math.abs(z - eye.z) - B / 2)); // m to its nearest point
        if (this.todo(b)) work.push({ b, d });
      }
    if (work.length) {
      work.sort((p, q) => p.d - q.d);
      const t0 = performance.now();
      for (const { b } of work) {
        this.build(b);
        if (performance.now() - t0 > WOOD.budget) break;
      }
    }
    // what is shown: whole near the camera, plain further, nothing past the haze; what is far behind is given back
    for (const [key, b] of this.blocks) {
      const d = Math.hypot(b.x - eye.x, b.z - eye.z);
      if (d > far + WOOD.keep) {
        this.drop(b, true);
        this.blocks.delete(key);
        continue;
      }
      b.near = Math.hypot(Math.max(0, Math.abs(b.x - eye.x) - B / 2), Math.max(0, Math.abs(b.z - eye.z) - B / 2));
      const reach = this.reach(b);
      if (b.kinds && b.near > reach + WOOD.keep) this.drop(b, false);
      b.whole = !!b.kinds && (b.near < reach || (b.whole && b.near < reach + WOOD.back));
      const seen = d < far && d - half < fog.far + WOOD.hide;
      if (b.far) b.far.visible = seen && !b.whole;
      for (const k of b.kinds || []) {
        k.trunks.visible = seen && b.whole;
        if (k.crowns) k.crowns.visible = seen && b.whole;
      }
      if (b.floor) b.floor.visible = seen && b.whole;
    }
    if (this.seeds) {
      for (const s of this.seeds) s.position.set(eye.x, eye.y - 40, eye.z);
      if (!this.pending && (this.seedT += dt) > WOOD.seeds) {
        for (const s of this.seeds) this.root.remove(s), s.dispose();
        this.seeds = null;
      }
    }
  }
}
