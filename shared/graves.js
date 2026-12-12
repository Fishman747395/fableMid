// What rises in the cemetery by Город Надежды (config/infra.js GRAVES; the place: shared/infra-hope.js, the site
// `cemetery` of W.infra): by day it is empty; in the hours of the night, when she comes near, a few of the dead stand
// up among the graves, and what is left of them at dawn (or when she has gone far) lies down again.
// They are loose creatures (monsters.js add, as a road's happening's), of her level in their tier's band, and only if
// her level has opened their tier (progress.js sees): for a younger heroine nothing rises at all.
//   on     it happens (the game alone: the page sets it, as the road's happenings; online the creatures are the room's)
//   up     the risen, while any stands; wait: s before the next rising
// The hour is the step's (daytime.js hourAt; a map whose sky stands still: W.hour). No luck at all: where each
// stands up is its place among the graves. No clock, no Math.random.
import { GRAVES as G } from './config/infra.js';
import { TICK } from './config/core.js';
import { SPECIES } from './config/bestiary.js';
import { hourAt } from './daytime.js';
import { sees, levelIn } from './progress.js';
import { isFree } from './map.js';

const STEP = Math.round(1 / TICK); // (a look a second)

export class Graves {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    this.on = false;
    const I = sim.world.infra, at = I ? I.sites.find(s => s.kind === 'cemetery') : null;
    /** The cemetery, or null: a map with none. */
    this.at = at ? { x: at.x, z: at.z, y: at.y } : null;
    /** Where the dead stand up: by the graves, in turn. @type {{x:number, z:number}[]} */
    this.spots = at ? I.things.filter(t => t.site === at.n && /^grave/.test(t.part)).map(t => ({ x: t.x + Math.sin(t.yaw) * 1.3, z: t.z + Math.cos(t.yaw) * 1.3 })) : [];
    /** @type {import('./monsters.js').Mon[]} */
    this.up = [];
    this.wait = 0;
    this.n = 0; // how many have risen in all (the next one's place among the graves)
  }

  /** Is it night at this step? */
  night() {
    const W = this.sim.world, h = W.hour !== undefined ? W.hour : hourAt(this.sim.tick);
    return h >= G.night[0] || h < G.night[1];
  }

  /** One step: once a second a look. */
  step() {
    const sim = this.sim, at = this.at;
    if (!this.on || !at || sim.tick % STEP) return;
    const h = sim.hero, d = Math.hypot(h.x - at.x, h.z - at.z), night = this.night();
    if (this.up.length) {
      this.up = this.up.filter(m => !m.dead && !m.gone);
      if (!night || d > G.far) {
        for (const m of this.up) m.gone = true; // (dawn, or nobody by: they lie down)
        this.up = [];
      }
      if (!this.up.length) this.wait = G.every;
      return;
    }
    if (this.wait > 0) return void (this.wait -= 1);
    const kind = G.kind, tier = SPECIES[kind].tier;
    if (!night || h.dead || d > G.near || !this.spots.length || !sees(sim, tier)) return;
    for (let k = 0, tried = 0; k < G.n && tried < this.spots.length; tried++) {
      const p = this.spots[this.n++ % this.spots.length];
      if (!isFree(sim.world, p.x, p.z, SPECIES[kind].r, at.y) || Math.hypot(p.x - h.x, p.z - h.z) < 6) continue; // (not at her feet)
      this.up.push(sim.monsters.add(kind, p.x, p.z, { home: { x: p.x, z: p.z }, lv: sim.levels ? levelIn(tier, h.lvl) : undefined }));
      k++;
    }
    if (this.up.length) sim.tell('graves', { x: at.x, z: at.z });
  }
}
