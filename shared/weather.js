// The weather at a step: a storm front that comes over the land and goes, round after round. As the hour is
// (shared/daytime.js), it is a pure function of a count of steps — the room's online, the Sim's alone — and of the
// map's seed: every player of a room sees the same sky, the same rain and the same bolt, and nothing of it goes on
// the wire. No clock, no luck but the seed's.
// It is the picture's only: nothing in the Sim asks it (a wet road grips as a dry one).
import { TICK } from './config/core.js';
import { WEATHER } from './config/weather.js';

export const STATES = ['clear', 'front', 'storm', 'clearing'];

const smooth = (a, b, x) => {
  const q = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return q * q * (3 - 2 * q);
};
// a number 0..1 of two whole numbers and the seed, the same every time
function luck(a, b, seed) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(seed | 0, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Where the states of a round begin (shares of it): the clear weather from 0, then the front, the storm, the clearing. */
export function bounds(K = WEATHER) {
  const P = K.parts, front = 1 - P.front - P.storm - P.clearing;
  return { front, storm: front + P.front, clearing: front + P.front + P.storm };
}

/**
 * The weather of a place in a round, whatever the round's own strength: the page's pictures and the developer's key
 * stand it at one (client/weather.js).
 * @param {number} p  0..1 of a round @param {number} [strength]  how heavy its storm is, 0..1
 * @param {number} [before]  how heavy the storm of the round before was (0: there was none, the ground is dry)
 * @returns {{state:string, part:number, cloud:number, rain:number, wet:number, wind:number, gap:number, strength:number}}
 *   state: one of STATES, part: 0..1 of it; cloud: how closed the sky is (0 a fair day's .. 1 a storm's deck); rain:
 *   0..1; wet: how wet the ground is, 0..1; wind: times the fair day's; gap: how much of the sun comes through the
 *   deck (0..1)
 */
export function weatherOf(p, strength = 1, before = strength, K = WEATHER) {
  const B = bounds(K);
  if (p < B.front) {
    const part = p / B.front;
    return { state: 'clear', part, cloud: 0, rain: 0, wet: (before > 0 ? 1 : 0) * (1 - smooth(0, K.dry, part)), wind: 1, gap: 1, strength };
  }
  if (p < B.storm) {
    const part = (p - B.front) / (B.storm - B.front), cloud = smooth(0, 1, part);
    const rain = strength * K.drizzle[1] * smooth(K.drizzle[0], 1, part);
    return { state: 'front', part, cloud, rain, wet: rain, wind: 1 + (K.wind - 1) * strength * smooth(0, K.gust, part), gap: 1 - (1 - K.gap) * cloud, strength };
  }
  if (p < B.clearing) {
    const part = (p - B.storm) / (B.clearing - B.storm), rain = strength * (K.drizzle[1] + (1 - K.drizzle[1]) * smooth(0, K.rain.in, part));
    return { state: 'storm', part, cloud: 1, rain, wet: Math.max(strength * K.drizzle[1], smooth(0, K.rain.in * 2, part)), wind: 1 + (K.wind - 1) * strength, gap: K.gap, strength };
  }
  const part = (p - B.clearing) / (1 - B.clearing);
  // (the sun breaks through at once, the deck goes slower: for a while the land is lit under a dark sky)
  return { state: 'clearing', part, cloud: 1 - smooth(0.25, 1, part), rain: strength * (1 - smooth(0, K.rain.out, part)), wet: 1, wind: 1 + (K.wind - 1) * strength * (1 - smooth(0, 1, part)), gap: K.gap + (1 - K.gap) * smooth(0, 0.5, part), strength };
}

/**
 * The lightning at a moment: at most one bolt in each slot of time, when the rain is heavy enough.
 * @param {number} t  s of steps @param {number} rain  0..1 @param {number} seed
 * @returns {{flash:number, way:number, shape:number}}  flash: how bright now, 0..1; way: rad, the bearing it struck at
 *   (0 along +z, growing to the left, as a yaw); shape: a number of its own (the bolt's crooks)
 */
export function boltAt(t, rain, seed, K = WEATHER) {
  const F = K.flash, slot = Math.floor(t / F.slot), out = { flash: 0, way: luck(slot, 3, seed) * Math.PI * 2, shape: slot % 97 };
  if (rain < F.from || luck(slot, 1, seed) > F.chance * rain) return out;
  const since = t - slot * F.slot - luck(slot, 2, seed) * F.lead * F.slot, pulse = s => (s < 0 || s > F.life ? 0 : (1 - s / F.life) ** 2);
  out.flash = Math.max(pulse(since), F.again[1] * pulse(since - F.again[0]));
  return out;
}

/**
 * The weather at a step (a fraction of one is welcome: the page draws between two).
 * @param {number} step @param {number} [seed]  the map's
 * @returns {ReturnType<typeof weatherOf> & {round:number, flash:number, way:number, shape:number}}  round: the
 *   round's number; flash, way, shape: the lightning (boltAt)
 */
export function weatherAt(step, seed = 0, K = WEATHER) {
  const t = step * TICK, at = K.first + t / K.cycle, round = Math.floor(at);
  const heavy = n => K.strength[0] + (K.strength[1] - K.strength[0]) * luck(n, 0, seed);
  const w = weatherOf(at - round, heavy(round), round > 0 ? heavy(round - 1) : 0, K);
  return { ...w, round, ...boltAt(t, w.rain, seed, K) };
}

/** The first step from 0 on at which a state begins (a test's, a picture's). @param {string} state  one of STATES @param {number} [part]  0..1 into it */
export function stepOfState(state, part = 0, K = WEATHER) {
  const B = bounds(K), from = { clear: 0, front: B.front, storm: B.storm, clearing: B.clearing }[state], to = { clear: B.front, front: B.storm, storm: B.clearing, clearing: 1 }[state];
  const p = from + (to - from) * part;
  return ((((p - K.first) % 1) + 1) % 1) * K.cycle / TICK;
}
