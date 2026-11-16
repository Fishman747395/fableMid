// What lies on the ground of a real city (client/real-city-scene.js), by layer: one flat colour a layer read as paper — here each
// gets the grain of what it is, painted by the shader from the place in the world (metres), so it costs no texture and no seam
// shows between two tiles:
//   0 the bare ground (yards, the land round the square): blotches and grit
//   1 the green: grass in two tones; in autumn the fallen leaves lie on it in drifts
//   2 the water: slow dark and pale patches, smooth (the sun glints on it)
//   3 the footways and 4 the pavements: paving stones, each a shade its own, the joints between them
//   5 the rails, 7 the painted lines: as they are
//   6 the asphalt: grain, and paler worn patches
// Up close only: where a paving stone is thinner than a pixel the layer is its own even colour again (no shimmer far off).
// That is the look with no pictures. With them (GROUND_PICS below) a layer wears a picture drawn for it instead.
import * as THREE from 'three';
import { flat, NO_FLAT } from './real-city-tex.js';
import { painted, waterShader } from './paint.js';

// autumn: 0 a green summer … 1 the leaves down (the parks are an autumn wood: TREES in client/real-city-scene.js)
export const groundUniforms = { uAutumn: { value: 1 } };

// The pictures the ground wears (client/real-city-tex.js), by layer; once one has come it replaces the layer's painted grain,
// laid by the place in the city. OWN: 0…1 — how far a picture keeps its own colours rather than give only its grain to the
// layer's tone (a lawn under fallen leaves is the leaves' colours; paving is the layer's grey)
export const GROUND_PICS = { 0: 'ground-yard', 1: 'ground-lawn', 3: 'ground-paving', 4: 'ground-paving', 6: 'ground-asphalt' };
const OWN = { 'ground-yard': 0.5, 'ground-lawn': 0.6, 'ground-setts': 0.25 };

const HEAD = `
uniform float uAutumn, uPicOn, uPicM, uPicOwn;
uniform sampler2D uPic;
uniform vec3 uPicMean;
varying vec3 gWP;
varying vec2 gLP;
float gHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float gNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), u.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
`;
// (p: the place, m; near: 1 close … 0 where a metre is under a pixel and a half)
const PRE = `
vec2 p = gWP.xz;
float gE = max(fwidth(p.x), fwidth(p.y)), near = 1.0 - smoothstep(0.12, 0.7, gE), mid = 1.0 - smoothstep(0.6, 3.0, gE);
vec3 c = diffuseColor.rgb;
`;
// (the picture: its grain in the layer's tone, or — by uPicOwn — its own colours at the layer's brightness; over it, slow
// patches a few metres and a few tens of metres across, so that the eye does not find the picture's repeat. By the place in
// the city, not in the world: far from the world's middle a float no longer tells one px of the picture from the next)
const PIC = `
vec3 px = texture2D(uPic, gLP / uPicM).rgb;
vec3 lum = vec3(0.3, 0.5, 0.2);
c = mix(c * px / max(uPicMean, vec3(0.05)), px * dot(c, lum) / max(dot(uPicMean, lum), 0.05), uPicOwn);
c *= (0.94 + 0.12 * mix(0.5, gNoise(p * 0.3), mid)) * (0.93 + 0.14 * gNoise(p * 0.045 + 7.0));`;
const BODY = {
  0: `c *= 0.9 + 0.2 * mix(0.5, gNoise(p * 0.18), mid) + 0.08 * mix(0.0, gNoise(p * 3.1) - 0.5, near);`,
  1: `float tone = gNoise(p * 0.21), blade = gNoise(p * 4.3);
      c *= mix(1.0, 0.82 + 0.3 * tone, mid) * (1.0 + 0.14 * mix(0.0, blade - 0.5, near));
      // the fallen leaves: drifts of gold and rust over the grass, thicker in some places
      float drift = smoothstep(0.32, 0.78, gNoise(p * 0.09 + 3.0) * 0.6 + gNoise(p * 0.7) * 0.4);
      vec3 leaf = mix(vec3(0.82, 0.6, 0.17), vec3(0.6, 0.36, 0.11), gNoise(p * 1.9 + 9.0));
      // (up close the single leaves: bright ones, brown ones)
      leaf = mix(leaf, vec3(0.94, 0.8, 0.27), smoothstep(0.55, 0.8, gNoise(p * 8.3)) * near * 0.75);
      leaf = mix(leaf, vec3(0.36, 0.22, 0.1), smoothstep(0.62, 0.85, gNoise(p * 6.1 + 4.0)) * near * 0.6);
      c = mix(c, leaf * leaf * 1.25, uAutumn * mix(0.4, drift * 0.85 + 0.1, mid));`,
  2: `c *= 0.86 + 0.28 * gNoise(p * 0.03 + 5.0) + 0.06 * mix(0.0, gNoise(p * 0.9) - 0.5, mid);`,
  3: `vec2 q = p / 0.4, g2 = abs(fract(q) - 0.5);
      c *= mix(1.0, (0.93 + 0.14 * gHash(floor(q))) * (1.0 - 0.22 * smoothstep(0.45, 0.49, max(g2.x, g2.y))), near) * (0.95 + 0.1 * mix(0.5, gNoise(p * 0.3), mid));`,
  4: `vec2 q = p / 0.6, g2 = abs(fract(q) - 0.5);
      c *= mix(1.0, (0.93 + 0.14 * gHash(floor(q))) * (1.0 - 0.25 * smoothstep(0.46, 0.495, max(g2.x, g2.y))), near) * (0.94 + 0.12 * mix(0.5, gNoise(p * 0.3), mid));`,
  6: `c *= 0.9 + 0.12 * mix(0.5, gNoise(p * 0.12), mid) + 0.1 * mix(0.0, gNoise(p * 7.0) - 0.5, near) + 0.05 * mix(0.0, gNoise(p * 1.3) - 0.5, mid);`,
};
const ROUGH = { 2: 0.12, 6: 0.88 };

// layer: which (above); pic: the picture it wears, the layer's own unless told ('' for none: a bridge's sides are not a yard)
/** @param {number} layer @param {string} [pic] */
export function groundMaterial(layer, pic = GROUND_PICS[layer] || '') {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: ROUGH[layer] ?? 0.9,
    polygonOffset: layer > 0, polygonOffsetFactor: -2 * layer, polygonOffsetUnits: -4 * layer });
  const body = BODY[layer];
  if (!body) return m;
  const f = pic ? flat(pic) : NO_FLAT, wet = layer === 2 && !!painted();
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, groundUniforms, { uPic: f.tex, uPicOn: f.on, uPicMean: f.mean, uPicM: f.metres, uPicOwn: { value: OWN[pic] || 0 } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 gWP;\nvarying vec2 gLP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ngWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\ngLP = transformed.xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + HEAD)
      .replace('#include <color_fragment>', '#include <color_fragment>\n{' + PRE + 'if (uPicOn > 0.5) {' + PIC + '\n} else {\n' + body + '\n}\ndiffuseColor.rgb = c;\n}');
    if (wet) waterShader(sh); // (a painted look: the water mirrors the sky: client/paint.js)
  };
  m.customProgramCacheKey = () => 'realground3' + layer + (wet ? 'paint' : '');
  return m;
}
