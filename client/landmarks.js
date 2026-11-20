// The landmarks of a real city (shared/config/landmarks.js): the Royal Castle, the Mermaid — each a model of its own
// (assets/models/landmark/<name>.glb, fitted to its true size by tools/hf/landmarks.py) standing where the city's map has it.
// A picture only: the Sim's walls there are the map's boxes, whose drawing a landmark that clears its place takes over
// (client/real-city-scene.js leaves them out). Asked for after the game has started: nobody waits for them; each is put
// straight into the scene when it has come, so that client/first-sight.js draws it once before she turns to it.
import { LANDMARKS } from '../shared/config/landmarks.js';
import { stream, PRIO } from './stream-loader.js';

const DIR = 'assets/models/landmark';

/**
 * @param {import('three').Scene} scene @param {any} W the world (its real cities)
 * @returns {{ list: Map<string, import('three').Object3D> }} the landmarks that have come, by name
 */
export function buildLandmarks(scene, W) {
  const list = new Map();
  for (const [name, L] of Object.entries(LANDMARKS)) {
    const m = W.realCities.find(c => c.key === L.city);
    if (!L.show || !m) continue;
    stream.glb(`${DIR}/${name}.glb`, PRIO.far).then(
      g => {
        const root = g.scene, at = m.toWorld(L.x, L.y);
        root.traverse(o => {
          const mesh = /** @type {import('three').Mesh} */ (o);
          if (!mesh.isMesh) return;
          const M = /** @type {import('three').MeshStandardMaterial} */ (mesh.material);
          M.flatShading = true; // (as a creature's low look: the faces flat, each its own colour)
          M.needsUpdate = true;
          o.castShadow = o.receiveShadow = true;
        });
        root.position.set(at.x, m.y + m.hAt(L.x, L.y) + L.up, at.z);
        root.rotation.y = L.yaw;
        root.name = 'landmark-' + name;
        // (come while she plays: its shader is built beside the frames first, stream-loader.js built)
        stream.built([root]).then(() => (scene.add(root), list.set(name, root)));
      },
      e => console.warn('a landmark\'s model did not load:', name, e && e.message),
    );
  }
  return { list };
}
