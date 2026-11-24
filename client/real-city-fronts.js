// The shop fronts of a real city's places (client/real-city-scene.js, beside their signs: client/real-city-signs.js): under a
// shop's, a café's, a chemist's, a bank's sign its ground floor is a shop front of its own — a frame and a door in its
// chain's colours (else its kind's), the window with its wares, a fascia — and what stands at it: an awning, a sign that
// sticks out of the wall, a cash machine at a bank, tables at a café. The fronts of a square of the map are drawn once on
// one canvas (a cell a place) and are one mesh that reads its cells, as the signs are; made and freed with them.
// Nothing here is a wall: she walks through a café's table as through a lamp post (the Sim's walls are the houses').
import * as THREE from 'three';
import { frontDoor } from '../shared/world/front-door.js';

// px: canvas pixels a metre; cell: a place's cell on the canvas, px (its front, its awning's stripes, its swatches; as wide as
// the widest front: tools/real-city/osm-places.mjs FRONT.most × px);
// cols: cells a row; tall: m of a front from the ground (its fascia to the top; the sign hangs over it: SIGNS.up);
// skirt: m it goes on under the ground's height at its middle (the street slopes along a wall); out: m it stands out of
// the wall (a place's point is rounded to a decimetre: nearer, the wall's own face may hide it), its sides closing the gap;
// door: m wide; awning: m out from the wall, m it drops, m its hanging edge; blade: m of the square sign sticking out, m
// over the ground to its middle; atm: m wide, high, out, m over the ground to its foot, the front's width it needs; table: m out from the wall to the
// tables' middles, the front's width a table needs; glow: how bright the window is by day and by how much more at night
export const FRONTS = {
  px: 24, cell: [192, 104], cols: 8, tall: 3, skirt: 0.4, out: 0.1, door: 1,
  awning: { out: 1.1, drop: 0.5, edge: 0.22 }, blade: { side: 0.55, up: 3.95 }, atm: { w: 0.7, h: 1.05, out: 0.14, up: 0.85, room: 2.6 },
  table: { out: 1.35, per: 2.2 }, glow: [0.06, 0.75],
};
// the frame's colour of a place of no chain, by its kind; and of a chain: its board's (tools/real-city/brands.mjs)
const FRAME = { shop: '#3b3f45', eat: '#5a3a24', health: '#2c7a4b', bank: '#2d3f5c' };
const AWNING = { shop: 0.5, eat: 1, health: 0, bank: 0 }; // the share of places of a kind with an awning
const [CW, CH] = FRONTS.cell, FH = Math.round(FRONTS.tall * FRONTS.px), AH = 12, SW = 20; // px: a front's, an awning's stripes', a swatch's height
// the swatches under a cell's awning, by their place across it (each SW px square): the blade sign, the cash machine's face,
// metal, a chair's colour, the kick plate's, the table's top
const SWATCH = { blade: 0, atm: 1, metal: 2, chair: 3, kick: 4, top: 5 };

