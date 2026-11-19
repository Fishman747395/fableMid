// The forest's air: what changes as she goes in. A golden haze that comes near and takes the far trunks, a warmer
// sun and sky, leaves falling round the camera, shafts of light between the trunks. All of it by one number, how
// deep in the forest she is (W.forest.depth, eased): no line anywhere, and out of the forest nothing of it is left.
// It decides nothing, and it only blends: the sky sets its own light and haze every frame (daynight.js), and this
// is called after it. The trees themselves are forest.js.
import * as THREE from 'three';
import { hash2 } from '../shared/noise.js';
import { wearOf } from './tree-wear.js';

const TAU = Math.PI * 2;
// (the picture's own numbers, not the game's)
export const AIR = {
  // the falling leaves: how many at most, in a box of `box` m each way round the camera and `high` m up from her
  // feet; m/s down; m/s they drift sideways; rad/s they tumble; m long
  leaves: { n: 220, box: 20, high: 14, fall: [0.7, 1.6], drift: 0.7, turn: [0.8, 3], size: [0.16, 0.3], tints: [0xf2c230, 0xf2c230, 0xe88a1e, 0xd9521c, 0xb8c43a] },
  // the shafts of light: how many at most; one may stand in each square of `grid` m, in this share of them; seen
  // to `reach` m; m long (it ends under the crowns: against the open sky it would be a pillar) and wide; m clear
  // of a road; how bright
  rays: { n: 12, grid: 26, share: 0.45, reach: 80, len: 21, wide: [2.4, 5], road: 8, see: 0.16, color: 0xffe4a8 },
  // the mood, deep in the forest: the haze's colour, how much of the sky's own colour it takes the place of, where
  // it begins and where it hides everything (m); the sun's and the sky light's colours and how much of them is taken;
  // ease: a second, how fast the mood follows her; dusk: how much of the haze's light the deep night takes
  mood: { haze: 0xf2deaa, tone: 0.92, near: 4, far: 170, sun: 0xffd08a, sunK: 0.5, sky: 0xffe2b0, skyK: 0.6, ease: 1, dusk: 0.88 },
  // a summer forest (where the forest wears a land's dress: tree-wear.js, TREES.wear): its mood in the place of the
  // golden one's (a cool green shade, a thinner haze that reaches further); leaves: the share of the falling leaves
  // that fall there, and the colour they are drawn through (a green leaf now and then, not an autumn's fall)
  summer: { haze: 0xc4dcc0, tone: 0.7, near: 8, far: 260, sun: 0xfff0cc, sunK: 0.3, sky: 0xd4f0c8, skyK: 0.45, leaves: 0.12, leaf: 0x86c848 },
};

const mix = (a, b, k) => a + (b - a) * k;
const smooth = k => k * k * (3 - 2 * k);

// A falling leaf: a flat pointed oval, 1 from its middle to its tip, a little folded along its middle.
function leafShape() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0.42, 0.12, -0.3, 0.34, 0.1, 0.45, 0, 0, 1, -0.34, 0.1, 0.45, -0.42, 0.12, -0.3], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
  return g;
}
// A shaft of light: a strip from 0 to 1 up, half a unit to each side, bright along its middle, fading to its sides
// and its ends (it is added to the picture: black adds nothing).
function rayShape() {
  const pos = [], col = [], idx = [], xs = [-0.5, 0, 0.5], ys = [0, 0.3, 1], lit = [[0, 0.5, 0], [0, 1, 0], [0, 0.2, 0]];
  ys.forEach((y, j) => xs.forEach((x, i) => (pos.push(x, y, 0), col.push(lit[j][i], lit[j][i], lit[j][i]))));
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) idx.push(j * 3 + i, j * 3 + i + 1, j * 3 + i + 3, j * 3 + i + 1, j * 3 + i + 4, j * 3 + i + 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

// both sides of a leaf are lit as its upper one (grass does the same: client/terrain.js): no dark undersides
export function lightThrough(mat) {
  mat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\tnormal = normalize( vNormal );');
  };
  return mat;
}


const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const _c = new THREE.Color(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), WHITE = new THREE.Color(1, 1, 1);

