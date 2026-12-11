// The waystones, drawn (shared/waystones.js says where each stands): a tall dark stone with a band of blue light in
// a low kerb of stones, its name over it as a portal's. Plain shapes lit as the world is, a mesh a part and a stone
// (one mesh over all of them, kilometres wide, would be hidden by far-cull.js as far away): fetched after the game
// has begun (late-models.js), in the scene once their shader is built. A stand-in until the stone has a model of its own.
import * as THREE from 'three';
import { WAYSTONES as C } from '../shared/config/waystones.js';
import { stonesOf } from '../shared/waystones.js';
import { HARBOUR } from '../shared/config/harbour.js';
import { nameSprite } from './dungeon-scene.js';

// h: m, the stone's height; w: its width at the foot (its top `top` of it); band: the light's height, at `at` of the
// stone's; kerb: the ring's stones' thickness, m; over: m its name stands over it
export const LOOK = { h: 3.1, w: 0.62, top: 0.6, stone: 0x6a7388, light: 0x6fd6ff, band: 0.16, at: 0.7, kerb: 0.11, kerbPaint: 0x7c8494, over: 1.2 };

/** The stones as meshes. @param W  the map */
export function stoneMeshes(W) {
  const out = [], L = LOOK;
  const body = new THREE.CylinderGeometry((L.w * L.top) / 2, L.w / 2, L.h, 6).translate(0, L.h / 2 - 0.2, 0);
  const wAt = L.w * (1 - (1 - L.top) * L.at) + 0.05;
  const band = new THREE.CylinderGeometry(wAt / 2, wAt / 2 + 0.01, L.band, 6).translate(0, L.h * L.at, 0);
  const kerb = new THREE.TorusGeometry(C.r, L.kerb, 5, 20).rotateX(Math.PI / 2).translate(0, L.kerb * 0.4, 0);
  const stone = new THREE.MeshLambertMaterial({ color: L.stone, flatShading: true }), ring = new THREE.MeshLambertMaterial({ color: L.kerbPaint, flatShading: true });
  const light = new THREE.MeshBasicMaterial({ color: L.light });
  for (const s of stonesOf(W)) {
    // (the port's great stone is the port's own model, client/harbour-view.js: here only its name over it)
    for (const [g, m, name] of /** @type {const} */ (s.great ? [] : [[body, stone, 'wayStone'], [band, light, 'wayBand'], [kerb, ring, 'wayKerb']])) {
      const o = new THREE.Mesh(g, m);
      o.position.set(s.x, s.y, s.z);
      o.rotation.y = s.yaw;
      o.castShadow = name === 'wayStone';
      o.receiveShadow = name !== 'wayBand';
      o.name = name;
      out.push(o);
    }
    const label = nameSprite('Камень пути'); // (its name over it, as a portal's)
    label.position.set(s.x, s.y + (s.great ? HARBOUR.stone.h : L.h) + L.over, s.z);
    out.push(label);
  }
  return out;
}
