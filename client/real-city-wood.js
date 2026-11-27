// The woods of a real city (its parks: their trees are the map's, shared/world/real-city-trees.js, drawn by client/trees.js) as
// one walks in them: leaves coming down round whoever walks under them.
import * as THREE from 'three';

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
