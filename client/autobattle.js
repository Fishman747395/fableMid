// The auto-battle on the page, every player's (its play: shared/autobattle.js, and its words: client/autobattle-words.js,
// fetched the first time it is turned on: the island's start does not carry them). B or the button «Автобой (B)» at the bottom left on a computer, «Автобой» in a phone's «Ещё» turns it on and off; while it
// plays, a line at the top says what it is at («Автобой: охота · 12:40 до переезда»), and what it cannot do, or has
// done, comes among the news. Any key or click of the game's, the phone's stick or a key's button takes the hero back
// at once (the auto-battle off, as MID's hand control): it is asked for her keys before the hand (client/input.js
// `bot`); the map, the bag, the journal, the sound, the camera, a pause and Esc's menu are not her hand on the hero
// (a pause: she has gone to another window; online the game plays on under it, and so does the auto-battle). A task pressed in the journal (client/journal.js) turns it on, on that task (MID's
// quest focus); pressed again, the usual auto-battle. It plays while the tab is open, the mouse captured or not; online
// its keys go to the room as anyone's. Off by default; never on the stream bot's page (?bot: client/autopilot.js).
// A farm zone painted on the map (client/map-zone.js) is handed to its play as it begins and whenever it changes: with
// one it only hunts there (shared/autobattle-zone.js). What it breaks into cubes by itself is the choice of the bag's
// window (client/salvage-choice.js: «разобрать всё ниже»), read every frame.
import { NO_INPUT } from '../shared/sim.js';
import { turnTo } from '../shared/hero.js';
import { CAM } from './camera.js';
import { isTouch } from './phone.js';
import { salvage } from './salvage-choice.js';

// the camera while it plays: no move of the mouse (or the camera's finger) for `hold` s, it comes round behind her as
// she goes faster than `from` m/s, at `rate` (a share of what is left a second)
const FOLLOW = { hold: 2, from: 1.5, rate: 1.2 };
const PH = isTouch();
// what it says before its play has come (the rest of its words come with it: client/autobattle-words.js)
const SAY = {
  on: PH ? 'Автобой включён: любая кнопка вернёт управление' : 'Автобой включён: любая клавиша или клик вернут управление (B — выключить)',
  off: 'Автобой выключен',
  hand: 'Управление у тебя: автобой выключен',
  dungeon: 'В подземелье автобой не ходит: только сама',
  world: 'В старом мире автобой не ходит: только сама',
  button: 'Автобой',
  coming: 'Автобой…',
};

export class AutoView {
  /**
   * @param {{sim:import('../shared/sim.js').Sim, net:import('./online.js').Online | null, input:import('./input.js').Input,
   *   cam:import('./camera.js').FollowCam, hud:{note:(text:string)=>void}, journal:import('./journal.js').JournalView,
   *   touch:import('./touch.js').Touch | null, farm?:import('./map-zone.js').MapZone | null}} g
   */
  constructor({ sim, net, input, cam, hud, journal, touch, farm = null }) {
    Object.assign(this, { sim, net, input, cam, hud, farm });
    if (farm) farm.onChange = stamps => this.bot && this.bot.setZone(stamps);
    this.on = false; // turned on (its play may still be on its way: `bot`)
    /** @type {import('../shared/autobattle.js').AutoBattle | null} */
    this.bot = null;
    /** @type {Promise<[typeof import('../shared/autobattle.js'), typeof import('./autobattle-words.js')]> | null} */
    this.coming = null;
    /** @type {typeof import('./autobattle-words.js') | null} its words of what it does (they come with its play) */
    this.words = null;
    this.heard = 0; // its notes worded so far
    this.still = 0; // s since the hand last turned the camera
    this.at = 0; // ms of the page's clock the camera was last asked at
    this.line = document.getElementById('auto');
    this.shown = '';
    input.bot = this; // (asked for her keys before the hand: client/input.js)
    addEventListener('keydown', e => e.code === 'KeyB' && !e.repeat && !e.ctrlKey && !e.altKey && (input.locked || this.on) && this.toggle());
    journal.onDo = f => this.press(f);
    journal.doing = () => (this.bot && this.bot.focus ? `${this.bot.focus.kind}:${this.bot.focus.id}` : '');
    this.button = touch ? touch.tap(SAY.button, 'auto', () => this.toggle(), false, touch.extra) : null; // (a phone: in «Ещё», a page's button, not a key)
    // (a computer: the button at the bottom left; never focused, so that Space or Enter later is a jump, not this button)
    const desk = touch ? null : document.getElementById('autoBtn');
    if (desk) desk.addEventListener('mousedown', e => e.preventDefault()), desk.addEventListener('click', () => this.toggle());
    this.desk = desk;
  }

