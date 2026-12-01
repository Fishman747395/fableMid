// The mine on the page (the Sim's: shared/mine-map.js W.shaft, its seals sim.dungeons.shut; numbers: config/mine.js),
// fetched only for the mine's map (game.js):
//   the rock     its floor, its walls and its ceiling, one shape each, cut from the plan's cells: the walls follow the
//                rock's edge smoothed (marching squares over the cells), bulging into the rock, never out of it; the
//                ceiling rough, the shaft's hole open to daylight
//   the light    baked into the colours as they are built: the lamps' warm pools, the vein's blue, the daylight down
//                the collapsed shaft and in the adit's mouth; nothing else lights the rock (no real light: a light
//                each would weigh on every shader, CLAUDE.md), so the dark between the lamps is dark
//   the air      under the rock: no sky, a near black fog, a dim warm light for her and the creatures (update)
//   the line     «Шахта · ур. 5–10» top right, and what holds the way on (the gates, the boss, the vault)
// The things in it (timber, rails, carts, lamps, crystals, water, the heap, the grates, the ways out): mine-props.js.
// It decides nothing: every place is the Sim's map. Everything is made once, with the game.
import * as THREE from 'three';
import { MINE } from '../shared/config/mine.js';
import { sealBit } from '../shared/dungeons.js';
import { makeNoise } from '../shared/noise.js';
import { LOOK, bakeOf, shape, rockTex, groundTex } from './mine-look.js';
import { mineProps } from './mine-props.js';

