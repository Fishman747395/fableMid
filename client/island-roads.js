// The island's roads on the page (the Sim's: shared/island-roads.js W.roads, W.decks, W.tunnels):
//   the surfaces   a ribbon along every road, lying on its bed (on a bridge: at its deck's height): asphalt with its
//                  lines for the paved ways, a track's dirt, the railway's ballast with its sleepers and rails;
//   the bridges    each deck's slab and parapets, its piers down to the ground or the water, its abutments;
//   the tunnels    each fallen-in mouth: a portal of concrete in the hillside, its opening full of rock.
// Built once, with the game, in squares of the map (ROADS.tile m): each square's every kind of surface is ONE thing
// of the scene, so what lies past the haze is not drawn (far-cull.js) and all of it has gone to the video card
// before she turns to it (first-sight.js). Four materials, no light of its own, nothing that changes later.
import * as THREE from 'three';
import { roadTexture } from './scene.js';

// tile: m: the squares; lift: m a surface lies over its bed (and `step` more for each road in turn, up to `steps`: two
// roads that meet do not lie at one height); slab: a deck's thickness, m; rail: a parapet's [width, height], m;
// pier: one every so many of a deck's points (over `tall` m high: every `far`), where the deck is more than `clear` m over the ground: [its width at
// the least, m; a share of its height more]; foot: m a pier goes into the ground; portal: a mouth's frame: height of
// its opening, thickness of its walls, m; rocks: how many fill a mouth
export const ROADS = { tile: 1000, lift: 0.06, step: 0.006, steps: 8, slab: 1, rail: [0.35, 1], pier: { every: 2, tall: 12, far: 4, clear: 2.5, w: [1.6, 0.03] }, foot: 2, portal: { h: 6.5, wall: 1.4 }, rocks: 16 };
const COL = { concrete: 0x9c9a94, parapet: 0x7d8287, pier: 0x8c8a85, portal: 0x8f8b84, dark: 0x0c0c0e, rock: [0x6f685f, 0x7b7469, 0x5f5a53] };

