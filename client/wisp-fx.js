// The two spirits drawn as living fire (wisp-life.js says how each burns, frame by frame, from the Sim's state):
//   - its model's own shader: the tongues sway and lick upward, the body is drawn in to its core, its light beats and
//     flickers, it burns away from its tips (dress(): written into the model's paint when the model comes, so the
//     shader is built with the model, before any fight);
//   - the body as a whole: drawn in, swollen, thrown back or forward, laid back along its way (the view's `lean`);
//   - its light and its sparks: one thing for every spirit there is (Embers: one draw call), among what glows.
// Its plain shapes (a spirit whose model has not come) are moved part by part by the same numbers.
// It comes after the page's start (monster-looks.js, monster-views.js ask for it with import(): tools/load-test.js).
import * as THREE from 'three';
import { bright } from './glow.js';
import { HEAT } from './fx-parts.js';
import { WispLife, isWisp } from './wisp-life.js';
import { isForm } from '../shared/subs.js';

// (the picture's own numbers) core: the share of its height its core is at (it is scaled and tipped about it);
// halo: m its light is wide at rest, and its strength (times its glow); ember: m a spark is wide; n: sparks and
// lights at once at most; rise: m/s² a spark is carried up; drag: a second, how fast it slows
export const FLAME = { core: 0.55, halo: 1.3, haloBy: 0.13, ember: 0.085, n: 420, rise: 1.6, drag: 2.2 };
const TINT = {
  wispBlue: { ember: 0x6fb8ff, hot: 0xdcefff, halo: 0x3d8cff },
  wispRed: { ember: 0xff7a2a, hot: 0xffe9b8, halo: 0xff4a1a },
};
// the sparks that leave it at once, by what happened: speed [from, to] m/s, life [from, to] s, spread: 0: along its
// way (a shot, a bite), 1: every way (it bursts); way: + forward, − back
const SPIT = {
  shot: { v: [2.5, 5.5], life: [0.25, 0.5], spread: 0.35, way: 1 }, bite: { v: [3, 6.5], life: [0.2, 0.45], spread: 0.45, way: 1 },
  hurt: { v: [1.5, 3.5], life: [0.25, 0.5], spread: 0.6, way: -1 }, in: { v: [1.5, 3.5], life: [0.3, 0.55], spread: 1, way: 0 },
  out: { v: [0.4, 1.4], life: [0.35, 0.7], spread: 1, way: 0 }, burst: { v: [1.5, 5.5], life: [0.45, 1], spread: 1, way: 0 },
};

