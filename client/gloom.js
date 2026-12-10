// The sky by the land (VISION.md pillar 3: every land nearer МИД is darker, its sky heavier): the island's gradient
// of darkness (shared/worldgen/cover.js gloomAt: 0 on the south shore .. 1 at МИД) put into the picture of a painted
// look. Laid over the hour's row (client/atmosphere.js `tint`, as a real city's grey sky is: client/city-sky.js): the
// horizon and the haze go from the shore's blue to an ashen grey, then to an ember dusk; the zenith sinks; the sun
// pales and weakens, the sky's light grows instead (the land is lit softly under a sky darker than itself: darker is
// colour, never less to see: CRAFT.md §4); the look's own clouds close over more of the sky and are lit less; the
// haze comes a little nearer. Numbers only: no shader is built when she crosses a border, and nothing jumps there
// (the gradient is smooth over the land; a leap of hers — a portal, a rebirth — is eased over `ease` s).
// The hour stays the room's (shared/daytime.js): this is the place's own colour of that hour, not a later hour.
// The look `low` has no `paint`: this file is not even fetched (client/game.js), its picture is the same.
import * as THREE from 'three';
import { gloomAt } from '../shared/worldgen/cover.js';
import { mapName } from './which-game.js';

// The numbers (the picture's): the green shore's blue day → the grey rot of the lands between → the fire of МИД.
//   ease: s for the whole way after a leap of hers (walking, the land's own gradient is smooth); night:
//   the share of the darkening the night keeps (it is dark already: never less to see); keys: a row a darkness, eased
//   straight to the next: g: the darkness; fog: the hue (sRGB) the horizon and the haze go to at the hour's own
//   brightness, fogK: how far, dim: and times this; top, topK, topDim: the same overhead; sun: the colour the sun's
//   light goes to, sunK: how far, cut: the share of its light taken; sky: the sky's light times this (the land is lit
//   softly from above in the sun's place: it stays readable), skyC, skyK: its colour and how far; exp: the picture's
//   exposure times this; band: the share of a low sun's band hidden; cover: how much more of the sky the look's own
//   clouds take; shade: how much less their lit sides (and the big cumulus's) are lit; glare: the share of the sun's glare taken; haze: the
//   share of the map's fog's far edge it brings nearer.
export const GLOOM_SKY = {
  ease: 4, night: 0.35,
  keys: [
    { g: 0, fog: 0xa6a8ac, fogK: 0, dim: 1, top: 0x5a6070, topK: 0, topDim: 1, sun: 0xf0e8dc, sunK: 0, cut: 0, sky: 1, skyC: 0xb4b8c8, skyK: 0, exp: 1, band: 0, cover: 0, shade: 0, glare: 0, haze: 0 },
    { g: 0.45, fog: 0xa6a8ac, fogK: 0.8, dim: 0.56, top: 0x5a6070, topK: 0.85, topDim: 0.58, sun: 0xf0e8dc, sunK: 0.6, cut: 0.35, sky: 1.35, skyC: 0xb4b8c8, skyK: 0.55, exp: 1.1, band: 0.5, cover: 0.36, shade: 0.4, glare: 0.6, haze: 0.12 },
    { g: 1, fog: 0xb04a2e, fogK: 0.88, dim: 0.18, top: 0x2c2030, topK: 0.92, topDim: 0.2, sun: 0xff7848, sunK: 0.7, cut: 0.5, sky: 1.8, skyC: 0xb098b4, skyK: 0.75, exp: 1.35, band: 0.8, cover: 0.56, shade: 0.7, glare: 0.9, haze: 0.22 },
  ],
};

const lum = c => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
const A = new THREE.Color(), B = new THREE.Color();
const NUMS = ['fogK', 'dim', 'topK', 'topDim', 'sunK', 'cut', 'sky', 'skyK', 'exp', 'band', 'cover', 'shade', 'glare', 'haze'], COLS = ['fog', 'top', 'sun', 'skyC'];

/**
 * The look's gloom at a darkness: the table's row eased straight between the two round it. No three.js colours kept:
 * the colours are [r, g, b] linear. (A test reads it: tools/look-test.js.)
 * @param {typeof GLOOM_SKY} G @param {number} g  0..1 @returns {any}
 */
