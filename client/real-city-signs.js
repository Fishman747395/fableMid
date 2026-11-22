// The signs of a real city's places (client/real-city-scene.js): a shop, a cafe, a bank, a station from the map — its name on a
// board on the wall it stands by, lit at night. The names of a tile are drawn once on one canvas (a cell a name) and the boards
// are one mesh that reads its cells; made only for the tiles one is near enough to read them in, and freed again further off.
import * as THREE from 'three';

// patch: m, the side of a square of a tile whose signs are made together (client/real-city-scene.js); near / far: m from a
// square's middle — its signs are made nearer than `near`, freed further than `far`; max: boards a square (the first so many);
// up: m over the ground to a board's middle (over a shop's window: client/real-city-facade.js draws it from 0.55 to 2.85 m);
// tall: a board's height, m; wide: its width for the cell's full width, m; out: m off the wall; cell: a name's cell on the
// canvas, px; cols: cells a row; glow: how bright a board is by day and by how much more at night
export const SIGNS = { patch: 100, near: 190, far: 250, max: 160, up: 3.3, tall: 0.56, wide: 4, out: 0.14, cell: [256, 36], cols: 4, glow: [0.1, 0.95] };
// a board's colour by the kind of place (tools/real-city/osm-to-scene.py PLACES)
const BOARD = { shop: '#1f5fa8', eat: '#b3402a', bank: '#1d3f6e', health: '#1f8a4c', fun: '#7a3aa0', fuel: '#c9871a', office: '#4a5560',
  church: '#6b5a3a', school: '#2a7a8a', hotel: '#8a2f5a', sight: '#a0782a', station: '#c22b2b' };

// places: [[x, y, the angle its wall faces (degrees: 0 east, 90 north), kind, name, chain?], …] in decimetres, x east and
// y north; kinds: the kinds' names; hAt(x, y): the ground's height there; chains: a chain's board and letters' colours (a
// place of a chain is drawn in them, tools/real-city/brands.mjs; else its kind's). Returns {mesh, night(k), dispose()}
export function signs(places, kinds, hAt, chains = []) {
  const list = places.slice(0, SIGNS.max), [cw, ch] = SIGNS.cell, rows = Math.ceil(list.length / SIGNS.cols);
  const can = document.createElement('canvas');
  can.width = cw * SIGNS.cols;
  can.height = ch * rows;
  const x = can.getContext('2d'), pos = [], uv = [], nrm = [], idx = [];
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  list.forEach(([px, py, deg, kind, name, chain], i) => {
    const own = chain === undefined ? null : chains[chain];
    // the name in its cell: as big as fits, on a board of the kind's colour just wider than the name
    const cx = (i % SIGNS.cols) * cw, cy = Math.floor(i / SIGNS.cols) * ch;
    let size = 22;
    x.font = `700 ${size}px system-ui, Arial, sans-serif`;
    let tw = x.measureText(name).width;
    if (tw > cw - 20) {
      size = Math.max(11, Math.floor((size * (cw - 20)) / tw));
      x.font = `700 ${size}px system-ui, Arial, sans-serif`;
      tw = Math.min(x.measureText(name).width, cw - 20);
    }
    const bw = Math.min(cw, tw + 20);
    x.fillStyle = own ? own.board : BOARD[kinds[kind]] || '#3a4250';
    x.fillRect(cx + (cw - bw) / 2, cy + 1, bw, ch - 2);
    x.fillStyle = own ? own.text : '#fff';
    x.fillText(name, cx + cw / 2, cy + ch / 2 + 1, cw - 20);
    // the board: on the wall's point, out of it by a hand, as wide as its name; the wall's right is to the left of its outward side.
    // One-sided: seen from behind (from a roof, through a wall) its name would read mirrored
    const a = (deg * Math.PI) / 180, nx = Math.cos(a), nz = -Math.sin(a), half = ((bw / cw) * SIGNS.wide) / 2;
    const wx = px / 10 + nx * SIGNS.out, wz = -py / 10 + nz * SIGNS.out, y = hAt(px / 10, py / 10) + SIGNS.up, rx = nz, rz = -nx;
    const u0 = (cx + (cw - bw) / 2) / can.width, u1 = (cx + (cw + bw) / 2) / can.width, v0 = 1 - (cy + ch) / can.height, v1 = 1 - cy / can.height;
    const k = pos.length / 3;
    pos.push(wx - rx * half, y - SIGNS.tall / 2, wz - rz * half, wx + rx * half, y - SIGNS.tall / 2, wz + rz * half,
      wx + rx * half, y + SIGNS.tall / 2, wz + rz * half, wx - rx * half, y + SIGNS.tall / 2, wz - rz * half);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    for (let q = 0; q < 4; q++) nrm.push(nx, 0, nz);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: SIGNS.glow[0], roughness: 0.6 });
  const mesh = new THREE.Mesh(geo, mat);
  return {
    mesh,
    // k: 0 day … 1 night
    night(k) {
      mat.emissiveIntensity = SIGNS.glow[0] + SIGNS.glow[1] * k;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}
