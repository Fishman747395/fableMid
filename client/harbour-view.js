// The ruined port of Тихая Гавань drawn (the Sim's: shared/island-harbour.js W.harbour says where every thing of it
// stands; this decides nothing). Built to the reference painting 220 (tools/headless/out/harbour/REF-220.md):
//   the models   assets/models/harbour/harbour.glb (tools/blender/harbour.py): the waystone and its platform, the
//                hall, the ferry's wreck, the QUARANTINE gate, lamps, barriers, signs, the broken overpass, blocks and
//                rocks. Every part is put where the plan says and all of them are welded into ONE mesh a material
//                (eight draws for some four hundred things), the pictures shared (assets/tex/harbour, CC0)
//   the ground   the quay's cracked wet asphalt with its puddles (client/harbour-ground.js)
//   the light    no three.js light: the rune and the lamps light the port's own materials from six places
//                (harbour-ground.js localLights) and lie mirrored in the puddles; by night their halos, the rune and
//                the mist at the stone's foot are of what glows (client/glow.js)
//   the city     Город Надежды far ahead: a picture of its lit skyline standing at the town's own place, drawn with
//                no haze (as МИД's spire is) and fading as she comes near (the town itself is hope-town-view.js's)
// Fetched after the game's code (client/beach-dress.js asks for it on a map with W.harbour), in the scene once its
// shaders are built and its pictures sent (stream-loader.js built, send). By day the same things, the lamps out.
import * as THREE from 'three';
import { stream, PRIO } from './stream-loader.js';
import { glowTex } from './fx.js';
import { U, N_PUDDLES, localLights, groundMesh } from './harbour-ground.js';

// The picture's numbers (not the game's). rune, lamp: the lights' colours (linear) and how strong they light the
// port's things; day: the share of the rune's light left by day; glow: how bright the rune and a lamp's glass are
// drawn [by day, by night]; halo: m across a lamp's and the rune's halo; reach: m a light lights round it;
// ferry: m its keel lies under the sea, rad it is down by the stern; sink: m a thing's foot goes into the ground;
// city: the far skyline: m wide, m tall, m its foot under the town's ground (minus: over it: the town stands on its hill), [from, to] m from the town it fades in,
// its dark body by day and by night (linear), how bright its windows are; moon: the moon's glint in a puddle, times
// its light; fill: the night sky's light on what looks up (linear): the port's things have moonlit tops as the painting's
export const LOOK = {
  rune: { c: [0.1, 1.0, 0.82], k: 0.5, day: 0.22, reach: 5.5 }, ring: { k: 5.5, reach: 4.4 },
  lamp: { c: [1.0, 0.66, 0.3], k: 1.7, reach: 9, head: 2.2 },
  glow: { rune: [0.7, 1.25], lamp: [0.1, 2.6] }, halo: { lamp: 1.7, rune: 3.2, mist: 2.2 },
  ferry: { draught: 2.4, pitch: 0.035 }, sink: 0.25,
  city: { w: 1040, h: 520, under: -64, fade: [420, 950], day: [0.5, 0.58, 0.72], night: [0.012, 0.016, 0.034], lights: 1.25, haze: 0.5 },
  moon: 3.2, fill: [0.15, 0.17, 0.23],
};
const DIR = 'assets/', PICS = { asphalt: ['tex/harbour/asphalt.jpg', 1], asphaltN: ['tex/harbour/asphalt-n.jpg', 0], concrete: ['tex/harbour/concrete.jpg', 1], concreteN: ['tex/harbour/concrete-n.jpg', 0], rock: ['tex/harbour/rock.jpg', 1], rockN: ['tex/harbour/rock-n.jpg', 0], rust: ['tex/harbour/rust.jpg', 1], hull: ['tex/harbour/hull.jpg', 1], signs: ['tex/harbour/signs.webp', 1], skyline: ['tex/harbour/skyline.webp', 1] };
const MODEL = DIR + 'models/harbour/harbour.glb', MODELLED = 9.6; // (m: the height the waystone is modelled at: tools/blender/harbour.py STONE_H)

