// Play on a phone: a stick under the left thumb, the camera under the right one, buttons for the rest. Nothing here
// plays: every touch becomes the very keys the keyboard and the mouse give (client/input.js), so the Sim, the server
// and the wire never know a phone from a keyboard (no rule of the game twice, no PROTOCOL change). Fetched only on a
// phone (client/phone.js isTouch; game.js imports it then, as client/autopilot.js for ?bot).
import { spellsOf } from '../shared/spec.js';
import { TICK } from '../shared/config/core.js';
import { turnTo } from '../shared/hero.js';
import { pvpOf } from '../shared/rivals.js';
import { SPELL_KEYS } from './input.js';
import { SPELL_NAMES, KEY_NAMES } from './hud.js';
import { CAM } from './camera.js';
import { MAP } from './world-map.js';
import { assist } from './touch-aim.js';

// stick: px a thumb reaches from where it landed; dead: the share of that reach that moves nothing; run: past this
// share she runs; pedal: past this share the stick presses a pedal (the wire carries a pedal as -1/0/1, so it is a key);
// look: mouse px a finger's px is worth (the camera turns by a mouse's px, client/camera.js CAM.sens: a thumb's sweep
// across half a phone, ~400 px, is a half turn); left: the share of the screen's width, from the left, where a thumb
// that lands is the stick's; spells: her spells with a button of their own, the rest behind «Ещё»
// follow: as she goes, the camera comes round to her way by itself when no finger has turned it for `hold` s and she
// goes faster than `from` m/s: at `turn` rad/s × sin(2 × how far off it is), the most at 45°, none going straight on,
// none across or back at the camera (it would spin round her): a thumb held up-left curves her left, as in a car
export const TOUCH = { stick: 60, dead: 0.2, run: 0.85, pedal: 0.35, look: 3.5, left: 0.4, spells: 2, follow: { hold: 0.6, from: 1, turn: 0.6 } };

// the buttons: their key, their word, their place (a class of index.html's #touch), the key's name shown small on it
// (the hints name the keys: «F — сесть в машину»); each key is down while the finger is (Space: a jump on foot, the
// handbrake in a car)
const BUTTONS = [
  { code: 'Mouse0', word: 'Удар', at: 'hit', key: '' },
  { code: 'Space', word: 'Прыжок', at: 'jump', key: '' },
  { code: 'KeyQ', word: 'Рывок', at: 'dash', key: 'Q' },
  { code: 'KeyF', word: 'Действие', at: 'use', key: 'F' }, // (F: into a car and out, a chest, a talk)
];
// behind «Ещё», with her spells past the second: what is pressed seldom, each while it means something (her car comes
// to her side by itself as she begins and as she rises: its button is seldom wanted)
const MORE = [
  { code: 'KeyC', word: 'Машина', key: 'C', when: () => true },
  { code: 'KeyT', word: 'Приручить', key: 'T', when: sim => !pvpOf(sim) }, // (alone: online there is no taming yet)
  { code: 'Order', word: 'Приказ', key: '', when: sim => !!sim.pet.it }, // (her pet: at what the middle of the screen looks at)
  { code: 'KeyP', word: 'PvP', key: 'P', when: sim => !!pvpOf(sim) }, // (online)
];

