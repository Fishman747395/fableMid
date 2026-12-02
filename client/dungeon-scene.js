// The dungeons and the portals as they look (shared/world/dungeon.js has where they are): walls of rock, a floor with pools of water,
// a ceiling, torches on timber, glowing mushrooms and crystals, the props of an old mine; the seals — an iron grate across a gate
// while its wardens stand (shared/dungeons.js says which are shut); and the portal — a ring of stone with a turning teal vortex
// (as in Alerith), the name of where it leads over it and, over one in the world, the levels it is for. The light of the torches, the mushrooms and the crystals is baked into the colours of the rock
// and the floor when they are built (no real lights: eight point lights would weigh on every material of the game and build their
// shaders at the door — the freeze of the parachute again). Inside, update() turns the sky off: dark fog, a dim warm light.
import * as THREE from 'three';
import { rng } from '../shared/noise.js';
import { t as tr } from './i18n.js';
import { LIGHT } from './daynight.js';
import { mineDoor } from './mine-door.js';
import { deepDoor } from './deep-door.js';

const ROCK = new THREE.Color(0x6a5a4c), ROCK_TOP = new THREE.Color(0x4a4036), FLOOR = new THREE.Color(0x6c6152), WATER = 0x1d6f7a;
const TORCH = new THREE.Color(1.0, 0.62, 0.3), SHROOM = new THREE.Color(0.25, 1.0, 0.55), CRYSTAL = new THREE.Color(0.3, 0.75, 1.0);

/** @param scene @param W  the map @param {() => number} [shut]  the seals shut now (shared/dungeons.js sealBit): the Sim's word */
export function buildDungeons(scene, W, shut = () => 0) {
  const parts = [];
  // (a dungeon drawn by a view of its own, the mine's and the deep ones' (`own`: client/mine-view.js, deep-view.js), is
  // not drawn here, nor the mine's ways out (`exit`: its view's); the deep ones' ways back and the Labyrinth's pads are
  // portals here; the big island's doors to them are doors of their own: client/mine-door.js, deep-door.js)
  for (const d of W.dungeons || []) if (!d.own) parts.push(dungeon(scene, d, shut));
  const portals = (W.portals || []).filter(p => !p.exit || !W.shaft).map(p => (p.door === 'deep' ? deepDoor(scene, p) : p.door ? mineDoor(scene, p) : portal(scene, p)));
  let inside = null, warmed = false;
  const fogWas = { near: 0, far: 0 };
  return {
    // The shaders of the portals and of the dungeons' rock, built once as the game begins: each of them is hidden while the camera
    // is far (update below), so neither prewarm.js nor first-sight.js ever sees it, and its shaders would be built in the frame she
    // first comes to a door (on the island the doors stand kilometres from the start) or into a dungeon. Built in the background.
    warm(renderer, camera) {
      if (warmed || !renderer.compileAsync) return;
      warmed = true;
      for (const P of [...portals, ...parts]) renderer.compileAsync(P.group, camera, scene).catch(() => {});
    },
    // t: seconds; cam: the camera's position. Returns the dungeon the camera is in (or null), after setting the light for it
    update(t, cam, sky) {
      for (const p of portals) p.update(t, cam);
      for (const P of parts) P.update(t, cam);
      const at = W.dunAt ? W.dunAt(cam.x, cam.z) : null, d = at && !at.own ? at : null; // (the mine sets its own air: client/mine-view.js)
      if (d && !inside) Object.assign(fogWas, { near: scene.fog.near, far: scene.fog.far });
      inside = d;
      if (d && sky) {
        // under the rock: no sky, no sun, no rain; a dark fog the torches light up
        scene.background.setRGB(0.02, 0.02, 0.025);
        scene.fog.color.setRGB(0.035, 0.03, 0.03);
        scene.fog.near = 6;
        scene.fog.far = 75;
        sky.sun.intensity = 0.25;
        sky.sun.color.setRGB(1, 0.75, 0.5);
        if (sky.hemi) (sky.hemi.intensity = 0.9), sky.hemi.color.setRGB(1, 0.8, 0.6);
        if (sky.back) sky.back.intensity = LIGHT.back.dungeon;
        if (sky.drops) sky.drops.visible = false;
        if (sky.stars) sky.stars.visible = false;
      } else if (sky) {
        if (sky.drops) sky.drops.visible = true;
        if (sky.stars) sky.stars.visible = true;
      }
      return d;
    },
    get inside() {
      return inside;
    },
  };
}

