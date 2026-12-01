// The first zone's dress (island.js buildIsland; ROADMAP B5, tools/worldgen/ZONE1-TASK.md): what makes Берег
// Надежды, Южные луга and Рассветная бухта look lived in. A KIT is a little story laid as one: a farm (a house, a
// barn, fields with fences along them, haystacks, a wagon, a path to the road), an orc camp (tents round a fire), a
// wolves' den, a ruin, a windmill on a hill, a pier, a bench and a lamp by the wayside; and the places' own dress
// (the props by the doors, the well, the market, the trodden square). Which kit, and where: island-kit-plans.js.
//   W.kits.sets          every kit laid: {kind, x, z, r: m round its middle that it takes, q, n: its things, land, at?: the place, pack or point it belongs to}
//   W.kits.list          every thing of every kit: {x, z, kind: a key of KITS.things, yaw, s: its size (1: its
//                        model's), k: 0..1, its own number for the picture, set: its kit's number, q?: its quarter
//                        turns (a thing turned by quarters only), lit?: it smokes (a hearth, a camp's fire)}
//   W.kits.trees         the trees the kits planted: {x, z, kind, size} (they are trees of W.trees like any other)
//   W.kits.animals       the beasts of the pens and the pastures: {x, z, yaw, kind: a key of KITS.animals.kinds, k:
//                        0..1, r: m it may stray from its place, set} (the page's to draw: nothing of the Sim asks for them)
//   W.kits.cell(ix, iz)  the things of a square of KITS.cell m (the page draws a square's things together)
//   W.dress.list         the ground the kits wear: {t: 'disc', kind, x, z, r} | {t: 'rect', kind, x0, z0, x1, z1, rows?}
//                        | {t: 'path', kind, pts, w}; kind: 'earth', 'cobble', 'trod', 'ash', 'tilled', 'crop',
//                        'wheat', 'rape', 'flax', 'hay', 'lush', 'sun' (the meadow's own greens), 'bloom', 'glade',
//                        'shroom', 'scrub', 'buttercups', 'daisies' (the last six are not drawn: they say what grows there)
//   W.dress.at(x, z)     the kind of ground a kit laid at a place (the last laid wins), or null
//   W.dress.by(x, z, r)  m to the nearest laid ground's edge within r (0 and less: on it), r: none so near
//   W.dress.cell(ix, iz) the patches that touch a square of KITS.cell m
// Every solid thing is a wall of W.solids, added once here, as a house is: a box along the map's axes (a thing with
// a long wall is turned by quarters only: a wall askew would be a row of small boxes, and a body pushed out of one
// stands in the next). A post, a fence, a barrel are `small`: no wall to a creature (a crowd wedges itself between
// a post and a house's corner). Trees are planted through W.trees.plant, as any map's.
// A kit is laid whole or not at all: its things are tried one by one against the land as it is (dry, level enough,
// off the roads, out of the places and of the packs' homes, clear of every wall), and a kit whose main thing has no
// room is not laid. The same from the same seed: a kit has its own stream of numbers (KITS.seed ^ its own number).
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock; only + - * / and square roots (and
// the generator's own sin, cos, atan2) go into a thing's place: the page and its server build the same kits.
import { ISLE } from './config/island.js';
import { KITS, HOUSES } from './config/kits.js';
import { LAND } from './config/worldgen.js';
import { Collision } from './grid.js';
import { rng } from './noise.js';
import { atan2, hypot, sin, cos, PI, TAU } from './worldgen/det.js';
import { houseAt } from './island-places.js';
import { layKits } from './island-kit-plans.js';
import { viewAt } from './worldgen/index.js';

const C = KITS.clear, T = KITS.things, HASH = 32; // m: the squares the laid ground is looked for in
const FIELDS = new Set(['wheat', 'crop', 'tilled', 'rape', 'flax', 'hay']); // (a field's kinds of ground)
const OPEN_KITS = new Set(['copse', 'lone', 'hedge']); // (the open land's trees: not what one stops to look at)
const mix = (r, k) => r[0] + (r[1] - r[0]) * k;

/** A thing's walls: boxes [minX, minZ, maxX, maxZ] along the map's axes (none: a body goes through it). */
export function wallsOf(p) {
  const K = T[p.kind];
  if (K.house) return houseAt(p.kind, p.x, p.z, p.q, p.s).walls;
  if (K.foot) return footOf(p);
  if (!K.w) return [];
  const odd = !K.sq && p.q & 1, hx = (odd ? K.w[1] : K.w[0]) * p.s, hz = (odd ? K.w[0] : K.w[1]) * p.s;
  return [[p.x - hx, p.z - hz, p.x + hx, p.z + hz]];
}
/**
 * The walls of a thing that stands any way it is turned (a town's wall along its line, a gate across its road): each
 * of its foot's rectangles (its own frame: +z its front, `foot` [x0, z0, x1, z1] m at size 1), turned by its yaw,
 * filled with strips KITS.strip m wide across its longer side (as a real city's house: a wall askew is many thin
 * boxes along the map's axes; a body walks along it as along steps of a few centimetres). Turned by quarters: one box each.
 */
function footOf(p) {
  const c = cos(p.yaw), sn = sin(p.yaw), out = [], G = KITS.strip;
  for (const [x0, z0, x1, z1] of T[p.kind].foot) {
    // (a point of the frame on the map: the frame's +x is the map's (cos, -sin), its +z (sin, cos), as a model turned by yaw)
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([a, b]) => [p.x + (a * c + b * sn) * p.s, p.z + (-a * sn + b * c) * p.s]);
    const lo = [Math.min(...pts.map(q => q[0])), Math.min(...pts.map(q => q[1]))], hi = [Math.max(...pts.map(q => q[0])), Math.max(...pts.map(q => q[1]))];
    if (Math.abs(c * sn) < 1e-6) {
      out.push([lo[0], lo[1], hi[0], hi[1]]);
      continue;
    }
    // strips along the axis the rectangle's longer side runs nearer to (its ends: the polygon's reach across each strip)
    const long = Math.abs(x1 - x0) >= Math.abs(z1 - z0) ? Math.abs(c) >= Math.abs(sn) : Math.abs(sn) > Math.abs(c), u = long ? 0 : 1, v = 1 - u;
    const n = Math.max(1, Math.ceil((hi[u] - lo[u]) / G)), step = (hi[u] - lo[u]) / n;
    for (let i = 0; i < n; i++) {
      const a = lo[u] + i * step, b = a + step;
      let vmin = Infinity, vmax = -Infinity;
      for (let e = 0; e < 4; e++) {
        const P = pts[e], Q = pts[(e + 1) % 4];
        if (P[u] >= a && P[u] <= b) (vmin = Math.min(vmin, P[v])), (vmax = Math.max(vmax, P[v]));
        for (const cut of [a, b])
          if ((P[u] - cut) * (Q[u] - cut) < 0) {
            const t = (cut - P[u]) / (Q[u] - P[u]), w = P[v] + (Q[v] - P[v]) * t;
            (vmin = Math.min(vmin, w)), (vmax = Math.max(vmax, w));
          }
      }
      // (each strip a centimetre into the next: no seam between two of them that a point falls through)
      if (vmax > vmin) out.push(u === 0 ? [a - 0.01, vmin, b + 0.01, vmax] : [vmin, a - 0.01, vmax, b + 0.01]);
    }
  }
  return out;
}
/** How far a thing reaches from its middle, m (its wall's half diagonal; a thing with no wall: a step). */
export function reachOf(p) {
  const K = T[p.kind];
  if (K.house) return Math.max(...HOUSES[p.kind].walls.map(w => hypot(Math.max(-w[0], w[2]), Math.max(-w[1], w[3])))) * p.s;
  if (K.foot) return Math.max(...K.foot.map(w => hypot(Math.max(-w[0], w[2]), Math.max(-w[1], w[3])))) * p.s;
  return K.w ? hypot(K.w[0], K.w[1]) * p.s : 0.4;
}

