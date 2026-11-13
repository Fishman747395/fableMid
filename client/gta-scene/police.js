// Part of the GTA look of the map (client/gta-scene.js): the police helicopters with a searchlight.
// A step reads from the context C what the ones before it made and adds what is needed later.
import * as THREE from 'three';
import { makeHeli } from '../aircraft.js';
import { basic, std } from './util.js';

// ---------- police helicopters (shared/gta/police.js: from 3 stars), with a searchlight ----------
export function policeHelis(C) {
  const { scene } = C;
  const helis = [], beamMat = new THREE.MeshBasicMaterial({ color: 0xfff6d0, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const beamGeo = new THREE.ConeGeometry(1, 1, 20, 1, true);
  beamGeo.translate(0, -0.5, 0); // the apex at the origin, the cone hanging down
  const spotGeo = new THREE.CircleGeometry(1, 24);
  const heliOf = i => {
    if (helis[i]) return helis[i];
    const { g, rotor, tail } = makeHeli(std(0x1c2c5a, 0.5, 0.3), std(0xf2f2f2, 0.5), true);
    const red = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), basic(0xff2020, { fog: false })), blue = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), basic(0x2050ff, { fog: false }));
    red.position.set(-0.9, 0.6, 0.6);
    blue.position.set(0.9, 0.6, 0.6);
    g.add(red, blue);
    const beam = new THREE.Mesh(beamGeo, beamMat), spot = new THREE.Mesh(spotGeo, new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    spot.rotation.x = -Math.PI / 2;
    scene.add(g, beam, spot);
    return (helis[i] = { g, rotor, tail, red, blue, beam, spot });
  };
  Object.assign(C, { helis, heliOf });
}
