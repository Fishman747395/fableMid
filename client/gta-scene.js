// The look of GTA on the map, drawn from shared/gta/decor.js: the hillside sign «МИД-СИТИ» on Лысая гора (seen from far away, as
// VINEWOOD), billboards with parody ads, traffic lights and zebra crossings, the hospital, the police station and the paint shop of the
// city, the pier with a turning Ferris wheel and a beach, an airfield with its hangar, tower and planes, a plane and a blimp in the
// sky, wind turbines, a TV tower with a blinking light, the stunt ramps by the highways and the hidden packages (only those the hero has
// not found). update(t, cam, d) turns the wheels and the blades, moves what flies, shows the packages near the camera.
import * as THREE from 'three';
import { letterTex } from './gta-scene/util.js';
import { addStill } from './still.js';
import { hillSign, billboards, trafficLights, cityServices, neon } from './gta-scene/city.js';
import { pier } from './gta-scene/pier.js';
import { airfield, flyers } from './gta-scene/airfield.js';
import { windTurbines, tvTower } from './gta-scene/country.js';
import { ramps, packages } from './gta-scene/stunts.js';
import { gangTurf, fort } from './gta-scene/turf.js';
import { policeHelis } from './gta-scene/police.js';

export function buildGtaScene(scene, W, D) {
  const anim = { wheel: null, cabins: [], rotors: [], plane: null, blimp: null, blink: null, lights: null };
  const add = (o, x, y, z) => {
    o.position.set(x, y, z);
    scene.add(o);
    return o;
  };
  const boxM = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);

  // the parts (client/gta-scene/*.js), in order: each reads from C what the ones before it made
  // (still: what a part makes that never moves or changes goes here, and is joined into a few meshes below: client/still.js)
  const still = new THREE.Group();
  const C = { D, W, add, anim, boxM, scene, still };
  hillSign(C);
  billboards(C);
  trafficLights(C);
  cityServices(C);
  pier(C);
  airfield(C);
  flyers(C);
  windTurbines(C);
  tvTower(C);
  ramps(C);
  packages(C);
  neon(C);
  gangTurf(C);
  fort(C);
  policeHelis(C);
  addStill(THREE, scene, still);
  const { fires, heliOf, helis, packs, signPlates } = C;
  return {
    fires, // campfires to burn like the camps' ones (client/views.js)
    // the sign in other letters, as many as it has (the English video: tools/video/film.cjs — «MID-CITY»); null: back to its own
    sign(word) {
      signPlates.forEach((p, i) => {
        const ch = word ? word[i] || '' : D.sign[i].ch;
        p.material.map.dispose();
        p.material.map = letterTex(ch);
        p.material.needsUpdate = true;
      });
    },
    // t: seconds; cam: where the camera is; d: the hero's GTA details (what she has found); st: the live GTA part (the helicopters);
    // night: 0 by day .. 1 deep at night
    update(t, cam, d, st, night = 0) {
      const HL = (st && st.heli) || [];
      HL.forEach((q, i) => {
        const H = heliOf(i), [x, z, yaw, sx, sz] = q, y = W.groundAt(x, z) + 55;
        H.g.visible = H.beam.visible = H.spot.visible = true;
        H.g.position.set(x, y + Math.sin(t * 1.3 + i) * 0.6, z);
        H.g.rotation.set(0.12, yaw, Math.sin(t * 0.7) * 0.05, 'YXZ');
        H.rotor.rotation.y = t * 22;
        H.tail.rotation.x = t * 30;
        const blink = Math.floor(t * 4) % 2 === 0;
        H.red.visible = blink;
        H.blue.visible = !blink;
        // the searchlight: from the helicopter's nose down to the spot
        const gy = W.groundAt(sx, sz), dx = sx - x, dy = gy - y, dz = sz - z, L = Math.hypot(dx, dy, dz), r = 7;
        H.beam.position.set(x, y - 1, z);
        H.beam.scale.set(r, L, r);
        H.beam.lookAt(sx, gy, sz);
        H.beam.rotateX(-Math.PI / 2);
        H.beam.material.opacity = 0.02 + night * 0.18;
        H.spot.position.set(sx, gy + 0.3, sz);
        H.spot.scale.set(r, r, 1);
        H.spot.material.opacity = 0.05 + night * 0.38;
      });
      for (let i = HL.length; i < helis.length; i++) helis[i].g.visible = helis[i].beam.visible = helis[i].spot.visible = false;
      for (const N of anim.neon) {
        const off = N.flick && Math.sin(t * 23) + Math.sin(t * 7.3) > 1.4; // a bad contact
        const k = off ? 0.35 : 0.5 + night * 0.6;
        N.face.material.color.setScalar(Math.min(1, k));
        N.glow.material.opacity = off ? 0 : night * 0.55;
      }
      if (anim.radar) anim.radar.rotation.y = t * 0.9;
      if (anim.turrets) anim.turrets.forEach((q, i) => (q.rotation.y = Math.sin(t * 0.15 + i * 2) * 0.9));
      if (anim.heliRotor) anim.heliRotor.rotation.y = t * 0.6;
      if (anim.flag) anim.flag.rotation.y = Math.sin(t * 1.3) * 0.18;
      if (anim.crate) anim.crate.visible = !(d && d.fort && d.fort.crate);
      if (packs.length && cam) {
        const found = d && d.sec ? d.sec.pk : null;
        for (const P of packs) {
          const g = P.g, near = Math.abs(g.position.x - cam.x) < 160 && Math.abs(g.position.z - cam.z) < 160;
          g.visible = near && !!found && !found.includes(P.id);
          if (g.visible) {
            P.b.rotation.y = t * 1.5;
            P.b.position.y = 0.6 + Math.sin(t * 2.5 + P.id) * 0.12;
          }
        }
      }
      if (anim.wheel) {
        anim.wheel.rotation.z = t * 0.08;
        for (const c of anim.cabins) c.rotation.z = -t * 0.08; // the cabins hang upright
      }
      for (const R of anim.rotors) R.r.rotation.z = t * 1.4 + R.ph;
      if (anim.lights) {
        const ns = Math.floor(t / 9) % 2 === 0, L = anim.lights;
        L.nsR.color.setHex(ns ? 0x330000 : 0xff2a1a);
        L.nsG.color.setHex(ns ? 0x22ff55 : 0x003300);
        L.ewR.color.setHex(ns ? 0xff2a1a : 0x330000);
        L.ewG.color.setHex(ns ? 0x003300 : 0x22ff55);
      }
      if (anim.plane) {
        // a big loop over the whole map, banking into its turn
        const a = t * 0.045, R = 1700;
        anim.plane.position.set(Math.cos(a) * R, 330 + Math.sin(a * 2) * 25, 300 + Math.sin(a) * R);
        anim.plane.rotation.set(-0.3, -a - Math.PI / 2, 0, 'YXZ');
      }
      if (anim.blimp) {
        const a = t * 0.02, R = 260;
        anim.blimp.position.set(Math.cos(a) * R, 110 + Math.sin(t * 0.3) * 2, Math.sin(a) * R);
        anim.blimp.rotation.y = -a - Math.PI / 2;
      }
      if (anim.blink) anim.blink.visible = Math.floor(t * 1.2) % 2 === 0;
    },
  };
}
