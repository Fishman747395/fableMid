// The materials, the canvas textures and the bigger models of the GTA look of the map (client/gta-scene.js and its parts).
import { t } from '../i18n.js';
import * as THREE from 'three';

export const std = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
export const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export const letterTex = ch =>
  canvasTex(128, 160, (x, w, h) => {
    x.font = '900 150px system-ui, Arial, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = 'rgba(0,0,0,.18)';
    x.fillText(ch, w / 2 + 5, h / 2 + 10);
    x.fillStyle = '#f4f4f0';
    x.fillText(ch, w / 2, h / 2 + 6);
  });
// the slope of a stunt ramp: yellow and black stripes; the chevrons at its foot; a parcel's tape
export const stripeTex = () => {
  const t = canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#f2c200';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#1d1d1d';
    for (let k = -2; k < 4; k++) {
      x.beginPath();
      x.moveTo(k * 64, 0);
      x.lineTo(k * 64 + 32, 0);
      x.lineTo(k * 64 + 32 + 64, h);
      x.lineTo(k * 64 + 64, h);
      x.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
export const chevronTex = () =>
  canvasTex(128, 64, (x, w, h) => {
    x.fillStyle = '#d32f2f';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#fff';
    x.lineWidth = 9;
    for (const o of [24, 64, 104]) {
      x.beginPath();
      x.moveTo(o - 14, 10);
      x.lineTo(o + 6, 32);
      x.lineTo(o - 14, 54);
      x.stroke();
    }
  });
export const parcelTex = () =>
  canvasTex(64, 64, (x, w, h) => {
    x.fillStyle = '#9c7a48';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#e8d9a8';
    x.fillRect(26, 0, 12, h);
    x.fillRect(0, 26, w, 12);
  });
export const adCache = new Map();
export const adTex = (A, k) => adCache.get(A) || adCache.set(A, adTex0(A, k)).get(A);
export const adTex0 = (A, k) =>
  canvasTex(512, 256, (x, w, h) => {
    const [title, sub, bg, fg] = A;
    const g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, bg);
    g.addColorStop(1, '#000');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.globalAlpha = 0.12;
    x.fillStyle = fg;
    for (let i = 0; i < 9; i++) x.fillRect(((i * 97 + k * 31) % w) - 40, 0, 26, h);
    x.globalAlpha = 1;
    x.fillStyle = fg;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    let fs = 70;
    x.font = `900 ${fs}px system-ui, Arial, sans-serif`;
    while (x.measureText(title).width > w - 40 && fs > 30) x.font = `900 ${(fs -= 4)}px system-ui, Arial, sans-serif`;
    x.fillText(title, w / 2, h * 0.42);
    x.font = '600 34px system-ui, Arial, sans-serif';
    x.fillText(sub, w / 2, h * 0.75);
    x.strokeStyle = fg;
    x.lineWidth = 8;
    x.strokeRect(6, 6, w - 12, h - 12);
  });
export const signTex = (text, bg, fg, ico) =>
  canvasTex(512, 128, (x, w, h) => {
    x.fillStyle = bg;
    x.fillRect(0, 0, w, h);
    x.fillStyle = fg;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = '900 60px system-ui, Arial, sans-serif';
    x.fillText((ico ? ico + ' ' : '') + text, w / 2, h / 2 + 3);
  });


// a small plane: fuselage, wings, tail, a propeller (along +x)
export function makePlane(color, fly = false) {
  const g = new THREE.Group(), body = std(color, 0.4, 0.3), dark = std(0x263238, 0.5);
  const f = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.45, 8.5, 12), body);
  f.rotation.z = Math.PI / 2;
  const w = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 11), body);
  w.position.set(0.6, 0.3, 0);
  const tw = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.15, 3.6), body);
  tw.position.set(-3.8, 0.4, 0);
  const tf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.8, 0.15), std(0xd32f2f));
  tf.position.set(-3.8, 1.1, 0);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 1.1), new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.1, metalness: 0.4 }));
  cab.position.set(1.4, 0.7, 0);
  const prop = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 0.25), dark);
  prop.position.set(4.35, 0, 0);
  g.add(f, w, tw, tf, cab, prop);
  if (!fly)
    for (const z of [-1.4, 1.4]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.25, 10), dark);
      wh.rotation.x = Math.PI / 2;
      wh.position.set(1, -1, z);
      g.add(wh);
    }
  if (fly) g.traverse(o => o.material && (o.material = o.material.clone(), (o.material.fog = false)));
  g.traverse(o => o.isMesh && (o.castShadow = true));
  return g;
}

