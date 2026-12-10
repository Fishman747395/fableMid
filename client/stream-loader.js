// Every model, picture and sound the page fetches goes through this queue, and the game is let in only when all that
// it asked for as it began has come and been read (client/loading.js holds the start screen till then).
//
// Why a queue: before it the page asked for everything at once (44 MB on a first visit), and what the first frame
// cannot do without (her model, the cars) shared the line with sixty files nobody sees yet. Now each file is asked for
// with a word of how soon it is wanted (PRIO):
//   first   the game is not built without it: fetched at once, all together, and read as soon as it has come
//   the rest: the details. They are fetched a few at a time (STREAM.lanes), the most wanted first, and only while no
//           `first` file is on its way (the line is theirs). They are fetched while the map is built (the network works
//           while the processor does), and READ after the first frame, one a frame on the start screen: a model
//           unpacked is a few ms of the frame's own thread, and the start screen's frames are nobody's.
// Why she waits for the details too: each one that comes in while she plays is a long frame she feels (a model
// unpacked, its pictures sent to the video card, a shader built), and there are dozens of them. So the start screen
// waits until they have all come, been read and been drawn once (first-sight.js), and says how much has come («Загружаю
// детали… 63%»): a load as long as it needs, felt once. A file asked for later in play (a city's landmark, a creature
// first met) still comes as a detail, one read every STREAM.read ms, its pictures one a frame; the line top right
// («Догружаю детали… 63%») counts it. A thing whose file has not come is drawn as its view draws it without (a creature
// from plain shapes, she in her low-poly model): each view puts the real thing in when its promise is kept, its
// pictures given to the video card here one a frame before the view gets the model (three.js would send them all in the
// frame the thing is first drawn), its shapes a few a frame as everything is (first-sight.js).
//
// The page's list of the files (index.html #assets, written by serve.js assetsOf) says how big each is, which is how
// the lines count, and its mark: a file is asked for as `<address>?v=<mark>`, and the browser keeps that address for
// good. With no list (a test, another server) the addresses are plain, and with no file asked for the game is whole
// at once.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';

/**
 * How soon a file is wanted: the smaller, the sooner.
 *   first  the game does not begin without it: her low-poly model, the cars, the list of the creatures' models, the
 *          trees' pictures (a tree's material takes another shader when its picture comes: never in play)
 *   hers   her detailed model
 *   near   what is in the picture from the first frame: the trees' pictures, the ground's and the roads', the zone's kit
 *   land   what she comes to: the things of the lands, the beasts, the villas, the chests, the people and the other classes
 *   fx     the pictures of the blows and spells (each has a plain shape until its picture has come)
 *   far    the creatures not yet in sight (one in sight moves up to `near`), the sounds, a city's landmarks
 */
export const PRIO = { first: 0, hers: 1, near: 2, land: 3, fx: 4, far: 5 };
export const STREAM = {
  lanes: 4, // files of the details on their way at once
  read: 100, // ms between two models read while she plays
  guess: 200e3, // bytes a file that is not on the page's list counts for
  every: 250, // ms between two looks at how much has come (the line top right)
  built: 5000, // ms a thing waits for its shader at most (built), poll: ms between two looks at whether the driver has built it
  poll: 10,
};
// the pictures a material may wear (given to the video card before its model is handed to its view)
const WORN = ['map', 'normalMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap'];

/** The page's list of its files: an address → [bytes, mark] (none: no list). */
function listOf() {
  try {
    const el = typeof document !== 'undefined' && document.getElementById('assets'), list = el && el.textContent ? JSON.parse(el.textContent) : null;
    return list && typeof list === 'object' ? list : {};
  } catch {
    return {};
  }
}

