// The dungeons (shared/config/dungeon.js): MID's plans (shared/world/dungeon-data.js) laid past the edge of the world, a flat floor
// between walls of rock, a portal there and back, and their beasts. The last step of the world: it wraps the ground, the zones and the
// edge of the world so that every system (the heroes, the monsters, the cars, the camera, the browser's prediction) finds the
// dungeon's floor and walls where it is.
//   W.dungeons      [{id, name, x0, z0, x1, z1, y, cell, w, h, floor (1 a cell of floor), ent: {x, z}, portal: {x, z}, …}]
//   W.dunAt(x, z)   the dungeon there, or null
//   W.portals       [{id, x, z, y, r, to: {x, z}, dun, name, sub}] — the ring one walks into (shared/sim/dungeons.js); name: the place
//                   it leads to, written over the ring (client/dungeon-scene.js) and, with sub, on the screen of one who arrives
import { DUNGEONS } from '../config/dungeon.js';
import { DUNGEON_PLANS } from './dungeon-data.js';
import { MON } from '../config.js';

const PORTAL_R = 2.2;

// MID's grid: runs of rock and floor (rock first, base 36) into one byte a cell
function decode(P) {
  const f = new Uint8Array(P.w * P.h);
  let p = 0, v = 0;
  for (const s of P.g.split(',')) {
    const n = parseInt(s, 36);
    if (v) f.fill(1, p, p + n);
    p += n;
    v ^= 1;
  }
  return f;
}

export function dungeons(C) {
  const { W, solids } = C;
  W.dungeons = [];
  W.portals = [];
  for (const cfg of DUNGEONS) {
    const P = DUNGEON_PLANS[cfg.key];
    if (P) build(W, solids, cfg, P);
  }
  W.dunAt = (x, z) => {
    for (const d of W.dungeons) if (x >= d.x0 && x < d.x1 && z >= d.z0 && z < d.z1) return d;
    return null;
  };
  // the ground and the rest: a dungeon's floor is flat, there is no water, no road, no city
  const wrap = (name, f) => {
    const was = W[name];
    W[name] = (x, z, ...a) => {
      const d = W.dunAt(x, z);
      return d ? f(d, x, z, ...a) : was(x, z, ...a);
    };
  };
  wrap('groundAt', d => d.y);
  wrap('surfaceAt', d => d.y);
  wrap('heightAt', d => d.y);
  wrap('floorAt', d => d.y);
  wrap('standAt', d => d.y);
  wrap('slopeAt', () => ({ sx: 0, sz: 0, s: 0 }));
  wrap('seaAt', () => false);
  wrap('riverAt', () => false);
  wrap('deckAt', () => null);
  wrap('roadNear', () => null);
  wrap('inCity', () => false);
  wrap('biomeAt', d => d.id);
  wrap('zoneAt', (d, x, z) => (Math.hypot(x - d.ent.x, z - d.ent.z) < d.gate ? d.id + '_gate' : d.id));
  const clamp = W.clampEdge;
  W.clampEdge = p => {
    if (!W.dunAt(p.x, p.z)) clamp(p);
  };
}

