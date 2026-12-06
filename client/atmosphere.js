// A look of the picture (client/look.js: its numbers), put on the stage: the colours in the tone curve, the haze in
// the fog, this look's own sky, the day's light, the sky mirrored in the cars' paint.
//
// How, with no pass over the picture (forbidden here: every material of the world would need another shader than
// the ones built ahead, built as the camera turns). Everything is done where the world is drawn anyway:
//   - the colours and the haze are written into the pieces of shader text three.js builds EVERY material from
//     (THREE.ShaderChunk), once, before the first material is built. So every shader is built with them from the
//     start, by the same builders as ever (prewarm.js, first-sight.js), and there are as many shaders as there were;
//   - the sky is one dome in the place of the map's (client/daynight.js), drawn through the same tone curve as the
//     land: its horizon is exactly the colour a thing lost in the fog has;
//   - the day goes round (shared/daytime.js: the hour from the room's steps): the light is the map's own lamps (the
//     sun, the sky's light, the light from behind) set each frame from the look's table of the hour, the sun and the
//     moon go their way over the sky: numbers only, no shader knows;
//   - the mirror is three small pictures of that sky all round (PMREM: the day's, a low sun's, the night's), made once
//     behind the start screen's words, and the one mirrored is mixed of them by the hour, into a picture of its own:
//     the materials keep the same picture (a new one would have every one of them looked over again), its content changes.
// The look `low` has none of these parts: not a line here runs, and the game is drawn as it was.
import * as THREE from 'three';
import { FullScreenQuad } from '../vendor/addons/postprocessing/Pass.js';
import { LOOKS, clockAt, skyWay, nightAt } from './look.js';
import { DAY, LIGHT as DAYLIGHT } from './daynight.js';
import { DAYTIME } from '../shared/config/core.js';
import { usePaint, paintShaders, Paint } from './paint.js';
import { weatherShaders, SKY_HEAD, skyDeck } from './weather.js';

const f = n => (Number.isInteger(n) ? n.toFixed(1) : String(n)); // a number as a GLSL float
const v3 = a => `vec3( ${a.map(f).join(', ')} )`;

// A piece of three.js's shader text with a part of it replaced. It must be there: the text is r160's (vendor/), and
// a three.js that words it otherwise must not silently lose the look.
function swap(chunks, name, from, to) {
  if (!chunks[name].includes(from)) throw new Error(`atmosphere.js: three.js's «${name}» is not worded as r160's`);
  chunks[name] = chunks[name].replace(from, to);
}

/**
 * Writes a look's colours and haze into the pieces every material's shader is built from. Before the first material
 * is built, once. Nothing for a look without them.
 * @param {typeof LOOKS.low} look @param {Record<string, string>} [chunks]
 */
