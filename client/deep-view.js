// The deep dungeons on the page (the Sim's: shared/deep-map.js, their seals sim.dungeons.shut; their look by their key:
// client/deep-look.js), fetched only for their map (game.js). Only the dungeon she is in is built (no way leads from
// one to another: she comes and goes by her door), as she comes into it:
//   the rock     its floor, its walls and its ceiling, from the plan's cells (MID's): the walls follow the rock's edge
//                smoothed (marching squares, as the mine's), bulging into the rock, never out of it; in squares of
//                TILE cells, a square far from the camera not drawn
//   the light    baked into the colours as they are built: its lamps on the walls, its things' own glow (amber,
//                ice, caps, embers, fire), each dungeon its own; nothing else lights the rock
//   its things   deep-props.js: by its theme; the grates of its seals (there while shut: the Sim's word), the cage
//                round the chest by the boss among them
//   the air      under the rock: no sky, a fog of its colour, a dim fill of its light for her and the creatures
//   the line     «<name> · ур. a–b» top right, and what holds the way on (a seal and its wardens, the boss, the chest)
// Its ways out and the Labyrinth's pads are portals of dungeon-scene.js; the chest is the chests' view's. It decides
// nothing: every place is the Sim's map.
import * as THREE from 'three';
import { DEEP_MAP } from '../shared/config/deep.js';
import { sealBit } from '../shared/dungeons.js';
import { makeNoise } from '../shared/noise.js';
import { lookOf, bakeOf, brickTex } from './deep-look.js';
import { rockTex, groundTex, shape } from './mine-look.js';
import { glowTex, grateTex } from './dungeon-scene.js';
import { thingsOf, thingShapes } from './deep-props.js';

// The picture's numbers: a square of the rock is TILE cells a side; one further than `far` m from the camera is not
// drawn (the fog hides it long before); the walls' rows from under the floor to over the ceiling, m they bulge into the
// rock [least, most], m of their waves; m the ceiling rises at most over the Sim's; a grate's height; a lamp's halo
export const DEEP_VIEW = { tile: 32, far: 190, wall: { rows: 3, out: [0.1, 0.7], wave: 2.2 }, roofUp: 1.2, step: 2, grate: 5.2, halo: 3.2 }; // step: cells a side of a square of the floor and the ceiling (its corners' light: the lamps' pools are ~19 m wide)