/** The rock of the mine: its floor, ceiling and walls, lit as they are built. @param S  the plan (W.shaft) @param W  the map */
function rockOf(S, W, lit) {
  const { x0, z0, cell: C, w, h, floor, roofs } = S, g = new THREE.Group();
  const isF = (i, j) => i >= 0 && j >= 0 && i < w && j < h && floor[j * w + i] === 1;
  // the cells drawn: the floor and two cells of rock round it (the walls stand over their joint)
  const near = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (floor[j * w + i]) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (i + a >= 0 && j + b >= 0 && i + a < w && j + b < h) near[(j + b) * w + i + a] = 1;
  // the corners' heights: the floor (the Sim's), the ceiling (its room's height over it, rough upwards, open under the shaft's hole)
  const n = w + 1, fy = new Float32Array(n * (h + 1)), cy = new Float32Array(n * (h + 1)), up = makeNoise(31), hole = S.hole;
  const roofAt = (i, j) => {
    let s = 0, k = 0;
    for (const [a, b] of [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]]) if (a >= 0 && b >= 0 && a < w && b < h) (s += roofs[b * w + a]), k++;
    return s / k;
  };
  for (let j = 0; j <= h; j++)
    for (let i = 0; i <= w; i++) {
      const x = x0 + i * C, z = z0 + j * C, k = j * n + i;
      fy[k] = W.groundAt(x, z);
      cy[k] = fy[k] + roofAt(i, j) + 0.15 + LOOK.roofUp * (0.5 + 0.5 * up(x / 3.1, z / 3.1));
    }
  const inHole = (x, z) => Math.hypot(x - hole.x, z - hole.z) < hole.r;
  const tone = new THREE.Color(), col = new THREE.Color(), grain = makeNoise(17);
  const ground = new THREE.Color(LOOK.ground), wet = new THREE.Color(LOOK.wet), rock = new THREE.Color(LOOK.rock), water = S.water[0];
  // ---- the floor and the ceiling: a square a cell, its four corners' colours lit
  const sheet = roof => {
    const pos = [], cols = [], uvs = [];
    const corner = (i, j) => {
      const x = x0 + i * C, z = z0 + j * C, k = j * n + i, y = roof ? cy[k] : fy[k];
      pos.push(x, y, z);
      uvs.push(x / 4, z / 4);
      const n0 = 0.82 + 0.36 * (0.5 + 0.5 * grain(x / 1.7, z / 1.7));
      if (roof) tone.copy(rock).multiplyScalar(0.62 * n0);
      else tone.copy(water && x > water.x0 && x < water.x1 && z > water.z0 && z < water.z1 && y < water.y + 0.05 ? wet : ground).multiplyScalar(n0);
      lit(x, y, z, tone, col);
      cols.push(col.r, col.g, col.b);
    };
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        if (!near[j * w + i]) continue;
        if (roof && inHole(x0 + (i + 0.5) * C, z0 + (j + 0.5) * C)) continue;
        for (const [a, b] of [[i, j], [i, j + 1], [i + 1, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) corner(a, b);
      }
    return shape(pos, cols, uvs);
  };
  // ---- the walls: the rock's edge, smoothed (marching squares over the cells' middles: a floor cell's middle 1, a
  // rock's 0, the edge where they meet), each piece of it a column of rows from under the floor to over the ceiling,
  // pushed into the rock by a wave of its own (where it is alone: two pieces meeting bulge alike, no crack)
  const F = (x, z) => {
    const fx = (x - x0) / C - 0.5, fz = (z - z0) / C - 0.5, i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    return (+isF(i, j) * (1 - tx) + +isF(i + 1, j) * tx) * (1 - tz) + (+isF(i, j + 1) * (1 - tx) + +isF(i + 1, j + 1) * tx) * tz;
  };
  const bulge = makeNoise(23), WL = LOOK.wall, veinBox = S.rooms.vein.box;
  const pos = [], cols = [], uvs = [];
  // a column at a point of the edge: its rows' places, colours and pictures' places
  const column = (x, z, ex0, ez0, ex1, ez1) => {
    let gx = F(x + 0.4, z) - F(x - 0.4, z), gz = F(x, z + 0.4) - F(x, z - 0.4);
    const gl = Math.hypot(gx, gz) || 1;
    gx /= gl;
    gz /= gl;
    // (its floor and ceiling: the two corners of the cells' edge it stands on, as the floor and ceiling have them)
    const k0 = ez0 * n + ex0, k1 = ez1 * n + ex1, yb = (fy[k0] + fy[k1]) / 2 - 0.6, yt = (cy[k0] + cy[k1]) / 2 + 0.5, out = [];
    for (let r = 0; r <= WL.rows; r++) {
      const y = yb + ((yt - yb) * r) / WL.rows, f = r === 0 || r === WL.rows ? 0 : WL.out[0] + (WL.out[1] - WL.out[0]) * (0.5 + 0.5 * bulge((x + y * 0.7) / WL.wave, (z - y * 0.6) / WL.wave));
      out.push([x - gx * f, y, z - gz * f, Math.abs(gx) > Math.abs(gz) ? z : x]);
    }
    return out;
  };
  const vein = (x, y, z) => veinBox && x > veinBox[0] - 3 && x < veinBox[2] + 3 && z > veinBox[1] - 3 && z < veinBox[3] + 3 ? Math.max(0, 1 - Math.abs(y - (W.groundAt(x, z) + 1.6)) / 0.9) : 0;
  const lay = p => {
    pos.push(p[0], p[1], p[2]);
    uvs.push(p[3] / 3, p[1] / 3);
    const n0 = 0.78 + 0.44 * (0.5 + 0.5 * grain(p[0] / 1.3 + p[1] * 0.4, p[2] / 1.3 - p[1] * 0.3)), v = vein(p[0], p[1], p[2]);
    tone.copy(rock).multiplyScalar(n0);
    if (v) tone.lerp(col.setRGB(LOOK.vein[0], LOOK.vein[1], LOOK.vein[2]), v * 0.75);
    lit(p[0], p[1], p[2], tone, col);
    if (v) col.r += LOOK.vein[0] * v * 0.35, col.g += LOOK.vein[1] * v * 0.35, col.b += LOOK.vein[2] * v * 0.35; // (the ore's own faint light)
    cols.push(col.r, col.g, col.b);
  };
  const piece = (A, B) => {
    for (let r = 0; r < WL.rows; r++) for (const p of [A[r], B[r], A[r + 1], A[r + 1], B[r], B[r + 1]]) lay(p);
  };
  // (the edge's points: the middle of a cell side between two cells' middles, by which side: top ab, right bc, bottom cd, left da)
  const SEG = { 1: [['da', 'ab']], 2: [['ab', 'bc']], 3: [['da', 'bc']], 4: [['bc', 'cd']], 5: [['da', 'ab'], ['bc', 'cd']], 6: [['ab', 'cd']], 7: [['da', 'cd']], 8: [['cd', 'da']], 9: [['ab', 'cd']], 10: [['ab', 'bc'], ['cd', 'da']], 11: [['bc', 'cd']], 12: [['bc', 'da']], 13: [['ab', 'bc']], 14: [['da', 'ab']] };
  const cols0 = new Map();
  const at = (i, j, side) => {
    // (the cells' middles i, j and i + 1, j + 1 are the square's corners; a side's middle lies on a side of a cell of the plan)
    const key = `${i},${j},${side}`;
    let c = cols0.get(key);
    if (c) return c;
    const X = x0 + (i + 1) * C, Z = z0 + (j + 1) * C, mx = x0 + (i + 0.5) * C, mz = z0 + (j + 0.5) * C;
    c = side === 'ab' ? column(X, mz, i + 1, j, i + 1, j + 1) : side === 'cd' ? column(X, mz + C, i + 1, j + 1, i + 1, j + 2) : side === 'da' ? column(mx, Z, i, j + 1, i + 1, j + 1) : column(mx + C, Z, i + 1, j + 1, i + 2, j + 1);
    cols0.set(key, c);
    return c;
  };
  for (let j = 0; j < h - 1; j++)
    for (let i = 0; i < w - 1; i++) {
      const k = +isF(i, j) + 2 * +isF(i + 1, j) + 4 * +isF(i + 1, j + 1) + 8 * +isF(i, j + 1);
      for (const [a, b] of SEG[k] || []) piece(at(i, j, a), at(i, j, b));
    }
  const floorMesh = new THREE.Mesh(sheet(false), new THREE.MeshBasicMaterial({ vertexColors: true, map: groundTex(), side: THREE.DoubleSide }));
  const roofMesh = new THREE.Mesh(sheet(true), new THREE.MeshBasicMaterial({ vertexColors: true, map: rockTex(), side: THREE.DoubleSide }));
  const wallMesh = new THREE.Mesh(shape(pos, cols, uvs), new THREE.MeshBasicMaterial({ vertexColors: true, map: rockTex(), side: THREE.DoubleSide }));
  floorMesh.name = 'mine-floor';
  roofMesh.name = 'mine-roof';
  wallMesh.name = 'mine-walls';
  for (const m of [floorMesh, roofMesh, wallMesh]) (m.matrixAutoUpdate = false), g.add(m);
  return g;
}

