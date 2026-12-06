// The keys and the mouse, turned into what the Sim is asked for in one step.
// Two kinds of keys: held ones (W: walk while it is down) and pressed ones (F: once a press). A press is remembered
// until a step takes it, so it is never lost on a frame that ran no step, and never used twice.
import { CLASSES } from '../shared/config/classes.js';
import { MouseTrace } from './mouse-trace.js';

const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyE', 'KeyQ', 'KeyR', 'KeyT', 'KeyC', 'KeyM', 'KeyP', 'KeyI', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Tab', 'Space', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight']);
// The keys of a class's spells, in the order of its list (config/classes.js CLASSES): which spell a key casts is the
// class's own matter, the page only knows the key's place.
export const SPELL_KEYS = ['Mouse2', 'KeyE', 'KeyR', 'Digit1', 'Digit2', 'Digit3', 'Digit4'];
// An order to the pet is the right button, or Ctrl + the left one. With Ctrl held the browser takes the keys for
// its own (Ctrl+S saves the page, Ctrl+D bookmarks it): while the game is played every key with Ctrl is kept from
// it. Ctrl+W (close the tab) no page can keep, and the page does not ask the browser to: the tab closes at once (the
// game alone is written as the page hides, client/save.js; online her level is the server's).

// The mouse's false moves. With the mouse captured, Chrome on Windows now and then reports a move that never was: one
// huge one right after the capture, or, in the middle of a turn, one many times the moves round it. Taken as they
// come, the camera jerks aside. afterLock: ms after the capture in which nothing counts; huge: px, a move this long
// is never a hand; spike, times, window: in the middle of a turn (two moves or more in the last `window` ms) a move
// over `spike` px and over `times` × the average of those (+ still px) is a glitch
// back: ms the page waits for the browser to give the mouse back when the map shuts (no answer: the game stands)
export const MOUSE = { afterLock: 150, huge: 350, spike: 120, times: 6, still: 8, window: 80, back: 1000 };

/**
 * Tells a hand's moves from the browser's false ones (the page counts only what `real()` lets through).
 * With the mouse's RAW moves (captureMouse) there are no false ones, and nothing is held back: raw moves of a quick
 * hand are hundreds of counts in one frame, and a filter made for the usual capture took the first frames of every
 * flick for a glitch (the F8 log of 13 Nov: eleven «jumps» dropped in seven seconds of driving, each a real move).
 */
export class MouseFilter {
  constructor() {
    this.recent = []; // the last moves: [when, how long]
    this.lockedAt = -Infinity; // ms: when the mouse was captured
    this.raw = false; // the mouse was taken with its raw moves: every move is the hand's
  }

  /** @param {number} dx @param {number} dy  px of one move @param {number} now  ms @returns {boolean} a hand moved it */
  real(dx, dy, now) {
    if (this.raw) return true;
    const m = Math.max(Math.abs(dx), Math.abs(dy)), r = this.recent;
    if (now - this.lockedAt < MOUSE.afterLock || m > MOUSE.huge) return false;
    while (r.length && now - r[0][0] > MOUSE.window) r.shift();
    const avg = r.length ? r.reduce((sum, q) => sum + q[1], 0) / r.length : 0;
    // (only in the middle of a turn: from rest the first move of a flick may well be big)
    const spike = r.length >= 2 && m > MOUSE.spike && m > MOUSE.times * (avg + MOUSE.still);
    r.push([now, m]);
    return !spike;
  }
}

/**
 * Takes the mouse for the game (the cursor goes, its moves come as numbers), asking for its RAW moves: what the hand
 * did, before Windows «improves» it. Without them Chrome on Windows keeps the hidden cursor inside the window by
 * putting it back to the middle, and while it does so a steady turn stalls for a tenth of a second and then comes all
 * at once: the picture hangs and jumps, a few times a second (seen on a recording: the game went on, the turn did
 * not). A browser or a system that has no raw moves gets the usual capture. A refusal is not an error (Chrome refuses
 * a second capture within a second of Esc): the start screen stays and she clicks again.
 * @param {Element} el
 * @returns {Promise<'raw' | 'usual' | null>} how the mouse was taken; null: refused
 */
