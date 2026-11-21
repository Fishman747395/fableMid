// The weather on the stage (client/look.js `paint.weather`: its numbers): a storm front comes over the land and goes.
// WHEN is not the page's to say: shared/weather.js gives the sky's cover, the rain, the wet, the wind and the bolts
// from the room's step (as the hour is: every player sees the same storm). This puts them into the picture:
//   - the hour's row of light and colour (client/atmosphere.js) is tinted: a dark slate sky and haze, a weaker sun, a
//     stronger pale sky's light — the land stays bright and green under a sky darker than itself;
//   - the look's sky dome gets a deck of dark cloud that comes in from the wind's side and leaves by the other, torn
//     where the sun comes through, and the bolt; the big cumulus (client/clouds.js) grow, sink and darken;
//   - the clouds' shadows drift over everything lit, on a fair day too (softer);
//   - rain round the camera (client/rain.js), the rain's murk (the map's own fog comes nearer);
//   - wet roads and puddles (client/island-roads.js), gusts in the grass and the wet blades' sheen (client/grass.js).
//
// How, with no shader built when the weather turns (the owner feels one as a hitch): everything is made with the game
// and reads numbers. The clouds' shadows are worded into the pieces of three.js's shader text every lit material is
// built from (as client/paint.js words the soft light), once, before the first material is built; their three numbers
// (how far they have drifted, how dark, how much of the land) cannot be a uniform of each material (the materials are
// made by forty modules), so they ride in on a number every lit shader is given already: the scene's ambient light's
// colour. The scene has no ambient light of its own (its shade is the sky's: a hemisphere light), so in a painted look
// that colour is not light at all: it is these three numbers (weatherShaders takes it out of the light's sum).
// `low` has no `paint`: nothing here runs.
import * as THREE from 'three';
import { TICK } from '../shared/config/core.js';
import { weatherAt, weatherOf, boltAt, bounds, STATES } from '../shared/weather.js';
import { Rain } from './rain.js';

const LOOK = new THREE.Vector3(); // (where the camera looks: a bolt falls before her)

const f = n => (Number.isInteger(n) ? n.toFixed(1) : String(n)); // a number as a GLSL float
const TILE = 256; // the shadows' noise repeats every so many of their own size (the drift is kept under it: a small number in the shader)
const EDGE = 5.5; // the deck's edge in the sky's own plane: from -EDGE to EDGE it has crossed all the sky

/** The numbers the weather's own shaders read (the roads', the grass's), set every frame (Weather.dress). */
export const WX = {
  uWxWet: { value: 0 }, // how wet the ground is, 0..1
  uWxWind: { value: 1 }, // the wind, times a fair day's
  uWxMirror: { value: new THREE.Color() }, // what a puddle mirrors: the horizon's colour, under a storm the torn sky's light
};

function swap(chunks, name, from, to) {
  const n = chunks[name].split(from).length - 1;
  if (n !== 1) throw new Error(`weather.js: three.js's «${name}» is not worded as r160's (after paint.js)`);
  chunks[name] = chunks[name].replace(from, to);
}

/**
 * Writes the clouds' shadows into the pieces every lit material's shader is built from. After paint.js's soft light,
 * once, before the first material is built.
 * @param {any} P  the look's paint @param {Record<string, string>} chunks
 */
