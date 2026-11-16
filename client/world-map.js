// The map of the world (M): the whole world from above, north up, with her, the car she drove last, the packs of
// creatures, an invasion, her pet and the police after her. Like the rest of the page it decides nothing: it reads the
// world (shared/world.js: its lands, water, roads, the cities' grounds and houses) and the Sim's state, and draws.
// The world is painted once into one picture of MAP.px pixels, while the game stands (the start screen, the pause:
// a quarter of a second nobody feels there), or else the first time the map is opened; while the map is open each
// frame lays the piece of that picture round her on the screen and draws the marks and the names over it.
// (Painting the 4660 roads and the cities' houses every frame would cost more than the frame has.)
// A real city (Warsaw, where the game is played: shared/home.js) lies past the world's edge and is a picture of its
// own, painted the same way from its own map (OpenStreetMap's shapes: shared/world/real-city.js): its lawns and
// squares, its water, its streets by their kind, its railways, its houses. Only the pictures the view reaches are
// painted: in Warsaw the old world's is not.
// Where nothing can be drawn (the page's test in Node) everything is still worked out, and nothing is shown.
import { TIERS, LOOT } from '../shared/config/bestiary.js';
import { sees } from '../shared/progress.js';

// The map's own numbers (the picture's, not the game's).
// px: the side of the world's picture (13.8 km in 4096 px: 3.4 m a pixel); cell: m of one sample of the lands' tint
// zoom: m across the screen's shorter side, near to far, opened at the one numbered `start`; mark: px of a mark
export const MAP = {
  px: 4096, cell: 27,
  zoom: [600, 1300, 3000, 7000, 15000], start: 2,
  mark: 6, big: 1.5, // her arrow is `big` times a mark's size
  land: { fields: '#9cb86a', forest: '#3d6a34', taiga: '#4a7246', steppe: '#c9b97a', swamp: '#5e7a56', hills: '#87a45d', mountains: '#8f8b82', canyon: '#b8714a', desert: '#dcc58e', coast: '#d8cf9c', sea: '#3d6f9e' },
  water: '#4a80b3',
  ground: { walk: '#bdb8ad', plaza: '#cbc4b4', grass: '#7ea65a', path: '#b9a888', lot: '#8f8c86', yard: '#a8a291', dirt: '#a38c68' },
  house: '#6d6965', road: '#efe9dc', highway: '#ffd98a', wide: 14, // m: a road this wide or wider is drawn as a highway
  her: '#ffffff', car: '#4aa3ff', pet: '#7dffa0', raid: '#ff8a1a', cops: ['#ff3030', '#3a6bff'],
  player: '#ff5ad1', // online: another player (shared/rivals.js)
  name: { city: 24, village: 14 }, // px of the names' letters
  // a real city's picture: its bare ground, its footways, its railways; the m a line of each is wide at least
  // (a footway 2 m wide is under two pixels of the picture); tower: the name of the tower she starts by
  city: { ground: '#b3ada0', foot: '#d6cfbf', rail: '#6f6b66', footWide: 2.5, railWide: 2, stream: 4, tower: 'Дворец культуры' },
};
const FOOT = ['footway', 'path', 'cycleway', 'steps', 'crossing', 'pedestrian']; // the ways of a real city's map that no car takes
const tierColor = tier => LOOT.colors[TIERS.indexOf(tier) + 1]; // (a creature's tier wears the colour of a thing of its tier)
const SCALES = [50, 100, 200, 500, 1000, 2000, 5000]; // m the scale's bar may stand for

/** Where a place of the world is on the screen, for a view {cx, cz: the world's point in the middle, s: px a metre, w, h}. */
export const toScreen = (v, x, z) => [v.w / 2 + (x - v.cx) * v.s, v.h / 2 + (z - v.cz) * v.s];

/**
 * What the map marks, read from the Sim: her (the car's place and nose when she drives), the car she drove last when
 * she is on foot, the packs that stand (not a show's creatures: they go for nobody), an invasion (its leader and its creatures), her pet and the place it was sent
 * to, the police's cars after her. @param {import('../shared/sim.js').Sim} sim
 */