export function captureMouse(el) {
  const usual = () => Promise.resolve(el.requestPointerLock()).then(() => /** @type {'usual'} */ ('usual'), () => null);
  let asked;
  try {
    asked = el.requestPointerLock({ unadjustedMovement: true });
  } catch {
    return usual();
  }
  // (an old browser answers nothing: it knows no raw moves and has taken the mouse the usual way)
  if (!asked) return Promise.resolve('usual');
  return asked.then(() => /** @type {'raw'} */ ('raw'), err => (err && err.name === 'NotSupportedError' ? usual() : null));
}

export class Input {
  /** @param {HTMLElement} el  what holds the mouse while the game is played */
  constructor(el) {
    this.el = el;
    this.held = new Set();
    this.pressed = new Set();
    this.dx = this.dy = 0;
    this.locked = false; // the mouse is ours: the game runs
    this.mouse = new MouseFilter();
    this.trace = new MouseTrace(); // the mouse frame by frame, for the developer's F8 log (client/mouse-trace.js)
    this.bag = false; // her bag's window is open (I: client/inventory.js)
    /** What she asked of her bag in its window, until a step takes it (shared/loot.js act). @type {{do:'wear' | 'off' | 'drop' | 'dropWorn', i:number} | null} */
    this.ask = null;
    this.map = false; // the map of the world is open (M)
    this.onMap = false; // the mouse is let go for the map or the bag: the game runs on, the pointer is theirs (client/world-map.js, inventory.js)
    this.back = false; // the mouse is being taken back from the map (the browser answers a moment later): still played meanwhile
    // she let the mouse go herself (Esc: the window kept the focus, no map or bag took it): the pause's menu is shown,
    // online too (a window that lost the focus to another, two players side by side, shows none: game.js)
    this.paused = false;
    this.auto = false; // the game plays itself (the stream's autopilot: client/autopilot.js): played with no mouse
    // played with fingers (client/touch.js): no mouse to capture, `locked` is «the game is played», and the stick is
    // where the thumb holds it: {ahead, left} in -1..1 (any way round), run, and the pedals as keys (gas, turn: -1/0/1)
    this.touch = false;
    /** @type {{ahead:number, left:number, run:boolean, gas:number, turn:number} | null} */
    this.stick = null;
    /** @type {(() => void) | null} */
    this.onTouch = null; // (the game taken up with a tap: client/touch.js asks for the whole screen then)
    /** @type {((inp: import('../shared/sim.js').Input) => void) | null} */
    this.assist = null; // (a phone's aim: a step's keys turned to the creature before her, client/touch-aim.js)
    // a player that is a program, asked for her keys before the hand while it is on (the auto-battle:
    // client/autobattle.js): its keys, or null (the hand plays: it has let go, a key of hers took the hero back); the
    // game is played while it is on, the mouse captured or not; the camera's move of the frame passes through it
    /** @type {{on:boolean, keys:(input:Input) => import('../shared/sim.js').Input | null, turn:(d:{x:number, y:number}) => void} | null} */
    this.bot = null;
    addEventListener('keydown', e => {
      if (this.playing && e.ctrlKey) e.preventDefault();
      if (!this.playing && e.ctrlKey) return; // (paused, Ctrl+R is the browser's: the page can be loaded again)
      // (with the map open the pointer is free, and Esc comes to the page: it pauses the game, as it does when it lets the mouse go)
      if (e.code === 'Escape' && this.onMap) return void (this.bag ? this.shutBag(false) : this.shutMap(false));
      if (!GAME_KEYS.has(e.code)) return;
      e.preventDefault(); // (Space would scroll the page, Tab would leave the game)
      if (e.repeat) return;
      // (Tab is kept from the browser, which would take the focus out of the game, and does nothing: the bag is I)
      if (e.code === 'KeyI') return void this.toggleBag();
      if (e.code === 'KeyM') return void this.toggleMap();
      if (this.map && e.code === 'Space') return; // (the map's: it brings the map back to her)
      this.held.add(e.code);
      this.pressed.add(e.code);
    });
    addEventListener('keyup', e => this.held.delete(e.code));
    addEventListener('blur', () => (this.held.clear(), this.onMap && (this.bag ? this.shutBag(false) : this.shutMap(false)))); // (a key let go in another window never sends its keyup; the map's game stands, as when the mouse is lost)
    el.addEventListener('mousedown', e => {
      if (!this.locked) return;
      // the left button cuts, the right one is the lunge; the middle one, or Ctrl + the left, is an order to the pet
      if (e.button === 1) e.preventDefault(); // (the middle button would start the page's own scrolling)
      if (e.button === 1 || (e.button === 0 && e.ctrlKey)) this.pressed.add('Order');
      else if (e.button === 2) this.pressed.add('Mouse2');
      else if (e.button === 0) this.pressed.add('Mouse0');
    });
    el.addEventListener('contextmenu', e => e.preventDefault()); // (the right button is a spell's)
    document.addEventListener('mousemove', e => {
      if (!this.locked) return;
      this.trace.move(e.timeStamp); // (the F8 log: when the browser made the move, and when a frame took it)
      if (!this.mouse.real(e.movementX, e.movementY, performance.now())) {
        window.REC?.note('мышь', `скачок ${e.movementX},${e.movementY} пропущен`); // (the F8 log: client/rec.js)
        return;
      }
      this.dx += e.movementX;
      this.dy += e.movementY;
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === el;
      if (this.locked) this.mouse.lockedAt = performance.now();
      else (this.held.clear(), this.pressed.clear());
      this.paused = !this.locked && !this.onMap && document.hasFocus();
    });
  }