export function weatherShaders(P, chunks) {
  const S = P.weather.shade, way = P.grass.wind.way;
  // where a point is in the world, from where it is before the camera (every lit shader has that); the shadows: two
  // waves of noise drifting with the wind; ambientLightColor: m drifted, how dark, how much of the land (see the head)
  chunks.lights_pars_begin = `float wxHash( vec2 p ) { p = mod( p, ${f(TILE)} ); vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
float wxNoise( vec2 p ) {
	vec2 i = floor( p ), f = fract( p ), u = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( wxHash( i ), wxHash( i + vec2( 1.0, 0.0 ) ), u.x ), mix( wxHash( i + vec2( 0.0, 1.0 ) ), wxHash( i + vec2( 1.0, 1.0 ) ), u.x ), u.y );
}
float wxShade( vec3 at, vec3 wx ) {
	vec2 p = ( ( cameraPosition + ( vec4( at, 0.0 ) * viewMatrix ).xyz ).xz - vec2( ${f(Math.sin(way))}, ${f(Math.cos(way))} ) * wx.x ) / ${f(S.size)};
	float n = 0.62 * wxNoise( p ) + 0.38 * wxNoise( p * 2.0 + 7.7 ), edge = 0.5 + ( 0.5 - wx.z ) * 0.6;
	// (under a storm's deck — most of the land in shadow — the far land stands in its rain: the sun does not reach it at
	// all, and less of the sky's light: under 0, which only the sky's share reads)
	return 1.0 - mix( wx.y * smoothstep( edge - 0.07, edge + 0.07, n ), 2.0, smoothstep( 0.45, 0.6, wx.z ) * smoothstep( ${f(S.far[0])}, ${f(S.far[1])}, - at.z ) );
}
` + chunks.lights_pars_begin;
  swap(chunks, 'lights_fragment_begin', 'vec3 geometryNormal = normal;\n', 'vec3 geometryNormal = normal;\nfloat wxSun = wxShade( geometryPosition, ambientLightColor );\n');
  // the sun's light (the first of the lights that come from a direction: the one with shadows; the light from behind is the next)
  swap(chunks, 'lights_fragment_begin', '\t\tgetDirectionalLightInfo( directionalLight, directLight );\n', '\t\tgetDirectionalLightInfo( directionalLight, directLight );\n\t\t#if ( UNROLLED_LOOP_INDEX == 0 )\n\t\tdirectLight.color *= max( wxSun, 0.0 );\n\t\t#endif\n');
  // (the ambient light's colour is the shadows' numbers, not light) and a share of the sky's light goes with the sun's
  swap(chunks, 'lights_fragment_begin', '\tvec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', '\tvec3 irradiance = vec3( 0.0 );');
  swap(chunks, 'lights_fragment_begin', '\t#endif\n#endif\n#if defined( RE_IndirectSpecular )', `\t#endif\n\tirradiance *= 1.0 - ${f(S.sky)} * ( 1.0 - wxSun );\n#endif\n#if defined( RE_IndirectSpecular )`);
}

/** GLSL for the look's sky (client/atmosphere.js skyMaterial): the storm's own numbers. */
export const SKY_HEAD = `uniform vec2 uWxEdge; // the deck's edges in the sky's plane, along the wind: it is where it is past the first and short of the second
uniform vec4 uWx; // how much of the sun comes through it, the flash 0..1, the bolt's own number, its bearing (rad)
uniform vec3 uWxDeck, uWxLit, uWxGap;
`;
/**
 * GLSL for the look's sky, after its own clouds: the deck, its torn gaps, the bolt. It reads the sky's `d` (the way
 * looked), `c` (the colour so far) and `heap` (how much cloud hides the sun's disc), and writes the last two.
 * @param {any} K  the look's paint.weather @param {number} [way]  rad: the wind's
 */