  /** B, or the phone's «Автобой»: on, or off. */
  toggle() {
    if (this.on) this.off(SAY.off);
    else this.start();
  }
  /** A task pressed in the journal: it is done (turned on if off); pressed again, the usual auto-battle. @param {{kind:string, id:string}} f */
  async press(f) {
    if (!this.on && !(await this.start())) return;
    const why = this.bot && this.bot.press(/** @type {any} */ (f));
    if (why && this.words) this.hud.note(this.words.noteOf({ n: 0, kind: 'cant', task: `${f.kind}:${f.id}`, why }));
  }
  /** On: its play fetched the first time. False: not here (in a dungeon, or on the old world). */
  async start() {
    const h = this.sim.hero, W = this.sim.world;
    if (W.dunAt && W.dunAt(h.x, h.z)) return this.hud.note(SAY.dungeon), false;
    // (the old world, through a portal by Город Надежды: its play knows only the island's places and packs, W.packs)
    if (!W.island) return this.hud.note(SAY.world), false;
    this.on = true;
    this.hud.note(SAY.on);
    let play;
    try {
      play = await (this.coming ||= Promise.all([import('../shared/autobattle.js'), import('./autobattle-words.js')]));
    } catch (err) {
      // (its code did not come: the network; off, and asked for again the next time)
      this.coming = null;
      if (this.on) this.off(SAY.off);
      console.error('autobattle', err);
      return false;
    }
    const [{ AutoBattle }, words] = play;
    this.words = words;
    if (!this.on) return false; // (taken back while it came)
    this.bot = new AutoBattle(this.sim);
    if (this.farm) this.bot.setZone(this.farm.stamps);
    this.net?.link.setAuto(true); // (online: the room plays her while this page cannot: a hidden tab, the page gone)
    this.heard = 0;
    window.REC?.note('автобой', 'включён');
    return true;
  }
  /** Off, with a word on the screen. @param {string} say */
  off(say) {
    this.on = false;
    this.bot = null;
    this.net?.link.setAuto(false);
    this.hud.note(say);
    window.REC?.note('автобой', 'выключен');
  }

  /**
   * Her keys for a step while it plays (client/input.js take asks this first); null: the hand plays. A key, a click,
   * the stick of hers: the hero is hers again at once (the key she pressed does its own). A pause is not her hand: the
   * mouse let go as she goes to another window (to write, to watch) pauses the page, and it plays on (the owner: it
   * went off at each pause, B began a new plan, and she ran past the wolves three times); B takes it off.
   * @param {import('./input.js').Input} input @returns {import('../shared/sim.js').Input | null}
   */
  keys(input) {
    if (!this.on || !this.bot) return null;
    if (input.pressed.size || input.held.size || input.stick) return this.off(SAY.hand), null;
    const L = this.net && this.net.link;
    if (L && (!L.id || L.why)) return { ...NO_INPUT, aim: this.cam.yaw }; // (online: none until she is in the room)
    return this.bot.take();
  }

  /**
   * The camera while it plays (client/input.js look: the mouse's move of the frame, px): the hand's move, else after a
   * while behind her as she goes (at the wheel it comes behind the car by itself). @param {{x:number, y:number}} d
   */
  turn(d) {
    const h = this.sim.hero, now = performance.now(), dt = Math.min(0.1, Math.max(0, (now - (this.at || now)) / 1000));
    this.at = now;
    this.still = d.x || d.y ? 0 : this.still + dt;
    if (!this.on || h.inCar || h.dead || this.still < FOLLOW.hold || Math.hypot(h.vx, h.vz) < FOLLOW.from) return;
    d.x -= (turnTo(this.cam.yaw, Math.atan2(h.vx, h.vz)) * (1 - Math.exp(-FOLLOW.rate * dt))) / CAM.sens;
  }

  /** Once a frame: its line, its news, its buttons. */
  update() {
    const L = this.net && this.net.link;
    if (L && L.handed) (L.handed = false), this.on || this.start(); // (the room played her while her page was gone: it goes on here)
    const b = this.bot, words = this.words, text = this.on ? (b && words ? words.lineOf(b.status()) : SAY.coming) : '';
    if (text !== this.shown) (this.shown = text), (this.line.textContent = text), (this.line.hidden = !text);
    this.button?.classList.toggle('on', this.on);
    this.desk?.classList.toggle('on', this.on);
    if (!b || !words) return;
    b.salvage = salvage.auto ? salvage.under : 0; // (the colour under which its hand breaks things into cubes: the bag's window's choice)
    for (const o of b.notes) {
      if (o.n <= this.heard) continue;
      this.heard = o.n;
      const say = words.noteOf(o);
      if (say) this.hud.note(say), window.REC?.note('автобой', say);
      if (o.kind === 'dungeon') this.off(SAY.dungeon);
    }
  }
}
