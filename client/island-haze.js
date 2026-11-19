// The island's haze (the game's second map: shared/island.js). On the old map the haze hides the map's far edge, and
// nothing stands past it. The island has a ring of mountains to be seen from afar (client/island.js: the far land),
// so its haze lies LOW: what stands high comes out of it, near and far alike. One rule for every thing of the picture
// (the land round the camera, the far land, the roads, the water, the trees), so that the nearer is never hazier
// than the further at the same height: a hill of the loaded land in full haze before a clear far mountain was a
// pale ghost in front of the mountain's own side.
//   after the scene's own fog (and a look's haze over it: atmosphere.js), a point higher than HAZE.low[0] m over the
//   sea (and any point by HAZE.under), further than HAZE.from m from the camera, goes back towards its own colour: wholly over HAZE.low[1] m,
//   where only the thin haze of the great distance is left (HAZE.thin). It grows all the way to the island's far
//   end, and its colour grows paler with it (HAZE.deep, pale): a range 10 km off is a dark blue shape, the one 20 km
//   off behind it a pale one, ridge behind ridge. Its colour (hazeFar) is the
//   sky's at the horizon times HAZE.blue, so that the far mountains stand blue against the sky, a soft silhouette,
//   not a pale ghost of it; under a warm sky (a sunset's, a dawn's: the fog redder than it is blue) it is the sky's
//   brightness in HAZE.cool: the mountains stay blue against the gold, they do not turn brown with it. That haze
//   lies low too (HAZE.high): a far summit is clearer than its own foot, its snow white over its blue flanks.
// It words THREE.ShaderChunk once, before any shader is built (as atmosphere.js lookShaders does, and after it):
// never a shader built in the middle of the game. Only on the island: the old map's shaders stay as they were.
import * as THREE from 'three';

// low: m over the sea: under the first the scene's haze whole, over the second none of it; from: m from the camera:
// nearer than the first the scene's haze whole whatever the height (the forest's own near haze stays the forest's),
// from the second on the rule above; under: the share of it that the low land too comes back by (a far hill is a
// shade in the haze, not gone: the nearer hills break the line of the mountains' foot); thin: the haze of what stands
// out: m of air that take 63% of a thing's own colour (as air does: next to none by the camera, most of it by 15
// km), and how thick at most; high: m over the sea from and to which that thin haze thins, and by what
// share of it at most; blue: its colour, the fog's times this (linear); cool: its colour under a warm sky, the fog's
// brightness times this; warm: how much redder than blue the fog is (linear) from which, and to which, it is that;
// deep: nearer than pale[0] m that colour is this many times as bright (r, g, b: a near range is a dark blue shape),
// from pale[1] m on it is the colour itself (a far one all but the sky's)
export const HAZE = { low: [70, 190], from: [200, 300], under: 0.15, thin: [7000, 0.88], high: [1000, 2400, 0.65], blue: [0.62, 0.79, 1.04], cool: [0.46, 0.55, 0.9], warm: [-0.1, 0.5], deep: [0.5, 0.6, 0.72], pale: [5000, 19000] };
// The painted looks' own (client/look.js paint): the same rule, other numbers. The mountains' feet melt into the haze
// (low: the further the higher the haze lies: `lowFar` m over the sea it ends at, from `lowAt` m off on), the thin
// haze is thinner (a range 10 km off keeps its own colours: wood, rock, snow; the one 20 km off is pale and blue).
export const HAZE_PAINT = { ...HAZE, lowFar: 420, lowAt: [3500, 9000], thin: [16000, 0.9], deep: [0.55, 0.64, 0.74] };
const v3 = c => `vec3( ${c.map(v => v.toFixed(2)).join(', ')} )`;
/** GLSL: the far haze's colour by the fog's (the scene's `fogColor`): for every shader that lays that haze (МИД's spire has its own). */
export const hazeFar = `mix( fogColor * ${v3(HAZE.blue)}, dot( fogColor, vec3( 0.3, 0.59, 0.11 ) ) * ${v3(HAZE.cool)}, smoothstep( ${HAZE.warm[0].toFixed(2)}, ${HAZE.warm[1].toFixed(2)}, fogColor.r - fogColor.b ) )`;

/** Words the fog's chunks for the island (once, before the first frame). @param chunks  THREE.ShaderChunk (a copy, in a test) @param HAZE_  the numbers: HAZE (the game as it was), or HAZE_PAINT */
export function islandHaze(chunks = THREE.ShaderChunk, HAZE_ = HAZE) {
  const HAZE = HAZE_; // (the numbers of this page's look: HAZE, or the painted looks' HAZE_PAINT)
  const f = v => v.toFixed(1);
  const add = (name, find, more) => {
    if (!chunks[name].includes(find)) throw new Error(`island-haze: the chunk ${name} is not what it was taken for`);
    chunks[name] = chunks[name].replace(find, find + more);
  };
  // m over the sea of a point: the camera's height and how far the point is over the camera (the second row of the
  // camera's turn, back from the camera's space to the world's: it holds for an instanced thing too)
  add('fog_pars_vertex', 'varying float vFogDepth;', '\n\tvarying float vHazeY;');
  add('fog_vertex', 'vFogDepth = - mvPosition.z;', '\n\tvHazeY = dot( viewMatrix[ 1 ].xyz, mvPosition.xyz ) + cameraPosition.y;');
  add('fog_pars_fragment', 'varying float vFogDepth;', '\n\tvarying float vHazeY;');
  const c = chunks.fog_fragment, a = c.indexOf('#ifdef USE_FOG'), b = c.lastIndexOf('#endif');
  if (a < 0 || b < a) throw new Error('island-haze: the chunk fog_fragment is not what it was taken for');
  chunks.fog_fragment = `${c.slice(0, a)}#ifdef USE_FOG
	vec3 hazeBare = gl_FragColor.rgb;${c.slice(a + '#ifdef USE_FOG'.length, b)}	float hazeClear = max( smoothstep( ${f(HAZE.low[0])}, ${HAZE.lowFar ? `mix( ${f(HAZE.low[1])}, ${f(HAZE.lowFar)}, smoothstep( ${f(HAZE.lowAt[0])}, ${f(HAZE.lowAt[1])}, vFogDepth ) )` : f(HAZE.low[1])}, vHazeY ), ${HAZE.under.toFixed(2)} ) * smoothstep( ${f(HAZE.from[0])}, ${f(HAZE.from[1])}, vFogDepth );
	float hazeThin = ( 1.0 - exp( - vFogDepth / ${f(HAZE.thin[0])} ) ) * ${HAZE.thin[1].toFixed(2)} * ( 1.0 - ${HAZE.high[2].toFixed(2)} * smoothstep( ${f(HAZE.high[0])}, ${f(HAZE.high[1])}, vHazeY ) );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( hazeBare, ${hazeFar} * mix( ${v3(HAZE.deep)}, vec3( 1.0 ), smoothstep( ${f(HAZE.pale[0])}, ${f(HAZE.pale[1])}, vFogDepth ) ), hazeThin ), hazeClear );
${c.slice(b)}`;
}
