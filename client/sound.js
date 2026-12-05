// The sounds of the game.
// The Sim plays nothing and knows of no sound: it tells what happened (sim.events), notes where the blows landed
// (sim.monsters.hits) and holds her state. This module reads the three, as fight-fx.js does for the sparks, and
// plays a file for what is new. So a sound never waits for the Sim nor the Sim for a sound, and a server that runs
// the Sim needs none of this.
// The files are made by Higgsfield (tools/hf/, README) and lie in assets/sound/<name>.mp3. One that has not come
// yet is silence. A browser lets a page make no sound before its user has clicked or pressed a key: `wake()` is
// called then, and only then are the files asked for. Where there is nothing to play with (Node: the page's test)
// nothing is heard, and what would have been played is still noted in `played`.
// A recording comes as it happened to come out: one begins after half a second of silence (a blow heard that late
// is another blow's), one is a whisper and one a shout. So each is measured once, when it has come (`fit`): it is
// played from where its sound really begins, and as loud at its loudest as every other.
import { stream, PRIO } from './stream-loader.js';
import { DROPS } from '../shared/config/bestiary.js';
import { TICK } from '../shared/config/core.js';

export const SOUND = {
  vol: 0.1, // how loud everything is, 0..1 (quiet: the clips are loud, and a fight plays many at once)
  limit: { at: -24, ratio: 12 }, // dB, x: a limiter after it, so that many sounds at once never sum into a blast
  far: 45, // m: a blow this far from her is not heard; the nearer, the louder
  gap: 0.05, // s: a sound is not begun again sooner than this (the five blows of one volley of a rain are one sound)
  bend: 0.06, // each time a sound is played this share higher or lower at most: twenty arrows are not one recording
  keep: 16, // how many of the last sounds played are remembered (`played`)
  // a sound begins where it first reaches the share `begin` of its loudest; `lead` s before that are kept (its
  // attack); its loudest is brought to `peak` (1: as loud as can be), but it is made `most` times louder at most (a
  // recording of nothing stays nothing: it is not turned into a hiss); it comes in over `soft` s (no click)
  fit: { begin: 0.4, lead: 0.03, peak: 0.8, most: 12, soft: 0.004 },
  dir: 'assets/sound/',
  store: 'gtamidfable.mute', // where the browser keeps that she has switched the sound off
};