export function gloomRow(G, g) {
  const K = G.keys;
  let i = 0;
  while (i < K.length - 2 && K[i + 1].g <= g) i++;
  const a = K[i], b = K[i + 1], k = Math.max(0, Math.min(1, (g - a.g) / Math.max(1e-6, b.g - a.g))), o = { g };
  for (const n of NUMS) o[n] = a[n] + (b[n] - a[n]) * k;
  for (const c of COLS) o[c] = A.set(a[c]).lerp(B.set(b[c]), k).toArray();
  return o;
}

// The maps whose sky is their own whatever the place: the darkness by МИД is the island's (the starting world of
// Grapelz lies elsewhere: its city would stand under МИД's sky by its numbers alone).
const OWN_SKY = ['grapelz'];

/**
 * @param {any} atmo  the look on the stage (client/atmosphere.js): a painted one, or nothing is done
 * @param {THREE.Scene} scene  (its fog) @param {string} [search]  the address's query: `?gloom=0.5` stands it (a picture's)
 * @returns {{ g: number, update(x: number, z: number, dt: number): void, dress(u: any, paint: any): void } | null}
 */
export function gloomSky(atmo, scene, search = globalThis.location ? location.search : '', G = GLOOM_SKY) {
  if (!atmo.look.paint || !atmo.look.cycle) return null;
  const stood = new URLSearchParams(search).get('gloom'), fixed = stood === null || !Number.isFinite(Number(stood)) ? (OWN_SKY.includes(mapName()) ? 0 : null) : Math.max(0, Math.min(1, Number(stood)));
  let row = gloomRow(G, 0), first = true;
  const c = new THREE.Color();
  const sky = {
    g: 0,
    k: 0, // (atmosphere.js builds the hour's row anew when it changes)
    /** The hour's row under this land's sky (Atmosphere.at). */
    put(o) {
      if (sky.g <= 0) return;
      // (the night is dark already: it keeps most of its own light, and takes the land's hue)
      const L = lum(o.fog), day = G.night + (1 - G.night) * THREE.MathUtils.smoothstep(L, 0.05, 0.4), dim = k => 1 - (1 - k) * day;
      o.fog.lerp(c.fromArray(row.fog).multiplyScalar(L / Math.max(1e-4, lum(c))), row.fogK).multiplyScalar(dim(row.dim));
      const Z = lum(o.zenith);
      o.zenith.lerp(c.fromArray(row.top).multiplyScalar(Z / Math.max(1e-4, lum(c))), row.topK).multiplyScalar(dim(row.topDim));
      o.band.multiplyScalar(dim(row.dim));
      o.bandK *= 1 - row.band;
      o.sun.lerp(c.fromArray(row.sun), row.sunK * day);
      o.sunI *= 1 - row.cut * day;
      o.sky *= 1 + (row.sky - 1) * day;
      o.skyC.lerp(c.fromArray(row.skyC), row.skyK);
      o.exp *= row.exp;
    },
    /** Every frame, after the map's fog is set, before the weather and the day's light: the land the camera is over. */
    update(x, z, dt) {
      const want = fixed ?? gloomAt(x, z), g = first ? want : sky.g + Math.sign(want - sky.g) * Math.min(Math.abs(want - sky.g), dt / G.ease);
      first = false;
      if (g !== sky.g) {
        sky.g = sky.k = g;
        row = gloomRow(G, g);
      }
      scene.fog.far *= 1 - row.haze;
    },
    /** As the sky is drawn, after the painted look has set the hour's numbers and before the weather's: the heavier cover, the weaker glare. */
    dress(u, paint) {
      u.uGloom.value.set(row.cover, row.shade);
      // (the big cumulus round the horizon: their lit sides as much darker; their bellies are the sky's own colour already)
      if (paint && paint.clouds) paint.clouds.u.uCloudLit.value.multiplyScalar(1 - row.shade);
      if (paint && paint.sun) paint.sun.u.uK.value *= 1 - row.glare;
    },
  };
  atmo.tint = atmo.gloom = sky;
  return sky;
}
