// Big soft cumulus round the horizon, as in the owner's reference (a Ghibli-like meadow): white heaps lit by the sun,
// blue-grey flat bellies, warm silver edges when the sun stands behind them, lost in the haze low over the horizon,
// dim at night, slowly drifting round.
//
// How, and why so: each cloud is one card (two triangles) standing far off (km), turned to the camera, and its heap is
// painted on it by its own shader: a row of round puffs (bigger in the middle, two on the crown) whose front is a dome
// of a ball each, so a puff has a slope to be lit by — the side turned to the sun bright, the side away and the flat
// bottom in shade — with a little noise on the edges so they are soft. All the cards are one draw call, one shader,
// built as the page loads. A cloud of the flat sky (atmosphere.js) is a patch of noise on a ceiling: seen low over the
// horizon it is a streak, never a tower; a volume of noise marched by rays would be the real thing at many times the
// cost of the picture. The cards ride with the camera (as the sky does): they are the sky, not things of the map.
import * as THREE from 'three';
import { U } from './paint.js';

const f = n => (Number.isInteger(n) ? n.toFixed(1) : String(n));

// the cloud's own numbers, by the hour (Clouds.update)
// (uCloudWx: under a storm's deck they are bigger and lower: how much taller, wider, lower, shares: client/weather.js)
const own = () => ({ uCloudLit: { value: new THREE.Color() }, uCloudBelly: { value: new THREE.Color() }, uCloudRim: { value: new THREE.Color() }, uCloudWx: { value: new THREE.Vector3() } });