// a track's dirt: two ruts in trodden earth; v runs along the way (one repeat = 8 m, as the asphalt's)
function dirtTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#7a6248';
  x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 300; i++) {
    x.fillStyle = Math.random() < 0.5 ? 'rgba(255,240,210,.07)' : 'rgba(0,0,0,.1)';
    x.fillRect(Math.random() * 64, Math.random() * 64, 2, 2);
  }
  x.fillStyle = 'rgba(40,28,18,.35)';
  x.fillRect(17, 0, 7, 64);
  x.fillRect(40, 0, 7, 64);
  return wrapped(c);
}
// the railway: ballast, a sleeper every 0.8 m, two rusty rails 1.5 m apart (the ribbon is ISLE.roads.w.rail wide)
function railTexture(w) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const x = c.getContext('2d'), u = m => 32 + (m / w) * 64;
  x.fillStyle = '#6a655e';
  x.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 900; i++) {
    x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.14)';
    x.fillRect(Math.random() * 64, Math.random() * 256, 2, 2);
  }
  x.fillStyle = '#3d3026';
  for (let k = 0; k < 10; k++) x.fillRect(u(-1.25), k * 25.6 + 8, u(1.25) - u(-1.25), 9);
  x.fillStyle = '#7a4a34';
  for (const side of [-0.76, 0.76]) x.fillRect(u(side) - 1, 0, 2, 256);
  return wrapped(c);
}
function wrapped(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// The shapes of one square of the map, gathered by their kind: `flat` surfaces (a point: place, picture's place),
// and `solid` boxes coloured by their corners.
class Pile {
  constructor() {
    this.pos = [];
    this.uv = [];
    this.nor = [];
    this.col = [];
    this.idx = [];
  }
  /** A four-cornered piece of a surface: its corners a, b (across the way at one end), c, d (at the other), each [x, y, z, u, v]. */
  quad(a, b, c, d) {
    const n = this.pos.length / 3;
    for (const p of [a, b, c, d]) (this.pos.push(p[0], p[1], p[2]), this.uv.push(p[3], p[4]));
    this.idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  }
  /** A box w wide, h high, d long, its middle at (x, y, z), turned by yaw (its length along the way) and tipped by pitch. */
  box(w, h, d, x, y, z, color, yaw = 0, pitch = 0) {
    const g = Pile.BOX.clone().applyMatrix4(M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, 0, 'YXZ')), S.set(w, h, d)));
    const P = g.attributes.position, N = g.attributes.normal, n = this.pos.length / 3;
    C.set(color);
    for (let i = 0; i < P.count; i++) (this.pos.push(P.getX(i), P.getY(i), P.getZ(i)), this.nor.push(N.getX(i), N.getY(i), N.getZ(i)), this.col.push(C.r, C.g, C.b));
    for (let i = 0; i < g.index.count; i++) this.idx.push(g.index.getX(i) + n);
    g.dispose();
  }
  mesh(material, solid) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    if (solid) (g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)), g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)));
    else g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    if (!solid) g.computeVertexNormals();
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.castShadow = solid;
    m.receiveShadow = true;
    return m;
  }
}
Pile.BOX = new THREE.BoxGeometry(1, 1, 1);
const M4 = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), C = new THREE.Color();
// (a number 0..1 of a place and a count: the rocks' sizes and places, the same every time the page is built)
const chance = (a, b) => {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * The island's roads on the stage.
 * @param scene @param W  the island (shared/island.js buildIsland)
 * @returns {{things: import('three').Mesh[], count: {surfaces: number, decks: number, mouths: number}}}
 */
export function buildIslandRoads(scene, W) {
  const kinds = ['asphalt', 'dirt', 'rail', 'solid'], piles = new Map();
  const pile = (x, z, kind) => {
    const key = `${Math.floor(x / ROADS.tile)},${Math.floor(z / ROADS.tile)},${kind}`;
    let p = piles.get(key);
    if (!p) piles.set(key, (p = new Pile()));
    return p;
  };
  const yawOf = (dx, dz) => Math.atan2(dx, dz);

  // ---- the surfaces: a ribbon a road, three points across (its edges and its middle), each on the ground under it
  W.roads.forEach((rd, ri) => {
    const kind = rd.rail ? 'rail' : rd.paved ? 'asphalt' : 'dirt', half = rd.w / 2, lift = ROADS.lift + (ri % ROADS.steps) * ROADS.step;
    const across = i => {
      const [x, z] = rd.pts[i], [tx, tz] = rd.tan[i];
      return [-1, 0, 1].map(s => {
        const px = x - tz * s * half, pz = z + tx * s * half;
        return [px, (rd.deck[i] ? Math.max(rd.hs[i], W.groundAt(px, pz)) : W.groundAt(px, pz)) + lift, pz, (s + 1) / 2, rd.len[i] / 8];
      });
    };
    let a = across(0);
    for (let i = 1; i < rd.pts.length; i++) {
      const b = across(i), p = pile((rd.pts[i - 1][0] + rd.pts[i][0]) / 2, (rd.pts[i - 1][1] + rd.pts[i][1]) / 2, kind);
      // (into a ford the track goes down under the river's water: no surface is drawn there, the bed's ground is seen through the water)
      if (!rd.ford[i - 1] && !rd.ford[i]) {
        p.quad(a[0], a[1], b[0], b[1]);
        p.quad(a[1], a[2], b[1], b[2]);
      }
      a = b;
    }
  });

  // ---- the bridges: a slab and two parapets a stretch, piers under it, an abutment at each end
  for (const D of W.decks) {
    const rd = W.roads[D.ri], wid = rd.w + 1.6, P = ROADS.pier;
    for (let i = D.i0; i < D.i1; i++) {
      const [x0, z0] = rd.pts[i], [x1, z1] = rd.pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), yaw = yawOf(x1 - x0, z1 - z0);
      const h0 = rd.hs[i], h1 = rd.hs[i + 1], pitch = -Math.atan2(h1 - h0, len), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, mh = (h0 + h1) / 2, p = pile(mx, mz, 'solid');
      p.box(wid, ROADS.slab, len + 0.4, mx, mh - ROADS.slab / 2 - 0.02, mz, COL.concrete, yaw, pitch);
      for (const s of [-1, 1]) p.box(ROADS.rail[0], ROADS.rail[1], len + 0.4, mx + Math.cos(yaw) * (wid / 2 - 0.2) * s, mh + ROADS.rail[1] / 2, mz - Math.sin(yaw) * (wid / 2 - 0.2) * s, COL.parapet, yaw, pitch);
    }
    for (let i = D.i0; i <= D.i1; i++) {
      const [x, z] = rd.pts[i], yaw = yawOf(rd.tan[i][0], rd.tan[i][1]), top = rd.hs[i] - ROADS.slab, end = i === D.i0 || i === D.i1;
      if (end) pile(x, z, 'solid').box(wid + 0.6, 3, 2.4, x, top - 1.3, z, COL.pier, yaw); // (the abutment: under the deck's end, in the bank)
      else if ((i - D.i0) % (rd.hs[i] - W.groundAt(x, z) > P.tall ? P.far : P.every) === 0) {
        for (const s of rd.w < 6 ? [0] : [-1, 1]) {
          const px = x + Math.cos(yaw) * (wid / 2 - 2) * s, pz = z - Math.sin(yaw) * (wid / 2 - 2) * s, g = Math.min(W.groundAt(px, pz), W.groundAt(x, z));
          if (top - g < P.clear) continue;
          const w = P.w[0] + (top - g) * P.w[1];
          pile(x, z, 'solid').box(w, top - g + ROADS.foot, w, px, (top + g - ROADS.foot) / 2, pz, COL.pier, yaw);
        }
      }
    }
  }

  // ---- the fallen-in tunnels: at each mouth a portal across the way (its two walls, its lintel, the dark behind),
  // wing walls out to where the rock's own wall ends (the Sim's: island-roads.js shutTunnels), and the rock that fell
  let mouths = 0;
  for (const t of W.tunnels)
    for (const m of t.mouths) {
      const p = pile(m.x, m.z, 'solid'), yaw = yawOf(m.dx, m.dz), F = ROADS.portal, half = t.w / 2 + 0.6, rx = Math.cos(yaw), rz = -Math.sin(yaw); // (rx, rz: across the way)
      const at = (side, back) => [m.x + rx * side + m.dx * back, m.z + rz * side + m.dz * back];
      for (const s of [-1, 1]) {
        const [x, z] = at(s * (half + F.wall / 2), 0.7), [wx, wz] = at(s * (half + F.wall + 4), 1);
        p.box(F.wall, F.h + 3, 2.4, x, m.y + (F.h + 3) / 2 - 1.5, z, COL.portal, yaw);
        p.box(8, F.h + 2, 1.6, wx, m.y + (F.h + 2) / 2 - 1.5, wz, COL.pier, yaw); // (a wing wall)
      }
      const [lx, lz] = at(0, 0.7), [dx, dz] = at(0, 2.2);
      p.box(2 * half + 2 * F.wall, 1.6, 2.6, lx, m.y + F.h + 0.8, lz, COL.portal, yaw);
      p.box(2 * half, F.h + 1, 0.6, dx, m.y + (F.h + 1) / 2 - 0.5, dz, COL.dark, yaw);
      for (let k = 0; k < ROADS.rocks; k++) {
        const size = 1.2 + chance(m.x + k, m.z) * 2.6, side = (chance(m.z, k) * 2 - 1) * (half - 0.4), back = -1.5 - chance(k, m.x) * 4.5 + Math.abs(side) * 0.25;
        const [x, z] = at(side, back), up = chance(k * 3.1, m.z) * Math.max(0, F.h - 2.5) * (1 - Math.min(1, (-back - 0.5) / 5));
        p.box(size, size * (0.6 + chance(k, k + m.x) * 0.5), size * (0.7 + chance(m.z + k, 7) * 0.6), x, m.y + size * 0.25 + up, z, COL.rock[k % COL.rock.length], chance(k, 3 + m.z) * 6.28, (chance(7 * k, m.x) - 0.5) * 0.9);
      }
      mouths++;
    }

  // ---- onto the stage: each square's each kind one thing of the scene
  const push = { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }; // (a surface lies a hand over its bed: far off the two would be one depth)
  const mats = {
    asphalt: new THREE.MeshStandardMaterial({ map: roadTexture(), roughness: 0.9, ...push }),
    dirt: new THREE.MeshStandardMaterial({ map: dirtTexture(), roughness: 1, ...push }),
    rail: new THREE.MeshStandardMaterial({ map: railTexture(W.roads.find(r => r.rail)?.w || 4.5), roughness: 1, ...push }),
    solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
  };
  const things = [];
  for (const [key, p] of piles) {
    const kind = key.slice(key.lastIndexOf(',') + 1), mesh = p.mesh(mats[kind], kind === 'solid');
    mesh.name = 'island-road-' + kind;
    scene.add(mesh);
    things.push(mesh);
  }
  return { things, count: { surfaces: things.filter(m => m.name !== 'island-road-solid').length, decks: W.decks.length, mouths }, kinds };
}
