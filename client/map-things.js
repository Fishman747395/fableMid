// The things the island's map pictures show over its ground (client/map-paint.js paints a picture and calls these, in
// the world's metres: `k` px a metre, level L of the pyramid): the ground the kits laid (the fields with their rows,
// the squares, the paths: W.dress), the roads and the railway, and near: the houses, the kits' things as a map draws
// them, the trees the kits planted, the lands' own things. `near` is what lies in and round the picture (map-paint.js
// IslePictures.near). Like the rest of the page it decides nothing: it reads the map.
import { KITS, HOUSES } from '../shared/config/kits.js';
import { TREES } from '../shared/config/core.js';
import { wallsOf } from '../shared/island-kits.js';

// The things' looks on the map (the picture's numbers, not the game's).
export const LOOK = {
  // the ground the kits laid, by its kind (W.dress; the kinds not here are not drawn: they say what grows there): its
  // colour, how much it covers, and a field's rows: m from one to the next, the colour between them, how much of a row
  // the crop takes (the map's own palette, as its lands' is: the 3D ground's is client/island-dress.js DRESS)
  dress: {
    earth: { c: '#a38c63', a: 1 }, cobble: { c: '#8f8a80', a: 1 }, trod: { c: '#8d8446', a: 0.7 }, ash: { c: '#3b3733', a: 0.92 },
    tilled: { c: '#6f5238', a: 1, rows: { every: 1.2, c: '#54402c', share: 0.5 } },
    crop: { c: '#4f8a2e', a: 1, rows: { every: 1.2, c: '#624a31', share: 0.5 } },
    wheat: { c: '#d6b354', a: 1, rows: { every: 0.9, c: '#b8923c', share: 0.7 } },
    rape: { c: '#e2c93c', a: 1, rows: { every: 0.6, c: '#8a9a3a', share: 0.72 } },
    flax: { c: '#8e8ccc', a: 1, rows: { every: 0.6, c: '#6a8048', share: 0.62 } },
    hay: { c: '#d3bb68', a: 1, rows: { every: 3.6, c: '#a3a85e', share: 0.26 } },
  },
  // the roads: their kerb and their way (a side road's), a bridge's deck, the railway and its ties; px a road is
  // wide at least (`far`: on the coarse levels, which are laid smaller than they are painted)
  road: { kerb: '#6e604c', way: '#f0e4c4', side: '#e8dab6', deck: '#3b3833', rail: '#4f4943', ties: '#7a6248', least: 1.6, far: 2.6 },
  // the houses' roofs by their kind (their lit half; the other is `dark` times as bright), their shadow's colour
  // and how long it is a metre of the wall's height
  roof: { cottage: '#b0673f', farmhouse: '#9a4c33', townhouse: '#7d4a3a', barn: '#9c6b3f', corner: '#86463a', tower: '#85817c', dark: 0.72, shadow: '#00000055', cast: 0.32 },
  // a kit's trees by their kind (the crown's colour); a light spot on its lit side, a shadow on the other
  tree: { oak: '#4d7d2f', birch: '#8eae48', pine: '#2f5c38', gold: '#c39a36', dead: '#7a6a55', palm: '#6e9a3a', lit: '#ffffff40', shadow: '#00000048' },
  // the lands' own things: a colour and a radius (m, times the thing's size) each
  props: { boulder: ['#8d897f', 0.5], hoodoo: ['#b4794c', 0.45], 'moon-shrooms': ['#a184d8', 0.4], skull: ['#ece5d2', 0.35], 'swamp-tree': ['#3c5a33', 0.6], crystals: ['#8fe3f2', 0.45], 'charred-tree': ['#2b2522', 0.4], obsidian: ['#2b2436', 0.45], column: ['#ddd6c6', 0.35], 'boat-wreck': ['#5a4632', 0.5] },
};
const T = KITS.things;

export const rgb = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

