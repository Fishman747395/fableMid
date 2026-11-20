// The zone's kits on the page (the Sim's: shared/island-kits.js W.kits): the places' houses and what stands by
// their doors, the farms, the camps, the dens, the ruins, the windmills, the piers, what stands by the roads. It
// decides nothing: where each thing stands, how big and which way is the Sim's; here they are only drawn.
//   a square   the things of a square of the map (KITS.cell m), made when the camera comes within the kits' reach:
//     far      ONE shape for all its things that are seen from afar (each thing's far mesh, moved to its place and
//              tinted, gathered into one: a village is one call), and one thing a kind for those with a picture
//              of their own (a windmill, a tent)
//     near     when the camera is near: one thing a kind (instanced), each thing's near mesh
//   between the two a near thing thins out in dots and its far look thickens in the dots it leaves (zone-kit.js):
//   nothing changes at once. A small thing (a barrel, a bench) has no far look: it thins out and is gone.
// Never a mesh a thing. The materials are three, built with the game; one tiny thing of every model is drawn under
// the camera for a while once the models have come (the seeds, as the trees'): the shaders are built and the shapes
// and pictures are on the video card before the first square is made. No lamp: a window's pane shines by night by
// its own material.
import * as THREE from 'three';
import { KITS, HOUSES } from '../shared/config/kits.js';
import { houseAt } from '../shared/island-places.js';
import { kitMaterial, kitTint, tintOf, loadKit, kitUniforms } from './zone-kit.js';
import { stream } from './stream-loader.js';

// (the picture's own numbers, not the game's)
// near: m from the camera to a square's nearest point (times the graphics' reach): nearer, its things wear their
// near shapes; band: m: over the last of that a near thing turns into its far look; lead: m before `near` a
// square's near things are made; far: m (times the reach): how far the kits are drawn at all; edge: m over which
// they thin out there; keep: m past its reach a square's things are kept before they are given back; hide: m past
// the haze's far edge nothing is drawn; budget: ms of a frame the making of squares may take (one step at least);
// up: kB of the seeds' shapes first drawn (sent to the video card) in one frame;
// sink: m a thing stands in the ground, and this share of its reach more; walls: a house's plaster is of one of
// these; tint: a thing is this much darker .. lighter than its picture; seeds: s the seeds are drawn at least,
// seedFrames: and until each has been drawn so often, seedWait: s more they wait for the sun's shadow to draw them;
// wood: a thing this deep in the forest (forest.js forestDepth) has no far look: past the near reach its trunks hide it
export const VIEW = {
  near: 96, band: 26, lead: 24, far: 900, edge: 80, keep: 160, hide: 60, budget: 1.2, up: 768, sink: [0.02, 0.02], seeds: 6, seedFrames: 4, seedWait: 20, wood: 0.5,
  walls: [0xffffff, 0xfff4dc, 0xf6e3c2, 0xfde9dc, 0xece6da, 0xfffaf0, 0xf0dcb8, 0xe6e0d0], tint: [0.86, 1.08],
};
/** The height a thing of the kits stands at: a house on the highest of the ground under its walls (its foot goes on down), a pier over the sea, any other on the lowest of the ground round it, a little in it. */
export function baseOf(W, p) {
  const K = KITS.things[p.kind];
  if (p.kind === 'pier') return W.sea + KITS.pier.over;
  if (K.house) {
    let y = -Infinity;
    for (const w of houseAt(p.kind, p.x, p.z, p.q, p.s).walls) y = Math.max(y, W.groundAt(w[0], w[1]), W.groundAt(w[2], w[1]), W.groundAt(w[0], w[3]), W.groundAt(w[2], w[3]));
    return y;
  }
  if (K.foot) {
    // (a thing turned any way: the lowest of the ground under its foot's corners and its middle; its own foot goes on down)
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    let y = W.groundAt(p.x, p.z);
    for (const [x0, z0, x1, z1] of K.foot) for (const [a, b] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) y = Math.min(y, W.groundAt(p.x + (a * c + b * s) * p.s, p.z + (-a * s + b * c) * p.s));
    return y - VIEW.sink[0];
  }
  const d = (K.w ? Math.max(K.w[0], K.w[1]) : 0.3) * p.s * 0.7;
  return Math.min(W.groundAt(p.x, p.z), W.groundAt(p.x + d, p.z), W.groundAt(p.x - d, p.z), W.groundAt(p.x, p.z + d), W.groundAt(p.x, p.z - d)) - VIEW.sink[0] - VIEW.sink[1] * d;
}
const OWN = Object.fromEntries(Object.entries(KITS.things).filter(([, K]) => K.own).map(([kind, K]) => [kind, `assets/models/${K.own === 'prop' ? 'prop' : 'zone'}/${kind}.glb`]));
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _n = new THREE.Matrix3(), UP = new THREE.Vector3(0, 1, 0);
const WALLS = VIEW.walls.map(hex => new THREE.Color(hex));
const NEVER = 1e9;