// ---- the flame's shader ----
const KEY = 'wisp-flame'; // (every spirit's paint is built by one shader of each look: customProgramCacheKey)
const HEAD = /* glsl */ `
uniform vec4 wispA; // its tongues' clock, its own number, m they sway, m they lick up
uniform vec4 wispB; // drawn in 0..1, times its light, burnt away 0..1, white-hot 0..1
uniform vec4 wispC; // m its tongues are swept back; the colour it is white-hot in
varying vec3 vWisp;
`;
// (the model stands 1 m tall, its feet at 0: `position.y` is the share of its height. Its top moves most, and the
// thin tail under it waves too)
const VERT = /* glsl */ `
vWisp = position;
float wispH = clamp( position.y, 0.0, 1.2 ), wispTop = wispH * wispH, wispTail = ( 1.0 - min( wispH, 1.0 ) ) * ( 1.0 - min( wispH, 1.0 ) );
float wispP = wispA.x, wispS = wispA.y;
transformed.xz *= 1.0 - wispB.x * 0.38 * wispTop;
transformed.y -= wispB.x * 0.14 * wispTop;
float wispX = sin( position.y * 7.0 - wispP * 3.1 + position.x * 5.0 + wispS ) * 0.6 + sin( position.y * 17.0 - wispP * 7.3 + ( position.x + position.z ) * 9.0 + wispS ) * 0.4;
float wispZ = sin( position.y * 11.0 - wispP * 4.3 + position.z * 6.0 + wispS * 1.7 ) * 0.6 + sin( position.y * 19.0 - wispP * 6.1 + position.x * 8.0 ) * 0.4;
transformed.x += wispX * wispA.z * ( wispTop + wispTail * 0.6 ) + sin( wispP * 2.3 + wispS + position.y * 6.0 ) * wispA.z * 1.6 * wispTail;
transformed.z += wispZ * wispA.z * ( wispTop + wispTail * 0.6 ) - wispC.x * ( wispTop + wispTail * 0.8 );
float wispL = max( 0.0, sin( atan( position.z, position.x ) * 3.0 + wispS + wispP * 0.9 ) * sin( position.y * 5.0 - wispP * 4.0 ) );
transformed.y += wispL * wispA.w * wispTop;
`;
// (burnt away: from its tips down, by a pattern of its own; the edge of what is left is white-hot)
const BURN = /* glsl */ `
float wispN = 0.5 + 0.25 * ( sin( vWisp.x * 21.0 + sin( vWisp.y * 13.0 + wispA.y ) * 2.0 ) + sin( vWisp.y * 17.0 + sin( vWisp.z * 23.0 + wispA.y ) * 2.0 ) );
wispN = wispN * 0.7 + ( 1.0 - clamp( vWisp.y, 0.0, 1.0 ) ) * 0.3 - wispB.z * 1.04 + 0.02;
if ( wispN < 0.0 ) discard;
`;
const SHINE = /* glsl */ `
#ifdef USE_COLOR
	totalEmissiveRadiance *= vColor.rgb;
#endif
float wispF = 0.84 + 0.16 * sin( vWisp.y * 9.0 - wispA.x * 5.0 + sin( vWisp.x * 8.0 + wispA.x * 1.7 + wispA.y ) * 1.5 );
float wispE = step( 0.001, wispB.z ) * ( 1.0 - smoothstep( 0.0, 0.09, wispN ) );
totalEmissiveRadiance = totalEmissiveRadiance * wispB.y * wispF + wispC.yzw * ( wispB.w * 0.22 + wispE * 1.2 );
`;
const rest = () => ({ wispA: { value: new THREE.Vector4(0, 0, 0, 0) }, wispB: { value: new THREE.Vector4(0, 1, 0, 0) }, wispC: { value: new THREE.Vector4(0, 1, 1, 1) } });
// (three.js calls it as the paint's own: `this` is the paint, its numbers are its own)
function flame(shader) {
  Object.assign(shader.uniforms, this.userData.flame);
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>' + HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>' + HEAD).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + BURN).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + SHINE);
}
const keyOf = () => KEY;
function lit(M) {
  M.userData.flame = rest();
  M.onBeforeCompile = flame;
  M.customProgramCacheKey = keyOf;
  return M;
}

/** A spirit's model that has come is given the flame's shader (before its shader is built: monster-looks.js). */
export function dress(root) {
  root.traverse(o => {
    if (!o.isMesh || !o.material.isMeshStandardMaterial) return;
    lit(o.material).needsUpdate = true;
  });
  return root;
}

// ---- the sparks and the lights: one thing for every spirit ----
// a soft round dot
function dot() {
  const n = 32, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - (n - 1) / 2, y - (n - 1) / 2) / (n / 2), a = Math.max(0, 1 - d) ** 2;
      data.set([255, 255, 255, Math.round(255 * a)], (y * n + x) * 4);
    }
  const tex = new THREE.DataTexture(data, n, n);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
const turn = new THREE.Matrix4(), at = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), size = new THREE.Vector3(), quat = new THREE.Quaternion(), tone = new THREE.Color();

