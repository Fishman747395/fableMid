// The opening film: a new heroine's first start (alone and online), a short narrated prologue over shots of the world
// — МИД's spire far off over the ring of mountains (from the shore she lands on), the road to Hope, the village, and her — played by the talk's
// engine (client/talk-scene.js: the bars, the camera, Enter the next line, Esc the end; her keys are not sent to the
// Sim while it plays). It plays once: seen (or skipped), it is kept — alone in her record (shared/journal.js `intro`,
// saved with her game), online in this browser (nothing of hers is kept there yet). Only to a heroine on her first
// task who has done nothing of it (shared/quests.js): an older record has met the world already.
// The shots are worked out here from the map and where she stands: the Sim knows nothing of them.
import { ISLE } from '../shared/config/island.js';
import { INTRO, INTRO_HINT } from './lore-words.js';

const KEY = 'gtamidfable.intro'; // (online: this browser has seen the film)
// the film's shots (m, degrees of the camera's field): who: 'spire', 'spire2', 'road', 'village', 'her' (lore-words.js INTRO)
const SHOT = {
  // МИД's spire far off, from over where she stands: the shore she lands on sees it whole through the notch of the
  // rim (from over the village a hill hides it). `aim`: a share of the spire's own height (config/island.js
  // ISLE.spire.top), so the shot is of what is drawn; drifts `back` m towards it, `rise` m up
  spire: { back: 40, up: 60, rise: 12, aim: 0.5, fov: 20 },
  spire2: { up: 70, side: 40, aim: 0.72, fov: 9 }, // nearer on the spire's top (a long lens): drifts `side` m across
  road: { back: 30, up: 40, on: 140, up2: 48, fov: 50 }, // behind her, `back` m and `up` m (over the forest's crowns), flying `on` m on along her way to the village
  village: { out: 70, up: 28, in: 40, up2: 18, look: 4, fov: 46 }, // `out` m from the village's middle on her side, coming in to `in` m
  her: { dist: 3.2, near: 2.5, head: 1.6, look: 1.45, side: 0.4, fov: 40 }, // in front of her face
};

export class Intro {
  /**
   * @param {import('../shared/sim.js').Sim} sim @param {import('./talk-scene.js').TalkScene} talk
   * @param {boolean} online  (where it is kept that it was seen) @param {{getItem(k:string):string|null, setItem(k:string, v:string):void}} [store]
   */
  constructor(sim, talk, online, store = globalThis.localStorage) {
    this.sim = sim;
    this.talk = talk;
    this.online = online;
    this.store = store;
    // '': not yet; 'on': playing; 'done': seen, or not for her. A browser driven by a script (the headless pictures:
    // tools/headless/*) is not shown it unless its address asks for it (?intro): their shots are of the game
    const driven = !!globalThis.navigator?.webdriver && !/[?&]intro\b/.test(globalThis.location?.search || '');
    this.state = driven ? 'done' : '';
  }
  get seen() {
    if (!this.online) return this.sim.quests.journal.intro;
    try {
      return this.store.getItem(KEY) === '1';
    } catch {
      return false;
    }
  }
  saw() {
    if (!this.online) this.sim.quests.journal.intro = true;
    else
      try {
        this.store.setItem(KEY, '1');
      } catch {} // (a browser that keeps nothing: she sees it again next time)
  }
  /** Every frame, before the talk is drawn. @param {boolean} playing  the game is played and she stands */
  update(playing) {
    if (this.state === 'on' && !this.talk.on) (this.state = 'done'), this.saw();
    if (this.state || !playing || this.talk.on) return;
    const Q = this.sim.quests, h = this.sim.hero;
    if (!Q.on()) return; // (online: until the room has given her tasks)
    if (this.seen || Q.i !== 0 || Q.got !== 0 || h.inCar || h.dead) return void (this.state = 'done');
    const lines = this.lines();
    if (!lines) return void (this.state = 'done');
    this.talk.film(lines, INTRO_HINT);
    this.state = 'on';
    window.REC?.note('фильм', 'начало');
  }
  /** The film's lines, each with its shot; null: the map has no village of Hope. */
  lines() {
    const W = this.sim.world, h = this.sim.hero, T = (W.sites || []).find(s => s.key === 'hope');
    if (!T) return null;
    const S = ISLE.spire, ground = (x, z) => W.surfaceAt(x, z);
    const P = (x, z, up) => ({ x, y: ground(x, z) + up, z });
    // the way from her to the spire; from her to the village
    const sd = Math.hypot(S.x - h.x, S.z - h.z), ux = (S.x - h.x) / sd, uz = (S.z - h.z) / sd, foot = ground(S.x, S.z);
    const vd = Math.max(1, Math.hypot(T.x - h.x, T.z - h.z)), vx = (T.x - h.x) / vd, vz = (T.z - h.z) / vd;
    const A = SHOT.spire, B = SHOT.spire2, R = SHOT.road, V = SHOT.village, H = SHOT.her;
    const shots = {
      spire: { from: P(h.x - ux * A.back, h.z - uz * A.back, A.up), to: P(h.x, h.z, A.up + A.rise), at: { x: S.x, y: foot + S.top * A.aim, z: S.z }, fov: A.fov },
      spire2: { from: P(h.x - uz * B.side, h.z + ux * B.side, B.up), to: P(h.x + uz * B.side, h.z - ux * B.side, B.up), at: { x: S.x, y: foot + S.top * B.aim, z: S.z }, fov: B.fov },
      road: { from: P(h.x - vx * R.back, h.z - vz * R.back, R.up), to: P(h.x + vx * R.on, h.z + vz * R.on, R.up2), at: { x: T.x, y: T.y + 4, z: T.z }, fov: R.fov },
      village: { from: P(T.x - vx * V.out, T.z - vz * V.out, V.up), to: P(T.x - vx * V.in, T.z - vz * V.in, V.up2), at: { x: T.x, y: T.y + V.look, z: T.z }, fov: V.fov },
      her: {
        from: { x: h.x + vx * H.dist - vz * H.side, y: h.y + H.head, z: h.z + vz * H.dist + vx * H.side },
        to: { x: h.x + vx * H.near - vz * H.side, y: h.y + H.head, z: h.z + vz * H.near + vx * H.side },
        at: { x: h.x, y: h.y + H.look, z: h.z },
        fov: H.fov,
      },
    };
    return INTRO.map(([shot, text]) => ({ who: 'narrator', name: '', text, shot: shots[shot] }));
  }
}