export class IslandKits {
  /** @param scene  the three.js scene @param W  the island (W.kits: shared/island-kits.js) */
  constructor(scene, W) {
    this.scene = scene;
    this.W = W;
    this.size = KITS.cell;
    this.root = new THREE.Group(); // (one thing of the scene: what hides things past the haze leaves it alone, far-cull.js)
    this.root.name = 'island-kits';
    scene.add(this.root);
    /** The squares round the camera, by their number. */
    this.blocks = new Map();
    this.fade = { near: { value: new THREE.Vector4(NEVER, 1, NEVER, 1) }, far: { value: new THREE.Vector4(NEVER, 1, NEVER, 1) } };
    this.mats = { near: kitMaterial('near', this.fade.near), far: kitMaterial('far', this.fade.far) };
    /** A kind with a picture of its own: its two materials. */
    this.own = new Map();
    this.kit = W.kits ? loadKit(OWN) : null;
    this.ready = false;
    this.seeds = [];
    /** The seeds not drawn yet: a seed's shape goes to the video card in the frame it is first drawn, so they are shown VIEW.up kB a frame (all 129 at once are 21 MB in one frame: felt, if the kit comes while she plays). @type {any[]} */
    this.unseen = [];
    this.seedEnd = Infinity;
    this.drawn = this.shadowed = 0; // how often a seed has been drawn, and drawn into the sun's shadow
    this.built = 0; // squares' steps made so far (for the tests)
    this.base = new WeakMap(); // a thing → the height it stands at (asked of the land once: the map itself is only read)
    this.nearR = VIEW.near;
    this.farR = VIEW.far;
    if (this.kit) this.kit.ready.then(() => this.arrived());
  }

  // the models have come: their materials, and a seed of each. If the game runs already (the kit is a detail:
  // stream-loader.js), the seeds' shaders are built beside the frames first, and nothing of the kit is drawn until then
  arrived() {
    for (const [kind, S] of this.kit.shapes) {
      if (S.map) this.own.set(kind, { near: kitMaterial('near', this.fade.near, S.map), far: kitMaterial('far', this.fade.far, S.map) });
      this.seed(new THREE.InstancedMesh(S.near, this.matOf(kind, 'near'), 1));
      if (S.far && S.map) this.seed(new THREE.InstancedMesh(S.far, this.matOf(kind, 'far'), 1));
    }
    // (a square's far shape is no instance: its shader is another)
    const any = [...this.kit.shapes.values()].find(S => S.far && !S.map);
    if (any) this.seed(new THREE.Mesh(any.far, this.mats.far), 0.001);
    stream.built(this.seeds).then(() => (this.ready = true));
  }
  matOf(kind, how) {
    return this.own.has(kind) ? this.own.get(kind)[how] : this.mats[how];
  }
  /** One tiny thing under the camera's feet, drawn in every frame while the seeds are (and counted: see `update`). */
  seed(o, scale) {
    if (o.isInstancedMesh) (o.setMatrixAt(0, _m.makeScale(0.001, 0.001, 0.001)), o.setColorAt(0, _c.set(0xffffff)));
    else o.scale.setScalar(scale);
    o.frustumCulled = false;
    o.castShadow = o.receiveShadow = true;
    o.onBeforeRender = () => void this.drawn++;
    o.onBeforeShadow = () => void this.shadowed++;
    o.visible = false; // (shown a few a frame: update)
    this.root.add(o);
    this.seeds.push(o);
    this.unseen.push(o);
  }

  /** The graphics setting: how far the kits are drawn. */
  setQuality(q) {
    this.nearR = VIEW.near * q.fog;
    this.farR = VIEW.far * q.fog;
    this.fade.near.value.set(this.nearR - VIEW.band, 1 / VIEW.band, NEVER, 1);
    this.fade.far.value.set(this.nearR - VIEW.band, 1 / VIEW.band, this.farR, 1 / VIEW.edge);
  }

