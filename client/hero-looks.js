// Which model she is drawn in: the low-poly one every class has (assets/models/hero/<class>.glb), or a detailed one
// (assets/models/hero/fine/<class>.glb: some 30 000 triangles, a smooth body, a picture of 2048 px; made by
// tools/hf/heroes.py from the files of tools/hf/raw/model/hero-fine/). Unlike the creatures (monster-looks.js), the
// heroes are drawn detailed on EVERY preset, «Низкие» too: she and the other players are what everybody looks at
// most, so they look their best for everybody (the owner's choice; ~22 000 triangles more a hero, no draw call more).
// Not a player's choice. A class with no detailed model, or one whose file did not come, is drawn in the low-poly
// one: she is never missing from the picture, and nothing is waited for.
// The low-poly one of her class is loaded before the game begins; the detailed one comes right after (the first of
// the details: late-models.js, stream-loader.js) and takes its place in the frame it has come. Both are skinned
// models with a picture, so the detailed one wears the shader built for the low-poly one: none is built in the game.
import { loadModel } from './hero-model.js';
import { PRIO } from './stream-loader.js';

/** The classes that have a detailed model, and its file. */
export const HERO_FINE = { archer: 'assets/models/hero/fine/archer.glb' };

let cheap = false; // (useHeroLook: only the tools that compare the two models change it)

/**
 * Draw the low-poly models instead (for the tools that compare the two: tools/headless/hero-gl.mjs, page-test).
 * @param {boolean} low  the low-poly ones
 */
export function useHeroLook(low) {
  cheap = low;
}

/** The look chosen: 'low' or 'fine' (a class with no detailed model wears the low-poly one all the same). */
export const heroLookNow = () => (cheap ? 'low' : 'fine');

/**
 * Loads the detailed models. One that is not there is left out without a word (the low-poly one is drawn).
 * @param {Record<string, string>} [files]  a class → its file
 * @returns {Promise<Record<string, any>>}  a class → its loaded glTF
 */
export async function loadFine(files = HERO_FINE) {
  const classes = Object.keys(files), got = await Promise.all(classes.map(cls => loadModel(files[cls], PRIO.hers).catch(() => null)));
  return Object.fromEntries(classes.map((cls, i) => [cls, got[i]]).filter(([, g]) => g && g.scene && g.animations.some(c => c.name === 'idle')));
}