// ---------- one dungeon ----------
function dungeon(scene, d, shut) {
  const R = rng(d.x0 * 7 + d.z0), g = new THREE.Group();
  const cell = d.cell, isF = (i, j) => i >= 0 && j >= 0 && i < d.w && j < d.h && d.floor[j * d.w + i] === 1;
  const cx = i => d.x0 + (i + 0.5) * cell, cz = j => d.z0 + (j + 0.5) * cell;
  // the lights to bake: torches by the walls (every ~14 m), mushrooms and crystals in the halls
  const lights = [], torches = [], shrooms = [], crystals = [], pools = [], beams = [];
  const spaced = (list, x, z, r) => !list.some(q => (q.x - x) ** 2 + (q.z - z) ** 2 < r * r);
  for (let j = 1; j < d.h - 1; j++)
    for (let i = 1; i < d.w - 1; i++) {
      if (!isF(i, j)) continue;
      const x = cx(i), z = cz(j);
      // a floor cell by a wall: its way to the wall (for a torch)
      let wx = 0, wz = 0;
      if (!isF(i + 1, j)) wx = 1;
      else if (!isF(i - 1, j)) wx = -1;
      else if (!isF(i, j + 1)) wz = 1;
      else if (!isF(i, j - 1)) wz = -1;
      if ((wx || wz) && R() < 0.08 && spaced(torches, x, z, 11)) torches.push({ x: x + wx * cell * 0.35, z: z + wz * cell * 0.35, wx, wz });
      // open floor all round (3×3): a mushroom patch, a crystal, a pool of water
      let open = true;
      for (let b = -1; b <= 1 && open; b++) for (let a = -1; a <= 1 && open; a++) open = isF(i + a, j + b);
      if (!open) continue;
      const r = R();
      if (r < 0.006 && spaced(pools, x, z, 16)) pools.push({ x, z, s: 2 + R() * 3.5 });
      else if (r < 0.012) shrooms.push({ x, z, n: 3 + ((R() * 4) | 0) });
      else if (r < 0.016 && (wx || wz || R() < 0.3)) crystals.push({ x, z, s: 0.6 + R() * 0.9, yaw: R() * 6.28 });
      else if (r < 0.019 && spaced(beams, x, z, 18)) beams.push({ x, z, yaw: R() < 0.5 ? 0 : Math.PI / 2 });
    }
  for (const t of torches) lights.push({ x: t.x, z: t.z, c: TORCH, r: 16, k: 0.85 });
  for (const s of shrooms) lights.push({ x: s.x, z: s.z, c: SHROOM, r: 7, k: 0.55 });
  for (const s of crystals) lights.push({ x: s.x, z: s.z, c: CRYSTAL, r: 8, k: 0.6 });
  // a coarse grid of the lights, for the baking
  const LG = 16, lgrid = new Map();
  for (const L of lights) {
    const k = Math.floor(L.x / LG) * 100000 + Math.floor(L.z / LG);
    (lgrid.get(k) || lgrid.set(k, []).get(k)).push(L);
  }
  const lit = (x, y, z, base, out) => {
    out.copy(base).multiplyScalar(0.45);
    const gx = Math.floor(x / LG), gz = Math.floor(z / LG);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (const L of lgrid.get((gx + a) * 100000 + gz + b) || []) {
          const dd = Math.hypot(L.x - x, L.z - z, (y - d.y - 2.2) * 0.8);
          if (dd < L.r) {
            const f = L.k * (1 - dd / L.r) ** 1.6;
            out.r += L.c.r * f;
            out.g += L.c.g * f;
            out.b += L.c.b * f;
          }
        }
    return out;
  };
  const col = new THREE.Color(), tmp = new THREE.Color();
  // the walls: the rock rectangles as boxes, cut into pieces of 3 cells at most (so the baked light has corners to sit on)
  {
    const pos = [], cols = [], uvs = [], top = d.y + d.wall;
    const quad = (a, b, c, e, base) => {
      const flat = a[1] === c[1]; // (a top: its texture lies flat)
      for (const p of [a, b, c, a, c, e]) {
        pos.push(p[0], p[1], p[2]);
        uvs.push(flat ? p[0] / 6 : (p[0] + p[2]) / 6, flat ? p[2] / 6 : p[1] / 6);
        lit(p[0], p[1], p[2], base, col);
        // a little of the rock's own unevenness
        const n = 0.85 + 0.3 * Math.abs(Math.sin(p[0] * 1.7 + p[2] * 2.3) * Math.cos(p[0] * 0.9 - p[2] * 1.3));
        cols.push(col.r * n, col.g * n, col.b * n);
      }
    };
    for (const r of d.walls)
      for (let i0 = r.i0; i0 <= r.i1; i0 += 3)
        for (let j0 = r.j0; j0 <= r.j1; j0 += 3) {
          const i1 = Math.min(r.i1, i0 + 2), j1 = Math.min(r.j1, j0 + 2);
          const x0 = d.x0 + i0 * cell, x1 = d.x0 + (i1 + 1) * cell, z0 = d.z0 + j0 * cell, z1 = d.z0 + (j1 + 1) * cell, y0 = d.y, y1 = top;
          // only the faces that look onto floor
          if (isF(i0 - 1, j0) || isF(i0 - 1, j1)) quad([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], ROCK);
          if (isF(i1 + 1, j0) || isF(i1 + 1, j1)) quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], ROCK);
          if (isF(i0, j0 - 1) || isF(i1, j0 - 1)) quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], ROCK);
          if (isF(i0, j1 + 1) || isF(i1, j1 + 1)) quad([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], ROCK);
          quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], ROCK_TOP);
        }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    const walls = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, map: stoneTex(false), side: THREE.DoubleSide }));
    walls.matrixAutoUpdate = false;
    g.add(walls);
  }
  // the floor: a grid every 2 cells over the whole plan (the light baked into it), and the ceiling: dark rock over it all
  {
    const S = 2, nx = Math.ceil(d.w / S) + 1, nz = Math.ceil(d.h / S) + 1, pos = new Float32Array(nx * nz * 3), cols = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), idx = [];
    for (let b = 0; b < nz; b++)
      for (let a = 0; a < nx; a++) {
        const x = d.x0 + a * S * cell, z = d.z0 + b * S * cell, k = (b * nx + a) * 3;
        pos[k] = x;
        pos[k + 1] = d.y;
        pos[k + 2] = z;
        uv[(b * nx + a) * 2] = x / 5;
        uv[(b * nx + a) * 2 + 1] = z / 5;
        const n = 0.8 + 0.4 * Math.abs(Math.sin(x * 0.37) * Math.cos(z * 0.41));
        lit(x, d.y, z, tmp.copy(FLOOR).multiplyScalar(n), col);
        cols[k] = col.r;
        cols[k + 1] = col.g;
        cols[k + 2] = col.b;
        if (a < nx - 1 && b < nz - 1) {
          const p = b * nx + a;
          idx.push(p, p + nx, p + 1, p + 1, p + nx, p + nx + 1);
        }
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const fl = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, map: stoneTex(true) }));
    fl.matrixAutoUpdate = false;
    g.add(fl);
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(d.x1 - d.x0, d.z1 - d.z0), new THREE.MeshBasicMaterial({ color: 0x0b0a09, side: THREE.DoubleSide }));
    roof.rotation.x = Math.PI / 2;
    roof.position.set((d.x0 + d.x1) / 2, d.y + d.roof, (d.z0 + d.z1) / 2);
    g.add(roof);
  }
  // the pools: still dark water that catches the glow
  const waterMat = new THREE.MeshBasicMaterial({ color: WATER, transparent: true, opacity: 0.55, depthWrite: false });
  for (const p of pools) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(p.s, 12), waterMat);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(1, 0.6 + R() * 0.6, 1);
    m.position.set(p.x, d.y + 0.03, p.z);
    g.add(m);
  }
  // the torches: a timber post, a bracket, a flame (and a halo); the flames flicker in update()
  const inst = (geo, mat, n) => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
    m.count = n;
    g.add(m);
    return m;
  };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(1, 1, 1);
  const set = (m, k, x, y, z, yaw = 0, s = 1, sy = s) => {
    Q.setFromAxisAngle(V.set(0, 1, 0), yaw);
    m.setMatrixAt(k, M4.compose(V.set(x, y, z), Q, SC.set(s, sy, s)));
  };
  const wood = new THREE.MeshLambertMaterial({ color: 0x5a3b22 });
  const posts = inst(new THREE.BoxGeometry(0.28, 3.2, 0.28), wood, torches.length);
  const flames = inst(new THREE.ConeGeometry(0.22, 0.6, 6), new THREE.MeshBasicMaterial({ color: 0xffb04a }), torches.length);
  const halo = new THREE.Points(new THREE.BufferGeometry().setFromPoints(torches.map(t => new THREE.Vector3(t.x, d.y + 3.05, t.z))),
    new THREE.PointsMaterial({ color: 0xff9a3a, size: 3.2, map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  g.add(halo);
  torches.forEach((t, k) => {
    set(posts, k, t.x, d.y + 1.6, t.z);
    set(flames, k, t.x, d.y + 3.45, t.z);
  });
  // the timber frames of the old mine across a passage: two posts and a beam
  const frames = inst(new THREE.BoxGeometry(0.35, 4.6, 0.35), wood, beams.length * 2), lintels = inst(new THREE.BoxGeometry(5.4, 0.4, 0.4), wood, beams.length);
  beams.forEach((b, k) => {
    const ox = Math.cos(b.yaw) * 2.5, oz = -Math.sin(b.yaw) * 2.5;
    set(frames, k * 2, b.x + ox, d.y + 2.3, b.z + oz, b.yaw);
    set(frames, k * 2 + 1, b.x - ox, d.y + 2.3, b.z - oz, b.yaw);
    set(lintels, k, b.x, d.y + 4.6, b.z, b.yaw);
  });
  // the glowing mushrooms (a few to a patch) and the crystals
  const caps = inst(new THREE.SphereGeometry(0.28, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5cff9a }), shrooms.reduce((s, p) => s + p.n, 0));
  const stems = inst(new THREE.CylinderGeometry(0.06, 0.08, 0.4, 5), new THREE.MeshBasicMaterial({ color: 0xd8f5d0 }), caps.count);
  let n = 0;
  for (const p of shrooms)
    for (let k = 0; k < p.n; k++, n++) {
      const a = R() * 6.28, r = R() * 0.9, s = 0.6 + R() * 0.9, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      set(stems, n, x, d.y + 0.2 * s, z, 0, s);
      set(caps, n, x, d.y + 0.4 * s, z, 0, s);
    }
  const shards = inst(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshBasicMaterial({ color: 0x7fd8ff }), crystals.length * 3);
  crystals.forEach((c, k) => {
    for (let q = 0; q < 3; q++) set(shards, k * 3 + q, c.x + (q - 1) * 0.35, d.y + 0.5 * c.s, c.z + ((q * 7) % 3 - 1) * 0.3, c.yaw + q, c.s * (q === 1 ? 1 : 0.6), c.s * (q === 1 ? 2.2 : 1.4));
  });
  const glows = new THREE.Points(new THREE.BufferGeometry().setFromPoints([...shrooms.map(s => new THREE.Vector3(s.x, d.y + 0.5, s.z)), ...crystals.map(c => new THREE.Vector3(c.x, d.y + 0.8, c.z))]),
    new THREE.PointsMaterial({ color: 0x6fe0c8, size: 2.6, map: glowTex(), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  g.add(glows);
  // the seals: an iron grate over every cell of a gate, as high as the walls, there while the gate is shut (made with the rest,
  // shown from the first frame: no shader is built when one shuts again)
  const grates = [];
  for (let k = 0; k < (d.gates || 0); k++) {
    const cells = [];
    for (let c = 0; c < d.w * d.h; c++) if (d.seal[c] === 2 * k + 1 && d.floor[c]) cells.push(c);
    if (!cells.length) continue;
    const bars = inst(new THREE.BoxGeometry(cell, d.wall, cell), new THREE.MeshBasicMaterial({ map: grateTex(), alphaTest: 0.5, side: THREE.DoubleSide, color: 0xd8b8a0 }), cells.length);
    cells.forEach((c, n) => set(bars, n, cx(c % d.w), d.y + d.wall / 2, cz(Math.floor(c / d.w))));
    grates.push({ g: k, bars });
  }
  scene.add(g);
  return {
    group: g,
    update(t, cam) {
      const near = cam.x > d.x0 - 200 && cam.x < d.x1 + 200 && cam.z > d.z0 - 200 && cam.z < d.z1 + 200;
      g.visible = near;
      if (!near) return;
      for (const G of grates) G.bars.visible = (shut() & (1 << (d.i * 4 + G.g))) !== 0;
      halo.material.size = 3.0 + Math.sin(t * 9) * 0.25 + Math.sin(t * 23) * 0.15;
      glows.material.opacity = 0.6 + Math.sin(t * 1.3) * 0.12;
    },
  };
}

// ---------- the portal: a ring of rough stone standing on a low step, a vortex turning in it, sparks rising; a beam of light over the
// one in the world (seen from afar); over each the name of the place it leads to ----------
function portal(scene, p) {
  const g = new THREE.Group(), stone = new THREE.MeshLambertMaterial({ color: 0x6c6f78, flatShading: true });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.42, 6, 14), stone);
  ring.position.y = 2.7;
  g.add(ring);
  for (let k = 0; k < 7; k++) {
    // the rough stones on the ring
    const a = (k / 7) * Math.PI * 2, s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), stone);
    s.position.set(Math.cos(a) * 2.55, 2.7 + Math.sin(a) * 2.55, 0);
    s.rotation.set(a, a * 2, 0);
    g.add(s);
  }
  const step = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.35, 10), stone);
  step.position.y = 0.17;
  g.add(step);
  const vortex = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float t;
      void main(){
        vec2 q = vUv * 2.0 - 1.0; float r = length(q); if (r > 1.0) discard;
        float a = atan(q.y, q.x);
        float sw = sin(a * 5.0 + r * 14.0 - t * 4.0) * 0.5 + 0.5;
        float core = smoothstep(0.35, 0.0, r);
        float edge = smoothstep(1.0, 0.75, r);
        vec3 c = mix(vec3(0.05, 0.55, 0.6), vec3(0.6, 1.0, 0.95), sw * (1.0 - r));
        gl_FragColor = vec4(c * edge + core * vec3(0.9, 1.0, 1.0), (0.35 + 0.5 * sw) * edge + core);
      }`,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.3, 32), vortex);
  disc.position.y = 2.7;
  g.add(disc);
  // the sparks: they rise from the step and fade
  const N = 40, sp = new Float32Array(N * 3), seed = [];
  for (let k = 0; k < N; k++) seed.push([Math.random() * 6.28, Math.random(), Math.random()]);
  const sparks = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)),
    new THREE.PointsMaterial({ color: 0x7ff3e6, size: 0.35, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  g.add(sparks);
  const inWorld = p.id.endsWith('_in') && !p.inner;
  let beam = null;
  if (inWorld) {
    beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.6, 120, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x3fe0d0, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.position.y = 62;
    g.add(beam);
  }
  const label = nameSprite(p.name, inWorld && p.lv ? p.lv : null); // (where it leads, and for which levels: shared/world/dungeon.js)
  label.position.y = inWorld && p.lv ? 6.6 : 6.2;
  g.add(label);
  g.position.set(p.x, p.y, p.z);
  // facing the way one comes to it (the map says: by МИД the road); a real city's, the airfield (north of it), in the dungeon the entrance (south of it)
  g.rotation.y = p.yaw !== undefined ? p.yaw : inWorld ? Math.PI : 0;
  scene.add(g);
  return {
    group: g,
    update(t, cam) {
      const near = Math.abs(cam.x - p.x) < 900 && Math.abs(cam.z - p.z) < 900;
      g.visible = near;
      if (!near) return;
      vortex.uniforms.t.value = t;
      disc.rotation.z = -t * 0.8;
      for (let k = 0; k < N; k++) {
        const [a, u, v] = seed[k], f = (t * 0.35 + u) % 1;
        sp[k * 3] = Math.cos(a + t * 0.5) * (1.2 + v * 1.4);
        sp[k * 3 + 1] = 0.4 + f * 5.5;
        sp[k * 3 + 2] = Math.sin(a + t * 0.5) * (1.2 + v * 1.4) * 0.4;
      }
      sparks.geometry.attributes.position.needsUpdate = true;
      if (beam) beam.material.opacity = 0.14 + Math.sin(t * 2) * 0.04;
    },
  };
}

/**
 * The dark of a door's mouth on the big island (client/mine-door.js, deep-door.js): a box of w by h by d m drawn from
 * inside (BackSide), with no face at its front (+z). From outside its back, sides and roof are seen through the mouth;
 * a camera in the mouth (behind her as she comes out, looking away from the door) sees out of it, not a black box.
 */
export function mouthDark(w, h, d, color) {
  const geo = new THREE.BoxGeometry(w, h, d), front = geo.groups[4], index = Array.from(geo.index.array); // (its faces: +x, -x, +y, -y, +z, -z)
  index.splice(front.start, front.count);
  geo.setIndex(index);
  geo.clearGroups();
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }));
}

let glow = null;
/** A soft round spot of light, white: the halo of a flame, a lamp (drawn by adding). */
export function glowTex() {
  if (glow) return glow;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  return (glow = new THREE.CanvasTexture(c));
}
/** The name over a portal (lv: [from, to], the levels it is for) or a dummy of the drill line (lv: its level), a line under it in gold. */
export function nameSprite(text, lv = null) {
  const c = document.createElement('canvas'), tall = lv ? 160 : 96;
  c.width = 512;
  c.height = tall;
  const x = c.getContext('2d');
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.lineWidth = 8;
  x.strokeStyle = 'rgba(0,0,0,0.75)';
  const line = (word, y, px, color) => {
    x.font = `700 ${px}px Georgia, serif`;
    while (x.measureText(word).width > 496 && px > 20) x.font = `700 ${--px}px Georgia, serif`; // (a long name made to fit)
    x.strokeText(word, 256, y);
    x.fillStyle = color;
    x.fillText(word, 256, y);
  };
  line(tr(text).toUpperCase(), 48, 44, '#bff8ee'); // (in the page's language: client/i18n.js)
  if (lv) line(Array.isArray(lv) ? `${tr('ур.')} ${lv[0]}–${lv[1]}` : `${tr('ур.')} ${lv}`, 118, 40, '#ffd76a');
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  s.scale.set(9, (1.7 * tall) / 96, 1);
  return s;
}

// a seal's iron grate: thick bars and two crossbars, rivets, the gaps cut out (alphaTest: no sorting of see-through things)
let grate = null;
export function grateTex() {
  if (grate) return grate;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#3a2f2a';
  for (let k = 0; k < 4; k++) x.fillRect(k * 16 + 4, 0, 8, 64);
  x.fillRect(0, 10, 64, 6);
  x.fillRect(0, 46, 64, 6);
  x.fillStyle = '#c0703a'; // (a glint of the seal's fire on the iron)
  for (let k = 0; k < 4; k++) x.fillRect(k * 16 + 6, 12, 4, 2), x.fillRect(k * 16 + 6, 48, 4, 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (grate = t);
}

// the rock and the floor: a grey-brown stone drawn once on a canvas (blotches, layers, cracks; the floor: worn flags), repeated
const stones = {};
export function stoneTex(floor) {
  if (stones[floor]) return stones[floor];
  const N = 256, c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d'), R = rng(floor ? 11 : 7);
  x.fillStyle = '#9a9a9a';
  x.fillRect(0, 0, N, N);
  for (let k = 0; k < 900; k++) {
    // blotches, light and dark (wrapped round the edges: the texture repeats without a seam)
    const r = 3 + R() * 18, px = R() * N, py = R() * N, v = 110 + R() * 90 | 0;
    x.fillStyle = `rgba(${v},${v - 4},${v - 10},0.18)`;
    for (const [ox, oy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N]]) {
      x.beginPath();
      x.ellipse(px + ox, py + oy, r, r * (floor ? 1 : 0.45), 0, 0, 6.28);
      x.fill();
    }
  }
  x.strokeStyle = 'rgba(40,34,30,0.55)';
  if (floor)
    for (let k = 0; k <= 4; k++) {
      // the joints of the flags
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(0, k * 64 + (k % 2) * 6);
      x.lineTo(N, k * 64);
      x.stroke();
      for (let m = 0; m < 4; m++) {
        x.beginPath();
        x.moveTo(m * 64 + (k % 2) * 32, k * 64);
        x.lineTo(m * 64 + (k % 2) * 32 + 4, k * 64 + 64);
        x.stroke();
      }
    }
  else
    for (let k = 0; k < 26; k++) {
      // the cracks and the layers of the rock
      x.lineWidth = 1 + R() * 2;
      x.beginPath();
      let px = R() * N, py = R() * N;
      x.moveTo(px, py);
      for (let m = 0; m < 5; m++) x.lineTo((px += (R() - 0.3) * 40), (py += (R() - 0.5) * 14));
      x.stroke();
    }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return (stones[floor] = t);
}