export function marksOf(sim) {
  const h = sim.hero, out = [{ k: 'her', x: h.x, z: h.z, yaw: h.yaw }];
  if (!h.inCar && sim.car) out.push({ k: 'car', x: sim.car.x, z: sim.car.z, yaw: sim.car.yaw });
  // (not the packs of a tier her level has not opened: they are not there for her, shared/progress.js)
  for (const p of sim.monsters.packs) if (p.wait <= 0 && p.city !== 'show' && sees(sim, p.tier) && p.members.some(m => !m.dead && !m.gone)) out.push({ k: 'pack', x: p.x, z: p.z, tier: p.tier });
  const R = sim.raid.on;
  if (R) {
    for (const m of R.mob) if (!m.dead && !m.gone) out.push({ k: 'mob', x: m.x, z: m.z });
    if (!R.boss.gone) out.push({ k: 'boss', x: R.boss.x, z: R.boss.z });
  }
  const p = sim.pet.it;
  if (p && !p.riding) out.push({ k: 'pet', x: p.x, z: p.z });
  if (p && p.post) out.push({ k: 'post', x: p.post.x, z: p.post.z });
  for (const c of sim.police.cars) out.push({ k: 'cop', x: c.x, z: c.z });
  // (online: the other players, bodies among her game's creatures, where her page draws them)
  for (const m of sim.monsters.near) if (m.player && !m.dead) out.push({ k: 'player', x: m.x, z: m.z });
  return out;
}

const rgb = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

// The world painted once: the lands' tint, the water, the cities' grounds and houses, the roads. Null where there is
// nothing to paint with.
function paintWorld(W) {
  const pic = document.createElement('canvas'), px = MAP.px;
  pic.width = pic.height = px;
  const g = pic.getContext('2d');
  if (!g) return null;
  const E = W.edge, k = px / (2 * E), at = v => (v + E) * k;
  // the lands: one sample a cell into a small picture, laid over the whole and smoothed (their borders are soft)
  const n = Math.round((2 * E) / MAP.cell), small = document.createElement('canvas');
  small.width = small.height = n;
  const sg = small.getContext('2d'), img = sg.createImageData(n, n), tint = {};
  for (const b in MAP.land) tint[b] = rgb(MAP.land[b]);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const c = tint[W.biomeAt(-E + (i + 0.5) * MAP.cell, -E + (j + 0.5) * MAP.cell)] || tint.fields;
      img.data.set([c[0], c[1], c[2], 255], (j * n + i) * 4);
    }
  sg.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true;
  g.drawImage(small, 0, 0, px, px);
  // the water: ponds and rivers (the sea is a land of its own)
  g.fillStyle = g.strokeStyle = MAP.water;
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
    g.fillStyle = o.t === 'b' ? MAP.house : MAP.ground[o.k] || MAP.ground.walk;
    g.fillRect(at(o.x - o.w / 2), at(o.z - o.d / 2), Math.max(1, o.w * k), Math.max(1, o.d * k));
  }
  // the roads, the narrow first: a highway lies over the streets it crosses
  const roads = [...W.roads].sort((a, b) => a.w - b.w);
  for (const r of roads) (g.strokeStyle = r.w >= MAP.wide ? MAP.highway : MAP.road), line(r.pts, r.w, r.closed);
  return pic;
}

// A real city painted once (m: one of W.realCities; its map in decimetres, x east, y north). Null where there is
// nothing to paint with.
function paintCity(m) {
  const pic = document.createElement('canvas'), px = MAP.px, D = m.map, C = MAP.city;
  pic.width = pic.height = px;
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
  for (const a of D.areas) shape(a.slice(1), MAP.ground.plaza);
  for (const p of D.green) shape(p.slice(1), MAP.ground.grass);
  for (const w of D.water) shape(w, MAP.water);
  for (const l of D.streams) line(l, C.stream, MAP.water);
  // the ways: the footways first, then the streets, the narrow under the wide; the railways over them
  const ways = D.r.map(([w, kind, l]) => ({ w: w / 10, l, foot: FOOT.includes(D.roadKinds[kind]) })).sort((a, b) => Number(b.foot) - Number(a.foot) || a.w - b.w);
  for (const r of ways) line(r.l, r.foot ? Math.max(C.footWide, r.w) : r.w, r.foot ? C.foot : r.w >= MAP.wide ? MAP.highway : MAP.road);
  for (const [, l] of D.rail) line(l, C.railWide, C.rail);
  for (const b of D.b) shape(b.slice(3), MAP.house);
  return pic;
}

/**
 * The pictures a view reaches: 'world' (the old world's square) and the ids of the real cities.
 * @param W  the world @param {{cx:number, cz:number, s:number, w:number, h:number}} v  the view @returns {string[]}
 */
