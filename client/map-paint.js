// The map's pictures (the map of the world, M: client/world-map.js lays them on its screen): the world from above,
// painted into canvases once, never in the map's own frame. It decides nothing: it reads the map.
//   the old world  one picture of PAINT.px pixels: its lands' tint, its water, its cities' grounds and houses, its
//                  roads (paintWorld); a real city past its edge (Warsaw) one of its own (paintCity)
//   the island     a pyramid of pictures of PAINT.isle.tile px a side (IslePictures): level L cuts the island's square
//                  into 2^L x 2^L of them. The coarsest (`base`) is painted while the game stands (the start screen),
//                  before the map is first opened; a finer level only for the squares the map's view shows, when it
//                  shows them nearer than the coarser pictures are sharp. Each is painted in steps of a few ms (a
//                  generator: the map's frame stays light while they come, the coarser picture showing meanwhile),
//                  and kept in a small cache: the least lately seen are let go.
// What a picture of the island shows, from the bottom up: the lands' tint (W.biomeW's shares of its grounds), the
// forest as a canopy of crowns (its share), the ground the kits laid (the fields' patchwork in their crops' colours
// with their rows, the trodden squares, the paths: W.dress), the hills' light and shade (the land's heights, the light
// from the north-west), the water (the sea and its bay, the lake: crisp shores, lighter where shallow), the roads and
// the railway, and near: the houses (their roofs, lit on one side), the kits' things (tents, a camp's fire, haystacks,
// fences, wagons, stones, a windmill, a pier), the trees the kits planted, the lands' own things (those over the
// ground are drawn by client/map-things.js).
// Why pictures and not drawing what is in view each frame: a square of the meadows holds thousands of things (fields,
// fences, trees, tents); painted once into a picture they cost the map's frame one drawImage. Why not one big sharp
// picture: at 0.6 m a pixel the island would be 33 000 px a side; the pyramid paints only what is looked at.
import { LOOK, rgb, paintGround, paintRoads, paintTrees, paintProps, paintThings } from './map-things.js';
import { roadRuns } from '../shared/island-road-look.js';

// The pictures' own numbers (the map's, not the game's).
// px: the side of the old world's picture (its 2 x edge in 4096 px); cell: m of one sample of its lands' tint;
// soft: px its borders are blurred over
export const PAINT = {
  px: 4096, cell: 27, soft: 3,
  land: { fields: '#9cb86a', forest: '#3d6a34', taiga: '#4a7246', steppe: '#c9b97a', swamp: '#5e7a56', hills: '#87a45d', mountains: '#8f8b82', canyon: '#b8714a', desert: '#dcc58e', coast: '#d8cf9c', sea: '#3d6f9e' },
  water: '#4a80b3',
  ground: { walk: '#bdb8ad', plaza: '#cbc4b4', grass: '#7ea65a', path: '#b9a888', lot: '#8f8c86', yard: '#a8a291', dirt: '#a38c68' },
  house: '#6d6965', road: '#efe9dc', highway: '#ffd98a', wide: 14, // m: a road this wide or wider is drawn as a highway
  // a real city's picture: its bare ground, its footways, its railways; the m a line of each is wide at least
  // (a footway 2 m wide is under two pixels of the picture)
  city: { ground: '#b3ada0', foot: '#d6cfbf', rail: '#6f6b66', footWide: 2.5, railWide: 2, stream: 4 },
  // The island's pyramid. tile: px a side of a picture; base: the level painted with the game (2: 4 x 4 pictures of
  // 4950 m, 9.7 m a px), top: the finest (6: 309 m, 0.6 m a px); over: how many times a picture may be magnified on
  // the screen before the next level's are asked for; keep: pictures of the finer levels kept (1 MB each);
  // samples: a picture's tint, forest, light and water are worked out at so many points a side (and smoothed between
  // them; the shores are worked out a pixel each from them); square: m of the squares its things are found by
  isle: {
    dirt: '#8a6d4a', setts: '#a9a092', // the first zone's country roads and the cobbles by its places (the roads' own colour is too light on the meadow)
    tile: 512, base: 2, top: 6, over: 1.5, keep: 40, samples: 96, square: 256,
    // the ground's tint: m it is smoothed over near (the lands meet in steps of 20 m), how much a noise mottles it
    blur: 12, mottle: 0.1,
    // its grain near: from this level on, specks `m` m wide, so much lighter or darker (of 128), laid at `a`
    grain: { from: 5, m: 0.7, spread: 70, a: 0.55 },
    // the forest: its share (W.biomeW) at which the canopy begins and is whole (the game's forest grows from a half),
    // how far a noise of a crown's size moves its edge; a crown's radius, m; the canopy's colours: the shade between
    // crowns, the crowns' (light, middle, dark), their light side
    forest: { from: 0.44, to: 0.56, ragged: 0.16, r: [2.6, 4.6], gap: '#1d3a1e', far: '#2f5c2c', crowns: ['#3f7a35', '#356b2f', '#2c5c2b', '#4a8238'], lit: '#6a9e4c' },
    // the light: from the north-west (x, y, z: up), relief: times the land's slopes are steepened for it, soft:
    // how much a slope that faces it is lighter and one that faces away darker (the soft-light layer's reach)
    sun: [-0.5, 0.7071, -0.5], relief: 2.4, soft: 0.85,
    // the water: shallow by the shore and deep (from `fall` m down), its shore's line (px wide)
    water: { shallow: '#7db4d1', deep: '#3f73a3', line: '#2d5679', lineW: 1.1, fall: 7 },
  },
};
const FOOT = ['footway', 'path', 'cycleway', 'steps', 'crossing', 'pedestrian']; // the ways of a real city's map that no car takes

