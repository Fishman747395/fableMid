// The paved ground of the ruined port (shared/island-harbour.js W.harbour.path), and the port's own light.
//   groundMesh(W, H, mats)   the quay's cracked asphalt as one mesh laid on the land: a photograph of asphalt
//       (assets/tex/harbour: Poly Haven, CC0) and over it, painted by the shader from the place in the world (so it
//       costs no more pictures and nothing repeats): worn and tarred patches, a net of cracks, the middle line's worn
//       dashes, moss towards its ragged edge, damp patches and puddles. A puddle is smooth water: it mirrors the sky
//       (the scene's own mirror picture) and, worked out for each point of it, the port's lights standing over it
//       (the waystone's rune as a long streak towards the camera, a lamp, the moon).
//   localLights(material)    gives a material of the port the light of its few lamps and of the rune: never a
//       three.js light each (CLAUDE.md: every real light makes every shader of the world dearer); the light is
//       worked out in the port's own materials from six places (LIGHTS), so it lies only on the port's things.
// The night changes numbers only (HarbourView.update): no shader is built after the first.
import * as THREE from 'three';

export const N_LIGHTS = 6, N_PUDDLES = 24;
// The picture's numbers. lift: m the paving lies over the land; tile: m a picture of asphalt is laid over; piece: m
// between two points across the paving; line: the paint's colour (linear); moss: the moss's at its edge
export const GROUND = { lift: 0.05, tile: 5, piece: 2.2, line: [0.5, 0.5, 0.46], moss: [0.05, 0.075, 0.03], sand: [0.33, 0.3, 0.24] };

/** What every material of the port reads: the lights' places [x, y, z, m they reach], their colours (times the night), and for a puddle's mirror their shapes [foot, head, m wide, gain]; uHFill: the night sky's light on what looks up. */
export const U = {
  uHL: { value: Array.from({ length: N_LIGHTS }, () => new THREE.Vector4(0, -999, 0, 1)) },
  uHC: { value: Array.from({ length: N_LIGHTS }, () => new THREE.Color(0)) },
  uHS: { value: Array.from({ length: N_LIGHTS }, () => new THREE.Vector4(0, 1, 1, 0)) },
  uHP: { value: Array.from({ length: N_PUDDLES }, () => new THREE.Vector3(0, 0, 0)) },
  uHMoon: { value: new THREE.Vector3(0, 1, 0) }, uHMoonC: { value: new THREE.Color(0) }, uHT: { value: 0 },
  uHLine: { value: new THREE.Vector4(2.6, 4.4, 0, 0.16) }, uHSky: { value: new THREE.Color(0) }, uHZen: { value: new THREE.Color(0) }, uHFill: { value: new THREE.Color(0) },
};

const HEAD = `
#define HL ${N_LIGHTS}
#define HP ${N_PUDDLES}
uniform vec4 uHL[HL]; uniform vec3 uHC[HL]; uniform vec4 uHS[HL]; uniform vec3 uHFill;
varying vec3 vHW;
`;
const LIT = `
{
  vec3 hN = inverseTransformDirection( normal, viewMatrix );
  reflectedLight.indirectDiffuse += uHFill * ( 0.3 + 0.7 * max( hN.y, 0.0 ) ) * BRDF_Lambert( material.diffuseColor ); // (the night sky's own light on what looks up: moonlit tops)
  for ( int i = 0; i < HL; i ++ ) {
    vec3 hd = uHL[ i ].xyz - vHW; float hl = length( hd ), hr = uHL[ i ].w;
    float hatt = pow( clamp( 1.0 - hl / ( hr * 2.6 ), 0.0, 1.0 ), 2.0 ) / ( 1.0 + 3.0 * hl * hl / ( hr * hr ) );
    reflectedLight.directDiffuse += uHC[ i ] * hatt * max( dot( hN, hd / max( hl, 0.001 ) ) * 0.7 + 0.3, 0.0 ) * BRDF_Lambert( material.diffuseColor );
  }
}`;

/** A material of the port lit by the port's own lights (a MeshStandardMaterial). `more`: the paving's own words (its key, and what to do with the shader besides). */
export function localLights(m, more = null) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + HEAD).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + LIT);
    if (more) more.shader(sh);
  };
  m.customProgramCacheKey = () => 'harbour-lit' + (more ? more.key : '');
  return m;
}