// what the Sim told (sim.events) → its sound (a function where the event itself says which)
const TOLD = {
  loose: e => ({ aimed: 'aimed', pierce: 'pierce', heart: 'aimed' })[e.arrow] || 'bow',
  aim: 'aim', rain: 'rain', trapSet: 'trapSet', leap: 'leap', quiver: e => QUIVER[e.el], roll: 'dash',
  // the assassin's (assassin.js)
  stealth: 'stealth', shadow: 'shadowStep', smoke: 'smoke', finisher: 'finisher', venom: 'poison', doom: 'deathMark', doomEnd: 'deathBlow', noAim: 'click', noMarks: 'click', noCalm: 'click',
  // the healer's (healer.js)
  bolt: 'bolt', heal: e => (e.great ? 'grace' : e.hp > 0 ? 'heal' : ''), grace: 'graceCast', renew: 'renew', ward: 'ward', wardEnd: e => (e.broke ? 'wardBreak' : ''),
  purge: 'purge', raised: 'raise', haven: 'haven', kept: 'grace', whole: 'click', noFallen: 'click',
  surge: 'dash', push: 'purge', // Лерони's (kinetic.js): her flight at a creature, the wave of her push (stand-ins until she has her own)
  noMana: 'click', noFoe: 'click', noSwap: 'click', class: 'click',
  // (a card or a cube taken from the ground is heard as it reaches her, by its rarity: `took`, from loot-fx.js; their
  // news, `card` and `cube`, would be heard twice, and online a moment later)
  item: 'item', tamed: 'tamed', tameFail: 'tameFail', petLvl: 'petLvl', petGrew: 'tamed', // (it has grown up, pet.js: as a taming won)
  enchanted: 'petLvl', enchantFail: 'tameFail', // (enchanting, enchant.js: the anvil's like a level won or a try lost)
  raid: 'raid', raidOpen: 'guardBreak', died: 'fall',
  runDown: 'heavy', tramHit: 'heavy', // (her car into a person of the street: peds.js; into a tram: trams.js)
  dive: 'dash', slam: 'featSlam', // her plunge (aerial.js): the dive, the ground struck as she lands
  // a creature's trick (feats.js), heard from where it is: a growl as it is wound up (a howl is its own), then the trick
  feat: e => (e.sort === 'howl' ? FEAT.howl : 'featWarn'),
  featGo: e => (e.sort === 'howl' ? '' : FEAT[e.sort]),
};
// winning (a level, a lesson learnt, a task done, a chest opened): chords of the sounds there are, played higher or
// lower as LAND and TOOK below do ([its file, how loud, how high]); none has a file of its own until the owner brings one
const WON = {
  lvlUp: [['tamed', 0.8, 0.84], ['raise', 0.6, 1.12]],
  noobDone: [['tamed', 0.45, 1.5]],
  questDone: [['tamed', 0.75, 1], ['renew', 0.4, 1.12]],
  sideDone: [['tamed', 0.6, 1.2]],
  chest: [['raise', 0.5, 1.3], ['crit', 0.3, 0.7]],
  noobChest: [['raise', 0.5, 1.3], ['crit', 0.3, 0.7]],
};
// a thing, a card, a cube that lands out of its arc (shared/drops.js), and one that reaches her as she takes it
// (client/loot-fx.js), by its tier 1..5: [its file, how loud, how high it is played (its speed: 2 is an octave
// up)], one or two at once. The rarer, the louder, the richer and the deeper: a common thing ticks, a blue one chimes,
// a gold one rings out over a swell. Stand-ins of the sounds there are until the owner brings her own (the old
// stand-ins, `item`, `card`, `petLvl`, are takes of hiss, all but silent): `crit`'s high ping played low, `tamed`'s
// chime, `renew`'s shimmer, `raise`'s swell.
const LAND = [[], [['crit', 0.2, 0.55]], [['crit', 0.28, 0.66]], [['tamed', 0.42, 1.5]], [['tamed', 0.55, 1.26]], [['tamed', 0.7, 1.05], ['renew', 0.35, 0.9]]];
const TOOK = [[], [['crit', 0.3, 0.74]], [['crit', 0.38, 0.86]], [['tamed', 0.55, 1.36], ['renew', 0.3, 1.25]], [['tamed', 0.7, 1.14], ['renew', 0.4, 1.05]], [['tamed', 0.9, 0.92], ['raise', 0.75, 1]]];
const FEAT = { leap: 'featLeap', charge: 'featCharge', slam: 'featSlam', blink: 'featBlink', howl: 'featHowl' };
const QUIVER = { fire: 'quiverFire', ice: 'quiverIce', venom: 'quiverVenom' }; // her quiver's new element: a flame, a crackle of ice, a hiss
// How loud a sound is among the others (1 where it has no line): what comes with every click of hers is quieter than
// what comes once in a fight.
const LOUD = { bolt: 0.55, boltHit: 0.7, renew: 0.6, graceCast: 0.6, swing: 0.45, swingHeavy: 0.6, jump: 0.3, click: 0.4, bow: 0.6, arrowHit: 0.7, dagger: 0.7, cut: 0.8, dash: 0.6, leap: 0.6, aim: 0.5, trapSet: 0.6, quiverFire: 0.55, quiverIce: 0.55, quiverVenom: 0.55 };
// s of a sound that are played, where its recording is longer than what it is the sound of (the last third goes out)
const LONG = { bolt: 0.5, boltHit: 0.45, leap: 0.45, jump: 0.3, swing: 0.35, swingHeavy: 0.5, dash: 0.45, quiverFire: 0.7, quiverVenom: 0.7 };
// a blow that landed (sim.monsters.hits), by its kind → its sound; no line: no sound (a burn's bite)
const BLOW = {
  slash: 'cut', heavy: 'heavy', lunge: 'cut', storm: 'cut', phantom: 'cut', pet: 'cut', plunge: 'heavy', surge: 'heavy', push: 'heavy',
  arrow: 'arrowHit', aimed: 'arrowHit', heart: 'arrowHit', pierce: 'arrowHit', rain: 'arrowHit', trap: 'trapSnap',
  stab: 'dagger', // (her finisher and the end of her mark of death are told: their sounds are the events')
  bolt: 'boltHit',
};
// a spell she began that the Sim tells nothing of (the blade's): its kind is its file
const SPELL = new Set(['lunge', 'storm', 'phantom']);
// What is heard all the time in a place, by how deep she is in it: a long file played round and round, each round
// coming in over `fade` s as the one before goes out; and now and then, `every` s apart, one of its calls.
const AIR = { forestAir: { fade: 1.5, vol: 0.8, calls: ['forestBird1', 'forestBird2', 'forestPecker'], every: [5, 14], callVol: 0.5, from: 0.3 } };
const FILES = [...new Set([...Object.values(TOLD).filter(v => typeof v === 'string'), ...[...LAND, ...TOOK].flatMap(row => row.map(l => l[0])), ...Object.values(FEAT), ...Object.values(QUIVER), 'grace', 'heal', 'wardBreak', 'featWarn', 'aimed', 'pierce', 'bow', ...Object.values(BLOW), ...SPELL, 'crit', 'die', 'swing', 'swingHeavy', 'jump', 'dash', 'hurt', 'door', 'wanted', ...Object.keys(AIR), ...Object.values(AIR).flatMap(a => a.calls)])];

