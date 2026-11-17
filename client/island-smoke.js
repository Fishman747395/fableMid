// The smoke and the fires of the zone's kits (the Sim's: the things of W.kits.list that are `lit`): a hearth's smoke
// over a chimney, a camp's fire with its smoke, the fire's warm flicker on the ground by night. It decides nothing:
// which hearth smokes and where a fire burns is the Sim's.
// No lamp (a real light makes every shader of the world dearer) and no picture: three things of the scene for the
// whole island, each one draw call, their shaders built with the game.
//   smoke    a few puffs a source, each a square that faces the camera; the SHADER moves a puff by the page's time
//            (it rises from its source, widens, drifts with the wind and thins out, then begins again at its own
//            beat): nothing is stepped on the page, and nothing is sent to the video card after the first frame.
//            Laid over the picture in a middle tone (light added to a bright sky is not seen)
//   flames   a few tongues a fire, upright squares turned to the camera, their shape drawn by the shader (a noise
//            that climbs), in their own bright colours
//   glow     under a fire a warm patch on the ground, laid as the ground lies there, by night only, flickering
// Past SMOKE.far m of the camera a puff is not drawn (thinned out before it: no pop).
import * as THREE from 'three';
import { HOUSES } from '../shared/config/kits.js';

// (the picture's own numbers, not the game's)
// hearth, camp: a source's puffs: n: how many; life: s a puff lives [least, most]; rise: m it rises in that;
// size: m wide when it leaves and when it is gone; drift: m the wind carries it by its end; thick: how dense;
// tone: its colour by day (light as it is counted: a hearth's is pale, a camp's fire burns damp wood);
// night: its colour times this in the dead of night; wind: the way the wind blows (x, z), a unit;
// far: m: from 0.75 of this a puff thins out, past it there is none; flame: a fire's tongues: n, m wide and tall;
// glow: the patch on the ground: m its reach, its colour, how strong at most, m over the land
export const SMOKE = {
  hearth: { n: 7, life: [8, 11], rise: 9, size: [0.6, 3.4], drift: 4, thick: 0.72, tone: 0.92 },
  camp: { n: 10, life: [7, 10], rise: 17, size: [1.0, 6.0], drift: 7, thick: 0.85, tone: 0.4 },
  night: 0.22, wind: [0.93, 0.37], far: 620,
  flame: { n: 5, w: 0.8, h: 1.55 },
  glow: { r: 5.5, c: 0xff7a2a, most: 0.55, lift: 0.14 },
};
const f = v => (Number.isInteger(v) ? v.toFixed(1) : String(v));
const NOISE = `
float sHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float sNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(sHash(i), sHash(i + vec2(1.0, 0.0)), u.x), mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
`;
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
// a puff: src: its source; own: its beat (0..1), its size, its kind (0 a hearth, 1 a camp), its own number
const PUFF_VERT = `
attribute vec3 src;
attribute vec4 own;
uniform float uTime, uFar;
varying vec2 vUv;
varying vec4 vPuff; // its age 0..1, its own number, how thick, its tone
void main() {
  float camp = own.z;
  float life = mix(mix(${f(SMOKE.hearth.life[0])}, ${f(SMOKE.hearth.life[1])}, own.w), mix(${f(SMOKE.camp.life[0])}, ${f(SMOKE.camp.life[1])}, own.w), camp);
  float age = fract(uTime / life + own.x), rise = mix(${f(SMOKE.hearth.rise)}, ${f(SMOKE.camp.rise)}, camp) * own.y;
  vec3 p = src + vec3(0.0, age * rise * (1.0 - 0.22 * age), 0.0);
  p.xz += vec2(${f(SMOKE.wind[0])}, ${f(SMOKE.wind[1])}) * age * age * mix(${f(SMOKE.hearth.drift)}, ${f(SMOKE.camp.drift)}, camp) * own.y;
  p.xz += vec2(sin(uTime * 0.6 + own.w * 40.0 + age * 5.0), cos(uTime * 0.5 + own.w * 23.0 + age * 4.0)) * 0.3 * age * own.y;
  float size = mix(mix(${f(SMOKE.hearth.size[0])}, ${f(SMOKE.camp.size[0])}, camp), mix(${f(SMOKE.hearth.size[1])}, ${f(SMOKE.camp.size[1])}, camp), sqrt(age)) * own.y;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  mv.xy += position.xy * size;
  gl_Position = projectionMatrix * mv;
  vUv = uv;
  float seen = 1.0 - smoothstep(uFar * 0.75, uFar, -mv.z);
  vPuff = vec4(age, own.w, mix(${f(SMOKE.hearth.thick)}, ${f(SMOKE.camp.thick)}, camp) * seen, mix(${f(SMOKE.hearth.tone)}, ${f(SMOKE.camp.tone)}, camp));
}
`;
const PUFF_FRAG = `
uniform float uTime, uLight;
uniform vec3 uHaze;
varying vec2 vUv;
varying vec4 vPuff;
${NOISE}
void main() {
  vec2 q = vUv * 2.0 - 1.0;
  float age = vPuff.x, n = sNoise(q * 2.1 + vPuff.y * 17.0 + vec2(0.0, -age * 1.6)) * 0.62 + sNoise(q * 5.3 + vPuff.y * 31.0 + vec2(uTime * 0.05, 0.0)) * 0.38;
  float a = smoothstep(1.0, 0.2, length(q) + (n - 0.5) * 0.7);
  a *= smoothstep(0.0, 0.1, age) * (1.0 - smoothstep(0.4, 1.0, age)) * vPuff.z;
  if (a < 0.012) discard;
  // (lit from above: its top lighter than its belly; thinner and paler as it ages)
  vec3 col = vec3(vPuff.w) * (0.86 + 0.22 * q.y + 0.2 * (n - 0.5)) * mix(1.0, 1.12, age) * uLight;
  gl_FragColor = vec4(mix(col, uHaze, 0.12), a);
  ${END}
}
`;
// a tongue of flame: src: its fire; own: its beat, the fire's size, its place among the fire's tongues, its own number
const FLAME_VERT = `
attribute vec3 src;
attribute vec4 own;
uniform float uTime, uFar;
varying vec2 vUv;
varying vec3 vFlame; // its own number, its beat, how much of it is seen
void main() {
  float a = own.z * 6.2832, r = 0.2 * own.y * step(0.5, own.z * ${f(SMOKE.flame.n)});
  vec3 p = src + vec3(sin(a) * r, 0.0, cos(a) * r);
  float w = ${f(SMOKE.flame.w)} * own.y * (0.85 + 0.3 * own.w), h = ${f(SMOKE.flame.h)} * own.y * (0.8 + 0.45 * own.w) * (0.86 + 0.14 * sin(uTime * (6.0 + own.w * 5.0) + own.x * 30.0));
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  p += right * position.x * w + vec3(0.0, (position.y + 0.5) * h, 0.0);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vUv = uv;
  vFlame = vec3(own.w, own.x, 1.0 - smoothstep(uFar * 0.75, uFar, -mv.z));
}
`;
const FLAME_FRAG = `
uniform float uTime;
varying vec2 vUv;
varying vec3 vFlame;
${NOISE}
void main() {
  vec2 q = vec2(vUv.x * 2.0 - 1.0, vUv.y);
  float n = sNoise(vec2(q.x * 2.4 + vFlame.x * 9.0, q.y * 2.8 - uTime * 2.6 - vFlame.y * 7.0)), m = sNoise(vec2(q.x * 5.0 - vFlame.x * 4.0, q.y * 5.5 - uTime * 4.2));
  float wide = (1.0 - q.y) * (0.5 + 0.5 * n) + 0.04;
  float a = smoothstep(wide, wide * 0.3, abs(q.x + (m - 0.5) * 0.3 * q.y)) * smoothstep(0.0, 0.06, q.y) * (1.0 - smoothstep(0.45 + 0.5 * n, 1.0, q.y)) * vFlame.z;
  if (a < 0.02) discard;
  float core = smoothstep(0.85, 0.05, q.y + abs(q.x) * 0.9 + (m - 0.5) * 0.3);
  vec3 col = mix(vec3(1.0, 0.24, 0.03), vec3(1.0, 0.88, 0.42), core) * 1.7;
  gl_FragColor = vec4(col, a);
  ${END}
}
`;
// the fire's glow on the ground: src: the fire's place; lay: the ground's normal there (x, z) and the fire's size and number
const GLOW_VERT = `
attribute vec3 src;
attribute vec4 lay;
uniform float uTime;
varying vec2 vUv;
varying float vBeat;
void main() {
  vec3 up = normalize(vec3(lay.x, 1.0, lay.y)), ax = normalize(cross(vec3(0.0, 0.0, 1.0), up)), az = cross(ax, up);
  vec3 p = src + (ax * position.x + az * position.y) * ${f(SMOKE.glow.r * 2)} * lay.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  vUv = uv;
  vBeat = 0.78 + 0.14 * sin(uTime * 9.0 + lay.w * 50.0) + 0.08 * sin(uTime * 23.0 + lay.w * 17.0);
}
`;
const GLOW_FRAG = `
uniform float uNight;
uniform vec3 uGlow;
varying vec2 vUv;
varying float vBeat;
void main() {
  float r = length(vUv * 2.0 - 1.0), a = (1.0 - smoothstep(0.0, 1.0, r)) * (1.0 - smoothstep(0.0, 1.0, r)) * uNight * vBeat;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uGlow * a, 1.0);
  ${END}
}
`;

