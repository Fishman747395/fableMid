// The view (the painted looks' own: client/look.js `paint`): what makes the world great when she stands in Город
// Надежды and looks round. Three things of the sky's and the horizon's, none of the map's:
//   the sun's glare    the sun is a light, not a dot: a soft halo round its disc and shafts of light that turn slowly,
//                      strong under a low sun, gone at night. One card standing far off towards the sun, added to the
//                      picture after the far mountains and the clouds (they are veiled by it, as air in the sun's way
//                      is), hidden by whatever stands nearer: a house, a tree, a mountain 10 km off cut it.
//   the far ranges     pale mountains beyond the sea, to the north and the east of the island, range behind range
//                      (the further the paler and the higher): the island lies in a greater world. Curtains: a row of
//                      upright strips each, their tops a ridge; never reached (the sea lies between), never walls.
//   the spire's sign   МИД's spire is the frame's landmark: by day a soft red glow round its crystal and a thin beam
//                      of light up from it, in their own colours (light only added is lost in a bright sky).
// How, and why so: no pass over the picture (forbidden: CLAUDE.md), no light of three.js. Each is one draw call with
// a shader of its own, made with the game and drawn from the first frame (never culled), so no shader is built in
// the game; the hour moves numbers only (paint.js U, and these things' own). `low` has no `paint`: nothing here runs.
import * as THREE from 'three';
import { U } from './paint.js';

const f = n => (Number.isInteger(n) ? n.toFixed(1) : String(n));
const lum = c => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;

// what stands further than the camera sees is drawn at the far end of its depth (island-spire.js KEEP). Not at its
// very end: the camera's reach is read from its matrix to half a percent, and a thing put on the end itself is cut
// away in pieces
const keep = share => `{
  float keepFar = ${f(share)} * projectionMatrix[3][2] / (projectionMatrix[2][2] + 1.0);
  if (gl_Position.w > keepFar) gl_Position.z = gl_Position.w * (projectionMatrix[3][2] - projectionMatrix[2][2] * keepFar) / keepFar;
}`;

// ---------------------------------------------------------------- the sun's glare
/** The sun's halo and shafts: a card towards the sun. */
export class SunGlare {
  /** @param scene @param {any} S  the look's paint.sun */
  constructor(scene, S) {
    this.S = S;
    this.u = { uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uK: { value: 0 }, uRays: { value: 0 }, uLookTime: U.uLookTime };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      // (its light is added, and the sky behind it is taken away by `cover` of it: on a bright sky light only added
      // is lost, so the glare brings its own colour, a deeper gold than the pale sky round a low sun)
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, fog: false,
      vertexShader: `uniform vec3 uSunDir;
varying vec2 vAt;
void main() {
  vAt = position.xy * 2.0;
  vec3 right = normalize( cross( vec3( 0.0, 1.0, 0.0 ), uSunDir ) ), up = cross( uSunDir, right );
  vec3 p = cameraPosition + uSunDir * ${f(S.far)} + ( right * vAt.x + up * vAt.y ) * ${f(S.far * Math.tan(S.wide))};
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}`,
      fragmentShader: `uniform vec3 uSunCol;
uniform float uK, uRays, uLookTime;
varying vec2 vAt;
float gHash( float n ) { return fract( sin( n ) * 43758.5453 ); }
// (a noise round the sun: so many spokes a turn, each as bright as its luck, eased between two)
float gSpokes( float a, float n, float seed ) {
  float x = a * n / 6.2831853, i = floor( x ), t = fract( x );
  t = t * t * ( 3.0 - 2.0 * t );
  return mix( gHash( mod( i, n ) + seed ), gHash( mod( i + 1.0, n ) + seed ), t );
}
void main() {
  float r = length( vAt );
  if ( uK <= 0.0 || r >= 1.0 ) discard;
  float a = atan( vAt.y, vAt.x );
  // the halo: a bright heart by the disc, a wide soft veil round it
  float halo = ${f(S.core[0])} * exp( - r * r * ${f(S.core[1])} ) + ${f(S.veil[0])} * exp( - r * ${f(S.veil[1])} );
  // the shafts: two rows of spokes turning slowly against each other; none by the disc (its heart is a clean
  // light: the gaps between two shafts were scratches on it), fading outward
  float rays = gSpokes( a + uLookTime * ${f(S.turn)}, ${f(S.spokes[0])}, 3.0 ) * gSpokes( a - uLookTime * ${f(S.turn * 0.6)}, ${f(S.spokes[1])}, 17.0 );
  rays = pow( rays, ${f(S.sharp)} ) * smoothstep( ${f(S.from[0])}, ${f(S.from[1])}, r ) * exp( - r * ${f(S.reach)} );
  float light = ( halo + rays * uRays ) * uK * ( 1.0 - smoothstep( 0.6, 1.0, r ) );
  // (white-hot by the disc, the sun's own colour, fuller, further out)
  vec3 c = mix( mix( uSunCol, uSunCol * uSunCol, ${f(S.deep)} ), vec3( 1.0 ), exp( - r * r * ${f(S.core[1] * 0.5)} ) );
  gl_FragColor = vec4( c * light, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.a = min( 1.0, light * ${f(S.cover)} );
}`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    this.mesh.frustumCulled = false; // (it is wherever the sun is: and its shader is built in the first frame)
    this.mesh.renderOrder = S.order;
    this.mesh.name = 'sun-glare';
    scene.add(this.mesh);
  }