  /** The height a thing stands at (baseOf). */
  baseOf(p) {
    return baseOf(this.W, p);
  }
  // a thing's place and colour into _m and _c
  place(p) {
    let y = this.base.get(p);
    if (y === undefined) this.base.set(p, (y = this.baseOf(p)));
    _m.compose(_v.set(p.x, y, p.z), _q.setFromAxisAngle(UP, p.yaw), _s.set(p.s, p.s, p.s));
    if (HOUSES[p.kind]) {
      const w = WALLS[Math.floor(p.k * 977) % WALLS.length], t = 0.92 + 0.1 * ((p.k * 131) % 1);
      kitTint(_c, w.r * t, w.g * t, w.b * t, Math.floor(p.k * 7919) % 8);
    } else {
      const t = VIEW.tint[0] + (VIEW.tint[1] - VIEW.tint[0]) * p.k, warm = 0.04 * Math.sin(p.k * 97);
      if (this.own.has(p.kind)) _c.setRGB(t * (1 + warm), t, t * (1 - warm));
      else kitTint(_c, t * (1 + warm), t, t * (1 - warm));
    }
  }

  // a square's far look: one shape of all its far meshes, and one thing a kind for those with their own picture
  makeFar(b) {
    const S = this.kit.shapes, F = this.W.forest, parts = this.W.kits.cell(b.bi, b.bj).filter(p => !F || F.depth(p.x, p.z) <= VIEW.wood), list = parts.filter(p => S.has(p.kind) && S.get(p.kind).far && !S.get(p.kind).map);
    b.far = [];
    if (list.length) {
      let nv = 0, ni = 0;
      for (const p of list) (nv += S.get(p.kind).far.attributes.position.count), (ni += S.get(p.kind).far.index.count);
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Uint8Array(nv * 4), kit = new Uint8Array(nv * 4), idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
      const tint = [1, 1, 1];
      let v0 = 0, i0 = 0;
      for (const p of list) {
        const g = S.get(p.kind).far, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, K = g.attributes.kit, n = P.count;
        this.place(p);
        _n.getNormalMatrix(_m);
        for (let i = 0; i < n; i++) {
          _v.fromBufferAttribute(P, i).applyMatrix4(_m).toArray(pos, (v0 + i) * 3);
          _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize().toArray(nor, (v0 + i) * 3);
          uv[(v0 + i) * 2] = U.getX(i);
          uv[(v0 + i) * 2 + 1] = U.getY(i);
          const layer = K.array[i * 4];
          tintOf(_c, layer, tint);
          for (let k = 0; k < 3; k++) col[(v0 + i) * 4 + k] = Math.min(255, Math.round(C.array[i * 4 + k] * tint[k]));
          col[(v0 + i) * 4 + 3] = 255;
          kit.set(K.array.subarray(i * 4, i * 4 + 4), (v0 + i) * 4);
        }
        for (let i = 0; i < g.index.count; i++) idx[i0 + i] = g.index.array[i] + v0;
        v0 += n;
        i0 += g.index.count;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
      g.setAttribute('kit', new THREE.BufferAttribute(kit, 4));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, this.mats.far);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.visible = false;
      this.root.add(mesh);
      b.far.push(mesh);
    }
    for (const im of this.instanced(parts.filter(p => S.has(p.kind) && S.get(p.kind).map), 'far')) b.far.push(im);
  }
  // the things of some kinds as one instanced thing a kind
  instanced(parts, how) {
    const by = {}, out = [];
    for (const p of parts) (by[p.kind] ||= []).push(p);
    for (const kind in by) {
      const list = by[kind], K = KITS.things[kind], im = new THREE.InstancedMesh(this.kit.shapes.get(kind)[how], this.matOf(kind, how), list.length);
      list.forEach((p, i) => {
        this.place(p);
        im.setMatrixAt(i, _m);
        im.setColorAt(i, _c);
      });
      im.instanceMatrix.needsUpdate = true;
      im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = !!(K.w || K.house || K.foot); // (what is a wall throws a shadow; a bag and a bucket do not)
      im.receiveShadow = true;
      im.visible = false;
      this.root.add(im);
      out.push(im);
    }
    return out;
  }
  makeNear(b) {
    b.near = this.instanced(this.W.kits.cell(b.bi, b.bj).filter(p => this.kit.shapes.has(p.kind)), 'near');
  }
  drop(b, all) {
    for (const o of b.near || []) (this.root.remove(o), o.dispose());
    b.near = null;
    if (!all) return;
    for (const o of b.far || []) (this.root.remove(o), o.isInstancedMesh ? o.dispose() : o.geometry.dispose());
    b.far = null;
  }