export const skyDeck = (K, way = 0.6) => `#ifdef LOOK_WEATHER
  if ( uWxEdge.x < 50.0 || uWx.y > 0.0 ) {
    vec2 sk = d.xz / ( max( d.y, 0.0 ) + 0.22 ), w = sk * 0.5 + vec2( uTime * 0.007, uTime * 0.003 );
    // (billows: the noise read at a place stirred by itself)
    float m = sFbm( w + 0.4 * vec2( sFbm( w * 1.7 + 4.1 ), sFbm( w * 1.7 - 2.3 ) ) );
    float along = dot( sk, vec2( ${f(Math.sin(way))}, ${f(Math.cos(way))} ) ) + 2.2 * ( m - 0.5 );
    float deck = smoothstep( uWxEdge.x - 1.0, uWxEdge.x + 1.0, along ) * ( 1.0 - smoothstep( uWxEdge.y - 1.0, uWxEdge.y + 1.0, along ) ) * smoothstep( -0.06, 0.03, d.y );
    // its dark masses and their paler swells; torn open where the sun comes through: the high bright sky behind
    vec3 dc = mix( uWxDeck, uWxLit, smoothstep( 0.36, 0.68, m ) );
    float open = smoothstep( 0.66 - 0.2 * uWx.x, 0.76 - 0.2 * uWx.x, sFbm( w * 1.25 + 9.7 + 0.3 * m ) ) * ( 0.7 + 0.3 * uWx.x );
    dc = mix( dc, uWxGap, open );
    // (low over the horizon it is the rain's murk: the horizon's own colour)
    dc = mix( uHorizon, dc, smoothstep( 0.0, 0.12, d.y ) );
    c = mix( c, dc, deck );
    heap = max( heap, deck * ( 1.0 - open ) );
    if ( uWx.y > 0.0 ) {
      // the bolt: the deck lit from inside round it, and its crooked line down to the horizon
      float az = atan( d.x, d.z ) - uWx.w;
      az = atan( sin( az ), cos( az ) );
      c += vec3( ${new THREE.Color(K.flash.c).toArray().map(f).join(', ')} ) * uWx.y * ( 0.06 + 0.94 * exp( - az * az * 5.0 ) ) * m * m * 2.0 * ${f(K.flash.deck)} * max( deck, 0.25 ) * smoothstep( -0.02, 0.1, d.y );
      float crook = 0.07 * ( sNoise( vec2( d.y * 15.0, uWx.z ) ) - 0.5 ) + 0.022 * ( sNoise( vec2( d.y * 64.0, uWx.z + 9.0 ) ) - 0.5 );
      float line = 1.0 - smoothstep( 0.0015, 0.005, abs( az - crook ) );
      c += vec3( ${new THREE.Color(K.flash.c).toArray().map(f).join(', ')} ) * uWx.y * ${f(K.flash.bolt)} * line * step( 0.0, d.y ) * ( 1.0 - smoothstep( ${f(K.flash.high * 0.7)}, ${f(K.flash.high)}, d.y ) );
    }
  }
#endif
`;

const lum = c => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
const mix = (a, b, k) => a + (b - a) * k;
const ease = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
const WHITE = new THREE.Color(1, 1, 1), tmp = new THREE.Color();
const SAID = { clear: 'Погода: ясно', front: 'Погода: идёт гроза', storm: 'Погода: гроза', clearing: 'Погода: проясняется', room: 'Погода: по часам мира' };
// where a state stood by the address or the developer's key stands in it (0..1), unless said
const PART = { clear: 0.7, front: 0.6, storm: 0.5, clearing: 0.3 };
export const DEV = { key: 'BracketLeft' }; // the developer's key: the weather of her picture, state by state

