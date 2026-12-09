// The shore of the island in a painted look (client/look.js paint.shore; `low` has none: not a line here runs).
// Where the sea meets the sand the game had a flat sheet of water cutting into flat sand. Here:
//   the sand    wet and dark along the waterline, mirroring the sky at a slant (by night the moon's cold sheen); the
//               swash running up it and back, its front a line of foam with lace thinning behind it; higher up, dry,
//               the wind's ripples and a grain. Written into the ground's own shader (client/island-ground.js), by
//               a pixel's true height over the sea: the waterline is where the land really meets the sea.
//   the sea     turquoise and clear over the shallow sand, deep blue further out, rows of breakers' foam running in
//               along the shore, no hard edge where it ends on the sand. Written into the sea's own shader (the
//               water's mirror with this at its end: client/paint.js waterShader). The sea knows how deep it is from
//               a small picture of the island's heights (the generator's own grid, a point every 20 m: a shore is
//               smooth at that size), made once with the game.
// No new thing is drawn for it (not a draw call, not a triangle): two shaders that are built with the game anyway
// read more. A sheet of foam of its own over the sand would be see-through over see-through water (sorted by the
// frame, flickering at the edge), and would not know where the sand is.
import * as THREE from 'three';
import { U, painted, paintWater, waterShader } from './paint.js';

const f = n => (Number.isInteger(n) ? n.toFixed(1) : String(n)); // a number as a GLSL float
const v3 = a => `vec3( ${a.map(f).join(', ')} )`;
const rgb = hex => v3(new THREE.Color(hex).toArray()); // (sRGB hex → the light's own numbers)
const TAU = Math.PI * 2;

/** The look's shore, or null (`low`, a map with no island). */
const shoreOf = W => (painted() && painted().shore && W.island ? painted().shore : null);

/** @type {WeakMap<object, {uShoreMap: {value: THREE.DataTexture}, uShoreBox: {value: THREE.Vector4}}>} */
const maps = new WeakMap();
// The island's heights round the sea's level as a picture (a point of the generator's a pixel, 0..255 over S.map m),
// eased between the points by the video card: how deep the sea is at a place.
function heights(W, S) {
  let u = maps.get(W);
  if (u) return u;
  const G = W.island, n = G.g.n, [lo, hi] = S.map, px = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) px[i] = Math.max(0, Math.min(255, Math.round(((G.h[i] - W.sea - lo) / (hi - lo)) * 255)));
  const t = new THREE.DataTexture(px, n, n, THREE.RedFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.unpackAlignment = 1; // (a row is n bytes, not a multiple of four)
  t.needsUpdate = true;
  // (x, y: a place → the picture: (p + x) / y; z, w: a pixel → m over the sea: v * z + w)
  maps.set(W, (u = { uShoreMap: { value: t }, uShoreBox: { value: new THREE.Vector4(G.g.half + G.g.cell / 2, n * G.g.cell, hi - lo, lo) } }));
  return u;
}

const NOISE = `
float shHash( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
float shNoise( vec2 p ) {
	vec2 i = floor( p ), f = fract( p ), u = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( shHash( i ), shHash( i + vec2( 1.0, 0.0 ) ), u.x ), mix( shHash( i + vec2( 0.0, 1.0 ) ), shHash( i + vec2( 1.0, 1.0 ) ), u.x ), u.y );
}
// (foam's lace: thin lines where either of two noises crosses its middle, a net of them)
float shLace( vec2 p ) { return 1.0 - smoothstep( 0.0, 0.1, min( abs( shNoise( p ) - 0.5 ), 1.5 * abs( shNoise( p * 2.3 + 11.7 ) - 0.5 ) ) ); }
`;