// places: the square's [x, y (dm), deg, kind, name, chain?]; wide: each one's front, dm (0: none); kinds: the kinds' names;
// hAt(x, y): the ground's height there; chains: the chains' board and letters' colours. Returns {mesh, night(k), dispose()},
// or null if no place of the square has a front
export function fronts(places, wide, kinds, hAt, chains = []) {
  const list = places.map((p, i) => ({ p, w: wide[i] / 10 })).filter(q => q.w > 0 && FRAME[kinds[q.p[3]]]);
  if (!list.length) return null;
  const rows = Math.ceil(list.length / FRONTS.cols), W = CW * FRONTS.cols, H = CH * rows;
  const can = paper(W, H), lit = paper(W, H), x = can.getContext('2d'), l = lit.getContext('2d');
  l.fillStyle = '#000';
  l.fillRect(0, 0, W, H);
  const pos = [], uv = [], nrm = [], idx = [];
  // a quad: its four corners (anticlockwise as seen from where its normal looks), its normal, the canvas box it shows (px)
  const quad = (c, n, [u0, v0, u1, v1]) => {
    const k = pos.length / 3;
    for (const q of c) pos.push(q[0], q[1], q[2]);
    uv.push(u0 / W, 1 - v1 / H, u1 / W, 1 - v1 / H, u1 / W, 1 - v0 / H, u0 / W, 1 - v0 / H);
    for (let i = 0; i < 4; i++) nrm.push(n[0], n[1], n[2]);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  list.forEach(({ p, w }, i) => {
    const [px, py, deg, kind, name, chain] = p, own = chain === undefined ? null : chains[chain], kn = kinds[kind];
    const cx = (i % FRONTS.cols) * CW, cy = Math.floor(i / FRONTS.cols) * CH, seed = hash(px, py);
    const frame = own ? own.board : FRAME[kn], ink = own ? own.text : '#ffffff';
    const fw = Math.min(CW, Math.round(w * FRONTS.px)), door = frontDoor(px, py, w).right ? 1 : 0; // (the door at its left or its right: where F takes her in, shared/world/shop-room.js)
    const awning = own ? kn !== 'bank' && kn !== 'health' : hash(px + 7, py) < AWNING[kn];
    const sw = n => [cx + n * SW + 2, cy + FH + AH + 2, cx + (n + 1) * SW - 2, cy + FH + AH + SW - 2];
    paint(x, l, { cx, cy, fw, kn, frame, ink, door, seed, name, own });
    // where it stands: the wall's point, its way out (n), its right as seen from the street (r), the ground there
    const a = (deg * Math.PI) / 180, nx = Math.cos(a), nz = -Math.sin(a), rx = nz, rz = -nx;
    const wx = px / 10, wz = -py / 10, y0 = hAt(px / 10, py / 10), half = w / 2;
    const P = (s, y, o) => [wx + rx * s + nx * o, y, wz + rz * s + nz * o]; // s: m to its right, y: height, o: m out of the wall
    const N = [nx, 0, nz];
    // the front, and its skirt down into the ground
    quad([P(-half, y0, FRONTS.out), P(half, y0, FRONTS.out), P(half, y0 + FRONTS.tall, FRONTS.out), P(-half, y0 + FRONTS.tall, FRONTS.out)], N, [cx, cy, cx + fw, cy + FH]);
    quad([P(-half, y0 - FRONTS.skirt, FRONTS.out), P(half, y0 - FRONTS.skirt, FRONTS.out), P(half, y0, FRONTS.out), P(-half, y0, FRONTS.out)], N, sw(SWATCH.kick));
    const yb = y0 - FRONTS.skirt, yt = y0 + FRONTS.tall, o0 = -0.1, o1 = FRONTS.out, jamb = sw(SWATCH.kick);
    quad([P(half, yb, o1), P(half, yb, o0), P(half, yt, o0), P(half, yt, o1)], [rx, 0, rz], jamb);
    quad([P(-half, yb, o0), P(-half, yb, o1), P(-half, yt, o1), P(-half, yt, o0)], [-rx, 0, -rz], jamb);
    quad([P(-half, yt, o1), P(half, yt, o1), P(half, yt, o0), P(-half, yt, o0)], [0, 1, 0], jamb);
    if (awning) {
      // a slope from over the window out over the pavement, its edge hanging from it; its stripes run out from the wall
      const A = FRONTS.awning, top = y0 + FRONTS.tall - 0.08, low = top - A.drop, s = half - 0.1, len = Math.hypot(A.out, A.drop);
      const up = [(nx * A.drop) / len, A.out / len, (nz * A.drop) / len], stripes = [cx, cy + FH, cx + fw, cy + FH + AH];
      quad([P(-s, low, A.out), P(s, low, A.out), P(s, top, FRONTS.out), P(-s, top, FRONTS.out)], up, stripes);
      quad([P(-s, low - A.edge, A.out), P(s, low - A.edge, A.out), P(s, low, A.out), P(-s, low, A.out)], N, stripes);
    }
    if (own || kn === 'health') {
      // the square sign sticking out of the wall at the front's end where the door is not: its two faces
      const B = FRONTS.blade, e = (door ? -1 : 1) * (half - 0.05), yb = y0 + B.up, h = B.side / 2, o0 = 0.12, o1 = o0 + B.side;
      const face = sw(SWATCH.blade);
      quad([P(e, yb - h, o1), P(e, yb - h, o0), P(e, yb + h, o0), P(e, yb + h, o1)], [rx, 0, rz], face);
      quad([P(e, yb - h, o0), P(e, yb - h, o1), P(e, yb + h, o1), P(e, yb + h, o0)], [-rx, 0, -rz], face);
    }
    if (kn === 'bank' && w >= FRONTS.atm.room) {
      // the cash machine: a box out of the wall at the window's end, away from the door
      const T = FRONTS.atm, s = (door ? -1 : 1) * (half - 0.25 - T.w / 2);
      box(quad, P, rx, rz, nx, nz, s, y0 + T.up, FRONTS.out, T.w, T.h, T.out, sw(SWATCH.atm), sw(SWATCH.metal));
    }
    if (kn === 'eat' && w >= FRONTS.table.per) {
      // a table or two on the pavement, two chairs at each (along the wall, facing each other)
      const n = Math.min(2, Math.floor(w / FRONTS.table.per)), o = FRONTS.table.out, top = sw(SWATCH.top), metal = sw(SWATCH.metal), seat = sw(SWATCH.chair);
      for (let k = 0; k < n; k++) {
        const s = (k - (n - 1) / 2) * FRONTS.table.per;
        box(quad, P, rx, rz, nx, nz, s, y0 + 0.72, o - 0.3, 0.6, 0.04, 0.6, top, top);
        box(quad, P, rx, rz, nx, nz, s, y0, o - 0.03, 0.06, 0.72, 0.06, metal, metal);
        for (const side of [-1, 1]) {
          const c = s + side * 0.55;
          box(quad, P, rx, rz, nx, nz, c, y0 + 0.44, o - 0.2, 0.4, 0.04, 0.4, seat, seat);
          box(quad, P, rx, rz, nx, nz, c + side * 0.18, y0 + 0.44, o - 0.2, 0.04, 0.42, 0.4, seat, seat);
          box(quad, P, rx, rz, nx, nz, c, y0, o - 0.02, 0.04, 0.44, 0.04, metal, metal);
        }
      }
    }
  });
  const tex = texture(can), glow = texture(lit);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setIndex(idx);
  // (the same kind of material as the signs': no other shader is built for it)
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: glow, emissiveIntensity: FRONTS.glow[0], roughness: 0.6 });
  const mesh = new THREE.Mesh(geo, mat);
  return {
    mesh,
    // k: 0 day … 1 night
    night(k) {
      mat.emissiveIntensity = FRONTS.glow[0] + FRONTS.glow[1] * k;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      tex.dispose();
      glow.dispose();
    },
  };
}

