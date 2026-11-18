// The trees' picture: every tree of the map, whatever put it there, drawn tall. It decides nothing: the trees are the
// Sim's (shared/trees.js, W.trees: the very ones a car crashes into) and are only drawn here, round the camera.
//   near the camera    a block of trees is two things a kind: its trunks (bark, branches) and its crowns (leaves cut
//                      out of a picture, high over the camera's usual look), and what lies under them
//   everywhere         one thing for all the block's far trees: each tree's crown as it looks from its side, one
//                      flat piece turned to the camera (its picture is drawn once from the kind's own crown: the same
//                      leaves, a tree's own tint, size and height), and its stem, a strip of its trunk's colour
//   past the haze      nothing
// Between the two a near tree thins out in dots and the far one thickens in the very dots it has left, by each dot's
// own distance (tree-shapes.js fadesFar, farLook): no tree and no block changes at once, at any speed, and a far
// tree is the near tree seen from afar. At the far edge the trees thin out in dots the same way. The lowest graphics
// keep the old picture (`plain`): a block's trees whole near the camera, and further one thing for all its kinds,
// a plain stem with a blob on it for a share of the trees, a block changing at once.
// Never a mesh a tree: a block is 128 m, in the forest some five hundred trees in one call. A block is built a step
// a frame, the nearest first; every material is drawn from the first frame on (the seeds), so no shader is built on
// the way to a tree. A kind of tree is a line of LOOK: its trunk's shape, its bark's colour, its crown's picture
// and where its clusters of leaves sit. The bark and the crowns are Higgsfield's pictures (assets/tex/forest-bark,
// forest-crown, tree-crown-*); until one has come, or if it never does, its plain colour is drawn.
// What lies under the trees of a land is that land's own (the forest's fallen leaves: forest.js, `ground` here).
import * as THREE from 'three';
import { TREES } from '../shared/config/core.js';
import { lightThrough } from './forest-air.js';
import { trunkShapes, crownShapes, farShape, farPiece, shadowOf, fadesFar, farLook, WHITE } from './tree-shapes.js';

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
  // (`few`, `open`: the plain picture's only: a tree with its own crown is seen for what it is at any distance)
  near: 90, few: 160, open: 2, back: 30, keep: 150, hide: 60,
  // m: a block's near things are made when it comes within `near`, so a near tree is drawn only `lead` m nearer than
  // that (at any speed it is made before it is seen), and it turns into its far look over the `band` m before that
  // (the plain picture has none: the graphics setting says which); over the last `edge` m of their reach the far
  // trees thin out to nothing; where the graphics draw a share of the far trees, a block draws them all up to
  // `thin[0]` m past `near` and its share from `thin[1]` m on, a tree at a time between
  band: 30, lead: 10, edge: 90, thin: [40, 260],
  budget: 2.5, // ms of a frame the building of blocks may take (one step at least)
  step: 300, // far trees of a block made in one step of its building
  // a trunk: rad it leans at most; m it goes on into the ground (a slope); the bark's picture is laid this many
  // times up its height and `round` times round it; its colour with no picture; how much lighter the picture is drawn;
  // shadow: its shadow is this many times as wide as itself (a thin one is blurred away by the shadows' soft edge);
  // eye: m in front of the camera: nearer than the first a trunk is not drawn, from there to the second it thins out
  // in dots (the camera goes through trunks, and one between it and her would hide her)
  trunk: { tilt: 0.04, sink: 0.5, tile: 5, round: 2, plain: 0x4b3b40, lit: 2, shadow: 2, eye: [1.2, 5] },
  skin: { tile: 14, round: 2 }, // (a bark picture of a kind's own, a birch's: laid so many times up its trunk and round it)
  // the crowns: cut: how clear a point of the picture may be and still be drawn; shade: in a crown's shadow its
  // picture is this many times smaller, so the sun comes through between the clusters and lies on the ground in
  // patches (whole, they roof the forest and all under them is shade); under: a lone tree's crown (shape `ball`):
  // its lowest cluster is drawn this many times as light as its colour, its highest `over` (those between in between):
  // lit on its top and dark under it, it reads round and full, not as flat pieces of one light (the far crown's
  // picture is drawn of the same clusters, so it is the same far off)
  crown: { cut: 0.35, shade: 1.8, under: 0.62, over: 1.06 },
  // a far tree. Its stem: top: its width at the top in its widths at the ground (a trunk's own, about); bark: what
  // the bark's picture comes to from afar, as light is counted (its mean: a far stem is of its trunk's colour times
  // this, with no picture); sun: the share of the sun's own light it takes (it stands under its crown).
  // Its crown: pic: dots along the side of the picture drawn of one crown; cut: how clear a point of it may be and
  // still be drawn; of: the trees of a kind the pictures are drawn of (numbers as a tree's own `k`: a far tree wears
  // one of them, half of the trees the other way round); all the kinds' lie in one picture, a kind a row.
  // (the plain far tree: its stem's colour and its width in trunk's radii)
  far: { top: 0.35, bark: [0.112, 0.071, 0.069], sun: 0.3, pic: 256, cut: 0.4, of: [0.37, 0.11, 0.59, 0.83], stem: 0x3d3136, thick: 0.8 },
  seeds: 4, // s after the pictures have come that the seeds are still drawn
};
// The kinds of trees (shared/config/core.js TREES.kinds), as they are drawn.
//   trunk  its shape (tree-shapes.js); bark: its colour over the bark's picture, from the darkest to the lightest
//          (as light is counted, not as it looks: twice the number is far from twice as light); skin: a bark picture
//          of its own in the place of the forest's ({pic, mean: its mean colour as light is counted, lit: how much
//          lighter it is drawn, plain: its colour with no picture}: a birch's white with its black marks)
//   c      m from the trunk to the crown's edge of a tree that has no `c` of its own (the forest's)
//   shape  its cluster of leaves (tree-shapes.js)
//   at     its clusters of leaves, at these shares of its height; w: each this share of `c` from its middle to its
//          edge at most, `vary` of that less at the least; off: up to this share of `c` aside of the trunk (the top
//          one `tip` of that); pic: the cluster's picture; plain: its colour with no picture; tints: a tree is of one
//          of these colours (the highest of them is the top one); low, edge: the last `low` clusters are drawn only at
//          a forest's edge, smaller the deeper a tree stands (W.forest.depth), none from `edge` on (they come last in
//          a tree's stream of numbers: a tree deep in the forest is drawn as it was, of no more clusters)
//   far    the blob of a plain far tree (the lowest graphics): at this share of its height, `wide` of `c` to its
//          sides, `tall` of its height up and down; color; share: of the trees that many are drawn far away (the
//          forest's blobs are wide: through the haze it is as thick)
export const LOOK = {
  // (the forest's: deep in it a roof high over the trunks; at its edge, `low` clusters more under that roof, the
  // fewer the deeper: from the open land the forest is a wall of leaves, not a row of poles with crowns on top)
  gold: {
    trunk: 'bent', bark: [[0.78, 0.76, 0.8], [1.15, 1.13, 1.18]], c: 5.4, shape: 'roof', low: 2, edge: 0.5,
    at: [0.76, 0.88, 0.98, 0.42, 0.58], w: [0.93, 0.93, 0.93, 0.9, 0.95], vary: 0.32, off: 0.44, tip: 0.35, pic: 'assets/tex/forest-crown.png', plain: 0xe0b040,
    tints: [0xffffff, 0xffffff, 0xffffff, 0xffffff, 0xfff0c0, 0xffd9a0, 0xffbe80, 0xff8f66, 0xe8ffb0],
    far: { at: 0.86, wide: 0.9, tall: 0.1, color: 0xe8bc50, share: 0.6 },
  },
  // (an oak and a birch stand alone in the open land: their crowns begin low on a short trunk, broad and round, as
  // the concept's are; high on a long bare pole a crown reads as a poplar's column)
  oak: {
    trunk: 'oak', bark: [[0.7, 0.6, 0.52], [1, 0.86, 0.72]], c: 7, shape: 'ball',
    at: [0.34, 0.46, 0.58, 0.7, 0.82, 0.94], w: [0.8, 1, 1.08, 1.04, 0.88, 0.56], vary: 0.2, off: 0.34, tip: 0.3, pic: 'assets/tex/tree-crown-oak.png', plain: 0x4f8a34,
    tints: [0xffffff, 0xffffff, 0xf0ffd8, 0xe4f2c4, 0xfff6c8],
    far: { at: 0.64, wide: 1, tall: 0.34, color: 0x86b84a, share: 1 },
  },
  pine: {
    trunk: 'mast', bark: [[0.95, 0.62, 0.5], [1.25, 0.84, 0.66]], c: 4.2, shape: 'roof',
    at: [0.4, 0.54, 0.68, 0.82, 0.95], w: [1, 0.85, 0.66, 0.46, 0.24], vary: 0.12, off: 0.06, tip: 0, pic: 'assets/tex/tree-crown-pine.png', plain: 0x2f6a4a,
    tints: [0xffffff, 0xffffff, 0xe6fff0, 0xf4ffd8],
    far: { at: 0.68, wide: 0.62, tall: 0.31, color: 0x3c8560, share: 1 },
  },
  birch: {
    // (its own bark: white with its black marks, a little warm or cool a tree; its crown's yellow-green picture is
    // taken towards a deeper green, so a birch is a fresh tree among the oaks, not a pale one)
    trunk: 'birch', bark: [[0.86, 0.86, 0.84], [1.05, 1.04, 1]], skin: { pic: 'assets/tex/bark-birch.jpg', mean: [0.745, 0.796, 0.826], lit: 1, plain: 0xd8d6cc }, c: 4.5, shape: 'ball',
    at: [0.4, 0.53, 0.66, 0.79, 0.92], w: [0.86, 1.06, 1.1, 0.96, 0.62], vary: 0.25, off: 0.36, tip: 0.3, pic: 'assets/tex/tree-crown-birch.png', plain: 0x86b440,
    tints: [0x98bc7c, 0x8cb470, 0xa4c486, 0x84ac6a, 0xa8c284],
    far: { at: 0.68, wide: 0.95, tall: 0.3, color: 0x96c450, share: 1 },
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
const _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), LEVEL = new THREE.Quaternion(), NEVER = 1e9;

export class TreesView {
  /** @param scene  the three.js scene @param W  the map (W.trees) @param [renderer]  the game's (it draws the far crowns' pictures once; with none they are the kinds' own pictures) */
  constructor(scene, W, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.W = W;
    this.size = W.VC * WOOD.block; // m: a block's side
    this.root = new THREE.Group(); // (one thing of the scene: what hides things past the haze leaves it alone, far-cull.js)
    scene.add(this.root);
    /** The blocks round the camera, by their number. */
    this.blocks = new Map();
    this.farR = 650; // m: how far the trees are drawn at all (the graphics setting: as the map's own plants)
    this.nearR = WOOD.near;
    this.treesK = 1; // the share of the far trees drawn (the graphics setting)
    this.plain = false; // the old picture of the far trees (the lowest graphics)
    // what the materials are told of the distances (tree-shapes.js; setQuality): the near things go out over the
    // band; a far tree comes in over it where its block has its near things (`farNear`) and is whole at any distance
    // where it has not (`far`); the far ones end at the far edge
    const fade = () => ({ value: new THREE.Vector4(NEVER, 1, NEVER, 1) });
    this.fade = { near: fade(), far: fade(), farNear: fade() };
    this.built = 0; // steps of building done so far (for the tests)
    /** What lies under a block's trees near the camera, a land's own: (block) => void, a step at a time; it sets `floored` when done and may leave `floor`, a thing of `root`. */
    this.ground = null;

    const T = WOOD.trunk, C = WOOD.crown;
    this.kinds = Object.keys(LOOK);
    this.trunks = trunkShapes(T.tile, T.round, WOOD.skin);
    this.clusters = crownShapes();
    this.blob = farShape();
    this.piece = farPiece(WOOD.far.top);
    this.bark = fadesFar(new THREE.MeshLambertMaterial({ color: T.plain }), this.fade.near, 'tree-trunk', T.eye);
    // (a kind of a bark picture of its own: a material of the same shader, its own picture)
    this.skins = {};
    for (const k in LOOK) if (LOOK[k].skin) this.skins[k] = fadesFar(new THREE.MeshLambertMaterial({ color: LOOK[k].skin.plain }), this.fade.near, 'tree-trunk', T.eye);
    this.farMat = new THREE.MeshLambertMaterial();
    // the shadows: a trunk's is wider than the trunk; a crown's is its picture drawn smaller about its middle (three.js
    // cuts a shadow out by the thing's own picture), so the sun comes through between the clusters. One a kind of
    // crown: three.js hands a shadow's material its thing's picture, and one shared by two pictures would keep the first
    this.trunkShadow = shadowOf('forest-trunk', v => v.replace('#include <begin_vertex>', `#include <begin_vertex>\n\ttransformed.xz *= ${T.shadow.toFixed(2)};`));
    const crownShadow = () => shadowOf('forest-crown', v => v.replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\n\tvMapUv = ( vMapUv - 0.5 ) * ${C.shade.toFixed(2)} + 0.5;\n#endif`));
    const leaves = color => lightThrough(new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
    /**
     * A kind's crown: its material, its shadow's, its tints (before its picture has come it is flat pieces and throws
     * no shadow: it would be one roof); row: its row of the far crowns' picture; canon: where a far crown's picture
     * lies about a tree (`canonOf`).
     */
    this.crowns = {};
    for (const k of this.kinds) {
      const L = LOOK[k];
      if (!L.at.length) continue;
      this.crowns[k] = { mat: fadesFar(leaves(L.plain), this.fade.near, 'tree-leaf'), shadow: crownShadow(), tints: L.tints.map(hex => new THREE.Color(hex)), leafy: false, row: Object.keys(this.crowns).length, canon: null };
      this.crowns[k].canon = this.canonOf(k);
    }
    // The far trees of every kind are drawn by one material (a block's are one call): `far`, and `farNear` where the
    // block's near things are there too (see `fade`). Its picture holds the far crowns of all the kinds (`drawFar`),
    // made here and worn from the first frame: the shader never changes when a kind's picture comes. With no
    // renderer that can draw into a picture (the tests') there is none, and a far crown is a piece of its tint.
    const R = this.renderer, N = WOOD.far.of.length, rows = Object.keys(this.crowns).length, S = WOOD.far.pic;
    this.farPic = R && R.setRenderTarget && R.getRenderTarget ? new THREE.WebGLRenderTarget(S * N, S * rows, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null;
    if (this.farPic) this.farPic.texture.anisotropy = 4;
    const far = fade => Object.assign(farLook(leaves(0xffffff), fade, N, rows, WOOD.far.sun), this.farPic ? { map: this.farPic.texture, alphaTest: WOOD.far.cut } : {});
    this.far = far(this.fade.far);
    this.farNear = far(this.fade.farNear);
    this.pending = 0; // pictures still on their way
    this.seedT = 0;
    this.load();
    this.makeSeeds();
    this.setQuality({ vegR: this.farR, fog: 1, trees: 1 });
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
    const bark = (m, lit) => tex => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      m.map = tex;
      m.color.setScalar(lit);
      m.needsUpdate = true;
    };
    get(BARK, bark(this.bark, WOOD.trunk.lit));
    for (const k in this.skins) get(LOOK[k].skin.pic, bark(this.skins[k], LOOK[k].skin.lit));
    for (const k in this.crowns) {
      const K = this.crowns[k];
      get(LOOK[k].pic, tex => {
        Object.assign(K.mat, { map: tex, alphaTest: WOOD.crown.cut, needsUpdate: true });
        K.mat.color.set(0xffffff);
        K.leafy = true;
        this.root.traverse(o => o.material === K.mat && (o.castShadow = true));
        this.drawFar(k);
      });
    }
  }

  /** The graphics setting: how far the trees are drawn, how many of them, and whether a far tree is the near one's own (not `plainTrees`: the old picture). */
  setQuality(q) {
    const plain = !!q.plainTrees, redo = plain !== this.plain || (plain && this.treesK !== q.trees);
    this.farR = q.vegR;
    this.nearR = WOOD.near * q.fog;
    this.treesK = q.trees;
    this.plain = plain;
    // the distances the materials thin out by (plain: by none)
    const B = WOOD.band, from = plain ? NEVER : this.nearR - WOOD.lead - B, end = plain ? NEVER : this.farR, F = this.fade;
    F.near.value.set(from, 1 / B, NEVER, 1);
    F.farNear.value.set(from, 1 / B, end, 1 / WOOD.edge);
    F.far.value.set(-NEVER, 1, end, 1 / WOOD.edge);
    // (another picture of the far trees, or another share of the plain ones: the blocks' things are made again)
    if (redo) for (const b of this.blocks.values()) this.drop(b, true);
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
    return this.thing(this.trunks[LOOK[kind].trunk], this.skins[kind] || this.bark, n, true, true, this.trunkShadow);
  }
  crownsOf(kind, n) {
    const K = this.crowns[kind];
    return this.thing(this.clusters[LOOK[kind].shape], K.mat, n, K.leafy, false, K.shadow);
  }
  /** A thing made, its instances set: into the scene (or into a group of it). */
  put(im, to = this.root) {
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    to.add(im);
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
    for (const m of [this.far, this.farNear]) this.seed(this.thing(this.piece, m, 1, false, false));
  }

  // ---- a block's things ----
  // A tree's trunk into _m and _c: where it stands, how it leans, its bark's shade; its ground's height into _y. The
  // same at every visit and whatever is drawn of it: its stream of numbers is given back, to go on to its crown.
  trunkOf(t, L) {
    const T = WOOD.trunk, R = streamOf(t.k), y = (this._y = t.y ?? this.W.groundAt(t.x, t.z)), shade = R(), lo = L.bark[0], hi = L.bark[1];
    _q.setFromEuler(_e.set((R() * 2 - 1) * T.tilt, R() * TAU, (R() * 2 - 1) * T.tilt, 'YXZ'));
    _m.compose(_v.set(t.x, y - T.sink, t.z), _q, _s.set(t.r, t.h + T.sink, t.r));
    _c.setRGB(mix(lo[0], hi[0], shade), mix(lo[1], hi[1], shade), mix(lo[2], hi[2], shade));
    return R;
  }
  // The crowns of the trees of a kind into their thing: a tree's clusters of leaves, of one colour (one of
  // `tints`), each a little apart.
  crownsInto(im, kind, list, tints = this.crowns[kind].tints) {
    const L = LOOK[kind], per = L.at.length, C = WOOD.crown, round = L.shape === 'ball' && per > 1; // (a lone tree's crown, seen from its side, is dark under it; the forest's roof is not)
    const lo = Math.min(...L.at), hi = Math.max(...L.at), top = L.at.indexOf(hi);
    let n = 0;
    for (const t of list) {
      const R = this.trunkOf(t, L), y = this._y, c = t.c ?? L.c, hue = tints[(R() * tints.length) | 0], edge = this.edgeOf(t, L);
      for (let k = 0; k < per; k++) {
        if (k >= per - (L.low || 0) && edge <= 0) break; // (deep in the forest: no low clusters)
        const share = L.at[k], a = R() * TAU, off = R() * L.off * c * (k === top ? L.tip : 1), r = c * L.w[k] * mix(1 - L.vary, 1, R()) * (k >= per - (L.low || 0) ? edge : 1);
        _q.setFromEuler(_e.set((R() * 2 - 1) * 0.2, R() * TAU, (R() * 2 - 1) * 0.2, 'YXZ'));
        im.setMatrixAt(n, _m.compose(_v.set(t.x + Math.cos(a) * off, y + t.h * share, t.z + Math.sin(a) * off), _q, _s.set(r, r, r)));
        im.setColorAt(n++, _c.copy(hue).multiplyScalar(mix(0.84, 1.12, R()) * (round ? mix(C.under, C.over, (share - lo) / (hi - lo)) : 1)));
      }
    }
    return im;
  }
  // How much of its low clusters a tree has (LOOK low, edge): all at a forest's edge (1), none deep in it (0), and
  // a picture's tree (`whole`) all.
  edgeOf(t, L) {
    return !L.low || t.whole ? 1 : 1 - Math.min(1, (this.W.forest ? this.W.forest.depth(t.x, t.z) : 1) / L.edge);
  }
  // how many clusters of leaves the trees of a kind have in all
  clustersOf(kind, list) {
    const L = LOOK[kind], per = L.at.length;
    let n = 0;
    for (const t of list) n += per - (L.low && this.edgeOf(t, L) <= 0 ? L.low : 0);
    return n;
  }
  // Some far trees (from `from` to `to` of the list) into their thing, two things a tree: its crown, a piece about
  // the crown's middle as wide and as tall as the near crown is (its picture is one of its kind's `canon` trees:
  // their sizes go by the tree's own; which picture, is the piece's size along the look, counted from 1), of the
  // tree's own tint, half of them the other way round (a bare tree: nothing); and its stem, the trunk's own place,
  // lean and colour, given as less than nothing (tree-shapes.js farLook).
  farInto(im, list, from, to) {
    const N = WOOD.far.of.length;
    for (let i = from; i < to; i++) {
      const t = list[i], L = LOOK[t.kind], K = this.crowns[t.kind], R = this.trunkOf(t, L), B = L.skin ? L.skin.mean : WOOD.far.bark, lit = -(L.skin ? L.skin.lit : WOOD.trunk.lit);
      im.setMatrixAt(i * 2 + 1, _m);
      im.setColorAt(i * 2 + 1, _c.setRGB(_c.r * B[0] * lit, _c.g * B[1] * lit, _c.b * B[2] * lit));
      if (K) {
        const C = K.canon, c = t.c ?? L.c, lo = this._y + t.h * Math.min(...L.at) - c * C.down, hi = this._y + t.h * Math.max(...L.at) + c * C.up, hue = K.tints[(R() * K.tints.length) | 0];
        im.setMatrixAt(i * 2, _m.compose(_v.set(t.x, (lo + hi) / 2, t.z), LEVEL, _s.set(c * C.wide * (R() < 0.5 ? -1 : 1), (hi - lo) / 2, 1 + K.row * N + ((R() * N) | 0))));
        im.setColorAt(i * 2, hue);
      } else {
        im.setMatrixAt(i * 2, _m.makeScale(0, 0, 0));
        im.setColorAt(i * 2, WHITE);
      }
    }
  }
  // The trees of a kind its far crowns' pictures are drawn of: where a picture lies about a tree: `wide` from its
  // trunk to the sides, `down` under its lowest cluster and `up` over its highest, in the crown's reaches `c` (a
  // tree's clusters stand by its height and are as big as its `c`); the same for all of them. And their crowns as
  // one thing (`im`), side by side as the pictures lie in the kind's row.
  canonOf(kind) {
    const L = LOOK[kind], K = TREES.kinds[kind], h = (K.h[0] + K.h[1]) / 2, c = L.c, shape = this.clusters[L.shape], at = shape.attributes.position, of = WOOD.far.of;
    const crowns = place => this.crownsInto(new THREE.InstancedMesh(shape, null, L.at.length * of.length), kind, of.map((k, i) => ({ r: TREES.trunk, h, c, k, x: place * i, z: 0, y: 0, whole: true })), [WHITE]);
    let wide = 0, lo = Infinity, hi = -Infinity;
    const im = crowns(0);
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, _m);
      for (let k = 0; k < at.count; k++) {
        _v.fromBufferAttribute(at, k).applyMatrix4(_m);
        wide = Math.max(wide, Math.abs(_v.x));
        lo = Math.min(lo, _v.y);
        hi = Math.max(hi, _v.y);
      }
    }
    return { im: crowns(wide * 2), wide: wide / c, down: (h * Math.min(...L.at) - lo) / c, up: (hi - h * Math.max(...L.at)) / c, box: [-wide, wide * (of.length * 2 - 1), lo, hi] };
  }
  // A kind's far crowns into their row of the far trees' picture: its `canon` trees' crowns seen from their side,
  // drawn once when the kind's own picture has come (the very leaves of the near crown, unlit: a far tree's material
  // lights them as the near leaves are lit). Where no leaf is, it is clear and of the leaves' colour (a sheet behind
  // the crowns: the picture is made smaller far away, and a dark ground would rim every crown).
  drawFar(kind) {
    const r = this.renderer, P = this.farPic, K = this.crowns[kind], C = K.canon, [x0, x1, y0, y1] = C.box, S = WOOD.far.pic;
    if (!P) return;
    const leaf = new THREE.MeshBasicMaterial({ map: K.mat.map, alphaTest: WOOD.crown.cut, side: THREE.DoubleSide, fog: false, toneMapped: false });
    const clear = new THREE.MeshBasicMaterial({ color: LOOK[kind].plain, transparent: true, opacity: 0, blending: THREE.NoBlending, depthWrite: false, fog: false, toneMapped: false });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), clear), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(x0, x1, y1, y0, 1, 200), was = r.getRenderTarget();
    sheet.position.set((x0 + x1) / 2, (y0 + y1) / 2, -50);
    C.im.material = leaf;
    C.im.frustumCulled = false;
    scene.add(C.im, sheet);
    cam.position.set(0, 0, 100);
    // (the kind's row only: the other rows stay as they are)
    P.viewport.set(0, K.row * S, P.width, S);
    P.scissor.copy(P.viewport);
    P.scissorTest = true;
    r.setRenderTarget(P);
    r.render(scene, cam);
    r.setRenderTarget(was);
    for (const o of [leaf, clear, sheet.geometry, C.im]) o.dispose();
  }
  // the trunks of the trees of a kind
  trunksInto(im, kind, list) {
    list.forEach((t, i) => {
      this.trunkOf(t, LOOK[kind]);
      im.setMatrixAt(i, _m);
      im.setColorAt(i, _c);
    });
    return im;
  }

  // the plain far trees (the lowest graphics): a stem and a blob each, all the kinds in one thing
  makeFar(b) {
    const W = this.W, F = WOOD.far, sink = WOOD.trunk.sink, list = b.trees.filter(t => t.k <= this.treesK * LOOK[t.kind].far.share);
    b.far = new THREE.Group();
    this.root.add(b.far);
    if (!list.length) return;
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
    this.put(im, b.far);
  }

  // A block's far trees, some trees a step: one thing for all its kinds. The trees a share of the graphics leaves
  // out far away are the last of it, so it is cut by its count (`shown`). Into the scene when all of it is made.
  growFar(b) {
    const G = (b.grow ||= { list: [...b.trees].sort((p, q) => p.k - q.k), im: this.thing(this.piece, this.far, b.trees.length * 2, false, false), i: 0 });
    const to = Math.min(G.list.length, G.i + WOOD.step);
    this.farInto(G.im, G.list, G.i, to);
    if ((G.i = to) < G.list.length) return;
    b.far = new THREE.Group();
    this.root.add(b.far);
    b.part = { im: this.put(G.im, b.far), n: G.list.length };
    b.grow = null;
  }
  // how many of a block's trees are drawn: all of them near, the graphics' share far away, a tree at a time between
  shown(b) {
    if (this.treesK >= 1) return 1;
    const [a, z] = WOOD.thin, k = Math.min(1, Math.max(0, (b.near - this.nearR - a) / (z - a)));
    return mix(1, this.treesK, k * k * (3 - 2 * k));
  }

  // the trunks and the crowns of a block, a kind at a time
  makeTrees(b) {
    const by = {};
    for (const t of b.trees) (by[t.kind] ||= []).push(t);
    b.kinds = [];
    for (const kind in by) {
      const list = by[kind], per = LOOK[kind].at.length;
      const trunks = this.put(this.trunksInto(this.trunksOf(kind, list.length), kind, list)), crowns = per ? this.put(this.crownsInto(this.crownsOf(kind, this.clustersOf(kind, list)), kind, list)) : null;
      b.kinds.push({ kind, trunks, crowns });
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
    } else if (!b.far) this.plain ? this.makeFar(b) : this.growFar(b);
    else if (!b.kinds) this.makeTrees(b);
    else this.ground(b);
  }
  // m from the camera to a block at which its near things are drawn (the plain picture: its trees whole)
  reach(b) {
    return this.nearR * (this.plain && b.trees && b.trees.length <= WOOD.few ? WOOD.open : 1);
  }
  // is anything still to be built of a block? (one with no tree is done at once)
  todo(b) {
    if (!b.trees) return true;
    if (!b.trees.length) return false;
    return !b.far || (b.near < this.reach(b) && (!b.kinds || (!!this.ground && !b.floored)));
  }
  // a block's near things (or all of it) given back to the video card
  drop(b, all) {
    const things = [b.floor];
    for (const k of b.kinds || []) things.push(k.trunks, k.crowns);
    for (const im of things) if (im) this.root.remove(im), im.dispose();
    b.kinds = b.floor = null;
    b.floored = false;
    b.rows = 0;
    b.patches = null;
    if (!all) return;
    // (its far things, and those still being made)
    for (const im of [...(b.far ? b.far.children : []), b.grow?.im]) if (im) im.dispose();
    if (b.far) this.root.remove(b.far);
    b.far = b.part = b.grow = null;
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
        if (!b) this.blocks.set(key, (b = { bi, bj, x, z, near: 0, trees: null, cells: 0, far: null, part: null, grow: null, kinds: null, floor: null, floored: false, rows: 0, whole: false }));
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
    // what is shown: the far trees everywhere and the near things near the camera (each thins out by the distance
    // where the other comes in; the plain picture: whole near the camera, plain further), nothing past the haze;
    // what is far behind is given back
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
      if (b.far) b.far.visible = seen && !(this.plain && b.whole);
      if (b.part && seen) {
        // (a far tree comes in over the band only where its block's near things are there to go out)
        b.part.im.count = Math.ceil(b.part.n * this.shown(b)) * 2;
        b.part.im.material = b.whole ? this.farNear : this.far;
      }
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