/** The nearest point of a road within `far` m that is no railway (W.roadNear's answer, or one looked for past the railway), or null. */
function roadBy(W, x, z, far) {
  const by = W.roadNear(x, z, far);
  if (!by || !by.road.rail) return by;
  let best = null;
  for (const rd of W.roads) {
    if (rd.rail) continue;
    for (let i = 1; i < rd.pts.length; i++) {
      const a = rd.pts[i - 1], b = rd.pts[i];
      if (Math.min(a[0], b[0]) > x + far || Math.max(a[0], b[0]) < x - far || Math.min(a[1], b[1]) > z + far || Math.max(a[1], b[1]) < z - far) continue;
      const sx = b[0] - a[0], sz = b[1] - a[1], ll = sx * sx + sz * sz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / ll)), px = a[0] + sx * t, pz = a[1] + sz * t, d = hypot(x - px, z - pz);
      if (d <= far && (!best || d < best.d)) best = { d, x: px, z: pz, tx: sx / Math.sqrt(ll), tz: sz / Math.sqrt(ll), road: rd, edge: d - rd.w / 2 };
    }
  }
  return best;
}

/** A kit being laid: its own frame (its middle; `q` quarter turns: its front looks along +z unturned, +x at 1), its luck. */
export class Kit {
  constructor(env, kind, x, z, q, seed, o = {}) {
    this.env = env;
    this.kind = kind;
    this.x = x;
    this.z = z;
    this.q = q & 3;
    /** Its own luck. */
    this.R = rng(seed);
    /** @type {any[]} What it puts: things, their walls, patches of ground, trees. */
    this.parts = [];
    /** @type {{minX: number, minZ: number, maxX: number, maxZ: number, small?: boolean, top?: number}[]} Its walls as W.solids keeps them. */
    this.walls = [];
    /** @type {any[]} */
    this.patches = [];
    /** @type {any[]} */
    this.trees = [];
    /** @type {any[]} Its beasts' places (island-fences.js beasts). */
    this.animals = [];
    this.failed = false;
    /** The place it dresses (its lot is its own), if any. */
    this.place = o.place || null;
    /** What it stands at (a point of the plan, a pack's home), told in its set. */
    this.at0 = o.at || null;
    /** The place it belongs to without being its dress (a town's gate and wall: island-gate.js): it stands by the place's lot. */
    this.town = o.town || null;
    /** A kit of a map that lays its places itself (the trainee island: noob-kits.js): nothing is kept clear for it, of a pack's home, of the start, of a place. */
    this.open = !!o.open;
    this.far = 0;
    this.c = [1, 0, -1, 0][this.q];
    this.n = [0, 1, 0, -1][this.q];
    this.yaw = (this.q * PI) / 2;
  }
  /** Its own frame → the map: a m to its right, b m to its front. */
  at(a, b) {
    return [this.x - a * this.c + b * this.n, this.z + a * this.n + b * this.c];
  }
  /** The map → its own frame. */
  own(x, z) {
    const dx = x - this.x, dz = z - this.z;
    return [-dx * this.c + dz * this.n, dx * this.n + dz * this.c];
  }
  /** A number of its luck between two. */
  luck(a = 0, b = 1) {
    return a + (b - a) * this.R();
  }
  /**
   * A thing of a kind at (a, b) of its frame. o: turn: quarter turns from the kit's front (a thing turned by
   * quarters; q: its quarter turns on the map); yaw: rad from the kit's front (a thing turned any way; none: by
   * luck); face: [a, b]: it looks at that point; s: its size; must: without it the kit is not laid; room: m to a wall
   * that is not its own (KITS.clear.room); road: m from a carriageway; slope: the steepest land under it; near: it
   * may stand by a pack's home or a place's middle; out: m past its place's lot it may stand; lit: it smokes;
   * low: m over the water its land lies at least (a thing on a beach: less than KITS.clear.water).
   * Returns the thing, or null: no room for it.
   */
  put(kind, a, b, o = {}) {
    const K = T[kind], [x, z] = this.at(a, b), s = o.s ?? mix(K.house ? KITS.sites.s : KITS.s, this.R()), k = this.R(), turned = !K.sq && (K.w || K.house);
    /** @type {any} */
    const p = { x, z, kind, yaw: 0, s, k };
    if (turned) {
      p.q = (o.q ?? this.q + (o.turn || 0)) & 3;
      p.yaw = (p.q * PI) / 2;
    } else if (o.face) {
      const [fx, fz] = this.at(o.face[0], o.face[1]);
      p.yaw = atan2(fx - x, fz - z);
    } else p.yaw = o.yaw !== undefined ? this.yaw + o.yaw : this.R() * TAU;
    if (o.lit) p.lit = 1;
    if (!this.env.free(this, p, o)) {
      if (o.must) this.failed = true;
      return null;
    }
    this.parts.push(p);
    if (o.wall !== false) for (const w of this.env.boxes(p)) this.walls.push(w); // (a fence's panels are one wall a stretch: fence())
    this.far = Math.max(this.far, hypot(x - this.x, z - this.z) + reachOf(p));
    return p;
  }
  /**
   * A fence from (a0, b0) to (a1, b1) of its frame (along one of its axes): a panel every two metres where there is
   * room, none over `gaps` ([[from, to]] m along it: a gateway). Each unbroken stretch is one wall.
   */
  fence(a0, b0, a1, b1, gaps = []) {
    const along = Math.abs(a1 - a0) >= Math.abs(b1 - b0), len = along ? Math.abs(a1 - a0) : Math.abs(b1 - b0), L = 2.06, n = Math.floor(len / L), dir = (along ? a1 - a0 : b1 - b0) < 0 ? -1 : 1;
    let run = null;
    const end = () => {
      if (run) this.walls.push(run);
      run = null;
    };
    for (let i = 0; i < n; i++) {
      const d = (i + 0.5) * L + (len - n * L) / 2, a = along ? a0 + dir * d : a0, b = along ? b0 : b0 + dir * d;
      const p = gaps.some(g => d > g[0] - L / 2 && d < g[1] + L / 2) ? null : this.put(this.R() < 0.2 ? 'fence-ext' : 'fence', a, b, { turn: along ? 0 : 1, s: 1, room: 0.3, wall: false });
      if (!p) {
        end();
        continue;
      }
      const [w] = this.env.boxes(p);
      if (run) (run.minX = Math.min(run.minX, w.minX)), (run.maxX = Math.max(run.maxX, w.maxX)), (run.minZ = Math.min(run.minZ, w.minZ)), (run.maxZ = Math.max(run.maxZ, w.maxZ));
      else run = w;
    }
    end();
  }
  /** Ground of a kind round (a, b) of its frame, r m: false if it would lie in water or on a road's carriageway. */
  disc(kind, a, b, r) {
    const [x, z] = this.at(a, b);
    if (!this.env.dry(x, z)) return false;
    this.patches.push({ t: 'disc', kind, x, z, r });
    this.far = Math.max(this.far, hypot(x - this.x, z - this.z) + r);
    return true;
  }
  /**
   * A field: ground of a kind over the rectangle (a0, b0)..(a1, b1) of its frame, its rows along the kit's front
   * (`across`: along its right). False, and nothing laid, if the land there is not fit: water, a road, a wall, a
   * place, a pack's home, too steep (`slope`).
   */
  rect(kind, a0, b0, a1, b1, o = {}) {
    const [xa, za] = this.at(a0, b0), [xb, zb] = this.at(a1, b1), x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), z0 = Math.min(za, zb), z1 = Math.max(za, zb);
    if (!this.env.fit(this, x0, z0, x1, z1, o.slope ?? KITS.farm.field)) return false;
    const rows = (this.q & 1) === (o.across ? 0 : 1) ? 'x' : 'z';
    this.patches.push({ t: 'rect', kind, x0, z0, x1, z1, rows });
    this.far = Math.max(this.far, hypot(xa - this.x, za - this.z), hypot(xb - this.x, zb - this.z));
    return true;
  }
  /** A trodden path through points of its frame ([[a, b], ...]), w m wide. */
  path(kind, pts, w = KITS.dress.path) {
    this.patches.push({ t: 'path', kind, pts: pts.map(([a, b]) => this.at(a, b)), w });
  }
  /**
   * A path from (a, b) of its frame to the nearest road within `far` m, bending a little on its way (ending at the
   * carriageway's edge); `via`: first through these points of its frame (a farm's lane out of its yard between its
   * fields). False: no road so near, or the way to it lies over water or a field.
   */
  pathToRoad(kind, a, b, far, w = KITS.dress.path, via = []) {
    const lead = [this.at(a, b), ...via.map(([va, vb]) => this.at(va, vb))], [x, z] = lead[lead.length - 1], by = roadBy(this.env.W, x, z, far);
    if (!by) return false;
    const d = by.d, ex = by.x + ((x - by.x) / (d || 1)) * (by.road.w / 2 - 0.5), ez = by.z + ((z - by.z) / (d || 1)) * (by.road.w / 2 - 0.5);
    const pts = [...lead], n = Math.max(1, Math.round(d / 14)), bend = this.luck(-0.16, 0.16) * d, px = -(ez - z) / (d || 1), pz = (ex - x) / (d || 1);
    for (let i = 1; i < n; i++) {
      const t = i / n, off = bend * 4 * t * (1 - t);
      pts.push([x + (ex - x) * t + px * off, z + (ez - z) * t + pz * off]);
    }
    pts.push([ex, ez]);
    // (dry all the way, and across no field, another kit's or its own: a field's crop does not grow on a path)
    const own = (qx, qz) => this.patches.some(p => p.t === 'rect' && FIELDS.has(p.kind) && qx > p.x0 - 1 && qx < p.x1 + 1 && qz > p.z0 - 1 && qz < p.z1 + 1);
    for (let i = 1; i < pts.length; i++)
      for (let t = 0, l = hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); t <= l; t += 3) {
        const qx = pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * t) / (l || 1), qz = pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * t) / (l || 1);
        if (!this.env.dry(qx, qz) || this.env.inField(qx, qz) || own(qx, qz) || this.env.walled(qx, qz, 1.3) || this.env.near(qx, qz, 9)) return false; // (nor through a wall another kit has laid, nor over its middle: a camp's fire)
      }
    this.patches.push({ t: 'path', kind, pts, w });
    return true;
  }
  /** A tree of a kind (TREES.kinds) at (a, b) of its frame, `size` 0..1 among its kind's. False: no room for it. */
  tree(kind, a, b, size = this.R()) {
    const [x, z] = this.at(a, b);
    if (!this.env.treeFits(this, x, z)) return false;
    this.trees.push({ x, z, kind, size });
    this.far = Math.max(this.far, hypot(x - this.x, z - this.z) + 2);
    return true;
  }
  /** Lays the kit: its things, walls, ground and trees go to the map. Returns its record, or null: it failed, or is empty. */
  commit() {
    if (this.failed || !(this.parts.length + this.trees.length)) return null;
    // (a beast never stands in a wall: one whose place a thing of its own kit has taken is left out)
    this.animals = this.animals.filter(a => !this.walls.some(w => a.x > w.minX - 0.6 && a.x < w.maxX + 0.6 && a.z > w.minZ - 0.6 && a.z < w.maxZ + 0.6));
    return this.env.lay(this);
  }
}