// a box standing on the ground at s m right of the wall's point, its foot y, from o m out of the wall o + d out; w wide, h
// high; its face out (its swatch `face`), its top and sides (`rest`)
function box(quad, P, rx, rz, nx, nz, s, y, o, w, h, d, face, rest) {
  const a = s - w / 2, b = s + w / 2, t = y + h, f = o + d;
  quad([P(a, y, f), P(b, y, f), P(b, t, f), P(a, t, f)], [nx, 0, nz], face);
  quad([P(a, t, f), P(b, t, f), P(b, t, o), P(a, t, o)], [0, 1, 0], rest);
  quad([P(b, y, f), P(b, y, o), P(b, t, o), P(b, t, f)], [rx, 0, rz], rest);
  quad([P(a, y, o), P(a, y, f), P(a, t, f), P(a, t, o)], [-rx, 0, -rz], rest);
}

// a place's cell: its front (the fascia, the window with its wares and its mullions, the door, the kick plate) on the
// colour canvas, its lit window on the glow canvas; its awning's stripes; its swatches
function paint(x, l, { cx, cy, fw, kn, frame, ink, door, seed, name, own }) {
  const P = FRONTS.px, dw = Math.round(FRONTS.door * P), fascia = Math.round(0.42 * P), kick = Math.round(0.35 * P), side = 3;
  const g0 = cy + fascia, g1 = cy + FH - kick; // the glass's top and foot
  x.fillStyle = frame;
  x.fillRect(cx, cy, fw, FH);
  x.fillStyle = shade(frame, -0.35);
  x.fillRect(cx, g1, fw, kick);
  // the door and the window, each a pane in the frame
  const d0 = door ? cx + fw - side - dw : cx + side, w0 = door ? cx + side : cx + side + dw + side, w1 = door ? cx + fw - side - dw - side : cx + fw - side;
  glass(x, l, d0 + 2, g0, dw - 4, FH - fascia - 2, seed, 'door');
  glass(x, l, w0, g0, Math.max(4, w1 - w0), g1 - g0, seed, kn);
  // the handle; the mullions of a wide window
  x.fillStyle = '#d8d8d8';
  x.fillRect(door ? d0 + 5 : d0 + dw - 8, g0 + (g1 - g0) * 0.5, 3, 8);
  x.fillStyle = frame;
  for (let m = w0 + 2.2 * P; m < w1 - P; m += 2.2 * P) x.fillRect(Math.round(m), g0, 3, g1 - g0);
  // the fascia's line, in the letters' colour (a chain's stripe; a plain place's thin rule)
  x.fillStyle = own ? ink : shade(frame, 0.25);
  x.fillRect(cx, cy + fascia - (own ? 5 : 3), fw, own ? 3 : 1);
  // the awning: stripes of the frame's colour and white (a café's), or the frame's with a pale rim (a chain's)
  for (let s = 0; s < fw; s += 12) {
    x.fillStyle = kn === 'eat' && !own ? (s / 12) % 2 ? '#f2efe6' : frame : (s / 12) % 2 ? frame : shade(frame, -0.12);
    x.fillRect(cx + s, cy + FH, 12, AH);
  }
  x.fillStyle = own ? ink : '#f2efe6';
  x.fillRect(cx, cy + FH + AH - 3, fw, 3);
  // the swatches
  const at = n => [cx + n * SW, cy + FH + AH];
  let [sx, sy] = at(SWATCH.blade);
  x.fillStyle = kn === 'health' && !own ? '#ffffff' : frame;
  x.fillRect(sx, sy, SW, SW);
  if (kn === 'health' && !own) {
    x.fillStyle = '#21a35a';
    x.fillRect(sx + 7, sy + 3, 6, 14);
    x.fillRect(sx + 3, sy + 7, 14, 6);
  } else {
    x.fillStyle = ink;
    x.font = `800 ${SW - 6}px system-ui, Arial, sans-serif`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(name.slice(0, 1), sx + SW / 2, sy + SW / 2 + 1);
  }
  [sx, sy] = at(SWATCH.atm);
  x.fillStyle = '#9aa0a6';
  x.fillRect(sx, sy, SW, SW);
  x.fillStyle = frame;
  x.fillRect(sx, sy, SW, 4);
  x.fillStyle = '#16232f';
  x.fillRect(sx + 4, sy + 6, SW - 8, 6);
  x.fillStyle = '#505860';
  x.fillRect(sx + 6, sy + 14, SW - 12, 4);
  l.fillStyle = '#4a7fae';
  l.fillRect(sx + 4, sy + 6, SW - 8, 6);
  const fill = (n, c) => (([sx, sy] = at(n)), (x.fillStyle = c), x.fillRect(sx, sy, SW, SW));
  fill(SWATCH.metal, '#3c3f43');
  fill(SWATCH.chair, kn === 'eat' && !own ? '#7a5434' : frame);
  fill(SWATCH.kick, shade(frame, -0.35));
  fill(SWATCH.top, '#e9e4d8');
}