export function lookShaders(look, chunks = THREE.ShaderChunk) {
  // (the painted look: its own grade, and its haze in the place of the air's: client/look.js paint)
  const P = look.paint, G = P ? P.grade : look.grade, A = look.air && P ? { ...look.air, ...P.haze } : look.air;
  // The colours, at the end of the picture's tone curve (ACES: client/light.js LIGHT.tone), where the light is
  // already 0..1 of the screen's: fuller, more contrast round the pivot, the dark cooled and the bright warmed.
  if (G)
    swap(chunks, 'tonemapping_pars_fragment', '\tcolor = ACESOutputMat * color;\n\treturn saturate( color );', `\tcolor = saturate( ACESOutputMat * color );
	float lookLight = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
	color = mix( vec3( lookLight ), color, ${f(G.saturation)} );
	color = ${f(G.pivot)} * pow( max( color, vec3( 0.0 ) ) / ${f(G.pivot)}, vec3( ${f(G.contrast)} ) );
	color *= mix( ${v3(G.shadows)}, ${v3(G.lights)}, smoothstep( 0.0, 1.0, lookLight ) );
	return saturate( color );`);
  // The haze: over the map's own fog (which hides the map's far edge), a thing fades with the distance from the
  // nearest metres on, and less the higher it stands over the camera. vLookUp: m a point is over the camera (the
  // second row of the camera's turn, back from the camera's space to the world's).
  // (painted: the haze grows with a power of the distance — the near clear, the far the more — and the middle
  // distance is bluer than the horizon it melts into at last: the far land and the towers go blue)
  if (A) {
    const curve = A.curve ?? 1, blue = A.blue ? `mix( fogColor * ${v3(A.blue)}, fogColor, fogFactor * fogFactor )` : 'fogColor';
    swap(chunks, 'fog_pars_vertex', '\tvarying float vFogDepth;', '\tvarying float vFogDepth;\n\tvarying float vLookUp;');
    swap(chunks, 'fog_vertex', '\tvFogDepth = - mvPosition.z;', '\tvFogDepth = - mvPosition.z;\n\tvLookUp = dot( viewMatrix[ 1 ].xyz, mvPosition.xyz );');
    swap(chunks, 'fog_pars_fragment', '\tvarying float vFogDepth;', '\tvarying float vFogDepth;\n\tvarying float vLookUp;');
    swap(chunks, 'fog_fragment', '\tgl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
      `\tfogFactor = 1.0 - ( 1.0 - fogFactor ) * ( 1.0 - ${f(A.max)} * ( 1.0 - exp( - ${curve === 1 ? '' : 'pow( '}vFogDepth * ${f(A.density)} * exp( - max( vLookUp, 0.0 ) / ${f(A.height)} )${curve === 1 ? '' : `, ${f(curve)} )`} ) ) );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, ${blue}, fogFactor );`);
  }
  if (P) paintShaders(P, chunks);
  if (P && P.weather) weatherShaders(P, chunks); // (the clouds' shadows on everything lit: client/weather.js)
}

