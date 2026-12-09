// The painted look (client/look.js `paint`: the owner's art direction, a Ghibli-like meadow made in a browser) put on
// the stage: soft coloured light, her figure's rim and night fill, water that mirrors the sky, the big cumulus
// (client/clouds.js); the grass in the wind is client/grass.js.
//
// How, with no shader built in the game (the owner feels it as a hitch):
//   - the soft light is written into three.js's shader text every lit material is built from (as client/atmosphere.js
//     writes the haze and the grade), once, before the first material is built: the sun reaches round a thing's side
//     (wrap), and where its light is shadowed the sky's light is added (a shadow is the sky's colour, never grey);
//   - what is this look's own (the water's mirror, her figure's rim, the clouds, the grass) is a material's own shader,
//     made as the page loads and drawn in its first frames; the hour moves the numbers it reads (`U`), never its text;
//   - a material made by another module is dressed here by its maker as it is made (paintWater): in `low` nothing is.
// `low` has no `paint`: not a line here runs, and the game is drawn as it was.
import * as THREE from 'three';
import { Clouds } from './clouds.js';
import { SunGlare } from './vista.js';
import { LIGHT as DAYLIGHT } from './daynight.js';

/** The look's `paint` (client/look.js), or null: set as the page takes its look (client/atmosphere.js), before anything is built. */
let PAINT = null;
export const usePaint = p => (PAINT = p || null);
/** @returns {any} the paint of this page's look, or null */
export const painted = () => PAINT;

// The numbers the painted shaders read, set every frame by the hour (Paint.update): shared by every material that has
// them (its own shader's uniforms are these very objects).
export const U = {
  uLookTime: { value: 0 }, // s
  uLookSun: { value: new THREE.Vector3(0, 1, 0) }, // where the light comes from (the sun, at night the moon): a unit vector
  uLookSunC: { value: new THREE.Color() }, // its colour times its strength (linear)
  uLookHorizon: { value: new THREE.Color() }, // the sky at the horizon (the haze's colour)
  uLookZenith: { value: new THREE.Color() }, // the sky straight up
  uLookRim: { value: new THREE.Color() }, // the light on her figure's edges
  uLookRimN: { value: new THREE.Color() }, // and the night's neon on them
  uLookFill: { value: new THREE.Color() }, // the light on her figure all over
};

const f = n => (Number.isInteger(n) ? n.toFixed(1) : String(n)); // a number as a GLSL float

// A piece of three.js's shader text with a part of it replaced: it must be there once (the text is r160's: vendor/), so
// a three.js that words it otherwise does not silently lose the look.
function swap(chunks, name, from, to) {
  const n = chunks[name].split(from).length - 1;
  if (n !== 1) throw new Error(`paint.js: three.js's «${name}» is not worded as r160's`);
  chunks[name] = chunks[name].replace(from, to);
}

/**
 * Writes the soft light into the pieces every lit material's shader is built from: the sun's light wrapped round a
 * thing's side, and the sky's light added in a shadow. Once, before the first material is built.
 * @param {{light:{wrap:number, shade:number}}} P  the look's paint @param {Record<string, string>} chunks
 */
export function paintShaders(P, chunks) {
  const wrap = f(P.light.wrap), lit = `saturate( ( dot( geometryNormal, directLight.direction ) + ${wrap} ) / ${f(1 + P.light.wrap)} )`;
  // the wrap: the diffuse light of every light (the sun, the light from behind, her headlights) reaches past the edge
  // where it would end; what is turned to the light gets as much as ever (the specular is physics' own)
  for (const name of ['lights_lambert_pars_fragment', 'lights_phong_pars_fragment', 'lights_physical_pars_fragment'])
    swap(chunks, name, 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `reflectedLight.directDiffuse += ${lit} * directLight.color * BRDF_Lambert( material.diffuseColor );`);
  // the coloured shadow: how much of the sun's light the shadow took from a thing turned to the sun (lookShade), and as
  // much of the sky's light again (the hemisphere light's: its colour is the hour's) where it did
  swap(chunks, 'lights_fragment_begin', 'IncidentLight directLight;\n', 'IncidentLight directLight;\nfloat lookShade = 0.0, lookLit = 1.0;\n');
  swap(chunks, 'lights_fragment_begin',
    '\t\tdirectLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;',
    `\t\tlookLit = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
\t\tdirectLight.color *= lookLit;
\t\tlookShade = max( lookShade, ( 1.0 - lookLit ) * ${lit} );`);
  swap(chunks, 'lights_fragment_begin', '\t\t#pragma unroll_loop_end\n\t#endif\n#endif\n#if defined( RE_IndirectSpecular )',
    `\t\t#pragma unroll_loop_end\n\t\tirradiance += lookShade * ${f(P.light.shade)} * hemisphereLights[ 0 ].skyColor;\n\t#endif\n#endif\n#if defined( RE_IndirectSpecular )`);
}