export class Touch {
  /**
   * @param {{sim:import('../shared/sim.js').Sim, input:import('./input.js').Input, cam:import('./camera.js').FollowCam,
   *   talk:import('./talk-scene.js').TalkScene, journal:import('./journal.js').JournalView, worldMap:import('./world-map.js').WorldMap}} g
   *   (a talk is passed on with a tap, its questions answered by buttons; the journal is read with the buttons away;
   *   the map is zoomed with two fingers)
   */
  constructor({ sim, input, cam, talk, journal, worldMap }) {
    Object.assign(this, { sim, input, cam, talk, journal });
    input.touch = true;
    input.onTouch = () => this.begin();
    // (a blow or a spell with the stick let go is aimed at the creature before her: client/touch-aim.js)
    input.assist = inp => assist(sim, inp, input.stick);
    this.root = div('');
    this.root.id = 'touch';
    this.root.hidden = true;
    this.knob = div('knob');
    this.ring = div('ring');
    this.ring.append(this.knob);
    this.root.append(this.ring);
    /** each key's button and the word on it @type {Map<string, {el:HTMLElement, word:HTMLElement}>} */
    this.keys = new Map();
    this.extra = div('extra'); // (what «Ещё» opens)
    for (const b of BUTTONS) this.button(this.root, b.code, b.word, b.at, b.key);
    SPELL_KEYS.forEach((code, i) => this.button(i < TOUCH.spells ? this.root : this.extra, code, '', `spell s${i}`, KEY_NAMES[i]));
    for (const b of MORE) this.button(this.extra, b.code, b.word, 'more', b.key);
    this.root.append(this.extra);
    this.more = this.tap('Ещё', 'moreBtn', () => this.root.classList.toggle('open'), true);
    this.tap('☰', 'pauseBtn', () => input.letGo(true));
    this.answers = div('answers');
    this.root.append(this.answers);
    document.body.append(this.root);
    // (the map and the bag, opened from the pause's menu, and the journal are shut with this: a phone has no Esc)
    this.shut = document.createElement('button');
    this.shut.id = 'touchShut';
    this.shut.textContent = '✕';
    this.shut.hidden = true;
    this.shut.onclick = () => (journal.open ? journal.shut() : input.bag ? input.shutBag(true) : input.shutMap(true));
    document.body.append(this.shut);
    /** what each finger on the screen does: the stick, the camera, or a key held @type {Map<number, {role:string, x:number, y:number}>} */
    this.fingers = new Map();
    // (an iPhone zooms the page with two fingers whatever the viewport says: not this one)
    document.addEventListener('gesturestart', e => e.preventDefault());
    this.root.addEventListener('pointerdown', e => this.down(e));
    this.root.addEventListener('pointermove', e => this.move(e));
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) this.root.addEventListener(end, e => this.up(e));
    this.risen = false; // she stood alive in the last frame (her car is called as she rises: the first time too)
    this.call = false; // her car is to be called as soon as it can be (not in a talk, not in the air)
    this.asked = 0; // how many answers the talk's buttons were made for
    this.still = 0; // s since a finger turned the camera
    this.pinch(worldMap);
  }

  /**
   * Two fingers on the map zoom it as its wheel does (world-map.js wheel: their spread grown MAP.wheel times is a notch
   * nearer), about the point between them; one finger drags it (world-map.js).
   * @param {import('./world-map.js').WorldMap} map
   */
  pinch(map) {
    /** @type {Map<number, number[]>} */
    const on = new Map(), spread = () => (on.size === 2 ? Math.hypot(...[...on.values()].reduce((a, b) => [a[0] - b[0], a[1] - b[1]])) : 0);
    map.el.addEventListener('pointerdown', e => (on.set(e.pointerId, [e.clientX, e.clientY]), on.size === 2 && map.release()));
    map.el.addEventListener('pointermove', e => {
      const was = on.has(e.pointerId) && spread();
      if (!was) return;
      on.set(e.pointerId, [e.clientX, e.clientY]);
      const [x, y] = [...on.values()].reduce((a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
      map.wheel((100 * Math.log(was / spread())) / Math.log(MAP.wheel), x, y);
    });
    for (const end of ['pointerup', 'pointercancel']) addEventListener(end, e => on.delete(e.pointerId));
  }

  /** The game is taken up (the start screen tapped): the whole screen, the side way, the screen kept lit. */
  begin() {
    const d = document.documentElement;
    // (none of these is promised: an iPhone's Safari has no full screen for a page, a desktop browser no orientation
    // lock; each is tried and let be — on an iPhone the game is full screen from the home screen: index.html manifest)
    if (!document.fullscreenElement)
      Promise.resolve(d.requestFullscreen?.({ navigationUI: 'hide' }))
        .then(() => /** @type {any} */ (screen.orientation)?.lock?.('landscape'))
        .catch(() => {});
    /** @type {any} */ (navigator).wakeLock?.request?.('screen').catch(() => {});
  }

  /** A key's button, in `into`. @param {HTMLElement} into @param {string} code @param {string} word @param {string} at @param {string} key */
  button(into, code, word, at, key) {
    const el = div(`key ${at}`), w = document.createElement('span');
    el.dataset.code = code;
    w.textContent = word;
    el.append(w);
    if (key) el.append(Object.assign(document.createElement('small'), { textContent: key }));
    into.append(el);
    this.keys.set(code, { el, word: w });
  }

  /**
   * A button that is the page's (not a key of the game). Its deed comes with the click, after the finger is up: done
   * as it lands, the screen it brings (the pause's) would take that click as its own (a tap on the start screen plays);
   * `now`: as it lands (what brings no screen); `into`: «Ещё»'s panel (used, it shuts), else the screen's own.
   * @param {string} word @param {string} at @param {() => void} act @param {boolean} [now] @param {HTMLElement} [into]
   */
  tap(word, at, act, now = false, into = this.root) {
    const b = div(`key ${at}`), done = () => (act(), into === this.extra && this.root.classList.remove('open'));
    b.textContent = word;
    b.dataset.tap = at;
    b.onpointerdown = e => (e.stopPropagation(), now && done());
    if (!now) b.onclick = e => (e.stopPropagation(), done());
    into.append(b);
    return b;
  }

  /** @param {PointerEvent} e */
  down(e) {
    e.preventDefault();
    const t = /** @type {HTMLElement} */ (e.target), input = this.input;
    if (this.talk.on) return void this.answer(t);
    this.root.setPointerCapture?.(e.pointerId);
    const code = /** @type {HTMLElement | null} */ (t.closest?.('[data-code]'))?.dataset.code;
    if (code) {
      input.press(code);
      this.keys.get(code)?.el.classList.add('down');
      this.fingers.set(e.pointerId, { role: code, x: e.clientX, y: e.clientY });
      return;
    }
    if (this.root.classList.contains('open')) this.root.classList.remove('open'); // (a touch past «Ещё»'s buttons shuts them)
    // (the left part of the screen is the stick's, wherever the thumb lands; the rest turns the camera)
    const role = e.clientX < innerWidth * TOUCH.left && ![...this.fingers.values()].some(f => f.role === 'stick') ? 'stick' : 'look';
    this.fingers.set(e.pointerId, { role, x: e.clientX, y: e.clientY });
    if (role === 'stick') {
      this.ring.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      this.ring.classList.add('on');
      this.knob.style.transform = '';
    }
  }

  /** @param {PointerEvent} e */
  move(e) {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    e.preventDefault();
    if (f.role === 'look') {
      this.input.dx += (e.clientX - f.x) * TOUCH.look;
      this.input.dy += (e.clientY - f.y) * TOUCH.look;
      f.x = e.clientX;
      f.y = e.clientY;
    } else if (f.role === 'stick') this.stick(e.clientX - f.x, e.clientY - f.y);
  }

  /** @param {PointerEvent} e */
  up(e) {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    this.fingers.delete(e.pointerId);
    if (f.role === 'stick') (this.input.stick = null), this.ring.classList.remove('on');
    else if (f.role !== 'look') {
      this.input.release(f.role);
      const k = this.keys.get(f.role);
      k?.el.classList.remove('down');
      if (k && this.extra.contains(k.el)) this.root.classList.remove('open'); // (one of «Ещё»'s used: they go)
    }
  }

  /** The thumb is `dx`, `dy` px from where it landed: the stick's keys (a walk any way round, a run, the pedals). */
  stick(dx, dy) {
    const len = Math.hypot(dx, dy), k = Math.min(1, len / TOUCH.stick), s = len > 0 ? k / len : 0;
    this.knob.style.transform = `translate(${dx * s * TOUCH.stick}px, ${dy * s * TOUCH.stick}px)`;
    const on = k > TOUCH.dead, ahead = on ? -dy * s : 0, left = on ? -dx * s : 0;
    const pedal = v => (Math.abs(v) > TOUCH.pedal ? Math.sign(v) : 0);
    this.input.stick = { ahead, left, run: k > TOUCH.run, gas: pedal(ahead), turn: pedal(left) };
  }

  /** In a talk a tap passes the line on, a button answers its question (talk-scene.js key: the same as the keys). */
  answer(t) {
    const code = /** @type {HTMLElement | null} */ (t.closest?.('[data-answer]'))?.dataset.answer;
    this.talk.key(code || (this.talk.asking ? '' : 'Enter'), false);
  }

  /**
   * Once a frame, for the follow camera (game.js): the finger's move, as a mouse's px, and, while she goes and no
   * finger turns it, the camera coming round to her way (TOUCH.follow; at the wheel it comes behind the car itself).
   * @param {number} dt @returns {{x:number, y:number}}
   */
  look(dt) {
    const d = this.input.look(), h = this.sim.hero, F = TOUCH.follow, st = this.input.stick;
    this.still = d.x || d.y ? 0 : this.still + dt;
    if (st && (st.ahead || st.left) && this.still >= F.hold && !h.inCar && !h.dead && Math.hypot(h.vx, h.vz) > F.from) d.x -= followTurn(this.cam.yaw, Math.atan2(h.vx, h.vz), dt) / CAM.sens;
    return d;
  }

  /**
   * Each frame: shown while she plays, her spells' names and how long each waits, her car called as she rises.
   * @param {boolean} playing
   */
  update(playing) {
    const input = this.input, sim = this.sim, h = sim.hero, reading = this.journal.open, shown = playing && input.locked;
    if (this.shut.hidden === (input.onMap || reading)) this.shut.hidden = !(input.onMap || reading);
    if (this.root.hidden === shown) this.root.hidden = !shown;
    if (!shown) return void (this.fingers.size && this.letAllGo());
    const alive = !h.dead;
    // (as she rises, and as she first plays, her car is called to her side: on a phone there is no C to think of; a
    // talk would swallow the key, the air refuses it: it waits for them)
    if (alive && !this.risen) this.call = true;
    if (h.inCar) this.call = false; // (at the wheel already: no car to call)
    this.risen = alive;
    if (this.call && alive && !this.talk.on && !h.inCar && !h.air) (this.call = false), input.press('KeyC'), input.release('KeyC');
    const R = this.root.classList;
    R.toggle('inCar', !!h.inCar);
    R.toggle('talking', this.talk.on);
    if (R.contains('reading') !== reading) (R.toggle('reading', reading), this.fingers.size && this.letAllGo());
    const n = this.talk.on && this.talk.asking ? this.talk.ask.keys.length : 0;
    if (n !== this.asked) this.ask(n);
    const spells = spellsOf(h);
    let more = 0;
    SPELL_KEYS.forEach((code, i) => {
      const b = this.keys.get(code), k = spells[i];
      if (!b) return;
      b.el.hidden = !k;
      if (!k) return;
      if (i >= TOUCH.spells) more++;
      const wait = h.cds?.[k] || 0;
      say(b.word, wait > 0 ? `${Math.ceil(wait)}` : SPELL_NAMES[k] || k);
      b.el.classList.toggle('wait', wait > 0);
    });
    for (const m of MORE) {
      const b = this.keys.get(m.code), on = m.when(sim);
      if (b && b.el.hidden === on) b.el.hidden = !on;
      if (on) more++;
    }
    this.more.hidden = !more && !this.extra.querySelector('[data-tap]'); // (and «Ещё»'s own page buttons: the auto-battle's)
    const carWait = (sim.garage.ready - sim.tick) * TICK;
    this.wait('Space', 0, h.inCar ? 'Тормоз' : 'Прыжок');
    this.wait('KeyQ', h.dashCd, 'Рывок');
    this.wait('KeyC', carWait, 'Машина');
  }

  /** A button's word, or the seconds its key waits. @param {string} code @param {number} secs @param {string} word */
  wait(code, secs, word) {
    const b = this.keys.get(code);
    if (!b) return;
    say(b.word, secs > 0 ? `${Math.ceil(secs)}` : word);
    b.el.classList.toggle('wait', secs > 0);
  }

  /** The talk's question has `n` answers: a button each (none: the buttons go). */
  ask(n) {
    this.asked = n;
    this.answers.replaceChildren();
    for (let i = 0; i < n; i++) {
      const b = div('key answer');
      b.textContent = String(i + 1);
      b.dataset.answer = `Digit${i + 1}`;
      this.answers.append(b);
    }
  }

  /** Every finger let go (the game stands, the journal is read): no key stays held. */
  letAllGo() {
    for (const [id] of this.fingers) this.up(/** @type {any} */ ({ pointerId: id }));
  }
}

/**
 * How far the camera comes round to her way in `dt` s as she goes (TOUCH.follow), rad (to the left: more than 0).
 * @param {number} camYaw  where it looks @param {number} way  where she goes (a yaw) @param {number} dt
 */
export function followTurn(camYaw, way, dt) {
  const off = turnTo(camYaw, way);
  return Math.abs(off) < Math.PI / 2 ? TOUCH.follow.turn * Math.sin(2 * off) * dt : 0;
}

/** @param {string} cls */
function div(cls) {
  const d = document.createElement('div');
  d.className = cls;
  return d;
}

// (a button's words written only when they change: a write each frame would lay its text out anew sixty times a second)
function say(el, text) {
  if (el.textContent !== text) el.textContent = text;
}
