// Neon City on the page, its greybox (the Sim's: shared/neon-map.js W.neon; numbers: config/neon.js), fetched only for
// its map (game.js): the city's shapes, to judge its scale from her camera and from her car before it is dressed.
//   the ground   one mesh: the city's floor, the pavements a shade lighter, the carriageways dark, their dashed lines,
//                the plaza, the alleys
//   the houses   one mesh: every podium and tower a box, the city's wall a ring of the same walls, taller than all;
//                their windows a picture laid on in metres (a storey a row), lit by its own colours at night: one
//                material, one draw
//   the walkway  its deck, rails, stairs and posts: plain shapes, in the ground's mesh
// It decides nothing: every place is the Sim's map. Made once, with the game.
import * as THREE from 'three';

// The picture's numbers (not the game's). ground: colours (sRGB) and m over the city's floor; walls: the houses' colours
// by their tint, the landmark's; win: the windows' picture, `across` windows of `wide` m and `rows` storeys a tile,
// a window `lit` by the share, its colours by their shares; glow: × the lit windows' light; line: m of dash, of gap, wide
export const LOOK = {
  ground: { floor: 0x2a2d35, walk: 0x5b606c, road: 0x23262d, plaza: 0x4a4e58, alley: 0x33363e, line: 0xd8d8cf, lift: { floor: 0.01, alley: 0.02, walk: 0.03, road: 0.05, line: 0.06 } },
  walls: [0x6b7180, 0x5a6273, 0x7a7f88, 0x6a6078, 0x55666c, 0x7d776f, 0x616878, 0x4c525e], mega: 0x3a4256, cityWall: 0x444852,
  win: { across: 8, wide: 2.5, rows: 8, lit: 0.24, colours: [[0xffd9a0, 0.5], [0xbfe6ff, 0.3], [0x7ff0ff, 0.12], [0xff7ae0, 0.08]] },
  glow: 0.75,
  dim: '#262a33', // the walls' own faint light at night (the street's glow on them): the light picture's wall
  line: { dash: 3, gap: 5, wide: 0.15 },
  deck: { slab: 0x585c66, rail: 0x9aa0a8, stair: 0x4d515a, post: 0x3c4048 },
};
const C = hex => new THREE.Color(hex);

// ---------------------------------------------------------------- the windows' pictures
// Two of one tile: the wall's (the glass a shade darker than the wall) and the light's (the lit windows' colours, the
// rest the wall's faint glow, the dark glass darker). A cell a window: its middle the glass, its edge (and the tile's
// first pixels: a roof's) wall.
function windows() {
  const Q = LOOK.win, cell = 64, n = Q.across, m = Q.rows, size = [n * cell, m * cell];
  const make = () => {
    const c = document.createElement('canvas');
    [c.width, c.height] = size;
    return c;
  };
  const wall = make(), light = make(), a = wall.getContext('2d'), b = light.getContext('2d');
  a.fillStyle = '#cfcfcf';
  a.fillRect(0, 0, ...size);
  b.fillStyle = LOOK.dim;
  b.fillRect(0, 0, ...size);
  let s = 12345;
  const rand = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const x = i * cell + 16, y = j * cell + 18, w = cell - 32, h = cell - 36;
      a.fillStyle = '#4a4e57';
      a.fillRect(x, y, w, h);
      b.fillStyle = '#05060a';
      b.fillRect(x, y, w, h); // (dark glass: darker than the wall's glow)
      if (rand() > Q.lit) continue;
      let k = rand(), hex = Q.colours[0][0];
      for (const [c, share] of Q.colours) if ((k -= share) < 0) {
        hex = c;
        break;
      }
      b.fillStyle = '#' + hex.toString(16).padStart(6, '0');
      b.fillRect(x, y, w, h);
    }
  const tex = c => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  return { map: tex(wall), light: tex(light), tile: [n * Q.wide, m] }; // (tile: m across, storeys up)
}

// ---------------------------------------------------------------- shapes
// Flat-shaded triangles, each point with its colour and its place in the windows' picture
class Heap {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.uv = [];
  }
  quad(p, n, colour, uv) {
    for (const k of [0, 1, 2, 0, 2, 3]) this.pos.push(...p[k]), this.nor.push(...n), this.col.push(colour.r, colour.g, colour.b), this.uv.push(...(uv ? uv[k] : [0.004, 0.004]));
  }
  // a flat patch over the ground at y
  flat(x0, z0, x1, z1, y, colour) {
    this.quad([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, 1, 0], colour);
  }
  // a box from y0 to y1; with `tile` its walls carry the windows' picture in metres (storeys of `storey` m)
  box(x0, z0, x1, z1, y0, y1, colour, tile = null, storey = 1) {
    const u = (a, b) => (tile ? [a / tile[0], b / tile[0]] : [0.004, 0.004]), v = y => (tile ? y / (storey * tile[1]) : 0.004);
    const side = (p, n, a, b) => {
      const [ua, ub] = u(a, b);
      this.quad(p, n, colour, tile ? [[ua, v(y0)], [ub, v(y0)], [ub, v(y1)], [ua, v(y1)]] : null);
    };
    side([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], x0, x1);
    side([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], -x1, -x0);
    side([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], -z1, -z0);
    side([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], z0, z1);
    this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], colour);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere();
    return g;
  }
}