// the ground the kits laid, in the order they laid it: the fields with their rows (hatched as wide as a pixel lets
// them be seen), the squares and the yards, the paths (the meadow's own greens are left to the land's tint)
export function paintGround(g, W, near, k, L) {
  const list = W.dress.list, R = LOOK.road;
  const ids = [...near.dress].sort((a, b) => a - b);
  g.lineCap = g.lineJoin = 'round';
  for (const n of ids) {
    const p = list[n], D = LOOK.dress[p.kind];
    const col = D.c;
    g.globalAlpha = D.a < 1 ? D.a * 0.6 : 1;
    if (p.t === 'disc') {
      g.beginPath();
      g.arc(p.x, p.z, p.r, 0, Math.PI * 2);
      g.fillStyle = col;
      g.fill();
    } else if (p.t === 'rect') {
      const w = p.x1 - p.x0, d = p.z1 - p.z0;
      if (D.rows && L >= 4) {
        // the field: the colour between its rows, its rows over it (no finer than 3 px apart: a ploughed field's look)
        g.fillStyle = col;
        g.fillRect(p.x0, p.z0, w, d);
        const every = Math.max(D.rows.every, 3 / k), alongX = p.rows === 'x';
        g.strokeStyle = D.rows.c;
        g.lineWidth = every * (1 - D.rows.share) * 0.9;
        g.lineCap = 'butt';
        g.beginPath();
        if (alongX) for (let z = p.z0 + every / 2; z < p.z1; z += every) (g.moveTo(p.x0, z), g.lineTo(p.x1, z));
        else for (let x = p.x0 + every / 2; x < p.x1; x += every) (g.moveTo(x, p.z0), g.lineTo(x, p.z1));
        g.stroke();
        g.lineCap = 'round';
        // (its edge a little darker: a patchwork's seams)
        g.strokeStyle = '#0000002a';
        g.lineWidth = Math.max(0.6, 1 / k);
        g.strokeRect(p.x0, p.z0, w, d);
      } else {
        g.fillStyle = D.rows ? mean(D) : col;
        g.fillRect(p.x0, p.z0, Math.max(w, 1 / k), Math.max(d, 1 / k));
      }
    } else if (L >= 4) {
      // a path (a little darker at its edge, as trodden ground is)
      g.beginPath();
      p.pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
      g.strokeStyle = R.kerb + '88';
      g.lineWidth = Math.max(p.w + 0.8 / k, 1.6 / k);
      g.stroke();
      g.strokeStyle = col;
      g.lineWidth = Math.max(p.w, 1.1 / k);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
}

// the roads: a kerb, the way over it; a bridge's deck darker and wider; the railway a dark line with its ties
export function paintRoads(g, W, near, k, L) {
  const R = LOOK.road, roads = W.roads, pieces = [...near.roads.values()];
  const trace = (rd, a, b) => {
    g.beginPath();
    for (let i = a; i <= b; i++) (i === a ? g.moveTo : g.lineTo).call(g, rd.pts[i][0], rd.pts[i][1]);
  };
  g.lineCap = g.lineJoin = 'round';
  const order = [...pieces].sort((p, q) => roads[p[0]].w - roads[q[0]].w);
  // (all the kerbs first, then all the ways: a crossing is one road, not two kerbs across each other)
  for (const pass of ['deck', 'kerb', 'way']) {
    for (const [n, a, b] of order) {
      const rd = roads[n];
      if (rd.rail) continue;
      const w = Math.max(rd.w, (L <= 3 ? R.far : R.least) / k);
      if (pass === 'deck') {
        // (a bridge's deck: the runs of its points over the water or the gap)
        for (let i = a; i <= b; i++) {
          if (!rd.deck[i]) continue;
          let j = i;
          while (j < b && rd.deck[j + 1]) j++;
          trace(rd, Math.max(a, i - 1), Math.min(b, j + 1));
          g.strokeStyle = R.deck;
          g.lineWidth = w + Math.max(3, 2.5 / k);
          g.stroke();
          i = j;
        }
        continue;
      }
      trace(rd, a, b);
      g.strokeStyle = pass === 'kerb' ? R.kerb : rd.kind === 'side' ? R.side : R.way;
      g.lineWidth = pass === 'kerb' ? w + Math.max(1.2, 1.4 / k) : w;
      g.stroke();
    }
  }
  for (const [n, a, b] of order) {
    const rd = roads[n];
    if (!rd.rail) continue;
    trace(rd, a, b);
    if (L >= 5) {
      g.strokeStyle = R.ties;
      g.lineWidth = rd.w * 0.7;
      g.setLineDash([0.45, 1.6]);
      g.lineCap = 'butt';
      g.stroke();
      g.setLineDash([]);
      g.lineCap = 'round';
    }
    g.strokeStyle = R.rail;
    g.lineWidth = Math.max(L >= 5 ? rd.w * 0.3 : rd.w * 0.5, 1.2 / k);
    g.stroke();
  }
}

// the trees the kits planted: a shadow to the south-east, the crown, a light spot to the north-west; further off a dot
export function paintTrees(g, near, k, L) {
  const C = LOOK.tree;
  for (const t of near.trees) {
    const K = TREES.kinds[t.kind] || TREES.kinds.oak, r = Math.max(0.8 / k, K.crown * (0.55 + 0.35 * (t.size ?? 0.5)));
    if (L >= 5) {
      g.beginPath();
      g.arc(t.x + r * 0.35, t.z + r * 0.35, r, 0, Math.PI * 2);
      g.fillStyle = C.shadow;
      g.fill();
    }
    g.beginPath();
    g.arc(t.x, t.z, r, 0, Math.PI * 2);
    g.fillStyle = C[t.kind] || C.oak;
    g.fill();
    if (L >= 5) {
      g.beginPath();
      g.arc(t.x - r * 0.28, t.z - r * 0.28, r * 0.5, 0, Math.PI * 2);
      g.fillStyle = C.lit;
      g.fill();
    }
  }
}

// the lands' own things: a dot of their colour each
export function paintProps(g, near, k) {
  const C = LOOK.props;
  for (const p of near.props) {
    const c = C[p.kind];
    if (!c) continue;
    g.beginPath();
    g.arc(p.x, p.z, Math.max(0.6 / k, c[1] * p.s), 0, Math.PI * 2);
    g.fillStyle = c[0];
    g.fill();
  }
}

// the kits' things: the houses (their shadow, their roof in two halves, lit and not), and near, the rest as a map
// draws them: a tent, a fire, a haystack, a fence, a wagon, a stone, a windmill's sails, a pier's planks
export function paintThings(g, near, k, L) {
  const C = LOOK.roof, px = 1 / k;
  const box = (w, fill, line) => {
    g.fillStyle = fill;
    g.fillRect(w[0], w[1], w[2] - w[0], w[3] - w[1]);
    if (line) {
      g.strokeStyle = line;
      g.lineWidth = px;
      g.strokeRect(w[0], w[1], w[2] - w[0], w[3] - w[1]);
    }
  };
  const dot = (x, z, r, fill, line) => {
    g.beginPath();
    g.arc(x, z, Math.max(r, 0.5 * px), 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    if (line) {
      g.strokeStyle = line;
      g.lineWidth = px;
      g.stroke();
    }
  };
  // (the houses' shadows first: no shadow lies on a roof)
  for (const p of near.things) {
    if (!T[p.kind] || !T[p.kind].house || L < 4) continue;
    const cast = Math.min(5, HOUSES[p.kind].top * p.s * C.cast);
    g.fillStyle = C.shadow;
    for (const w of wallsOf(p)) g.fillRect(w[0] + cast * 0.6, w[1] + cast * 0.6, w[2] - w[0] + cast * 0.4, w[3] - w[1] + cast * 0.4);
  }
  for (const p of near.things) {
    const K = T[p.kind];
    if (!K) continue;
    if (K.house) {
      const lit = C[p.kind] || C.cottage, dark = shadeOf(lit, C.dark);
      for (const w of wallsOf(p)) {
        const ww = Math.max(w[2] - w[0], px), dd = Math.max(w[3] - w[1], px);
        if (L < 5) {
          box([w[0], w[1], w[0] + ww, w[1] + dd], dark);
          continue;
        }
        // (the ridge along the longer side: its north or west half lit)
        g.fillStyle = dark;
        g.fillRect(w[0], w[1], ww, dd);
        g.fillStyle = lit;
        if (ww >= dd) g.fillRect(w[0], w[1], ww, dd / 2);
        else g.fillRect(w[0], w[1], ww / 2, dd);
        g.strokeStyle = '#2a1a12aa';
        g.lineWidth = px;
        g.strokeRect(w[0], w[1], ww, dd);
      }
      continue;
    }
    if (L < 5) {
      if (p.kind === 'windmill' || p.kind === 'tent' || p.kind === 'tent-bell' || p.kind === 'tent-a') dot(p.x, p.z, 2.4 * p.s, p.kind === 'windmill' ? '#d8cdb8' : '#d9c39a');
      continue;
    }
    switch (p.kind) {
      case 'windmill': {
        dot(p.x, p.z, 2.7 * p.s, '#d8cdb8', '#5a4a3a');
        g.strokeStyle = '#4a3a2c';
        g.lineWidth = Math.max(0.9, px);
        g.beginPath();
        for (let q = 0; q < 4; q++) {
          const a = p.yaw + Math.PI / 4 + (q * Math.PI) / 2;
          g.moveTo(p.x, p.z);
          g.lineTo(p.x + Math.cos(a) * 9 * p.s, p.z + Math.sin(a) * 9 * p.s);
        }
        g.stroke();
        break;
      }
      case 'tent':
      case 'tent-bell':
        dot(p.x + 0.6, p.z + 0.6, 2.3 * p.s, '#00000040');
        dot(p.x, p.z, 2.3 * p.s, '#d6c098', '#5b4630');
        dot(p.x, p.z, 0.35, '#5b4630');
        break;
      case 'tent-a': {
        const w = wallsOf(p)[0];
        box(w, '#c9b088', '#5b4630');
        g.strokeStyle = '#5b4630';
        g.lineWidth = px;
        g.beginPath();
        if (p.q & 1) (g.moveTo(w[0], (w[1] + w[3]) / 2), g.lineTo(w[2], (w[1] + w[3]) / 2));
        else (g.moveTo((w[0] + w[2]) / 2, w[1]), g.lineTo((w[0] + w[2]) / 2, w[3]));
        g.stroke();
        break;
      }
      case 'campfire': {
        const glow = g.createRadialGradient(p.x, p.z, 0, p.x, p.z, 3.5);
        glow.addColorStop(0, '#ffb347cc');
        glow.addColorStop(1, '#ff6a0000');
        g.fillStyle = glow;
        g.fillRect(p.x - 3.5, p.z - 3.5, 7, 7);
        dot(p.x, p.z, 0.8, '#ff7a1a', '#5a2a10');
        break;
      }
      case 'haystack':
        dot(p.x + 0.5, p.z + 0.5, 1.4 * p.s, '#00000035');
        dot(p.x, p.z, 1.4 * p.s, '#dcbc5c', '#8a6e2c');
        break;
      case 'hay-bale':
        box(wallsOf(p)[0], '#d9bf6a', '#8a6e2c');
        break;
      case 'fence':
      case 'fence-ext': {
        const w = wallsOf(p)[0], alongX = w[2] - w[0] >= w[3] - w[1];
        g.strokeStyle = '#5e4630';
        g.lineWidth = Math.max(0.25, 0.9 * px);
        g.beginPath();
        if (alongX) (g.moveTo(w[0], (w[1] + w[3]) / 2), g.lineTo(w[2], (w[1] + w[3]) / 2));
        else (g.moveTo((w[0] + w[2]) / 2, w[1]), g.lineTo((w[0] + w[2]) / 2, w[3]));
        g.stroke();
        break;
      }
      case 'well':
        dot(p.x, p.z, 1.05 * p.s, '#9a958c', '#4a463f');
        dot(p.x, p.z, 0.55 * p.s, '#2f5878');
        break;
      case 'pier': {
        const w = wallsOf(p)[0];
        box(w, '#8f6c45', '#4f3a24');
        g.strokeStyle = '#6a4f32';
        g.lineWidth = px;
        g.beginPath();
        const alongX = w[2] - w[0] >= w[3] - w[1];
        if (alongX) for (let x = w[0] + 1.2; x < w[2]; x += 1.2) (g.moveTo(x, w[1]), g.lineTo(x, w[3]));
        else for (let z = w[1] + 1.2; z < w[3]; z += 1.2) (g.moveTo(w[0], z), g.lineTo(w[2], z));
        g.stroke();
        break;
      }
      case 'menhir':
      case 'menhir-b':
      case 'cairn':
      case 'rock':
      case 'boulder':
        dot(p.x + 0.3, p.z + 0.3, (K.w ? K.w[0] : 0.6) * p.s, '#00000038');
        dot(p.x, p.z, (K.w ? K.w[0] : 0.6) * p.s, '#9a968d', '#55524c');
        break;
      case 'totem':
        dot(p.x, p.z, 0.35, '#6a3a22');
        break;
      case 'banner':
        dot(p.x, p.z, 0.4, '#b8322a');
        break;
      case 'stakes':
        dot(p.x, p.z, 0.3, '#4d3825');
        break;
      case 'scarecrow':
        dot(p.x, p.z, 0.4, '#a47a3e');
        break;
      case 'rowboat':
      case 'boat-wreck': {
        const w = wallsOf(p)[0];
        g.beginPath();
        g.ellipse((w[0] + w[2]) / 2, (w[1] + w[3]) / 2, (w[2] - w[0]) / 2, (w[3] - w[1]) / 2, 0, 0, Math.PI * 2);
        g.fillStyle = p.kind === 'rowboat' ? '#7b5532' : '#4a3a2c';
        g.fill();
        break;
      }
      case 'log':
      case 'driftwood':
        dot(p.x, p.z, 0.45, '#7a5a3a');
        break;
      default:
        // (a thing with a wall: its box in a wooden brown; a small one with none: a speck near only)
        if (K.w) box(wallsOf(p)[0], K.small ? '#7a6248' : '#8c8173', '#3f342899');
        else if (L >= 6) dot(p.x, p.z, 0.3, '#7a6248');
    }
  }
}

// a field's colour far off: its rows and what is between them as one
function mean(D) {
  const a = rgb(D.c), b = rgb(D.rows.c), s = D.rows.share;
  return `rgb(${a.map((v, i) => Math.round(v * s + b[i] * (1 - s))).join(',')})`;
}
// a colour `f` times as bright
function shadeOf(hex, f) {
  return `rgb(${rgb(hex).map(v => Math.round(v * f)).join(',')})`;
}
