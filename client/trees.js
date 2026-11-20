// The trees' picture: every tree of the map, whatever put it there, drawn tall. It decides nothing: the trees are the
// Sim's (shared/trees.js, W.trees: the very ones a car crashes into) and are only drawn here, round the camera.
//   near the camera    a block of trees is two things a kind: its trunks (bark, branches) and its crowns (leaves cut
//                      out of a picture, high over the camera's usual look), and what lies under them
//   everywhere         one thing for all the block's far trees: each tree's crown as it looks from its side, one
//                      flat piece turned to the camera (its picture is drawn once from the kind's own crown: the same
//                      leaves, a tree's own tint, size and height), and its stem, a strip of its trunk's colour
//   past the haze      nothing
// Between the two the far tree thickens in dots behind the near one, then the near one thins out in dots before it,
// by each dot's own distance (tree-shapes.js fadesFar, farLook): no tree and no block changes at once, at any
// speed, and a far tree is the near tree seen from afar. At the far edge the trees thin out in dots the same way. The lowest graphics
// keep the old picture (`plain`): a block's trees whole near the camera, and further one thing for all its kinds,
// a plain stem with a blob on it for a share of the trees, a block changing at once.
// Never a mesh a tree: a block is 128 m, in the forest some five hundred trees in one call. A block is built a step
// a frame, the nearest first; every material is drawn from the first frame on (the seeds), so no shader is built on
// the way to a tree. A kind of tree is a line of LOOK: its trunk's shape, its bark's colour, its crown's picture
// and where its clusters of leaves sit. The bark and the crowns are Higgsfield's pictures (assets/tex/forest-bark,
// forest-crown, tree-crown-*: the crowns' .webp made of their .png by tools/textures/web-pics.py); until one has come,
// or if it never does, its plain colour is drawn.
// What lies under the trees of a land is that land's own (the forest's fallen leaves: forest.js, `ground` here).
import * as THREE from 'three';
import { TREES } from '../shared/config/core.js';
import { lightThrough } from './forest-air.js';
import { trunkShapes, crownShapes, farShape, farPiece, shadowOf, fadesFar, leafLook, bakedLeaf, farLook, WHITE } from './tree-shapes.js';
import { wearOf, dressOf, rimOf } from './tree-wear.js';
import { WOOD, LOOK } from './tree-looks.js';
import { stream, PRIO } from './stream-loader.js';

export { WOOD, LOOK };

const TAU = Math.PI * 2;
const BARK = 'assets/tex/forest-bark.jpg';

const mix = (a, b, k) => a + (b - a) * k;
// a tree's own numbers for its picture, the same at every visit: a small stream begun from the tree's own number
const streamOf = k => {
  let s = (k * 4294967296) >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), LEVEL = new THREE.Quaternion(), NEVER = 1e9;
const OUT = new THREE.Vector3(1, 0, 0), _d = new THREE.Vector3(), _o = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _roll = new THREE.Quaternion(), GOLDEN = 2.39996;
const leafy = L => !!(L.crown || L.at.length); // has the look a crown at all?
/**
 * The trees' pictures. A material takes another shader when its picture comes (and a kind's far crowns are drawn
 * anew), so the game begins with them (stream-loader.js PRIO.first): the page asks for them as it starts, and they
 * come while the map is built. @returns {string[]}
 */