export function picturesOf(W, v) {
  const hw = v.w / 2 / v.s, hh = v.h / 2 / v.s, E = W.edge;
  const meets = (x0, z0, x1, z1) => v.cx + hw > x0 && v.cx - hw < x1 && v.cz + hh > z0 && v.cz - hh < z1;
  return [...(meets(-E, -E, E, E) ? ['world'] : []), ...(W.realCities || []).filter(m => meets(m.x0, m.z0, m.x1, m.z1)).map(m => m.id)];
}

export class WorldMap {
  /** @param el  the map's canvas, over the game @param W  the world */
  constructor(el, W) {
    this.el = el;
    this.W = W;
    this.g = el.getContext('2d');
    this.world = null; // the world's picture, painted the first time the map is to show it
    /** The real cities' pictures, each painted the first time the map is to show it, by the city's id. @type {Map<string, any>} */
    this.cities = new Map();
    this.z = MAP.start; // which of MAP.zoom it shows
    this.open = false;
    this.t = 0;
    /** What it marked in its last frame (for the page's test). @type {ReturnType<typeof marksOf>} */
    this.marks = [];
    /** Its last view: the world's point in the middle, px a metre, the screen's size. */
    this.view = { cx: 0, cz: 0, s: 1, w: 1, h: 1 };
    // (the mouse is the game's while it runs: its wheel is free, and the map takes it while it is open)
    addEventListener('wheel', e => this.open && this.zoom(Math.sign(e.deltaY)), { passive: true });
  }

  /** Nearer (-1) or further (+1). */
  zoom(d) {
    this.z = Math.min(MAP.zoom.length - 1, Math.max(0, this.z + d));
  }

  /**
   * Once a frame. @param {import('../shared/sim.js').Sim} sim  @param {boolean} open  the map is asked for
   * @param {boolean} [still]  the game stands (nobody feels a long frame): the world may be painted now
   */
  update(sim, open, dt, still = false) {
    this.open = open;
    this.el.hidden = !open;
    const W = this.W, r = globalThis.devicePixelRatio || 1, w = globalThis.innerWidth || 800, h = globalThis.innerHeight || 600;
    const her = sim.hero, v = (this.view = { cx: her.x, cz: her.z, s: Math.min(w, h) / MAP.zoom[this.z], w, h });
    // (the pictures this view reaches, each painted once: now if the map is asked for, or while the game stands)
    const seen = open || still ? picturesOf(W, v) : [];
    if (!this.world && seen.includes('world')) this.world = paintWorld(W) || 'none';
    for (const m of W.realCities || []) if (!this.cities.has(m.id) && seen.includes(m.id)) this.cities.set(m.id, paintCity(m) || 'none');
    if (!open) return;
    this.t += dt;
    if (this.el.width !== Math.round(w * r) || this.el.height !== Math.round(h * r)) (this.el.width = Math.round(w * r)), (this.el.height = Math.round(h * r));
    this.marks = marksOf(sim);
    const g = this.g;
    if (!g) return;
    g.setTransform(r, 0, 0, r, 0, 0);
    // the pieces of the pictures round her (past their edges: the sea's colour)
    g.fillStyle = MAP.land.sea;
    g.fillRect(0, 0, w, h);
    g.imageSmoothingEnabled = true;
    // (a picture of `size` m from (x0, z0): its piece under this view; what of the view is past the picture's edge, the canvas leaves as it is)
    const hw = w / 2 / v.s, hh = h / 2 / v.s;
    const lay = (pic, x0, z0, size) => pic && pic !== 'none' && g.drawImage(pic, ((v.cx - hw - x0) * MAP.px) / size, ((v.cz - hh - z0) * MAP.px) / size, (2 * hw * MAP.px) / size, (2 * hh * MAP.px) / size, 0, 0, w, h);
    if (seen.includes('world')) lay(this.world, -W.edge, -W.edge, 2 * W.edge);
    for (const m of W.realCities || []) if (seen.includes(m.id)) lay(this.cities.get(m.id), m.x0, m.z0, 2 * m.half);
    this.names(g, v);
    this.drawMarks(g, v);
    this.legend(g, v);
  }

