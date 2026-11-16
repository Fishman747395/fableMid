// The fixed things of the world drawn from the shared layout (shared/world.js): the city, the highways (ribbons lying on
// the hills), the villages with their gas stations, the boss arenas and the water. The ground and the trees are streamed
// by client/terrain.js.
import * as THREE from 'three';
import { buildOuter, motorwayTexture } from './scene-outer.js';
import { glowTex } from './fx.js';
import { addStill } from './still.js';
import { LIGHT, TONES } from './daynight.js';
import { paintWater } from './paint.js';

const mat = (c, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

export function makeRenderer(canvas) {
  // high-performance: a laptop with two video cards gives a page the weak built-in one unless it asks for the other
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  // PCF, not PCFSoft: in r160 only PCF (and VSM) blur a shadow's edge by the light's shadow.radius
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = TONES[LIGHT.tone];
  renderer.toneMappingExposure = LIGHT.exposure;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9cc3e6);
  scene.fog = new THREE.Fog(0x9cc3e6, 230, 880);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1500);
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();
  scene.add(new THREE.HemisphereLight(0xdbeeff, 0x4a4436, 0.9));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 420 });
  // With no bias every lit wall shadowed itself in specks
  // (shadow acne), worst under the low moon at night: a small depth bias and a push along the normal (gfx.js sets it per map size)
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);
  return { renderer, scene, camera, sun };
}

