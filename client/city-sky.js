// A real city's own sky by day (the old world's: client/old-world-view.js): Warsaw under its low grey cover, not the painted
// blue of the wilds. Laid over the hour's row of a look whose day goes round (client/atmosphere.js `tint`): the sky and the
// haze go to an even grey at the hour's own brightness, the sun pales and weakens, the sky's light grows (soft shadows),
// the far towers fade into a nearer haze. The night keeps its blue. Coming into the city or leaving it, the sky changes
// over `ease` s. The look `low` has no day going round: nothing here runs, its picture is the same.
import * as THREE from 'three';

// cities: how far each city's sky goes to the cover (0..1, by its key: shared/world/real-city.js); ease: s to come and
// go; grey: its colour (sRGB) at the hour's brightness; top: the zenith's brightness to the horizon's (an even cover, a
// little darker overhead); pale: how far the sun's colour goes to white; cut: the share of the sun's light it takes;
// sky: how much stronger the sky's light; band: the share of a low sun's band it hides; haze: the share of the map's
// fog's far edge it brings nearer
export const CITY_SKY = { cities: { warsaw: 0.8 }, ease: 3, grey: 0xc9ccce, top: 0.86, pale: 0.7, cut: 0.6, sky: 0.35, band: 0.7, haze: 0.3 };

const lum = c => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
const GREY = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1);

/**
 * @param {any} atmo  the look on the stage (client/atmosphere.js) @param {THREE.Scene} scene  (its fog)
 * @returns {{ update(city: {key: string} | null): void } | null}  null in a look with no day going round
 */
export function citySky(atmo, scene, V = CITY_SKY) {
  if (!atmo.look.cycle) return null;
  // k: how far the city's cover is on (atmosphere.js builds the hour's row anew when it changes)
  const sky = {
    k: 0,
    put(o) {
      const L = lum(o.fog), day = THREE.MathUtils.smoothstep(L, 0.05, 0.4) * sky.k;
      if (day <= 0) return;
      GREY.set(V.grey).multiplyScalar(L / Math.max(1e-4, lum(GREY.set(V.grey))));
      o.fog.lerp(GREY, day);
      o.zenith.lerp(GREY.multiplyScalar(V.top), day);
      o.sun.lerp(WHITE, V.pale * day);
      o.sunI *= 1 - V.cut * day;
      o.sky *= 1 + V.sky * day;
      o.skyC.lerp(GREY.set(V.grey), day);
      o.bandK *= 1 - V.band * day;
    },
  };
  atmo.tint = sky;
  let last = performance.now();
  return {
    // every frame, after the map's fog is set: the city the camera is in, or none
    update(city) {
      const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000), want = (city && V.cities[city.key]) || 0;
      last = now;
      sky.k += Math.sign(want - sky.k) * Math.min(Math.abs(want - sky.k), dt / V.ease);
      scene.fog.far *= 1 - V.haze * sky.k;
    },
  };
}