const smooth = (a, b, v) => (v <= a ? 0 : v >= b ? 1 : ((v - a) / (b - a)) ** 2 * (3 - (2 * (v - a)) / (b - a)));
// a smooth noise 0..1 over the plane, one bump a unit (the same everywhere: a picture is the same on every screen)
const hash = (i, j) => {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const noise = (x, z) => {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
};
/** A canvas of w x h px (the page's; a test may hand its own maker). */
export const canvasOf = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

// ---------- the old world and its real cities: one picture each

/** The old world painted once: the lands' tint, the water, the cities' grounds and houses, the roads. Null where there is nothing to paint with. */
export function paintWorld(W) {
  const pic = canvasOf(PAINT.px, PAINT.px), px = PAINT.px;
  const g = pic.getContext('2d');
  if (!g) return null;
  const E = W.edge, k = px / (2 * E), at = v => (v + E) * k;
  // the lands: one sample a cell into a small picture, laid over the whole and smoothed (their borders are soft)
  const n = Math.round((2 * E) / PAINT.cell), small = canvasOf(n, n);
  const sg = small.getContext('2d'), img = sg.createImageData(n, n), tint = {};
  for (const b in PAINT.land) tint[b] = rgb(PAINT.land[b]);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const c = tint[W.biomeAt(-E + (i + 0.5) * PAINT.cell, -E + (j + 0.5) * PAINT.cell)] || tint.fields;
      img.data.set([c[0], c[1], c[2], 255], (j * n + i) * 4);
    }
  sg.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true;
  g.filter = `blur(${PAINT.soft}px)`; // (a sample's square, magnified, would be a step on every border)
  g.drawImage(small, 0, 0, px, px);
  g.filter = 'none';
  // the water: ponds and rivers (the sea is a land of its own)
  g.fillStyle = g.strokeStyle = PAINT.water;
  for (const p of W.ponds) (g.beginPath(), g.arc(at(p.x), at(p.z), Math.max(1.5, (p.wr || p.r) * k), 0, Math.PI * 2), g.fill());
  const line = (pts, w, closed = false) => {
    g.lineWidth = Math.max(1.2, w * k);
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(at(x), at(z)) : g.moveTo(at(x), at(z))));
    if (closed) g.closePath();
    g.stroke();
  };
  g.lineCap = g.lineJoin = 'round';
  for (const r of W.rivers) line(r.pts, r.w);
  // the cities: their grounds, then their houses
  for (const o of W.urb) {
    if (o.t !== 'g' && o.t !== 'b') continue;
    g.fillStyle = o.t === 'b' ? PAINT.house : PAINT.ground[o.k] || PAINT.ground.walk;
    g.fillRect(at(o.x - o.w / 2), at(o.z - o.d / 2), Math.max(1, o.w * k), Math.max(1, o.d * k));
  }
  // the roads, the narrow first: a highway lies over the streets it crosses
  const roads = [...W.roads].sort((a, b) => a.w - b.w);
  for (const r of roads) (g.strokeStyle = r.w >= PAINT.wide ? PAINT.highway : PAINT.road), line(r.pts, r.w, r.closed);
  return pic;
}

