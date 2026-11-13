// How the creatures look: three looks of the same creatures, changed with a key (V) while the game is played.
//   box:  put together from plain shapes (monster-models.js); every kind has it, nothing is loaded
//   low:  a low-poly model with flat faces and its colours in its corners (as the heroes and the cars are)
//   fine: a detailed model with a painted picture on it
// The models are files, assets/models/mon/<look>/<kind>.glb (made by Higgsfield from a picture, fitted to the game
// by tools/hf/build.py); the same script writes the list of what there is, assets/models/mon/index.json.
// A model is loaded when a creature of its kind is first drawn in its look. Until it has come, and for a kind that
// has no model, the creature is drawn from plain shapes: a creature is never missing from the picture, and no look
// is ever waited for.
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { monsterModel } from './monster-models.js';

export const LOOKS = /** @type {const} */ (['box', 'low', 'fine']);
export const LOOK_NAME = { box: 'из простых фигур', low: 'low-poly модели', fine: 'детальные модели' };
const DIR = 'assets/models/mon';
const KEPT = 'gtamidfable.look'; // the look chosen is kept in this browser (it is the picture's, not the game's)
const FIRST = 'low'; // the look of a first visit: the one the heroes and the cars are made in

const have = { low: new Set(), fine: new Set() }; // the kinds there is a model of, by look (index.json)
const models = new Map(); // 'low/orc' → its model when it has come; null while it is on its way
let look = /** @type {string} */ (FIRST);

// a model as it came, made ready: it casts a shadow; a low-poly one shows its faces flat
function ready(root, flat) {
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    if (flat) (o.material.flatShading = true), (o.material.needsUpdate = true);
  });
  return root;
}

// asks for a kind's model in a look, once
function fetchModel(l, kind) {
  const key = l + '/' + kind;
  if (models.has(key)) return;
  models.set(key, null);
  new GLTFLoader().loadAsync(`${DIR}/${key}.glb`).then(
    g => models.set(key, ready(g.scene, l === 'low')),
    e => (have[l].delete(kind), console.warn('a creature\'s model did not load:', key, e && e.message)),
  );
}
// every model of the look chosen is asked for at once: changing the look, the plain shapes show for a moment only
const fetchLook = () => look !== 'box' && have[look].forEach(kind => fetchModel(look, kind));

/** Reads the list of the models there are, and the look kept in this browser. No list: every creature from plain shapes. */
export async function loadLooks() {
  try {
    const res = await fetch(`${DIR}/index.json`), list = res.ok ? await res.json() : {};
    for (const l of Object.keys(have)) have[l] = new Set(list[l] || []);
  } catch {}
  let kept = null;
  try {
    kept = localStorage.getItem(KEPT);
  } catch {}
  look = LOOKS.includes(kept) ? kept : FIRST;
  fetchLook();
}

/** The look chosen (a creature whose model is not there is drawn from plain shapes all the same: lookOf). */
export const lookNow = () => look;

/** The next look in turn; it is kept. @returns {string} the look chosen now */
export function nextLook() {
  look = LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length];
  try {
    localStorage.setItem(KEPT, look);
  } catch {}
  fetchLook();
  return look;
}

/** The look a creature of this kind is drawn in right now: a view made in another one is to be made again. */
export const lookOf = kind => (look !== 'box' && models.get(look + '/' + kind) ? look : 'box');

/**
 * A creature of a kind in the look chosen, feet at 0, looking along +z, as high as its kind is.
 * @returns {{model: any, whole: boolean}} whole: a model in one piece (it has no limbs the view could swing)
 */
export function monsterLook(kind) {
  if (look !== 'box' && have[look].has(kind)) {
    const model = models.get(look + '/' + kind);
    if (model) return { model: model.clone(true), whole: true };
    fetchModel(look, kind);
  }
  return { model: monsterModel(kind), whole: false };
}