/** The sources of a map: [{x, y, z, s: its size, camp: a fire (else a hearth), k: 0..1 its own number}]. @param baseOf  a thing → the height it stands at (client/island-kits.js) */
export function smokeSources(W, baseOf) {
  const out = [];
  for (const p of W.kits ? W.kits.list : []) {
    if (!p.lit) continue;
    const H = HOUSES[p.kind];
    if (H && H.chimney) {
      const [cx, cy, cz] = H.chimney, c = Math.cos(p.yaw), n = Math.sin(p.yaw);
      out.push({ x: p.x + (cx * c + cz * n) * p.s, y: baseOf(p) + cy * p.s, z: p.z + (-cx * n + cz * c) * p.s, s: 0.85 + 0.3 * p.k, camp: false, k: p.k });
    } else if (p.kind === 'campfire') out.push({ x: p.x, y: W.groundAt(p.x, p.z) + 0.12, z: p.z, s: p.s, camp: true, k: p.k });
  }
  return out;
}

export class IslandSmoke {
  /** @param scene  the three.js scene @param W  the island @param baseOf  a thing → the height it stands at (client/island-kits.js baseOf) */
  constructor(scene, W, baseOf) {
    this.scene = scene;
    this.root = new THREE.Group(); // (one thing of the scene; nothing in it is culled: far-cull.js leaves it alone)
    this.root.name = 'island-smoke';
    scene.add(this.root);
    this.sources = smokeSources(W, baseOf);
    this.uniforms = {
      uTime: { value: 0 }, uFar: { value: SMOKE.far }, uLight: { value: 1 }, uNight: { value: 0 },
      uHaze: { value: new THREE.Color(0xb8c8d8) }, uGlow: { value: new THREE.Color(SMOKE.glow.c).multiplyScalar(SMOKE.glow.most) },
    };
    const fires = this.sources.filter(q => q.camp), quad = new THREE.PlaneGeometry(1, 1);
    // a number of a thing's own, 0..1, the same on every page (no Math.random: a room sees one smoke)
    const own = (q, i, salt) => (((q.k * 977 + i * 0.6180339887 + salt) % 1) + 1) % 1;
    const thing = (name, n, fill, vert, frag, more) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setIndex(quad.index);
      g.setAttribute('position', quad.attributes.position);
      g.setAttribute('uv', quad.attributes.uv);
      const src = new Float32Array(Math.max(1, n) * 3), b = new Float32Array(Math.max(1, n) * 4);
      fill(src, b);
      g.setAttribute('src', new THREE.InstancedBufferAttribute(src, 3));
      g.setAttribute(name === 'glow' ? 'lay' : 'own', new THREE.InstancedBufferAttribute(b, 4));
      g.instanceCount = Math.max(1, n); // (with no source at all one puff of no size is drawn: the shader is built with the game)
      const mat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, ...more });
      const mesh = new THREE.Mesh(g, mat);
      mesh.name = 'island-smoke-' + name;
      mesh.frustumCulled = false;
      mesh.renderOrder = 4; // (over the kits' ground and the water)
      this.root.add(mesh);
      return mesh;
    };
    let n = 0;
    for (const q of this.sources) n += (q.camp ? SMOKE.camp : SMOKE.hearth).n;
    this.puffs = thing('puffs', n, (src, b) => {
      let i = 0;
      for (const q of this.sources) {
        const N = (q.camp ? SMOKE.camp : SMOKE.hearth).n;
        for (let j = 0; j < N; j++, i++) {
          src.set([q.x, q.y + (q.camp ? 0.7 * q.s : 0), q.z], i * 3);
          b.set([(j + own(q, j, 0.13) * 0.6) / N, q.s, q.camp ? 1 : 0, own(q, j, 0.71)], i * 4);
        }
      }
    }, PUFF_VERT, PUFF_FRAG, {});
    this.flames = thing('flames', fires.length * SMOKE.flame.n, (src, b) => {
      fires.forEach((q, fi) => {
        for (let j = 0; j < SMOKE.flame.n; j++) {
          src.set([q.x, q.y, q.z], (fi * SMOKE.flame.n + j) * 3);
          b.set([own(q, j, 0.37), q.s, j / SMOKE.flame.n, own(q, j, 0.59)], (fi * SMOKE.flame.n + j) * 4);
        }
      });
    }, FLAME_VERT, FLAME_FRAG, { side: THREE.DoubleSide });
    this.glow = thing('glow', fires.length, (src, b) => {
      fires.forEach((q, fi) => {
        const sl = W.slopeAt(q.x, q.z);
        src.set([q.x, q.y - 0.12 + SMOKE.glow.lift, q.z], fi * 3);
        b.set([-sl.sx, -sl.sz, q.s, q.k], fi * 4);
      });
    }, GLOW_VERT, GLOW_FRAG, { blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  }

  /**
   * Once a frame. @param {number} t  the page's time, s @param {number} night  0 by day .. 1 deep in the night
   */
  update(t, night = 0) {
    const U = this.uniforms, fog = this.scene.fog;
    U.uTime.value = t;
    U.uNight.value = night;
    U.uLight.value = 1 - (1 - SMOKE.night) * night;
    if (fog) {
      U.uFar.value = Math.min(SMOKE.far, fog.far * 0.9);
      U.uHaze.value.copy(fog.color);
    }
  }
}