// ---------------------------------------------------------------- the sea
// At the end of the water's mirror (paint.js waterBody: wp the place, wt the time, wn the rippled normal, wv the way
// to the camera, wr the mirrored look, far: 1 near .. 0 where a ripple is under a pixel).
const seaBody = S => {
  const A = S.sea, B = S.surf;
  return `
	vec4 shBox = uShoreBox;
	float shDeep = max( 0.0, - ( texture2D( uShoreMap, ( wp + shBox.x ) / shBox.y ).r * shBox.z + shBox.w ) ); // m of water
	float shClear = exp( - shDeep / ${f(A.clear)} ); // 1 over the shallows .. 0 over the deep
	// its own colour, lit by the sky (a pier's shadow lies on it); it mirrors the sky less than a pond and higher up:
	// a sea's swell shows its own blue out to the horizon, a flat mirror there is the horizon's pale haze
	vec3 shBody = mix( ${rgb(A.deep)}, ${rgb(A.shallow)}, shClear ) * ( uLookHorizon + 0.15 ) * ( 1.0 - ${f(A.shade)} * lookShade );
	shBody *= 1.0 + ${f(A.facet)} * dot( wn.xz, uLookSun.xz ); // (a ripple's face turned to the light is lighter: seen from above the sea is not a flat paint)
	vec3 shSky = mix( uLookHorizon, uLookZenith, smoothstep( 0.0, 0.9, wr.y + ${f(A.lift)} ) );
	float shMirror = ${f(A.mirror)} + ${f(A.most - A.mirror)} * pow( 1.0 - saturate( dot( wn, wv ) ), 4.0 );
	outgoingLight = mix( shBody, shSky, shMirror ) + uLookSunC * pow( max( dot( wr, uLookSun ), 0.0 ), 300.0 ) * ${f(A.glint)} * far;
	// the breakers: each a crest at one depth, running in to the shallower; its foam trails behind it, torn into lace
	float shNear = 1.0 - smoothstep( 0.15, 0.7, length( fwidth( wp ) ) );
	float shW = fract( shDeep / ${f(B.gap)} + wt / ${f(B.period)} + ${f(B.ragged)} * shNoise( wp / ${f(B.along)} ) );
	float shLaceK = mix( 0.4, shLace( wp * ${f(B.lace)} + wt * 0.04 ), shNear );
	float shFoam = ( 1.0 - smoothstep( 0.0, ${f(B.front)}, shW ) + shLaceK * ( 1.0 - smoothstep( 0.0, ${f(B.trail)}, shW ) ) ) * ( 1.0 - smoothstep( ${f(B.from * 0.5)}, ${f(B.from)}, shDeep ) ) * smoothstep( 0.0, ${f(A.edge)}, shDeep );
	// (and a swell's faint light further out, before it breaks)
	outgoingLight *= 1.0 + ${f(B.swell)} * ( 1.0 - smoothstep( 0.0, 0.5, shW ) ) * ( 1.0 - smoothstep( ${f(B.from)}, ${f(B.from * 4)}, shDeep ) );
	shFoam = saturate( shFoam ) * ${f(S.foam.k)};
	outgoingLight = mix( outgoingLight, ${rgb(S.foam.c)} * ( uLookHorizon * ${f(S.foam.sky)} + uLookSunC * ${f(S.foam.sun)} ), shFoam );
	// clear over the shallows, gone where it ends on the sand (the ground draws the swash there)
	diffuseColor.a = max( mix( ${f(A.alpha[1])}, ${f(A.alpha[0])}, shClear ), shFoam ) * smoothstep( 0.0, ${f(A.edge)}, shDeep );
`;
};

/**
 * The sea's material, as its maker makes it: in a look with a shore it knows its depth; else the water's own
 * (paint.js paintWater: in `low` it is given back as it is).
 * @template M @param {M} m  a MeshStandardMaterial @param W  the island
 */
export function seaWater(m, W) {
  const S = shoreOf(W), mat = /** @type {any} */ (m);
  if (!S) return paintWater(m);
  const uni = heights(W, S), body = seaBody(S);
  mat.onBeforeCompile = sh => {
    waterShader(sh, painted(), body);
    Object.assign(sh.uniforms, uni);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uShoreMap;\nuniform vec4 uShoreBox;' + NOISE);
  };
  mat.customProgramCacheKey = () => 'paint-sea';
  return m;
}

// ---------------------------------------------------------------- the sand
/**
 * What the ground's shader is given for the shore (client/island-ground.js), or null. It reads the ground's own
 * gWP (the pixel's place) and gNoise.
 * @param W  the island @param {{h:number, soft:number}} beach  the ground's beach (island-ground.js LOOK.beach)
 * @returns {null | {uniforms: any, head: string, colour: string, rough: string, shine: string, bump: string}}
 *   head: after the ground's own; colour: after its colour; rough: after its roughness; shine: before the light is
 *   written out; bump: m to add to the ground's unevenness at p
 */
