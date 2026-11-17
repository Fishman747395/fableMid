// The map of the world (M): the whole world from above, north up, with her, the car she drove last, the packs of
// creatures, an invasion, her pet and the police after her, the places, the dungeons' doors and the landmarks. Like
// the rest of the page it decides nothing: it reads the world (shared/world.js, shared/island.js: its lands, water,
// roads, places) and the Sim's state, and draws.
// The world is painted once into one picture of MAP.px pixels, while the game stands (the start screen, the pause:
// a quarter of a second nobody feels there), or else the first time the map is opened; while the map is open each
// frame lays the piece of that picture under the view on the screen and draws the marks and the names over it.
// (Painting the roads and the cities' houses every frame would cost more than the frame has.)
// It is looked at as in GTA: while it is open the mouse is the map's (client/input.js lets the pointer go and takes it
// back when the map shuts; the game runs on). The left button drags it (the world's point under the cursor follows
// the cursor), the wheel zooms smoothly to the point under the cursor, + and − by the steps of MAP.zoom, Space or the
// middle button bring it back to her; a mark under the cursor gives a small card of what it is (client/map-cards.js).
// A real city (Warsaw on the old map: shared/home.js) lies past the world's edge and is a picture of its own, painted
// the same way from its own map (OpenStreetMap's shapes: shared/world/real-city.js): its lawns and squares, its water,
// its streets by their kind, its railways, its houses. Only the pictures the view reaches are painted.
// Where nothing can be drawn (the page's test in Node) everything is still worked out, and nothing is shown.
import { TIERS, LOOT } from '../shared/config/bestiary.js';
import { sees } from '../shared/progress.js';
import { placesOf, campsOf, campName, cardOf, homeKey, paintCard, paintLegend } from './map-cards.js';

// The map's own numbers (the picture's, not the game's).
// px: the side of the world's picture (the island's 19.8 km in 4096 px: 4.8 m a pixel); cell: m of one sample of
// the lands' tint; soft: px of the picture its borders are blurred over (a sample's square is 5.6 px of it)
// zoom: m across the screen's shorter side, from the nearest to the farthest the map may be; opened at the one
// numbered `start` the first time (then as it was left); + and − step from one to the next
// ease: s, the zoom's time constant (it is all but there in three: ~0.15 s); wheel: times nearer or further a notch of
// the wheel (100 px of its deltaY) takes it; hover: px from a mark at which the cursor is over it
// mark: px of a mark; big: her arrow is `big` times a mark's size; scale: the packs' and the landmarks' marks are
// (MAP.zoom[start] / the span)^0.25 times their size, within these (smaller far off, where hundreds are in view)
export const MAP = {
  px: 4096, cell: 27, soft: 3,
  zoom: [600, 1300, 3000, 7000, 15000], start: 2,
  ease: 0.05, wheel: 1.4, hover: 12,
  mark: 6, big: 1.5, scale: [0.6, 1.3],
  land: { fields: '#9cb86a', forest: '#3d6a34', taiga: '#4a7246', steppe: '#c9b97a', swamp: '#5e7a56', hills: '#87a45d', mountains: '#8f8b82', canyon: '#b8714a', desert: '#dcc58e', coast: '#d8cf9c', sea: '#3d6f9e' },
  water: '#4a80b3',
  ground: { walk: '#bdb8ad', plaza: '#cbc4b4', grass: '#7ea65a', path: '#b9a888', lot: '#8f8c86', yard: '#a8a291', dirt: '#a38c68' },
  house: '#6d6965', road: '#efe9dc', highway: '#ffd98a', wide: 14, // m: a road this wide or wider is drawn as a highway
  her: '#ffffff', car: '#4aa3ff', pet: '#7dffa0', raid: '#ff8a1a', cops: ['#ff3030', '#3a6bff'],
  player: '#ff5ad1', // online: another player (shared/rivals.js)
  quest: '#ffd76a', // where her task leads (shared/quests.js)
  site: '#2f6fd0', door: '#9a5cff', landmark: '#c08a48', // a place's badge, a door's, a landmark's
  name: { city: 24, village: 14, small: 12 }, // px of the names' letters
  // the names by zoom: m across the screen at most at which a village's, a door's, a camp's and a landmark's names are
  // written (the big places' always); a landmark's mark is drawn from `mark` m in
  near: { village: 7000, door: 7000, mark: 3000, camp: 1300 },
  rim: ['#000000d0', 0.4], // the dark rim round the map: its colour at the corners, and where it begins (a share of the half-diagonal)
  // a real city's picture: its bare ground, its footways, its railways; the m a line of each is wide at least
  // (a footway 2 m wide is under two pixels of the picture); tower: the name of the tower she starts by
  city: { ground: '#b3ada0', foot: '#d6cfbf', rail: '#6f6b66', footWide: 2.5, railWide: 2, stream: 4, tower: 'Дворец культуры' },
};
const FOOT = ['footway', 'path', 'cycleway', 'steps', 'crossing', 'pedestrian']; // the ways of a real city's map that no car takes
const tierColor = tier => LOOT.colors[TIERS.indexOf(tier) + 1]; // (a creature's tier wears the colour of a thing of its tier)