export class Weather {
  /**
   * @param scene @param {import('./atmosphere.js').Atmosphere} atmo  the look (a painted one, with `paint.weather`)
   * @param {number} seed  the map's @param {string} [search]  the address's query: `?weather=storm` (or `storm:0.2`: 0..1 into it) stands the weather for a picture
   */
  constructor(scene, atmo, seed, search = globalThis.location ? location.search : '') {
    const P = atmo.look.paint, K = P.weather;
    Object.assign(this, { scene, K, seed: seed | 0, way: P.grass.wind.way });
    /** @type {{state:string, part:number}|null} the weather stood by the address or the developer, or null: the room's */
    this.forced = null;
    /** @type {{flash:number, way:number, shape:number}|null} a flash held (a picture's) */
    this.hold = null;
    const [state, part] = (new URLSearchParams(search).get('weather') || '').split(':');
    if (STATES.includes(state)) this.force(state, part === undefined ? undefined : Number(part));
    this.now = { ...weatherOf(0.2, 1, 0), flash: 0, way: 0, shape: 0 }; // (a fair day until the first update)
    this.stamp = 0; // grows with every update: the hour's row is tinted anew (Atmosphere.at)
    this.inside = false; // under the rock (a dungeon): no shadows of clouds, no rain
    // the shadows' numbers (see the head): not a light
    this.data = new THREE.AmbientLight(0x000000, 1);
    this.data.name = 'weather-numbers';
    scene.add(this.data);
    this.rain = new Rain(scene, K.rain, this.way);
    this.slate = new THREE.Color(K.slate);
    this.slate.multiplyScalar(1 / lum(this.slate)); // (the storm's hue at a brightness of 1)
    this.flashC = new THREE.Color(K.flash.c);
    this.skyC = new THREE.Color(K.sky.c);
    this.deck = new THREE.Color();
    this.lit = new THREE.Color();
    this.gap = new THREE.Color();
    this.light = 0; // the hour's own brightness (its horizon's, before the storm darkens it)
    atmo.weather = this;
  }

  /** Stands the weather at a state (a picture's, the developer's), or gives it back to the room (null). @param {string|null} state  one of STATES @param {number} [part]  0..1 into it */
  force(state, part) {
    this.forced = state ? { state, part: Number.isFinite(part) ? Math.max(0, Math.min(1, /** @type {number} */ (part))) : PART[state] } : null;
  }

  /** The developer's key: the next state in turn, then the room's own again. Returns the words for the screen, or ''. @param {string} code @param {boolean} dev */
  key(code, dev) {
    if (!dev || code !== DEV.key) return '';
    const next = this.forced ? STATES[STATES.indexOf(this.forced.state) + 1] || null : STATES[0];
    this.force(next);
    return SAID[next || 'room'];
  }

  /**
   * Every frame, after the map's fog is set, before the day sets its light: the weather of this step.
   * @param {number} step  the room's step online, the Sim's alone (a fraction is welcome)
   * @param {boolean} [inside]  is she under the rock (a dungeon)
   * @param {THREE.Camera} [camera]  where she looks: the bolt falls within flash.view of it
   */
  update(step, inside = false, camera = null) {
    const K = this.K, F = this.forced, t = step * TICK;
    let w;
    if (F) {
      const o = stateOf(F.state, F.part);
      w = { ...o, round: 0, ...boltAt(t, o.rain, this.seed) };
    } else w = weatherAt(step, this.seed);
    if (camera) w.way = Math.atan2(camera.getWorldDirection(LOOK).x, LOOK.z) + (w.way / Math.PI - 1) * K.flash.view;
    if (this.hold) Object.assign(w, this.hold);
    this.now = w;
    this.t = t;
    this.inside = inside;
    this.stamp++;
    // the shadows' numbers: how far they have drifted (m, kept under the noise's own repeat), how dark, how much of the land
    const S = K.shade, c = w.cloud;
    this.data.color.setRGB((t * S.wind) % (TILE * S.size), inside ? 0 : mix(S.fair[0], S.storm[0], c), mix(S.fair[1], S.storm[1], c));
    // the rain's murk: the map's own fog comes nearer
    const fog = this.scene.fog, rain = inside ? 0 : w.rain;
    fog.far *= 1 - K.haze.far * rain;
    fog.near *= 1 - K.haze.near * rain;
    this.rain.update(t, rain, Math.min(1, (this.light / 0.6) * (1 + 2 * w.flash) + 0.06));
  }