// a pane: the street mirrored in it at the top, the shop behind it (what a kind holds), and its light at night
function glass(x, l, gx, gy, gw, gh, seed, kn) {
  const sky = x.createLinearGradient(0, gy, 0, gy + gh);
  sky.addColorStop(0, '#9fb7c8');
  sky.addColorStop(0.35, '#4f6676');
  sky.addColorStop(1, '#27323a');
  x.fillStyle = sky;
  x.fillRect(gx, gy, gw, gh);
  l.fillStyle = '#5c4a30';
  l.fillRect(gx, gy, gw, gh);
  const r = mulberry(Math.floor(seed * 1e9));
  if (kn === 'shop' || kn === 'health') {
    // shelves of wares
    for (let s = gy + gh * 0.3; s < gy + gh - 4; s += gh * 0.22) {
      x.fillStyle = 'rgba(230,230,225,0.55)';
      x.fillRect(gx + 2, Math.round(s), gw - 4, 2);
      for (let q = gx + 3; q < gx + gw - 6; q += 4 + Math.floor(r() * 5)) {
        x.fillStyle = `hsla(${Math.floor(r() * 360)},55%,${45 + Math.floor(r() * 25)}%,0.8)`;
        x.fillRect(q, Math.round(s) - 5, 3, 5);
      }
    }
    l.fillStyle = '#a49c84';
    l.fillRect(gx + 1, gy + gh * 0.25, gw - 2, gh * 0.75 - 1);
  } else if (kn === 'eat') {
    // warm lamps, tables' backs
    for (let q = gx + 8; q < gx + gw - 4; q += 18) {
      x.fillStyle = 'rgba(255,205,130,0.85)';
      x.beginPath();
      x.arc(q, gy + gh * 0.28, 3, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = 'rgba(40,28,20,0.7)';
      x.fillRect(q - 6, gy + gh * 0.68, 12, 3);
    }
    l.fillStyle = '#8a6438';
    l.fillRect(gx + 1, gy + 1, gw - 2, gh - 2);
    l.fillStyle = '#ffd59a';
    for (let q = gx + 8; q < gx + gw - 4; q += 18) {
      l.beginPath();
      l.arc(q, gy + gh * 0.28, 5, 0, Math.PI * 2);
      l.fill();
    }
  } else if (kn === 'bank') {
    // a counter, a poster
    x.fillStyle = 'rgba(230,235,240,0.7)';
    x.fillRect(gx + gw * 0.15, gy + gh * 0.2, Math.min(18, gw * 0.3), gh * 0.45);
    l.fillStyle = '#9fb4c9';
    l.fillRect(gx + 1, gy + 1, gw - 2, gh - 2);
  } else {
    l.fillStyle = '#8a7656';
    l.fillRect(gx + 1, gy + 1, gw - 2, gh - 2);
  }
  // the sheen of the sky across it
  x.fillStyle = 'rgba(255,255,255,0.12)';
  x.beginPath();
  x.moveTo(gx + gw * 0.15, gy);
  x.lineTo(gx + gw * 0.4, gy);
  x.lineTo(gx + gw * 0.1, gy + gh);
  x.lineTo(gx, gy + gh);
  x.lineTo(gx, gy + gh * 0.6);
  x.fill();
}

function paper(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function texture(can) {
  const t = new THREE.CanvasTexture(can);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// a colour lighter (k > 0) or darker (k < 0) by a share
function shade(hex, k) {
  const c = new THREE.Color(hex);
  return '#' + (k < 0 ? c.multiplyScalar(1 + k) : c.lerp(new THREE.Color(1, 1, 1), k)).getHexString();
}
// 0…1 of two whole numbers, the same every time; and a stream of them from one
function hash(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function mulberry(s) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