// This look's sky: a dome round the camera, behind everything (as the map's: client/daynight.js skyDome). Its
// horizon is the scene's background of this frame (the hour's, the forest's, a dungeon's dark); over it a low sun's
// band and the deep sky, the hour's colours (uDim: as much darker as a dungeon's or the forest's horizon is than the
// hour's own); warm round the sun, the sun itself, the moon, clouds lit from the sun's side. uMirror 1: the sky as the
// mirror's picture takes it (no sun's disc, no moon: a point that bright is a row of sparks in a mirror; the ground
// under the horizon). W: the look's weather (client/look.js paint.weather): the storm's deck over it all, its bolt.
function skyMaterial(S, C, mirror, W = null) {
  const K = S.clouds, B = C.band, moon = new THREE.Color(C.moonC).multiplyScalar(C.moonGain);
  const v = () => ({ value: new THREE.Vector3(0, 1, 0) }), c = () => ({ value: new THREE.Color() }), n = () => ({ value: 0 });
  return new THREE.ShaderMaterial({
    uniforms: { uHorizon: c(), uZenith: c(), uBand: c(), uBandK: n(), uSun: v(), uSunCol: c(), uWarm: n(), uDisc: n(), uMoon: v(), uMoonK: n(), uDim: { value: 1 }, uFloor: c(), uTime: n(),
      uGloom: { value: new THREE.Vector2() }, uWxEdge: { value: new THREE.Vector2(99, 99) }, uWx: { value: new THREE.Vector4() }, uWxDeck: c(), uWxLit: c(), uWxGap: c() },
    defines: mirror ? { LOOK_MIRROR: 1 } : W ? { LOOK_WEATHER: 1 } : {},
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 );
  gl_Position.z = gl_Position.w;
}`,
    fragmentShader: `uniform vec3 uHorizon, uZenith, uBand, uSunCol, uSun, uMoon, uFloor;
uniform float uTime, uBandK, uWarm, uDisc, uMoonK, uDim;
uniform vec2 uGloom; // the land's own sky (client/gloom.js): how much more of it the clouds take, how much less their lit sides are lit
varying vec3 vDir;
float sHash( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
float sNoise( vec2 p ) {
  vec2 i = floor( p ), f = fract( p ), u = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( sHash( i ), sHash( i + vec2( 1.0, 0.0 ) ), u.x ), mix( sHash( i + vec2( 0.0, 1.0 ) ), sHash( i + vec2( 1.0, 1.0 ) ), u.x ), u.y );
}
float sFbm( vec2 p ) { return 0.5 * sNoise( p ) + 0.25 * sNoise( p * 2.03 + 7.1 ) + 0.125 * sNoise( p * 4.01 + 3.3 ) + 0.0625 * sNoise( p * 8.1 + 1.7 ); }
${W ? SKY_HEAD : ''}void main() {
  vec3 d = normalize( vDir );
  // (how bright the horizon is: the sun's glow and the clouds' light go with it, none at night or in a dungeon)
  float day = clamp( dot( uHorizon, vec3( 0.33 ) ) * 2.2, 0.0, 1.0 );
  float over = smoothstep( ${f(S.from)}, ${f(S.to)}, d.y ), toSun = max( dot( d, uSun ), 0.0 );
  vec3 zenith = uZenith * uDim, c = mix( uHorizon, zenith, over );
  // (a low sun's band: orange over the horizon, then its own colour, then the deep sky)
  c = mix( c, uBand * uDim, uBandK * smoothstep( ${f(S.from)}, ${f(B.mid)}, d.y ) * ( 1.0 - smoothstep( ${f(B.mid)}, ${f(B.top)}, d.y ) ) );
  // (the warm light round the sun: none under where the sky begins to deepen, so the horizon stays the fog's colour;
  // a low sun's comes down to the horizon, stronger and wider: a sunset is the sky round the sun on fire)
  float clear = mix( smoothstep( ${f(S.from * 0.5)}, ${f(S.from + 0.12)}, d.y ), 1.0, uWarm );
  c += uSunCol * ( ${f(S.glow)} * ( 1.0 + ${f(S.low - 1)} * uWarm ) * pow( toSun, ${f(S.glowP)} / ( 1.0 + ${f(S.wide - 1)} * uWarm ) ) * day * clear );
  float heap = 0.0;
  if ( d.y > 0.01 ) {
    vec2 q = d.xz / ( d.y + 0.12 ) * ${f(K.size)} + vec2( uTime * ${f(K.wind)}, uTime * ${f(K.wind * 0.4)} );
    float n = sFbm( q );
    heap = smoothstep( ${f(1 - K.cover - 0.08)} - uGloom.x, ${f(1 - K.cover + 0.2)} - uGloom.x, n / 0.94 ) * smoothstep( 0.02, ${f(K.low)}, d.y ) * 0.92;
    // (lit from the sun's side: the noise a little way towards the sun is thinner where the heap's edge faces it;
    // under a low sun they take its colour)
    float lit = smoothstep( 0.0, 0.25, n - sFbm( q + uSun.xz * 0.07 ) + 0.05 );
    vec3 cloud = mix( mix( uHorizon, zenith, 0.35 ) * 0.8, mix( vec3( 1.0 ), uSunCol, 0.2 + 0.6 * uWarm ) * mix( 0.2, 1.1, day ) * ( 1.0 - uGloom.y ), 0.4 + 0.6 * lit );
    c = mix( c, cloud, heap );
  }
${W ? skyDeck(W) : ''}#ifdef LOOK_MIRROR
  c = mix( c, uFloor * day, smoothstep( 0.0, -0.12, d.y ) );
#else
  c += uSunCol * ( ${f(S.discGain)} * smoothstep( ${f(Math.cos(S.disc * 1.6))}, ${f(Math.cos(S.disc))}, toSun ) * day * clear * ( 1.0 - heap ) * uDisc );
  // (the moon: a pale disc and a little light round it, behind the clouds)
  float toMoon = max( dot( d, uMoon ), 0.0 );
  c += ${v3(moon.toArray())} * ( smoothstep( ${f(Math.cos(C.disc * 1.15))}, ${f(Math.cos(C.disc))}, toMoon ) + 0.06 * pow( toMoon, 400.0 ) ) * uMoonK * ( 1.0 - 0.85 * heap );
#endif
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // (a grain of noise, less than one step of colour: a smooth sky on a big screen shows its steps as bands)
  gl_FragColor.rgb += ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) / 255.0;
}`,
  });
}

// The mirror's picture of this hour: the three pictures of the sky (PMREM's, all of one size and layout), each taken
// by its weight, drawn into a picture of the same size and layout (`gain`: the strength is in the picture: three.js
// r160 has none for the scene's own mirror).
const MIX = {
  uniforms: { a: { value: null }, b: { value: null }, c: { value: null }, w: { value: new THREE.Vector3(1, 0, 0) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
  fragmentShader: 'uniform sampler2D a, b, c; uniform vec3 w; varying vec2 vUv; void main() { gl_FragColor = texture2D( a, vUv ) * w.x + texture2D( b, vUv ) * w.y + texture2D( c, vUv ) * w.z; }',
};

const lum = c => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;

export class Atmosphere {
  /**
   * The look of this page. Made before anything of the stage is: it writes the shaders' text.
   * @param {string} key  a look of LOOKS (client/look.js chosenLook)
   */
  constructor(key) {
    this.key = key;
    this.look = LOOKS[key];
    usePaint(this.look.paint); // (the painted look's parts are made by the modules that make their things: client/paint.js)
    lookShaders(this.look);
    this.paint = null; // the painted look on the stage: its clouds, the numbers its shaders read by the hour
    this.sun = this.sky = this.scene = this.renderer = null;
    this.mirror = null; // the sky's picture the cars' paint mirrors (the hour's mix)
    this.world = null; // and the one the rest of the world mirrors, dimmer (the look `ultra`)
    this.paints = new Set(); // the materials that mirror the sky: the cars' kinds'
    const C = this.look.cycle;
    // the table of the hour, its colours as three.js keeps them (linear), and the row of this frame eased between two
    const col = h => new THREE.Color(h);
    this.keys = C ? C.keys.map(k => ({ ...k, fog: col(k.fog), band: col(k.band ?? k.fog), bandK: k.band === undefined ? 0 : 1, zenith: col(k.zenith), sun: col(k.sun), skyC: col(k.skyC) })) : [];
    this.now = C ? { ...this.keys[0], fog: col(0), band: col(0), zenith: col(0), sun: col(0), skyC: col(0) } : null;
    this.way = null; // where the sun, the moon and the light stand this frame (look.js skyWay)
    this.hour = -1; // the hour `now` is of
    this.tint = null; // a place's own sky over the hour's row: {k, put(row)}, k new when it changes (client/city-sky.js)
    this.tintK = -1;
    this.gloom = null; // the land's own sky on the island (client/gloom.js): it is the `tint` there, and dresses the sky's clouds
    this.weather = null; // the weather on the stage (client/weather.js): it tints the hour's row; `stamp`: the weather that row was tinted by
    this.stamp = -1;
    this.glass = null; // the mirror's mix: its pass, its pictures, the weights it was last mixed with
  }

  /**
   * The square the sun's shadows are drawn in, before the graphics setting fits the shadows' edge to it (gfx.js apply).
   * @param sun  the stage's sun
   */
  box(sun) {
    const L = this.look.light;
    if (!L) return;
    const half = L.shadowBox / 2, cam = sun.shadow.camera;
    Object.assign(cam, { left: -half, right: half, top: half, bottom: -half });
    cam.updateProjectionMatrix();
  }

  /** The second of the game's day it is as the game begins: with the day going round, the room's first hour; else the game's own (`noon`). */
  clock(noon) {
    return this.look.cycle ? clockAt(DAYTIME.start, DAY) : noon;
  }

  /** The table's row of an hour, eased between the two rows round it (into `this.now`). @param {number} hour */
  at(hour) {
    const K = this.keys, o = this.now, X = this.weather, T = this.tint;
    if (hour === this.hour && (!T || T.k === this.tintK) && (!X || X.stamp === this.stamp)) return o;
    let i = 0;
    while (i < K.length - 2 && K[i + 1].h <= hour) i++;
    const a = K[i], b = K[i + 1], k = Math.max(0, Math.min(1, (hour - a.h) / Math.max(1e-6, b.h - a.h)));
    for (const c of ['fog', 'zenith', 'sun', 'skyC']) o[c].copy(a[c]).lerp(b[c], k);
    // (a band coming or going keeps its own colour: the row without one has none to take it towards)
    if (a.bandK && b.bandK) o.band.copy(a.band).lerp(b.band, k);
    else o.band.copy(a.bandK ? a.band : b.band);
    for (const n of ['sunI', 'sky', 'exp', 'glass', 'bandK']) o[n] = a[n] + (b[n] - a[n]) * k;
    this.hour = hour;
    this.way = skyWay(this.look.cycle.way, hour);
    if (T) (T.put(o), (this.tintK = T.k));
    if (X) (X.tint(o, this.way), (this.stamp = X.stamp)); // (under a storm's deck the hour's light and colours are the storm's)
    return o;
  }

  /**
   * The sky's colours and lights of an hour on a sky's shader.
   * @param u  its uniforms @param {number} hour @param {THREE.Color} horizon  the horizon of this frame (the forest's, a dungeon's dark), or the hour's own
   */
  dye(u, hour, horizon) {
    const R = this.at(hour), W = this.way, C = this.look.cycle;
    u.uHorizon.value.copy(horizon || R.fog);
    u.uZenith.value.copy(R.zenith);
    u.uBand.value.copy(R.band);
    u.uBandK.value = R.bandK;
    u.uSun.value.fromArray(W.sun);
    u.uSunCol.value.copy(R.sun);
    // (a low sun: its glow, its clouds' colour; under the horizon its disc is out)
    u.uWarm.value = 1 - THREE.MathUtils.smoothstep(W.sun[1], 0.04, 0.4);
    u.uDisc.value = THREE.MathUtils.smoothstep(W.sun[1], -0.01, 0.02);
    u.uMoon.value.fromArray(W.moon);
    u.uMoonK.value = nightAt(C.night, hour);
    u.uDim.value = horizon ? Math.min(1, lum(horizon) / Math.max(1e-4, lum(R.fog))) : 1;
  }

  /**
   * The stage is built and the day is on it: the look's light, sky and mirror are put there, once.
   * @param stage  {renderer, scene, sun} (scene.js makeRenderer) @param {import('./daynight.js').DayNight} sky  the day
   */
  stage({ renderer, scene, sun }, sky) {
    const { light: L, shine: M, cycle: C, paint: P } = this.look, S = P && this.look.sky ? { ...this.look.sky, clouds: P.sky } : this.look.sky;
    Object.assign(this, { sun, sky, scene, renderer });
    if (L) {
      renderer.toneMappingExposure = L.exposure;
      if (sky.hemi) sky.hemi.groundColor.setHex(L.ground);
    }
    if (!C) return;
    // the sun's and the moon's way, and the city's lights by the hour, are the look's (the day's own: daynight.js)
    sky.path = h => (this.at(h), this.way.light.map(v => v * C.way.dist));
    sky.nightAt = h => nightAt(C.night, h);
    if (!S) return;
    // the map's own dome is put out (it is found by what it is: the one shader with a horizon), this look's is put in
    const old = scene.children.find(o => o.isMesh && o.material.isShaderMaterial && o.material.uniforms.uHorizon);
    if (old) old.visible = false;
    const ball = new THREE.SphereGeometry(1, 32, 16), dome = new THREE.Mesh(ball, skyMaterial(S, C, false, P && P.weather));
    dome.frustumCulled = false; // (it has no place: it is wherever the camera is)
    dome.renderOrder = 2; // after the solid things: only the pixels they left are filled
    dome.onBeforeRender = () => {
      const u = dome.material.uniforms;
      this.dye(u, sky.hour, scene.background);
      u.uTime.value = performance.now() / 1000;
      // (the painted look's numbers of this frame: the horizon is the frame's own, the forest's or a dungeon's dimmed)
      if (this.paint) this.paint.update(this.at(sky.hour), this.way, sky.night, scene.background, u.uTime.value);
      if (this.gloom) this.gloom.dress(u, this.paint); // (the land's own sky: heavier towards МИД)
      if (this.weather) this.weather.dress(u, this.paint, sky.stars); // (the storm's deck, its clouds, its wet shine: after the hour's own)
    };
    scene.add(dome);
    if (P) {
      this.paint = new Paint(P, scene);
      if (sky.stars) sky.stars.renderOrder = -2; // (the stars are further than the clouds: drawn before them, behind)
    }
    // The mirror: the sky at the hours of the three pictures, all round, blurred by roughness (PMREM). Made here,
    // behind the start screen's words: their shaders and their pictures never in the game.
    if (!M || !renderer.isWebGLRenderer) return;
    const pmrem = new THREE.PMREMGenerator(renderer), room = new THREE.Scene();
    const shot = hour => {
      const m = new THREE.Mesh(ball, skyMaterial(S, C, true));
      this.dye(m.material.uniforms, hour, null);
      m.material.uniforms.uFloor.value.setHex(M.floor);
      room.add(m);
      const target = pmrem.fromScene(room, 0, 0.1, 10);
      room.remove(m);
      m.material.dispose();
      return target;
    };
    const pics = C.mirror.map(shot);
    pmrem.dispose();
    this.hour = -1;
    // the pictures mirrored: of the same size and layout as the three (three.js takes them as PMREM's); the cars',
    // and, dimmer, the world's (`ultra`)
    const mix = new FullScreenQuad(new THREE.ShaderMaterial({ ...MIX, uniforms: THREE.UniformsUtils.clone(MIX.uniforms), depthTest: false, depthWrite: false }));
    Object.assign(mix.material.uniforms, { a: { value: pics[0].texture }, b: { value: pics[1].texture }, c: { value: pics[2].texture } });
    const cars = pics[0].clone(), world = M.world > 0 ? pics[0].clone() : null;
    this.glass = { mix, cars, world, pics, w: new THREE.Vector3(-1, -1, -1) };
    this.mirror = cars.texture;
    if (world) scene.environment = this.world = world.texture;
    this.reflect(sky.hour, true);
  }

  /**
   * The mirror's picture of the hour: mixed anew when the hour has moved its weights by a step of colour.
   * @param {number} hour @param {boolean} [now]  whatever the change
   */
  reflect(hour, now = false) {
    const G = this.glass;
    if (!G) return;
    const g = this.at(hour).glass, w = new THREE.Vector3(Math.max(0, 1 - g), Math.max(0, 1 - Math.abs(g - 1)), Math.max(0, g - 1));
    if (!now && Math.abs(w.x - G.w.x) + Math.abs(w.y - G.w.y) + Math.abs(w.z - G.w.z) < 1 / 128) return;
    G.w.copy(w);
    const r = this.renderer, was = r.getRenderTarget(), u = G.mix.material.uniforms;
    for (const [target, gain] of [[G.cars, 1], [G.world, this.look.shine.world]]) {
      if (!target) continue;
      u.w.value.copy(w).multiplyScalar(gain);
      r.setRenderTarget(target);
      G.mix.render(r);
    }
    r.setRenderTarget(was);
  }

  /**
   * The cars mirror the sky: their kinds' models, before a car is made of one (a car is a copy of its kind's).
   * @param {Map<string, any>} cars  the model of each kind (views.js loadModels)
   */
  dress(cars) {
    const M = this.look.shine;
    if (!M || !this.mirror) return;
    const seen = new Set();
    for (const gltf of cars.values())
      gltf.scene.traverse(o => {
        for (const m of o.isMesh ? [].concat(o.material) : []) {
          if (seen.has(m) || !m.isMeshStandardMaterial) continue;
          seen.add(m);
          m.envMap = this.mirror;
          m.envMapIntensity = M.cars;
          if (m.name === 'paint') Object.assign(m, M.paint);
        }
      });
  }

  /** Every frame, after the day has set its light and its sky (DayNight.update), before anything else changes them. */
  update() {
    const C = this.look.cycle, { sun, sky, scene, renderer } = this;
    if (!C) return;
    // the light, the sky and the haze of the hour, in the place of the day's own
    const R = this.at(sky.hour);
    scene.background.copy(R.fog);
    scene.fog.color.copy(R.fog);
    sun.color.copy(R.sun);
    sun.intensity = R.sunI;
    sky.back.intensity = R.sunI * DAYLIGHT.back.k * C.back;
    if (this.paint) this.paint.light(sky.back, R, this.way);
    if (sky.hemi) {
      sky.hemi.intensity = R.sky;
      sky.hemi.color.copy(R.skyC);
    }
    renderer.toneMappingExposure = this.look.light.exposure * R.exp;
    this.reflect(sky.hour);
  }
}