// Triangles gathered into one mesh: each part's own (from the model), moved to its place (the town of Hope's wall is
// gathered the same way: client/hope-wall-view.js)
export class Heap {
  constructor() {
    this.p = []; this.n = []; this.u = []; this.c = []; this.i = [];
  }
  add(geo, M, tint = 1) {
    const P = geo.attributes.position, N = geo.attributes.normal, T = geo.attributes.uv, C = geo.attributes.color, base = this.p.length / 3, nm = new THREE.Matrix3().getNormalMatrix(M), v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(M);
      this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      this.n.push(v.x, v.y, v.z);
      this.u.push(T ? T.getX(i) : 0, T ? T.getY(i) : 0);
      // (the model's tint is written as a share of the picture's colour: Blender keeps it as a screen colour, so back from the file's linear one)
      this.c.push(C ? C.getX(i) ** 0.4545 * tint : tint, C ? C.getY(i) ** 0.4545 * tint : tint, C ? C.getZ(i) ** 0.4545 * tint : tint);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.i.push(base + geo.index.getX(i));
    else for (let i = 0; i < P.count; i++) this.i.push(base + i);
  }
  mesh(mat, name) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    return m;
  }
}

export class HarbourView {
  /** @param W  the map (W.harbour) @param {Record<string, THREE.Texture | null>} pics @param gltf  the model's file */
  constructor(W, pics, gltf) {
    const H = W.harbour, at = H.at, L = LOOK;
    this.root = new THREE.Group(); // (the port's things: of the scene)
    this.root.name = 'harbour';
    this.root.position.set(at.x, 0, at.z);
    this.glow = new THREE.Group(); // (what glows by night: of client/glow.js's root)
    this.glow.position.copy(this.root.position);
    this.night = -1;
    this.sun = null;

    // ---- the materials: the pictures by what a face is made of, a face's tint from the model
    const std = (map, normalMap, more) => localLights(new THREE.MeshStandardMaterial({ map, normalMap, vertexColors: true, roughness: 0.9, metalness: 0, ...more }));
    this.runeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
    const mats = {
      concrete: std(pics.concrete, pics.concreteN, { roughness: 0.94 }), rock: std(pics.rock, pics.rockN, { roughness: 0.88 }), rust: std(pics.rust, null, { roughness: 0.72, metalness: 0.25 }),
      hull: std(pics.hull, null, { roughness: 0.8 }), signs: std(pics.signs, null, { alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.86 }),
      rune: this.runeMat, lamp: this.lampMat, dark: new THREE.MeshBasicMaterial({ color: 0x05060a }),
    };
    const parts = {};
    gltf.scene.updateMatrixWorld(true);
    for (const top of gltf.scene.children) top.traverse(o => o.isMesh && (parts[top.name] = parts[top.name] || []).push(o));
    const heaps = Object.fromEntries(Object.keys(mats).map(k => [k, new Heap()]));
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3();
    /** A part of the model put at a place of the map: turned to `yaw`, leaning `pitch` (its head back) and `roll`, `s` times its size ([across, up, along] or one number). */
    const put = (name, p, { y = p.y, yaw = p.yaw, pitch = 0, roll = 0, s = 1, tint = 1 } = {}) => {
      if (!parts[name]) return;
      E.set(pitch, yaw, roll);
      M.compose(V.set(p.x - at.x, y, p.z - at.z), Q.setFromEuler(E), typeof s === 'number' ? S.set(s, s, s) : S.set(s[0], s[1], s[2]));
      for (const o of parts[name]) {
        const k = o.material.name in heaps ? o.material.name : 'concrete';
        heaps[k].add(o.geometry, M, k === 'lamp' ? tint : 1);
      }
    };
    const ground = (x, z) => W.groundAt(x, z), rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }; // (a number of a thing's own, by its place in its list: the picture's, not the game's)
    put('platform', H.stone, { y: H.stone.y - 0.04 });
    put('stone', H.stone, { y: H.stone.y + 0.1, s: H.stone.h / MODELLED });
    put('hall', H.hall, { y: H.hall.y - L.sink });
    put('yard', H.yard, { y: H.yard.y - 0.1 });
    for (const d of H.drums) put('drum', d, { y: d.y - 0.03 });
    for (const l of H.lamps) put('lamp', l, { y: l.y - 0.1, roll: l.lit ? 0.02 : 0.1, tint: l.lit ? 1 : 0 });
    for (const s of H.signs) put(s.kind, s, { y: s.y - 0.05, pitch: -s.tilt, roll: s.tilt * 0.45 });
    H.barriers.forEach((b, i) => put('barrier', b, { y: b.y - 0.05, roll: (rnd(i) - 0.5) * 0.16 }));
    put('gate', H.gate, { y: Math.min(...H.gate.legs.map(l => l.y)) - 0.2 });
    const rl = H.rail, rd = Math.hypot(rl.to.x - rl.from.x, rl.to.z - rl.from.z), ryaw = Math.atan2(rl.to.x - rl.from.x, rl.to.z - rl.from.z);
    for (let s = 2, i = 0; s < rd; s += 4, i++) {
      if (rnd(i + 40) < 0.2) continue; // (a piece gone)
      const x = rl.from.x + ((rl.to.x - rl.from.x) * s) / rd, z = rl.from.z + ((rl.to.z - rl.from.z) * s) / rd;
      put('rail', { x, z }, { y: ground(x, z) - 0.1, yaw: ryaw, roll: (rnd(i + 60) - 0.5) * 0.3 });
    }
    const F = H.ferry, sea = W.sea ?? 0;
    put('ferry', F, { y: sea - L.ferry.draught, pitch: -L.ferry.pitch, roll: F.roll });
    for (const r of H.ruins) {
      const top = Math.max(...r.piers.map(p => p.y)) + r.top, dx = Math.sin(r.yaw), dz = Math.cos(r.yaw), n = r.piers.length;
      r.piers.forEach((p, i) => {
        put('pier', p, { y: top - r.top - 1.3 - 0.4, yaw: r.yaw });
        if (i < n - 1) put('deckMid', { x: (p.x + r.piers[i + 1].x) / 2, z: (p.z + r.piers[i + 1].z) / 2 }, { y: top, yaw: r.yaw });
      });
      const a = r.piers[0], b = r.piers[n - 1];
      put('deckStub', { x: a.x - dx * 4.5, z: a.z - dz * 4.5 }, { y: top, yaw: r.yaw + Math.PI });
      put('deckStub', { x: b.x + dx * 4.5, z: b.z + dz * 4.5 }, { y: top, yaw: r.yaw, roll: 0.03 });
    }
    const TALL = [0.6, 0.45, 0.75]; // (the three blocks' own heights for a length of 1: tools/blender/harbour.py)
    for (const b of H.blocks) put('block' + b.k, b, { y: b.y - 0.12, yaw: b.yaw + Math.PI / 2, s: [b.len, b.h / TALL[b.k], b.len] });
    H.rip.forEach((r, i) => put((r.block ? 'block' : 'rock') + r.k, r, { y: r.y - r.s * 0.14, s: r.block ? r.s * 1.25 : r.s, pitch: r.block ? (rnd(i) - 0.5) * 0.7 : 0, roll: r.block ? (rnd(i + 9) - 0.5) * 0.5 : 0 }));
    for (const c of H.litter.cans) put('can', c, { y: c.y + 0.05 });
    for (const c of H.litter.paper) put('paper', c, { y: c.y + 0.05 });
    for (const [x, z, yaw, s] of H.tufts) put('tuft', { x, z }, { y: ground(x, z) - 0.04, yaw, s: [s * 1.5, s * 1.25, s * 1.5] });
    for (const k in heaps) {
      if (!heaps[k].i.length) continue;
      const m = heaps[k].mesh(mats[k], 'harbour-' + k);
      m.castShadow = k !== 'rune' && k !== 'lamp' && k !== 'dark';
      m.receiveShadow = m.castShadow;
      this.root.add(m);
    }
    this.root.add(groundMesh(W, H, { map: pics.asphalt, normalMap: pics.asphaltN }));
    H.puddles.slice(0, N_PUDDLES).forEach((p, i) => U.uHP.value[i].set(p.x, p.z, p.d));
    U.uHLine.value.set(H.line.dash, H.line.gap, H.line.from, H.line.w);