/** Where a place of the world is on the screen, for a view {cx, cz: the world's point in the middle, s: px a metre, w, h}. */
export const toScreen = (v, x, z) => [v.w / 2 + (x - v.cx) * v.s, v.h / 2 + (z - v.cz) * v.s];
/** The place of the world under a point of the screen, for a view. */
export const fromScreen = (v, px, py) => [v.cx + (px - v.w / 2) / v.s, v.cz + (py - v.h / 2) / v.s];

/**
 * What the map marks, read from the Sim: her (the car's place and nose when she drives), the car she drove last when
 * she is on foot, the packs that stand (not a show's creatures: they go for nobody) with their kind, level and how
 * many are alive, an invasion (its leader and its creatures), her pet and the place it was sent to, the police's
 * cars after her. @param {import('../shared/sim.js').Sim} sim
 */
export function marksOf(sim) {
  const h = sim.hero, out = [{ k: 'her', x: h.x, z: h.z, yaw: h.yaw }];
  if (!h.inCar && sim.car) out.push({ k: 'car', x: sim.car.x, z: sim.car.z, yaw: sim.car.yaw });
  const goal = sim.quests.target(); // (where her task leads: shared/quests.js)
  if (goal) out.push({ k: 'quest', x: goal.x, z: goal.z });
  // (not the packs of a tier her level has not opened: they are not there for her, shared/progress.js)
  for (const p of sim.monsters.packs) {
    if (p.wait > 0 || p.city === 'show' || !sees(sim, p.tier)) continue;
    let alive = 0;
    for (const m of p.members) if (!m.dead && !m.gone) alive++;
    if (alive) out.push({ k: 'pack', x: p.x, z: p.z, tier: p.tier, kind: p.kind, lv: p.lv, alive, size: p.members.length });
  }
  // (online the packs are the room's, not her game's (shared/herd.js): where they stand is the world's; how many of
  // them are alive her game does not know)
  if (!sim.monsters.packs.length && sim.world.packs) for (const p of sim.world.packs) if (sees(sim, p.tier)) out.push({ k: 'pack', x: p.x, z: p.z, tier: p.tier, kind: p.kind, lv: p.lv });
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
  g.filter = `blur(${MAP.soft}px)`; // (a sample's square, magnified, would be a step on every border)
  g.drawImage(small, 0, 0, px, px);
  g.filter = 'none';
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
    this.places = placesOf(W); // what it marks besides the Sim's marks: the places, the doors, the landmarks
    this.camps = campsOf(W); // the kits laid at the packs' homes: what a camp is
    // (the middle of the view stays over the world and the real cities: the picture never leaves them by more than half a screen)
    const boxes = [{ x0: -W.edge, z0: -W.edge, x1: W.edge, z1: W.edge }, ...(W.realCities || [])];
    this.bounds = { x0: Math.min(...boxes.map(b => b.x0)), z0: Math.min(...boxes.map(b => b.z0)), x1: Math.max(...boxes.map(b => b.x1)), z1: Math.max(...boxes.map(b => b.z1)) };
    this.open = false;
    this.t = 0;
    /** What it marked in its last frame (for the page's test). @type {ReturnType<typeof marksOf>} */
    this.marks = [];
    /** Its last view: the world's point in the middle, px a metre, the screen's size. */
    this.view = { cx: 0, cz: 0, s: 1, w: 1, h: 1 };
    // the view as it is moved: its middle (on her until the map is dragged or zoomed to a point), and its zoom: the
    // logarithm of the m across the screen's shorter side, now and where it eases to
    this.cx = this.cz = 0;
    this.follow = true;
    this.ls = this.lsTo = Math.log(MAP.zoom[MAP.start]);
    /** A point of the world held under a point of the screen (the cursor's) while it drags, or while a zoom to it eases. @type {{gx:number, gz:number, px:number, py:number}|null} */
    this.pin = null;
    this.grab = false; // the left button is held on the map
    /** The cursor over the map, px. @type {{x:number, y:number}|null} */
    this.mouse = null;
    /** The mark under the cursor, and its card (client/map-cards.js). @type {any} */
    this.hot = null;
    /** @type {{title:string, lines:string[]}|null} */
    this.card = null;
    this.cost = 0; // ms its last frame took while open (tools/headless/map-shots.mjs reads it)
    this.listen();
  }

  // the mouse and the keys are the map's while it is open (the pointer is free then: client/input.js)
  listen() {
    const el = this.el;
    el.addEventListener('mousedown', e => {
      e.preventDefault(); // (the middle button would start the page's own scrolling)
      if (e.button === 0) this.press(e.clientX, e.clientY);
      else if (e.button === 1) this.home();
    });
    // (the button let go out of the window sends no mouseup here: the next move tells it)
    addEventListener('mousemove', e => this.open && (this.grab && !(e.buttons & 1) && this.release(), this.move(e.clientX, e.clientY)));
    addEventListener('mouseup', e => e.button === 0 && this.release());
    el.addEventListener('mouseleave', () => this.grab || (this.mouse = null));
    el.addEventListener('contextmenu', e => e.preventDefault());
    // (a notch of the wheel is 100 px of deltaY; a browser that counts it in lines or pages is told the same)
    addEventListener('wheel', e => this.open && this.wheel(e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 100 : 1), e.clientX, e.clientY), { passive: true });
    addEventListener('keydown', e => {
      if (!this.open || e.ctrlKey) return;
      if (e.code === 'Space' && !e.repeat) this.home();
      else if (e.code === 'Equal' || e.code === 'NumpadAdd') this.zoom(-1);
      else if (e.code === 'Minus' || e.code === 'NumpadSubtract') this.zoom(+1);
    });
  }

  /** m across the screen's shorter side now. */
  get span() {
    return Math.exp(this.ls);
  }

  /** The left button is pressed at a point of the screen: the world's point under it is held there. */
  press(x, y) {
    const [gx, gz] = fromScreen(this.view, x, y);
    this.grab = true;
    this.pin = { gx, gz, px: x, py: y };
    this.mouse = { x, y };
  }

  /** The cursor is at a point: it drags the map if the button is held (the point it took follows it), else it points. */
  move(x, y) {
    this.mouse = { x, y };
    if (!this.grab || !this.pin || (x === this.pin.px && y === this.pin.py)) return;
    this.follow = false;
    this.pin.px = x;
    this.pin.py = y;
  }

  /** The left button let go. (A zoom that eases still keeps its point under the cursor.) */
  release() {
    this.grab = false;
  }

  /** Back to her: the map follows her again. */
  home() {
    this.follow = true;
    this.pin = null;
  }

  /** The wheel at a point of the screen: nearer (dy < 0) or further, by MAP.wheel a notch; the point under the cursor stays under it. */
  wheel(dy, x, y) {
    const n = Math.max(-3, Math.min(3, dy / 100)), lo = Math.log(MAP.zoom[0]), hi = Math.log(MAP.zoom[MAP.zoom.length - 1]);
    const to = Math.min(hi, Math.max(lo, this.lsTo + n * Math.log(MAP.wheel)));
    if (to === this.lsTo) return;
    this.lsTo = to;
    if (!this.grab) {
      const [gx, gz] = fromScreen(this.view, x, y);
      this.pin = { gx, gz, px: x, py: y };
    }
    this.follow = false;
  }

  /** Nearer (-1) or further (+1) by a step of MAP.zoom (the keys + and −), about the middle of the screen. */
  zoom(d) {
    const Z = MAP.zoom, now = Math.exp(this.lsTo);
    const to = d < 0 ? Z.filter(z => z < now * 0.99).pop() || Z[0] : Z.find(z => z > now * 1.01) || Z[Z.length - 1];
    this.lsTo = Math.log(to);
    if (!this.grab) this.pin = null;
  }

  /**
   * Once a frame. @param {import('../shared/sim.js').Sim} sim  @param {boolean} open  the map is asked for
   * @param {boolean} [still]  the game stands (nobody feels a long frame): the world may be painted now
   */
  update(sim, open, dt, still = false) {
    const t0 = performance.now();
    if (open !== this.open) this.shown(open);
    this.el.hidden = !open;
    const W = this.W, r = globalThis.devicePixelRatio || 1, w = globalThis.innerWidth || 800, h = globalThis.innerHeight || 600, her = sim.hero;
    // the zoom eases (in the logarithm: every step of it looks as long); the view's middle is on her, or where the
    // held point puts it, kept over the world
    this.ls = Math.abs(this.lsTo - this.ls) < 1e-3 ? this.lsTo : this.ls + (this.lsTo - this.ls) * (1 - Math.exp(-dt / MAP.ease));
    const s = Math.min(w, h) / Math.exp(this.ls), B = this.bounds;
    if (this.follow) (this.cx = her.x), (this.cz = her.z);
    else {
      if (this.pin) (this.cx = this.pin.gx - (this.pin.px - w / 2) / s), (this.cz = this.pin.gz - (this.pin.py - h / 2) / s);
      this.cx = Math.min(B.x1, Math.max(B.x0, this.cx));
      this.cz = Math.min(B.z1, Math.max(B.z0, this.cz));
      // (held at the edge, the point under the cursor is what is there now: dragged back, the map moves at once)
      if (this.pin) (this.pin.gx = this.cx + (this.pin.px - w / 2) / s), (this.pin.gz = this.cz + (this.pin.py - h / 2) / s);
    }
    if (this.pin && !this.grab && this.ls === this.lsTo) this.pin = null;
    const v = (this.view = { cx: this.cx, cz: this.cz, s, w, h });
    // (the pictures this view reaches, each painted once: now if the map is asked for, or while the game stands)
    const seen = open || still ? picturesOf(W, v) : [];
    if (!this.world && seen.includes('world')) this.world = paintWorld(W) || 'none';
    for (const m of W.realCities || []) if (!this.cities.has(m.id) && seen.includes(m.id)) this.cities.set(m.id, paintCity(m) || 'none');
    if (!open) return;
    this.t += dt;
    if (this.el.width !== Math.round(w * r) || this.el.height !== Math.round(h * r)) (this.el.width = Math.round(w * r)), (this.el.height = Math.round(h * r));
    this.marks = marksOf(sim);
    this.point(sim, v);
    const g = this.g;
    if (g) {
      g.setTransform(r, 0, 0, r, 0, 0);
      // the pieces of the pictures under the view (past their edges: the sea's colour)
      g.fillStyle = MAP.land.sea;
      g.fillRect(0, 0, w, h);
      g.imageSmoothingEnabled = true;
      // (a picture of `size` m from (x0, z0): its piece under this view; what of the view is past the picture's edge, the canvas leaves as it is)
      const hw = w / 2 / v.s, hh = h / 2 / v.s;
      const lay = (pic, x0, z0, size) => pic && pic !== 'none' && g.drawImage(pic, ((v.cx - hw - x0) * MAP.px) / size, ((v.cz - hh - z0) * MAP.px) / size, (2 * hw * MAP.px) / size, (2 * hh * MAP.px) / size, 0, 0, w, h);
      if (seen.includes('world')) lay(this.world, -W.edge, -W.edge, 2 * W.edge);
      for (const m of W.realCities || []) if (seen.includes(m.id)) lay(this.cities.get(m.id), m.x0, m.z0, 2 * m.half);
      this.rim(g, v);
      this.drawPlaces(g, v);
      this.drawMarks(g, v);
      this.names(g, v);
      if (this.hot) paintCard(g, v, this.hot, this.card, this.mouse, MAP.hover, this.hot.k === 'pack' ? tierColor(this.hot.tier) : '');
      paintLegend(g, v, TIERS.filter(t => sees(sim, t)), MAP, tierColor);
    }
    this.cost = performance.now() - t0;
  }

  // the map opened or shut: opened, it is on her again (at the zoom it was left at); the rest of the screen's lines
  // are hidden under it (index.html: body.map-open)
  shown(open) {
    this.open = open;
    document.body.classList.toggle('map-open', open);
    this.grab = false;
    this.mouse = this.hot = this.card = null;
    if (open) this.home();
  }

  // px of a pack's or a landmark's mark at this zoom
  get size() {
    return MAP.mark * Math.min(MAP.scale[1], Math.max(MAP.scale[0], (MAP.zoom[MAP.start] / this.span) ** 0.25));
  }

  // a mark the map draws besides the Sim's: the places and the doors always, the landmarks from MAP.near.mark m in
  drawn(p) {
    return p.k !== 'mark' || this.span <= MAP.near.mark;
  }

  // the mark under the cursor (the nearest within MAP.hover px that has a card), and its card
  point(sim, v) {
    this.hot = this.card = null;
    if (this.mouse && !this.grab) {
      let best = MAP.hover;
      const near = m => {
        const [sx, sy] = toScreen(v, m.x, m.z), d = Math.hypot(sx - this.mouse.x, sy - this.mouse.y);
        if (d >= best) return;
        const c = cardOf(m, sim, this.camps);
        if (c) (best = d), (this.hot = m), (this.card = c);
      };
      for (const p of this.places) if (this.drawn(p)) near(p);
      for (const m of this.marks) near(m);
    }
    const cursor = this.grab ? 'grabbing' : this.hot ? 'pointer' : 'grab';
    if (this.el.style.cursor !== cursor) this.el.style.cursor = cursor;
  }

  // the dark rim round the map, as a screen it is looked at through
  rim(g, v) {
    const R = Math.hypot(v.w, v.h) / 2, f = g.createRadialGradient(v.w / 2, v.h / 2, R * MAP.rim[1], v.w / 2, v.h / 2, R);
    f.addColorStop(0, '#0000');
    f.addColorStop(1, MAP.rim[0]);
    g.fillStyle = f;
    g.fillRect(0, 0, v.w, v.h);
    g.lineWidth = 6;
    g.strokeStyle = '#000a';
    g.strokeRect(0, 0, v.w, v.h);
  }

  // the places' badges, the doors, the landmarks
  drawPlaces(g, v) {
    const M = MAP.mark;
    for (const p of this.places) {
      if (!this.drawn(p)) continue;
      const [sx, sy] = toScreen(v, p.x, p.z);
      if (sx < -20 || sy < -20 || sx > v.w + 20 || sy > v.h + 20) continue;
      g.lineWidth = 2;
      g.strokeStyle = '#000d';
      g.beginPath();
      if (p.k === 'site') {
        // a round badge, a little house in it
        const r = M * (p.big ? 1.6 : 1.25), u = r * 0.5;
        g.arc(sx, sy, r, 0, Math.PI * 2);
        g.fillStyle = MAP.site;
        g.fill();
        g.strokeStyle = '#fff';
        g.stroke();
        g.beginPath();
        g.moveTo(sx - u, sy + u * 0.8);
        g.lineTo(sx - u, sy - u * 0.1);
        g.lineTo(sx, sy - u * 0.8);
        g.lineTo(sx + u, sy - u * 0.1);
        g.lineTo(sx + u, sy + u * 0.8);
        g.closePath();
        g.fillStyle = '#fff';
        g.fill();
      } else if (p.k === 'door') {
        // a door: an arch on a violet badge
        const r = M * 1.2;
        g.arc(sx, sy, r, 0, Math.PI * 2);
        g.fillStyle = p.closed ? '#6a6475' : MAP.door;
        g.fill();
        g.strokeStyle = '#fff';
        g.stroke();
        g.beginPath();
        g.arc(sx, sy - r * 0.05, r * 0.42, Math.PI, 0);
        g.lineTo(sx + r * 0.42, sy + r * 0.5);
        g.lineTo(sx - r * 0.42, sy + r * 0.5);
        g.closePath();
        g.fillStyle = '#1b0d33';
        g.fill();
      } else {
        // a landmark: a small diamond
        const r = this.size * 0.8;
        g.moveTo(sx, sy - r);
        g.lineTo(sx + r, sy);
        g.lineTo(sx, sy + r);
        g.lineTo(sx - r, sy);
        g.closePath();
        g.fillStyle = MAP.landmark;
        g.fill();
        g.stroke();
      }
    }
  }

  // the names: the places' (the big always, the rest nearer), the doors', and near, the camps' and the landmarks'
  names(g, v) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const span = this.span, M = MAP.mark;
    const say = (text, x, z, size, up = 0, color = '#fff') => {
      const [sx, sy0] = toScreen(v, x, z), sy = sy0 - up;
      if (sx < -200 || sy < -50 || sx > v.w + 200 || sy > v.h + 50) return;
      g.font = `700 ${size}px system-ui, sans-serif`;
      g.lineWidth = size / 4;
      g.strokeStyle = '#000b';
      g.strokeText(text, sx, sy);
      g.fillStyle = color;
      g.fillText(text, sx, sy);
    };
    for (const p of this.places) {
      if (p.k === 'site' && (p.big || span <= MAP.near.village)) say(p.name, p.x, p.z, p.big ? MAP.name.city : MAP.name.village, M * 1.6 + (p.big ? MAP.name.city : MAP.name.village) * 0.75);
      else if (p.k === 'door' && span <= MAP.near.door) say(p.name, p.x, p.z, MAP.name.small, M * 1.2 + MAP.name.small, '#e2d3ff');
      else if (p.k === 'mark' && span <= MAP.near.camp) say(p.name, p.x, p.z, MAP.name.small, -(M + MAP.name.small * 0.8), '#ffe9c8');
    }
    if (span <= MAP.near.camp) for (const m of this.marks) if (m.k === 'pack' && this.camps.has(homeKey(m.x, m.z))) say(campName(this.camps, m), m.x, m.z, MAP.name.small, -(M + MAP.name.small * 0.8), '#ffe0d0');
    for (const c of this.W.realCities || []) say(c.name, c.x, c.z, MAP.name.city);
    const T = this.W.home && this.W.home.tower; // (the tower she starts by: the landmark one finds the way by)
    if (T && span <= MAP.zoom[MAP.start]) say(MAP.city.tower, T.x, T.z, MAP.name.village);
  }

  drawMarks(g, v) {
    const M = MAP.mark, dot = (x, z, r, fill, ring = '#000d') => {
      const [sx, sy] = toScreen(v, x, z);
      if (sx < -r || sy < -r || sx > v.w + r || sy > v.h + r) return; // (hundreds of packs stand about: only those on the screen are drawn)
      g.beginPath();
      g.arc(sx, sy, r, 0, Math.PI * 2);
      g.fillStyle = fill;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = ring;
      g.stroke();
    };
    // a camp (a pack whose home is a kit: an orc camp, a den...): a square on its corner's round
    const P = this.size, camp = (x, z, fill) => {
      const [sx, sy] = toScreen(v, x, z), r = P * 0.85;
      if (sx < -r || sy < -r || sx > v.w + r || sy > v.h + r) return;
      g.beginPath();
      if (g.roundRect) g.roundRect(sx - r, sy - r, 2 * r, 2 * r, r * 0.35);
      else g.rect(sx - r, sy - r, 2 * r, 2 * r);
      g.fillStyle = fill;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = '#000d';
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
      if (m.k === 'pack') this.camps.has(homeKey(m.x, m.z)) ? camp(m.x, m.z, tierColor(m.tier)) : dot(m.x, m.z, P * 0.75, tierColor(m.tier));
      else if (m.k === 'mob') dot(m.x, m.z, M * 0.45, MAP.raid);
      else if (m.k === 'boss') (dot(m.x, m.z, M * 2.2 * pulse, '#0000', MAP.raid), dot(m.x, m.z, M, MAP.raid));
      else if (m.k === 'post') dot(m.x, m.z, M * 0.9, '#0000', MAP.pet);
      else if (m.k === 'pet') dot(m.x, m.z, M * 0.7, MAP.pet);
      else if (m.k === 'quest') (dot(m.x, m.z, M * 2.6 * pulse, '#0000', MAP.quest), dot(m.x, m.z, M * 1.1, MAP.quest));
      else if (m.k === 'cop') dot(m.x, m.z, M * 0.8, MAP.cops[Math.floor(this.t * 4) % 2]);
      else if (m.k === 'player') dot(m.x, m.z, M, MAP.player, '#fff');
      else if (m.k === 'car') turned(m.x, m.z, m.yaw, MAP.car, [[-M * 0.6, -M], [M * 0.6, -M], [M * 0.6, M], [-M * 0.6, M]]);
    }
    const me = this.marks[0], H = M * MAP.big;
    turned(me.x, me.z, me.yaw, MAP.her, [[0, H * 2], [H * 1.2, -H * 1.2], [0, -H * 0.5], [-H * 1.2, -H * 1.2]]);
  }
}