/** A real city painted once (m: one of W.realCities; its map in decimetres, x east, y north). Null where there is nothing to paint with. */
export function paintCity(m) {
  const pic = canvasOf(PAINT.px, PAINT.px), px = PAINT.px, D = m.map, C = PAINT.city;
  const g = pic.getContext('2d');
  if (!g) return null;
  const k = px / (2 * m.half), X = v => (v / 10 + m.half) * k, Y = v => (m.half - v / 10) * k;
  const trace = l => {
    g.moveTo(X(l[0]), Y(l[1]));
    for (let i = 2; i < l.length; i += 2) g.lineTo(X(l[i]), Y(l[i + 1]));
  };
  // a shape with its holes; a line w m wide
  const shape = (rings, fill) => {
    g.beginPath();
    for (const r of rings) (trace(r), g.closePath());
    g.fillStyle = fill;
    g.fill('evenodd');
  };
  const line = (l, w, stroke) => {
    g.beginPath();
    trace(l);
    g.lineWidth = Math.max(1.2, w * k);
    g.strokeStyle = stroke;
    g.stroke();
  };
  g.lineCap = g.lineJoin = 'round';
  g.fillStyle = C.ground;
  g.fillRect(0, 0, px, px);
  for (const a of D.areas || []) shape(a.slice(1), PAINT.ground.plaza); // (Minsk's map has no squares drawn: tools/real-city)
  for (const p of D.green) shape(p.slice(1), PAINT.ground.grass);
  for (const w of D.water) shape(w, PAINT.water);
  for (const l of D.streams) line(l, C.stream, PAINT.water);
  // the ways: the footways first, then the streets, the narrow under the wide; the railways over them
  const ways = D.r.map(([w, kind, l]) => ({ w: w / 10, l, foot: FOOT.includes(D.roadKinds[kind]) })).sort((a, b) => Number(b.foot) - Number(a.foot) || a.w - b.w);
  for (const r of ways) line(r.l, r.foot ? Math.max(C.footWide, r.w) : r.w, r.foot ? C.foot : r.w >= PAINT.wide ? PAINT.highway : PAINT.road);
  for (const [, l] of D.rail) line(l, C.railWide, C.rail);
  for (const b of D.b) shape(b.slice(3), PAINT.house);
  return pic;
}

// ---------- the island: a pyramid of pictures

/** A picture of the pyramid: level L, column i, row j; its square of the world from (x0, z0), T m a side. */
const tileOf = (E, L, i, j) => {
  const T = (2 * E) / 2 ** L;
  return { key: `${L}:${i}:${j}`, L, i, j, T, x0: -E + i * T, z0: -E + j * T, pic: null, done: false, job: null, seen: 0 };
};

