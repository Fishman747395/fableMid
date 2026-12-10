// A stand-in for the browser, for a test of the page's own code in Node (tools/page-test.js): a document whose
// elements take anything and do nothing, a canvas that paints nowhere, a store, frames that the test itself calls,
// files read from the folder instead of fetched. No video card: the test gives the game a renderer that draws nothing.
// import './lib/page.js' first, then load the page's module with `await import(...)`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './three.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// a thing that answers any call with itself and any question with a thing like it (a 2D context, a style)
const anything = (own = {}) => {
  const fn = () => self;
  const self = new Proxy(fn, {
    get: (_, k) => (k in own ? own[k] : k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : self),
    set: (_, k, v) => ((own[k] = v), true),
  });
  return self;
};
const context2d = canvas => anything({
  canvas,
  measureText: () => ({ width: 10 }),
  getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
  createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
});
function element(tag) {
  const el = {
    tagName: String(tag).toUpperCase(), style: {}, dataset: {}, children: [], hidden: false, textContent: '', innerHTML: '', width: 300, height: 150,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    appendChild: c => (el.children.push(c), c), append() {}, replaceChildren() {}, remove() {}, setAttribute() {},
    addEventListener() {}, removeEventListener() {}, querySelector: () => element('div'), querySelectorAll: () => [],
    getContext: () => context2d(el), requestPointerLock() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
  };
  if (el.tagName === 'IMG') {
    // A picture is not read here (nothing would draw it): as soon as it is asked for, the page is told that it has
    // come. A model that carries its picture inside (a hero's: three.js's loader waits for it) is built whole.
    const told = { load: [], error: [] };
    el.addEventListener = (kind, fn) => void told[kind]?.push(fn);
    el.removeEventListener = (kind, fn) => void (told[kind] = (told[kind] || []).filter(f => f !== fn));
    Object.defineProperty(el, 'src', { get: () => '', set() { setImmediate(() => told.load.slice().forEach(fn => fn.call(el))); } });
  }
  return el;
}

const byId = new Map();
/** The frames the page has asked for and not been given yet: the test gives them (runFrames). */
export const frames = [];
/** What the page asked the window to tell it (its `addEventListener`): a kind → the listeners. A test calls them. */
export const windowTold = {};
// (the page's language is the game's own: Russian; its look is the plain one, as a browser's that chose it: what
// the page tests count was counted in it, and a test of another look asks for it by the address)
const store = new Map([['gtamid.lang', 'ru'], ['gtamidfable.look', 'low']]);
Object.assign(globalThis, {
  window: globalThis,
  self: globalThis, // (three.js's loader of models asks it for URL, to hand a model's own picture to an <img>)
  document: {
    body: element('body'), documentElement: element('html'), pointerLockElement: null,
    getElementById: id => (byId.has(id) ? byId.get(id) : byId.set(id, element('div')).get(id)),
    createElement: element, createElementNS: (_, tag) => element(tag), addEventListener() {}, querySelectorAll: () => [],
  },
  localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => void store.set(k, String(v)) },
  location: { search: '', href: 'http://localhost/', pathname: '/' },
  devicePixelRatio: 1, innerWidth: 800, innerHeight: 600,
  addEventListener: (kind, fn) => void (windowTold[kind] ||= []).push(fn), removeEventListener() {},
  requestAnimationFrame: fn => frames.push(fn),
  ProgressEvent: class {}, // (three.js tells of a file's loading with it)
  // (a file of the folder, as the page's own server would give it; three.js asks with a Request)
  Request: class {
    constructor(url) {
      this.url = url;
    }
  },
  fetch: async req => {
    const file = path.join(ROOT, String(req.url ?? req).replace(/^\.?\//, ''));
    return fs.existsSync(file) ? new Response(fs.readFileSync(file), { status: 200 }) : new Response('', { status: 404 });
  },
});

/** Gives the page every frame it has asked for, `n` times over, `ms` apart; returns the clock after them. */
export async function runFrames(n, ms, from = 0) {
  let t = from;
  for (let i = 0; i < n; i++) {
    t += ms;
    for (const fn of frames.splice(0)) await fn(t);
    await new Promise(done => setImmediate(done)); // (the page's own awaits go on)
  }
  return t;
}

/**
 * Gives the page frames until every detail it asked for has come and been read (client/stream-loader.js: the other
 * classes' models, the people's, the creatures' come after the first frame, a model a frame).
 * @param game  the page's game (its `details`: the queue) @param {number} t  ms: the frames' clock
 * @returns {Promise<number>}  the clock after them
 */
export async function allDetails(game, t) {
  for (let i = 0; i < 2000 && game.details.live; i++) {
    t = await runFrames(1, 16, t);
    await new Promise(done => setTimeout(done, 2)); // (a file read from the disk, a model unpacked: real time)
  }
  if (game.details.live) throw new Error(`${game.details.live} of the page's details never came`);
  return t;
}

/**
 * Gives the page frames until it lets her in (client/loading.js: every detail come and read, everything drawn once,
 * and that for LOADING.quiet ms). @param game  the page's game @param {number} t  ms: the frames' clock
 * @returns {Promise<number>}  the clock after them
 */
export async function letIn(game, t) {
  for (let i = 0; i < 3000 && !game.loading.done; i++) {
    t = await runFrames(1, 16, t);
    await new Promise(done => setTimeout(done, 2)); // (a file read from the disk, a model unpacked: real time)
  }
  if (!game.loading.done) throw new Error(`the page never let her in: ${game.details.live} files on their way, ${game.details.building} views making their things, ${game.firstSight.waiting} things not drawn yet`);
  await new Promise(done => setImmediate(done)); // (what waited for it goes on)
  return t;
}