    // ---- the lights' places: the rune before the stone's front, the ring in the platform's middle, the lit lamps
    const st = H.stone, sx = Math.sin(st.yaw), sz = Math.cos(st.yaw), lit = H.lamps.filter(l => l.lit).slice(0, 4);
    this.lights = [
      { kind: 'rune', at: [st.x + sx * 2.4, st.y + st.h * 0.4, st.z + sz * 2.4], reach: L.rune.reach, k: L.rune.k, shape: [st.y + 0.6, st.y + st.h * 0.8, 0.7, 0.5] },
      { kind: 'rune', at: [st.x, st.y + 0.45, st.z], reach: L.ring.reach, k: L.ring.k, shape: [st.y - 0.4, st.y + 0.9, st.base * 0.4, 0.12] },
      ...lit.map(l => ({ kind: 'lamp', at: [l.x + Math.sin(l.yaw) * L.lamp.head, l.y + l.h - 0.35, l.z + Math.cos(l.yaw) * L.lamp.head], reach: L.lamp.reach, k: L.lamp.k, shape: [l.y + l.h - 0.9, l.y + l.h - 0.1, 0.45, 0.6] })),
    ];
    this.lights.forEach((l, i) => (U.uHL.value[i].set(l.at[0], l.at[1], l.at[2], l.reach), U.uHS.value[i].set(...l.shape)));