/** One dungeon's rock, things and grates, put into the scene. @param {THREE.Scene} scene @param d  a dungeon of the map */
function dungeonView(scene, d) {
  const look = lookOf(d.id), V = DEEP_VIEW, T = thingsOf(d, look), lit = bakeOf(look, T.lights), group = new THREE.Group();
  group.name = 'deep-' + d.id;
  const { w, h, floor, cell: C } = d, isF = (i, j) => i >= 0 && j >= 0 && i < w && j < h && floor[j * w + i] === 1;
  const y0 = d.y, roof = DEEP_MAP.roof, grain = makeNoise(17 + d.i), up = makeNoise(31 + d.i), bulge = makeNoise(23 + d.i);
  const ground = new THREE.Color(look.ground), rock = new THREE.Color(look.rock), tone = new THREE.Color(), col = new THREE.Color();
  // (the cells drawn: the floor and a cell of rock round it, under the walls' bulge)
  const near = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (floor[j * w + i]) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (i + a >= 0 && j + b >= 0 && i + a < w && j + b < h) near[(j + b) * w + i + a] = 1;
  const roofAt = (x, z) => y0 + roof + 0.15 + V.roofUp * (0.5 + 0.5 * up(x / 3.7, z / 3.7));
  const mats = {
    floor: new THREE.MeshBasicMaterial({ vertexColors: true, map: groundTex() }),
    rock: new THREE.MeshBasicMaterial({ vertexColors: true, map: look.pic === 'brick' ? brickTex() : rockTex(), side: THREE.DoubleSide }),
    things: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
  // ---- a square's floor or ceiling: a square of `k` cells where it is drawn, the square's corners shared, their colours lit
  const sheet = (ti, tj, top) => {
    const k = V.step, i0 = ti * V.tile, j0 = tj * V.tile, i1 = Math.min(w, i0 + V.tile), j1 = Math.min(h, j0 + V.tile), n = Math.ceil((i1 - i0) / k) + 1, idx = [];
    const drawn = (i, j) => {
      for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) if (i + a < w && j + b < h && near[(j + b) * w + i + a]) return true;
      return false;
    };
    for (let j = j0; j < j1; j += k)
      for (let i = i0; i < i1; i += k) {
        if (!drawn(i, j)) continue;
        const a = ((j - j0) / k) * n + (i - i0) / k;
        idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    if (!idx.length) return null;
    const pos = [], cols = [], uvs = [];
    for (let j = j0; j <= j0 + (Math.ceil((j1 - j0) / k)) * k; j += k)
      for (let i = i0; i <= i0 + (n - 1) * k; i += k) {
        const x = d.x0 + i * C, z = d.z0 + j * C, y = top ? roofAt(x, z) : y0, n0 = 0.8 + 0.4 * (0.5 + 0.5 * grain(x / 1.9, z / 1.9));
        pos.push(x, y, z);
        uvs.push(x / 4, z / 4);
        tone.copy(top ? rock : ground).multiplyScalar(top ? 0.6 * n0 : n0);
        lit(x, top ? y - 1 : y, z, tone, col);
        cols.push(col.r, col.g, col.b);
      }
    const geo = shape(pos, cols, uvs);
    geo.setIndex(idx);
    return geo;
  };
  // ---- a square's walls: the rock's edge smoothed (marching squares over the cells' middles: floor 1, rock 0), each
  // piece a column of rows from under the floor to over the ceiling, pushed into the rock by a wave of its own
  const F = (x, z) => {
    const fx = (x - d.x0) / C - 0.5, fz = (z - d.z0) / C - 0.5, i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    return (+isF(i, j) * (1 - tx) + +isF(i + 1, j) * tx) * (1 - tz) + (+isF(i, j + 1) * (1 - tx) + +isF(i + 1, j + 1) * tx) * tz;
  };
  const column = (x, z) => {
    let gx = F(x + 0.5, z) - F(x - 0.5, z), gz = F(x, z + 0.5) - F(x, z - 0.5);
    const gl = Math.hypot(gx, gz) || 1, yb = y0 - 0.5, yt = roofAt(x, z) + 0.4, out = [];
    gx /= gl;
    gz /= gl;
    for (let r = 0; r <= V.wall.rows; r++) {
      const y = yb + ((yt - yb) * r) / V.wall.rows, f = r === 0 || r === V.wall.rows ? 0 : V.wall.out[0] + (V.wall.out[1] - V.wall.out[0]) * (0.5 + 0.5 * bulge((x + y * 0.7) / V.wall.wave, (z - y * 0.6) / V.wall.wave));
      out.push([x - gx * f, y, z - gz * f, Math.abs(gx) > Math.abs(gz) ? z : x]);
    }
    return out;
  };
  const SEG = { 1: [['da', 'ab']], 2: [['ab', 'bc']], 3: [['da', 'bc']], 4: [['bc', 'cd']], 5: [['da', 'ab'], ['bc', 'cd']], 6: [['ab', 'cd']], 7: [['da', 'cd']], 8: [['cd', 'da']], 9: [['ab', 'cd']], 10: [['ab', 'bc'], ['cd', 'da']], 11: [['bc', 'cd']], 12: [['bc', 'da']], 13: [['ab', 'bc']], 14: [['da', 'ab']] };
  const kept = new Map();
  const at = (i, j, side) => {
    const key = `${i},${j},${side}`;
    let c = kept.get(key);
    if (c) return c;
    const X = d.x0 + (i + 1) * C, Z = d.z0 + (j + 1) * C, mx = d.x0 + (i + 0.5) * C, mz = d.z0 + (j + 0.5) * C;
    c = side === 'ab' ? column(X, mz) : side === 'cd' ? column(X, mz + C) : side === 'da' ? column(mx, Z) : column(mx + C, Z);
    kept.set(key, c);
    return c;
  };
  const walls = (ti, tj) => {
    const pos = [], cols = [], uvs = [];
    const lay = p => {
      pos.push(p[0], p[1], p[2]);
      uvs.push(p[3] / 3, p[1] / 3);
      tone.copy(rock).multiplyScalar(0.78 + 0.44 * (0.5 + 0.5 * grain(p[0] / 1.3 + p[1] * 0.4, p[2] / 1.3 - p[1] * 0.3)));
      lit(p[0], p[1], p[2], tone, col);
      cols.push(col.r, col.g, col.b);
    };
    for (let j = tj * V.tile; j < Math.min(h - 1, (tj + 1) * V.tile); j++)
      for (let i = ti * V.tile; i < Math.min(w - 1, (ti + 1) * V.tile); i++) {
        const k = +isF(i, j) + 2 * +isF(i + 1, j) + 4 * +isF(i + 1, j + 1) + 8 * +isF(i, j + 1);
        for (const [a, b] of SEG[k] || []) {
          const A = at(i, j, a), B = at(i, j, b);
          for (let r = 0; r < V.wall.rows; r++) for (const p of [A[r], B[r], A[r + 1], A[r + 1], B[r], B[r + 1]]) lay(p);
        }
      }
    return pos.length ? shape(pos, cols, uvs) : null;
  };
  // ---- the squares: each its floor, ceiling, walls and things, drawn only near the camera
  const things = thingShapes(d, T, lit, look, V.tile), tiles = [], cols = Math.ceil(w / V.tile);
  for (let tj = 0; tj < Math.ceil(h / V.tile); tj++)
    for (let ti = 0; ti < cols; ti++) {
      const g = new THREE.Group();
      for (const [name, geo, mat] of [['floor', sheet(ti, tj, false), mats.floor], ['roof', sheet(ti, tj, true), mats.rock], ['walls', walls(ti, tj), mats.rock], ['things', things.get(tj * cols + ti), mats.things]]) {
        if (!geo) continue;
        const m = new THREE.Mesh(geo, mat);
        m.name = `deep-${name}`;
        m.matrixAutoUpdate = false;
        g.add(m);
      }
      if (!g.children.length) continue;
      g.userData.mid = { x: d.x0 + (ti + 0.5) * V.tile * C, z: d.z0 + (tj + 0.5) * V.tile * C };
      tiles.push(g);
      group.add(g);
    }
  // ---- the lamps' halos (soft spots of light by adding: a wall hides them)
  const halo = new THREE.Points(new THREE.BufferGeometry().setFromPoints(T.lamps.map(L => (L.kind === 'stand' ? new THREE.Vector3(L.x, y0 + 3.55, L.z) : new THREE.Vector3(L.x - Math.sin(L.yaw) * 0.25, y0 + 3.62, L.z - Math.cos(L.yaw) * 0.25)))),
    new THREE.PointsMaterial({ color: new THREE.Color(look.lamp.c[0], look.lamp.c[1], look.lamp.c[2]), size: V.halo, map: glowTex(), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.name = 'deep-halos';
  halo.frustumCulled = false;
  group.add(halo);
  // ---- the grates of its seals: an iron grate over every cell of a gate (the cage round the chest the last), there while it is shut
  const grates = [], m4 = new THREE.Matrix4(), mat = new THREE.MeshBasicMaterial({ map: grateTex(), alphaTest: 0.5, side: THREE.DoubleSide, color: 0xd8b8a0 });
  for (let g = 0; g < d.gates; g++) {
    const list = [];
    for (let c = 0; c < w * h; c++) if (floor[c] && d.seal[c] === 2 * g + 1) list.push(c);
    if (!list.length) continue;
    const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(C, V.grate, C), mat, list.length);
    list.forEach((c, k) => bars.setMatrixAt(k, m4.makeTranslation(d.x0 + ((c % w) + 0.5) * C, y0 + V.grate / 2, d.z0 + (Math.floor(c / w) + 0.5) * C)));
    bars.name = `deep-grate${g}`;
    bars.frustumCulled = false;
    grates.push({ g, bars });
    group.add(bars);
  }
  scene.add(group);
  return {
    d, group, look, tiles, grates, lamps: T.lamps.length, things: T.things.length,
    /** @param {number} t @param {{x:number, z:number}} eye @param {number} shut  the seals shut (sealBit) */
    update(t, eye, shut) {
      for (const g of tiles) g.visible = Math.abs(g.userData.mid.x - eye.x) < V.far && Math.abs(g.userData.mid.z - eye.z) < V.far;
      for (const G of grates) G.bars.visible = (shut & sealBit(d.i, G.g)) !== 0;
      halo.material.size = V.halo + Math.sin(t * 8.3) * 0.2 + Math.sin(t * 19) * 0.12;
    },
  };
}

export class DeepView {
  /**
   * @param {THREE.Scene} scene @param {import('../shared/sim.js').Sim} sim  a game on the deep dungeons' map (W.deep)
   * @param {{note:(text:string)=>void}} hud
   */
  constructor(scene, sim, hud) {
    this.sim = sim;
    this.hud = hud;
    this.scene = scene;
    this.box = document.getElementById('quest');
    this.text = '';
    /** The dungeons built, by their number. @type {Map<number, ReturnType<typeof dungeonView>>} */
    this.built = new Map();
    const W = sim.world, h = sim.hero;
    this.build(W.dunAt(h.x, h.z) || W.dungeons[0]);
  }

  /** The view of a dungeon (built the first time she is in it). */
  build(d) {
    if (!this.built.has(d.i)) this.built.set(d.i, dungeonView(this.scene, d));
    return this.built.get(d.i);
  }

  /**
   * Every frame, after the sky and the look have set their light (game.js): the air under the rock, the squares near
   * the camera, the grates by the seals, the line on the screen. @param {number} t  the page's time, s
   * @param {{x:number, z:number}} eye  the camera @param sky  the day's sky (client/daynight.js)
   */
  update(t, eye, sky) {
    const sim = this.sim, W = sim.world, h = sim.hero, d = W.dunAt(h.x, h.z) || W.dunAt(eye.x, eye.z), shut = sim.dungeons.shut, scene = this.scene;
    if (d) this.build(d);
    for (const v of this.built.values()) v.group.visible = !!d && v.d === d;
    for (const v of this.built.values()) if (v.group.visible) v.update(t, eye, shut);
    if (!d) return;
    const A = lookOf(d.id).air;
    scene.background.setRGB(A.bg[0], A.bg[1], A.bg[2]);
    scene.fog.color.setRGB(A.fog[0], A.fog[1], A.fog[2]);
    scene.fog.near = A.near;
    scene.fog.far = A.far;
    if (sky) {
      sky.sun.intensity = A.sun;
      sky.sun.color.setRGB(A.sunC[0], A.sunC[1], A.sunC[2]);
      if (sky.hemi) (sky.hemi.intensity = A.hemi), sky.hemi.color.setRGB(A.hemiC[0], A.hemiC[1], A.hemiC[2]);
      if (sky.back) sky.back.intensity = A.back;
      if (sky.drops) sky.drops.visible = false;
      if (sky.stars) sky.stars.visible = false;
    }
    // the line: its name and levels, and what holds the way on (the first seal of MID's still shut, else the boss's cage)
    const cage = d.gates - 1, first = [...Array(cage).keys()].find(g => (shut & sealBit(d.i, g)) !== 0), boss = d.chiefs.find(s => s.boss);
    const line = first !== undefined ? (cage > 1 ? `Печать ${first + 1} из ${cage}: одолей её стражей` : 'Путь к хозяину запечатан: одолей стражей') : (shut & sealBit(d.i, cage)) !== 0 ? `Печати сняты: победи хозяина — ${boss.name}` : 'Хозяин пал: сундук открыт';
    const text = `<b>${d.name} · ур. ${d.lv[0]}–${d.lv[1]}</b>${line}`;
    if (text !== this.text) (this.text = text), (this.box.innerHTML = text), (this.box.hidden = false);
  }
}
