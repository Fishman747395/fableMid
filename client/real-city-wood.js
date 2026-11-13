// The woods of a real city (its parks: client/real-city-scene.js plants them) as one walks in them: the look of an autumn wood —
// crowns that are leaves, not balls (the shader cuts holes in each ball and paints it in strokes: the sky shows through, and no two
// are alike), and leaves coming down round whoever walks under them.
import * as THREE from 'three';
import { flat } from './real-city-tex.js';

const NOISE = `
float cHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float cNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(cHash(i), cHash(i + vec2(1.0, 0.0)), u.x), mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), u.x), u.y);
}`;

// A crown: an instanced ball (each tree's colour is its own). HOLES: the share of it cut away, in patches about a metre across.
// Once the picture of leaves has come (client/real-city-tex.js) each flat face of the ball wears it — laid along the face, by
// the place in the world, so no two faces and no two trees show the same leaves — in the tree's own colour.
const HOLES = 0.26;
export function crownMaterial() {
  const leaf = flat('crown-autumn');
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uLeaf: leaf.tex, uLeafOn: leaf.on, uLeafMean: leaf.mean, uLeafM: leaf.metres });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 cWP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
  cWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  cWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 cWP;\nuniform sampler2D uLeaf;\nuniform float uLeafOn, uLeafM;\nuniform vec3 uLeafMean;' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  // (three flat slices of noise through the place stand in for noise in space)
  float n = 0.5 * cNoise(cWP.xz * 1.6 + cWP.y * 1.1) + 0.3 * cNoise(cWP.xy * 2.9 + cWP.z * 1.7) + 0.2 * cNoise(cWP.zy * 5.3 + cWP.x * 2.3);
  if (n < ${HOLES.toFixed(2)} + 0.12) discard;
  // strokes of lighter and darker leaves, a few caught by the sun
  float stroke = cNoise(cWP.xz * 3.1 + cWP.y * 4.7);
  if (uLeafOn > 0.5) {
    // (the face's own direction, from how the place changes over the screen: the picture lies in the plane the face faces most)
    vec3 fn = abs(normalize(cross(dFdx(cWP), dFdy(cWP))));
    vec2 q = fn.y > fn.x && fn.y > fn.z ? cWP.xz : (fn.x > fn.z ? cWP.zy : cWP.xy);
    diffuseColor.rgb *= texture2D(uLeaf, q / uLeafM).rgb / max(uLeafMean, vec3(0.05)) * (0.8 + 0.4 * stroke);
  } else diffuseColor.rgb *= 0.62 + 0.7 * stroke;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.3, 1.18, 0.75) + 0.03, step(0.72, n));
}`);
  };
  m.customProgramCacheKey = () => 'realcrown2';
  return m;
}

// A trunk: an instanced cylinder (each tree's bark colour is its own). Once the pictures have come it wears bark — twice round
// the trunk, up it by the metre — in its own colour: a linden's furrows, or on a pale trunk (a birch: TREES.birchBark in
// client/real-city-scene.js) a birch's white with its black marks. PALE: a trunk's colour is a birch's above this lightness (of 1).
const PALE = 0.4;
export function barkMaterial() {
  const bark = flat('bark-linden'), birch = flat('bark-birch');
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uBark: bark.tex, uBarkOn: bark.on, uBarkMean: bark.mean, uBarkM: bark.metres, uBirch: birch.tex, uBirchOn: birch.on, uBirchMean: birch.mean });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 bUv;')
      .replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
  bUv = vec2(uv.x * 2.0, (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y);
#else
  bUv = vec2(uv.x * 2.0, (modelMatrix * vec4(transformed, 1.0)).y);
#endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 bUv;\nuniform sampler2D uBark, uBirch;\nuniform float uBarkOn, uBirchOn, uBarkM;\nuniform vec3 uBarkMean, uBirchMean;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  // (both read, one kept: which is the trunk's own, a whole trunk the same)
  vec2 q = vec2(bUv.x, bUv.y / uBarkM);
  vec3 furrows = texture2D(uBark, q).rgb / max(uBarkMean, vec3(0.05)), marks = texture2D(uBirch, q).rgb / max(uBirchMean, vec3(0.05));
  bool pale = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)) > ${PALE.toFixed(2)};
  if (pale && uBirchOn > 0.5) diffuseColor.rgb *= marks;
  else if (!pale && uBarkOn > 0.5) diffuseColor.rgb *= furrows;
}`);
  };
  m.customProgramCacheKey = () => 'realbark1';
  return m;
}

