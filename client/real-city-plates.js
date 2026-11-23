// Warsaw's plates on its houses (shared/world/warsaw-plates.js, made by tools/real-city/osm-plates.mjs): an address's
// plate by the house's door, its street small over its number, the area's name on a red band; and a street's plate at a
// crossing, high on the corner house. White on blue, brown in the Old Town and along the Royal Route. A square of the map
// at a time (client/real-city-scene.js), one canvas and one mesh for all its plates, as its signs are.
import * as THREE from 'three';

// cell: px of a plate's cell on the canvas (an address's takes its left half); px: canvas pixels a metre of a plate;
// up: m over the ground to an address's middle, a street plate's; out: m off the wall; size: m, an address's [w, h], a
// street's; glow: by day, and more at night; colours: the blue, the brown, the band's red
export const PLATES = {
  cell: [256, 72], cols: 4, up: [2.75, 3.95], out: 0.16, size: { home: [0.71, 0.4], street: [1.45, 0.41] },
  glow: [0.12, 0.6], blue: '#1d4f96', brown: '#6b3b24', red: '#c8202c',
};
// a street's name as its plate says it: «ul.» before a street's, none before an avenue's, a square's, a roundabout's…
const BARE = /^(aleja|aleje|al\.|plac|pl\.|rondo|most|bulwar|skwer|park|wybrzeże|rynek|pasaż|osiedle|ogród|zaułek|droga|trakt)\b/i;
const full = n => (BARE.test(n) ? n : 'ul. ' + n);

/**
 * @param {any[]} homes the square's address plates [x, y, deg, street, number, area, brown]
 * @param {any[]} streets its street plates [x, y, deg, street, area, brown]
 * @param {{names: string[], areas: string[]}} T the plates' names
 * @param {(x: number, y: number) => number} hAt the ground's height at the map's local metres
 */
export function plates(homes, streets, T, hAt) {
  const all = [...homes.map(p => ({ p, home: true })), ...streets.map(p => ({ p, home: false }))];
  if (!all.length) return null;
  const [CW, CH] = PLATES.cell, cols = PLATES.cols, rows = Math.ceil(all.length / cols), W = CW * cols, H = CH * rows;
  const can = document.createElement('canvas');
  can.width = W;
  can.height = H;
  const x = can.getContext('2d');
  x.textBaseline = 'middle';
  const pos = [], uv = [], nrm = [], idx = [];
  all.forEach(({ p, home }, i) => {
    const cx = (i % cols) * CW, cy = Math.floor(i / cols) * CH, street = T.names[p[3]] || '';
    const area = home ? p[5] : p[4], brown = home ? p[6] : p[5], [w, h] = home ? PLATES.size.home : PLATES.size.street;
    const cw = home ? CW / 2 : CW; // (an address's plate: the left half of its cell)
    paint(x, cx, cy, cw, CH, { home, street, number: home ? p[4] : '', area: area >= 0 ? T.areas[area] : '', brown });
    // on its wall, out of it by `out`, at its height over the ground there
    const a = (p[2] * Math.PI) / 180, nx = Math.cos(a), nz = -Math.sin(a), rx = nz, rz = -nx, o = PLATES.out;
    const wx = p[0] / 10 + nx * o, wz = -p[1] / 10 + nz * o, y = hAt(p[0] / 10, p[1] / 10) + (home ? PLATES.up[0] : PLATES.up[1]);
    const k = pos.length / 3, hw = w / 2, hh = h / 2;
    pos.push(wx - rx * hw, y - hh, wz - rz * hw, wx + rx * hw, y - hh, wz + rz * hw, wx + rx * hw, y + hh, wz + rz * hw, wx - rx * hw, y + hh, wz - rz * hw);
    const u0 = cx / W, u1 = (cx + cw) / W, v0 = 1 - (cy + CH) / H, v1 = 1 - cy / H;
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    for (let j = 0; j < 4; j++) nrm.push(nx, 0, nz);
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
  // (the same kind of material as the signs': no other shader is built for it)
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: PLATES.glow[0], roughness: 0.5 });
  const mesh = new THREE.Mesh(geo, mat);
  return {
    mesh,
    night(/** @type {number} */ k) {
      mat.emissiveIntensity = PLATES.glow[0] + PLATES.glow[1] * k;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}

// a plate on its cell: its field (blue or brown) with a white rim, its words, the red band with the area's name
function paint(x, cx, cy, cw, ch, { home, street, number, area, brown }) {
  const band = Math.round(ch * 0.24), field = brown ? PLATES.brown : PLATES.blue;
  x.fillStyle = '#ffffff';
  x.fillRect(cx, cy, cw, ch);
  x.fillStyle = field;
  x.fillRect(cx + 3, cy + 3, cw - 6, ch - band - 5);
  x.fillStyle = PLATES.red;
  x.fillRect(cx + 3, cy + ch - band - 1, cw - 6, band - 2);
  x.fillStyle = '#ffffff';
  x.textAlign = 'center';
  const mid = cx + cw / 2, top = cy + 3, fh = ch - band - 5;
  if (home) {
    x.font = `600 ${Math.round(fh * 0.22)}px system-ui, Arial, sans-serif`;
    x.fillText(full(street), mid, top + fh * 0.2, cw - 12);
    x.font = `800 ${Math.round(fh * 0.62)}px system-ui, Arial, sans-serif`;
    x.fillText(number, mid, top + fh * 0.64, cw - 12);
  } else {
    x.font = `700 ${Math.round(fh * 0.62)}px system-ui, Arial, sans-serif`;
    x.fillText(full(street), mid, top + fh * 0.53, cw - 14);
  }
  if (area) {
    x.font = `600 ${Math.round(band * 0.7)}px system-ui, Arial, sans-serif`;
    x.fillText(area, mid, cy + ch - band / 2 - 1, cw - 12);
  }
}