// ---- the paving's own words
const PAVE_HEAD = `
uniform vec3 uHP[HP]; uniform vec3 uHMoon; uniform vec3 uHMoonC; uniform float uHT; uniform vec4 uHLine; uniform vec3 uHSky; uniform vec3 uHZen;
varying vec3 vHRoad;
float hHash( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
float hNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ), u = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( hHash( i ), hHash( i + vec2( 1.0, 0.0 ) ), u.x ), mix( hHash( i + vec2( 0.0, 1.0 ) ), hHash( i + vec2( 1.0, 1.0 ) ), u.x ), u.y ); }
// how far a place is from the nearest seam between two cells of a net: 0 on a crack
float hCrack( vec2 p ) { vec2 i = floor( p ), f = fract( p ); float d1 = 8.0, d2 = 8.0;
  for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) { vec2 g = vec2( float( x ), float( y ) ); float d = length( g + vec2( hHash( i + g ), hHash( i + g + 19.7 ) ) - f );
    if ( d < d1 ) { d2 = d1; d1 = d; } else if ( d < d2 ) d2 = d; }
  return d2 - d1; }
`;
// (vHRoad: m to the right of the road's middle line, m along the paving, m from its edge)
const PAVE = `
float hWet = 0.0, hPud = 0.0;
{
  vec2 hp = vHW.xz;
  float hE = max( fwidth( hp.x ), fwidth( hp.y ) ), hNear = 1.0 - smoothstep( 0.05, 0.5, hE );
  float n1 = hNoise( hp * 0.11 ), n2 = hNoise( hp * 0.47 + 3.1 ), n3 = hNoise( hp * 2.3 + 9.0 );
  if ( vHRoad.z < ( n2 * 0.9 + n3 * 0.6 ) * 1.1 - 0.2 ) discard; // (its ragged edge)
  vec3 c = diffuseColor.rgb * ( 1.8 + 0.8 * n1 );
  c = mix( c, c * vec3( 0.5, 0.52, 0.58 ), smoothstep( 0.6, 0.68, hNoise( hp * 0.19 + 17.0 ) ) * 0.75 ); // (tar poured over old cracks)
  c = mix( c, c * 1.5 + 0.015, smoothstep( 0.55, 0.8, hNoise( hp * 0.33 + 41.0 ) ) * 0.5 ); // (worn pale)
  vec2 hw = hp + ( vec2( hNoise( hp * 0.9 ), hNoise( hp * 0.9 + 7.7 ) ) - 0.5 ) * 0.9;
  float k1 = 1.0 - smoothstep( 0.0, 0.016 + hE * 0.4, hCrack( hw * 0.3 ) ), k2 = ( 1.0 - smoothstep( 0.0, 0.03 + hE * 0.8, hCrack( hw * 0.95 + 5.0 ) ) ) * smoothstep( 0.4, 0.62, n2 );
  float crack = max( k1, k2 * 0.6 ) * mix( 0.4, 1.0, hNear ) * ( 0.55 + 0.45 * n3 );
  c *= 1.0 - 0.72 * crack;
  float dash = step( mod( vHRoad.y - uHLine.z, uHLine.x + uHLine.y ), uHLine.x ) * ( 1.0 - smoothstep( uHLine.w * 0.5 - 0.02, uHLine.w * 0.5 + 0.02 + hE, abs( vHRoad.x ) ) );
  c = mix( c, vec3( ${GROUND.line.map(v => v.toFixed(3)).join(', ')} ), dash * smoothstep( 0.3, 0.55, n3 * 0.5 + n2 * 0.5 ) * 0.9 * ( 1.0 - crack ) );
  float edge = 1.0 - smoothstep( 0.0, 2.6, vHRoad.z );
  c = mix( c, vec3( ${GROUND.sand.map(v => v.toFixed(3)).join(', ')} ) * ( 0.7 + 0.5 * n3 ), edge * edge * 0.75 ); // (sand blown over its edge)
  c = mix( c, vec3( ${GROUND.moss.map(v => v.toFixed(3)).join(', ')} ) * ( 0.6 + n3 ), max( edge * smoothstep( 0.42, 0.7, n2 ), crack * smoothstep( 0.5, 0.75, n1 ) ) * 0.7 ); // (moss in the cracks and at the edge)
  for ( int i = 0; i < HP; i ++ ) {
    vec3 q = uHP[ i ];
    if ( q.z > 0.0 ) hPud = max( hPud, 1.0 - smoothstep( 0.62, 1.0, length( hp - q.xy ) / ( q.z * 0.5 ) + ( hNoise( hp * 1.1 + float( i ) * 7.0 ) - 0.5 ) * 0.7 + ( n3 - 0.5 ) * 0.1 ) );
  }
  hPud *= 1.0 - edge;
  hWet = max( hPud, smoothstep( 0.5, 0.8, n1 * 0.55 + n2 * 0.45 ) * 0.5 );
  c *= mix( 1.0, 0.42, hWet );
  diffuseColor.rgb = c;
}`;
const MIRROR = `
if ( hPud > 0.01 ) {
  vec3 hV = normalize( vHW - cameraPosition ), hR = reflect( hV, vec3( 0.0, 1.0, 0.0 ) );
  hR.xz += ( vec2( hNoise( vHW.xz * 5.0 + uHT ), hNoise( vHW.xz * 5.0 + 31.0 - uHT ) ) - 0.5 ) * 0.03; // (the water is never quite still)
  float hF = 0.3 + 0.7 * pow( 1.0 - max( - hV.y, 0.0 ), 3.0 );
  for ( int i = 0; i < HL; i ++ ) {
    vec2 hd = uHL[ i ].xz - vHW.xz; float ht = dot( hd, hR.xz ) / max( dot( hR.xz, hR.xz ), 0.0001 );
    if ( ht > 0.0 ) {
      vec3 hQ = vHW + hR * ht; float miss = length( hQ.xz - uHL[ i ].xz );
      float inY = smoothstep( uHS[ i ].x - 0.8, uHS[ i ].x, hQ.y ) * ( 1.0 - smoothstep( uHS[ i ].y, uHS[ i ].y + 0.8, hQ.y ) );
      totalEmissiveRadiance += uHC[ i ] * exp( - miss * miss / ( uHS[ i ].z * uHS[ i ].z ) ) * inY * hF * hPud * uHS[ i ].w;
    }
  }
  totalEmissiveRadiance += uHMoonC * pow( max( dot( normalize( hR ), uHMoon ), 0.0 ), 700.0 ) * hPud;
  totalEmissiveRadiance += mix( uHSky, uHZen, clamp( hR.y * 1.8, 0.0, 1.0 ) ) * hF * hPud * hPud * 0.62; // (the sky in it, less at its shallow edge)
}`;
const pave = {
  key: '-pave',
  shader(sh) {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRoad;\nvarying vec3 vHRoad;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHRoad = aRoad;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>' + HEAD, '#include <common>' + HEAD + PAVE_HEAD)
      .replace('#include <color_fragment>', '#include <color_fragment>' + PAVE)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( mix( roughnessFactor, 0.5, hWet ), 0.05, hPud );')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize( mix( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ), hPud * 0.97 ) );')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + MIRROR);
  },
};

