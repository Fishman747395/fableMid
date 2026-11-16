// The island's haze (the game's second map: shared/island.js). On the old map the haze hides the map's far edge, and
// nothing stands past it. The island has a ring of mountains to be seen from afar (client/island.js: the far land),
// so its haze lies LOW: what stands high comes out of it, near and far alike. One rule for every thing of the picture
// (the land round the camera, the far land, the roads, the water, the trees), so that the nearer is never hazier
// than the further at the same height: a hill of the loaded land in full haze before a clear far mountain was a
// pale ghost in front of the mountain's own side.
//   after the scene's own fog (and a look's haze over it: atmosphere.js), a point higher than HAZE.low[0] m over the
//   sea, further than HAZE.from m from the camera, goes back towards its own colour: wholly over HAZE.low[1] m,
//   where only the thin haze of the great distance is left (HAZE.thin).
// It words THREE.ShaderChunk once, before any shader is built (as atmosphere.js lookShaders does, and after it):
// never a shader built in the middle of the game. Only on the island: the old map's shaders stay as they were.
import * as THREE from 'three';

// low: m over the sea: under the first the scene's haze whole, over the second none of it; from: m from the camera:
// nearer than the first the scene's haze whole whatever the height (the forest's own near haze stays the forest's),
// from the second on the rule above; thin: the haze of what stands out: from, to m, and how thick at most
export const HAZE = { low: [70, 190], from: [200, 300], thin: [1500, 11000, 0.8] };

/** Words the fog's chunks for the island (once, before the first frame). @param chunks  THREE.ShaderChunk (a copy, in a test) */
export function islandHaze(chunks = THREE.ShaderChunk) {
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
	vec3 hazeBare = gl_FragColor.rgb;${c.slice(a + '#ifdef USE_FOG'.length, b)}	float hazeClear = smoothstep( ${f(HAZE.low[0])}, ${f(HAZE.low[1])}, vHazeY ) * smoothstep( ${f(HAZE.from[0])}, ${f(HAZE.from[1])}, vFogDepth );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( hazeBare, fogColor, smoothstep( ${f(HAZE.thin[0])}, ${f(HAZE.thin[1])}, vFogDepth ) * ${HAZE.thin[2].toFixed(2)} ), hazeClear );
${c.slice(b)}`;
}