export class Embers {
  /** @param root  where it is put: among what glows (glow.js), or the scene */
  constructor(root) {
    const n = FLAME.n;
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: dot(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), n);
    this.mesh.frustumCulled = false; // (its sparks are wherever the spirits are)
    this.mesh.setColorAt(0, tone.setRGB(0, 0, 0)); // (its colours are there from the first frame: no other shader later)
    this.mesh.count = 1;
    root.add(this.mesh);
    // a spark: where, how fast, how old, how long it lives, how wide, its colour
    this.p = new Float32Array(n * 3);
    this.v = new Float32Array(n * 3);
    this.age = new Float32Array(n).fill(1);
    this.life = new Float32Array(n).fill(0);
    this.wide = new Float32Array(n);
    this.rgb = new Float32Array(n * 3);
    this.next = 0;
    this.lights = []; // this frame's lights: x, y, z, m wide, r, g, b
    this.heat = HEAT.frames; // frames it is still drawn under the world for (its shader goes to the video card)
  }

  /** A spark. @param {THREE.Color} c */
  spark(x, y, z, vx, vy, vz, life, wide, c) {
    const i = this.next;
    this.next = (i + 1) % (FLAME.n - 60); // (the last places are the lights')
    this.p.set([x, y, z], i * 3);
    this.v.set([vx, vy, vz], i * 3);
    this.age[i] = 0;
    this.life[i] = life;
    this.wide[i] = wide;
    this.rgb.set([c.r, c.g, c.b], i * 3);
  }

  /** A spirit's light, this frame. @param {THREE.Color} c @param {number} k  its strength */
  light(x, y, z, wide, c, k) {
    if (this.lights.length < 60 * 7) this.lights.push(x, y, z, wide, c.r * k, c.g * k, c.b * k);
  }

  // a dot facing the eye
  put(i, x, y, z, wide, r, g, b, eye) {
    at.set(x, y, z);
    quat.setFromRotationMatrix(turn.lookAt(eye, at, up));
    this.mesh.setMatrixAt(i, turn.compose(at, quat, size.set(wide, wide, wide)));
    this.mesh.setColorAt(i, tone.setRGB(r, g, b));
  }

  /** One frame: the sparks fly and go out, the lights are laid. @param eye  the camera's place */
  frame(dt, eye) {
    const { p, v, age, life, wide, rgb, mesh } = this, slow = Math.exp(-FLAME.drag * dt);
    let n = 0;
    for (let i = 0; i < FLAME.n - 60; i++) {
      if (age[i] >= life[i]) continue;
      const j = i * 3;
      if ((age[i] += dt) >= life[i]) continue;
      (v[j] *= slow), (v[j + 1] = v[j + 1] * slow + FLAME.rise * dt), (v[j + 2] *= slow);
      (p[j] += v[j] * dt), (p[j + 1] += v[j + 1] * dt), (p[j + 2] += v[j + 2] * dt);
      const k = 1 - age[i] / life[i];
      this.put(n++, p[j], p[j + 1], p[j + 2], wide[i] * (0.4 + 0.6 * k), rgb[j] * k, rgb[j + 1] * k, rgb[j + 2] * k, eye);
    }
    const L = this.lights;
    for (let i = 0; i < L.length; i += 7) this.put(n++, L[i], L[i + 1], L[i + 2], L[i + 3], L[i + 4], L[i + 5], L[i + 6], eye);
    L.length = 0;
    if (this.heat > 0 && !n) this.heat--, this.put(n++, eye.x, -HEAT.under, eye.z, 1, 0, 0, 0, eye);
    mesh.count = n;
    mesh.visible = n > 0;
    if (!n) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }
}

const pools = new WeakMap(); // a scene → its sparks
/** Once a frame, after the creatures' views (monster-views.js): the sparks of every spirit. @param views  the MonsterViews */
export function frame(views, dt, eye) {
  let E = pools.get(views.scene);
  if (!E) pools.set(views.scene, (E = new Embers(views.glow || views.scene)));
  E.frame(dt, eye);
}

