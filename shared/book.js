// The bestiary: of every kind of creature, how many she has seen, felled and tamed. Kept between visits (save.js);
// the page shows it in her bag's third tab (client/inventory.js). A creature is seen once, when it first comes within
// DROPS.sight m of her (the mark is on the creature: a new one of the kind is seen anew); felled and tamed are
// counted where a kill is shared out (loot.js drop).
import { DROPS, SPECIES } from './config/bestiary.js';

export class Book {
  /** @param {import('./sim.js').Sim} sim */
  constructor(sim) {
    this.sim = sim;
    /** A kind → [seen, felled, tamed] (a kind she has never met is not there). @type {Record<string, [number, number, number]>} */
    this.kinds = {};
  }

  // the line of a kind, made when it is first needed
  row(kind) {
    return this.kinds[kind] || (this.kinds[kind] = [0, 0, 0]);
  }

  /** One step: the creatures that have come near her for the first time are seen. */
  step() {
    const h = this.sim.hero, far = DROPS.sight * DROPS.sight;
    for (const m of this.sim.monsters.near) {
      if (m.seen || m.shared || m.dead || m.gone || m.dummy || !Object.hasOwn(SPECIES, m.kind)) continue; // (online the room's creatures and the players are bodies here: not counted; nor a dummy of the drill line: no creature met)
      const dx = m.x - h.x, dz = m.z - h.z;
      if (dx * dx + dz * dz > far) continue;
      m.seen = true;
      this.row(m.kind)[0]++;
    }
  }

  /** A creature fell to her or to her pet (one struck down from afar is seen too). @param {import('./monsters.js').Mon} m */
  fell(m) {
    const row = this.row(m.kind);
    if (!m.seen) (m.seen = true), row[0]++;
    row[1]++;
  }

  /** A creature she had marked rose as her pet. @param {{kind:string}} m */
  tamed(m) {
    this.row(m.kind)[2]++;
  }
}
