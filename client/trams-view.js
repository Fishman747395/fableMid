// The trams of a real city, drawn: where they are is the shared rule (shared/trams.js tramsAt), asked at the moment the
// frame is drawn (between two steps of the game: they glide, they do not tick). Every car of every tram is one copy of
// the tram's model (assets/models/landmark/tram.glb: 13.5 m long along z, its floor at 0), all of them one mesh drawn at
// once (an InstancedMesh: one call to the video card for all). The mesh is made when the model has come, and is drawn
// from then on (a copy shrunk to nothing when no tram is near), so its shader is built then, not when a tram first comes.
import * as THREE from 'three';
import { tramsAt } from '../shared/trams.js';

// file: the model; most: the cars drawn at most
export const LOOK = { file: 'assets/models/landmark/tram.glb', most: 48 };
const turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), none = new THREE.Vector3();
const matrix = new THREE.Matrix4();

export class TramViews {
  /** @param {THREE.Scene} scene */
  constructor(scene) {
    this.scene = scene;
    /** @type {THREE.InstancedMesh | null} */
    this.mesh = null;
  }

  /** The files to ask for: the map has a real city (the island has none). @param {any} W */
  wanted(W) {
    return W.realCities && W.realCities.length ? [LOOK.file] : [];
  }

  /** The model has come: the one mesh of all the trams' cars. @param {any} g its glTF */
  dress(g) {
    let src = null;
    g.scene.traverse(o => o.isMesh && !src && (src = o));
    if (!src) return;
    const mesh = new THREE.InstancedMesh(src.geometry, src.material, LOOK.most);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // (its box is its first copy's: the trams are all over the city)
    mesh.count = 1;
    mesh.setMatrixAt(0, matrix.compose(at.set(0, -1e4, 0), turn.identity(), none));
    this.scene.add(mesh);
    this.mesh = mesh;
  }

  /** @param {any} W @param {{x:number, z:number}} eye where she is (the trams round her) @param {number} t s of the game, between two steps */
  update(W, eye, t) {
    const mesh = this.mesh;
    if (!mesh) return;
    let n = 0;
    for (const tr of tramsAt(W, eye, t))
      for (const u of tr.units) {
        if (n >= LOOK.most) break;
        mesh.setMatrixAt(n++, matrix.compose(at.set(u.x, u.y, u.z), turn.setFromAxisAngle(up, u.yaw), one));
      }
    if (!n) mesh.setMatrixAt(n++, matrix.compose(at.set(0, -1e4, 0), turn.identity(), none)); // (none near: one shrunk to nothing, still drawn)
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  }
}