  /**
   * The hour's row under this weather (Atmosphere.at: the row is the hour's own, eased anew, each time).
   * @param R  the row @param way  look.js skyWay
   */
  tint(R, way) {
    const K = this.K, w = this.now, c = w.cloud, L = lum(R.fog), day = ease(L, 0.05, 0.4), warm = 1 - ease(way.sun[1], 0.04, 0.4);
    this.light = L;
    // the deck's colours (the sky's and the clouds'): the storm's hue at the hour's brightness, a little of the hour's own
    this.deck.copy(this.slate).multiplyScalar(L).lerp(R.fog, K.hue).multiplyScalar(K.deck[0]);
    this.lit.copy(this.slate).multiplyScalar(L).lerp(R.fog, K.hue).multiplyScalar(K.deck[1]);
    this.gap.set(K.gap[0]).lerp(R.sun, K.warm * warm).multiplyScalar(L * K.gap[1]);
    if (c > 0) {
      R.zenith.lerp(tmp.copy(this.slate).multiplyScalar(L).lerp(R.fog, K.hue).multiplyScalar(K.zenith), c);
      R.fog.lerp(tmp.copy(this.slate).multiplyScalar(L).lerp(R.fog, K.hue).multiplyScalar(K.fog), c);
      R.sun.lerp(WHITE, K.sun.pale * c);
      R.sunI *= 1 - c * (1 - w.gap) * K.sun.cut;
      R.sky *= 1 + c * mix(K.sky.night, K.sky.up, day);
      R.skyC.lerp(this.skyC, K.sky.k * c * day);
      R.exp *= 1 + K.exp * c;
      R.bandK *= 1 - c;
    }
    if (w.flash > 0 && !this.inside) {
      R.sky += K.flash.sky * w.flash;
      R.skyC.lerp(this.flashC, 0.7 * w.flash);
      R.fog.lerp(tmp.copy(this.flashC).multiplyScalar(K.flash.fog), 0.5 * w.flash);
    }
  }

  /**
   * As the sky is drawn, after the painted look has set the hour's numbers (Atmosphere): the storm's on the sky's own
   * shader, the clouds, the sun's glare, the wet shine.
   * @param u  the sky dome's uniforms @param {import('./paint.js').Paint|null} paint @param [stars]  the day's stars (client/daynight.js): none through the deck
   */
  dress(u, paint, stars) {
    const K = this.K, w = this.now, c = w.cloud;
    // the deck comes in from the wind's side (the front) and leaves by the other (the clearing)
    // (in the storm's heart its trailing edge stays low over the downwind horizon: a band of bright sky there, wandering)
    const St = K.storm, trail = EDGE * (2 * (St.open + St.sway * Math.sin((this.t || 0) / St.period)) - 1);
    u.uWxEdge.value.set(w.state === 'front' ? EDGE - 2 * EDGE * c : w.state === 'clear' ? 99 : -99, w.state === 'clearing' ? Math.min(2 * EDGE * c - EDGE, trail) : w.state === 'storm' ? trail : 99);
    u.uWx.value.set(w.gap, this.inside ? 0 : w.flash, w.shape, w.way);
    u.uWxDeck.value.copy(this.deck);
    u.uWxLit.value.copy(this.lit);
    u.uWxGap.value.copy(this.gap);
    WX.uWxWet.value = w.wet;
    WX.uWxWind.value = w.wind;
    // (a puddle mirrors the sky over it: the horizon's colour on a fair day, as it did; under the deck the torn sky's light)
    WX.uWxMirror.value.copy(this.scene.fog.color).lerp(this.gap, K.road.sky * c);
    if (stars) stars.material.opacity *= 1 - c;
    if (!paint) return;
    if (paint.clouds) paint.clouds.storm(c, this.deck, this.lit, this.gap, K.clouds);
    if (paint.sun) paint.sun.u.uK.value *= 1 - c * (1 - w.gap); // (the sun's glare: only what comes through the deck)
  }
}

// the weather of a place in a state, at a full storm's strength (a state stood by hand)
function stateOf(state, part) {
  const B = bounds(), from = { clear: 0, front: B.front, storm: B.storm, clearing: B.clearing }[state], to = { clear: B.front, front: B.storm, storm: B.clearing, clearing: 1 }[state];
  return weatherOf(from + (to - from) * Math.min(part, 0.999), 1, 1);
}