export function shoreGround(W, beach) {
  const S = shoreOf(W);
  if (!S) return null;
  const D = S.sand, R = S.swash, P = S.ripple, way = [Math.sin(P.way), Math.cos(P.way)];
  return {
    // (names of its own: the grass's waves on the land declare the look's time in this very shader: client/grass.js)
    uniforms: { uShTime: U.uLookTime, uShHorizon: U.uLookHorizon, uShZenith: U.uLookZenith },
    head: `
uniform float uShTime;
uniform vec3 uShHorizon, uShZenith;
float shWet = 0.0, shFoam = 0.0, shDry = 0.0;
float shLace( vec2 p ) { return 1.0 - smoothstep( 0.0, 0.1, min( abs( gNoise( p ) - 0.5 ), 1.5 * abs( gNoise( p * 2.3 + 11.7 ) - 0.5 ) ) ); }
// (the wind's ripples on dry sand: crests across the wind, their rows bent and forked by a noise, in patches)
float shRipple( vec2 p ) {
  float s = sin( dot( p, vec2( ${f(way[0])}, ${f(way[1])} ) ) * ${f(TAU / P.size)} + 5.0 * gNoise( p * ${f(0.25 / P.size)} ) + 1.6 * gNoise( p * ${f(0.9 / P.size)} ) );
  return ${f(P.deep)} * ( 0.5 + 0.5 * s ) * ( 0.35 + 0.65 * gNoise( p * ${f(0.06 / P.size)} + 3.1 ) );
}
`,
    colour: `
{
  float shY = gWP.y - ${f(W.sea)};
  vec2 shP = gWP.xz;
  float shPx = max( fwidth( shP.x ), fwidth( shP.y ) );
  shDry = 1.0 - smoothstep( ${f(beach.h - beach.soft)}, ${f(beach.h)}, shY );
  if ( shY < ${f(D.top)} ) {
    // the swash: the water's edge runs up the sand and back, each stretch of the shore in its own time
    float run = 0.5 + 0.5 * sin( uShTime * ${f(TAU / R.period)} + ${f(TAU * R.apart)} * gNoise( shP / ${f(R.along)} ) );
    float line = mix( ${f(R.lo)}, ${f(R.hi)}, run ) + ${f(R.wobble)} * ( gNoise( shP / 1.7 ) - 0.5 );
    float film = 1.0 - smoothstep( line - 0.012, line, shY ), behind = ( line - shY ) / ${f(R.trail)};
    // wet: under the film, and the band the swash has run over, its upper edge ragged
    shWet = max( film, 1.0 - smoothstep( ${f(R.hi)}, ${f(D.top)}, shY + ${f((D.top - R.hi) * 0.5)} * ( gNoise( shP / 2.3 ) - 0.5 ) ) );
    float lace = mix( 0.35, shLace( shP * ${f(R.lace)} + uShTime * 0.03 ), 1.0 - smoothstep( 0.15, 0.7, shPx ) );
    shFoam = film * saturate( 1.0 - smoothstep( 0.0, ${f(R.front / R.trail)}, behind ) + lace * ( 1.0 - smoothstep( 0.0, 1.0, behind ) ) ) * ${f(S.foam.k)};
    diffuseColor.rgb *= mix( vec3( 1.0 ), ${v3(D.dark)}, shWet );
    diffuseColor.rgb = mix( diffuseColor.rgb, ${rgb(S.sea.shallow)}, film * ${f(R.film)} * smoothstep( 0.0, ${f(R.trail)}, line - shY ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, ${rgb(S.foam.c)}, shFoam );
  }
  shDry *= 1.0 - shWet;
  // (a grain: every few millimetres of sand another tone, up close)
  diffuseColor.rgb *= 1.0 + ${f(P.grain)} * shDry * ( gHash( floor( shP * ${f(1 / P.grit)} ) ) - 0.5 ) * ( 1.0 - smoothstep( ${f(P.grit * 0.5)}, ${f(P.grit * 2)}, shPx ) );
}
`,
    rough: `
roughnessFactor = mix( roughnessFactor, ${f(D.rough)}, shWet * ( 1.0 - shFoam ) );
`,
    shine: `
if ( shWet > 0.0 ) {
  // wet sand mirrors the sky at a slant (its small unevenness half smoothed out: a film of water lies on it)
  vec3 shV = normalize( cameraPosition - gWP ), shN = normalize( mix( vec3( 0.0, 1.0, 0.0 ), ( vec4( normal, 0.0 ) * viewMatrix ).xyz, 0.5 ) ), shR = reflect( - shV, shN );
  vec3 shSky = mix( uShHorizon, uShZenith, smoothstep( 0.0, 0.9, shR.y ) );
  outgoingLight = mix( outgoingLight, shSky, ${f(D.sheen)} * shWet * ( 1.0 - shFoam ) * ( ${f(D.mirror)} + ${f(1 - D.mirror)} * pow( 1.0 - saturate( dot( shN, shV ) ), 4.0 ) ) );
}
`,
    bump: ' + shDry * shRipple(p)',
  };
}