    // ---- what glows by night: the rune and the lamps' glass once more (the glow's pass), halos, the mist at the stone's foot
    this.glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.rune2 = new Heap();
    for (const name of ['stone', 'platform']) for (const o of parts[name] || []) if (o.material.name === 'rune') {
      E.set(0, st.yaw, 0);
      M.compose(V.set(st.x - at.x, st.y + (name === 'stone' ? 0.1 : -0.04), st.z - at.z), Q.setFromEuler(E), S.setScalar(name === 'stone' ? st.h / MODELLED : 1));
      this.rune2.add(o.geometry, M);
    }
    this.glow.add(this.rune2.mesh(this.glowMat, 'harbour-rune-glow'));
    const halo = (pts, size, color) => {
      const m = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)), new THREE.PointsMaterial({ map: glowTex, color, size, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.frustumCulled = false;
      this.glow.add(m);
      return m.material;
    };
    const rel = p => [p[0] - at.x, p[1], p[2] - at.z];
    this.lampHalo = halo(this.lights.filter(l => l.kind === 'lamp').map(l => rel([l.at[0], l.at[1] - 0.1, l.at[2]])), L.halo.lamp, new THREE.Color(...L.lamp.c));
    this.runeHalo = halo([rel([st.x + sx * 1.2, st.y + st.h * 0.6, st.z + sz * 1.2])], L.halo.rune, new THREE.Color(...L.rune.c));
    const mist = [];
    for (let i = 0; i < 14; i++) {
      const a = rnd(i + 5) * 6.283, r = 1.6 + rnd(i + 17) * (st.base * 0.5 - 1.4);
      mist.push(rel([st.x + Math.cos(a) * r, st.y + 0.25 + rnd(i + 23) * 0.9, st.z + Math.sin(a) * r]));
    }
    this.mist = halo(mist, L.halo.mist, new THREE.Color(...L.rune.c));

    // ---- Город Надежды far off: its picture stands at the town's place, facing the port, with no haze
    const C = L.city, hx = H.hope.x, hz = H.hope.z, face = Math.atan2(at.x - hx, at.z - hz);
    this.cityU = { map: { value: pics.skyline }, uNight: { value: 0 }, uFade: { value: 1 }, uDay: { value: new THREE.Color(...C.day) }, uDark: { value: new THREE.Color(...C.night) }, uLights: { value: C.lights } };
    const city = new THREE.Mesh(new THREE.PlaneGeometry(C.w, C.h).translate(0, C.h / 2, 0), new THREE.ShaderMaterial({
      uniforms: this.cityU, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      // (the body: the far haze's blue by day, all but black by night; the lights and their glow are added by night)
      fragmentShader: `uniform sampler2D map; uniform float uNight, uFade, uLights; uniform vec3 uDay, uDark; varying vec2 vUv;
        void main() { vec4 t = texture2D( map, vUv ); float a = t.a * uFade * mix( 0.3, 0.97, uNight );
          gl_FragColor = vec4( mix( uDay, uDark, uNight ) * a + t.rgb * t.rgb * uLights * uNight * uNight * uFade, a );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    city.position.set(hx - at.x, W.groundAt(hx, hz) - C.under, hz - at.z);
    city.rotation.y = face;
    city.name = 'harbour-city';
    city.frustumCulled = false;
    city.renderOrder = -2;
    city.onBeforeRender = (_r, scene, camera) => {
      const d = Math.hypot(camera.position.x - hx, camera.position.z - hz);
      this.cityU.uFade.value = Math.max(0, Math.min(1, (d - C.fade[0]) / (C.fade[1] - C.fade[0])));
      if (!this.sun) scene.traverse(o => o.isDirectionalLight && o.castShadow && (this.sun = o));
      // (the sky a puddle mirrors: the horizon's colour is the haze's, the sky's own over it)
      if (scene.fog) U.uHSky.value.copy(scene.fog.color);
      if (scene.background && scene.background.isColor) U.uHZen.value.copy(scene.background);
      else U.uHZen.value.copy(U.uHSky.value).multiplyScalar(0.6);
    };
    this.root.add(city);
    this.update(0, 0);
  }

  /** All that is drawn (for the shaders' building: stream-loader.js built). */
  get things() {
    return [this.root, this.glow];
  }

  /** @param {number} night  0 day … 1 night (the sky's) @param {number} t  s */
  update(night, t) {
    const L = LOOK, n = night * night * (3 - 2 * night), pulse = 0.92 + 0.08 * Math.sin(t * 1.7);
    U.uHT.value = t * 0.35;
    this.lights.forEach((l, i) => {
      const lamp = l.kind === 'lamp', k = (lamp ? n : L.rune.day + (1 - L.rune.day) * n) * l.k * (lamp ? 1 : pulse), c = lamp ? L.lamp.c : L.rune.c;
      U.uHC.value[i].setRGB(c[0] * k, c[1] * k, c[2] * k);
    });
    if (this.sun) {
      // (the light in the sky: the sun, and by night the moon: its glint in the puddles)
      U.uHMoon.value.copy(this.sun.position).sub(this.sun.target.position).normalize();
      U.uHMoonC.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * L.moon);
    }
    const gr = L.glow.rune[0] + (L.glow.rune[1] - L.glow.rune[0]) * n, gl = L.glow.lamp[0] + (L.glow.lamp[1] - L.glow.lamp[0]) * n;
    this.runeMat.color.setRGB(L.rune.c[0] * gr * pulse, L.rune.c[1] * gr * pulse, L.rune.c[2] * gr * pulse);
    this.lampMat.color.setRGB(L.lamp.c[0] * gl + 0.3 * gl, (L.lamp.c[1] + 0.2) * gl, (L.lamp.c[2] + 0.25) * gl);
    this.cityU.uNight.value = n;
    U.uHFill.value.setRGB(L.fill[0] * n, L.fill[1] * n, L.fill[2] * n);
    // (what glows is hidden by day: while any of it is seen the glow's pass is drawn)
    this.glow.visible = n > 0.03;
    this.glowMat.opacity = 0.1 * n * pulse;
    this.glowMat.color.setRGB(...L.rune.c);
    this.lampHalo.opacity = 0.35 * n;
    this.runeHalo.opacity = 0.05 * n * pulse;
    this.mist.opacity = 0.035 * n * (0.8 + 0.2 * Math.sin(t * 0.9 + 1));
  }
}

/** The port's view, its files fetched: null on a map with no port. @param W  the map */
export async function harbourView(W) {
  if (!W.harbour) return null;
  const pics = {}, wait = [];
  for (const [k, [file, colour]] of Object.entries(PICS))
    wait.push(stream.pic(DIR + file, PRIO.near).then(tex => {
      tex.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.flipY = false; // (the model's own way of counting a picture's rows: glTF's)
      if (k !== 'signs' && k !== 'skyline') tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 4;
      pics[k] = tex;
    }, () => (pics[k] = null)));
  const gltf = await stream.glb(MODEL, PRIO.near);
  await Promise.all(wait);
  if (pics.skyline) pics.skyline.flipY = true;
  const view = new HarbourView(W, pics, gltf);
  await Promise.all(Object.values(pics).map(tex => (tex ? stream.send(tex) : null)));
  return view;
}