// the military base: a concrete apron, a fence with barbed wire and a gate, hangars, a control tower with a radar, barracks,
// watchtowers, a helicopter on its pad, a jet, tanks, trucks, the army's crate, a flag; a service road to the highway
export function buildFort(scene, W, F, anim, add, boxM) {
  const olive = std(0x4b5320, 0.8), olive2 = std(0x3d4419, 0.8), concrete = std(0x8f9192, 0.95), gray = std(0x6d7378, 0.6, 0.3), dark = std(0x23272b, 0.7);
  const G = (x, z) => W.groundAt(x, z);
  // the apron: a grid following the ground, a little over it
  {
    const st = 8, nx = Math.ceil((F.maxX - F.minX) / st), nz = Math.ceil((F.maxZ - F.minZ) / st), pos = [], idx = [];
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const x = F.minX + Math.min(i * st, F.maxX - F.minX), z = F.minZ + Math.min(j * st, F.maxZ - F.minZ);
        pos.push(x, G(x, z) + 0.07, z);
      }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, concrete);
    m.receiveShadow = true;
    scene.add(m);
  }
  // the service road
  if (F.access) {
    const A = F.access, l = Math.hypot(A.x1 - A.x0, A.z1 - A.z0), n = Math.max(2, Math.ceil(l / 6)), dx = (A.x1 - A.x0) / l, dz = (A.z1 - A.z0) / l, px = -dz * (A.w / 2), pz = dx * (A.w / 2);
    const pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const x = A.x0 + (A.x1 - A.x0) * (i / n), z = A.z0 + (A.z1 - A.z0) * (i / n);
      pos.push(x + px, G(x + px, z + pz) + 0.09, z + pz, x - px, G(x - px, z - pz) + 0.09, z - pz);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x3b3e42, roughness: 0.95, side: THREE.DoubleSide }));
    m.receiveShadow = true;
    scene.add(m);
  }
  // the fence: posts, chain-link panels, barbed wire on top, «СТОЙ!» signs
  {
    const net = new THREE.MeshStandardMaterial({ map: netTex(), transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.7, metalness: 0.4 });
    const postG = new THREE.CylinderGeometry(0.07, 0.07, 3.4, 6), posts = [];
    const warn = basic(0xffffff, { map: warnTex(), side: THREE.DoubleSide });
    let k = 0;
    // all the chain-link panels in one mesh (one draw call): a quad every 4 m following the ground
    const np = [], nu = [], ni = [];
    for (const S of F.fence) {
      const l = Math.hypot(S.x1 - S.x0, S.z1 - S.z0), n = Math.ceil(l / 4), dx = (S.x1 - S.x0) / l, dz = (S.z1 - S.z0) / l;
      for (let i = 0; i < n; i++) {
        const a = i * (l / n), b = (i + 1) * (l / n), x0 = S.x0 + dx * a, z0 = S.z0 + dz * a, x1 = S.x0 + dx * b, z1 = S.z0 + dz * b;
        const y0 = G(x0, z0), y1 = G(x1, z1), q = np.length / 3;
        np.push(x0, y0, z0, x1, y1, z1, x1, y1 + 2.9, z1, x0, y0 + 2.9, z0);
        nu.push(0, 0, 1, 0, 1, 1, 0, 1);
        ni.push(q, q + 1, q + 2, q, q + 2, q + 3);
        posts.push([x0, y0, z0]);
        if (k++ % 15 === 7) {
          const w = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), warn);
          w.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 1.5, (z0 + z1) / 2);
          w.rotation.y = Math.atan2(-dz, dx);
          scene.add(w);
        }
      }
      posts.push([S.x1, G(S.x1, S.z1), S.z1]);
      // the wire on top
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, l, 5), dark);
      wire.position.set((S.x0 + S.x1) / 2, (G(S.x0, S.z0) + G(S.x1, S.z1)) / 2 + 3.25, (S.z0 + S.z1) / 2);
      wire.rotation.set(Math.PI / 2, Math.atan2(dx, dz), 0, 'YXZ'); // the cylinder's axis along the fence
      scene.add(wire);
    }
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.Float32BufferAttribute(np, 3));
    ng.setAttribute('uv', new THREE.Float32BufferAttribute(nu, 2));
    ng.setIndex(ni);
    ng.computeVertexNormals();
    scene.add(new THREE.Mesh(ng, net));
    const im = new THREE.InstancedMesh(postG, gray, posts.length), M = new THREE.Matrix4();
    posts.forEach(([x, y, z], i) => im.setMatrixAt(i, M.makeTranslation(x, y + 1.7, z)));
    scene.add(im);
  }
  // the gate: a booth, a raised barrier, the big sign outside
  {
    const g = F.gate, b = F.booth, yaw = Math.atan2(g.vx, g.vz);
    const booth = new THREE.Group();
    const body = boxM(3, 2.6, 3, std(0xe9e4d8, 0.8));
    body.position.y = 1.3;
    const win = boxM(3.05, 0.9, 3.05, new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.1, metalness: 0.5 }));
    win.position.y = 1.7;
    const roof = boxM(3.6, 0.3, 3.6, olive2);
    roof.position.y = 2.75;
    booth.add(body, win, roof);
    add(booth, b.x, b.y, b.z);
    const arm = new THREE.Group(), bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 9), new THREE.MeshStandardMaterial({ map: barTex(), roughness: 0.6 }));
    bar.position.z = 4.5;
    arm.add(bar);
    const pivot = { x: g.x + g.ux * 6.5 + g.vx * 1.5, z: g.z + g.uz * 6.5 + g.vz * 1.5 };
    arm.position.set(pivot.x, G(pivot.x, pivot.z) + 1.1, pivot.z);
    arm.rotation.set(0, Math.atan2(-g.ux, -g.uz), 0);
    arm.rotateX(-1.1); // up: the base waits for nobody
    scene.add(arm);
    const sign = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), basic(0xffffff, { map: fortSignTex(F.name), side: THREE.DoubleSide }));
    face.position.y = 3.6;
    sign.add(face);
    for (const o of [-3.4, 3.4]) {
      const p = boxM(0.2, 3.6, 0.2, gray);
      p.position.set(o, 1.8, -0.05);
      sign.add(p);
    }
    const sp = { x: g.x - g.vx * 10 + g.ux * 14, z: g.z - g.vz * 10 + g.uz * 14 };
    sign.rotation.y = yaw + Math.PI;
    add(sign, sp.x, G(sp.x, sp.z), sp.z);
  }
  // hangars: half-cylinders with a dark door
  for (const H of F.hangars) {
    // an arch across x (half a cylinder: theta from -90° to 90° is its z >= 0 half, turned up), its length along z
    const alongX = H.wx > H.wz, len = alongX ? H.wz : H.wx, wid = alongX ? H.wx : H.wz, r = wid / 2;
    const g = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 28, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0x59613a, roughness: 0.7, metalness: 0.3, side: THREE.DoubleSide }));
    shell.rotation.x = -Math.PI / 2;
    shell.scale.set(1, 1, H.h / r);
    const door = new THREE.Mesh(new THREE.CircleGeometry(r * 0.98, 28, 0, Math.PI), new THREE.MeshStandardMaterial({ map: hangarDoorTex(), roughness: 0.8 }));
    door.position.z = len / 2 - 0.3;
    door.scale.set(1, H.h / r, 1);
    const back = door.clone();
    back.position.z = -len / 2 + 0.3;
    back.rotation.y = Math.PI;
    g.add(shell, door, back);
    g.rotation.y = alongX ? 0 : Math.PI / 2;
    // the door looks at the inside of the base (toward the gate)
    if ((alongX ? F.gate.vz : F.gate.vx) > 0) g.rotation.y += Math.PI;
    shell.castShadow = true;
    add(g, H.x, H.y - 0.5, H.z);
  }
  // the control tower with its glass cab; the radar beside it
  {
    const T = F.tower, g = new THREE.Group();
    const shaft = boxM(T.wx, T.h - 5, T.wz, std(0xd8d3c4, 0.8));
    shaft.position.y = (T.h - 5) / 2;
    const cab = boxM(T.wx + 2.4, 3.4, T.wz + 2.4, new THREE.MeshStandardMaterial({ color: 0x2a4a5e, roughness: 0.1, metalness: 0.6 }));
    cab.position.y = T.h - 3.3;
    const roof = boxM(T.wx + 3, 0.5, T.wz + 3, gray);
    roof.position.y = T.h - 1.4;
    const ant = boxM(0.15, 5, 0.15, gray);
    ant.position.y = T.h + 1;
    g.add(shaft, cab, roof, ant);
    shaft.castShadow = true;
    add(g, T.x, T.y, T.z);
    const R = F.radar, rg = new THREE.Group(), mast = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.7, R.h, 8), gray);
    mast.position.y = R.h / 2;
    const dish = new THREE.Group(), plate = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 8, 0, Math.PI * 2, 0, 0.9), std(0xe0e0e0, 0.4, 0.3));
    plate.rotation.x = -Math.PI / 2 - 0.3;
    plate.material.side = THREE.DoubleSide;
    dish.add(plate);
    dish.position.y = R.h + 1;
    rg.add(mast, dish);
    anim.radar = dish;
    add(rg, R.x, R.y, R.z);
  }
  // barracks
  for (const B of F.barracks) {
    const g = new THREE.Group(), body = boxM(B.wx, B.h, B.wz, std(0xc8bb98, 0.85)), roof = boxM(B.wx + 0.8, 0.5, B.wz + 0.8, olive2);
    body.position.y = B.h / 2;
    roof.position.y = B.h + 0.2;
    for (let i = -2; i <= 2; i++) {
      const w = boxM(B.wx > B.wz ? 1.4 : B.wx + 0.1, 0.9, B.wx > B.wz ? B.wz + 0.1 : 1.4, new THREE.MeshStandardMaterial({ color: 0x1d2b36, roughness: 0.2 }));
      w.position.set(B.wx > B.wz ? i * (B.wx / 5.5) : 0, B.h * 0.6, B.wx > B.wz ? 0 : i * (B.wz / 5.5));
      g.add(w);
    }
    g.add(body, roof);
    body.castShadow = true;
    add(g, B.x, B.y, B.z);
  }
  // watchtowers
  for (const P of F.watch) {
    const g = new THREE.Group();
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const leg = boxM(0.25, 8, 0.25, olive2);
      leg.position.set(a * 1.2, 4, b * 1.2);
      g.add(leg);
    }
    const cab = boxM(3, 2, 3, olive);
    cab.position.y = 9;
    const roof = boxM(3.6, 0.3, 3.6, olive2);
    roof.position.y = 10.6;
    const lamp = boxM(0.6, 0.4, 0.6, basic(0xfff2b0));
    lamp.position.set(0, 10.1, 1.6);
    g.add(cab, roof, lamp);
    add(g, P.x, P.y, P.z);
  }
  // the helicopter's pad and the jet's runway (the aircraft themselves are cars: client/views.js draws them)
  {
    const H = F.heli, pad = new THREE.Mesh(new THREE.CircleGeometry(H.r, 32), basic(0xffffff, { map: padTex() }));
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(H.x, H.y + 0.12, H.z);
    scene.add(pad);
    const R = F.runway, len = Math.hypot(R.a1.x - R.a0.x, R.a1.z - R.a0.z), ang = Math.atan2(R.a1.x - R.a0.x, R.a1.z - R.a0.z);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(R.w, len), std(0x3a3d42, 0.95));
    strip.rotation.set(-Math.PI / 2, ang, 0, 'YXZ');
    const mx = (R.a0.x + R.a1.x) / 2, mz = (R.a0.z + R.a1.z) / 2;
    strip.position.set(mx, Math.max(R.a0.y, R.a1.y, W.groundAt(mx, mz)) + 0.1, mz);
    strip.receiveShadow = true;
    scene.add(strip);
    const dash = basic(0xf2f2f2), dx = (R.a1.x - R.a0.x) / len, dz = (R.a1.z - R.a0.z) / len;
    for (let t = 12; t < len - 8; t += 14) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 6), dash);
      m.rotation.set(-Math.PI / 2, ang, 0, 'YXZ');
      const x = R.a0.x + dx * t, z = R.a0.z + dz * t;
      m.position.set(x, W.groundAt(x, z) + 0.13, z);
      scene.add(m);
    }
  }
  // tanks: hull, tracks, a turret that looks around
  anim.turrets = [];
  for (const T of F.tanks) {
    const g = new THREE.Group(), hull = boxM(3.2, 1.1, 6.4, olive);
    hull.position.y = 1;
    for (const o of [-1.75, 1.75]) {
      const tr = boxM(0.7, 1, 6.8, dark);
      tr.position.set(o, 0.55, 0);
      g.add(tr);
    }
    const tur = new THREE.Group(), top = boxM(2.4, 0.9, 2.8, olive2), gun = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 5, 8), olive2);
    top.position.y = 0.45;
    gun.rotation.x = Math.PI / 2;
    gun.position.set(0, 0.5, 3.6);
    tur.add(top, gun);
    tur.position.y = 1.55;
    g.add(hull, tur);
    hull.castShadow = top.castShadow = true;
    g.rotation.y = Math.atan2(-F.gate.vx, -F.gate.vz);
    anim.turrets.push(tur);
    add(g, T.x, T.y, T.z);
  }
  // army trucks
  for (const T of F.trucks) {
    const g = new THREE.Group(), cab = boxM(2.4, 2, 2, olive), bed = boxM(2.5, 0.5, 4.6, olive2), tarp = boxM(2.5, 1.8, 4.4, std(0x5b6236, 0.95));
    cab.position.set(0, 1.6, 2.4);
    bed.position.set(0, 0.95, -0.9);
    tarp.position.set(0, 2.1, -0.9);
    g.add(cab, bed, tarp);
    for (const z of [2.4, -0.4, -2.2])
      for (const x of [-1.2, 1.2]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 10), dark);
        w.rotation.z = Math.PI / 2;
        w.position.set(x, 0.5, z);
        g.add(w);
      }
    g.rotation.y = Math.atan2(-F.gate.vx, -F.gate.vz);
    add(g, T.x, T.y, T.z);
  }
  // the army's crate (hidden once taken today) and a flag
  {
    const C = F.crate, g = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1), new THREE.MeshStandardMaterial({ map: crateTex(), roughness: 0.8 }));
    box.position.y = 0.45;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 7, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.position.y = 3.5;
    g.add(box, beam);
    anim.crate = g;
    add(g, C.x, C.y, C.z);
    const fp = { x: F.gate.x + F.gate.vx * 20 - F.gate.ux * 10, z: F.gate.z + F.gate.vz * 20 - F.gate.uz * 10 };
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 12, 8), gray);
    pole.position.y = 6;
    const flag = new THREE.Group(), cloth = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.1), basic(0xffffff, { map: flagTex(), side: THREE.DoubleSide }));
    cloth.position.x = 1.7;
    flag.add(cloth);
    flag.position.y = 10.8;
    anim.flag = flag;
    const fg = new THREE.Group();
    fg.add(pole, flag);
    add(fg, fp.x, G(fp.x, fp.z), fp.z);
  }
}
// neon letters: a tube of light with a glow round it, on a dark box
export const neonTex = (text, col, vert) => {
  text = t(text); // the English game: the sign's own words (a vertical one is drawn letter by letter — no dictionary for a letter)
  const W2 = vert ? 128 : 64 + text.length * 44, H2 = vert ? 70 + text.replace(/[«» -]/g, '').length * 66 : 128;
  return canvasTex(W2, H2, (x, w, h) => {
    x.fillStyle = 'rgba(12,12,18,.82)';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = col;
    x.lineWidth = 4;
    x.shadowColor = col;
    x.shadowBlur = 16;
    x.strokeRect(6, 6, w - 12, h - 12);
    x.font = '900 64px system-ui, Arial';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#fff';
    x.shadowBlur = 22;
    if (vert) [...text.replace(/[«» -]/g, '')].forEach((ch, i) => x.fillText(ch, w / 2, 70 + i * 66));
    else x.fillText(text, w / 2, h / 2 + 4);
    x.shadowBlur = 0;
    x.globalAlpha = 0.55;
    x.fillStyle = col;
    if (vert) [...text.replace(/[«» -]/g, '')].forEach((ch, i) => x.fillText(ch, w / 2, 70 + i * 66));
    else x.fillText(text, w / 2, h / 2 + 4);
  });
};
export const netTex = () => {
  const t = canvasTex(64, 64, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.strokeStyle = 'rgba(190,196,200,.95)';
    x.lineWidth = 2;
    for (let k = -64; k < 128; k += 16) {
      x.beginPath();
      x.moveTo(k, 0);
      x.lineTo(k + 64, 64);
      x.moveTo(k + 64, 0);
      x.lineTo(k, 64);
      x.stroke();
    }
    x.fillStyle = 'rgba(120,124,128,1)';
    x.fillRect(0, 0, w, 3);
    x.fillRect(0, h - 3, w, 3);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
export const hangarDoorTex = () =>
  canvasTex(256, 128, (x, w, h) => {
    x.fillStyle = '#4a4f45';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#2c302a';
    x.lineWidth = 3;
    for (let k = 0; k < w; k += 32) {
      x.beginPath();
      x.moveTo(k, 0);
      x.lineTo(k, h);
      x.stroke();
    }
    x.fillStyle = '#e8e0c0';
    x.font = '900 34px system-ui, Arial';
    x.textAlign = 'center';
    x.fillText('АНГАР', w / 2, h - 22);
  });
export const warnTex = () =>
  canvasTex(160, 100, (x, w, h) => {
    x.fillStyle = '#c62828';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#fff';
    x.font = '900 34px system-ui, Arial';
    x.textAlign = 'center';
    x.fillText('СТОЙ!', w / 2, 44);
    x.font = '700 17px system-ui, Arial';
    x.fillText('СТРЕЛЯЮТ', w / 2, 76);
  });
export const barTex = () =>
  canvasTex(16, 128, (x, w, h) => {
    for (let k = 0; k < 8; k++) {
      x.fillStyle = k % 2 ? '#fff' : '#d32f2f';
      x.fillRect(0, k * 16, w, 16);
    }
  });
export const fortSignTex = name =>
  canvasTex(512, 192, (x, w, h) => {
    x.fillStyle = '#2f3a1e';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#d8c46a';
    x.lineWidth = 8;
    x.strokeRect(8, 8, w - 16, h - 16);
    x.fillStyle = '#ffd23a';
    x.textAlign = 'center';
    x.font = '900 42px system-ui, Arial';
    x.fillText('ЗАКРЫТАЯ ЗОНА', w / 2, 68);
    x.fillStyle = '#fff';
    x.font = '700 30px system-ui, Arial';
    x.fillText('военная база «' + name.replace('Форт ', '') + '»', w / 2, 116);
    x.font = '600 22px system-ui, Arial';
    x.fillStyle = '#ff8a80';
    x.fillText('вход запрещён · охрана стреляет', w / 2, 158);
  });
export const padTex = () =>
  canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#3b4045';
    x.beginPath();
    x.arc(128, 128, 128, 0, 7);
    x.fill();
    x.strokeStyle = '#ffd23a';
    x.lineWidth = 10;
    x.beginPath();
    x.arc(128, 128, 110, 0, 7);
    x.stroke();
    x.fillStyle = '#fff';
    x.font = '900 150px system-ui, Arial';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('H', 128, 136);
  });
export const crateTex = () =>
  canvasTex(128, 80, (x, w, h) => {
    x.fillStyle = '#3f4a22';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#2a3115';
    x.lineWidth = 6;
    x.strokeRect(3, 3, w - 6, h - 6);
    x.fillStyle = '#e0d9b0';
    x.font = '900 26px system-ui, Arial';
    x.textAlign = 'center';
    x.fillText('АРМИЯ', w / 2, 50);
  });
export const flagTex = () =>
  canvasTex(170, 105, (x, w, h) => {
    x.fillStyle = '#4b5320';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffd23a';
    x.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 14 : 34;
      x.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
    }
    x.fill();
  });