export class Stream {
  /** @param {Record<string, [number, string]>} [list]  the page's list of its files (serve.js assetsOf) */
  constructor(list = listOf()) {
    this.list = list;
    /** Every file asked for: `<how it is read> <address>` → its job. @type {Map<string, any>} */
    this.jobs = new Map();
    this.n = 0; // jobs made (the order they were asked in)
    this.live = 0; // jobs not finished
    this.staged = false; // the page's frames read the details (stage); with none (a test of one view) each is read as it comes
    this.begun = false; // the first frame has been drawn: the details may be read
    this.playing = false;
    /** The models that have come and wait to be read, and the pictures that wait to go to the video card. @type {{job:any, go:() => void}[]} */
    this.reads = [];
    /** @type {(() => void)[]} */
    this.ups = [];
    this.lastRead = 0; // ms: when a model was last read
    this.building = 0; // things made of the details on their way into the scene (hold): their code, their shaders
    this.renderer = /** @type {any} */ (null);
    this.scene = /** @type {any} */ (null);
    this.camera = /** @type {any} */ (null);
    this.el = /** @type {HTMLElement | null} */ (null);
    this.next = 0; // ms: when the line is next written
    this.said = ''; // the line as it was last written
    /** @type {(() => void)[]} */
    this.idlers = [];
  }

  /** The address a file is asked for by: with its mark, if the page's list has it (the browser keeps it for good). */
  url(path) {
    const a = this.list[path];
    return a ? `${path}?v=${a[1]}` : path;
  }

  /**
   * A file is wanted. Asked for twice (by two views, or sooner the second time), it is fetched once.
   * @param {string} how  how it is read: two views that read one file differently fetch it each
   * @param {string} path  its address from the page @param {number} prio  PRIO
   * @param {(job:any) => Promise<any>} run  fetches and reads it
   */
  ask(how, path, prio, run) {
    const key = `${how} ${path}`, had = this.jobs.get(key);
    if (had) {
      if (prio < had.prio) ((had.prio = prio), this.pump(), this.turns());
      return had.promise;
    }
    const a = this.list[path], job = { path, prio, size: a ? a[0] : STREAM.guess, got: 0, state: 'wait', n: this.n++, old: false, promise: /** @type {any} */ (null) };
    job.promise = new Promise((ok, fail) => {
      const end = (fn, v) => {
        job.state = 'done';
        this.live--;
        fn(v);
        this.pump();
        if (!this.live) this.rest();
      };
      job.start = () => run(job).then(v => end(ok, v), e => end(fail, e));
    });
    this.jobs.set(key, job);
    this.live++;
    this.pump();
    return job.promise;
  }

  // the files that may start now are started: every `first` one; the details a few at a time, while no `first` is on its way
  pump() {
    let urgent = false, busy = 0;
    const waiting = [];
    for (const j of this.jobs.values()) {
      if (j.state === 'wait' && j.prio === PRIO.first) this.start(j);
      if (j.state === 'net') j.prio === PRIO.first ? (urgent = true) : busy++;
      else if (j.state === 'wait') waiting.push(j);
    }
    if (urgent) return;
    waiting.sort((a, b) => a.prio - b.prio || a.n - b.n);
    for (const j of waiting) {
      if (busy++ >= STREAM.lanes) break;
      this.start(j);
    }
  }

  start(job) {
    job.state = 'net';
    job.start();
  }

  // a file's bytes have come: the line is free for the next
  landed(job) {
    job.state = 'read';
    job.got = job.size;
    this.pump();
  }

  // everything asked for has come: what waited for that is told, and the count begins anew with the next file
  rest() {
    for (const j of this.jobs.values()) j.old = true;
    for (const fn of this.idlers.splice(0)) fn();
  }

  /** Kept when everything the game does not begin without (PRIO.first) has come, or failed. */
  first() {
    return Promise.all([...this.jobs.values()].filter(j => j.prio === PRIO.first && j.state !== 'done').map(j => j.promise.catch(() => {}))).then(() => undefined);
  }

  /** Kept when nothing asked for is on its way or waits to be read (at once, if so now). */
  idle() {
    return this.live ? new Promise(done => this.idlers.push(() => done(undefined))) : Promise.resolve();
  }