  /** Takes the mouse for the game (a click asks for it). How it was taken decides whether its moves are filtered. */
  async capture() {
    if (this.touch) return void ((this.locked = true), (this.paused = false), this.onTouch?.());
    const mode = await captureMouse(this.el);
    if (!mode) return;
    this.mouse.raw = mode === 'raw';
    window.REC?.note('мышь', mode === 'raw' ? 'захват: сырые движения, без фильтра' : 'захват: обычный, с фильтром скачков');
  }

  /** The game is played: the mouse is the game's, or the map's while it is open (the game runs on under the map). */
  get playing() {
    return this.auto || this.locked || this.onMap || this.back || !!(this.bot && this.bot.on);
  }

  /**
   * M: the map opens and the mouse is let go for it (a cursor to drag it and point at its marks), or it shuts and the
   * mouse is taken back for the game. A key may ask for the mouse, so no click is needed (and none reaches the game:
   * the map's canvas takes the clicks while it is open). Paused, M does nothing: the map waits for the game.
   */
  toggleMap() {
    if (this.map) return this.shutMap(true);
    if (!this.locked) return;
    this.map = this.onMap = true;
    this.letGo(false);
  }

  /**
   * I: her bag's window opens and the mouse is let go for it (a cursor to point at her things), or it shuts and the
   * mouse is taken back for the game. As with the map, the game runs on under it; paused, I does nothing.
   */
  toggleBag() {
    if (this.bag) return this.shutBag(true);
    if (!this.locked || this.map) return;
    this.bag = this.onMap = true;
    this.letGo(false);
  }

  /**
   * The mouse let go: for the map or the bag (the game runs on under them), or `pause`: the game stands and the pause's
   * menu comes (a phone's ☰, as Esc lets the mouse go). With the mouse captured the browser lets it go and says so
   * (pointerlockchange); with fingers there is nothing to let go but the game.
   * @param {boolean} pause
   */
  letGo(pause) {
    if (!this.touch) return void document.exitPointerLock?.();
    this.locked = false;
    this.held.clear();
    this.pressed.clear();
    this.stick = null;
    this.paused = pause;
  }

