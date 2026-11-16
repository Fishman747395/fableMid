// The creatures she has felled since the page was opened (her pet's kills are hers), a small count on the screen that
// swells a moment when it grows. It reads the blows the Sim has noted (sim.monsters.hits: online, those of hers the
// server dealt); it keeps nothing between visits.
const POP = { time: 0.35, k: 0.7 }; // s the count stays swollen after a kill; how much bigger it is at first

export class Kills {
  /** @param {HTMLElement | null} el  the count's line (index.html #kills: its <b> is the number) @param {import('../shared/sim.js').Sim} sim */
  constructor(el, sim) {
    this.el = el;
    this.num = el && el.querySelector('b');
    this.n = 0;
    this.seen = sim.monsters.struck;
    this.pop = 0;
  }

  /** @param {import('../shared/sim.js').Sim} sim @param {number} dt  s of the frame */
  update(sim, dt) {
    const M = sim.monsters;
    for (const b of M.hits) if (b.n > this.seen && b.fell && (b.by === 'hero' || b.by === 'pet')) (this.n++, (this.pop = POP.time));
    this.seen = M.struck;
    this.pop = Math.max(0, this.pop - dt);
    if (!this.el || !this.num) return;
    this.el.hidden = this.n === 0;
    const text = String(this.n), swell = `scale(${(1 + (this.pop / POP.time) * POP.k).toFixed(3)})`;
    if (this.num.textContent !== text) this.num.textContent = text;
    if (this.num.style.transform !== swell) this.num.style.transform = swell;
  }
}