export class MineView {
  /**
   * @param {THREE.Scene} scene @param {import('../shared/sim.js').Sim} sim  a game in the mine (W.shaft)
   * @param {{note:(text:string)=>void}} hud
   */
  constructor(scene, sim, hud) {
    const W = sim.world, S = W.shaft, lit = bakeOf(S);
    this.sim = sim;
    this.hud = hud;
    this.scene = scene;
    this.box = document.getElementById('quest');
    this.text = '';
    this.rock = rockOf(S, W, lit);
    this.rock.name = 'mine-rock';
    scene.add(this.rock);
    this.props = mineProps(scene, S, W, lit);
  }

  /**
   * Every frame, after the sky and the look have set their light (game.js): the air under the rock, the lamps'
   * flicker, the grates by the seals, the line on the screen. @param {number} t  the page's time, s
   * @param {{x:number, z:number}} eye  the camera @param sky  the day's sky (client/daynight.js)
   */
  update(t, eye, sky) {
    const sim = this.sim, W = sim.world, A = LOOK.air, scene = this.scene;
    if (W.dunAt(eye.x, eye.z)) {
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
    }
    const shut = sim.dungeons.shut;
    this.props.update(t, g => (shut & sealBit(0, g)) !== 0);
    // the line: the mine's name and levels, and what holds the way on
    const g0 = (shut & sealBit(0, 0)) !== 0, g1 = (shut & sealBit(0, 1)) !== 0;
    const line = !g1 ? 'Хранилище открыто: сундук и подъёмник наверх' : g0 ? 'Ворота в зал закрыты: победи двух элитных стражей' : `Ворота открыты: победи босса — ${MINE.boss.name}`;
    const text = `<b>${MINE.name} · ур. ${MINE.lv[0]}–${MINE.lv[1]}</b>${line}`;
    if (text !== this.text) (this.text = text), (this.box.innerHTML = text), (this.box.hidden = false);
  }
}
