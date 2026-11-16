// Her level on the screen: her rank (D..S, in the colours of the tiers), her level, the bar of her experience towards
// the next and what the last kills gave (+N); online, what her progress is kept by (the start screen). It reads the
// Sim (shared/progress.js) and decides nothing.
// The developer's keys for her level (PageUp, PageDown; with Shift by DEV_LEVEL.jump), so that the high tiers can be
// shown: in the game alone the Sim's own setLevel (as the developer's other doors: game.develop); online a word to the
// server, which takes it only from the developer's session (server/room.js levelTo).
import { MAX_LEVEL, DEV_LEVEL } from '../shared/config/progress.js';
import { TIERS, LOOT } from '../shared/config/bestiary.js';
import { need, rankOf, setLevel } from '../shared/progress.js';
import { isDeveloper, session } from './dev.js';

const GAIN = 2.5; // s the experience of the last kills stays by the bar
// what her progress online is kept by (protocol.js 'hi'), as the start screen says it
const KEPT = { wallet: 'Онлайн-прогресс хранится за кошельком', browser: 'Онлайн-прогресс хранится за этим браузером: войди кошельком, чтобы не потерять его' };
const $ = id => document.getElementById(id);
const rankColor = rank => LOOT.colors[TIERS.indexOf(rank) + 1]; // (a rank wears the colour of the tier of its letter)

export class ProgressHud {
  /**
   * @param {import('../shared/sim.js').Sim} sim @param {import('./online.js').Online | null} net  the game online, or null
   * @param {{locked:boolean}} input  (the developer's keys count only while she plays)
   */
  constructor(sim, net, input) {
    this.sim = sim;
    this.net = net;
    this.input = input;
    this.el = { rank: $('lvlRank'), text: $('lvlText'), fill: $('xpFill'), xp: $('xpText'), gain: $('xpGain'), keep: $('keep') };
    this.shown = new Map(); // element → what it shows now (the page is touched only when it changes)
    this.seen = sim.told; // the number of the last event looked at
    this.gain = 0; // the experience of the last kills, shown by the bar
    this.left = 0; // s it stays
    this.dev = false;
    isDeveloper().then(yes => (this.dev = yes));
    addEventListener('keydown', e => this.key(e));
  }

  show(el, text) {
    if (!el || this.shown.get(el) === text) return;
    this.shown.set(el, text);
    el.hidden = text === '';
    if (text !== '') el.textContent = text;
  }

  // the developer's keys: a level up or down (Shift: DEV_LEVEL.jump of them)
  key(e) {
    const step = e.code === 'PageUp' ? 1 : e.code === 'PageDown' ? -1 : 0;
    if (!step || !this.dev || !this.input.locked) return;
    e.preventDefault();
    const by = step * (e.shiftKey ? DEV_LEVEL.jump : 1);
    // (online by how many: keys pressed faster than the server's word comes back each count)
    if (this.net) this.net.link.say({ t: 'lv', by, sid: session() });
    else setLevel(this.sim, Math.max(1, Math.min(MAX_LEVEL, this.sim.hero.lvl + by)));
  }

  /** Once a frame. @param {number} dt */
  update(dt) {
    const sim = this.sim, h = sim.hero, el = this.el, rank = rankOf(h.lvl), next = need(h.lvl);
    for (const e of sim.events) if (e.n > this.seen && e.kind === 'xp') (this.gain += e.xp), (this.left = GAIN);
    this.seen = sim.told;
    if ((this.left -= dt) <= 0) this.gain = 0;
    this.show(el.rank, rank);
    if (el.rank && this.shown.get('color') !== rank) this.shown.set('color', rank), (el.rank.style.color = el.rank.style.borderColor = rankColor(rank));
    this.show(el.text, `Ур. ${h.lvl}`);
    this.show(el.xp, h.lvl >= MAX_LEVEL ? 'макс.' : `${Math.floor(h.xp)} / ${next}`);
    const w = (h.lvl >= MAX_LEVEL ? 100 : Math.max(0, Math.min(1, h.xp / next)) * 100).toFixed(1) + '%';
    if (el.fill && this.shown.get(el.fill) !== w) this.shown.set(el.fill, w), (el.fill.style.width = w);
    this.show(el.gain, this.gain > 0 ? `+${this.gain} опыта` : '');
    this.show(el.keep, this.net ? KEPT[this.net.link.kept] || '' : '');
  }
}