/**
 * Where a recording's sound begins and how many times louder it is to be played (SOUND.fit).
 * @param {{getChannelData:(i:number) => Float32Array, sampleRate:number}} clip  @returns {{from:number, gain:number}}
 */
export function fit(clip) {
  const F = SOUND.fit, data = clip.getChannelData(0);
  let peak = 0, first = 0;
  for (let i = 0; i < data.length; i++) if (Math.abs(data[i]) > peak) peak = Math.abs(data[i]);
  if (!(peak > 0)) return { from: 0, gain: 1 };
  while (Math.abs(data[first]) < peak * F.begin) first++;
  return { from: Math.max(0, first / clip.sampleRate - F.lead), gain: Math.min(F.most, F.peak / peak) };
}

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
    this.fits = new Map(); // a name → where its sound begins and how much louder it is played (`fit`)
    this.last = new Map(); // a name → when it was last begun, s of the player's clock
    /** The last sounds asked for, heard or not. @type {string[]} */
    this.played = [];
    this.mute = stored();
    /** How loud each place's air is asked to be now, heard or not (0..1). @type {Record<string, number>} */
    this.airs = {};
    this.loops = new Map(); // a place's air → its own volume knob, and when its next round and its next call begin
    this.told = sim.told; // the number of the last event heard
    this.seen = sim.monsters.struck; // the number of the last blow heard
    this.landed = sim.drops.next - 1; // the number of the last drop heard landing
    this.was = this.state(sim);
  }

  // what of her state a sound begins with
  state(sim) {
    const h = sim.hero, news = sim.police.news;
    return { swing: h.swing >= 0, rush: !!h.rush && !h.rush.step, spell: h.spell ? h.spell.kind : '', hurt: h.hurt, inCar: h.inCar, air: h.air, again: h.again, wanted: news && news.kind === 'wanted' ? news.tick : -1 };
  }

  /** She has clicked or pressed a key: the browser lets the page sound from now on. The files are asked for once. */
  wake() {
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx) return;
    if (this.ctx) return void (this.ctx.state === 'suspended' && this.ctx.resume());
    this.ctx = new Ctx();
    this.out = this.ctx.createGain();
    this.out.gain.value = this.mute ? 0 : SOUND.vol;
    const limit = this.ctx.createDynamicsCompressor();
    limit.threshold.value = SOUND.limit.at;
    limit.ratio.value = SOUND.limit.ratio;
    this.out.connect(limit).connect(this.ctx.destination);
    for (const name of FILES)
      stream.raw(`${SOUND.dir}${name}.mp3`, PRIO.far)
        .then(bytes => this.ctx.decodeAudioData(bytes))
        .then(clip => (AIR[name] || this.fits.set(name, fit(clip)), this.clips.set(name, clip))) // (a place's air goes round whole, as it is)
        .catch(() => {}); // (a file that has not come, or that the browser cannot read: silence)
  }

  /** N: the sound off and on. Returns whether it is on. */
  toggle() {
    this.mute = !this.mute;
    if (this.out) this.out.gain.value = this.mute ? 0 : SOUND.vol;
    try {
      localStorage.setItem(SOUND.store, this.mute ? '1' : '0');
    } catch {} // (kept for this visit only)
    return !this.mute;
  }

  /** A sound, `vol` times as loud as it is (0..1), `rate` times as fast (and as high). */
  play(name, vol = 1, rate = 1) {
    if (!(vol > 0)) return;
    this.played.push(name);
    if (this.played.length > SOUND.keep) this.played.shift();
    const clip = this.clips.get(name);
    if (!clip || this.mute || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - (this.last.get(name) ?? -1) < SOUND.gap) return;
    this.last.set(name, now);
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain(), F = this.fits.get(name) || { from: 0, gain: 1 };
    const loud = vol * F.gain * (LOUD[name] ?? 1), long = LONG[name];
    src.buffer = clip;
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * SOUND.bend);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(loud, now + SOUND.fit.soft);
    if (long) {
      gain.gain.setValueAtTime(loud, now + long * 0.67);
      gain.gain.linearRampToValueAtTime(0, now + long);
    }
    src.connect(gain).connect(this.out);
    src.start(now, F.from);
    if (long) src.stop(now + long); // (after its start: a stop before it throws, and the sound was lost)
  }

  /**
   * The air of a place (the forest's wind and birds), `deep` in it (0: out of it, 1: deep inside). Called every frame.
   * @param {string} name  its file @param {number} deep
   */
  air(name, deep) {
    const A = AIR[name], clip = this.clips.get(name);
    this.airs[name] = deep;
    if (!clip || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx, now = ctx.currentTime;
    let a = this.loops.get(name);
    if (!a) {
      a = { knob: ctx.createGain(), next: 0, call: now + A.every[0] };
      a.knob.gain.value = 0;
      a.knob.connect(this.out);
      this.loops.set(name, a);
    }
    a.knob.gain.setTargetAtTime(deep * A.vol, now, 0.3); // (it follows her in a third of a second, with no click)
    if (deep <= 0) return;
    if (now >= a.next) {
      // one round: in over `fade` s, out over its last `fade` s; the next begins as this one goes out
      const src = ctx.createBufferSource(), env = ctx.createGain(), end = now + clip.duration;
      src.buffer = clip;
      env.gain.setValueAtTime(0, now);
      env.gain.linearRampToValueAtTime(1, now + A.fade);
      env.gain.setValueAtTime(1, end - A.fade);
      env.gain.linearRampToValueAtTime(0, end);
      src.connect(env).connect(a.knob);
      src.start(now);
      a.next = end - A.fade;
    }
    if (now >= a.call && deep > A.from) {
      this.play(A.calls[(Math.random() * A.calls.length) | 0], deep * A.callVol);
      a.call = now + A.every[0] + Math.random() * (A.every[1] - A.every[0]);
    }
  }

  // what was told after the event number `told`; one that says where it was is the quieter the further from her
  hear(events, told, h) {
    for (const e of events) {
      if (e.n <= told) continue;
      const s = TOLD[e.kind];
      const name = typeof s === 'function' ? s(e) : s;
      if (name) this.play(name, e.x === undefined ? 1 : 1 - Math.hypot(e.x - h.x, e.z - h.z) / SOUND.far);
      for (const [file, vol, rate] of WON[e.kind] || []) this.play(file, vol, rate);
    }
  }

  // the drops that have just ended their arc (after the number `landed`; all fly as long, so they land in their order)
  land(sim) {
    const h = sim.hero, D = sim.drops, fly = Math.round(DROPS.fly / TICK);
    for (const d of D.list) {
      if (d.id <= this.landed || sim.tick - d.at < fly) continue;
      this.landed = d.id;
      const near = 1 - Math.hypot(d.x - h.x, d.z - h.z) / SOUND.far;
      for (const [name, vol, rate] of LAND[d.tier]) this.play(name, vol * near, rate);
    }
  }

  /** A thing, a card, a cube of a tier 1..5 has just reached her (client/loot-fx.js). */
  took(tier) {
    for (const [name, vol, rate] of TOOK[tier]) this.play(name, vol, rate);
  }

  // the blows that landed after the number `seen`: the further from her, the quieter
  blows(hits, seen, h) {
    for (const b of hits) {
      if (b.n <= seen) continue;
      const near = 1 - Math.hypot(b.x - h.x, b.z - h.z) / SOUND.far;
      if (BLOW[b.kind]) this.play(BLOW[b.kind], near);
      if (b.crit) this.play('crit', near);
      if (b.fell) this.play('die', near);
    }
  }

  /**
   * What another player did and the blows she dealt (online: client/online.js), heard from where she is.
   * @param view  her game's face (link.js Other) @param {{told:number, struck:number}} heard  what of hers was heard already
   * @param {{x:number, z:number}} me  where she who hears is
   */
  other(view, heard, me) {
    this.hear(view.events, heard.told, me);
    heard.told = view.told;
    this.blows(view.monsters.hits, heard.struck, me);
    heard.struck = view.monsters.struck;
  }

  /** Once a frame: what has happened in the Sim since the last one is heard. */
  update(sim) {
    const h = sim.hero;
    this.hear(sim.events, this.told, h);
    this.told = sim.told;
    this.blows(sim.monsters.hits, this.seen, h);
    this.seen = sim.monsters.struck;
    this.land(sim);
    // what she has just begun, and what has just befallen her
    const was = this.was, now = (this.was = this.state(sim));
    // (the blade, whose third cut of a chain is the heavy one, and the assassin's daggers; the archer's shot and the
    // healer's and the warlock's bolts are told as they leave: `loose`, `bolt`, `shade`)
    if (now.swing && !was.swing && h.cls !== 'archer' && h.cls !== 'healer' && h.cls !== 'warlock') this.play(h.cls === 'blade' && h.combo === 2 ? 'swingHeavy' : 'swing');
    // (off the ground by her own leap, not by a fall off an edge; and once more in the air)
    if (!h.inCar && ((now.air && !was.air && h.vy > 0) || now.again < was.again)) this.play('jump');
    if (now.spell !== was.spell && SPELL.has(now.spell)) this.play(now.spell);
    else if (now.rush && !was.rush && !now.spell) this.play('dash');
    if (now.hurt > was.hurt) this.play('hurt');
    if (now.inCar !== was.inCar) this.play('door');
    if (now.wanted !== was.wanted && now.wanted >= 0) this.play('wanted');
  }
}
