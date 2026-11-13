// The pictures a real city wears: the fronts of its houses and its paving (assets/tex/, packed by tools/textures/pack.py from
// pictures drawn for the game: tools/textures/README.md). One place asks for them, once, the first time a real city is drawn —
// a player who never enters one downloads nothing. With no pictures (the file is not there, the network failed, the graphics
// are set low: client/real-city-pics.js) the city keeps its painted look: every user of these treats "no picture" as the
// usual case, and a picture may go again after it has come.
import * as THREE from 'three';
import { ask } from './real-city-pics.js';

const DIR = 'assets/tex/';
/** @type {Promise<any> | null} */
let info = null;

// What is on the sheet and beside it (tex.json), or null
export function texInfo() {
  if (!info) info = typeof fetch === 'undefined' ? Promise.resolve(null) : fetch(DIR + 'tex.json').then(r => (r.ok ? r.json() : null)).catch(() => null);
  return info;
}

// A picture as a texture in the colours of the screen, sharp at a slant; `done` gets it once it has come
/** @param {string} file @param {(t: THREE.Texture) => void} done */
export function picture(file, done) {
  new THREE.TextureLoader().load(DIR + file, tex => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    done(tex);
  });
}

// A picture's mean colour (0…255 a channel, as the screen's) as the shader counts light
/** @param {THREE.Color} into @param {number[]} mean */
export const meanOf = (into, mean) => into.setRGB(mean[0] / 255, mean[1] / 255, mean[2] / 255, THREE.SRGBColorSpace);

// A picture laid flat and repeated as it is — the ground's, a roof's, a tree's: what a shader needs of it, the same for every
// asker of the name: tex (the picture, null until it has come), on (0, then 1), mean (its mean colour: a shader divides the
// picture by it and so gives a thing its own tone, the picture only its grain), metres (the world one picture covers).
// Asked for the first time somebody wants it.
/** @typedef {{ tex: { value: THREE.Texture | null }, on: { value: number }, mean: { value: THREE.Color }, metres: { value: number } }} Flat */
/** @type {Map<string, Flat>} */
const flats = new Map();
/** @param {string} name @returns {Flat} */
export function flat(name) {
  const u = flats.get(name);
  if (u) return u;
  const made = { tex: { value: null }, on: { value: 0 }, mean: { value: new THREE.Color(0.5, 0.5, 0.5) }, metres: { value: 4 } };
  flats.set(name, made);
  ask(still => texInfo().then(info => {
    const f = info && info.flat && info.flat[name];
    if (f && still()) picture(name + '.jpg', tex => {
      if (!still()) {
        tex.dispose();
        return;
      }
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      meanOf(made.mean.value, f.mean);
      made.metres.value = f.metres;
      made.tex.value = tex;
      made.on.value = 1;
    });
  }), () => {
    made.on.value = 0;
    if (made.tex.value) made.tex.value.dispose();
    made.tex.value = null;
  });
  return made;
}
// (for a thing with no picture: the same shape, never on)
/** @type {Flat} */
export const NO_FLAT = { tex: { value: null }, on: { value: 0 }, mean: { value: new THREE.Color(0.5, 0.5, 0.5) }, metres: { value: 4 } };