  // the names of the cities and the villages
  names(g, v) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const say = (text, x, z, size) => {
      const [sx, sy] = toScreen(v, x, z);
      if (sx < -200 || sy < -50 || sx > v.w + 200 || sy > v.h + 50) return;
      g.font = `700 ${size}px system-ui, sans-serif`;
      g.lineWidth = size / 4;
      g.strokeStyle = '#000a';
      g.strokeText(text, sx, sy);
      g.fillStyle = '#fff';
      g.fillText(text, sx, sy);
    };
    for (const c of this.W.cities) say(c.name, c.x, c.z, MAP.name.city);
    for (const c of this.W.realCities || []) say(c.name, c.x, c.z, MAP.name.city);
    const T = this.W.home && this.W.home.tower; // (the tower she starts by: the landmark one finds the way by)
    if (T && MAP.zoom[this.z] <= MAP.zoom[MAP.start]) say(MAP.city.tower, T.x, T.z, MAP.name.village);
    if (MAP.zoom[this.z] <= MAP.zoom[MAP.start]) for (const c of this.W.villages) say(c.name, c.x, c.z, MAP.name.village);
    for (const s of this.W.sites || []) say(s.name, s.x, s.z, s.kind === 'start' || s.kind === 'hub' ? MAP.name.city : MAP.name.village); // (the island's places)
  }

  drawMarks(g, v) {
    const M = MAP.mark, dot = (x, z, r, fill, ring = '#000c') => {
      const [sx, sy] = toScreen(v, x, z);
      if (sx < -r || sy < -r || sx > v.w + r || sy > v.h + r) return; // (hundreds of packs stand about Warsaw: only those on the screen are drawn)
      g.beginPath();
      g.arc(sx, sy, r, 0, Math.PI * 2);
      g.fillStyle = fill;
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = ring;
      g.stroke();
    };
    // a shape turned the way it looks: yaw 0 looks along +z, which is down on a map with north up
    const turned = (x, z, yaw, fill, pts) => {
      const [sx, sy] = toScreen(v, x, z), c = Math.cos(yaw), s = Math.sin(yaw);
      g.beginPath();
      pts.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](sx + a * c + b * s, sy - a * s + b * c));
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = '#000d';
      g.stroke();
    };
    const pulse = 1 + 0.35 * Math.sin(this.t * 6);
    // (the order is the order of importance: she is drawn last, over everything)
    for (const m of this.marks) {
      if (m.k === 'pack') dot(m.x, m.z, M * 0.7, tierColor(m.tier));
      else if (m.k === 'mob') dot(m.x, m.z, M * 0.45, MAP.raid);
      else if (m.k === 'boss') (dot(m.x, m.z, M * 2.2 * pulse, '#0000', MAP.raid), dot(m.x, m.z, M, MAP.raid));
      else if (m.k === 'post') dot(m.x, m.z, M * 0.9, '#0000', MAP.pet);
      else if (m.k === 'pet') dot(m.x, m.z, M * 0.7, MAP.pet);
      else if (m.k === 'cop') dot(m.x, m.z, M * 0.8, MAP.cops[Math.floor(this.t * 4) % 2]);
      else if (m.k === 'player') dot(m.x, m.z, M, MAP.player, '#fff');
      else if (m.k === 'car') turned(m.x, m.z, m.yaw, MAP.car, [[-M * 0.6, -M], [M * 0.6, -M], [M * 0.6, M], [-M * 0.6, M]]);
    }
    const me = this.marks[0], H = M * MAP.big;
    turned(me.x, me.z, me.yaw, MAP.her, [[0, H * 2], [H * 1.2, -H * 1.2], [0, -H * 0.5], [-H * 1.2, -H * 1.2]]);
  }

  // what the keys do, and the scale's bar: at the top in the middle (below are her health and her spells)
  legend(g, v) {
    const keys = 'M — закрыть карту · колёсико мыши — масштаб';
    g.font = '600 14px system-ui, sans-serif';
    const m = SCALES.find(d => d * v.s >= 90) || SCALES.at(-1), len = m * v.s, wide = len + 16 + g.measureText(keys).width, x = v.w / 2 - wide / 2, y = 52;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#000a';
    g.fillRect(x - 10, y - 26, wide + 20, 40);
    g.strokeStyle = g.fillStyle = '#fff';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, y - 6);
    g.lineTo(x, y);
    g.lineTo(x + len, y);
    g.lineTo(x + len, y - 6);
    g.stroke();
    g.fillText(m >= 1000 ? `${m / 1000} км` : `${m} м`, x, y - 10);
    g.fillText(keys, x + len + 16, y - 2);
  }
}