  // a file's bytes, counted as they come
  async bytes(job) {
    const res = await fetch(this.url(job.path));
    if (!res.ok) throw new Error(`${res.status} ${job.path}`);
    const reader = res.body && res.body.getReader ? res.body.getReader() : null;
    if (!reader) return res.arrayBuffer();
    const parts = [];
    let n = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      n += value.length;
      job.got = Math.min(n, job.size);
    }
    const all = new Uint8Array(n);
    let at = 0;
    for (const p of parts) (all.set(p, at), (at += p.length));
    return all.buffer;
  }

  // a model's turn to be read: a `first` one at once; a detail after the first frame, in the frames' own time (frame)
  turn(job) {
    if (job.prio === PRIO.first || !this.staged) return Promise.resolve();
    return new Promise(go => this.reads.push({ job, go: () => go(undefined) }));
  }

  // (a model that waits to be read has become `first`: it is read now)
  turns() {
    for (let i = this.reads.length - 1; i >= 0; i--) if (this.reads[i].job.prio === PRIO.first) this.reads.splice(i, 1)[0].go();
  }

  // a model's pictures go to the video card one a frame, before its view is given it (after the first frame: before
  // it everything is sent in the start's own frames, as it was)
  async dress(root) {
    const R = this.renderer;
    if (!R || !R.initTexture || !this.begun) return;
    const pics = new Set();
    root.traverse(o => {
      for (const m of o.isMesh ? [].concat(o.material) : []) for (const k of WORN) if (m[k] && m[k].isTexture) pics.add(m[k]);
    });
    for (const pic of pics) await new Promise(done => this.ups.push(() => (R.initTexture(pic), done(undefined))));
  }

  /**
   * A big picture made here (a texture of many layers) goes to the video card in a frame of its own, before the page
   * wears it: else it goes up in the frame that first draws it, with everything else of that frame (a texture a
   * uniform wears: whenever the first thing that wears it comes, maybe in a fight). On the start screen all that wait
   * go in the next frame. With no video card (a test), kept at once. @returns {Promise<void>}
   */
  send(tex) {
    const R = this.renderer;
    if (!R || !R.initTexture) return Promise.resolve();
    return new Promise(done => this.ups.push(() => (R.initTexture(tex), done(undefined))));
  }

  /**
   * A model (.glb), read by three.js's loader. @param {string} path  its address from the page @param {number} [prio]
   * @returns {Promise<any>}  the loaded glTF; refused if the file did not come or is no model
   */
  glb(path, prio = PRIO.first) {
    return this.ask('glb', path, prio, async job => {
      const data = await this.bytes(job);
      this.landed(job);
      await this.turn(job);
      const g = await new GLTFLoader().parseAsync(data, THREE.LoaderUtils.extractUrlBase(path));
      await this.dress(g.scene);
      return g;
    });
  }

  /** A picture as a texture (three.js's TextureLoader: the caller sets its colours' space, its wrapping). @returns {Promise<THREE.Texture>} */
  pic(path, prio = PRIO.land) {
    return this.ask('pic', path, prio, job => new Promise((ok, fail) => new THREE.TextureLoader().load(this.url(path), ok, undefined, fail)).finally(() => this.landed(job)));
  }

  /** A picture as an image (three.js's ImageLoader). @returns {Promise<any>} */
  image(path, prio = PRIO.land) {
    return this.ask('image', path, prio, job => new Promise((ok, fail) => new THREE.ImageLoader().load(this.url(path), ok, undefined, fail)).finally(() => this.landed(job)));
  }

  /** A file of numbers and words (.json), or null if it is not there. @returns {Promise<any>} */
  json(path, prio = PRIO.first) {
    return this.ask('json', path, prio, job => fetch(this.url(path)).then(r => (r.ok ? r.json() : null)).finally(() => this.landed(job)));
  }

  /** A file's bytes as they are (a sound). @returns {Promise<ArrayBuffer>} */
  raw(path, prio = PRIO.far) {
    return this.ask('raw', path, prio, job => this.bytes(job).finally(() => this.landed(job)));
  }

  /**
   * Work that makes the details into things of the scene (a view's code fetched, then its files asked for, then its
   * shaders built): counted as on its way until it settles, so that the start screen waits for it as for a file
   * (client/loading.js). @template T @param {Promise<T>} work @returns {Promise<T>}  the same promise
   */
  hold(work) {
    this.building++;
    const end = () => void this.building--;
    work.then(end, end);
    return work;
  }

  /** How much of what was asked for since the queue last stood empty has come: bytes, and how many files are left. */
  progress() {
    let got = 0, total = 0, left = 0;
    for (const j of this.jobs.values()) {
      if (j.old) continue;
      total += j.size;
      got += j.state === 'done' ? j.size : Math.min(j.got, j.size);
      if (j.state !== 'done') left++;
    }
    return { got, total, left };
  }

  /**
   * The page's stage, before anything is asked for: from now the details are read in the frames' own time (frame).
   * @param renderer  the video card, for the models' pictures @param {HTMLElement | null} [el]  the line top right
   * @param [scene]  and the scene and its camera, for the shaders of what comes (built) @param [camera]
   */
  stage(renderer, el = null, scene = null, camera = null) {
    this.staged = true;
    this.renderer = renderer;
    this.el = el;
    this.scene = scene;
    this.camera = camera;
  }

  /**
   * Things made of a detail that came while the game runs, before they are put into the scene: kept when their
   * shaders are built. A thing first drawn with a shader nobody has drawn with stops its frame until the driver has
   * built it; asked ahead, the driver builds it beside the frames (prewarm.js does the same for what it finds in the
   * scene once a second: too late for a thing that is in sight the frame it is added). Before the first frame, and
   * where there is no video card, kept at once: the start's own frames build everything.
   * @param {any[]} things  three.js objects, as they will be drawn (their materials on them; instanced if they will be)
   * @returns {Promise<void>}
   */
  built(things) {
    const R = this.renderer;
    if (!R || !R.compile || !R.properties || !this.begun || !this.scene) return Promise.resolve();
    const part = /** @type {any} */ ({ traverse: f => things.forEach(o => o.traverse(f)), traverseVisible() {} });
    let mats;
    try {
      mats = R.compile(part, this.camera, this.scene);
    } catch {
      return Promise.resolve();
    }
    const until = performance.now() + STREAM.built;
    return this.hold(new Promise(done => {
      const wait = () => {
        for (const m of mats) {
          const p = R.properties.get(m).currentProgram;
          if (!p || p.isReady()) mats.delete(m); // (no program: freed with its thing meanwhile)
        }
        if (mats.size && performance.now() < until) setTimeout(wait, STREAM.poll);
        else done(undefined);
      };
      wait();
    }));
  }

  /**
   * Every frame, after it is drawn: one model read (on the start screen; in play one every STREAM.read ms), one
   * picture sent to the video card (on the start screen all that wait), and the line of how much has come.
   * @param {number} now  ms @param {boolean} playing
   */
  frame(now, playing) {
    this.begun = true;
    this.playing = playing;
    for (let n = playing ? 1 : this.ups.length; n > 0 && this.ups.length; n--) this.ups.shift()();
    if (this.reads.length && (!playing || now - this.lastRead >= STREAM.read)) {
      let best = 0;
      for (let i = 1; i < this.reads.length; i++) {
        const a = this.reads[i].job, b = this.reads[best].job;
        if (a.prio < b.prio || (a.prio === b.prio && a.n < b.n)) best = i;
      }
      this.lastRead = now;
      this.reads.splice(best, 1)[0].go();
    }
    if (this.el && now >= this.next) {
      this.next = now + STREAM.every;
      const { got, total, left } = this.progress(), text = left && total ? `Догружаю детали… ${Math.min(99, Math.floor((got / total) * 100))}%` : '';
      if (text !== this.said) {
        this.said = text;
        this.el.hidden = !text;
        if (text) this.el.textContent = text;
      }
    }
  }
}

/** The page's one queue: every loader of the page asks through it. */
export const stream = new Stream();