/** Gives the island W its kits (laid by `lay`: the big island's plans, island-kit-plans.js; the trainee island's own, noob-kits.js): W.kits, W.dress, their walls into W.solids, their trees planted. After the places, the packs, the forest and the trees; before the lands' own things (island-props.js keeps clear of them). */
export function kits(W, G, lay = layKits) {
  const { g } = G, last = g.n - 1, top = ISLE.cliff.from - C.under;
  const walls = new Collision(W.solids, { cell: W.VC, get: W.vegCell }); // (the map's walls and the cliffs' rock; the forest's trunks are kept off by W.clearVeg)
  const landAt = (x, z) => G.land[Math.max(0, Math.min(last, Math.round((x + g.half) / g.cell))) + Math.max(0, Math.min(last, Math.round((z + g.half) / g.cell))) * g.n];
  const dressed = new Set(KITS.lands.map(k => LAND[k]));
  // what is kept clear: round a pack's home, the start, a place's middle, a car of the map
  const marks = new Map(), mark = (x, z, r) => {
    for (let a = Math.floor((x - r) / 64); a <= Math.floor((x + r) / 64); a++)
      for (let b = Math.floor((z - r) / 64); b <= Math.floor((z + r) / 64); b++) {
        const key = a * 4096 + b;
        (marks.get(key) || marks.set(key, []).get(key)).push({ x, z, r });
      }
  };
  for (const p of W.packs) mark(p.x, p.z, C.pack);
  for (const c of W.cars) mark(c.x, c.z, 3.2);
  for (const s of W.sites) mark(s.x, s.z, C.mid);
  mark(W.start.x, W.start.z, C.start);
  const marked = (x, z, pad) => {
    const l = marks.get(Math.floor(x / 64) * 4096 + Math.floor(z / 64));
    if (l) for (const m of l) if ((m.x - x) * (m.x - x) + (m.z - z) * (m.z - z) < (m.r + pad) * (m.r + pad)) return true;
    return false;
  };
  // does a wall's box reach into what is kept clear?
  const markedBox = w => {
    const l = marks.get(Math.floor((w[0] + w[2]) / 128) * 4096 + Math.floor((w[1] + w[3]) / 128));
    if (l)
      for (const m of l) {
        const dx = Math.max(w[0] - m.x, 0, m.x - w[2]), dz = Math.max(w[1] - m.z, 0, m.z - w[3]);
        if (dx * dx + dz * dz < m.r * m.r) return true;
      }
    return false;
  };
  const sets = [], list = [], patches = [], trees = [], animals = [];
  // (the fields among the patches, kept apart: «is a place on a field?» is asked hundreds of thousands of times as the
  // trails are led, and looking through every patch of the island for it was a seventh of the time the map took)
  const fields = [], patch = p => (patches.push(p), p.t === 'rect' && FIELDS.has(p.kind) && fields.push(p));
  // (the trees and the kits laid so far, kept by where they are: asked for at every tree and every kit that is tried)
  const treeAt = new Map(), setAt = new Map(), fieldAt = new Map(), TREE = 8, SET = 128, FIELD = 64;
  // (a field laid by a kit: no other kit's wall stands in it; kept by squares of FIELD m)
  const inFieldBox = w => {
    for (let i = Math.floor(w[0] / FIELD); i <= Math.floor(w[2] / FIELD); i++)
      for (let j = Math.floor(w[1] / FIELD); j <= Math.floor(w[3] / FIELD); j++)
        for (const p of fieldAt.get(i * 8192 + j) || []) if (w[2] > p.x0 + 0.5 && w[0] < p.x1 - 0.5 && w[3] > p.z0 + 0.5 && w[1] < p.z1 - 0.5) return true;
    return false;
  };
  const treeBy = (x, z, r) => {
    for (let i = Math.floor((x - r) / TREE); i <= Math.floor((x + r) / TREE); i++)
      for (let j = Math.floor((z - r) / TREE); j <= Math.floor((z + r) / TREE); j++) {
        const l = treeAt.get(i * 8192 + j);
        if (l) for (const t of l) if (hypot(t.x - x, t.z - z) < r) return true;
      }
    return false;
  };
  // (a kit's tree laid before, within `pad` m of a wall's box)
  const treeIn = (w, pad) => {
    for (let i = Math.floor((w[0] - pad) / TREE); i <= Math.floor((w[2] + pad) / TREE); i++)
      for (let j = Math.floor((w[1] - pad) / TREE); j <= Math.floor((w[3] + pad) / TREE); j++) {
        const l = treeAt.get(i * 8192 + j);
        if (l) for (const t of l) if (t.x > w[0] - pad && t.x < w[2] + pad && t.z > w[1] - pad && t.z < w[3] + pad) return true;
      }
    return false;
  };
  const env = {
    W, G, sets, landAt, dressed,
    /** Dry land of the island, under the cliffs, inside the world (`over` m over the water at least). */
    dry(x, z, over = C.water) {
      if (Math.abs(x) > W.edge - C.edge || Math.abs(z) > W.edge - C.edge || W.seaAt(x, z)) return false;
      const h = W.heightAt(x, z);
      return h <= top && W.waterAt(x, z) + over <= h;
    },
    /** A thing's walls as W.solids keeps them. */
    boxes(p) {
      const K = T[p.kind];
      return wallsOf(p).map(([minX, minZ, maxX, maxZ]) => {
        const b = /** @type {any} */ ({ minX, minZ, maxX, maxZ, small: !!K.small, kit: true });
        // (a small thing has no top: to one walking it is a post, as high as the sky, and a creature goes through
        // it (grid.js): a pack is not wedged among its own camp's benches. Nobody stands on a barrel.)
        if (p.kind === 'pier') b.top = W.sea + KITS.pier.over;
        else if (K.top && !K.small) b.top = W.heightAt(p.x, p.z) + K.top * p.s;
        return b;
      });
    },
    /** May this thing of a kit stand where it is put? (What says no most often, and cheaply, first.) */
    free(kit, p, o) {
      const K = T[p.kind], reach = reachOf(p), x = p.x, z = p.z, pier = p.kind === 'pier';
      if (!pier && !env.dry(x, z, o.low)) return false;
      if (kit.place ? hypot(x - kit.place.x, z - kit.place.z) + Math.min(reach, 3) > kit.place.r + (o.out || 0) : !kit.town && !kit.open && W.placeBy(x, z) < reach + 2) return false;
      const bs = wallsOf(p);
      if (!o.near && !kit.open && (bs.length ? bs.some(markedBox) : marked(x, z, 0))) return false;
      // the roads: a house keeps a house's distance from a carriageway, a thing its own
      const need = o.road ?? (K.house ? ISLE.sites.other : C.road), by = W.roadNear(x, z, reach + need + 12);
      if (by && by.edge - reach < need) {
        if (!bs.length) return false;
        for (const w of bs)
          for (const [ex, ez] of [[w[0], w[1]], [w[2], w[1]], [w[0], w[3]], [w[2], w[3]], [(w[0] + w[2]) / 2, (w[1] + w[3]) / 2]]) {
            const near = W.roadNear(ex, ez, need + 12);
            if (near && near.edge < need) return false;
          }
      }
      // the land under it: no steeper than it stands on
      if (!pier) {
        const b = Math.max(0.6, Math.min(reach, 6)), h = W.heightAt(x, z), steep = (o.slope ?? K.slope ?? 0.3) * b;
        for (const [ex, ez] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (Math.abs(W.heightAt(x + ex * b, z + ez * b) - h) > steep) return false;
      }
      // no wall of a creature's in another kit's field
      if (!K.small && bs.some(inFieldBox)) return false;
      // no wall on a tree its own kit has planted
      for (const t of kit.trees) for (const w of bs) if (t.x > w[0] - 1.6 && t.x < w[2] + 1.6 && t.z > w[1] - 1.6 && t.z < w[3] + 1.6) return false;
      // nor on one another kit has planted (a glen's next stretch lays its log where the stretch before stood a pine)
      if (bs.some(w => treeIn(w, 1.6))) return false;
      // the walls: clear of the map's, and of its own kit's (which may stand close: they belong together)
      const room = o.room ?? C.room, own = Math.min(room, 0.12);
      const hit = (w, pad, q) => q.maxX > w[0] - pad && q.minX < w[2] + pad && q.maxZ > w[1] - pad && q.minZ < w[3] + pad;
      for (const w of bs.length ? bs : [[x - 0.2, z - 0.2, x + 0.2, z + 0.2]]) {
        if (walls.near(w[0] - room, w[1] - room, w[2] + room, w[3] + room, q => hit(w, room, q))) return false;
        if (o.wall !== false) for (const q of kit.walls) if (hit(w, own, q)) return false;
      }
      return true;
    },
    /** Is a rectangle of land fit for a field: dry, no steeper than `slope`, off every road, wall, place and pack's home? */
    fit(kit, x0, z0, x1, z1, slope) {
      const nx = Math.max(2, Math.ceil((x1 - x0) / 7)), nz = Math.max(2, Math.ceil((z1 - z0) / 7));
      for (let i = 0; i <= nx; i++)
        for (let j = 0; j <= nz; j++) {
          const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz;
          if (!env.dry(x, z) || !W.roadClear(x, z, ISLE.roads.shoulder) || (!kit.place && W.placeBy(x, z) < 4) || marked(x, z, 2) || W.forest.depth(x, z) > 0) return false;
          const h = W.heightAt(x, z);
          if (Math.abs(W.heightAt(x + 4, z) - h) > slope * 4 || Math.abs(W.heightAt(x, z + 4) - h) > slope * 4) return false;
        }
      if (walls.near(x0, z0, x1, z1, q => q.maxX > x0 && q.minX < x1 && q.maxZ > z0 && q.minZ < z1)) return false;
      for (const q of kit.walls) if (!q.small && q.maxX > x0 && q.minX < x1 && q.maxZ > z0 && q.minZ < z1) return false;
      for (const p of patches) if (p.t === 'rect' && p.x1 > x0 - 2 && p.x0 < x1 + 2 && p.z1 > z0 - 2 && p.z0 < z1 + 2) return false;
      return true;
    },
    /** Lays a patch of ground that belongs to no kit (the meadow's own: a sward of another green, a drift of flowers). */
    ground(p) {
      patch(p);
    },
    /** Is a place on a field a kit has laid (a field's own ground: a trail goes round it)? */
    inField(x, z) {
      for (const p of fields) if (x > p.x0 - 1 && x < p.x1 + 1 && z > p.z0 - 1 && z < p.z1 + 1) return true;
      return false;
    },
    /** Is a wall that stops a creature within r m of a place? */
    walled(x, z, r) {
      return walls.near(x - r, z - r, x + r, z + r, q => !q.small && q.maxX > x - r && q.minX < x + r && q.maxZ > z - r && q.minZ < z + r);
    },
    /** May a tree stand here: dry land, off the roads, three metres from every wall, out of the places' lots? */
    treeFits(kit, x, z) {
      if (!env.dry(x, z) || !W.roadClear(x, z, 4.5) || marked(x, z, 2) || viewAt(x, z) > 0) return false; // (none in the view from the start)
      if (W.sites.some(s => s !== kit.place && hypot(x - s.x, z - s.z) < s.r + 1.5)) return false; // (a place's own dress plants on its lot)
      const near = q => q.maxX > x - 3 && q.minX < x + 3 && q.maxZ > z - 3 && q.minZ < z + 3;
      if (walls.near(x - 3, z - 3, x + 3, z + 3, near) || kit.walls.some(near)) return false;
      const s = Math.max(Math.abs(W.heightAt(x + 2, z) - W.heightAt(x - 2, z)), Math.abs(W.heightAt(x, z + 2) - W.heightAt(x, z - 2))) / 4;
      return s < 0.5 && !treeBy(x, z, 5) && !kit.trees.some(t => hypot(t.x - x, t.z - z) < 5);
    },
    /** Is there another kit's middle within `apart` m of a place (a place's lot: within `place` m of its edge)? */
    taken(x, z, apart = KITS.road.apart, place = KITS.road.place) {
      // (a kit takes 110 m at the most: the squares it may lie in)
      const far = Math.max(apart, 110);
      for (let i = Math.floor((x - far) / SET); i <= Math.floor((x + far) / SET); i++)
        for (let j = Math.floor((z - far) / SET); j <= Math.floor((z + far) / SET); j++) {
          const l = setAt.get(i * 8192 + j);
          if (l) for (const s of l) if (hypot(s.x - x, s.z - z) < Math.max(apart, s.r + 12)) return true;
        }
      return W.placeBy(x, z) < place;
    },
    /** Is another kit's middle (not a place's dress, not a trail's) within r m of a place? */
    near(x, z, r) {
      for (let i = Math.floor((x - r) / SET); i <= Math.floor((x + r) / SET); i++)
        for (let j = Math.floor((z - r) / SET); j <= Math.floor((z + r) / SET); j++) {
          const l = setAt.get(i * 8192 + j);
          if (l) for (const s of l) if (OPEN_KITS.has(s.kind) ? false : hypot(s.x - x, s.z - z) < r) return true;
        }
      return false;
    },
    lay(kit) {
      const set = { kind: kit.kind, x: kit.x, z: kit.z, r: Math.ceil(kit.far), q: kit.q, n: kit.parts.length, land: landAt(kit.x, kit.z) };
      if (kit.place) (set.at = kit.place.key), (set.dress = true);
      else if (kit.at0) set.at = kit.at0;
      for (const p of kit.parts) (p.set = sets.length), list.push(p);
      for (const w of kit.walls) W.solids.add(w);
      for (const p of kit.patches) {
        patch(p);
        if (p.t === 'rect' && FIELDS.has(p.kind))
          for (let i = Math.floor(p.x0 / FIELD); i <= Math.floor(p.x1 / FIELD); i++)
            for (let j = Math.floor(p.z0 / FIELD); j <= Math.floor(p.z1 / FIELD); j++) (fieldAt.get(i * 8192 + j) || fieldAt.set(i * 8192 + j, []).get(i * 8192 + j)).push(p);
      }
      // (no tree of the forest in a kit: its things' ground and a little round it)
      let wood = false;
      for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) wood = wood || W.forest.depth(kit.x + a * kit.far, kit.z + b * kit.far) > 0;
      if (wood && !kit.place) {
        for (const p of kit.parts) if (T[p.kind].w || T[p.kind].house || T[p.kind].foot) W.clearVeg({ minX: p.x - reachOf(p) - 3.5, maxX: p.x + reachOf(p) + 3.5, minZ: p.z - reachOf(p) - 3.5, maxZ: p.z + reachOf(p) + 3.5 });
        for (const p of kit.patches) {
          if (p.t === 'disc') W.clearVeg({ minX: p.x - p.r, maxX: p.x + p.r, minZ: p.z - p.r, maxZ: p.z + p.r });
          else if (p.t === 'rect') W.clearVeg({ minX: p.x0 - 2, maxX: p.x1 + 2, minZ: p.z0 - 2, maxZ: p.z1 + 2 });
          else for (const [x, z] of p.pts) W.clearVeg({ minX: x - p.w, maxX: x + p.w, minZ: z - p.w, maxZ: z + p.w });
        }
      }
      for (const a of kit.animals) animals.push({ ...a, set: sets.length });
      for (const t of kit.trees) {
        trees.push(t);
        const key = Math.floor(t.x / TREE) * 8192 + Math.floor(t.z / TREE);
        (treeAt.get(key) || treeAt.set(key, []).get(key)).push(t);
      }
      sets.push(set);
      if (!set.dress && kit.kind !== 'trail' && kit.kind !== 'gate') { // (a trail's middle, a town's wall's, is no place another kit keeps away from: their walls are)
        const key = Math.floor(set.x / SET) * 8192 + Math.floor(set.z / SET);
        (setAt.get(key) || setAt.set(key, []).get(key)).push(set);
      }
      return set;
    },
  };
  lay(env, (kind, x, z, q, n, o) => new Kit(env, kind, x, z, q, (W.seed * 31 + KITS.seed) ^ Math.imul(n + 1, 0x9e3779b1), o));
  W.trees.plant(trees.map(t => ({ x: t.x, z: t.z, kind: t.kind, size: t.size })));

  // ---- the things in the squares the page draws them by
  const CELL = KITS.cell, cells = new Map(), NONE = Object.freeze([]);
  for (const p of list) {
    const key = Math.floor(p.x / CELL) * 4096 + Math.floor(p.z / CELL);
    (cells.get(key) || cells.set(key, []).get(key)).push(p);
  }
  W.kits = { sets, list, trees, animals, cell: (ix, iz) => cells.get(ix * 4096 + iz) || NONE };
  W.dress = dress(patches);
}

