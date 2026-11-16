// The new lands' things to see: Порт-Мид and Песковегас (their streets, buildings, the docks with containers and cranes,
// the Strip with its casinos, the pyramid and the tower), the lighthouse, the rivers, the sea, and the bridges — over the rivers and
// the gorges, the flyovers over the roads, the suspension bridge over the bay. A city's buildings are one merged mesh (one draw),
// and whatever is far from the camera is hidden.
import * as THREE from 'three';
import { glowTex } from './fx.js';
import { nearPlants } from './plants.js';
import { plantShapes } from './terrain.js';
import { paintWater } from './paint.js';

const mat = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const PAL = [0xb5651d, 0x8c8c8c, 0xd9c7a3, 0x7a8fa6, 0xa34a3a, 0xc9b27c, 0x6b7b6e, 0xe0dcd2, 0x6d7b84, 0x8a5a3a, 0x1a1a22, 0xdedede, 0xf2e6c8, 0xe6c89a, 0xd9b38c, 0xf0d8c0];

// boxes (and other shapes) put together into one geometry with vertex colours; windows: the uv of the walls spans the window texture
class Merger {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
    this.idx = [];
    this.n = 0;
  }
  add(geo, m4, color, win = null) {
    const g = geo.clone().applyMatrix4(m4), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index;
    const c = new THREE.Color(color);
    for (let i = 0; i < P.count; i++) {
      this.pos.push(P.getX(i), P.getY(i), P.getZ(i));
      this.nor.push(N.getX(i), N.getY(i), N.getZ(i));
      const face = i >> 2;
      if (win && U && face !== 2 && face !== 3) this.uv.push(U.getX(i) * (face < 2 ? win[1] : win[0]), U.getY(i) * win[2]);
      else this.uv.push(0.02, 0.02); // the roof, the floor: no windows
      this.col.push(c.r, c.g, c.b);
    }
    if (I) for (let i = 0; i < I.count; i++) this.idx.push(I.getX(i) + this.n);
    else for (let i = 0; i < P.count; i++) this.idx.push(i + this.n);
    this.n += P.count;
    g.dispose();
  }
  box(w, h, d, x, y, z, color, yaw = 0, win = null, pitch = 0) {
    const m4 = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
    this.add(Merger.BOX(w, h, d), m4, color, win);
  }
  mesh(material, cast = true) {
    if (!this.n) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  }
}
const boxCache = new Map();
Merger.BOX = (w, h, d) => {
  const k = w + ',' + h + ',' + d;
  let g = boxCache.get(k);
  if (!g) {
    if (boxCache.size > 400) boxCache.clear();
    boxCache.set(k, (g = new THREE.BoxGeometry(w, h, d)));
  }
  return g;
};

