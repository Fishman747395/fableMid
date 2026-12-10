// The page that plays by itself, for the 24/7 stream: ?bot in the address (with ?online, or on the public server, which
// is online only). Fetched only then (client/game.js imports it on demand: the island's start does not carry it).
// What plays is the autopilot (shared/autopilot.js): it gives her keys, step by step, as a hand would (online they go
// to the room as anyone's: the Sim and the server know nothing of it). This is the page's part:
//   - nothing to click: the menu is answered (a guest: this browser's own key, kept in localStorage, the same player
//     after every load), the game is played with no mouse captured (Input.auto) as soon as it is whole (as a player is
//     let in: client/loading.js), no pause menu ever comes;
//   - the camera director: behind her as she goes, nearer and lower in a fight (towards whom she strikes), further
//     back at the wheel; it only moves the follow camera as a mouse would (client/camera.js keeps it out of walls);
//   - her shield, when the room has given it (server/bot-guard.js: she fell too often of late), and how long it lasts;
//   - long life: loaded again every AUTOPILOT.page.reload h (the browser's memory), and when the line to the room is
//     lost or says nothing for long; the same guest comes back in;
//   - ?bot&id (once, on the stream's computer, never on the stream): her id for BOT_IDS, and whether the room knows it.
import { CAM } from './camera.js';
import { turnTo } from '../shared/hero.js';
import { AUTOPILOT } from '../shared/config/autopilot.js';
import { Autopilot } from '../shared/autopilot.js';
import { pickClass } from '../shared/classes.js';
import { NO_INPUT } from '../shared/sim.js';
import { playerKey } from './dev.js';
import { clockOf } from './online.js';

// The camera director: the yaw it eases to at `turn` a second, its pitch (rad down from level) at `tilt` a second,
// its distance's share of the follow camera's at `zoom` a second; in a fight, at the wheel, on foot
const SHOT = { turn: 1.6, tilt: 1.2, zoom: 1.5, foot: { pitch: 0.22, zoom: 1 }, fight: { pitch: 0.12, zoom: 0.8 }, car: { zoom: 1.3 } };
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const TEXT = { badge: 'АВТОПИЛОТ · игра играет сама', id: 'ID бота для BOT_IDS:', known: 'Сервер узнаёт бота: да', unknown: 'Сервер узнаёт бота: нет (впиши ID в deploy/gtamidfable.env и выложи)' };

