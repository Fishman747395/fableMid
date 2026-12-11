// How the creatures look: the Higgsfield models, low-poly on «Низкие» graphics, detailed on every other preset (gfx.js).
// The plain shapes are no look a player chooses: they are what a creature is drawn in until its model has come, and
// for a kind that has no model (a browser that kept «box» from before is given the models all the same).
//   box:  put together from plain shapes (monster-models.js); every kind has it, nothing is loaded
//   low:  a low-poly model with flat faces and its colours in its corners (as the heroes and the cars are)
//   fine: a detailed model with a painted picture on it
// The models are files, assets/models/mon/<look>/<kind>.glb (made by Higgsfield from a picture, fitted to the game
// by tools/hf/build.py); the same script writes the list of what there is, assets/models/mon/index.json.
// A model is loaded when a creature of its kind is first drawn in its look. Until it has come, and for a kind that
// has no model, the creature is drawn from plain shapes: a creature is never missing from the picture, and no look
// is ever waited for.
import { stream, PRIO } from './stream-loader.js';
import * as THREE from 'three';
import { monsterModel } from './monster-models.js';
import { clone } from '../vendor/addons/utils/SkeletonUtils.js';
import { isForm } from '../shared/subs.js';

// what plays a model that has bones and clips (monster-rig.js) comes after the page's start (tools/load-test.js weighs
// the start), and only such a model waits for it
const rigging = import('./monster-rig.js').catch(() => null);
// so does a spirit's fire (wisp-fx.js): its model is given the flame's shader before that shader is built
const flames = import('./wisp-fx.js').catch(() => null);

export const LOOKS = /** @type {const} */ (['low', 'fine']);
const DIR = 'assets/models/mon';
const FIRST = 'low'; // until the graphics preset is known (useLook)
const WARM = 4000; // ms: how long a model that has come waits for its shader at most

const have = { low: new Set(), fine: new Set() }; // the kinds there is a model of, by look (index.json)
const models = new Map(); // 'low/orc' → its model when it has come; null while it is on its way
// 'fine/yeti' → its clips, how they are played and what plays them, for a model that has bones (monster-rig.js rigOf);
// a kind with none: nothing
const rigs = new Map();
// a copy of a model: one with bones gets a skeleton of its own (a plain clone would move the first one's bones)
const copy = (root, rigged) => (rigged ? clone(root) : root.clone(true));
let look = /** @type {string} */ (FIRST);
let warm = /** @type {((model: any) => any) | null} */ (null);

/**
 * A model that has come is given to `fn` (and those that have come already): the page has its shader built then
 * (game.js), not in the frame a creature of it is first seen: where the game begins no creature may be near (the
 * island), and the first fight would hang.
 */
export function warmLooks(fn) {
  warm = fn;
  for (const m of models.values()) if (m) fn(m);
}

// A spirit is fire: its model gives out light of its own, as its plain shapes do (by night and in a dungeon a matt
// one would be a dark lump), and casts no shadow. by: how much of its own colour it gives out with no light on it.
const GLOW = { kinds: ['wispBlue', 'wispRed'], by: 0.6 };

// A kind with no model of its own drawn in another kind's, its colours multiplied by `tint`: the skeleton pirate is a
// skeleton gone green in the sea (the owner's choice: a skeleton repainted, not a model of Higgsfield's); the ice band's
// wolf and yeti are theirs gone the blue of ice (models of their own: a task for Higgsfield, the owner's to order).
const AS = { pirate: { kind: 'skeleton', tint: 0x9fc9a8 }, ice: { kind: 'wolf', tint: 0xa9d6ff }, snow: { kind: 'yeti', tint: 0xcfe8ff } };

