// What came out of a chest she opened, as a list on the right of the screen: the chest's rarity, then each thing by
// its name in its colour, each line for a few seconds (the newest at the bottom). It reads the Sim's word of an
// opening (shared/chests.js give: the event `chest`); it decides nothing and keeps nothing between visits.
// A line's seconds are the game's own (its steps), not the frames': a list that came while the page drew nothing (a
// tab not looked at) has gone by the time she looks again, not minutes later.
import { LOOT } from '../shared/config/bestiary.js';
import { CHESTS } from '../shared/config/chests.js';
import { ENCHANT } from '../shared/config/enchant.js';
import { TICK } from '../shared/config/core.js';

const FEED = { lines: 9, each: 6, gap: 0.12 }; // lines at most; s a line stays; s between two lines of one chest coming
const XP = '#ffd76a';
/** A chest's name by its rarity 0..3. */
export const CHEST_NAMES = ['Обычный сундук', 'Необычный сундук', 'Редкий сундук', 'Эпический сундук'];
/** A rarity's colour (a thing's of the same rank: LOOT.colors). */
export const chestColor = rare => LOOT.colors[CHESTS.paint[rare]];
/** One thing of a chest in words, and its colour. @param {import('../shared/chests.js').Got} g @returns {{text:string, color:string}} */
export function gotLine(g) {
  if (g.what === 'xp') return { text: `Опыт +${g.v}`, color: XP };
  if (g.what === 'cube') return { text: `Куб заточки · ${ENCHANT.colors[g.tier]}`, color: LOOT.colors[g.tier] };
  if (g.what === 'card') return { text: `Карта приручения: ${g.name}`, color: LOOT.colors[g.tier] };
  return { text: `${g.name} · ${LOOT.tiers[g.tier]}`, color: LOOT.colors[g.tier] };
}

export class ChestFeed {
  /** @param {HTMLElement | null} el  the list (index.html #loot) @param {import('../shared/sim.js').Sim} sim */
  constructor(el, sim) {
    this.el = el;
    this.seen = sim.told;
    this.tick = sim.tick; // the game's step the lines were last aged at
    /** The lines shown and to come. @type {{text:string, color:string, head:boolean, wait:number, left:number, row:HTMLElement | null}[]} */
    this.lines = [];
  }

  /** @param {import('../shared/sim.js').Sim} sim */
  update(sim) {
    const dt = Math.max(0, sim.tick - this.tick) * TICK; // (online her game is stepped back and on again: never less than nothing)
    this.tick = sim.tick;
    for (const e of sim.events) {
      if (e.n <= this.seen || e.kind !== 'chest') continue;
      const lines = [{ text: CHEST_NAMES[e.rare], color: chestColor(e.rare), head: true }, ...e.got.map(g => ({ ...gotLine(g), head: false }))];
      const after = Math.max(0, ...this.lines.map(l => l.wait + FEED.gap)); // (after the lines still to come: two chests' lines are not mixed)
      lines.forEach((l, i) => this.lines.push({ ...l, wait: after + i * FEED.gap, left: FEED.each, row: null }));
      window.REC?.note('сундук', lines.map(l => l.text).join(' · ')); // (the F8 log: client/rec.js)
    }
    this.seen = sim.told;
    if (!this.lines.length || !this.el) return;
    for (const l of this.lines) l.wait > 0 ? (l.wait -= dt) : (l.left -= dt);
    const shown = this.lines.filter(l => l.wait <= 0 && l.left > 0).slice(-FEED.lines);
    for (const l of this.lines) if (l.row && !shown.includes(l)) (l.row.remove(), (l.row = null));
    this.lines = this.lines.filter(l => l.left > 0);
    for (const l of shown) {
      if (!l.row) {
        l.row = document.createElement('div');
        l.row.textContent = l.text;
        l.row.style.color = l.color;
        if (l.head) l.row.className = 'head';
        this.el.append(l.row);
      }
      const see = l.left < 1 ? '0' : '1'; // (its last second it goes out: the style sheet eases it)
      if (l.row.style.opacity !== see) l.row.style.opacity = see;
    }
  }
}
