// The forest's own picture: the fallen leaves on its ground, and its air (the haze, the falling leaves and the shafts
// of light: forest-air.js). Its trees are trees like any other of the map and are drawn with them (trees.js: the
// forest's are the kind `gold`); the leaves are laid under the blocks of trees that view draws whole, a step at a time.
// It decides nothing: where the forest is, is the Sim's (shared/forest.js, W.forest).
// The fallen leaves are Higgsfield's picture (assets/tex/forest-floor.webp, made of its .png by
// tools/textures/web-pics.py); until it has come, or if it never does, their plain colour is drawn.
import * as THREE from 'three';
import { hash2 } from '../shared/noise.js';
import { ForestAir } from './forest-air.js';
import { cardShape, fadesFar } from './tree-shapes.js';
import { stream, PRIO } from './stream-loader.js';

const TAU = Math.PI * 2;
// (the picture's own numbers, not the game's)
// the leaves on the ground: a patch about every `step` m, `r` m from its middle to its edge, `up` m over the
// ground, its middle `clear` of its size from a road's edge; at the forest's edge this share of the patches lies;
// the map is asked about `rows` rows of them a step
// summer: a patch's colours where the forest wears a land's dress (tree-wear.js, TREES.wear): the picture's golden
// leaves drawn through greens are the low plants and the moss of a summer forest's floor
export const FLOOR = {
  step: 3.2, rows: 10, r: [2.6, 3.8], clear: 0.75, up: 0.1, thin: 0.3, cut: 0.35, plain: 0xd0a030, tints: [0xffffff, 0xfff2d0, 0xffe2b0, 0xf4ffc0, 0xffc8a0],
  summer: [0x6aa84a, 0x5c9a44, 0x78b04e, 0x86a850, 0x4f8c40],
};
/** The fallen leaves' picture: its material takes another shader when it comes, so the game begins with it (trees.js treePics). */
export const PIC = 'assets/tex/forest-floor.webp';

const mix = (a, b, k) => a + (b - a) * k;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
const _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), _n = new THREE.Vector3();

export class ForestView {
  /** @param scene  the three.js scene @param W  the map (W.forest) @param sun  the scene's sun (scene.js) @param {import('./trees.js').TreesView} trees  the trees' picture */
  constructor(scene, W, sun, trees) {
    this.W = W;
    this.trees = trees;
    this.shape = cardShape();
    // (pulled a little towards the camera in depth: it lies a hand over the ground and must not flicker with it far away;
    // it thins out in dots where the near trees over it do: a block's leaves never come at once)
    this.mat = fadesFar(new THREE.MeshLambertMaterial({ color: FLOOR.plain, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), trees.fade.near, 'tree-floor');
    this.tints = FLOOR.tints.map(hex => new THREE.Color(hex));
    this.summer = FLOOR.summer.map(hex => new THREE.Color(hex));
    trees.pending++;
    stream.pic(PIC, PRIO.first).then(tex => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      Object.assign(this.mat, { map: tex, alphaTest: FLOOR.cut, needsUpdate: true });
      this.mat.color.set(0xffffff);
      trees.pending--;
    }, () => void trees.pending--);
    trees.seed(this.patches(1)); // (its shader is built on the start screen with the trees')
    trees.ground = b => this.lay(b);
    /** The forest's air: its haze and light, the leaves that fall, the shafts of light (forest-air.js). */
    this.air = new ForestAir(scene, W, sun, trees.root);
  }

  patches(n) {
    return this.trees.thing(this.shape, this.mat, n, false, true);
  }

  /** The graphics setting. */
  setQuality(q) {
    this.air.setQuality(q);
  }

  /** How deep in the forest she is, 0..1, eased (the forest's sound follows it too). */
  get deep() {
    return this.air.deep;
  }

  // The leaves lying on the ground of a block of trees: patches on a grid of the world, each laid as the ground lies
  // there. Asking the map about every patch is the long part: it is done `rows` rows of the grid a step. A block with
  // no tree of the forest has none.
  lay(b) {
    const W = this.W, F = FLOOR, B = this.trees.size, n = Math.round(B / F.step), i0 = Math.round((b.bi * B) / F.step), j0 = Math.round((b.bj * B) / F.step);
    if (!b.rows && !b.trees.some(t => t.kind === 'gold')) return void (b.floored = true);
    const list = (b.patches ||= []), to = Math.min(n, b.rows + F.rows);
    for (let i = i0 + b.rows; i < i0 + to; i++)
      for (let j = j0; j < j0 + n; j++) {
        const x = (i + hash2(i, j, 71)) * F.step, z = (j + hash2(i, j, 72)) * F.step, r = mix(F.r[0], F.r[1], hash2(i, j, 73));
        if (hash2(i, j, 74) > F.thin + (1 - F.thin) * W.forest.depth(x, z) || !W.forest.open(x, z, r * F.clear)) continue;
        list.push({ x, z, r, i, j });
      }
    if ((b.rows = to) < n) return;
    b.floored = true;
    b.patches = null;
    if (!list.length) return;
    const im = this.patches(list.length), wear = this.trees.wear;
    list.forEach((p, k) => {
      const tints = wear(p.x, p.z) ? this.summer : this.tints;
      const s = W.slopeAt(p.x, p.z);
      // (level, then turned round its own middle, then tilted as the ground is)
      _q.setFromUnitVectors(UP, _n.set(-s.sx, 1, -s.sz).normalize()).multiply(_q2.setFromAxisAngle(UP, hash2(p.i, p.j, 75) * TAU));
      im.setMatrixAt(k, _m.compose(_v.set(p.x, W.groundAt(p.x, p.z) + F.up, p.z), _q, _s.set(p.r, p.r, p.r)));
      im.setColorAt(k, _c.copy(tints[(hash2(p.i, p.j, 76) * tints.length) | 0]).multiplyScalar(mix(0.85, 1.1, hash2(p.i, p.j, 77))));
    });
    b.floor = this.trees.put(im);
  }

  /**
   * Once a frame, before the trees and after the sky has set its light and its haze (it blends them into the forest's).
   * @param eye  the camera's place @param feet  where she is (or her car) @param {number} dt  s of the frame
   * @param {number} moved  s the game went on in it (0: paused, nothing falls) @param {number} t  s, for what moves by itself
   * @param {number} night  0 by day … 1 deep in the night (daynight.js)
   */
  update(eye, feet, dt, moved, t, night) {
    this.air.update(eye, feet, dt, moved, t, night);
  }
}