// A kind's forms (shared/config/forms.js: small, grown, huge; a creature's sort 'f1', 'f2', 'f3') are its own model,
// bigger or smaller (the Sim's size of it: the creature's `k`), each form in a tint of its own, so that a growth is
// read at a glance: the small pale and green as a young thing, the grown warm, the huge dark and red, glowing from
// within (glow: the colour it gives out with no light on it, `by` of it): the bigger, the more dangerous. A kind's
// native form has no sort and is the model as it is. A form's look goes by the key 'kind:f2'.
const FORM_LOOK = { f1: { tint: 0xc9eccb }, f2: { tint: 0xffc98f }, f3: { tint: 0xe2a59c, glow: 0xff3010, by: 0.06 } };

// A field boss (shared/field-bosses.js: a creature's `field`, 1 a land's boss, 2 the island's super boss) is its
// kind's model in whatever form or sort it is of, gone dark and angry: a land's boss the dark red of old blood, burning
// red from within; the super boss black-violet, burning violet, the more. (A size is the Sim's: its `k`.) Its look goes
// by its creature's key and '|b1' or '|b2': 'wolf|b1', 'centaur:f1|b1', 'ice|b1'. fire: what a spirit, which is all
// light, burns in (its own picture times a dark tint would be no light at all).
const BOSS_LOOK = { b1: { tint: 0xa84a40, glow: 0xff1800, by: 0.05, fire: 0xff5a3c }, b2: { tint: 0x5c4284, glow: 0x8a20ff, by: 0.08, fire: 0xc070ff } };

/** The key a creature's look goes by: its kind's, its sort's own (SUBS), or its form's ('wolf:f3'); a field boss's: that and '|b1', '|b2'. */
export const lookKey = (kind, sub, field) => (!sub ? kind : isForm(sub) ? kind + ':' + sub : sub) + (field ? '|b' + field : '');
// a key without its boss's part
const plain = key => key.split('|')[0];
/** The kind whose model (and whose fire, whose plain shapes) a look's key is drawn with. */
export const kindOf = key => (AS[plain(key)] ? AS[plain(key)].kind : plain(key).split(':')[0]);
// how a key with no model of its own is drawn: in which kind's model, in what tint (none: it has its own)
const asOf = key => (key.includes('|') ? { kind: kindOf(key), ...BOSS_LOOK[key.split('|')[1]] } : AS[key] || (key.includes(':') ? { kind: key.split(':')[0], ...FORM_LOOK[key.split(':')[1]] } : null));

// another kind's model given colours of its own: its meshes and paints copied (the file is loaded once for both kinds)
function tinted(root, as, rigged) {
  const made = copy(root, rigged), tint = new THREE.Color(as.tint);
  made.traverse(o => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.material.color.multiply(tint);
    o.material.userData.tint = as; // (what it gives out follows when it is made ready: a spirit's fire, a huge one's glow)
  });
  return made;
}

// a low-poly model has no picture to shine with: each face gives out the colour in its corners
function shineByCorners(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vColor.rgb;');
}

// a model as it came, made ready: it casts a shadow; a low-poly one shows its faces flat; a spirit shines
function ready(root, flat, shines) {
  root.traverse(o => {
    if (!o.isMesh) return;
    const M = o.material;
    o.castShadow = !shines;
    if (flat) M.flatShading = true;
    if (shines) {
      M.emissive.setRGB(1, 1, 1);
      M.emissiveIntensity = GLOW.by;
      if (M.map) M.emissiveMap = M.map; // (fine: its picture is what shines)
      else if (M.vertexColors) M.onBeforeCompile = shineByCorners;
    }
    const as = M.userData.tint;
    if (as && shines) M.emissive.multiply(new THREE.Color(as.fire || as.tint)); // (a spirit of another form burns in its tint; a boss in its fire)
    else if (as && as.glow) M.emissive.set(as.glow), (M.emissiveIntensity = as.by);
    if (flat || shines || (as && as.glow)) M.needsUpdate = true;
  });
  return root;
}