export class IslePictures {
  /** @param W  the island (W.island) @param make  makes a canvas of w x h px (canvasOf) */
  constructor(W, make = canvasOf) {
    this.W = W;
    this.make = make;
    this.E = W.edge;
    const B = PAINT.isle.base, n = 2 ** B;
    /** The base's pictures, kept for good. */
    this.base = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) this.base.push(tileOf(this.E, B, i, j));
    /** The finer levels' pictures painted or being painted, by their key, the least lately seen first. @type {Map<string, any>} */
    this.tiles = new Map();
    /** The pictures waiting to be painted, the first first. */
    this.queue = [];
    this.spare = []; // (the canvases of the pictures let go: a new one is painted into one of them)
    this.at = null; // (the things by the squares they are in: made the first time a picture is painted)
    this.patterns = new Map(); // (the forest's canopy, a picture a level)
    this.frame = 0;
    this.painted = 0; // pictures painted so far, and ms spent painting them (for the tests and the pictures' tool)
    this.spent = 0;
  }

  /** Is the base whole (the map may be shown)? */
  get ready() {
    return this.base.every(t => t.done);
  }

  /** The level whose pictures are sharp for a view {cx, cz, s: px a metre, w, h} on a screen of r device px a px. */
  level(v, r = 1) {
    const P = PAINT.isle, want = Math.ceil(Math.log2((v.s * r * 2 * this.E) / (P.tile * P.over)));
    return Math.max(P.base, Math.min(P.top, want));
  }

  /**
   * What to lay on the screen for a view, in its order: the base, then the finer pictures already painted that lie in
   * it, level by level up to the view's own (unless the view's own already cover it all); and what is still missing
   * of the view's own level is put in the queue (the nearest the screen's middle first), after what is left of the base.
   * @param v  the view {cx, cz, s, w, h} @param r  device px a px @returns {any[]} the pictures {pic, x0, z0, T}
   */
  want(v, r = 1) {
    this.frame++;
    const L = this.level(v, r), hw = v.w / 2 / v.s, hh = v.h / 2 / v.s;
    // the pictures of a level in view
    const inView = lv => {
      const T = (2 * this.E) / 2 ** lv, m = 2 ** lv - 1, out = [];
      const i0 = Math.max(0, Math.floor((v.cx - hw + this.E) / T)), i1 = Math.min(m, Math.floor((v.cx + hw + this.E) / T));
      const j0 = Math.max(0, Math.floor((v.cz - hh + this.E) / T)), j1 = Math.min(m, Math.floor((v.cz + hh + this.E) / T));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) out.push([i, j]);
      return out;
    };
    const own = L === PAINT.isle.base ? [] : inView(L).map(([i, j]) => this.tiles.get(`${L}:${i}:${j}`) || tileOf(this.E, L, i, j));
    for (const t of own) {
      t.seen = this.frame;
      // (seen now: the last in the cache's order)
      if (this.tiles.has(t.key)) this.tiles.delete(t.key);
      this.tiles.set(t.key, t);
    }
    this.queue = this.base.filter(t => !t.done).concat(own.filter(t => !t.done).sort((a, b) => Math.hypot(a.x0 + a.T / 2 - v.cx, a.z0 + a.T / 2 - v.cz) - Math.hypot(b.x0 + b.T / 2 - v.cx, b.z0 + b.T / 2 - v.cz)));
    this.letGo();
    if (own.length && own.every(t => t.done)) return own;
    const out = this.base.filter(t => t.done);
    for (let lv = PAINT.isle.base + 1; lv <= L; lv++)
      for (const [i, j] of inView(lv)) {
        const t = this.tiles.get(`${lv}:${i}:${j}`);
        if (t && t.done) out.push(t);
      }
    return out;
  }

  // the cache past its size: the least lately seen pictures are let go (their canvases kept to paint the next into)
  letGo() {
    for (const [key, t] of this.tiles) {
      if (this.tiles.size <= PAINT.isle.keep) break;
      if (t.seen === this.frame) break; // (all that is left is in view)
      this.tiles.delete(key);
      if (t.pic) this.spare.push(t.pic);
      t.pic = t.job = null;
      t.done = false;
    }
  }

  /** Paints what is in the queue for about `ms` ms (a step at least); `all`: the base whole, whatever it takes. */
  work(ms, all = false) {
    const t0 = performance.now();
    let first = true;
    for (let now = t0; this.queue.length && (first || now - t0 < ms || (all && !this.ready)); now = performance.now()) {
      first = false;
      const t = this.queue[0];
      if (t.done) {
        this.queue.shift();
        continue;
      }
      if (!t.job) {
        t.pic = t.pic || this.spare.pop() || this.make(PAINT.isle.tile, PAINT.isle.tile);
        t.job = this.paint(t);
      }
      const a = performance.now(), end = t.job.next().done;
      this.spent += performance.now() - a;
      if (end) {
        t.done = true;
        t.job = null;
        this.painted++;
        this.queue.shift();
      }
    }
  }

  // ---- what the pictures are painted from

  // the things by the squares of PAINT.isle.square m they are in: the ground the kits laid (by the squares it
  // touches, by its number: a picture lays them in their order), the kits' things and trees, the lands' things,
  // the roads cut into pieces
  index() {
    if (this.at) return this.at;
    const W = this.W, S = PAINT.isle.square, at = new Map();
    const sq = (i, j) => {
      const key = i * 8192 + j;
      let c = at.get(key);
      if (!c) at.set(key, (c = { dress: [], things: [], trees: [], props: [], roads: [] }));
      return c;
    };
    const into = (x0, z0, x1, z1, list, item) => {
      for (let i = Math.floor(x0 / S); i <= Math.floor(x1 / S); i++) for (let j = Math.floor(z0 / S); j <= Math.floor(z1 / S); j++) sq(i, j)[list].push(item);
    };
    (W.dress ? W.dress.list : []).forEach((p, n) => {
      if (!LOOK.dress[p.kind]) return; // (not drawn: it says what grows there; the meadow's own greens, too, would be blots on a map)
      if (p.t === 'disc') into(p.x - p.r, p.z - p.r, p.x + p.r, p.z + p.r, 'dress', n);
      else if (p.t === 'rect') into(p.x0, p.z0, p.x1, p.z1, 'dress', n);
      else {
        let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
        for (const [x, z] of p.pts) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
        into(x0 - p.w, z0 - p.w, x1 + p.w, z1 + p.w, 'dress', n);
      }
    });
    for (const p of (W.kits && W.kits.list) || []) sq(Math.floor(p.x / S), Math.floor(p.z / S)).things.push(p);
    for (const t of (W.kits && W.kits.trees) || []) sq(Math.floor(t.x / S), Math.floor(t.z / S)).trees.push(t);
    for (const p of (W.props && W.props.list) || []) sq(Math.floor(p.x / S), Math.floor(p.z / S)).props.push(p);
    // (a road in pieces of some points, each with the box round it)
    W.roads.forEach((rd, n) => {
      for (let a = 0; a < rd.pts.length - 1; a += 32) {
        const b = Math.min(rd.pts.length - 1, a + 32), w = rd.w + 4;
        let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
        for (let i = a; i <= b; i++) (x0 = Math.min(x0, rd.pts[i][0])), (z0 = Math.min(z0, rd.pts[i][1])), (x1 = Math.max(x1, rd.pts[i][0])), (z1 = Math.max(z1, rd.pts[i][1]));
        into(x0 - w, z0 - w, x1 + w, z1 + w, 'roads', [n, a, b]);
      }
    });
    return (this.at = at);
  }

  // what lies in and round a square of the world (`pad` m round it): every list of the squares it touches, each thing once
  near(x0, z0, x1, z1, pad = 16) {
    const S = PAINT.isle.square, at = this.index(), out = { dress: new Set(), things: [], trees: [], props: [], roads: new Map() };
    for (let i = Math.floor((x0 - pad) / S); i <= Math.floor((x1 + pad) / S); i++)
      for (let j = Math.floor((z0 - pad) / S); j <= Math.floor((z1 + pad) / S); j++) {
        const c = at.get(i * 8192 + j);
        if (!c) continue;
        for (const n of c.dress) out.dress.add(n);
        out.things.push(...c.things);
        out.trees.push(...c.trees);
        out.props.push(...c.props);
        for (const r of c.roads) out.roads.set(r.join(':'), r);
      }
    return out;
  }

  // the forest's canopy at a level, as a pattern of the context `g`: a picture of crowns that repeats, `k` px a metre
  // (a crown under a pixel there is a speckle: the canopy's grain); the picture is made once a level
  canopy(g, L, k) {
    if (this.patterns.has(L)) return g.createPattern(this.patterns.get(L), 'repeat');
    const F = PAINT.isle.forest, side = 256, c = this.make(side, side), p = c.getContext('2d'), far = F.r[1] * k < 2;
    p.fillStyle = far ? F.far : F.gap;
    p.fillRect(0, 0, side, side);
    // (its own luck, the same every time: a picture is the same on every screen)
    let seed = 0x2f6e2b1 + L * 7919;
    const R = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const crowns = far ? 9000 : Math.round((side * side) / (Math.PI * (F.r[1] * k) ** 2 * 0.45));
    for (let n = 0; n < crowns; n++) {
      const x = R() * side, y = R() * side, r = Math.max(0.7, (F.r[0] + (F.r[1] - F.r[0]) * R()) * k), col = F.crowns[Math.floor(R() * F.crowns.length)];
      // (a crown on an edge is drawn on the other edge too: the picture repeats without a seam)
      for (const dx of [0, -side, side])
        for (const dy of [0, -side, side]) {
          if (x + dx < -r * 2 || x + dx > side + r * 2 || y + dy < -r * 2 || y + dy > side + r * 2) continue;
          p.beginPath();
          p.arc(x + dx, y + dy, r, 0, Math.PI * 2);
          p.fillStyle = col;
          p.fill();
          if (r > 2) {
            p.beginPath();
            p.arc(x + dx - r * 0.3, y + dy - r * 0.3, r * 0.55, 0, Math.PI * 2);
            p.fillStyle = F.lit + '66';
            p.fill();
          }
        }
    }
    this.patterns.set(L, c);
    return g.createPattern(c, 'repeat');
  }

  // the ground's grain at a level, as a pattern of the context `g`: specks P.grain.m m wide (a pixel at least), lighter
  // and darker than the middle grey a soft-light layer leaves as it is; the picture is made once a level
  grain(g, L, k) {
    const key = 'grain' + L;
    if (!this.patterns.has(key)) {
      const G = PAINT.isle.grain, side = 128, c = this.make(side, side), p = c.getContext('2d'), r = Math.max(1, G.m * k);
      p.fillStyle = '#808080';
      p.fillRect(0, 0, side, side);
      let seed = 0x51ed27 + L;
      const R = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
      for (let n = 0; n < (side * side) / (r * r * 3); n++) {
        const v = Math.round(128 + (R() - 0.5) * 2 * G.spread);
        p.fillStyle = `rgb(${v},${v},${v})`;
        p.fillRect(Math.floor(R() * side), Math.floor(R() * side), Math.ceil(r), Math.ceil(r));
      }
      this.patterns.set(key, c);
    }
    return g.createPattern(this.patterns.get(key), 'repeat');
  }

  /** Paints a picture of the pyramid, a step at a time (a generator: each `yield` is a few ms of work). */
  *paint(t) {
    const W = this.W, P = PAINT.isle, px = P.tile, k = px / t.T, n = P.samples, st = t.T / n, M = n + 4, x0 = t.x0, z0 = t.z0;
    const g = t.pic.getContext('2d');
    if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    // ---- the samples: M a side, sample (a, b) at x0 + (a - 2.5) st, z0 + (b - 2.5) st (two past each edge): the
    // land's height, how deep the water over it is, the forest's share, the lands' tint under it
    const hs = new Float32Array(M * M), wet = new Float32Array(M * M), wood = new Float32Array(M * M), tint = new Uint8ClampedArray(M * M * 4);
    const colours = {};
    for (const b in PAINT.land) colours[b] = rgb(PAINT.land[b]);
    let water = false, forest = false;
    for (let b = 0; b < M; b++) {
      for (let a = 0; a < M; a++) {
        const x = x0 + (a - 2.5) * st, z = z0 + (b - 2.5) * st, c = a + b * M, w = W.biomeW(x, z), h = W.heightAt(x, z), lv = W.waterAt(x, z);
        hs[c] = h;
        wet[c] = lv === -Infinity ? -100 : lv - h;
        wood[c] = w.forest;
        water = water || wet[c] > -st;
        forest = forest || w.forest > P.forest.from;
        // (the lands' grounds under the forest by their shares; under a forest whole: the forest's own ground)
        let r = 0, gg = 0, bb = 0, all = 0;
        for (const kind in w) {
          if (kind === 'forest' || !w[kind]) continue;
          const col = colours[kind] || colours.fields;
          (r += col[0] * w[kind]), (gg += col[1] * w[kind]), (bb += col[2] * w[kind]), (all += w[kind]);
        }
        const col = all > 1e-6 ? [r / all, gg / all, bb / all] : colours.forest;
        // (mottled, as a painted map's ground is: a wide noise and a narrower one)
        const m = 1 + P.mottle * (noise(x / 160, z / 160) - 0.5 + 0.5 * (noise(x / 45 + 7.3, z / 45 + 1.9) - 0.5));
        tint.set([col[0] * m, col[1] * m, col[2] * m, 255], c * 4);
      }
      if (b % 12 === 11) yield;
    }
    // (the lands' grounds meet in steps of the generator's 20 m cells: near, the tint is smoothed over `blur` m)
    blur(tint, M, Math.round(P.blur / st));
    // a small picture of the samples, laid over the whole picture smoothed (each sample's middle where it belongs)
    const small = this.make(M, M), sg = small.getContext('2d');
    const lay = (data, op = 'source-over') => {
      const img = sg.createImageData(M, M);
      img.data.set(data);
      sg.putImageData(img, 0, 0);
      g.globalCompositeOperation = op;
      g.drawImage(small, -3 * st * k, -3 * st * k, M * st * k, M * st * k);
      g.globalCompositeOperation = 'source-over';
    };
    lay(tint);
    // (near, the ground's grain: specks of a grass tuft's size, lighter and darker, laid softly over the tint)
    if (t.L >= P.grain.from) {
      g.globalCompositeOperation = 'soft-light';
      g.globalAlpha = P.grain.a;
      g.fillStyle = this.grain(g, t.L, k);
      g.fillRect(0, 0, px, px);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    // a value of the samples smoothed to a pixel's middle (px x, y of the picture)
    const f = 1 / (k * st);
    const at = (arr, x, y) => {
      const fa = (x + 0.5) * f + 2.5, fb = (y + 0.5) * f + 2.5, a = Math.min(M - 2, Math.floor(fa)), b = Math.min(M - 2, Math.floor(fb)), ta = fa - a, tb = fb - b, c = a + b * M;
      return (arr[c] * (1 - ta) + arr[c + 1] * ta) * (1 - tb) + (arr[c + M] * (1 - ta) + arr[c + M + 1] * ta) * tb;
    };
    // ---- the forest: its canopy where its share is, through a mask worked out a pixel each: crisp at its edge, and
    // ragged there as crowns are (a noise of a crown's size moves the edge)
    if (forest) {
      const F = P.forest, pic = this.make(px, px), fg = pic.getContext('2d'), img = fg.createImageData(px, px), d = img.data;
      const grain = Math.max(F.r[1] * 1.4, 2 / k);
      for (let y = 0; y < px; y++) {
        const z = (z0 + (y + 0.5) / k) / grain;
        for (let x = 0; x < px; x++) {
          const share = at(wood, x, y);
          if (share < F.from - 0.08) continue;
          const v = smooth(F.from, F.to, share + (noise((x0 + (x + 0.5) / k) / grain, z) - 0.5) * F.ragged);
          if (v > 0) d[(x + y * px) * 4 + 3] = 255 * v;
        }
        if (y % 128 === 127) yield;
      }
      fg.putImageData(img, 0, 0);
      fg.globalCompositeOperation = 'source-in';
      const pat = this.canopy(fg, t.L, k), side = 256;
      // (the canopy is the world's: it goes on from one picture into the next)
      if (pat.setTransform && typeof DOMMatrix === 'function') pat.setTransform(new DOMMatrix([1, 0, 0, 1, -(((x0 + this.E) * k) % side), -(((z0 + this.E) * k) % side)]));
      fg.fillStyle = pat;
      fg.fillRect(0, 0, px, px);
      g.drawImage(pic, 0, 0);
      yield;
    }
    // ---- the ground the kits laid, in the world's metres from here on
    const near = this.near(x0, z0, x0 + t.T, z0 + t.T);
    const world = () => g.setTransform(k, 0, 0, k, -x0 * k, -z0 * k);
    world();
    paintGround(g, W, near, k, t.L);
    yield;
    // ---- the light: a slope that faces the north-west is lighter, one that faces away darker
    const shade = new Uint8ClampedArray(M * M * 4), [lx, ly, lz] = P.sun;
    for (let b = 0; b < M; b++)
      for (let a = 0; a < M; a++) {
        const c = a + b * M, a0 = Math.max(0, a - 1), a1 = Math.min(M - 1, a + 1), b0 = Math.max(0, b - 1), b1 = Math.min(M - 1, b + 1);
        const dx = ((hs[a1 + b * M] - hs[a0 + b * M]) / ((a1 - a0) * st)) * P.relief, dz = ((hs[a + b1 * M] - hs[a + b0 * M]) / ((b1 - b0) * st)) * P.relief;
        const lit = (-dx * lx + ly - dz * lz) / Math.sqrt(dx * dx + 1 + dz * dz) / ly; // (1 on the flat)
        const v = 128 + 127 * Math.max(-1, Math.min(1, (lit - 1) * P.soft));
        shade.set([v, v, v, 255], c * 4);
      }
    g.setTransform(1, 0, 0, 1, 0, 0);
    lay(shade, 'soft-light');
    yield;
    // ---- the water, worked out a pixel each: how far inside its shore a pixel is (the samples' depth over how
    // steeply the land falls there, smoothed between them: a crisp shore), and how deep (lighter where shallow)
    if (water) {
      const C = P.water, sh = rgb(C.shallow), dp = rgb(C.deep), ln = rgb(C.line), inside = new Float32Array(M * M);
      for (let b = 0; b < M; b++)
        for (let a = 0; a < M; a++) {
          const c = a + b * M, a0 = Math.max(0, a - 1), a1 = Math.min(M - 1, a + 1), b0 = Math.max(0, b - 1), b1 = Math.min(M - 1, b + 1);
          const gx = (hs[a1 + b * M] - hs[a0 + b * M]) / ((a1 - a0) * st), gz = (hs[a + b1 * M] - hs[a + b0 * M]) / ((b1 - b0) * st);
          inside[c] = Math.max(-4 * st, Math.min(4 * st, wet[c] / Math.max(0.02, Math.sqrt(gx * gx + gz * gz))));
        }
      const pic = this.make(px, px), wg = pic.getContext('2d'), img = wg.createImageData(px, px), d = img.data;
      for (let y = 0; y < px; y++) {
        for (let x = 0; x < px; x++) {
          const e = at(inside, x, y) * k; // (px inside the shore)
          if (e < -0.5) continue;
          const m = smooth(0, C.fall, at(wet, x, y)), l = smooth(C.lineW - 0.5, C.lineW + 0.5, e), o = (x + y * px) * 4;
          for (let q = 0; q < 3; q++) d[o + q] = ln[q] + (sh[q] + (dp[q] - sh[q]) * m - ln[q]) * l;
          d[o + 3] = 255 * Math.min(1, e + 0.5);
        }
        if (y % 128 === 127) yield;
      }
      wg.putImageData(img, 0, 0);
      g.drawImage(pic, 0, 0);
    }
    // ---- the roads, then near: the houses, the kits' things, the trees, the lands' things
    world();
    paintRoads(g, W, near, k, t.L);
    // (the first zone's country roads in earth's colour, cobbled by its places: shared/island-road-look.js)
    g.lineCap = g.lineJoin = 'round';
    for (const r of W.island && W.island.g ? roadRuns(W) : []) { // (a made-up island of a test has none)
      g.beginPath();
      r.pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
      g.strokeStyle = r.kind === 'setts' ? PAINT.isle.setts : PAINT.isle.dirt;
      g.lineWidth = Math.max(r.w, (t.L <= 3 ? LOOK.road.far : LOOK.road.least) / k);
      g.stroke();
    }
    yield;
    if (t.L >= 5) paintProps(g, near, k);
    if (t.L >= 3) paintThings(g, near, k, t.L);
    yield;
    world();
    if (t.L >= 4) paintTrees(g, near, k, t.L);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
}

// a picture's samples (n x n, RGBA) smoothed over r samples each way (a box, along the rows, then down the columns)
function blur(data, n, r) {
  if (r < 1) return;
  const line = new Float32Array(n * 3);
  for (const across of [true, false])
    for (let u = 0; u < n; u++) {
      for (let v = 0; v < n; v++) for (let q = 0; q < 3; q++) line[v * 3 + q] = data[(across ? v + u * n : u + v * n) * 4 + q];
      for (let v = 0; v < n; v++) {
        const lo = Math.max(0, v - r), hi = Math.min(n - 1, v + r), o = (across ? v + u * n : u + v * n) * 4;
        for (let q = 0; q < 3; q++) {
          let sum = 0;
          for (let w = lo; w <= hi; w++) sum += line[w * 3 + q];
          data[o + q] = sum / (hi - lo + 1);
        }
      }
    }
}