/** Her id for BOT_IDS: her record on the server (server/players.js recordOf: the hash of her browser's key). */
export async function botId() {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('k:' + playerKey()));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export class Pilot {
  /**
   * @param {{sim:import('../shared/sim.js').Sim, net:import('./online.js').Online | null, input:import('./input.js').Input, cam:import('./camera.js').FollowCam, talk:import('./talk-scene.js').TalkScene, sound:import('./sound.js').Sound, hud:HTMLElement, ready:Promise<void>}} g
   */
  constructor(g) {
    Object.assign(this, { sim: g.sim, net: g.net, input: g.input, cam: g.cam, talk: g.talk });
    g.ready.then(() => (this.input.auto = true)); // (played with no mouse: client/input.js; once the game is whole, client/loading.js)
    // (her sounds with no click: a browser lets them be heard only after one, unless it is told otherwise; the stream's
    // Chrome is started with --autoplay-policy=no-user-gesture-required, OBS's browser source plays them as it is)
    this.sound = g.sound;
    this.sound.wake();
    const open = this.sim.classes; // (alone: her class, if it is one she may be; online the room's: NET.classes)
    if (!this.net && (!open || open.includes(/** @type {any} */ (AUTOPILOT.cls)))) pickClass(this.sim, AUTOPILOT.cls);
    this.bot = new Autopilot(this.sim);
    this.asked = 0; // s a talk's question has waited (she does not answer: the talk ends)
    this.heard = { snaps: -1, t: 0, out: 0 }; // the page's watchdog: snapshots counted, s since one came; s out of the room
    const el = (css, text = '') => Object.assign(document.createElement('div'), { textContent: text, style: `position:absolute;z-index:5;pointer-events:none;font:600 13px system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px #000;${css}` });
    this.badge = el('left:50%;top:6px;transform:translateX(-50%);padding:2px 10px;border-radius:9px;background:#0b2b44cc;color:#8fd3ff;letter-spacing:.04em', TEXT.badge);
    this.shield = el('left:50%;top:30px;transform:translateX(-50%);padding:3px 12px;border-radius:9px;background:#0b2b44cc;color:#bfe8ff;box-shadow:0 0 12px #4fc3ff');
    this.shield.hidden = true;
    g.hud.append(this.badge, this.shield);
    if (new URLSearchParams(location.search).has('id')) this.idPanel(g.hud, el);
    setTimeout(() => location.reload(), AUTOPILOT.page.reload * 3600e3); // (her memory: the page anew every few hours; the same guest)
  }

  /** Her keys for a step (the game's step loop, as Input.take); online, none until she is in the room (her watchdog waits too). */
  take() {
    const L = this.net && this.net.link;
    return L && (!L.id || L.why) ? { ...NO_INPUT, aim: this.cam.yaw } : this.bot.take();
  }

  /**
   * The camera director, once a frame: the mouse's move (px) that turns the follow camera where the shot wants it,
   * and how far back it stands (FollowCam.zoom). At the wheel the follow camera comes round behind the car by itself.
   * @param {number} dt @returns {{x:number, y:number}}
   */
  look(dt) {
    const h = this.sim.hero, cam = this.cam, P = h.inCar ? SHOT.car : this.bot.mode === 'fight' ? SHOT.fight : SHOT.foot;
    cam.zoom += (P.zoom - cam.zoom) * ease(SHOT.zoom, dt);
    if (h.inCar || h.dead) return { x: 0, y: 0 };
    // (in a fight: from behind her towards the nearest she fights; going: where she goes; standing: as it was)
    const foes = this.bot.mode === 'fight' ? this.bot.foes() : [], t = foes.length ? foes.reduce((a, m) => (flat(m, h) < flat(a, h) ? m : a)) : null;
    const going = Math.hypot(h.vx, h.vz) > 1, yaw = t ? Math.atan2(t.x - h.x, t.z - h.z) : going ? Math.atan2(h.vx, h.vz) : cam.yaw;
    const turn = turnTo(cam.yaw, yaw) * ease(SHOT.turn, dt), tilt = ((/** @type {any} */ (P).pitch ?? cam.pitch) - cam.pitch) * ease(SHOT.tilt, dt);
    return { x: -turn / CAM.sens, y: tilt / CAM.sens };
  }

  /** Once a frame: her shield on the screen, a talk's question let go, the page's watchdog. @param {number} dt */
  update(dt) {
    const h = this.sim.hero;
    this.shield.hidden = !(h.aegis > 0);
    if (h.aegis > 0) this.shield.textContent = `${this.net ? this.net.link.name : AUTOPILOT.name} · неуязвим ещё ${clockOf(h.aegis)}`;
    // (a question she will not answer, the elder's ways: the talk ends, as Esc ends it)
    this.asked = this.talk.on && this.talk.asking ? this.asked + dt : 0;
    if (this.sound.ctx && this.sound.ctx.state === 'suspended') this.sound.ctx.resume().catch(() => {});
    if (this.asked > 3) this.talk.end();
    this.watch(dt);
  }

  // The line to the room: out of it for long (the server restarted, the network: online.js loads the page again only
  // while it is seen; the stream's browser may count as hidden), or in it and no snapshot for long: the page anew.
  // Let go because the same player came in on another page: never (the two would push each other out for ever).
  watch(dt) {
    const L = this.net && this.net.link, P = AUTOPILOT.page;
    if (!L) return;
    this.heard.out = L.why && L.why !== 'elsewhere' ? this.heard.out + dt : 0;
    if (L.stats.snaps !== this.heard.snaps || !L.id || L.why) (this.heard.snaps = L.stats.snaps), (this.heard.t = 0);
    else this.heard.t += dt;
    if (this.heard.out > P.lost || this.heard.t > P.quiet) (this.heard.out = this.heard.t = -Infinity), location.reload();
  }

  // ?bot&id: her id, to be written into BOT_IDS, and whether the room knows her by it (only there: never on the stream)
  idPanel(hud, el) {
    const box = el('left:50%;top:40%;transform:translate(-50%,-50%);padding:14px 18px;border-radius:12px;background:#000d;font:600 15px ui-monospace,monospace;pointer-events:auto;user-select:all;text-align:center;max-width:90vw;word-break:break-all');
    hud.append(box);
    botId().then(id => {
      const say = () => (box.innerText = `${TEXT.id}\n${id}\n\n${this.net && this.net.link.id ? (this.net.link.bot ? TEXT.known : TEXT.unknown) : ''}`);
      say();
      setInterval(say, 1000);
    });
  }
}