// The falling leaves: LEAVES.n of them in a box LEAVES.box m round the camera (x, y, z), always — a leaf that leaves the box on one
// side comes in on the other, so nothing is moved from frame to frame: the shader places each by the clock. fall, sway: m/s, m;
// size: a leaf's, in pixels at 1 m; they are there (on: 0…1) only in a wood.
export const LEAVES = { n: 260, box: [44, 20, 44], fall: 1.1, sway: 1.3, wind: 0.4, size: 150 };
export function fallingLeaves() {
  const seed = new Float32Array(LEAVES.n * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LEAVES.n * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
  const uni = { uTime: { value: 0 }, uOn: { value: 0 }, uBox: { value: new THREE.Vector3(...LEAVES.box) } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: uni,
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute vec3 aSeed;
uniform float uTime, uOn;
uniform vec3 uBox;
varying float vA, vTint, vSpin;
void main() {
  vec3 p = aSeed * uBox;
  p.y -= uTime * ${LEAVES.fall.toFixed(2)} * (0.7 + 0.6 * aSeed.x);
  p.x += sin(uTime * (0.6 + aSeed.y) + aSeed.z * 40.0) * ${LEAVES.sway.toFixed(2)} + uTime * ${LEAVES.wind.toFixed(2)};
  p.z += cos(uTime * (0.45 + aSeed.x) + aSeed.y * 40.0) * ${LEAVES.sway.toFixed(2)};
  p = mod(p - cameraPosition, uBox) - 0.5 * uBox + cameraPosition;
  p.y += 0.3 * uBox.y; // (more of the box over the eye than under it)
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(${LEAVES.size.toFixed(1)} / -mv.z, 1.0, 26.0);
  vA = uOn * (1.0 - smoothstep(0.3 * uBox.x, 0.5 * uBox.x, length(p.xz - cameraPosition.xz)));
  vTint = aSeed.z;
  vSpin = uTime * (1.0 + 2.0 * aSeed.y) + aSeed.x * 6.28;
}`,
    // (a leaf: a pointed oval, turning as it falls)
    fragmentShader: `varying float vA, vTint, vSpin;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float c = cos(vSpin), s = sin(vSpin);
  q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  if (q.x * q.x * 3.2 + q.y * q.y * 11.0 * (0.4 + abs(cos(vSpin * 0.7))) > 0.2 || vA < 0.02) discard;
  vec3 col = mix(vec3(0.93, 0.68, 0.14), mix(vec3(0.82, 0.38, 0.08), vec3(0.72, 0.16, 0.06), step(0.8, vTint)), step(0.45, vTint));
  gl_FragColor = vec4(col * (0.75 + 0.5 * abs(c)), vA);
}`,
  }));
  points.frustumCulled = false; // (it has no place: it is wherever the camera is)
  return {
    points,
    // on: is the camera in a wood (it fades in and out over a second or two)
    update(on, dt) {
      uni.uTime.value = performance.now() / 1000;
      uni.uOn.value += (Math.min(1, Math.max(0, on ? 1 : 0)) - uni.uOn.value) * Math.min(1, dt * 1.5);
      points.visible = uni.uOn.value > 0.02;
    },
    dispose() {
      geo.dispose();
      points.material.dispose();
    },
  };
}