// asks for a kind's model in a look, once; asked for again sooner (a creature of the kind is in sight), it moves up
// the queue of the details (stream-loader.js). A model that has come is a creature's look only when its shader is
// built (warm): the frame that first draws it does not wait for the video card's driver.
function fetchModel(l, kind, prio = PRIO.far) {
  const as = asOf(kind), key = l + '/' + kind, file = `${DIR}/${l}/${as ? as.kind : kind}.glb`, shines = GLOW.kinds.includes(kindOf(kind));
  if (models.has(key)) return void (models.get(key) === null && prio < PRIO.far && stream.glb(file, prio).catch(() => {}));
  models.set(key, null);
  stream.glb(file, prio).then(
    async g => {
      const R = g.animations && g.animations.length ? await rigging : null, rig = R ? R.rigOf(g) : null;
      const model = ready(as ? tinted(g.scene, as, !!rig) : g.scene, l === 'low', shines);
      if (rig) rigs.set(key, rig);
      const fire = shines ? await flames : null;
      if (fire) fire.dress(model);
      // (the driver's word is waited for WARM ms at most: a creature is never left in its plain shapes for it)
      Promise.race([Promise.resolve(warm && warm(model)), new Promise(done => setTimeout(done, WARM))]).then(() => models.set(key, model));
    },
    e => (have[l].delete(kindOf(kind)), have[l].delete(kind), console.warn('a creature\'s model did not load:', key, e && e.message)),
  );
}
// every model of the look chosen is asked for at once: changing the look, the plain shapes show for a moment only
const fetchLook = () => look !== 'box' && have[look].forEach(kind => fetchModel(look, kind));

/** Reads the list of the models there are. No list: every creature from plain shapes. */
export async function loadLooks() {
  try {
    const list = (await stream.json(`${DIR}/index.json`)) || {};
    for (const l of Object.keys(have)) have[l] = new Set(list[l] || []);
    for (const [kind, as] of Object.entries(AS)) for (const l of Object.keys(have)) if (have[l].has(as.kind)) have[l].add(kind);
  } catch {}
  fetchLook();
}

/** The look chosen (a creature whose model is not there is drawn from plain shapes all the same: lookOf). */
export const lookNow = () => look;

/**
 * The look the graphics preset asks for: low-poly only on «Низкие» (a weak card), detailed on the others. Not a
 * player's choice: the detailed models are the game's picture, the low-poly ones its cheap fallback. Before or after
 * loadLooks alike (whichever comes second asks for the models).
 * @param {boolean} cheap the preset is «Низкие»
 */
export function useLook(cheap) {
  const l = cheap ? 'low' : 'fine';
  if (l === look) return;
  look = l;
  fetchLook();
}

// is there a model for this key in a look: its own, or its kind's for a form of it (asked for when it is first drawn)
const has = (l, key) => have[l].has(key) || ((key.includes(':') || key.includes('|')) && have[l].has(kindOf(key)));

/**
 * A look that will be wanted soon is asked for now (a pet's next form: the frame it grows up in draws it at once).
 * @param {string} key  lookKey()
 */
export const wantLook = key => void (look !== 'box' && has(look, key) && fetchModel(look, key, PRIO.near));

/** The look a creature of this kind is drawn in right now: a view made in another one is to be made again. */
export const lookOf = kind => (look !== 'box' && models.get(look + '/' + kind) ? look : 'box');

/**
 * A creature of a kind in the look chosen, feet at 0, looking along +z, as high as its kind is.
 * @returns {{model: any, whole: boolean, rig?: {clips: any, marks: any, Player: any}}} whole: a model in one piece (it
 *   has no limbs the view could swing); rig: it has bones: its clips, and `new rig.Player(model, rig)` plays them
 */
export function monsterLook(kind) {
  if (look !== 'box' && has(look, kind)) {
    const model = models.get(look + '/' + kind);
    const rig = rigs.get(look + '/' + kind);
    if (model) return { model: copy(model, !!rig), whole: true, ...(rig ? { rig } : {}) };
    fetchModel(look, kind, PRIO.near);
  }
  return { model: monsterModel(plain(kind).includes(':') ? kindOf(kind) : plain(kind)), whole: false }; // (a form's plain shapes: its kind's; a boss's: its creature's)
}