/**
 * Her figure (every class's model): its edges lit by the sky and by the sun behind her, and a little of the sky's light
 * on all of it (more at night: readable in the dark, never a black cut-out). Before the models are first drawn.
 * @param {Record<string, any>} gltfs  her model for each class (client/views.js loadModels)
 */
export function dressFigure(gltfs) {
  const P = PAINT;
  if (!P) return;
  const seen = new Set();
  for (const g of Object.values(gltfs))
    g.scene.traverse(o => {
      for (const m of o.isMesh ? [].concat(o.material) : []) {
        if (seen.has(m) || !m.isMeshStandardMaterial) continue;
        seen.add(m);
        m.onBeforeCompile = sh => {
          Object.assign(sh.uniforms, { uLookRim: U.uLookRim, uLookRimN: U.uLookRimN, uLookFill: U.uLookFill });
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec3 uLookRim, uLookRimN, uLookFill;')
            .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
	float lookEdge = pow( 1.0 - saturate( dot( normal, geometryViewDir ) ), ${f(P.light.rimP)} );
	reflectedLight.indirectDiffuse += ( uLookRim * lookEdge + uLookFill ) * diffuseColor.rgb;
	// (the night's neon rim: its own colour, only partly her clothes' — dark cloth would swallow it)
	reflectedLight.indirectDiffuse += uLookRimN * lookEdge * ( ${f(P.light.rimOwn)} + diffuseColor.rgb );`);
        };
        m.customProgramCacheKey = () => 'paint-figure';
      }
    });
}

// The water's mirror, written into a water material's shader (a MeshStandardMaterial): four slow trains of ripples
// bend its normal (each its own way and length, none a multiple of another, their place a little stirred: two trains
// alone are a lattice of diamonds, seen at once); it shows the sky by the way the look is mirrored (the horizon's
// colour at a grazing look, the deep sky straight down), the more the more grazing (Fresnel), and the sun's sparkle.
const WATER_HEAD = `
uniform float uLookTime;
uniform vec3 uLookSun, uLookSunC, uLookHorizon, uLookZenith;
varying vec3 vLookW;
`;
/** @param {any} P  the look's paint @param {string} more  a water's own at the end of it (the sea's shore: client/shore.js) */
const waterBody = (P, more) => {
  const W = P.water, deep = new THREE.Color(W.deep), k = (2 * Math.PI) / W.size, s = W.speed * k;
  return `{
	vec2 wp = vLookW.xz;
	float wt = uLookTime;
	// (the ripples: fainter where a wave is under a pixel: no shimmer far off)
	float far = 1.0 - smoothstep( 0.4, 3.0, length( fwidth( wp ) ) * ${f(k)} );
	vec2 wq = wp + ${f(W.size * 0.5)} * sin( wp.yx * ${f(k * 0.13)} + vec2( 0.0, 1.3 ) );
	vec2 wd = vec2( 0.94, 0.34 ) * cos( dot( wq, vec2( 0.94, 0.34 ) ) * ${f(k)} - wt * ${f(s)} );
	wd += 0.8 * vec2( -0.42, 0.91 ) * cos( dot( wq, vec2( -0.42, 0.91 ) ) * ${f(k * 1.37)} - wt * ${f(s * 1.2)} );
	wd += 0.6 * vec2( 0.61, -0.79 ) * cos( dot( wq, vec2( 0.61, -0.79 ) ) * ${f(k * 2.11)} - wt * ${f(s * 1.7)} );
	wd += 0.45 * vec2( -0.87, -0.5 ) * cos( dot( wq, vec2( -0.87, -0.5 ) ) * ${f(k * 3.3)} - wt * ${f(s * 2.3)} );
	vec3 wn = normalize( vec3( - wd.x * ${f(W.ripple)} * far, 1.0, - wd.y * ${f(W.ripple)} * far ) );
	vec3 wv = normalize( cameraPosition - vLookW ), wr = reflect( - wv, wn );
	vec3 sky = mix( uLookHorizon, uLookZenith, smoothstep( 0.0, 0.9, wr.y ) ); // (a soft way from the horizon up: a ripple is a stroke, not a tile)
	float fres = ${f(W.mirror)} + ${f(1 - W.mirror)} * pow( 1.0 - saturate( dot( wn, wv ) ), 4.0 );
	outgoingLight = mix( mix( outgoingLight, ${`vec3( ${[deep.r, deep.g, deep.b].map(f).join(', ')} )`} * ( uLookHorizon + 0.15 ), 0.5 ), sky, fres );
	outgoingLight += uLookSunC * pow( max( dot( wr, uLookSun ), 0.0 ), 300.0 ) * ${f(W.glint)} * far;${more}
}
`;
};

/**
 * Writes the water's mirror into a shader as three.js gives it to onBeforeCompile (a MeshStandardMaterial's).
 * @param sh  {vertexShader, fragmentShader, uniforms} @param {any} [P]  the look's paint
 * @param {string} [more]  shader text of this water's own, at the end of the mirror's (in its scope)
 */
export function waterShader(sh, P = PAINT, more = '') {
  Object.assign(sh.uniforms, { uLookTime: U.uLookTime, uLookSun: U.uLookSun, uLookSunC: U.uLookSunC, uLookHorizon: U.uLookHorizon, uLookZenith: U.uLookZenith });
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vLookW;')
    .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvLookW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + WATER_HEAD).replace('#include <opaque_fragment>', waterBody(P, more) + '#include <opaque_fragment>');
}

/**
 * A water's material, as its maker makes it: in a painted look it mirrors the sky (waterShader); else it is given back
 * as it is.
 * @template M @param {M} m
 */
export function paintWater(m) {
  const P = PAINT, mat = /** @type {any} */ (m);
  if (!P || !P.water) return m;
  mat.onBeforeCompile = sh => waterShader(sh, P);
  mat.customProgramCacheKey = () => 'paint-water';
  return m;
}

const lum = c => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
const SUN = new THREE.Color(), RIM = new THREE.Color(), COOL = new THREE.Color(DAYLIGHT.back.color);

/** The painted look on the stage: its clouds, and the numbers its shaders read by the hour. */
export class Paint {
  /** @param {any} P  the look's paint @param scene */
  constructor(P, scene) {
    this.P = P;
    this.clouds = P.clouds ? new Clouds(scene, P.clouds) : null;
    this.sun = P.sun ? new SunGlare(scene, P.sun) : null; // (the sun's halo and shafts: client/vista.js)
  }

  /**
   * The light from behind (client/daynight.js: opposite the sun, low) is the light the lit world throws back into the
   * shade: under a low sun it is warm as the sun's (the golden hour's shade is warm, not lavender), by day the sky's cool.
   * Before the frame is drawn (Atmosphere.update). @param back  the light @param R  the hour's row @param way  look.js skyWay
   */
  light(back, R, way) {
    const L = this.P.light, warm = 1 - THREE.MathUtils.smoothstep(way.sun[1], 0.05, 0.45);
    back.color.copy(COOL).lerp(R.sun, L.bounce * warm);
    back.intensity *= 1 + L.bounceUp * warm;
  }

  /**
   * Every frame, after the look has set the hour's light (Atmosphere.update).
   * @param R  the hour's row (Atmosphere.at) @param way  where the sun and the light stand (look.js skyWay)
   * @param {number} night  0 by day … 1 deep in the night @param {THREE.Color} horizon  the horizon of this frame (the scene's background)
   * @param {number} time  s
   */
  update(R, way, night, horizon, time) {
    const L = this.P.light;
    U.uLookTime.value = time;
    U.uLookSun.value.fromArray(way.light);
    U.uLookSunC.value.copy(R.sun).multiplyScalar(R.sunI);
    U.uLookHorizon.value.copy(horizon);
    // (the zenith dims with the horizon: in the forest, in a dungeon)
    U.uLookZenith.value.copy(R.zenith).multiplyScalar(Math.min(1, lum(horizon) / Math.max(1e-4, lum(R.fog))));
    U.uLookRim.value.copy(R.skyC).multiplyScalar(R.sky * L.rim).add(SUN.copy(R.sun).multiplyScalar(R.sunI * L.rimSun));
    U.uLookRimN.value.copy(RIM.set(L.rimC).multiplyScalar(L.rimNight * night));
    U.uLookFill.value.copy(R.skyC).multiplyScalar(R.sky * (L.fill + L.night * night));
    if (this.clouds) this.clouds.update(R, way, horizon, time);
    if (this.sun) this.sun.update(R, way, horizon);
  }
}