  /** A key down from the screen (client/touch.js): as the keyboard's keydown. @param {string} code */
  press(code) {
    this.held.add(code);
    this.pressed.add(code);
  }

  /** @param {string} code */
  release(code) {
    this.held.delete(code);
  }

  /**
   * From the pause's menu: the map or the bag opens over the game, the mouse already free (no lock is asked: the
   * game runs on under it, as with M or I); its Esc comes back to the pause.
   * @param {'map' | 'bag'} what
   */
  openFree(what) {
    if (this.map || this.bag) return;
    this[what] = this.onMap = true;
    this.paused = false;
  }

  /** The bag's window shut; `back`: the mouse is taken back for the game (as the map's). */
  shutBag(back) {
    this.bag = false;
    this.shutMap(back);
  }

  /**
   * The map shut; `back`: the mouse is taken back for the game (refused, or no answer within MOUSE.back ms: the game
   * stands and a click takes it), else the game stands.
   */
  shutMap(back) {
    this.map = this.onMap = false;
    if (!back) return void (this.paused = !this.locked); // (its Esc: the pause's menu)
    this.back = true;
    Promise.race([this.capture(), new Promise(done => setTimeout(done, MOUSE.back))]).finally(() => (this.back = false));
  }

  /** How far the mouse went since the last call, px. */
  look() {
    const d = { x: this.dx, y: this.dy };
    this.dx = this.dy = 0;
    this.trace.frame(performance.now(), d.x, d.y);
    if (this.bot) this.bot.turn(d);
    return d;
  }

  /**
   * One step's input; the presses are used up. W is "away from the camera", so the camera's yaw turns the keys into a
   * direction in the world.
   * @param {() => {x:number, y:number, z:number, dx:number, dy:number, dz:number}} [ray]  the ray from the camera through the middle of the screen (asked for only when an order is given)
   * @param {readonly string[]} [spells]  her spells in the order of their keys (her class's and her way's: shared/spec.js spellsOf)
   * @param {number} [tilt]  the slope of her aim (client/aim.js)
   * @returns {import('../shared/sim.js').Input}
   */
  take(camYaw, ray, spells = CLASSES.blade.spells, tilt = 0) {
    const auto = this.bot && this.bot.keys(this);
    if (auto) return this.ask && (auto.bag = this.ask), (this.ask = null), auto; // (what she asks of her bag's window is hers still; else what the auto-battle's hand asks of it: shared/autobattle-bag.js)
    const on = code => this.held.has(code), once = code => this.pressed.has(code);
    const slot = SPELL_KEYS.findIndex(once);
    const st = this.stick, ahead = st ? st.ahead : +on('KeyW') - +on('KeyS'), left = st ? st.left : +on('KeyA') - +on('KeyD');
    const sn = Math.sin(camYaw), cs = Math.cos(camYaw);
    const inp = {
      mx: sn * ahead + cs * left, mz: cs * ahead - sn * left,
      run: on('ShiftLeft') || on('ShiftRight') || !!st?.run, jump: once('Space'), attack: once('Mouse0'), aim: camYaw, tilt, use: once('KeyF'),
      throttle: st ? st.gas : ahead, steer: st ? st.turn : left, handbrake: on('Space'),
      dash: once('KeyQ'), roll: once('ControlLeft') || once('ControlRight') ? left : 0, spell: (slot >= 0 && spells[slot]) || null, swap: once('KeyC'),
      tame: once('KeyT'), pvp: once('KeyP'), order: once('Order') && ray ? ray() : null, bag: this.ask,
    };
    if (this.assist) this.assist(inp);
    this.pressed.clear();
    this.ask = null;
    return inp;
  }
}