function build(W, solids, cfg, P) {
  const { cell, x0, z0 } = cfg, floor = decode(P), w = P.w, h = P.h;
  const d = { ...cfg, w, h, floor, x1: x0 + w * cell, z1: z0 + h * cell };
  const cx = i => x0 + (i + 0.5) * cell, cz = j => z0 + (j + 0.5) * cell;
  const isFloor = (i, j) => i >= 0 && j >= 0 && i < w && j < h && floor[j * w + i] === 1;
  d.isFloor = (x, z) => isFloor(Math.floor((x - x0) / cell), Math.floor((z - z0) / cell));
  d.ent = { x: cx(P.ent[0]), z: cz(P.ent[1]) };
  // The walls: the rock within two cells of the floor (the rock further in nobody reaches), cut into rectangles (runs along a row,
  // stacked while the same run goes on in the next rows)
  const edge = new Uint8Array(w * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (floor[j * w + i]) continue;
      let near = false;
      for (let b = -2; b <= 2 && !near; b++) for (let a = -2; a <= 2 && !near; a++) near = isFloor(i + a, j + b);
      if (near) edge[j * w + i] = 1;
    }
  const open = new Map(); // "i0,i1" → the rectangle still growing down
  d.walls = [];
  const close = r => {
    d.walls.push(r);
    solids.add({ minX: x0 + r.i0 * cell, maxX: x0 + (r.i1 + 1) * cell, minZ: z0 + r.j0 * cell, maxZ: z0 + (r.j1 + 1) * cell, small: false });
  };
  for (let j = 0; j <= h; j++) {
    const runs = new Set();
    if (j < h)
      for (let i = 0; i < w; i++) {
        if (!edge[j * w + i]) continue;
        let k = i;
        while (k + 1 < w && edge[j * w + k + 1]) k++;
        runs.add(i + ',' + k);
        i = k;
      }
    for (const [key, r] of open)
      if (!runs.has(key)) {
        close(r);
        open.delete(key);
      }
    for (const key of runs) {
      if (open.has(key)) open.get(key).j1 = j;
      else {
        const [i0, i1] = key.split(',').map(Number);
        open.set(key, { i0, i1, j0: j, j1: j });
      }
    }
  }
  // the portals: one in the world (it takes one to the entrance), one by the entrance (back to beside the first)
  const pIn = { id: d.id + '_in', dun: d.id, name: d.name, sub: d.sub, x: cfg.portal.x, z: cfg.portal.z, y: W.groundAt(cfg.portal.x, cfg.portal.z), r: PORTAL_R };
  const pOut = { id: d.id + '_out', dun: d.id, name: 'Наверх', x: d.ent.x, z: d.ent.z - 5 * cell, y: cfg.y, r: PORTAL_R };
  if (!isFloor(P.ent[0], P.ent[1] - 5)) (pOut.x = d.ent.x - 4), (pOut.z = d.ent.z);
  pIn.to = { x: d.ent.x, z: d.ent.z + 2, yaw: Math.PI };
  pOut.to = { x: pIn.x, z: pIn.z + 6, yaw: 0 };
  W.portals.push(pIn, pOut);
  if (W.clearVeg) W.clearVeg({ minX: pIn.x - 8, maxX: pIn.x + 8, minZ: pIn.z - 8, maxZ: pIn.z + 8 });
  W.dungeons.push(d);
  camps(W, d, P, cx, cz, isFloor);
}

// The beasts: MID's single creatures (a share of them: cfg.keep), its patrols, its wardens and its final boss — each a camp of its own
function camps(W, d, P, cx, cz, isFloor) {
  const base = { zone: d.id, respawn: d.respawn, leash: d.leash, spread: 0, dun: d.id };
  let n = 0;
  const camp = (mons, i, j, more = {}) => W.camps.push({ ...base, id: d.id.toUpperCase() + ++n, x: cx(i), z: cz(j), mons, ...more });
  const fam = f => d.fams[P.fams[f]] || 'm_imp';
  // a creature that does not stand paces its passage: along the longest straight way open from its place (both ways), d.pace m each way
  const paceOf = (i, j) => {
    const R = Math.round(d.pace / d.cell);
    let best = null;
    for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      let p = 0, q = 0;
      while (p < R && isFloor(i + a * (p + 1), j + b * (p + 1))) p++;
      while (q < R && isFloor(i - a * (q + 1), j - b * (q + 1))) q++;
      if (!best || p + q > best.n) best = { n: p + q, path: [[cx(i + a * p), cz(j + b * p)], [cx(i - a * q), cz(j - b * q)]] };
    }
    return best && best.n >= 2 ? best.path : null;
  };
  // (every other one by a fixed rule: the same on every machine)
  for (let k = 0, s = 0; k < P.mobs.length; k += 5, s++) {
    const [i, j, f, , flags] = P.mobs.slice(k, k + 5);
    if ((s * d.keep) % 1 >= d.keep - 1e-9 && d.keep < 1) continue;
    if (Math.hypot(cx(i) - d.ent.x, cz(j) - d.ent.z) < d.gate + 6) continue; // nobody at the door
    const stand = !!(flags & 4);
    camp([fam(f)], i, j, stand ? { stand: true } : { path: paceOf(i, j) });
  }
  // the patrols: their way through the halls (MID's cells), looped or there and back
  for (const p of P.pats) {
    const [f, , count, loop] = p, pts = [];
    for (let k = 4; k < p.length; k += 2) pts.push([cx(p[k]), cz(p[k + 1])]);
    // (MID's way goes cell by cell: every fourth point is enough)
    const path = pts.filter((q, k) => k % 4 === 0 || k === pts.length - 1);
    if (path.length < 2) continue;
    camp(Array(Math.min(count, 4)).fill(fam(f)), p[4], p[5], { path, loop: !!loop, patrol: true });
  }
  P.minis.forEach((m, k) => camp([d.minis[k % d.minis.length]], m[1], m[2], { respawn: d.respawnMini, leash: d.leash + 10, stand: true, warden: true }));
  camp([d.boss], P.fin[0], P.fin[1], { respawn: d.respawnBoss, leash: d.leash + 20, stand: true, boss: true });
  d.camps = n;
  if (!MON[d.boss]) throw new Error('no beast ' + d.boss);
}
