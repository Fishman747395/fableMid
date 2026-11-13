// Part of the GTA look of the map (client/gta-scene.js): wind turbines and the TV tower.
// A step reads from the context C what the ones before it made and adds what is needed later.
import * as THREE from 'three';
import { basic, std } from './util.js';

// ---------- wind turbines ----------
export function windTurbines(C) {
  const { D, add, anim, boxM } = C;
  for (const T of D.turbines) {
    const g = new THREE.Group(), white = std(0xf4f4f4, 0.5);
    const tow = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.3, 42, 10), white);
    tow.position.y = 21;
    const nac = boxM(2, 2, 4, white);
    nac.position.set(0, 42.5, 0.6);
    const rotor = new THREE.Group();
    rotor.position.set(0, 42.5, 2.8);
    for (let k = 0; k < 3; k++) {
      const bl = boxM(0.9, 17, 0.25, white);
      bl.position.y = 8.5;
      const arm = new THREE.Group();
      arm.rotation.z = (k / 3) * Math.PI * 2;
      arm.add(bl);
      rotor.add(arm);
    }
    g.add(tow, nac, rotor);
    g.rotation.y = 0.6;
    tow.castShadow = true;
    add(g, T.x, T.y, T.z);
    anim.rotors.push({ r: rotor, ph: T.ph });
  }
}

// ---------- the TV tower on the highest mesa ----------
export function tvTower(C) {
  const { D, add, anim } = C;
  if (D.tower) {
    const T = D.tower, g = new THREE.Group(), red = std(0xd84315, 0.6), wht = std(0xf0f0f0, 0.6);
    for (let k = 0; k < 7; k++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(1.1 - k * 0.12, 1.25 - k * 0.12, T.h / 7, 8), k % 2 ? wht : red);
      seg.position.y = (k + 0.5) * (T.h / 7);
      g.add(seg);
    }
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 1, 12), wht);
    dish.position.y = T.h * 0.62;
    g.add(dish);
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), basic(0xff2a2a, { fog: false }));
    light.position.y = T.h + 0.5;
    g.add(light);
    anim.blink = light;
    add(g, T.x, T.y, T.z);
  }
}