export class ForestAir {
  /** @param scene  the three.js scene @param W  the map (W.forest) @param sun  the scene's sun @param root  the group the forest's things are in */
  constructor(scene, W, sun, root) {
    this.scene = scene;
    this.W = W;
    this.sun = sun;
    this.root = root;
    this.hemi = scene.children.find(o => o.isHemisphereLight) || null; // the sky's light (scene.js)
    this.deep = 0; // how deep in the forest she is, 0..1, eased: the measure of everything here
    this.wear = wearOf(W);
    this.summer = 0; // is the forest round her a summer one, 0..1, eased: the mood's colours go by it
    this.leafK = 1; // the share of the falling leaves (the graphics setting)
    this.raysOn = true;
    this.leafOut = this.rayOut = false; // none of them is seen (out of the forest)
    this.tints = AIR.leaves.tints.map(hex => new THREE.Color(hex));
    this.haze = new THREE.Color();
    // (the mood's colours as they are now, and each forest's own: [the golden one's, the summer one's])
    this.hazeDay = new THREE.Color();
    this.sunWarm = new THREE.Color();
    this.skyWarm = new THREE.Color();
    this.moods = ['haze', 'sun', 'sky'].map(k => [new THREE.Color(AIR.mood[k]), new THREE.Color(AIR.summer[k])]);
    this.leafDay = [new THREE.Color(1, 1, 1), new THREE.Color(AIR.summer.leaf)];
    this.makeLeaves();
    this.makeRays();
  }

  /** The graphics setting: fewer leaves with no grass, no shafts with no shadows. */
  setQuality(q) {
    this.leafK = q.grassR ? 1 : 0.4;
    this.raysOn = !!q.shadows;
  }

  makeLeaves() {
    const L = AIR.leaves, n = L.n;
    // (lit from both sides, and never hidden by where it was: it is wherever the camera is)
    this.leaves = new THREE.InstancedMesh(leafShape(), lightThrough(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), n);
    this.leaves.frustumCulled = false;
    // (x, z: a place of the world; y: m over her feet)
    this.leaf = Array.from({ length: n }, () => ({
      x: (Math.random() * 2 - 1) * L.box, y: Math.random() * L.high, z: (Math.random() * 2 - 1) * L.box,
      fall: mix(L.fall[0], L.fall[1], Math.random()), turn: mix(L.turn[0], L.turn[1], Math.random()), ph: Math.random() * TAU, size: mix(L.size[0], L.size[1], Math.random()),
    }));
    for (let i = 0; i < n; i++) {
      this.leaves.setMatrixAt(i, _m.makeScale(0, 0, 0));
      this.leaves.setColorAt(i, this.tints[i % this.tints.length]);
    }
    this.leaves.count = 1; // (one, of no size, out of the forest: its shader is built with the rest)
    this.root.add(this.leaves);
  }