// asphalt with white edge lines and a dashed yellow centre line; v runs along the road (one repeat = 8 m)
export function roadTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#3d4045';
  x.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 260; i++) {
    x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.08)';
    x.fillRect(Math.random() * 64, Math.random() * 128, 2, 2);
  }
  x.fillStyle = '#e8e8e8';
  x.fillRect(3, 0, 2, 128);
  x.fillRect(59, 0, 2, 128);
  x.fillStyle = '#f2d24b';
  x.fillRect(31, 0, 2, 64);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function buildScene(scene, W) {
  // what never moves (houses, gas stations, wrecks, stones, campfire logs) is gathered here and joined at the end into a few
  // meshes a square of the map (client/still.js); what changes later (water, a fire's glow) goes to the scene itself
  const still = new THREE.Group();
  const box = (w, h, d, x, y, z, material, cast = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    still.add(m);
    return m;
  };

  // ================= roads: ribbons lying on the ground (on a bridge — on its deck) =================
  const rtex = roadTexture(), mtex = motorwayTexture();
  W.roads.filter(r => !r.city).forEach((rd, ri) => {
    const n = rd.pts.length, pos = new Float32Array(n * 3 * 3), uv = new Float32Array(n * 3 * 2), idx = [];
    for (let i = 0; i < n; i++) {
      const [x, z] = rd.pts[i], [tx, tz] = rd.tan[i], lx = -tz, lz = tx, half = rd.w / 2, deck = rd.deck && rd.deck[i];
      for (let s = 0; s < 3; s++) {
        const o = (s - 1) * half, px = x + lx * o, pz = z + lz * o, k = i * 3 + s;
        pos.set([px, (deck ? rd.hs[i] : W.groundAt(px, pz)) + 0.07 + ri * 0.004, pz], k * 3);
        uv.set([s / 2, rd.len[i] / 8], k * 2);
      }
      if (i < n - 1)
        for (let s = 0; s < 2; s++) {
          const a = i * 3 + s, b = a + 1, c = a + 3, d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: rd.motorway ? mtex : rtex, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 - Math.min(ri, 30), polygonOffsetUnits: -2 - Math.min(ri, 30), side: THREE.DoubleSide }));
    m.receiveShadow = true;
    scene.add(m);
  });

  // ================= the city: drawn in chunks by client/city-chunks.js (the metropolis) =================
  const buildingMats = []; // (the windows of the new lands' cities are lit by client/daynight.js; Mid-City's by its own shader)

  // ================= villages =================
  const walls = [0xe8dcc0, 0xc9b28a, 0xb0c4d8, 0xd8b0a0, 0xe0e0d0].map(c => mat(c, 0.9));
  const roofs = [0x8a3a2a, 0x5a4a3a, 0x3a4a5a, 0x6a2a2a].map(c => mat(c, 0.8));
  const door = mat(0x4a3424, 0.8), glass = new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.2, metalness: 0.3 });
  for (const hs of W.houses) {
    box(hs.w, hs.h, hs.d, hs.x, hs.y + hs.h / 2, hs.z, walls[hs.wall]);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4), roofs[hs.roof]);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(hs.w * 1.08, 2.2, hs.d * 1.08);
    roof.position.set(hs.x, hs.y + hs.h + 1.1, hs.z);
    roof.castShadow = true;
    still.add(roof);
    box(1.1, 2, 0.1, hs.x, hs.y + 1, hs.z + hs.d / 2 + 0.03, door, false);
    for (const sx of [-1, 1]) box(1.2, 1, 0.08, hs.x + sx * hs.w * 0.28, hs.y + hs.h * 0.6, hs.z + hs.d / 2 + 0.03, glass, false);
  }
  const signTex = text => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 48;
    const x = c.getContext('2d');
    x.fillStyle = '#c62828';
    x.fillRect(0, 0, 256, 48);
    x.fillStyle = '#fff';
    x.font = 'bold 26px system-ui,sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(text, 128, 25);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const white = mat(0xf2f2f2, 0.6), red = mat(0xc62828, 0.6), black = mat(0x111111);
  for (const st of W.stations) {
    const g = new THREE.Group();
    g.position.set(st.x, st.y, st.z);
    g.rotation.y = st.yaw;
    const part = (w, h, d, x, y, z, m, cast = true) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      p.position.set(x, y, z);
      p.castShadow = cast;
      p.receiveShadow = true;
      g.add(p);
      return p;
    };
    // local axes: +z along the road, +x away from it (times st.away)
    const ax = st.away;
    part(7.4, 0.5, 10.4, 0, 4.9, 0, white);
    part(7.5, 0.25, 10.5, 0, 4.55, 0, red);
    for (const [u, w] of [[-4.5, -3], [4.5, -3], [-4.5, 3], [4.5, 3]]) part(0.3, 4.6, 0.3, -w * ax, 2.3, u, white);
    for (const u of [-2, 2]) {
      part(0.7, 1.5, 0.7, 0, 0.75, u, red);
      part(0.5, 0.35, 0.05, 0, 1.15, u + 0.36, black);
    }
    part(8, 3.6, 8, 10 * ax, 1.8, 0, white);
    part(8.1, 0.6, 8.1, 10 * ax, 3.7, 0, red);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshBasicMaterial({ map: signTex('АЗС · ' + (W.villages.find(v => v.id === st.village) || {}).name) }));
    sign.position.set(3.75 * -ax, 4.85, 0);
    sign.rotation.y = -ax * Math.PI / 2;
    g.add(sign);
    still.add(g);
  }

  // ================= the kiosk of Mid-City (the shop: F next to it) =================
  if (W.kiosk) {
    const K = W.kiosk, g = new THREE.Group();
    g.position.set(K.x, K.y, K.z);
    g.rotation.y = -Math.PI / 2; // the counter looks west, at the northern highway
    const part = (w, h, d, x, y, z, m) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      p.position.set(x, y, z);
      p.castShadow = p.receiveShadow = true;
      g.add(p);
      return p;
    };
    const wood = mat(0x8a5a32, 0.8), stripeA = mat(0xd9332b, 0.6), stripeB = mat(0xf4efe4, 0.6);
    part(3, 2.4, 2.4, 0, 1.2, 0, wood);
    part(3.1, 0.12, 0.5, 0, 1.15, 1.35, mat(0x5a3a1a)); // the counter
    for (let i = 0; i < 6; i++) part(0.52, 0.08, 1.4, -1.3 + i * 0.52, 2.55 - 0.0, 1.6, i % 2 ? stripeB : stripeA).rotation.x = -0.35; // the awning
    part(3.2, 0.25, 2.6, 0, 2.5, 0, mat(0x3a2a1a));
    // a lamp of green light and the sign
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshBasicMaterial({ color: 0x7dff9a }));
    glow.position.set(0, 2.85, 1.2);
    g.add(glow);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.55), new THREE.MeshBasicMaterial({ map: signTex('ЛАВКА · $') }));
    sign.position.set(0, 3.0, 1.32);
    g.add(sign);
    still.add(g);
  }

  // ================= Лысая гора: a sign where the serpentine leaves the southern road =================
  {
    const rd = W.roads.find(r => r.mountain), p = rd.pts[2], q = rd.pts[0], tx = rd.tan[2][0], tz = rd.tan[2][1];
    const x = p[0] + tz * (rd.w / 2 + 2.5), z = p[1] - tx * (rd.w / 2 + 2.5), y = W.groundAt(x, z), yaw = Math.atan2(q[0] - p[0], q[1] - p[1]);
    const wood = mat(0x5b3a22, 1);
    for (const s of [-1.3, 1.3]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.2, 0.15), wood);
      post.position.set(x + Math.cos(yaw) * s, y + 1.6, z - Math.sin(yaw) * s);
      still.add(post);
    }
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 160;
    const k = c.getContext('2d');
    k.fillStyle = '#2e5a3a';
    k.fillRect(0, 0, 512, 160);
    k.strokeStyle = '#fff';
    k.lineWidth = 6;
    k.strokeRect(8, 8, 496, 144);
    k.fillStyle = '#fff';
    k.textAlign = 'center';
    k.font = 'bold 54px system-ui,sans-serif';
    k.fillText('ЛЫСАЯ ГОРА ⛰', 256, 72);
    k.font = 'bold 32px system-ui,sans-serif';
    k.fillText(`вершина ${Math.round(W.mountain.top)} м · серпантин ${(rd.len[rd.len.length - 1] / 1000).toFixed(1)} км`, 256, 122);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.06), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
    sign.position.set(x, y + 2.6, z);
    sign.rotation.y = yaw;
    still.add(sign);
  }

  // ================= boss arenas =================
  const rust = [0x7a4a2a, 0x5b5b55, 0x8a3a2a, 0x4a5a6a].map(c => mat(c, 1));
  for (const w of W.wrecks)
    for (let k = 0; k < w.stack; k++) {
      const m = rust[(w.color + k) % 4], g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(w.w, 0.9, w.d), m);
      body.position.y = 0.45;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(w.w * (w.w > w.d ? 0.5 : 0.85), 0.55, w.d * (w.w > w.d ? 0.85 : 0.5)), m);
      cab.position.y = 1.15;
      body.castShadow = cab.castShadow = true;
      g.add(body, cab);
      g.position.set(w.x, w.y + k * 1.25, w.z);
      g.rotation.y = k ? 0.15 : 0;
      g.rotation.z = k ? 0.08 : 0;
      still.add(g);
    }
  const tireGeo = new THREE.TorusGeometry(0.45, 0.2, 8, 14);
  tireGeo.rotateX(Math.PI / 2);
  const tireMat = mat(0x1c1c1c, 0.9);
  for (const t of W.tires)
    for (let k = 0; k < t.n; k++) {
      const m = new THREE.Mesh(tireGeo, tireMat);
      m.position.set(t.x, t.y + 0.2 + k * 0.4, t.z);
      m.castShadow = true;
      still.add(m);
    }
  const deadGeo = new THREE.CylinderGeometry(0.12, 0.3, 6, 6);
  deadGeo.translate(0, 3, 0);
  const deadMat = mat(0x3a332c, 1);
  for (const d of W.deadTrees) {
    const m = new THREE.Mesh(deadGeo, deadMat);
    m.position.set(d.x, d.y - 0.2, d.z);
    m.scale.setScalar(d.s);
    m.rotation.set(0.08 * Math.sin(d.rot), d.rot, 0.08 * Math.cos(d.rot));
    m.castShadow = true;
    still.add(m);
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 2.4, 5), deadMat);
    br.position.set(d.x + Math.cos(d.rot) * 0.7, d.y + 4 * d.s, d.z + Math.sin(d.rot) * 0.7);
    br.rotation.set(0, d.rot, 0.9);
    still.add(br);
  }
  const stoneMat = mat(0x8c8676, 1), darkStone = mat(0x3d3842, 1);
  for (const s of W.stones) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.1, s.h, 0.8), s.dark ? darkStone : stoneMat);
    m.position.set(s.x, s.y + s.h / 2 - 0.2, s.z);
    m.rotation.y = s.rot;
    m.castShadow = true;
    still.add(m);
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), s.dark ? darkStone : stoneMat);
    head.position.set(s.x, s.y + s.h + 0.2, s.z);
    still.add(head);
  }

  // ================= water =================
  const water = paintWater(new THREE.MeshStandardMaterial({ color: 0x3d6f86, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.88 })); // (a painted look: it mirrors the sky)
  const swampWater = new THREE.MeshStandardMaterial({ color: 0x3b4a32, roughness: 0.2, metalness: 0.05, transparent: true, opacity: 0.9 });
  for (const p of W.ponds) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(p.wr, p.lake ? 96 : 40), p.lake ? water : swampWater);
    m.rotation.x = -Math.PI / 2;
    m.position.set(p.x, p.wy, p.z);
    m.receiveShadow = true;
    scene.add(m);
  }

  // ================= campfires of the camps with people =================
  const logMat = mat(0x4a2e1a, 1), ringMat = mat(0x777777, 1);
  const fires = W.fires.map(f => {
    // the witches' bonfire on the summit of Лысая гора is three times a campfire, and burns green-gold
    const y = W.groundAt(f.x, f.z), S = f.big ? 2.6 : 1;
    for (let k = 0; k < (f.big ? 4 : 2); k++) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * S, 0.12 * S, 1.4 * S, 6), logMat);
      l.rotation.set(f.big ? 0.5 : 0, k * (f.big ? 0.8 : 1.6), Math.PI / 2);
      l.position.set(f.x, y + 0.15 * S, f.z);
      still.add(l);
    }
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 * S, 0), ringMat);
      s.position.set(f.x + Math.cos(a) * 0.9 * S, y + 0.12 * S, f.z + Math.sin(a) * 0.9 * S);
      still.add(s);
    }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: f.big ? 0xb8ff6a : 0xff8a2a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    glow.scale.set(3.5 * S, 3.5 * S, 1);
    glow.position.set(f.x, y + 0.8 * S, f.z);
    scene.add(glow);
    return { x: f.x, y, z: f.z, glow, big: f.big };
  });
  addStill(THREE, scene, still);
  // ================= the new lands: the two cities, the bridges, the rivers, the sea (client/scene-outer.js) =================
  const outer = W.cities && W.cities.length > 1 ? buildOuter(scene, W) : null;
  if (outer) buildingMats.push(...outer.mats);
  return { fires, buildingMats, outer };
}
