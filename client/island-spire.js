// МИД's spire: the fallen city's tower on the middle of its peak, where the game's last boss sits. The peak lies
// under the rim's crest (nothing of the crater is seen from outside); the spire alone stands over the ring of
// mountains and is seen from the far shores, ten kilometres off and more: a dark broken tower, tiers narrowing to a
// needle, a crown of horns, a crystal that glows red and violet and beats slowly, the brighter the darker the hour.
// It is more than 2 km tall over a foot of 340 m: its upper tiers narrow slowly, or from the zone it is a thread.
// Where it stands and how tall it is are the map's (shared/config/island.js ISLE.spire: its foot is a wall of the
// Sim); everything here is the picture's own.
//   one shape of flat faces, coloured by its points, no picture; its glow is in its own colours (no light of the scene)
//   its own haze: its foot lies in the scene's haze as the land round it does, what is higher only in a thin one, of
//   the far mountains' colour and as they have it thinner the higher it is (island-haze.js HAZE): dark against them
//   further than the camera sees (client/island.js SEEN: 21 km; the start is 15.7 km off) it is drawn at the far end of the depth,
//   in front of the sky and behind every mountain
// Built with the game and always drawn (never culled: far-cull.js and first-sight.js leave such things alone), so its
// two shaders are built in the first frame.
import * as THREE from 'three';
import { ISLE } from '../shared/config/island.js';
import { HAZE, hazeFar } from './island-haze.js';

// sides: of every tier; sink: m under the peak's top its foot goes (the top is not quite level);
// tiers: [from, to: shares of its height (0 the foot, 1 the top); its radius there and there: shares of ISLE.spire.r;
//   broken: how much of its height its top's edge is broken down by, at most; turn: radians it is turned by];
// bite: [the tier, its side, how many sides wide, the share of the tier's height torn out]: its broken flanks;
// crown: from, to, the radius below and above: it flares; horns: [the bearing (share of a turn), its tip's height,
//   its tip's radius, its foot's half-width (share of r)]: uneven, as what is left of a crown;
// needle: from, to, its radius, how far its tip leans (share of r), towards which bearing;
// fins: the buttresses: [bearing, how high it reaches]; finOut, finIn: its foot's outer and inner radius; finW: half its width, m;
// cracks: glowing seams down the upper tiers: [the tier, its side, from, to (shares of the tier), the colour's number];
// crystal: at this height, so high and so wide (shares): the heart of the glow, round the needle;
// halo: m: the glow's radius round the crystal; lift: m towards the camera it is drawn (over the tower's own faces)
export const SPIRE = {
  sides: 12, sink: 14,
  tiers: [
    [0, 0.06, 1, 0.9, 0.3, 0],
    [0.06, 0.24, 0.86, 0.74, 0.14, 0.13],
    [0.24, 0.44, 0.7, 0.59, 0.16, 0.26],
    [0.44, 0.62, 0.56, 0.47, 0.12, 0.08],
    [0.62, 0.765, 0.46, 0.39, 0, 0.21],
  ],
  bite: [[1, 2, 3, 0.55], [2, 8, 2, 0.6], [3, 5, 2, 0.45]],
  crown: [0.765, 0.805, 0.4, 0.88],
  horns: [[0.02, 0.935, 0.98, 0.18], [0.2, 0.875, 0.93, 0.16], [0.37, 0.91, 0.99, 0.17], [0.55, 0.85, 0.9, 0.15], [0.71, 0.92, 0.97, 0.18], [0.87, 0.865, 0.92, 0.14]],
  needle: [0.79, 1, 0.33, 0.07, 0.3],
  fins: [[0.06, 0.4], [0.31, 0.33], [0.56, 0.42], [0.8, 0.29]], finOut: 0.99, finIn: 0.45, finW: 11,
  cracks: [[4, 0, 0.1, 0.95, 0], [4, 4, 0.2, 0.9, 1], [4, 8, 0.05, 0.85, 0], [3, 2, 0.3, 0.95, 1], [3, 7, 0.15, 0.8, 0], [3, 10, 0.4, 0.9, 1], [2, 5, 0.5, 0.95, 0], [2, 11, 0.45, 0.9, 1], [1, 3, 0.6, 0.9, 0]],
  crystal: [0.845, 0.05, 0.27],
  halo: 420, lift: 160,
};
// The colours. stone: at its foot, at its top; ledge: the tiers' tops; glow: the seams' and the crystal's two colours;
// day, night: how bright the glow is at noon and deep in the night; beat: its pulse: so many radians a second, and
// the share of its light that beats; low: under the first height m (over the sea) it lies in the scene's haze
// whole, over the second not at all; thin: its own haze: from, to m, and how thick at most; far: the share of the
// camera's reach past which it is drawn at that depth
const LOOK = {
  stone: [0x4c465c, 0x6a5f80], ledge: 0x8a80a0, glow: [0xff2a3c, 0x9a3cff],
  day: 0.5, night: 1.5, beat: [0.9, 0.3], low: [300, 520], thin: [1500, 12000, 0.4], far: 0.94,
};

