// Collisions with the solid things of the world. Two sources:
//  * a sparse grid of fixed boxes (buildings, houses, posts, wrecks, standing stones), filled once;
//  * vegetation (tree trunks, rocks), made on demand per 64 m cell by the world generator, so an 8x8 km map does not
//    have to hold every tree in memory.
// A box with `small` set (a post, a trunk) stops bodies but not spells.
// A box with `top` (the world height of its top) is low: tires, wrecks, rocks. Something higher than its top passes
// over it, and a hero can stand on it. A box without `top` is a wall of any height (houses, trees).
// A box with `base` (the world height of its foot) hangs: a floor of a house's upper storey, a wall or a rail that
// stands on it, a stair's step up there (shared/villas.js). A body whose head is under its foot walks under it; a
// point lower than its foot is not in it. One asked with no height at all (where may a tree stand? does a spell's
// way meet a wall?) does not meet a hanging box: it is asked what stands on the ground.

const HEAD = 1.3; // m over what a body steps onto (`over`: its feet and a step) to its head: a box whose foot is higher hangs over it

/**
 * Rectangles of a plan's cells that pass `on` (rock to wall in: a dungeon's, the mine's), as few as rows allow: a run
 * along a row, grown down while the same run (its cells `same` as the first row's, by their places j * sw + i) goes on
 * in the next rows; each given to `put(i0, i1, j0, j1)` (cells, both ends in), in the order they close.
 * @param {number} w @param {number} h @param {(i:number, j:number) => boolean} on
 * @param {(a:number, b:number) => boolean} same @param {(i0:number, i1:number, j0:number, j1:number) => void} put @param {number} [sw]
 */
export function rects(w, h, on, same, put, sw = w) {
  const open = new Map(); // "i0,i1" → the rectangle still growing down
  for (let j = 0; j <= h; j++) {
    const now = new Set();
    if (j < h)
      for (let i = 0; i < w; i++) {
        if (!on(i, j)) continue;
        let k = i;
        while (k + 1 < w && on(k + 1, j) && same(j * sw + i, j * sw + k + 1)) k++;
        now.add(i + ',' + k);
        i = k;
      }
    for (const [key, r] of open)
      if (!now.has(key) || !same(r.j0 * sw + r.i0, j * sw + r.i0)) {
        put(r.i0, r.i1, r.j0, r.j1);
        open.delete(key);
      }
    for (const key of now) {
      if (open.has(key)) open.get(key).j1 = j;
      else {
        const [i0, i1] = key.split(',').map(Number);
        open.set(key, { i0, i1, j0: j, j1: j });
      }
    }
  }
}

export class SparseGrid {
  constructor(cell = 16) {
    this.cell = cell;
    this.map = new Map();
    this.boxes = [];
    this.stamp = new Uint32Array(0);
    this.q = 0;
  }
  key(ix, iz) {
    return ix * 100003 + iz;
  }
  add(b) {
    const i = this.boxes.push(b) - 1, c = this.cell;
    for (let ix = Math.floor(b.minX / c); ix <= Math.floor(b.maxX / c); ix++)
      for (let iz = Math.floor(b.minZ / c); iz <= Math.floor(b.maxZ / c); iz++) {
        const k = this.key(ix, iz);
        let l = this.map.get(k);
        if (!l) this.map.set(k, (l = []));
        l.push(i);
      }
    return b;
  }
  near(minX, minZ, maxX, maxZ, fn) {
    if (this.stamp.length !== this.boxes.length) this.stamp = new Uint32Array(this.boxes.length);
    const q = ++this.q, c = this.cell;
    for (let ix = Math.floor(minX / c); ix <= Math.floor(maxX / c); ix++)
      for (let iz = Math.floor(minZ / c); iz <= Math.floor(maxZ / c); iz++) {
        const l = this.map.get(this.key(ix, iz));
        if (!l) continue;
        for (const i of l) {
          if (this.stamp[i] === q) continue;
          this.stamp[i] = q;
          if (fn(this.boxes[i]) === true) return true;
        }
      }
    return false;
  }
}

