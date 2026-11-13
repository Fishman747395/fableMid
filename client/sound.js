// The sounds of the game.
// The Sim plays nothing and knows of no sound: it tells what happened (sim.events), notes where the blows landed
// (sim.monsters.hits) and holds her state. This module reads the three, as fight-fx.js does for the sparks, and
// plays a file for what is new. So a sound never waits for the Sim nor the Sim for a sound, and a server that runs
// the Sim needs none of this.
// The files are made by Higgsfield (tools/hf/, README) and lie in assets/sound/<name>.mp3. One that has not come
// yet is silence. A browser lets a page make no sound before its user has clicked or pressed a key: `wake()` is
// called then, and only then are the files asked for. Where there is nothing to play with (Node: the page's test)
// nothing is heard, and what would have been played is still noted in `played`.

export const SOUND = {
  vol: 0.5, // how loud everything is, 0..1
  far: 45, // m: a blow this far from her is not heard; the nearer, the louder
  gap: 0.05, // s: a sound is not begun again sooner than this (the five blows of one volley of a rain are one sound)
  bend: 0.06, // each time a sound is played this share higher or lower at most: twenty arrows are not one recording
  keep: 16, // how many of the last sounds played are remembered (`played`)
  dir: 'assets/sound/',
  store: 'gtamidfable.mute', // where the browser keeps that she has switched the sound off
};

// what the Sim told (sim.events) → its sound (a function where the event itself says which)
const TOLD = {
  loose: e => ({ aimed: 'aimed', pierce: 'pierce' })[e.arrow] || 'bow',
  aim: 'aim', rain: 'rain', trapSet: 'trapSet', leap: 'leap', quiver: 'quiver',
  noMana: 'click', noFoe: 'click', noSwap: 'click', class: 'click',
  card: 'card', item: 'item', tamed: 'tamed', tameFail: 'tameFail', petLvl: 'petLvl',
  raid: 'raid', raidOpen: 'guardBreak', died: 'fall',
};
// a blow that landed (sim.monsters.hits), by its kind → its sound; no line: no sound (a burn's bite)
const BLOW = {
  slash: 'cut', heavy: 'heavy', lunge: 'cut', storm: 'cut', phantom: 'cut', pet: 'cut',
  arrow: 'arrowHit', aimed: 'arrowHit', pierce: 'arrowHit', rain: 'arrowHit', trap: 'trapSnap',
};
// a spell she began that the Sim tells nothing of (the blade's): its kind is its file
const SPELL = new Set(['lunge', 'storm', 'phantom']);
const FILES = [...new Set([...Object.values(TOLD).filter(v => typeof v === 'string'), 'aimed', 'pierce', 'bow', ...Object.values(BLOW), ...SPELL, 'crit', 'die', 'swing', 'dash', 'hurt', 'door', 'wanted'])];

const stored = () => {
  try {
    return localStorage.getItem(SOUND.store) === '1';
  } catch {
    return false; // (a browser that keeps nothing: the sound is on)
  }
};

export class Sound {
  /** @param {import('../shared/sim.js').Sim} sim */
  constructor(sim) {
    this.ctx = null; // the browser's player; null until she has clicked, and where there is none
    this.out = null;
    this.clips = new Map(); // a name → its sound, ready to play
    this.last = new Map(); // a name → when it was last begun, s of the player's clock
    /** The last sounds asked for, heard or not. @type {string[]} */
    this.played = [];
    this.mute = stored();
    this.told = sim.told; // the number of the last event heard
    this.seen = sim.monsters.struck; // the number of the last blow heard
    this.was = this.state(sim);
  }

  // what of her state a sound begins with
  state(sim) {
    const h = sim.hero, news = sim.police.news;
    return { swing: h.swing >= 0, rush: !!h.rush, spell: h.spell ? h.spell.kind : '', hurt: h.hurt, inCar: h.inCar, wanted: news && news.kind === 'wanted' ? news.tick : -1 };
  }

  /** She has clicked or pressed a key: the browser lets the page sound from now on. The files are asked for once. */
  wake() {
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx) return;
    if (this.ctx) return void (this.ctx.state === 'suspended' && this.ctx.resume());
    this.ctx = new Ctx();
    this.out = this.ctx.createGain();
    this.out.gain.value = this.mute ? 0 : SOUND.vol;
    this.out.connect(this.ctx.destination);
    for (const name of FILES)
      fetch(`${SOUND.dir}${name}.mp3`)
        .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('none'))))
        .then(bytes => this.ctx.decodeAudioData(bytes))
        .then(clip => this.clips.set(name, clip))
        .catch(() => {}); // (a file that has not come, or that the browser cannot read: silence)
  }

  /** M: the sound off and on. Returns whether it is on. */
  toggle() {
    this.mute = !this.mute;
    if (this.out) this.out.gain.value = this.mute ? 0 : SOUND.vol;
    try {
      localStorage.setItem(SOUND.store, this.mute ? '1' : '0');
    } catch {} // (kept for this visit only)
    return !this.mute;
  }

  /** A sound, `vol` times as loud as it is (0..1). */
  play(name, vol = 1) {
    if (!(vol > 0)) return;
    this.played.push(name);
    if (this.played.length > SOUND.keep) this.played.shift();
    const clip = this.clips.get(name);
    if (!clip || this.mute || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - (this.last.get(name) ?? -1) < SOUND.gap) return;
    this.last.set(name, now);
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    src.buffer = clip;
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * SOUND.bend;
    gain.gain.value = vol;
    src.connect(gain).connect(this.out);
    src.start();
  }

  /** Once a frame: what has happened in the Sim since the last one is heard. */
  update(sim) {
    const h = sim.hero;
    for (const e of sim.events) {
      if (e.n <= this.told) continue;
      const s = TOLD[e.kind];
      if (s) this.play(typeof s === 'function' ? s(e) : s);
    }
    this.told = sim.told;
    // the blows: the further from her, the quieter
    for (const b of sim.monsters.hits) {
      if (b.n <= this.seen) continue;
      const near = 1 - Math.hypot(b.x - h.x, b.z - h.z) / SOUND.far;
      if (BLOW[b.kind]) this.play(BLOW[b.kind], near);
      if (b.crit) this.play('crit', near);
      if (b.fell) this.play('die', near);
    }
    this.seen = sim.monsters.struck;
    // what she has just begun, and what has just befallen her
    const was = this.was, now = (this.was = this.state(sim));
    if (now.swing && !was.swing && h.cls === 'blade') this.play('swing'); // (the archer's shot is told: `loose`)
    if (now.spell !== was.spell && SPELL.has(now.spell)) this.play(now.spell);
    else if (now.rush && !was.rush && !now.spell) this.play('dash');
    if (now.hurt > was.hurt) this.play('hurt');
    if (now.inCar !== was.inCar) this.play('door');
    if (now.wanted !== was.wanted && now.wanted >= 0) this.play('wanted');
  }
}