// (the picture's own luck: where a tier's edge is broken. The same tower on every page)
function luck(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// The spire's shape: flat triangles, each turned to look away from the tower's inside.
function shape(S, foot) {
  const P = SPIRE, R = S.r, H = S.top - foot, pos = [], col = [], glo = [], rnd = luck(1600);
  const c0 = new THREE.Color(LOOK.stone[0]), c1 = new THREE.Color(LOOK.stone[1]), ledge = new THREE.Color(LOOK.ledge), black = new THREE.Color(0), c = new THREE.Color();
  const glows = LOOK.glow.map(h => new THREE.Color(h)), none = [0, 0, 0];
  const at = (u, r, a, lean = 0, to = 0) => [S.x + Math.sin(a) * r * R + Math.sin(to) * lean * R, foot + u * H, S.z + Math.cos(a) * r * R + Math.cos(to) * lean * R];
  // a triangle a, b, c; `inside`: a point it must look away from; its colour, or its glow
  const tri = (a, b, d, inside, colour, glow = none) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const out = nx * (a[0] - inside[0]) + ny * (a[1] - inside[1]) + nz * (a[2] - inside[2]) >= 0;
    for (const p of out ? [a, b, d] : [a, d, b]) pos.push(p[0], p[1], p[2]), col.push(colour.r, colour.g, colour.b), glo.push(glow[0], glow[1], glow[2]);
  };
  const quad = (a, b, d, e, inside, colour, glow) => (tri(a, b, d, inside, colour, glow), tri(a, d, e, inside, colour, glow));
  const stone = u => c.copy(c0).lerp(c1, u).multiplyScalar(0.85 + 0.3 * rnd()).clone();
  const axis = u => [S.x, foot + u * H, S.z];

  // the tiers: a ring below, a ring above (its edge broken), the ledge in to the next tier's foot
  const tops = [];
  P.tiers.forEach(([u0, u1, r0, r1, broken, turn], t) => {
    const n = P.sides, drop = new Array(n).fill(0).map(() => rnd() * rnd() * broken * (u1 - u0));
    for (const [tier, from, wide, share] of P.bite) if (tier === t) for (let k = 0; k <= wide; k++) drop[(from + k) % n] = (u1 - u0) * share * (k === 0 || k === wide ? 0.55 : 1);
    const next = P.tiers[t + 1], rin = (next ? next[2] : P.crown[2]) * 0.98, mid = axis((u0 + u1) / 2);
    const lo = [], hi = [], inn = [];
    for (let k = 0; k < n; k++) {
      const a = turn + (k / n) * Math.PI * 2;
      lo.push(at(t ? u0 - 0.004 : -SPIRE.sink / H, r0, a)), hi.push(at(u1 - drop[k], r1, a)), inn.push(at(u1, rin, a));
    }
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n;
      quad(lo[k], lo[j], hi[j], hi[k], mid, stone((u0 + u1) / 2));
      quad(hi[k], hi[j], inn[j], inn[k], axis(u0), c.copy(ledge).multiplyScalar(0.8 + 0.4 * rnd()).clone());
    }
    tops.push({ lo, hi });
  });

  // the buttresses: thin blades from the ground up the lower tiers, their tips broken off at different heights
  for (const [turn, up] of P.fins) {
    const a = turn * Math.PI * 2, w = P.finW / R, side = a + Math.PI / 2, mid = at(up * 0.3, (P.finOut + P.finIn) / 2, a);
    const p = (u, r, s, wide) => { const q = at(u, r, a); return [q[0] + Math.sin(side) * s * wide * R, q[1], q[2] + Math.cos(side) * s * wide * R]; };
    const A = [p(-SPIRE.sink / H, P.finOut, -1, w), p(-SPIRE.sink / H, P.finOut, 1, w)], B = [p(up, P.finIn, -1, w * 0.35), p(up, P.finIn, 1, w * 0.35)];
    const C = [p(-SPIRE.sink / H, P.finIn * 0.6, -1, w), p(-SPIRE.sink / H, P.finIn * 0.6, 1, w)], D = [p(up * 0.92, P.finIn * 0.6, -1, w * 0.35), p(up * 0.92, P.finIn * 0.6, 1, w * 0.35)];
    quad(A[0], A[1], B[1], B[0], mid, stone(0.1));
    quad(A[0], B[0], D[0], C[0], mid, stone(0.1));
    quad(A[1], B[1], D[1], C[1], mid, stone(0.1));
    quad(B[0], B[1], D[1], D[0], mid, c.copy(ledge).clone());
  }

  // the crown: it flares out over the last tier; on its rim the horns, what is left of them
  const [k0, k1, kr0, kr1] = P.crown, n = P.sides, under = [], rim = [];
  for (let k = 0; k < n; k++) {
    const a = 0.1 + (k / n) * Math.PI * 2;
    under.push(at(k0, kr0, a)), rim.push(at(k1 + (k % 2 ? 0.006 : 0), kr1 * (k % 2 ? 1 : 0.9), a));
  }
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    quad(under[k], under[j], rim[j], rim[k], axis(k1 + 0.05), stone(0.8)); // (seen from below)
    tri(rim[k], rim[j], axis(k1 - 0.012), axis(k0), c.copy(ledge).multiplyScalar(0.7 + 0.3 * rnd()).clone()); // (its floor, a shallow bowl)
  }
  for (const [turn, tipU, tipR, half] of P.horns) {
    const a = turn * Math.PI * 2, b = half / (kr1 * 0.9), tip = at(tipU, tipR, a + 0.04), base = [at(k1 - 0.01, kr1 * 0.97, a - b), at(k1 - 0.01, kr1 * 0.97, a + b), at(k1 - 0.01, kr1 * 0.62, a)];
    const mid = [(base[0][0] + base[1][0] + base[2][0] + tip[0]) / 4, (base[0][1] * 3 + tip[1]) / 4, (base[0][2] + base[1][2] + base[2][2] + tip[2]) / 4];
    for (let k = 0; k < 3; k++) tri(base[k], base[(k + 1) % 3], tip, mid, stone(0.9));
  }

  // the needle: six-sided, leaning a little, through the crystal
  const [n0, n1, nr, lean, to] = P.needle, six = 6, foot6 = [], tipN = at(n1, 0, 0, lean, to * Math.PI * 2);
  for (let k = 0; k < six; k++) foot6.push(at(n0, nr, (k / six) * Math.PI * 2));
  for (let k = 0; k < six; k++) tri(foot6[k], foot6[(k + 1) % six], tipN, axis(n0 + 0.02), stone(1));

  // the crystal round the needle: two pyramids foot to foot, all glow
  const [cu, ch, cr] = P.crystal, ring = [], up = at(cu + ch, 0, 0, lean * 0.3, to * Math.PI * 2), down = at(cu - ch, 0, 0, lean * 0.2, to * Math.PI * 2), heart = axis(cu);
  for (let k = 0; k < six; k++) ring.push(at(cu, cr, 0.5 + (k / six) * Math.PI * 2));
  for (let k = 0; k < six; k++) {
    const g = glows[k % 2], glow = [g.r, g.g, g.b];
    tri(ring[k], ring[(k + 1) % six], up, heart, black, glow);
    tri(ring[k], ring[(k + 1) % six], down, heart, black, glow);
  }

  // the seams: a narrow strip of glow down a side of a tier, a hand off its face
  for (const [t, side, from, to2, which] of P.cracks) {
    const { lo, hi } = tops[t], j = (side + 1) % P.sides, g = glows[which], glow = [g.r * 0.8, g.g * 0.8, g.b * 0.8];
    const on = (v, w) => { // a point of the face: v up it, w across it; pushed out of it
      const a = lo[side].map((q, i) => q + (lo[j][i] - q) * w), b = hi[side].map((q, i) => q + (hi[j][i] - q) * w), p = a.map((q, i) => q + (b[i] - q) * v);
      const out = Math.hypot(p[0] - S.x, p[2] - S.z) || 1;
      return [p[0] + ((p[0] - S.x) / out) * 2.5, p[1], p[2] + ((p[2] - S.z) / out) * 2.5];
    };
    const steps = 3;
    for (let k = 0; k < steps; k++) {
      const v0 = from + ((to2 - from) * k) / steps, v1 = from + ((to2 - from) * (k + 1)) / steps, w0 = 0.42 + 0.14 * rnd(), w1 = 0.42 + 0.14 * rnd(), wide = 0.05 + 0.05 * rnd();
      quad(on(v0, w0 - wide), on(v0, w0 + wide), on(v1, w1 + wide * 0.6), on(v1, w1 - wide * 0.6), axis(0.5), black, glow);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(glo), 3));
  g.computeVertexNormals(); // (no index: every triangle's own, flat)
  g.computeBoundingSphere();
  return { g, heart: new THREE.Vector3(heart[0], heart[1], heart[2]) };
}

