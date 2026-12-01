// The bot of the stream on the server (the page's ?bot: client/autopilot.js plays it): who it is, and what the room
// does for it. The room knows it by its record (server/players.js recordOf: a hash of its browser's key, worked out
// here from the key its page sent, never taken from what a page says), listed in the server's own environment
// (BOT_IDS: serve.js botIds; the owner's deploy/gtamidfable.env, sent to the server as ADMIN_WALLET is). A record is
// no secret that lets one play as the bot: it is a hash, and only the key behind it comes in as that player.
// What is the bot's own: its name (AUTOPILOT.name: a «бот» mark over its head, honest to the others), its PvP always
// on (players may fight it), and a cap on its falls: BOT_GUARD.deaths in any BOT_GUARD.window s, after which it takes
// no blow (life.js hurtHero: `aegis`, s it lasts, the room's word, sent with its hero) until the oldest of those
// falls is old enough. Its falls are counted by the server's clock, kept here (not in its game, not on the disk): a
// restart of the server forgets them.
import { AUTOPILOT, BOT_GUARD } from '../shared/config/autopilot.js';
import { pvpOf } from '../shared/rivals.js';

export class BotGuard {
  /**
   * @param {Iterable<string>} [ids]  the bots' records (server/players.js recordOf)
   * @param {() => number} [now]  the server's clock, ms (a test gives its own)
   */
  constructor(ids = [], now = () => Date.now()) {
    this.ids = new Set(ids);
    this.now = now;
    /** Each bot's falls: its record → the ms of each within the window, the oldest first. @type {Map<string, number[]>} */
    this.falls = new Map();
  }

  /** Is the player of this record a bot? @param {string | null} record */
  is(record) {
    return !!record && this.ids.has(record);
  }

  /** Its name in the room: the bot's, or a player's by her number. @param {boolean} bot @param {number} id */
  name(bot, id) {
    return bot ? AUTOPILOT.name : `Игрок ${id}`;
  }

  /** Before each step of its game: its PvP is on, whatever its keys say. @param {{bot:boolean, sim:import('../shared/sim.js').Sim}} p */
  before(p) {
    if (!p.bot) return;
    const P = pvpOf(p.sim);
    if (P) (P.on = true), (P.off = 0);
  }

  /**
   * After each step of the room: a new fall of the bot is counted, and its shield set for the next step (s left of it,
   * whole: it changes once a second on the wire). @param {{bot:boolean, record:string | null, down:boolean, sim:import('../shared/sim.js').Sim}} p
   */
  after(p) {
    if (!p.bot || !p.record) return;
    const h = p.sim.hero, now = this.now(), W = BOT_GUARD.window * 1000;
    const falls = (this.falls.get(p.record) || []).filter(t => now - t < W);
    if (h.dead > 0 && !p.down) falls.push(now);
    p.down = h.dead > 0;
    this.falls.set(p.record, falls);
    h.aegis = falls.length >= BOT_GUARD.deaths ? Math.max(1, Math.ceil((falls[falls.length - BOT_GUARD.deaths] + W - now) / 1000)) : 0;
  }
}