  /**
   * Once a frame.
   * @param eye  the camera's place @param {number} t  the page's time, s @param {number} night  0 by day .. 1 deep in the night
   */
  update(eye, t, night = 0) {
    kitUniforms.kitNight.value = night;
    kitUniforms.kitTime.value = t;
    if (!this.ready) return;
    // (the seeds' shapes go up VIEW.up kB a frame while she plays, all at once on the start screen; no square is made
    // before they have: the squares in sight would send every shape of the kit in one frame)
    for (let kb = 0; this.unseen.length && (kb < VIEW.up || !stream.playing); ) {
      const s = this.unseen.pop(), g = s.geometry;
      s.visible = true;
      kb += (g.index ? g.index.array.byteLength : 0) / 1024;
      for (const k in g.attributes) kb += g.attributes[k].array.byteLength / 1024;
    }
    if (this.unseen.length) return;
    const B = this.size, half = B * 0.7072, fog = this.scene.fog, far = Math.min(this.farR, fog.far + VIEW.hide);
    const ci = Math.floor(eye.x / B), cj = Math.floor(eye.z / B), n = Math.ceil((far + half) / B), work = [];
    for (let bi = ci - n; bi <= ci + n; bi++)
      for (let bj = cj - n; bj <= cj + n; bj++) {
        if (!this.W.kits.cell(bi, bj).length) continue;
        const x = (bi + 0.5) * B, z = (bj + 0.5) * B, d = Math.hypot(x - eye.x, z - eye.z);
        if (d > far + half) continue;
        const key = bi * 4096 + bj;
        let b = this.blocks.get(key);
        if (!b) this.blocks.set(key, (b = { bi, bj, x, z, by: 0, far: null, near: null }));
        b.by = Math.hypot(Math.max(0, Math.abs(x - eye.x) - B / 2), Math.max(0, Math.abs(z - eye.z) - B / 2)); // m to its nearest point
        if (!b.far || (!b.near && b.by < this.nearR + VIEW.lead)) work.push({ b, d });
      }
    if (work.length) {
      work.sort((p, q) => p.d - q.d);
      const t0 = performance.now();
      for (const { b } of work) {
        if (!b.far) this.makeFar(b);
        else this.makeNear(b);
        this.built++;
        if (performance.now() - t0 > VIEW.budget) break;
      }
    }
    for (const [key, b] of this.blocks) {
      const d = Math.hypot(b.x - eye.x, b.z - eye.z);
      if (d > far + half + VIEW.keep) {
        this.drop(b, true);
        this.blocks.delete(key);
        continue;
      }
      b.by = Math.hypot(Math.max(0, Math.abs(b.x - eye.x) - B / 2), Math.max(0, Math.abs(b.z - eye.z) - B / 2));
      if (b.near && b.by > this.nearR + VIEW.keep) this.drop(b, false);
      const seen = d < far + half;
      for (const o of b.far || []) o.visible = seen;
      for (const o of b.near || []) o.visible = b.by < this.nearR;
    }
    if (this.seeds.length) {
      for (const s of this.seeds) s.position.set(eye.x, eye.y - 40, eye.z);
      if (this.seedEnd === Infinity) this.seedEnd = t + VIEW.seeds;
      // (they go when each has been drawn a few times, into the picture AND into the sun's shadow: a frame that
      // took seconds, as the game began, would else end them before their shadow's shader was built. With no
      // shadows at all, the lowest graphics, they go a while later)
      const n = this.seeds.length * VIEW.seedFrames;
      if (!this.unseen.length && t > this.seedEnd && this.drawn >= n && (this.shadowed >= n || t > this.seedEnd + VIEW.seedWait)) {
        for (const s of this.seeds) (this.root.remove(s), s.isInstancedMesh && s.dispose());
        this.seeds.length = 0;
      }
    }
  }
}
