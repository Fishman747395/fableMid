// The farm zone: the places of a map the player painted for her auto-battle on the map of the world (the brush and
// the eraser: client/map-zone.js; what the auto-battle does with it: shared/autobattle-zone.js). It is a list of the
// brush's stamps, rounds {x, z, r} in the world's metres: the page keeps it (a preference of this browser, a map
// each), the auto-battle is handed it as it is. Plain numbers: no luck, no clock, nothing of the page.
import { AUTOBATTLE } from './config/autobattle.js';

const K = AUTOBATTLE.zone;
const CELL = 64; // m: a square of the index of a zone's rounds (a place asks only the rounds that reach its square)
const PAD = 8; // m: a round is in the index this much wider than it is (`has` with `more` up to this)

/** @typedef {{x:number, z:number, r:number}} Stamp  a round of the brush: its middle and its radius, m */

const whole = v => Math.round(v);
const radius = r => Math.min(K.r[1], Math.max(K.r[0], whole(r)));

/**
 * The brush laid at a place: a stamp more, unless a round as big already lies there (the list stays short), or the
 * map has its `most`. @param {Stamp[]} list @returns {boolean} laid
 */
export function stamp(list, x, z, r) {
  r = radius(r);
  if (list.length >= K.most) return false;
  for (const c of list) if (c.r >= r * K.cover && Math.hypot(c.x - x, c.z - z) < K.thin * c.r) return false;
  list.push({ x: whole(x), z: whole(z), r });
  return true;
}

/** The eraser at a place: the rounds it reaches into are rubbed out. @param {Stamp[]} list @returns {number} how many */
export function erase(list, x, z, r) {
  const n = list.length;
  for (let i = n - 1; i >= 0; i--) if (Math.hypot(list[i].x - x, list[i].z - z) < r + list[i].r * K.rub) list.splice(i, 1);
  return n - list.length;
}

/** A zone as it is kept: [[x, z, r], ...]. @param {Stamp[]} list */
export const packZone = list => list.map(c => [c.x, c.z, c.r]);

/**
 * A zone read from what was kept (anything may be there: a broken record gives no zone, never an error): only whole
 * rounds of finite numbers, `most` at most. @returns {Stamp[]}
 */
export function readZone(v) {
  if (!Array.isArray(v)) return [];
  const out = [];
  for (const c of v) {
    if (out.length >= K.most) break;
    if (Array.isArray(c) && c.length === 3 && c.every(n => typeof n === 'number' && Number.isFinite(n)) && c[2] > 0) out.push({ x: whole(c[0]), z: whole(c[1]), r: radius(c[2]) });
  }
  return out;
}

/** A zone to ask: is a place in it, which patch of it (rounds that overlap are one patch), the round nearest a place. */
export class Zone {
  /** @param {Stamp[]} stamps */
  constructor(stamps) {
    /** @type {Stamp[]} */
    this.c = stamps.map(c => ({ x: c.x, z: c.z, r: c.r }));
    const n = this.c.length, up = this.c.map((_, i) => i), top = i => (up[i] === i ? i : (up[i] = top(up[i])));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (Math.hypot(this.c[i].x - this.c[j].x, this.c[i].z - this.c[j].z) < this.c[i].r + this.c[j].r - K.join) up[top(i)] = top(j);
    const ids = new Map();
    /** The patch each round is of (0, 1, ...). @type {number[]} */
    this.patch = this.c.map((_, i) => ids.get(top(i)) ?? (ids.set(top(i), ids.size), ids.size - 1));
    this.patches = ids.size;
    /** @type {Map<number, number[]>} a square's key → the rounds that reach it */
    this.at = new Map();
    this.c.forEach((c, i) => {
      const R = c.r + PAD;
      for (let a = Math.floor((c.x - R) / CELL); a <= Math.floor((c.x + R) / CELL); a++) for (let b = Math.floor((c.z - R) / CELL); b <= Math.floor((c.z + R) / CELL); b++) this.at.get(a * 100003 + b)?.push(i) ?? this.at.set(a * 100003 + b, [i]);
    });
  }
  // the number of the first round a place is in (`more` m round it: under 0, that deep inside), or -1
  find(x, z, more = 0) {
    const list = this.at.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL));
    if (list) for (const i of list) if (Math.hypot(this.c[i].x - x, this.c[i].z - z) < this.c[i].r + more) return i;
    return -1;
  }
  /** Is a place in the zone? more: m round it (PAD at most); under 0: that deep inside a round. */
  has(x, z, more = 0) {
    return this.find(x, z, more) >= 0;
  }
  /** The patch a place is in, or -1. */
  patchAt(x, z) {
    const i = this.find(x, z);
    return i < 0 ? -1 : this.patch[i];
  }
  /** The rounds (of one patch, if given) by how near their edge is to a place, the nearest first. @returns {Stamp[]} */
  near(x, z, patch = -1) {
    const d = c => Math.hypot(c.x - x, c.z - z) - c.r;
    return this.c.filter((_, i) => patch < 0 || this.patch[i] === patch).sort((a, b) => d(a) - d(b));
  }
}