// m from a point to a patch's edge: 0 and less on it
function edgeOf(p, x, z) {
  if (p.t === 'disc') return hypot(x - p.x, z - p.z) - p.r;
  if (p.t === 'rect') {
    const dx = Math.max(p.x0 - x, x - p.x1), dz = Math.max(p.z0 - z, z - p.z1);
    return dx <= 0 && dz <= 0 ? Math.max(dx, dz) : hypot(Math.max(dx, 0), Math.max(dz, 0));
  }
  let best = Infinity;
  for (let i = 1; i < p.pts.length; i++) {
    const a = p.pts[i - 1], b = p.pts[i], sx = b[0] - a[0], sz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * sx + (z - a[1]) * sz) / (sx * sx + sz * sz || 1)));
    best = Math.min(best, hypot(x - a[0] - sx * t, z - a[1] - sz * t));
  }
  return best - p.w / 2;
}
// the box round a patch
const boxOf = p =>
  p.t === 'disc' ? [p.x - p.r, p.z - p.r, p.x + p.r, p.z + p.r]
  : p.t === 'rect' ? [p.x0, p.z0, p.x1, p.z1]
  : [Math.min(...p.pts.map(q => q[0])) - p.w / 2, Math.min(...p.pts.map(q => q[1])) - p.w / 2, Math.max(...p.pts.map(q => q[0])) + p.w / 2, Math.max(...p.pts.map(q => q[1])) + p.w / 2];