  makeRays() {
    const R = AIR.rays;
    this.rayMat = new THREE.MeshBasicMaterial({ color: R.color, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
    this.rays = new THREE.InstancedMesh(rayShape(), this.rayMat, R.n);
    this.rays.frustumCulled = false;
    for (let i = 0; i < R.n; i++) this.rays.setMatrixAt(i, _m.makeScale(0, 0, 0)), this.rays.setColorAt(i, WHITE);
    this.rays.count = 1;
    this.rays.renderOrder = 1; // (after the solid things: it is laid over them)
    this.root.add(this.rays);
  }

  // ---- the mood: the haze, the light ----
  mood(feet, dt, night) {
    const M = AIR.mood, S = AIR.summer, fog = this.scene.fog;
    this.deep += (this.W.forest.depth(feet.x, feet.z) - this.deep) * Math.min(1, dt * M.ease);
    const k = smooth(this.deep);
    if (k < 0.002) return 0;
    // (which forest: out of any, it stays the last one's; it turns from one to the other as slowly as the mood comes)
    this.summer += ((this.wear(feet.x, feet.z) ? 1 : 0) - this.summer) * Math.min(1, dt * M.ease);
    const s = smooth(this.summer), [haze, sun, sky] = this.moods, tone = mix(M.tone, S.tone, s);
    this.haze.copy(this.hazeDay.lerpColors(haze[0], haze[1], s)).multiplyScalar(1 - M.dusk * night);
    fog.color.lerp(this.haze, k * tone);
    this.scene.background.lerp(this.haze, k * tone); // (the sky's horizon is the background's colour: the far trunks melt into it)
    fog.near = mix(fog.near, mix(M.near, S.near, s), k);
    fog.far = mix(fog.far, mix(M.far, S.far, s), k);
    this.sun.color.lerp(this.sunWarm.lerpColors(sun[0], sun[1], s), k * mix(M.sunK, S.sunK, s));
    if (this.hemi) this.hemi.color.lerp(this.skyWarm.lerpColors(sky[0], sky[1], s), k * mix(M.skyK, S.skyK, s));
    this.leaves.material.color.lerpColors(this.leafDay[0], this.leafDay[1], s);
    return k;
  }

  // the leaves that fall round the camera: the deeper in the forest, the more of them
  fall(eye, feet, dt, t, k) {
    const L = AIR.leaves, im = this.leaves, n = Math.round(L.n * k * this.leafK * mix(1, AIR.summer.leaves, smooth(this.summer))), box = 2 * L.box;
    if (!n && im.count === 1 && this.leafOut) return; // (out of the forest: the one left is of no size already)
    this.leafOut = !n;
    im.count = Math.max(1, n);
    if (!n) im.setMatrixAt(0, _m.makeScale(0, 0, 0));
    // (a leaf stays in the box round the camera: one left behind comes in ahead, one fallen starts again from above)
    const round = (v, mid) => mid + ((((v - mid + L.box) % box) + box) % box) - L.box;
    for (let i = 0; i < n; i++) {
      const p = this.leaf[i];
      p.y -= p.fall * dt;
      if (p.y < -0.5) p.y += L.high;
      p.x = round(p.x + Math.sin(t * 0.9 + p.ph) * L.drift * dt, eye.x);
      p.z = round(p.z + Math.cos(t * 0.7 + p.ph * 1.7) * L.drift * dt, eye.z);
      _q.setFromEuler(_e.set(t * p.turn + p.ph, t * p.turn * 0.6 + p.ph * 2, p.ph));
      im.setMatrixAt(i, _m.compose(_v.set(p.x, feet.y + p.y, p.z), _q, _s.set(p.size, p.size, p.size)));
    }
    im.instanceMatrix.needsUpdate = true;
  }

  // the shafts of light: they stand at their own places of the forest, each turned about its own line to face the camera
  shine(eye, k, night) {
    const R = AIR.rays, W = this.W, im = this.rays, see = this.raysOn ? R.see * k * (1 - night) : 0;
    this.rayMat.opacity = see;
    if (see < 0.004) {
      if (this.rayOut) return; // (none seen: the one left is of no size already)
      this.rayOut = true;
      im.count = 1;
      im.setMatrixAt(0, _m.makeScale(0, 0, 0));
      im.instanceMatrix.needsUpdate = true;
      return;
    }
    this.rayOut = false;
    const up = _y.copy(this.sun.position).sub(this.sun.target.position).normalize(), g = R.grid, ci = Math.round(eye.x / g), cj = Math.round(eye.z / g), reach = Math.ceil(R.reach / g);
    let n = 0;
    for (let i = ci - reach; i <= ci + reach && n < R.n; i++)
      for (let j = cj - reach; j <= cj + reach && n < R.n; j++) {
        if (hash2(i, j, 81) > R.share) continue;
        const x = (i + hash2(i, j, 82)) * g, z = (j + hash2(i, j, 83)) * g, d = Math.hypot(x - eye.x, z - eye.z);
        if (d > R.reach || !W.forest.open(x, z, R.road)) continue;
        const wide = mix(R.wide[0], R.wide[1], hash2(i, j, 84)), y = W.groundAt(x, z);
        _x.set(eye.x - x, eye.y - y, eye.z - z).cross(up).normalize(); // across: square to its line and to the way to the camera
        _z.copy(_x).cross(up);
        im.setMatrixAt(n, _m.makeBasis(_s.copy(_x).multiplyScalar(wide), _v.copy(up).multiplyScalar(R.len), _z).setPosition(x, y, z));
        im.setColorAt(n, _c.setScalar(Math.min(1, (1 - d / R.reach) * 2) * mix(0.6, 1, hash2(i, j, 85)))); // (it comes out of the haze, not out of nothing)
        n++;
      }
    im.count = Math.max(1, n);
    im.instanceMatrix.needsUpdate = true;
    im.instanceColor.needsUpdate = true;
  }

  /**
   * Once a frame, after the sky has set its light and its haze. Returns how much of the forest's mood is on, 0..1.
   * @param eye  the camera's place @param feet  where she is (or her car) @param {number} dt  s of the frame
   * @param {number} moved  s the game went on in it (0: paused, nothing falls) @param {number} t  s, for what moves by itself
   * @param {number} night  0 by day … 1 deep in the night (daynight.js)
   */
  update(eye, feet, dt, moved, t, night) {
    const k = this.mood(feet, dt, night);
    this.fall(eye, feet, moved, t, k);
    this.shine(eye, k, night);
    return k;
  }
}