// a number 0..1 of its own for the n-th thing of a spirit (the picture's luck: never the Sim's, never Math.random)
const luck = (seed, n) => {
  const s = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ---- a spirit's view ----
export class WispView {
  /** A flame for this view, or null: it is no spirit. @param v  the creature's view (monster-views.js BeastView) */
  static of(v) {
    return isWisp(isForm(v.sub) ? v.kind : v.sub || v.kind) ? new WispView(v) : null;
  }

  constructor(v) {
    const kind = isForm(v.sub) ? v.kind : v.sub || v.kind; // (a spirit of another form burns as its kind does: its tint is its model's)
    this.kind = kind;
    this.seed = luck(v.walked + 1, v.root.id) * 100;
    this.life = new WispLife(kind, this.seed);
    this.tint = { ember: bright(TINT[kind].ember), hot: bright(TINT[kind].hot), halo: new THREE.Color(TINT[kind].halo) };
    this.owed = 0; // sparks owed (it sheds them by the second)
    this.count = 0; // sparks made so far (each has its own luck)
    /** @type {any[]} its model's paints, its own copies: each spirit burns by its own numbers (one shader for all) */
    this.paints = [];
    /** @type {any[]} its plain shapes and how big each was made */
    this.parts = [];
    if (v.whole)
      v.model.traverse(o => {
        if (!o.isMesh || !o.material.userData.flame) return;
        const M = lit(o.material.clone());
        M.userData.flame.wispA.value.y = this.seed;
        M.userData.flame.wispC.value.set(0, this.tint.hot.r, this.tint.hot.g, this.tint.hot.b);
        o.material = M;
        this.paints.push(M);
      });
    else this.parts = v.model.children.filter(o => o.isMesh).map(o => ({ o, s: o.scale.clone() }));
  }

  /** Its own paints are given back (the shader stays its kind's: the model's own paint holds it). */
  drop() {
    for (const M of this.paints) M.dispose();
  }

  /**
   * One frame, after the view has laid the creature as it lays every kind: a spirit is laid again, as a flame.
   * @param v  its view @param m  the creature @param S  its kind's numbers @param {boolean} lies @param eye  the camera's place
   */
  update(v, m, S, lies, dt, eye) {
    const F = this.life.step(m, S, lies, dt, v.going), A = v.at, k = m.k || 1, C = FLAME.core;
    if (F.spit === 'in') Object.assign(A, { x: m.x, y: m.y, z: m.z, yaw: m.yaw }); // (it is there at once: nothing slides across)
    // where it hangs: upright whatever threw it (a flame does not tumble), over its place
    v.root.position.set(A.x, A.y + (m.lift || 0), A.z);
    v.root.rotation.set(0, A.yaw, 0, 'YXZ');
    v.lean.visible = F.seen;
    // its body: scaled and tipped about its core
    const h = C * k * F.sy, sin = Math.sin(F.tilt), cos = Math.cos(F.tilt);
    v.lean.rotation.set(F.tilt, 0, 0);
    v.lean.scale.set(k * F.sx, k * F.sy, k * F.sz);
    v.lean.position.set(0, ((S.float || 0) + F.dy + C) * k - h * cos, F.dz * k - h * sin);
    for (const M of this.paints) {
      const U = M.userData.flame;
      U.wispA.value.set(F.phase, this.seed, F.sway, F.lick);
      U.wispB.value.set(F.pull, F.glow, F.burn, F.hot);
      U.wispC.value.x = F.lean;
    }
    if (this.parts.length) this.plain(v, F);

    // its light and its sparks, in the world: its core's place, its way
    const E = pools.get(v.scene);
    if (!E) return;
    const fx = Math.sin(A.yaw), fz = Math.cos(A.yaw), cy = v.root.position.y + ((S.float || 0) + F.dy + C) * k, cx = A.x + fx * F.dz * k, cz = A.z + fz * F.dz * k;
    if (F.seen) E.light(cx, cy, cz, FLAME.halo * k * (0.6 + 0.4 * F.sx) * (1 + 0.25 * F.hot), this.tint.halo, FLAME.haloBy * Math.min(2.2, F.glow) * (1 - F.burn));
    const R = n => luck(this.seed, this.count * 7 + n), mix = (a, n) => a[0] + (a[1] - a[0]) * R(n);
    const one = (x, y, z, P, hot) => {
      // a way of its own: about its way forward (or back), or any way
      const a = R(1) * Math.PI * 2, b = Math.acos(1 - 2 * R(2)), sx = Math.sin(b) * Math.cos(a), sy = Math.cos(b), sz = Math.sin(b) * Math.sin(a), sp = mix(P.v, 3);
      const dx = fx * P.way * (1 - P.spread) + sx * P.spread, dz = fz * P.way * (1 - P.spread) + sz * P.spread, dy = sy * P.spread + (P.way ? 0.15 : 0);
      E.spark(x + sx * 0.2 * k, y + sy * 0.25 * k, z + sz * 0.2 * k, dx * sp, dy * sp, dz * sp, mix(P.life, 4), FLAME.ember * k * (0.7 + 0.8 * R(5)), R(6) < hot ? this.tint.hot : this.tint.ember);
      this.count++;
    };
    if (F.spit) {
      for (let i = 0; i < F.sparks; i++) one(cx, cy, cz, SPIT[F.spit], F.spit === 'burst' ? 0.5 : 0.3);
      if (F.from) for (let i = 0; i < 10; i++) one(F.from.x, F.from.y + ((S.float || 0) + C) * k, F.from.z, SPIT.out, 0.2); // (and where its blink left from)
    }
    // (shed by the second: rising from it at rest, left behind it as it streams)
    for (this.owed += F.shed * dt; this.owed >= 1; this.owed--) {
      const a = R(1) * Math.PI * 2, r = R(2) * 0.28 * k, back = F.stream * (2 + 3 * R(3));
      E.spark(cx + Math.cos(a) * r, cy + (R(4) - 0.4) * 0.5 * k, cz + Math.sin(a) * r, -fx * back + Math.cos(a) * 0.3, 0.5 + R(5) * 0.8, -fz * back + Math.sin(a) * 0.3, 0.4 + R(6) * 0.5, FLAME.ember * k * (0.6 + 0.6 * R(7)), R(8) < 0.2 + 0.3 * F.stream ? this.tint.hot : this.tint.ember);
      this.count++;
    }
  }

  // its plain shapes (monster-models.js wisp: a white core, its colour, a haze, a tail under it, sparks circling): the
  // core beats with its light, the haze breathes, the tail waves and is swept back, what is burnt away shrinks
  plain(v, F) {
    const [core, body, haze, tail] = this.parts, left = 1 - F.burn, beat = 1 + 0.12 * Math.sin(F.phase * 6);
    if (core) core.o.scale.copy(core.s).multiplyScalar(left * beat * (0.75 + 0.25 * F.glow) * (1 + 0.6 * F.hot));
    if (body) body.o.scale.copy(body.s).multiplyScalar(left * (1 - 0.25 * F.pull));
    if (haze) haze.o.scale.copy(haze.s).multiplyScalar(left * (1 - 0.4 * F.pull) * (0.9 + 0.12 * F.glow) * (1 + 0.1 * Math.sin(F.phase * 3.1)));
    if (tail) {
      tail.o.scale.set(tail.s.x * left, tail.s.y * left * (1 + F.lick * 3 * Math.abs(Math.sin(F.phase * 2.3))), tail.s.z * left);
      tail.o.rotation.set(Math.PI + Math.sin(F.phase * 2.9) * F.sway * 8 - F.lean * 2, 0, Math.sin(F.phase * 2.1 + 1) * F.sway * 8);
    }
    if (v.spin) (v.spin.rotation.y = F.phase * 2.4), v.spin.scale.setScalar(left * (1 - 0.5 * F.pull));
  }
}