/** The ground the kits laid, as it is asked for (W.dress). */
function dress(list) {
  const hash = new Map(), cells = new Map(), NONE = Object.freeze([]);
  const into = (map, size, p) => {
    const b = boxOf(p);
    for (let i = Math.floor(b[0] / size); i <= Math.floor(b[2] / size); i++)
      for (let j = Math.floor(b[1] / size); j <= Math.floor(b[3] / size); j++) {
        const key = i * 4096 + j;
        (map.get(key) || map.set(key, []).get(key)).push(p);
      }
  };
  for (const p of list) into(hash, HASH, p), into(cells, KITS.cell, p);
  const at = (x, z) => {
    const l = hash.get(Math.floor(x / HASH) * 4096 + Math.floor(z / HASH));
    let kind = null;
    if (l) for (const p of l) if (edgeOf(p, x, z) <= 0) kind = p.kind;
    return kind;
  };
  const by = (x, z, r) => {
    let best = r;
    for (let i = Math.floor((x - r) / HASH); i <= Math.floor((x + r) / HASH); i++)
      for (let j = Math.floor((z - r) / HASH); j <= Math.floor((z + r) / HASH); j++) {
        const l = hash.get(i * 4096 + j);
        if (l) for (const p of l) best = Math.min(best, edgeOf(p, x, z));
      }
    return best;
  };
  return { list, at, by, cell: (ix, iz) => cells.get(ix * 4096 + iz) || NONE };
}