const canvasTex = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const windowsTex = () => {
  const t = canvasTex(64, 128, x => {
    x.fillStyle = '#fff';
    x.fillRect(0, 0, 64, 128);
    x.fillStyle = '#2c3a4a';
    for (let yy = 6; yy < 128; yy += 16) for (let xx = 6; xx < 64; xx += 16) x.fillRect(xx, yy, 9, 10);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
// a neon sign: bright letters on black, a frame of bulbs
const neonTex = (text, col) =>
  canvasTex(512, 128, x => {
    x.fillStyle = '#0b0b10';
    x.fillRect(0, 0, 512, 128);
    x.strokeStyle = col;
    x.lineWidth = 6;
    x.strokeRect(8, 8, 496, 112);
    x.fillStyle = '#fff6d0';
    for (let i = 16; i < 500; i += 22) {
      x.beginPath();
      x.arc(i, 8, 3, 0, 7);
      x.arc(i, 120, 3, 0, 7);
      x.fill();
    }
    x.shadowColor = col;
    x.shadowBlur = 18;
    x.fillStyle = col;
    x.font = 'bold 60px system-ui,sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(text, 256, 66, 470);
  });
const roadTex = (motorway) => {
  const t = canvasTex(128, 64, x => {
    x.fillStyle = '#3a3d42';
    x.fillRect(0, 0, 128, 64);
    x.fillStyle = '#e8e8e8';
    x.fillRect(3, 0, 2, 64);
    x.fillRect(123, 0, 2, 64);
    if (motorway) {
      for (const u of [33, 93]) x.fillRect(u, 0, 2, 26);
      x.fillStyle = '#f2d24b';
      x.fillRect(61, 0, 2, 64);
      x.fillRect(65, 0, 2, 64);
    } else {
      x.fillStyle = '#f2d24b';
      x.fillRect(63, 0, 2, 30);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
};
export const motorwayTexture = () => roadTex(true);

export function buildOuter(scene, W) {
  const groups = []; // [{g, x, z, r}] hidden when the camera is far
  const extraMats = []; // the windows lit at night (client/daynight.js)
  const anim = { neon: [], beams: [], lighthouse: null };
  const winTex = windowsTex();
  const shapes = plantShapes();
  const grp = (x, z, r) => {
    const g = new THREE.Group();
    scene.add(g);
    groups.push({ g, x, z, r });
    return g;
  };
  const CELL = W.CELL, BLOCK = W.BLOCK;

  // ================= the cities =================
  for (const c of W.cities.slice(1)) {
    const G = grp(c.x, c.z, Math.hypot(c.Rx, c.Rz) + 2400);
    const y = c.y;
    // the street level: asphalt; the blocks: sidewalks; the parks: grass
    const flat = new THREE.Mesh(new THREE.PlaneGeometry(2 * c.Rx + 2, 2 * c.Rz + 2), mat(0x3a3d42, 0.95));
    flat.rotation.x = -Math.PI / 2;
    flat.position.set(c.x, y + 0.02, c.z);
    flat.receiveShadow = true;
    G.add(flat);
    const ground = new Merger();
    for (const b of c.blocks) ground.box(BLOCK, 0.25, BLOCK, b.cx, y + 0.125, b.cz, 0xa9a59c);
    for (const p of c.parks) ground.box(BLOCK - 6, 0.3, BLOCK - 6, p.cx, y + 0.15, p.cz, 0x5f8f4a);
    if (c.docks) {
      const D = c.docks;
      ground.box(2 * D.hx, 0.2, 2 * D.hz, D.x, y + 0.1, D.z, 0x8f9192);
      // the quay's edge: yellow paint, bollards
      ground.box(2 * D.hx, 0.25, 0.6, D.x, y + 0.2, D.quay - 0.4, 0xf2c94c);
      for (let x = D.x - D.hx + 6; x < D.x + D.hx; x += 14) ground.box(0.5, 0.7, 0.5, x, y + 0.45, D.quay - 1.2, 0x23272b);
    }
    const gm = ground.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), false);
    G.add(gm);
    // the dashes down the middle of the streets
    {
      const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.25, 3), new THREE.MeshBasicMaterial({ color: 0xf2d24b }), 3000);
      let di = 0;
      const m4 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
      const qa = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), qb = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, Math.PI / 2));
      for (let k = 0; k <= c.nx; k++) for (let t = -c.hz; t < c.hz; t += 7) dash.setMatrixAt(di++, m4.compose(new THREE.Vector3(c.x - c.hx + k * CELL, y + 0.03, c.z + t), qa, one));
      for (let k = 0; k <= c.nz; k++) for (let t = -c.hx; t < c.hx; t += 7) dash.setMatrixAt(di++, m4.compose(new THREE.Vector3(c.x + t, y + 0.03, c.z - c.hz + k * CELL), qb, one));
      dash.count = di;
      G.add(dash);
    }
    // the buildings: one mesh with windows (lit at night), the special ones on their own
    const bm = new Merger(), roofs = new Merger();
    for (const b of c.buildings) {
      if (b.kind === 'pyramid' || b.kind === 'tower') continue;
      const win = b.kind === 'warehouse' ? null : [Math.max(1, Math.round(b.w / 5)), Math.max(1, Math.round(b.d / 5)), Math.max(1, Math.round(b.h / 5))];
      bm.box(b.w, b.h, b.d, b.x, b.y + b.h / 2, b.z, PAL[b.color], 0, win);
      if (b.kind === 'warehouse') {
        // a ridged roof, big doors to the docks
        roofs.box(b.w + 0.6, 1.4, b.d + 0.6, b.x, b.y + b.h + 0.4, b.z, 0x55606a);
        for (let k = -1; k <= 1; k++) roofs.box(6, 5, 0.3, b.x + k * 14, b.y + 2.5, b.z + b.d / 2 + 0.1, 0x3a4048);
      } else if (b.kind === 'casino') {
        roofs.box(b.w + 1, 1.2, b.d + 1, b.x, b.y + b.h + 0.6, b.z, 0xd4af37);
        roofs.box(b.w * 0.6, 0.8, 2.5, b.x, b.y + 4.2, b.z + 0, 0xd4af37);
      } else roofs.box(b.w * 0.5, 1.5, b.d * 0.5, b.x, b.y + b.h + 0.75, b.z, 0x555555);
    }
    const bmat = new THREE.MeshStandardMaterial({ vertexColors: true, map: winTex, roughness: 0.85 });
    extraMats.push(bmat);
    G.add(bm.mesh(bmat));
    const rm = roofs.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.2 }));
    if (rm) G.add(rm);
    for (const b of c.buildings) {
      if (b.kind === 'pyramid') {
        // the black glass pyramid with a beam of light from its top
        const p = new THREE.Mesh(new THREE.ConeGeometry((b.w / 2) * Math.SQRT2, b.h, 4), new THREE.MeshStandardMaterial({ color: 0x15151c, roughness: 0.15, metalness: 0.8 }));
        p.rotation.y = Math.PI / 4;
        p.position.set(b.x, b.y + b.h / 2, b.z);
        p.castShadow = true;
        G.add(p);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.2, 900, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff6d0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
        beam.position.set(b.x, b.y + b.h + 450, b.z);
        G.add(beam);
        anim.beams.push(beam);
      } else if (b.kind === 'tower') {
        const white = mat(0xe6e6e6, 0.5, 0.2);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3, 4.5, b.h, 12), white);
        shaft.position.set(b.x, b.y + b.h / 2, b.z);
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(13, 10, 12, 16), mat(0x9aa4ad, 0.3, 0.5));
        pod.position.set(b.x, b.y + b.h - 6, b.z);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(13.2, 0.5, 6, 32), new THREE.MeshBasicMaterial({ color: 0xff3d8b }));
        ring.rotation.x = Math.PI / 2;
        ring.position.set(b.x, b.y + b.h - 6, b.z);
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.6, 30, 6), white);
        mast.position.set(b.x, b.y + b.h + 15, b.z);
        shaft.castShadow = pod.castShadow = true;
        G.add(shaft, pod, ring, mast);
        anim.neon.push({ face: ring, glow: null, base: 0xff3d8b });
      }
    }
    // the casinos' neon signs, facing the Strip
    for (const s of c.signs) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(18, 4.5), new THREE.MeshBasicMaterial({ map: neonTex(s.text, s.col), side: THREE.DoubleSide }));
      m.position.set(s.x, s.y + 9, s.z);
      m.rotation.y = (s.face * Math.PI) / 2;
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(s.col), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
      glow.scale.set(26, 10, 1);
      glow.position.set(s.x + s.face * 0.6, s.y + 9, s.z);
      G.add(m, glow);
      anim.neon.push({ face: m, glow });
    }
    // street lamps, palms in the parks
    const lm = new Merger();
    for (const l of c.lamps) {
      lm.box(0.2, 6, 0.2, l.x, l.y + 3, l.z, 0x333333);
      lm.box(1.4, 0.2, 0.4, l.x - l.ox * 0.6, l.y + 6, l.z, 0x333333);
    }
    G.add(lm.mesh(mat(0xffffff, 0.6)));
    if (c.trees.length) {
      const im = new THREE.InstancedMesh(shapes.palm, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), c.trees.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
      c.trees.forEach((t, i) => im.setMatrixAt(i, m4.compose(new THREE.Vector3(t.x, y + 0.25, t.z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.7), new THREE.Vector3(1.1, 1.1, 1.1))));
      im.castShadow = true;
      G.add(im);
      nearPlants.track(im, 'palm');
    }
    // the docks: containers, the gantry cranes
    if (c.containers.length) {
      const cm = new Merger();
      for (const k of c.containers) for (let n = 0; n < k.n; n++) cm.box(12.2, 2.55, 2.45, k.x, k.y + 1.3 + n * 2.6, k.z, n % 2 ? new THREE.Color(k.col).multiplyScalar(0.8).getHex() : k.col);
      G.add(cm.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 })));
    }
    if (c.cranes.length) {
      const cr = new Merger();
      for (const k of c.cranes) {
        for (const lx of [-6, 6]) for (const lz of [-7, 7]) cr.box(1.2, k.h, 1.2, k.x + lx, k.y + k.h / 2, k.z + lz, 0xe0a020);
        for (const lx of [-6, 6]) cr.box(1.4, 1.6, 16, k.x + lx, k.y + k.h - 0.8, k.z, 0xe0a020);
        cr.box(14, 1.6, 1.4, k.x, k.y + k.h - 0.8, k.z - 7, 0xe0a020);
        cr.box(14, 1.6, 1.4, k.x, k.y + k.h - 0.8, k.z + 7, 0xe0a020);
        cr.box(3, 2.4, 70, k.x, k.y + k.h + 1.2, k.z + 20, 0xe0a020); // the boom out over the water
        cr.box(4, 3, 4, k.x, k.y + k.h - 3, k.z + 9, 0x37474f); // the cab
        cr.box(2.5, 1, 3, k.x, k.y + k.h - 0.2, k.z + 34, 0x37474f); // the trolley
      }
      G.add(cr.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.4 })));
    }
  }
  // ================= the lighthouse =================
  if (W.lighthouse) {
    const L = W.lighthouse, G = grp(L.x, L.z, 3000), m = new Merger();
    for (let k = 0; k < 6; k++) m.box(4.4 - k * 0.3, 5, 4.4 - k * 0.3, L.x, L.y + 2.5 + k * 5, L.z, k % 2 ? 0xc62828 : 0xf2f2f2);
    m.box(4.6, 0.5, 4.6, L.x, L.y + 30.25, L.z, 0x23272b);
    G.add(m.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })));
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 2.4, 10), new THREE.MeshBasicMaterial({ color: 0xfff2b0 }));
    lamp.position.set(L.x, L.y + 31.7, L.z);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(14, 260, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff6d0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    beam.geometry.translate(0, -130, 0);
    beam.rotation.z = Math.PI / 2;
    const piv = new THREE.Group();
    piv.position.set(L.x, L.y + 31.7, L.z);
    piv.add(beam);
    G.add(lamp, piv);
    anim.lighthouse = { piv, beam };
  }

  // ================= the bridges: decks, rails, piers; the suspension bridge's towers and cables =================
  for (const D of W.decks) {
    const rd = W.roads[D.ri], P = rd.pts, H = rd.hs, a = P[D.i0], b = P[D.i1];
    const G = grp((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + 2200);
    const m = new Merger(), concrete = D.kind === 'bay' ? 0xb0453a : 0x9c9a94, rail = D.kind === 'bay' ? 0xd0d0d0 : 0x7d8287;
    const wid = rd.w + 1.6;
    for (let i = D.i0; i < D.i1; i++) {
      const [x0, z0] = P[i], [x1, z1] = P[i + 1], len = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0);
      const h0 = H[i], h1 = H[i + 1], pitch = -Math.atan2(h1 - h0, len), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, mh = (h0 + h1) / 2;
      m.box(wid, 1.3, len + 0.4, mx, mh - 0.62, mz, concrete, yaw, null, pitch);
      for (const s of [-1, 1]) {
        const ox = Math.cos(yaw) * (wid / 2 - 0.2) * s, oz = -Math.sin(yaw) * (wid / 2 - 0.2) * s;
        m.box(0.35, 1.0, len + 0.4, mx + ox, mh + 0.5, mz + oz, rail, yaw, null, pitch);
      }
      // a pier every few segments where the ground is well below (not on another road: under a flyover the road goes on)
      if ((i - D.i0) % 4 === 2) {
        const g = W.groundAt(mx, mz), top = mh - 1.3;
        if (top - g > 2.5) {
          const under = W.roadNear(mx, mz, wid / 2 + 2, false);
          const clearOf = !under || under.road === rd || Math.abs((under.road.hs ? under.road.hs[0] : g) - mh) < 3;
          if (D.kind !== 'fly' || clearOf)
            for (const s of D.kind === 'bay' ? [0] : [-1, 1]) {
              const ox = Math.cos(yaw) * (wid / 2 - 2.2) * s, oz = -Math.sin(yaw) * (wid / 2 - 2.2) * s;
              m.box(D.kind === 'bay' ? 5 : 2.2, top - g + 1.5, 2.2, mx + ox, (top + g - 1.5) / 2, mz + oz, concrete, yaw);
            }
        }
      }
    }
    // the suspension bridge: two towers where the water begins and ends, the main cables between them, the hangers
    if (D.kind === 'bay') {
      let w0 = -1, w1 = -1;
      for (let i = D.i0; i <= D.i1; i++)
        if (W.seaAt(P[i][0], P[i][1])) {
          if (w0 < 0) w0 = i;
          w1 = i;
        }
      if (w0 >= 0 && w1 > w0) {
        const T = 58, towers = [w0, w1].map(i => ({ p: P[i], h: H[i], yaw: Math.atan2(rd.tan[i][0], rd.tan[i][1]) }));
        for (const t of towers) {
          const g = W.groundAt(t.p[0], t.p[1]);
          for (const s of [-1, 1]) {
            const ox = Math.cos(t.yaw) * (wid / 2 + 1.2) * s, oz = -Math.sin(t.yaw) * (wid / 2 + 1.2) * s;
            m.box(2.6, t.h + T - g, 2.6, t.p[0] + ox, (g + t.h + T) / 2, t.p[1] + oz, 0xb0453a, t.yaw);
          }
          for (const hh of [T - 2, T * 0.55]) m.box(wid + 5, 2, 2, t.p[0], t.h + hh, t.p[1], 0xb0453a, t.yaw);
        }
        const cab = new Merger();
        for (const s of [-1, 1]) {
          let prev = null;
          for (let i = w0; i <= w1; i++) {
            const f = (i - w0) / (w1 - w0), sag = T - 4 - (T - 6) * (1 - Math.pow(2 * f - 1, 2)), yaw = Math.atan2(rd.tan[i][0], rd.tan[i][1]);
            const ox = Math.cos(yaw) * (wid / 2 + 1.2) * s, oz = -Math.sin(yaw) * (wid / 2 + 1.2) * s;
            const q = new THREE.Vector3(P[i][0] + ox, H[i] + sag, P[i][1] + oz);
            if (prev) {
              const mid = prev.clone().add(q).multiplyScalar(0.5), L = prev.distanceTo(q);
              const o = new THREE.Object3D();
              o.position.copy(mid);
              o.lookAt(q);
              o.updateMatrix();
              cab.add(Merger.BOX(0.5, 0.5, L + 0.1), o.matrix, 0xb0453a);
            }
            if ((i - w0) % 2 === 0 && sag > 3) cab.box(0.12, sag - 1, 0.12, q.x, H[i] + (sag - 1) / 2 + 0.6, q.z, 0x666666);
            prev = q;
          }
        }
        G.add(cab.mesh(mat(0xffffff, 0.5, 0.3)));
      }
    }
    G.add(m.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })));
  }

  // ================= water: the rivers, the sea =================
  const river = paintWater(new THREE.MeshStandardMaterial({ color: 0x3a7a96, roughness: 0.15, metalness: 0.05, transparent: true, opacity: 0.86 })); // (a painted look: it mirrors the sky)
  for (const r of W.rivers) {
    const pos = [], idx = [];
    let n = 0;
    for (let i = 0; i < r.pts.length; i++) {
      const [x, z] = r.pts[i], a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(r.pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, hw = r.w / 2 + 1.5;
      pos.push(x + nx * hw, r.wl[i] + 0.05, z + nz * hw, x - nx * hw, r.wl[i] + 0.05, z - nz * hw);
      if (i > 0 && !W.seaAt(x, z)) idx.push(n - 2, n, n - 1, n - 1, n, n + 1);
      n += 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, river);
    m.receiveShadow = true;
    scene.add(m);
  }
  {
    const e = W.edge + 400, z0 = W.inner + 500, sea = new THREE.Mesh(new THREE.PlaneGeometry(2 * e, e - z0 + 400, 1, 1), paintWater(new THREE.MeshStandardMaterial({ color: 0x2a6688, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.92 })));
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, W.sea, (z0 + e + 400) / 2);
    sea.receiveShadow = true;
    scene.add(sea);
  }

  return {
    mats: extraMats,
    update(cam, t, night = 0) {
      for (const q of groups) q.g.visible = Math.hypot(q.x - cam.x, q.z - cam.z) < q.r;
      for (const N of anim.neon) {
        const off = Math.sin(t * 3 + N.face.id) > 0.97, k = off ? 0.4 : 0.55 + night * 0.45;
        if (N.base) N.face.material.color.setHex(N.base).multiplyScalar(k);
        else N.face.material.color.setScalar(k);
        if (N.glow) N.glow.material.opacity = off ? 0 : night * 0.5;
      }
      for (const b of anim.beams) b.material.opacity = night * 0.16;
      if (anim.lighthouse) {
        anim.lighthouse.piv.rotation.y = t * 0.8;
        anim.lighthouse.beam.material.opacity = night * 0.12;
      }
    },
  };
}