// ---------------------------------------------------------------- the ground and the walkway
function groundOf(N) {
  const G = LOOK.ground, L = G.lift, y = N.y, H = N.half, t = N.wall.t, heap = new Heap();
  heap.flat(-H, -H, H, H, y + L.floor, C(G.floor));
  for (const a of N.alleys) heap.flat(a.x0, a.z0, a.x1, a.z1, y + L.alley, C(G.alley));
  const P = N.plaza;
  heap.flat(P.x0, P.z0, P.x1, P.z1, y + L.walk, C(G.plaza));
  const lim = H - t, band = (s, a, b, lift, colour) => (s.along === 'x' ? heap.flat(-lim, a, lim, b, y + lift, colour) : heap.flat(a, -lim, b, lim, y + lift, colour));
  // (the pavements first, the carriageways over them: where two streets cross, the asphalt runs on over the pavement)
  for (const s of N.streets) {
    band(s, s.a, s.b, L.walk, C(G.walk));
    band(s, s.mid - s.road, s.mid + s.road, L.road, C(G.road));
  }
  // the dashed middle line, broken where another street's carriageway crosses
  const D = LOOK.line, line = C(G.line);
  for (const s of N.streets) {
    const across = N.streets.filter(o => o.along !== s.along).map(o => [o.mid - o.road, o.mid + o.road]);
    for (let p = -lim; p < lim; p += D.dash + D.gap) {
      const q = Math.min(p + D.dash, lim);
      if (across.some(([a, b]) => q > a && p < b)) continue;
      if (s.along === 'x') heap.flat(p, s.mid - D.wide / 2, q, s.mid + D.wide / 2, y + L.line, line);
      else heap.flat(s.mid - D.wide / 2, p, s.mid + D.wide / 2, q, y + L.line, line);
    }
  }
  // the walkway: its slab, rails, stairs and posts
  const K = N.deck, DK = LOOK.deck;
  heap.box(K.x0, K.z0, K.x1, K.z1, K.top - K.thick, K.top, C(DK.slab));
  for (const r of K.rails) heap.box(r.x0, r.z0, r.x1, r.z1, K.top, K.top + 1.1, C(DK.rail));
  for (const s of K.stairs) heap.box(s.x0, s.z0, s.x1, s.z1, y, s.top, C(DK.stair));
  for (const p of K.posts) heap.box(p.x - 0.3, p.z - 0.3, p.x + 0.3, p.z + 0.3, y, K.top - K.thick, C(DK.post));
  const mesh = new THREE.Mesh(heap.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.05 }));
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------- the houses and the city's wall
function housesOf(N) {
  const pic = windows(), heap = new Heap(), y = N.y, S = N.storey, H = N.half, t = N.wall.t, top = y + N.wall.h;
  for (const h of N.houses) {
    const colour = C(h.mega ? LOOK.mega : LOOK.walls[h.tint % LOOK.walls.length]);
    if (h.tower) {
      const yp = y + h.podium * S;
      heap.box(h.x0, h.z0, h.x1, h.z1, y, yp, colour, pic.tile, S);
      heap.box(h.tower.x0, h.tower.z0, h.tower.x1, h.tower.z1, yp, y + h.h, colour, pic.tile, S);
    } else heap.box(h.x0, h.z0, h.x1, h.z1, y, y + h.h, colour, pic.tile, S);
  }
  const wall = C(LOOK.cityWall);
  for (const [x0, z0, x1, z1] of [[-H, -H, H, -H + t], [-H, H - t, H, H], [-H, -H + t, -H + t, H - t], [H - t, -H + t, H, H - t]]) heap.box(x0, z0, x1, z1, y, top, wall, pic.tile, S);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: pic.map, emissive: 0xffffff, emissiveMap: pic.light, emissiveIntensity: LOOK.glow, roughness: 0.85, metalness: 0.1 });
  const mesh = new THREE.Mesh(heap.geometry(), mat);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** The city drawn into the scene: its ground with the walkway, its houses with the wall. @param scene @param W  the map (W.neon) */
export function neonView(scene, W) {
  const meshes = [groundOf(W.neon), housesOf(W.neon)];
  for (const m of meshes) scene.add(m);
  return meshes;
}