  /** By the hour. @param R  the hour's row @param way  look.js skyWay @param {THREE.Color} horizon  this frame's (the forest's, a dungeon's dark) */
  update(R, way, horizon) {
    const S = this.S, u = this.u, el = way.sun[1];
    // (as the sky's own sun: how bright the horizon is; a low sun's glare is the strongest; under the horizon none)
    const day = Math.min(1, Math.max(0, ((horizon.r + horizon.g + horizon.b) / 3) * 2.2)) * Math.min(1, lum(horizon) / Math.max(1e-4, lum(R.fog)));
    const warm = 1 - THREE.MathUtils.smoothstep(el, 0.04, 0.45), up = THREE.MathUtils.smoothstep(el, -0.03, 0.03);
    u.uSunDir.value.fromArray(way.sun).normalize();
    u.uSunCol.value.copy(R.sun);
    u.uK.value = day * up * (S.day + (S.low - S.day) * warm);
    u.uRays.value = S.rays[0] + (S.rays[1] - S.rays[0]) * warm;
  }
}

// ---------------------------------------------------------------- the far ranges
// (the same ranges on every page: a seeded stream, not Math.random)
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
 * The ranges' ridges: for each range, its top's height (m) at each of `B.cols` bearings round the island's middle
 * (0: north, growing eastward), 0 where it does not stand. No three.js: a test reads it.
 * @param {any} B  the look's paint.beyond
 */
export function rangesOf(B) {
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return B.ranges.map(([far, low, high], k) => {
    const r = stream(0x7a11 + k * 977), waves = B.waves.map(([n, share, sharp]) => ({ n, share, sharp, luck: Array.from({ length: n }, r) }));
    const tops = new Float32Array(B.cols);
    for (let i = 0; i < B.cols; i++) {
      const turn = i / B.cols, way = Math.abs(((turn - B.middle / 360 + 1.5) % 1) - 0.5) * 360; // degrees from the ranges' middle bearing
      const stands = 1 - smooth(B.arc[0], B.arc[1], way);
      if (stands <= 0) continue;
      // ridged waves: each a row of rounded summits with sharp saddles between (1 - |noise|), the wide ones the massifs
      let h = 0, all = 0;
      for (const w of waves) {
        const x = turn * w.n, j = Math.floor(x), t = x - j, e = t * t * (3 - 2 * t), v = w.luck[j % w.n] + (w.luck[(j + 1) % w.n] - w.luck[j % w.n]) * e;
        h += w.share * Math.pow(1 - Math.abs(2 * v - 1), w.sharp);
        all += w.share;
      }
      tops[i] = (low + (high - low) * (h / all)) * stands;
    }
    return { far, tops };
  });
}