function cloudMaterial(C, uniforms) {
  const crown = 3; // (of the puffs, these sit on the top of the heap)
  return new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uLookTime: U.uLookTime, uLookSun: U.uLookSun, uLookHorizon: U.uLookHorizon },
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: `attribute vec4 aCloud; // the way round the camera (rad), m from it, m its bottom over it, its seed
attribute vec2 aSize; // m wide, m high
uniform float uLookTime;
uniform vec3 uCloudWx;
varying vec2 vQ;
varying vec3 vRight, vDir;
varying float vSeed, vAspect, vElev;
void main() {
  // (drifting round the camera: m a second along its way)
  float a = aCloud.x + uLookTime * ${f(C.wind)} / aCloud.y;
  vec3 dir = vec3( sin( a ), 0.0, cos( a ) ), right = vec3( - cos( a ), 0.0, sin( a ) ); // (its front to the camera)
  vec2 size = aSize * ( 1.0 + uCloudWx.yx );
  vec3 p = cameraPosition + dir * aCloud.y + right * position.x * size.x + vec3( 0.0, aCloud.z * ( 1.0 - uCloudWx.z ) + ( position.y + 0.5 ) * size.y, 0.0 );
  vQ = vec2( position.x * size.x / size.y, position.y + 0.5 ); // (in the cloud's heights: across, up from its bottom)
  vSeed = aCloud.w;
  vAspect = size.x / size.y;
  vRight = right;
  vDir = dir;
  vec3 rel = p - cameraPosition;
  vElev = rel.y / length( rel.xz );
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}`,
    fragmentShader: `uniform vec3 uLookSun, uLookHorizon, uCloudLit, uCloudBelly, uCloudRim;
varying vec2 vQ;
varying vec3 vRight, vDir;
varying float vSeed, vAspect, vElev;
float cHash( float n ) { return fract( sin( n ) * 43758.5453 ); }
float cHash2( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
float cNoise( vec2 p ) {
  vec2 i = floor( p ), f = fract( p ), u = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( cHash2( i ), cHash2( i + vec2( 1.0, 0.0 ) ), u.x ), mix( cHash2( i + vec2( 0.0, 1.0 ) ), cHash2( i + vec2( 1.0, 1.0 ) ), u.x ), u.y );
}
float cFbm( vec2 p ) { return 0.5 * cNoise( p ) + 0.3 * cNoise( p * 2.1 + 3.7 ) + 0.2 * cNoise( p * 4.3 + 9.1 ); }
void main() {
  // (the seed is a whole number: carried to the pixel it may come a hair off, and a hash of it would be another cloud)
  float seed = floor( vSeed + 0.5 );
  // (soft, billowing edges: the place a little stirred by noise)
  vec2 q = vQ + ( vec2( cFbm( vQ * 4.0 + seed * 0.37 ), cFbm( vQ * 4.0 + seed * 0.71 + 5.2 ) ) - 0.5 ) * 0.12;
  float best = 0.0;
  vec3 n = vec3( 0.0, 0.0, 1.0 );
  for ( int i = 0; i < ${C.puffs}; i ++ ) {
    float t = ( float( i ) + 0.5 ) / ${f(C.puffs - crown)}, h1 = cHash( seed * 1.7 + float( i ) * 3.1 ), h2 = cHash( seed * 2.9 + float( i ) * 5.7 );
    float bell = 1.0 - pow( 2.0 * t - 1.0, 2.0 ), r = ( 0.12 + 0.2 * bell ) * ( 0.75 + 0.5 * h1 );
    vec2 c = vec2( ( t - 0.5 ) * ( vAspect - 0.55 ) + ( h2 - 0.5 ) * 0.14, 0.05 + r * 0.55 + bell * 0.2 * h2 );
    // (the crown: puffs heaped on the middle, the tower of the cumulus)
    if ( i >= ${C.puffs - crown} ) { r = 0.13 + 0.09 * h1; c = vec2( ( h2 - 0.5 ) * 0.35 * vAspect, 0.4 + 0.18 * h1 ); }
    vec2 d = q - c;
    float s = r * r - dot( d, d );
    // (the puff whose dome stands furthest out in front is the one seen there)
    if ( s > 0.0 && sqrt( s ) > best ) { best = sqrt( s ); n = vec3( d / r, best / r ); }
  }
  // (a heap's small billows: its dome's slope stirred by a finer noise, so the light breaks on it in lumps)
  vec2 cq = q * ${f(C.lumps[0])} + seed;
  float c0 = cNoise( cq );
  n = normalize( n + ${f(C.lumps[1])} * vec3( c0 - cNoise( cq + vec2( 0.6, 0.0 ) ), c0 - cNoise( cq + vec2( 0.0, 0.6 ) ), 0.0 ) );
  // (the edge soft, a little torn by a finer noise; the bottom flat)
  float alpha = smoothstep( 0.0, 0.09, best - 0.03 * cNoise( q * 16.0 + seed ) ) * smoothstep( 0.03, 0.09, q.y ) * smoothstep( 0.0, 0.03, vElev );
  if ( alpha < 0.004 ) discard;
  // lit from the sun's side (wrapped: soft), the flat bottom in its own shade
  vec3 nw = normalize( vRight * n.x + vec3( 0.0, n.y, 0.0 ) - vDir * n.z );
  // (a painted cloud: a soft but clear edge between its lit and its shaded side; a little grain of the noise in it)
  // (and from above by the sky: a heap's top is bright whichever side the sun stands on)
  float lit = smoothstep( 0.3, 0.72, dot( nw, uLookSun ) * 0.5 + 0.5 + 0.2 * nw.y + 0.08 * ( cNoise( q * 9.0 + seed ) - 0.5 ) ) * ( 1.0 - ${f(C.belly)} * ( 1.0 - smoothstep( 0.04, 0.45, q.y ) ) );
  vec3 c = mix( uCloudBelly, uCloudLit, lit );
  // the sun behind it: its edges, where the heap is thin, light up
  vec3 look = normalize( vec3( vDir.x, vElev, vDir.z ) );
  c += uCloudRim * pow( max( dot( look, uLookSun ), 0.0 ), 6.0 ) * pow( 1.0 - n.z, 2.0 ) * ${f(C.rim)};
  // low over the horizon a cloud is far: lost in the haze, as the land is
  c = mix( c, uLookHorizon, ${f(C.haze)} * ( 1.0 - smoothstep( 0.0, 0.32, vElev ) ) );
  gl_FragColor = vec4( c, alpha );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
}

// (the same clouds every time: a seeded stream, not Math.random)
function stream(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Where the clouds stand: their way round the camera (rad), distance (m), bottom over the camera (m), seed, width and
 * height (m); the furthest first (one draw call draws them in this order: the nearer over the further). No three.js.
 * @param {{count:number, far:number[], base:number[], tall:number[], wide:number[]}} C
 */
export function cloudsOf(C) {
  const r = stream(0x51c0d), at = (a, k) => a[0] + (a[1] - a[0]) * k, out = [];
  for (let i = 0; i < C.count; i++) {
    const way = i * 2.39996 + (r() - 0.5) * 0.5, far = at(C.far, r()), tall = far * at(C.tall, r());
    out.push({ way, far, base: far * at(C.base, r()), seed: 1 + Math.floor(r() * 97), wide: tall * at(C.wide, r()), tall });
  }
  return out.sort((a, b) => b.far - a.far);
}

const lum = c => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
const WHITE = new THREE.Color(1, 1, 1), tmp = new THREE.Color(), grey = new THREE.Color();

export class Clouds {
  /** @param scene @param {any} C  the look's paint.clouds */
  constructor(scene, C) {
    this.C = C;
    const list = cloudsOf(C), g = new THREE.InstancedBufferGeometry();
    g.copy(/** @type {any} */ (new THREE.PlaneGeometry(1, 1)));
    g.instanceCount = list.length;
    g.setAttribute('aCloud', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(c => [c.way, c.far, c.base, c.seed])), 4));
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(c => [c.wide, c.tall])), 2));
    this.u = own();
    this.mesh = new THREE.Mesh(g, cloudMaterial(C, this.u));
    this.mesh.frustumCulled = false; // (they are wherever the camera is)
    this.mesh.renderOrder = -1; // (the first of what is seen through: behind every other)
    this.mesh.name = 'clouds';
    scene.add(this.mesh);
  }

  /**
   * Their light by the hour (paint.js Paint.update).
   * @param R  the hour's row @param way  look.js skyWay @param {THREE.Color} horizon  this frame's @param {number} time  s
   */
  update(R, way, horizon) {
    const u = this.u, C = this.C, S = C.shade, dim = Math.min(1, lum(horizon) / Math.max(1e-4, lum(R.fog)));
    // (as the sky's: how bright the horizon is, and how low the sun)
    const day = Math.min(1, Math.max(0, ((horizon.r + horizon.g + horizon.b) / 3) * 2.2)), warm = 1 - THREE.MathUtils.smoothstep(way.sun[1], 0.04, 0.75);
    // the tops: white in the sun, golden under a low one; by night the moon's colour, dim
    u.uCloudLit.value.copy(WHITE).lerp(R.sun, 0.06 + 0.9 * Math.pow(warm, C.gold)).multiplyScalar(1.15 * day * day).add(tmp.copy(R.sun).multiplyScalar(0.1 * (1 - day))).multiplyScalar(dim);
    // the bellies: the sky's own blue, greyed, in shade
    // (light by day, as a painted cloud's shade is: a soft blue, not a storm's grey)
    tmp.copy(horizon).lerp(R.zenith, S.sky);
    grey.setScalar(lum(tmp));
    u.uCloudBelly.value.copy(tmp).lerp(grey, 0.2).lerp(WHITE, S.white * day).multiplyScalar(S.k[0] + S.k[1] * day);
    u.uCloudRim.value.copy(R.sun).multiplyScalar((0.4 + warm) * day * dim);
  }

  /**
   * Under a storm's deck (client/weather.js, after `update`): the heaps are the deck's own dark masses, bigger and lower.
   * @param {number} k  how closed the sky is, 0..1 @param {THREE.Color} deck  its dark @param {THREE.Color} lit  its paler swells
   * @param {THREE.Color} gap  the torn sky's light (their edges) @param {{tall:number, wide:number, low:number}} G  the look's weather.clouds
   */
  storm(k, deck, lit, gap, G) {
    const u = this.u;
    u.uCloudWx.value.set(G.tall * k, G.wide * k, G.low * k);
    if (k <= 0) return;
    u.uCloudLit.value.lerp(lit, k);
    u.uCloudBelly.value.lerp(deck, k);
    u.uCloudRim.value.lerp(tmp.copy(gap).multiplyScalar(0.35), k);
  }
}