export class Collision {
  // veg: { cell, get(ix, iz) -> { boxes } }
  constructor(grid, veg) {
    this.grid = grid;
    this.veg = veg;
  }
  // fn(box) for every solid box that may touch the rectangle; fn returning true stops the walk
  near(minX, minZ, maxX, maxZ, fn) {
    if (this.grid.near(minX, minZ, maxX, maxZ, fn)) return true;
    const C = this.veg.cell, pad = 2;
    for (let ix = Math.floor((minX - pad) / C); ix <= Math.floor((maxX + pad) / C); ix++)
      for (let iz = Math.floor((minZ - pad) / C); iz <= Math.floor((maxZ + pad) / C); iz++)
        for (const b of this.veg.get(ix, iz).boxes) {
          if (b.maxX < minX || b.minX > maxX || b.maxZ < minZ || b.minZ > maxZ) continue;
          if (fn(b) === true) return true;
        }
    return false;
  }
  // pushes a circle (p.x, p.z, radius r) out of every box; returns the push normal of the last box hit, or null.
  // over: a body whose feet can reach this height steps over (or onto) the low boxes under it
  // skipSmall: a trunk, a post, a lamp (small, no top given — for one walking it is as high as the sky) does not stop one
  // flying above the trees (a car in the air); under: the body is under the land (shared/under.js), where only what was
  // dug has a foot of its own (the walls of a passage, its ceiling, a stair's side): a house or a tree over it stands on
  // the land over its head, its box going down to nowhere
  resolve(p, r, over = -Infinity, skipSmall = false, under = false) {
    let hit = null;
    this.near(p.x - r, p.z - r, p.x + r, p.z + r, c => {
      if (under && c.base === undefined) return;
      if (c.top !== undefined && c.top <= over) return;
      if (c.base !== undefined && !(c.base < over + HEAD - 0.05)) return; // (its foot over the body's head, or just on it: a jump under a ceiling; no height given: not met)
      if (skipSmall && c.small && c.top === undefined) return;
      const nx = Math.max(c.minX, Math.min(p.x, c.maxX)), nz = Math.max(c.minZ, Math.min(p.z, c.maxZ));
      const dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) return;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        p.x += (dx / d) * (r - d);
        p.z += (dz / d) * (r - d);
        hit = { x: dx / d, z: dz / d };
      } else {
        const o = [p.x - c.minX, c.maxX - p.x, p.z - c.minZ, c.maxZ - p.z], m = Math.min(...o);
        if (m === o[0]) { p.x = c.minX - r; hit = { x: -1, z: 0 }; }
        else if (m === o[1]) { p.x = c.maxX + r; hit = { x: 1, z: 0 }; }
        else if (m === o[2]) { p.z = c.minZ - r; hit = { x: 0, z: -1 }; }
        else { p.z = c.maxZ + r; hit = { x: 0, z: 1 }; }
      }
    });
    return hit;
  }
  // is the point inside a box? big: only boxes that stop spells (skips posts and trunks); y: a point this high passes over low boxes
  blocked(x, z, big = false, y = -Infinity, under = false) {
    return this.near(x, z, x, z, c => !(under && c.base === undefined) && !(big && c.small) && !(c.top !== undefined && c.top <= y) && !(c.base !== undefined && !(c.base <= y)) && x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ);
  }
  /** The lowest foot of a hanging box over a point at height y, at least `gap` m over it (a ceiling); Infinity: the sky. */
  roof(x, z, y, gap = 1) {
    let r = Infinity;
    this.grid.near(x, z, x, z, c => {
      if (c.base !== undefined && c.base >= y + gap && c.base < r && x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) r = c.base;
    });
    return r;
  }
  // how far a ray from (x,z) along the unit (dx,dz) goes before it meets a wall (at most max)
  // y: the ray's height: a box of a house with storeys (`storey`: shared/villas.js) is met only between its foot and
  // its top; every other box as ever, whatever the height (a spell does not fly over a rock)
  ray(x, z, dx, dz, max, big = true, y = -Infinity) {
    const hit = (px, pz) => this.near(px, pz, px, pz, c => !(big && c.small) && !(c.storey && y > -Infinity && ((c.top !== undefined && c.top <= y) || (c.base !== undefined && c.base > y))) &&
      !(c.base !== undefined && y === -Infinity) && px > c.minX && px < c.maxX && pz > c.minZ && pz < c.maxZ);
    for (let s = 0.5; s <= max; s += 0.5) if (hit(x + dx * s, z + dz * s)) return s;
    return max;
  }
  // the highest top of a low box under the point that is not higher than `reach` (else `base`, the ground)
  floor(x, z, reach, base) {
    let f = base;
    this.near(x, z, x, z, c => {
      if (c.top !== undefined && c.top > f && c.top <= reach && x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) f = c.top;
    });
    return f;
  }
}