/** The pale ranges beyond the sea. */
export class Beyond {
  /** @param scene @param {any} B  the look's paint.beyond */
  constructor(scene, B) {
    const list = rangesOf(B).sort((a, b) => b.far - a.far), pos = [], at = [], idx = []; // (the furthest first: the nearer is drawn over it)
    list.forEach(({ far, tops }, k) => {
      const n = tops.length, share = list.length > 1 ? k / (list.length - 1) : 0; // (0 the furthest .. 1 the nearest)
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        if (tops[i] <= 0 && tops[j] <= 0) continue;
        const v = pos.length / 3;
        for (const c of [i, j]) {
          const a = (c / n) * Math.PI * 2, x = Math.sin(a) * far, z = -Math.cos(a) * far, lean = (tops[(c + 1) % n] - tops[(c + n - 1) % n]) / ((far * 4 * Math.PI) / n);
          pos.push(x, -B.sink, z, x, tops[c], z);
          // (its top's height, how far up this point is, the ridge's lean there, which range)
          at.push(tops[c], 0, lean, share, tops[c], 1, lean, share);
        }
        idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('aRidge', new THREE.BufferAttribute(new Float32Array(at), 4));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uLookHorizon: U.uLookHorizon, uLookSun: U.uLookSun, uLookSunC: U.uLookSunC },
      // (`transparent`, though nothing is seen through it: drawn after the clouds, cards of the sky that write no
      // depth, and before the island's own far land: island.js FAR.order. It writes no depth either: the ranges
      // all stand at the depth's far end, where it cannot tell one from the next: the nearer is drawn later)
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      vertexShader: `attribute vec4 aRidge;
varying vec4 vRidge;
varying vec3 vOut;
void main() {
  vRidge = aRidge;
  vOut = normalize( vec3( position.x, 0.0, position.z ) );
  gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 );
  ${keep(B.keep)}
}`,
      fragmentShader: `uniform vec3 uLookHorizon, uLookSun, uLookSunC;
varying vec4 vRidge;
varying vec3 vOut;
void main() {
  float y = vRidge.x * vRidge.y, near = vRidge.w;
  // the air between: the further range all but the sky's own colour, the nearer a darker blue
  vec3 c = uLookHorizon * mix( ${`vec3( ${B.pale.map(f).join(', ')} )`}, ${`vec3( ${B.deep.map(f).join(', ')} )`}, near );
  // its faces: the side turned to the sun a little lighter (the ridge's lean against the sun's side)
  vec3 side = normalize( cross( vec3( 0.0, 1.0, 0.0 ), vOut ) );
  float lit = clamp( - vRidge.z * dot( side, uLookSun ) * ${f(B.facet)}, -1.0, 1.0 );
  c *= 1.0 + ${f(B.shade)} * lit;
  // its snow: over a line, whiter the nearer the range (the sun's colour in it under a low sun)
  float snow = smoothstep( ${f(B.snow[0])}, ${f(B.snow[1])}, y - 0.25 * ( vRidge.x - y ) ) * mix( ${f(B.white[0])}, ${f(B.white[1])}, near );
  c = mix( c, uLookHorizon * ${f(B.snowK)} + uLookSunC * ${f(B.sunK)}, snow );
  // its foot lost in the sea's haze
  c = mix( uLookHorizon, c, smoothstep( 0.0, ${f(B.foot)}, y ) );
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; // (round the whole island; and its shader is built in the first frame)
    this.mesh.renderOrder = B.order;
    this.mesh.name = 'far-ranges';
    scene.add(this.mesh);
  }
}

// ---------------------------------------------------------------- the spire's sign
/** The glow round the spire's crystal and the beam up from it, seen by day. */
export class Beacon {
  /** @param scene @param {any} K  the look's paint.beacon @param {THREE.Vector3} heart  the crystal (island-spire.js) */
  constructor(scene, K, heart) {
    this.K = K;
    this.u = { uK: { value: 0 }, uA: { value: new THREE.Color(K.glow[0]) }, uB: { value: new THREE.Color(K.glow[1]) } };
    // two cards of one shape: the glow (a square turned to the camera), the beam (upright, turned round its own line)
    const g = new THREE.BufferGeometry(), q = [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...q, ...q]), 3));
    g.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 1, 1, 1, 1]), 1));
    g.setIndex([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7]);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      transparent: true, depthWrite: false, fog: false,
      vertexShader: `attribute float aKind;
varying vec2 vAt;
varying float vKind;
void main() {
  vAt = position.xy;
  vKind = aKind;
  vec4 c = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
  if ( aKind < 0.5 ) c.xy += position.xy * ${f(K.halo)};
  else {
    // (upright in the world, its width across the camera's sight)
    vec3 up = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz, across = normalize( cross( up, c.xyz ) );
    c.xyz += across * position.x * ${f(K.beam[0])} + up * ( position.y * 0.5 + 0.5 ) * ${f(K.beam[1])};
  }
  c.z += ${f(K.lift)};
  gl_Position = projectionMatrix * c;
  ${keep(K.keep)}
}`,
      fragmentShader: `uniform float uK;
uniform vec3 uA, uB;
varying vec2 vAt;
varying float vKind;
void main() {
  float a;
  vec3 c;
  if ( vKind < 0.5 ) {
    float d = length( vAt );
    a = pow( max( 0.0, 1.0 - d ), 2.2 ) * ${f(K.alpha[0])};
    c = mix( uB, uA, pow( max( 0.0, 1.0 - d ), 1.5 ) );
  } else {
    float up = vAt.y * 0.5 + 0.5;
    a = pow( max( 0.0, 1.0 - abs( vAt.x ) ), 1.6 ) * pow( 1.0 - up, 1.3 ) * ${f(K.alpha[1])};
    c = mix( uA, uB, up );
  }
  a *= uK;
  if ( a < 0.003 ) discard;
  gl_FragColor = vec4( c, a );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.position.copy(heart);
    this.mesh.frustumCulled = false; // (seen from everywhere: and its shader is built in the first frame)
    this.mesh.renderOrder = K.order;
    this.mesh.name = 'spire-beacon';
    scene.add(this.mesh);
  }

  /** Every frame. @param {number} t  the page's time, s @param {number} night  0 by day .. 1 deep in the night */
  update(t, night) {
    const K = this.K;
    this.u.uK.value = (K.day + (K.night - K.day) * night) * (1 - K.beat[1] * (0.5 + 0.5 * Math.sin(t * K.beat[0])));
  }
}