// what is further than the camera sees is drawn at the far end of its depth (the camera's reach is read from its
// own matrix: far = m[3][2] / (m[2][2] + 1))
const KEEP = `{
  float spireFar = ${LOOK.far.toFixed(2)} * projectionMatrix[3][2] / (projectionMatrix[2][2] + 1.0);
  if (gl_Position.w > spireFar) gl_Position.z = gl_Position.w * (projectionMatrix[3][2] - projectionMatrix[2][2] * spireFar) / spireFar;
}`;

/**
 * МИД's spire on the stage.
 * @param scene @param W  the island (shared/island.js buildIsland)
 * @returns {{group: import('three').Group, tower: import('three').Mesh, halo: import('three').Mesh, glow: {value: number}, update: (t: number, night: number) => void}}
 *   update: every frame, with the page's time, s, and the night (0 by day .. 1 deep in the night)
 */
export function buildSpire(scene, W) {
  const S = ISLE.spire, f = v => v.toFixed(1);
  const { g, heart } = shape(S, W.heightAt(S.x, S.z));
  const glow = { value: LOOK.day };
  // (`transparent`, though nothing is seen through it: so it is drawn after the painted look's clouds, cards of the
  // sky that stand nearer than it and write no depth, and stands over them; a mountain before it still hides it)
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uGlow = glow;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 glow;\nvarying vec3 vGlow;\nvarying float vSpireY;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>\nvGlow = glow;\nvSpireY = (modelMatrix * vec4(transformed, 1.0)).y;\n${KEEP}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlow;\nvarying float vSpireY;\nuniform float uGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow * uGlow;')
      // its own haze: its foot in the scene's, as the land round it; what is higher in a thin one
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
  float spireLow = 1.0 - smoothstep(${f(LOOK.low[0])}, ${f(LOOK.low[1])}, vSpireY);
  float spireThin = smoothstep(${f(LOOK.thin[0])}, ${f(LOOK.thin[1])}, vFogDepth) * ${LOOK.thin[2].toFixed(2)} * (1.0 - ${HAZE.high[2].toFixed(2)} * smoothstep(${f(HAZE.high[0])}, ${f(HAZE.high[1])}, vSpireY));
  gl_FragColor.rgb = mix(mix(gl_FragColor.rgb, ${hazeFar}, spireThin), fogColor, smoothstep(fogNear, fogFar, vFogDepth) * spireLow);
#endif`);
  };
  mat.customProgramCacheKey = () => 'island-spire';
  const tower = new THREE.Mesh(g, mat);
  tower.frustumCulled = false; // (always drawn: it is seen from everywhere, and its shader is built in the first frame)

  // the glow round the crystal: a square turned to the camera, added to the picture (it is for the dusk and the
  // night: by day its light is lost in the sky, and it is all but out)
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { uGlow: glow, uSize: { value: SPIRE.halo }, uA: { value: new THREE.Color(LOOK.glow[0]) }, uB: { value: new THREE.Color(LOOK.glow[1]) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: `uniform float uSize;
varying vec2 vAt;
void main() {
  vAt = position.xy;
  vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  c.xy += position.xy * uSize;
  c.z += ${f(SPIRE.lift)};
  gl_Position = projectionMatrix * c;
  ${KEEP}
}`,
      fragmentShader: `uniform float uGlow;
uniform vec3 uA, uB;
varying vec2 vAt;
void main() {
  float d = length(vAt), a = pow(max(0.0, 1.0 - d), 2.0);
  gl_FragColor = vec4(mix(uB, uA, a) * a * max(0.0, uGlow - ${LOOK.day.toFixed(2)}) * 1.2, 1.0);
}`,
    }),
  );
  halo.position.copy(heart);
  halo.frustumCulled = false;
  halo.renderOrder = 3; // (after the sky's dome)

  const group = new THREE.Group();
  group.name = 'island-spire';
  group.add(tower, halo);
  scene.add(group);
  return {
    group, tower, halo, glow,
    update(t, night) {
      const [speed, share] = LOOK.beat;
      glow.value = (LOOK.day + (LOOK.night - LOOK.day) * night) * (1 - share * (0.5 + 0.5 * Math.sin(t * speed)));
    },
  };
}