export const treePics = () => [BARK, ...Object.values(LOOK).filter(L => L.skin).map(L => L.skin.pic), ...Object.values(LOOK).filter(leafy).map(L => L.pic)];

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
    /** What the forest wears where (tree-wear.js): a place's list of looks, or null. */
    this.wear = wearOf(W);
    /** How near the forest's rim a place is, 1 by the open land … 0 deep in the forest (tree-wear.js). */
    this.rim = rimOf(W);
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
      if (!leafy(L)) continue;
      const round = { value: new THREE.Vector4(...(L.round || [0, 0, 0, 0])) };
      this.crowns[k] = { mat: leafLook(leaves(L.plain), this.fade.near, round, C.graze), round, shadow: crownShadow(), tints: L.tints.map(hex => new THREE.Color(hex)), leafy: false, row: Object.keys(this.crowns).length, canon: null };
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
      stream.pic(url, PRIO.first).then(tex => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        put(tex);
        this.pending--;
      }, () => void this.pending--);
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
    // (over the band the far tree comes in first, behind the near one, then the near one goes out before it)
    const B = WOOD.band, from = plain ? NEVER : this.nearR - WOOD.lead - B, end = plain ? NEVER : this.farR, F = this.fade, first = B * WOOD.swap;
    F.near.value.set(from + first, 1 / (B - first), NEVER, 1);
    F.farNear.value.set(from, 1 / first, end, 1 / WOOD.edge);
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
  trunksOf(kind, n, shape = LOOK[kind].trunk) {
    return this.thing(this.trunks[shape], this.skins[kind] || this.bark, n, true, true, this.trunkShadow);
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
      if (LOOK[k].wood) this.seed(this.trunksOf(k, 1, LOOK[k].wood.trunk));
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
    const L = LOOK[kind];
    let n = 0;
    if (L.crown) {
      for (const t of list) {
        const R = this.trunkOf(t, L);
        n = this.clumpsInto(im, n, t, L, R, this._y, tints[(R() * tints.length) | 0]);
      }
      return im;
    }
    const per = L.at.length, C = WOOD.crown, round = L.shape === 'ball' && per > 1; // (a lone tree's crown, seen from its side, is dark under it; the forest's roof is not)
    const lo = Math.min(...L.at), hi = Math.max(...L.at), top = L.at.indexOf(hi);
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
  // One tree's crown of clumps into a thing from its place `n` on (the next free place is given back). The crown is
  // lobes, each a ball of a few clumps: one on the trunk's line under the crown's top, the others by the crown's
  // side, wound up round the trunk: a full crown with bays between its masses, not one ball. A clump is turned so
  // that its own +x is the way out of its lobe there (its light: leafLook), darker the lower it sits.
  clumpsInto(im, n, t, L, R, y, hue) {
    const K = L.crown, C = WOOD.crown, F = this.formOf(t, L), c = F.c, lo = y + t.h * F.from, hi = y + t.h * K.to, H = hi - lo, turn = R() * TAU;
    let under = hi;
    for (let l = 0; l <= F.side; l++) {
      // (the side lobes wind up round the trunk from the crown's bottom to under the top one, as leaves stand on a stem)
      const top = !l, rl = c * (top ? K.top : mix(K.lobe[0], K.lobe[1], R())) * F.grow, a = turn + l * GOLDEN + (R() - 0.5) * 0.5;
      const out = top ? R() * 0.12 * c : Math.max(0, c * K.wide - rl), low = lo + rl * 0.8;
      const py = top ? (under = hi - rl * 0.92) : low + Math.max(0, under - rl * K.rise - low) * Math.min(1, Math.max(0, (l - 1 + (R() - 0.5) * 0.6) / Math.max(1, F.side - 1)));
      const px = t.x + Math.cos(a) * out, pz = t.z + Math.sin(a) * out, per = K.per + (top && F.side ? 1 : 0), spin = R() * TAU;
      // (the way out of the crown at the lobe, counted from a point of the trunk's line low in the crown; and two ways across it)
      _o.set(px - t.x, py - (lo + H * C.aim), pz - t.z).normalize();
      _a.crossVectors(_o, Math.abs(_o.y) > 0.95 ? OUT : UP).normalize();
      _b.crossVectors(_o, _a);
      for (let j = 0; j < per; j++) {
        // (its clumps: round the lobe from its outer end on)
        const u = 1 - ((j + 0.5) / per) * K.span, ring = Math.sqrt(1 - u * u), f = spin + j * GOLDEN, r = rl * mix(K.clump[0], K.clump[1], R()), far = rl - r * 0.62;
        _d.copy(_o).multiplyScalar(u).addScaledVector(_a, Math.cos(f) * ring).addScaledVector(_b, Math.sin(f) * ring);
        // (a lobe is dark under itself; but the forest's roof, looked at from under it, is lit from above all over:
        // leaves let the light through, and its clumps look up)
        const roof = top && !F.side, shade = roof ? C.clump[1] : mix(C.belly, 1, 0.5 + 0.5 * _d.y) * mix(C.clump[0], C.clump[1], Math.min(1, Math.max(0, (py + _d.y * far - lo) / H)));
        _v.set(px + _d.x * far, py + _d.y * far, pz + _d.z * far);
        if (roof) _d.multiplyScalar(C.roof).add(UP).normalize();
        else _d.addScaledVector(_o, C.lean).addScaledVector(UP, C.up).normalize();
        im.setMatrixAt(n, _m.compose(_v, _q.setFromUnitVectors(OUT, _d).multiply(_roll.setFromAxisAngle(OUT, R() * TAU)), _s.set(r, r, r)));
        im.setColorAt(n++, _c.copy(hue).multiplyScalar(mix(0.9, 1.1, R()) * shade));
      }
    }
    return n;
  }
  // The crown of clumps a tree has: c: its reach, from: where it begins (a share of the tree's height), side: its
  // lobes round the top one, grow: their size. A lone tree's is its look's own; a tree of the forest (it has no `c`)
  // deep in it has its look's `wood` one (the top lobe alone, grown: a roof of leaves, looked at from under it), and
  // by the forest's rim (`rim`: metres from the open land) the lone tree's again, begun lower still (`low`: from the
  // open land the forest is a wall of leaves, its trunks behind it).
  formOf(t, L) {
    const K = L.crown, D = L.wood;
    // (a crown tall for its reach has more lobes up its side, or it is beads on a string)
    const side = (from, c) => K.side * Math.min(K.most, Math.max(1, ((K.to - from) * t.h) / (c * K.tall)));
    if (t.c !== undefined || t.whole || !D) return { c: t.c ?? L.c, from: K.from, side: Math.round(side(K.from, t.c ?? L.c)), grow: 1 };
    const e = this.rim(t.x, t.z), from = mix(D.from, D.low, e);
    return { c: D.c, from, side: Math.round(side(from, D.c) * e), grow: mix(D.grow, 1, e) };
  }
  // how many clumps a crown of so many side lobes has (the top lobe has one more where it has lobes round it)
  clumpsOf(F, L) {
    return L.crown.per * (F.side + 1) + (F.side ? 1 : 0);
  }
  // From which share of a tree's height to which its crown's clusters (or clumps) stand, and its reach to the sides.
  spanOf(t, L) {
    if (!L.crown) return [Math.min(...L.at), Math.max(...L.at), t.c ?? L.c];
    const F = this.formOf(t, L);
    return [F.from, L.crown.to, F.c];
  }
  // How much of its low clusters a tree has (LOOK low, edge): all at a forest's edge (1), none deep in it (0), and
  // a picture's tree (`whole`) all.
  edgeOf(t, L) {
    return !L.low || t.whole ? 1 : 1 - Math.min(1, (this.W.forest ? this.W.forest.depth(t.x, t.z) : 1) / L.edge);
  }
  // how many clusters (or clumps) of leaves the trees of a look have in all
  clustersOf(kind, list) {
    const L = LOOK[kind];
    let n = 0;
    if (L.crown) for (const t of list) n += this.clumpsOf(this.formOf(t, L), L);
    else for (const t of list) n += L.at.length - (L.low && this.edgeOf(t, L) <= 0 ? L.low : 0);
    return n;
  }
  /** The look a tree is drawn with (a line of LOOK): its kind's, but a tree of the forest wears what its land's forest does (tree-wear.js). */
  lookOf(t) {
    if (t.kind !== 'gold') return t.kind;
    const list = this.wear(t.x, t.z);
    return list ? dressOf(list, t) : 'gold';
  }
  // Some far trees (from `from` to `to` of the list) into their thing, two things a tree: its crown, a piece about
  // the crown's middle as wide and as tall as the near crown is (its picture is one of its kind's `canon` trees:
  // their sizes go by the tree's own; which picture, is the piece's size along the look, counted from 1), of the
  // tree's own tint, half of them the other way round (a bare tree: nothing); and its stem, the trunk's own place,
  // lean and colour, given as less than nothing (tree-shapes.js farLook).
  farInto(im, list, from, to) {
    const N = WOOD.far.of.length;
    for (let i = from; i < to; i++) {
      const t = list[i], look = this.lookOf(t), L = LOOK[look], K = this.crowns[look], R = this.trunkOf(t, L), B = L.skin ? L.skin.mean : WOOD.far.bark, lit = -(L.skin ? L.skin.lit : WOOD.trunk.lit);
      const [low, high, c] = K ? this.spanOf(t, L) : [1, 1, 0], e = _m.elements, into = low + (high - low) * WOOD.far.into;
      // (a stem ends in its crown, as the near trunk is lost in the leaves: drawn to the top, it is a stick through a ball)
      e[4] *= into, e[5] *= into, e[6] *= into;
      im.setMatrixAt(i * 2 + 1, _m);
      im.setColorAt(i * 2 + 1, _c.setRGB(_c.r * B[0] * lit, _c.g * B[1] * lit, _c.b * B[2] * lit));
      if (K) {
        const C = K.canon, lo = this._y + t.h * low - c * C.down, hi = this._y + t.h * high + c * C.up, hue = K.tints[(R() * K.tints.length) | 0];
        _m.compose(_v.set(t.x, (lo + hi) / 2, t.z), LEVEL, _s.set(c * C.wide * (R() < 0.5 ? -1 : 1), (hi - lo) / 2, 1 + K.row * N + ((R() * N) | 0)));
        if (L.round) _m.elements[9] = 1; // (a crown of clumps is lit as a ball: tree-shapes.js farLook)
        im.setMatrixAt(i * 2, _m);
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
    const L = LOOK[kind], K = TREES.kinds[L.as || kind], h = (K.h[0] + K.h[1]) / 2, c = L.c, shape = this.clusters[L.shape], at = shape.attributes.position, of = WOOD.far.of;
    const [from, to] = this.spanOf({ c, h, whole: true }, L);
    const crowns = place => this.crownsInto(new THREE.InstancedMesh(shape, null, (L.crown ? this.clumpsOf(this.formOf({ c, h, whole: true }, L), L) : L.at.length) * of.length), kind, of.map((k, i) => ({ r: TREES.trunk, h, c, k, x: place * i, z: 0, y: 0, whole: true })), [WHITE]);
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
    return { im: crowns(wide * 2), wide: wide / c, down: (h * from - lo) / c, up: (hi - h * to) / c, box: [-wide, wide * (of.length * 2 - 1), lo, hi] };
  }
  // A kind's far crowns into their row of the far trees' picture: its `canon` trees' crowns seen from their side,
  // drawn once when the kind's own picture has come (the very leaves of the near crown, unlit: a far tree's material
  // lights them as the near leaves are lit). Where no leaf is, it is clear and of the leaves' colour (a sheet behind
  // the crowns: the picture is made smaller far away, and a dark ground would rim every crown).
  drawFar(kind) {
    const r = this.renderer, P = this.farPic, K = this.crowns[kind], C = K.canon, [x0, x1, y0, y1] = C.box, S = WOOD.far.pic;
    if (!P) return;
    const leaf = bakedLeaf(new THREE.MeshBasicMaterial({ map: K.mat.map, alphaTest: WOOD.crown.cut, side: THREE.DoubleSide, fog: false, toneMapped: false }), K.round, WOOD.far.lit, WOOD.crown.graze);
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
    const W = this.W, F = WOOD.far, sink = WOOD.trunk.sink, list = b.trees.filter(t => t.k <= this.treesK * LOOK[this.lookOf(t)].far.share);
    b.far = new THREE.Group();
    this.root.add(b.far);
    if (!list.length) return;
    const im = this.thing(this.blob, this.farMat, list.length * 2, false, false);
    let n = 0;
    for (const t of list) {
      const look = this.lookOf(t), L = LOOK[look], R = streamOf(t.k), y = t.y ?? W.groundAt(t.x, t.z), turn = R() * TAU, c = this.spanOf(t, L)[2];
      im.setMatrixAt(n, _m.compose(_v.set(t.x, y + (t.h - sink) / 2, t.z), _q.setFromAxisAngle(UP, turn), _s.set(t.r * F.thick, (t.h + sink) / 2, t.r * F.thick)));
      im.setColorAt(n++, _c.set(F.stem));
      if (!leafy(L)) continue;
      const K = this.crowns[look], f = L.far;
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

  // The trunks and the crowns of a block, a look at a time (`kind`: a line of LOOK). The trees of a look that stand
  // deep in the forest have its plain trunk (`wood.trunk`: limbs and roots are the lone tree's and the rim's, and
  // the forest is thousands of trunks), and so has a tree of a slim crown (its limbs would stand out of it): one
  // thing more, with no crowns of its own (the look's crowns are one thing).
  makeTrees(b) {
    const by = {};
    for (const t of b.trees) (by[this.lookOf(t)] ||= []).push(t);
    b.kinds = [];
    for (const kind in by) {
      const list = by[kind], L = LOOK[kind], full = [], deep = [];
      for (const t of list) (L.wood && (t.c === undefined ? this.rim(t.x, t.z) <= 0 : t.c < WOOD.trunk.slim) ? deep : full).push(t);
      let crowns = leafy(L) ? this.put(this.crownsInto(this.crownsOf(kind, this.clustersOf(kind, list)), kind, list)) : null;
      for (const [some, shape] of [[full, L.trunk], [deep, L.wood && L.wood.trunk]]) {
        if (!some.length) continue;
        b.kinds.push({ kind, trunks: this.put(this.trunksInto(this.trunksOf(kind, some.length, shape), kind, some)), crowns });
        crowns = null;
      }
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