/**
 * The paved ground as one mesh, its points given in metres from H.at (its parent stands there).
 * @param W  the map @param H  W.harbour @param {{map: THREE.Texture | null, normalMap: THREE.Texture | null}} pics
 */
export function groundMesh(W, H, pics) {
  const P = H.path, n = P.length, pos = [], uv = [], road = [], idx = [], at = H.at;
  let along = 0, last = null;
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, rx = -tz, rz = tx; // (its way; its right)
    if (i) along += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    const half = P[i][2], m = Math.max(2, Math.ceil((half * 2) / GROUND.piece)), start = pos.length / 3;
    for (let k = 0; k <= m; k++) {
      const u = (k / m) * 2 - 1, x = P[i][0] + rx * u * half, z = P[i][1] + rz * u * half;
      pos.push(x - at.x, W.groundAt(x, z) + GROUND.lift, z - at.z);
      uv.push(x / GROUND.tile, z / GROUND.tile);
      road.push(u * half - (P[i][3] || 0), along, Math.min(half * (1 - Math.abs(u)), along + 0.5));
    }
    if (last) {
      // two rows of different counts: a fan between them
      const [s0, m0] = last, s1 = start;
      let p = 0, q = 0;
      while (p < m0 || q < m) {
        if (q >= m || (p < m0 && (p + 1) / m0 <= (q + 1) / m)) idx.push(s0 + p, s1 + q, s0 + p + 1), p++;
        else idx.push(s0 + p, s1 + q, s1 + q + 1), q++;
      }
    }
    last = [start, m];
  }
  // (its faces look up, whichever way the path runs)
  const [i0, i1, i2] = idx, ux = pos[i1 * 3] - pos[i0 * 3], uz = pos[i1 * 3 + 2] - pos[i0 * 3 + 2], vx = pos[i2 * 3] - pos[i0 * 3], vz = pos[i2 * 3 + 2] - pos[i0 * 3 + 2];
  if (uz * vx - ux * vz < 0) for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aRoad', new THREE.Float32BufferAttribute(road, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = localLights(new THREE.MeshStandardMaterial({ map: pics.map, normalMap: pics.normalMap, roughness: 0.93, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), pave);
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.name = 'harbourGround';
  return mesh;
}
