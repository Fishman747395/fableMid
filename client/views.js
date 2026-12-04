// What moves, drawn: the hero, the cars, the dummies. A view reads the Sim's state and shows it; it decides nothing.
// The places it is given are already blended between two steps of the Sim (client/main.js), so it only eases what
// the Sim does not have: a step up a kerb under her feet, the car's body on its springs.
import * as THREE from 'three';
import { DUMMY, HERO, JUMP, ROLL, SLASH } from '../shared/config/core.js';
import { ARCHER, HEALER, spellOf } from '../shared/config/classes.js';
import { CARFLY, OWN_CAR, TRAFFIC } from '../shared/config/vehicles.js';
import { carLand } from '../shared/map.js';
import { loadModel } from './hero-model.js';
import { gripOf } from './hero-grip.js';
import { CUT, cutTime } from './cut-curve.js';
import { heroLookNow } from './hero-looks.js';
import { HeroLife, IDLE } from './hero-life.js';
import { HeroAnim } from './hero-anim.js';
import { HeroGait } from './hero-gait.js';
import { HeroFlinch } from './hero-flinch.js';
import { SPLIT, Waist, armsOf, lowOf, upOf } from './hero-split.js';
import { stream } from './stream-loader.js';
import { clone } from '../vendor/addons/utils/SkeletonUtils.js';

// Her model, by her class: made with Higgsfield and fitted by tools/hf/heroes.py (bones, the five clips this view
// plays: idle, walk, run, jump, attack; what she holds is bound to her hand). The summoner's model waits beside
// them: a class gets its line here when it is in CLASSES. A class may have a detailed model too, drawn on every
// graphics preset above «Низкие» (hero-looks.js HERO_FINE); standing, she is alive (hero-life.js).
export const HERO_MODELS = {
  blade: 'assets/models/hero/blade.glb', archer: 'assets/models/hero/archer.glb', assassin: 'assets/models/hero/assassin.glb', healer: 'assets/models/hero/healer.glb',
  warlock: 'assets/models/hero/warlock.glb',
  kinetic: 'assets/models/hero/blade.glb', // (BORROWED)
};
// A class whose own model is not made yet wears another's (Лерони the blade's body; her katana is hidden: LIGHT).
export const BORROWED = { kinetic: 'blade' };
// A class whose weapon is light, drawn by its own module (kinetic-fx.js): the thing her model holds is not drawn, but
// where it is still says where her blade of light is (`held`).
const LIGHT = new Set(['kinetic']);
// The classes whose blow is the katana's cut (the blade's clip): shown wound up and let go (cut-curve.js).
const KATANA = new Set(['blade', 'kinetic']);
// The clips of the three cuts of her chain, by the cut's place in it (h.combo): tools/hf/hero-cuts.py adds them.
const CHAIN = ['cut1', 'cut2', 'cut3'];
/** Where in each of her chain's clips its cut begins and lands: the model's own word (its scene's extras, a JSON text). */
function cutsOf(scene) {
  try {
    return JSON.parse(scene.userData.cuts || '{}');
  } catch {
    return {}; // (a word spoiled: her cuts are shown by the curve's own numbers)
  }
}
// A class that can be unseen (the assassin's stealth: hero.unseen) is drawn seen-through then, this much of her left.
// Its model is drawn as a see-through thing from the start, whole: so its shader is the one built ahead, and the
// first time she hides builds nothing (a material that becomes see-through in the game needs another shader).
const UNSEEN = { assassin: 0.3 };
// a model that has no clip of its own for what she does plays the nearest it has
const SPARE = { run: 'walk', jump: 'idle' };
const FADE = 0.15; // s: one clip blends into the next
const LEGS = ['walk', 'run']; // the clips of her going
// Her walk and her run are a runner's with empty hands: her arms pump, and what she holds is flung about (the bow
// over her head at every stride). She carries it instead: this share of her arms is her standing pose's as she goes
// (by her class; `other`: the rest), the rest her run's. Her legs and her body are the run's wholly.
const CARRY = { archer: 0.8, other: 0.4 };
// As the game begins every class's model is drawn for `frames` frames, `under` m under her feet where nobody sees it:
// its shape, its picture and its shader go to the video card while the start screen stands, not in the frame she
// first becomes that class (first-sight.js does not find them: a skinned mesh is never culled, a hidden one never drawn).
const WARM = { frames: 3, under: 5 };
const SPIN = 16; // rad/s: how fast she spins in the storm
// her second jump, in the air, is a somersault: one turn forward in `time` s, round a point `at` of her height up
// her body (not round her feet: she would swing like a door)
const FLIP = { time: 0.5, turns: 1, at: 0.5 };
const CLIMB = { at: 0.45 }; // the share of her jump's clip she is held at in a move of parkour (her limbs are hero-climb.js')
// her roll aside (the Sim's: ROLL) is drawn as one turn over her side, round the same point, in the roll's own time
const STEP = 18; // a second: her feet take a kerb this fast (not in one frame)
const KINK = { rise: 0.1, steep: 1.5 }; // a rise of her feet in one frame of more than `rise` m, steeper than `steep` (rise / run), is a step, not a slope
const TILT = 18; // a second: a car's body takes a new slope this fast (the foot of a ramp is a kink)
const NOSE = { up: 0.45, down: 0.3 }; // rad: in the air its nose points along its flight, no more than this
// the car's body: its springs settle at `spring` a second; it rolls `roll` rad for each m/s² of a bend and pitches
// `pitch` rad for each m/s² of the engine or the brakes, `max` rad at most
const BODY = { spring: 12, roll: 0.0035, pitch: 0.0022, max: 0.07 };
const DECK = 1; // m over the ground: higher than this a car stands on a bridge (no kerbs under its wheels there)
// a police car's two lamps: lit and dark, each; how many times a second they change places on a chase
const SIREN = { red: [0xff2222, 0x3a0808], blue: [0x2a55ff, 0x080c3a], rate: 4 };
const DUMMY_LOOK = { straw: 0xd9b66b, wood: 0x7a5533, hit: 0xff5a3c, fall: 9 }; // fall: a second, how fast it tips over and gets up

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

/**
 * Loads what the game does not begin without: the hero's low-poly model of the classes given (the class she is) and a
 * car of every kind (packed, all ten are 0.3 MB). The other classes' models and the detailed ones come after the game
 * has begun (late-models.js): `hero` and `fine` are filled as they come.
 * @param {string[]} classes
 * @returns {Promise<{hero:Record<string, any>, fine:Record<string, any>, cars:Map<string, any>}>}
 */
export async function loadModels(classes) {
  classes = classes.filter(k => HERO_MODELS[k]);
  const kinds = Object.keys(TRAFFIC), files = [...classes.map(k => HERO_MODELS[k]), OWN_CAR.glb, ...kinds.map(k => TRAFFIC[k])];
  const all = await Promise.all(files.map(f => loadModel(f))), heroes = all.splice(0, classes.length), [hers, ...cars] = all;
  return { hero: Object.fromEntries(classes.map((k, i) => [k, heroes[i]])), fine: {}, cars: new Map([['hers', hers], ...kinds.map((k, i) => /** @type {[string, any]} */ ([k, cars[i]]))]) };
}

const shadows = root => root.traverse(o => o.isMesh && (o.castShadow = true));
/** The materials of a class that becomes see-through (UNSEEN), made so from the start: a material made so mid-game takes another shader. @returns {any[]} */
function unseen(cls, root) {
  /** @type {any[]} */
  const mats = [];
  if (UNSEEN[cls]) root.traverse(o => o.isMesh && mats.push(...[].concat(o.material)));
  for (const m of mats) m.transparent = true;
  return mats;
}

/** Her poses in parkour (hero-climb.js HeroClimb), once its code has come (late-models.js): until then she holds her clip's pose. */
let Climb = null;
/** @param C  hero-climb.js HeroClimb */
export const climbsBy = C => void (Climb = C);

export class HeroView {
  /**
   * @param scene @param {Record<string, any>} gltfs  her model for each class (loadModels)
   * @param {Record<string, any>} [fineGltfs]  the detailed model of the classes that have one (loadModels `fine`)
   */
  constructor(scene, gltfs, fineGltfs = {}) {
    /** Her model for each class: its root, its clips and their shares (hero-anim.js), the clip it plays; its materials if it can be seen-through, and how much of her is seen; what it holds (hero-grip.js); her life while she stands (hero-life.js). Only her class's is drawn. @type {Record<string, {root:any, anim:HeroAnim, mixer:any, clips:Record<string, any>, cuts:Record<string, any>, gait:HeroGait | null, flinch:HeroFlinch, waist:Waist, now:string, mats:any[], see:number, grip:any, life:HeroLife, climb?:any}>} */
    this.rigs = {};
    /** The detailed model of the classes that have one, as `rigs`: worn in its place on every preset above «Низкие» (hero-looks.js). @type {typeof this.rigs} */
    this.fine = {};
    this.scene = scene;
    /** Every model of hers, the low-poly and the detailed. @type {(typeof this.rigs)[string][]} */
    this.all = [];
    for (const c in gltfs) this.dress(c, gltfs[c], false);
    for (const c in fineGltfs) this.dress(c, fineGltfs[c], true);
    this.rig = this.rigs.blade || Object.values(this.rigs)[0]; // the one she wears now (another player online has only her classes' models)
    /** What she looks at while she stands (hero-life.js gazeOf): set by the page before update; null: ahead. @type {{x:number, y:number, z:number} | null} */
    this.look = null;
    this.warm = WARM.frames; // frames left in which the models she does not wear are drawn too
    this.last = null; // where she was drawn last
    this.lift = 0; // m: what is left of a step she took (her feet are drawn this much off the Sim's, fading)
    this.again = 1; // the jumps she had left in the air when she was last drawn (the Sim's `again`)
    this.flip = -1; // s into her somersault, -1: none
    this.roll = -1; // s into her roll aside, -1: none
    this.side = 0; // the side of the roll she is in, or was last in: 1 her left, -1 her right
    this.rolled = false; // she was in a roll when she was last drawn
    this.y = 0;
    this.play('idle');
  }

  // a class's model made hers to wear: in the scene, hidden, its clips ready
  dress(cls, g, fine) {
    // (a model another class wears too, Лерони the blade's: she gets a copy of her own, bones and all, so that what is
    // hidden of hers is not hidden of the other's; so does the second of two classes dressed in one file)
    const root = g.scene.parent || LIGHT.has(cls) ? clone(g.scene) : g.scene;
    shadows(root);
    // (a skinned mesh is culled by the box of its rest pose: mid-swing it would vanish at the screen's edge)
    root.traverse(o => o.isSkinnedMesh && (o.frustumCulled = false));
    root.visible = false;
    this.scene.add(root);
    const once = ['attack', 'jump', ...CHAIN], hips = root.getObjectByName(SPLIT.hips), waist = new Waist(root); // (her waist: before any clip has posed her)
    const anim = new HeroAnim(root, g.animations, once), mixer = anim.mixer, clips = anim.acts;
    // (her legs are turned on by the ground she covers, hero-gait.js, never by the clock; and each clip of them and of
    // her blows has a half of its own, so that she cuts as she runs: hero-split.js)
    for (const c of g.animations) {
      if (LEGS.includes(c.name)) anim.add(lowOf(c), false);
      else if (c.name === 'idle') anim.add(armsOf(c), false);
      else if (once.includes(c.name) && c.name !== 'jump' && hips) anim.add(upOf(c, hips.quaternion), true);
    }
    for (const name of LEGS) for (const half of [name, name + '.low']) if (clips[half]) clips[half].timeScale = 0;
    const gait = clips.walk ? new HeroGait(anim, root) : null;
    const mats = unseen(cls, root);
    const grip = gripOf(root);
    if (grip && LIGHT.has(cls)) grip.mesh.visible = false;
    // (her chain's cuts, if her model has them, say where in each the cut itself begins: hero-cuts.py writes it)
    const cuts = cutsOf(g.scene);
    (fine ? this.fine : this.rigs)[cls] = { root, anim, mixer, clips, cuts, gait, now: '', mats, see: 1, grip, life: new HeroLife(root), flinch: new HeroFlinch(root), waist };
    this.all = [...Object.values(this.rigs), ...Object.values(this.fine)];
  }

  /**
   * A model that came after the game began (late-models.js): another class's, or a detailed one. She wears it from
   * the next frame if it is her class's (update); one she does not wear is drawn in the next frames under her feet,
   * as all were at the start (WARM): its shape is on the video card before she becomes that class.
   * @param {string} cls @param g  the loaded glTF @param {boolean} [fine]  the detailed one
   */
  add(cls, g, fine = false) {
    unseen(cls, g.scene); // (see-through or not, before its shader is built: it is another shader)
    return stream.built([g.scene]).then(() => {
      this.dress(cls, g, fine);
      this.warm = WARM.frames;
    });
  }

  /** Her model as it is drawn now. */
  get root() {
    return this.rig.root;
  }

  /**
   * Where the two ends of what she holds are in the world as she is drawn in this frame (the katana's pommel and its
   * tip, the two tips of the bow): for the pictures of her blows. False in a car, and for a model with empty hands.
   * @param a  a vector that takes the first end @param b  and the second @param [hand]  and one for the hand that holds it
   */
  held(a, b, hand) {
    const G = this.rig.grip;
    if (!G || !this.root.visible) return false;
    G.bone.updateWorldMatrix(true, false); // (her bones are where this frame's clip put them: the drawing has not been through them yet)
    a.copy(G.a).applyMatrix4(G.bone.matrixWorld);
    b.copy(G.b).applyMatrix4(G.bone.matrixWorld);
    if (hand) hand.setFromMatrixPosition(G.bone.matrixWorld);
    return true;
  }

  /** The model a class is drawn in now: its detailed one on a preset above «Низкие», if it has one. */
  wears(cls) {
    return (heroLookNow() === 'fine' && this.fine[cls]) || this.rigs[cls];
  }

  /** @param name  a clip @param [fade]  s it blends in over */
  play(name, fade = FADE) {
    const R = this.rig, clip = R.clips[name] ? name : SPARE[name], next = R.clips[clip];
    // (one clip blends into the next, hero-anim.js; the first one of a model is there at once: chosen while the game
    // stands, she must not hang in the pose her model was made in)
    R.anim.show({ [clip]: 1 }, fade);
    R.now = clip;
    return next;
  }

  /**
   * Her legs as she goes (hero-gait.js): her walk or her run by her real speed, turned on by the ground she covers.
   * @param {import('../shared/hero.js').Hero} h @param dt  s
   * @param {string} [over]  a clip's upper half shown over them (her blow, struck on the move); none: her whole body goes
   * @returns the action of `over`, if any
   */
  go(h, dt, over) {
    const R = this.rig, G = R.gait.step(Math.hypot(h.vx, h.vz), dt), half = over ? '.low' : '';
    const shares = R.clips['run' + half] ? { ['walk' + half]: 1 - G.share, ['run' + half]: G.share } : { ['walk' + half]: 1 };
    // (a clip of her arms alone beside her whole body's: the mixer shares her arms between the two by their weights,
    // so a weight of c / (1 - c) leaves her run 1 - c of them)
    const carry = CARRY[h.cls] ?? CARRY.other;
    if (over) shares[over] = 1;
    else if (R.clips['idle.arms']) shares['idle.arms'] = carry / (1 - carry);
    R.anim.show(shares, FADE);
    // (her legs' clips whole and halved are at the same second: as one gives way to the other her legs do not blend two steps)
    for (const part of ['', '.low']) for (const name of LEGS) if (R.clips[name + part]) R.clips[name + part].time = name === 'walk' ? G.walk : G.run;
    return over ? R.clips[over] : null;
  }

  /** @param {import('../shared/hero.js').Hero} h  @param at  her place and yaw, blended between two steps */
  update(h, at, dt) {
    // (another class, or another graphics preset: its model takes the place of the one she wore)
    const worn = this.wears(h.cls);
    if (worn && worn !== this.rig) {
      this.rig.root.visible = false;
      this.rig = worn;
      this.rig.anim.clear(); // (whatever it played when she last wore it)
      this.rig.now = '';
    }
    if (this.warm > 0) {
      this.warm--;
      for (const R of this.all) {
        if (R === this.rig) continue;
        R.root.visible = this.warm > 0;
        R.root.position.set(at.x, at.y - WARM.under, at.z);
      }
    }
    this.root.visible = !h.inCar;
    // (unseen, she is seen through, dimly)
    const see = h.unseen > 0 ? UNSEEN[h.cls] || 1 : 1;
    if (this.rig.see !== see) {
      this.rig.see = see;
      for (const m of this.rig.mats) m.opacity = see;
    }
    // Her height is the Sim's, exactly (eased, she would sink into a steep hill). Only a sudden step (a kerb, the top
    // of a low thing) is taken softly: the jump of her feet is kept and fades.
    if (this.last && !h.air && !h.inCar) {
      const rise = at.y - this.last.y, run = Math.hypot(at.x - this.last.x, at.z - this.last.z);
      if (Math.abs(rise) > KINK.rise && Math.abs(rise) > KINK.steep * run && Math.abs(rise) < HERO.step + JUMP.snap) this.lift -= rise;
    }
    this.lift *= 1 - ease(STEP, dt);
    this.last = { x: at.x, y: at.y, z: at.z };
    this.y = at.y + this.lift;
    if (h.inCar) return;
    this.root.position.set(at.x, this.y + (h.dead ? 0.2 : 0), at.z);
    this.root.rotation.set(h.dead ? -Math.PI / 2 : 0, at.yaw, 0, 'YXZ'); // (fallen, she lies on her back)
    // Her second jump (the Sim has just taken her jump in the air away): a somersault, the picture's own. It ends
    // with its turn, or as she lands or falls.
    if (h.air && !h.dead && h.again < this.again) this.flip = 0;
    this.again = h.again;
    if (this.flip >= 0 && (!h.air || h.dead || h.park || (this.flip += dt) >= FLIP.time)) this.flip = -1;
    if (this.flip >= 0) {
      // (eased at both ends; her middle stays where the Sim has it while her feet go round it)
      const p = this.flip / FLIP.time, a = (p * p * (3 - 2 * p)) * FLIP.turns * Math.PI * 2, c = HERO.h * FLIP.at, back = -c * Math.sin(a);
      this.root.rotation.x = a;
      this.root.position.set(at.x + Math.sin(at.yaw) * back, this.y + c - c * Math.cos(a), at.z + Math.cos(at.yaw) * back);
    }
    // Her roll aside: a turn over her side as the Sim carries her (its own clock from the roll's start: another
    // player's roll comes in snapshots, and would turn in jerks by them).
    const rolls = !!h.rush && !!h.rush.roll && !h.dead;
    if (rolls && !this.rolled) (this.roll = 0), (this.side = h.rush.roll);
    this.rolled = rolls;
    if (this.roll >= 0 && (h.dead || (this.roll += dt) >= ROLL.time)) this.roll = -1;
    if (this.roll >= 0 && this.side === 2) {
      // (a landing roll, parkour.js touchDown: head over heels the way she goes, her middle where the Sim has it)
      const p = this.roll / ROLL.time, a = p * p * (3 - 2 * p) * Math.PI * 2, c = HERO.h * FLIP.at, back = -c * Math.sin(a);
      this.root.rotation.x = a;
      this.root.position.set(at.x + Math.sin(at.yaw) * back, this.y + c - c * Math.cos(a), at.z + Math.cos(at.yaw) * back);
    } else if (this.roll >= 0) {
      // (her head goes the way she rolls; her middle stays where the Sim has it)
      const p = this.roll / ROLL.time, a = -this.side * p * p * (3 - 2 * p) * Math.PI * 2, c = HERO.h * FLIP.at, off = c * Math.sin(a);
      this.root.rotation.z = a;
      this.root.position.set(at.x + Math.cos(at.yaw) * off, this.y + c - c * Math.cos(a), at.z - Math.sin(at.yaw) * off);
    }
    const life = this.rig.life, stands = !h.spell && !h.plunge && !(h.swing >= 0) && !h.air && !h.moving && !h.dead;
    if (!stands) life.stir();
    const climb = Climb && (this.rig.climb = this.rig.climb || new Climb(this.rig.root)); // (her poses in parkour, once their code has come)
    if (h.park && !h.dead) {
      // in a move of parkour (shared/parkour.js): her leap's pose held, her arms and legs laid over it below
      const a = this.play('jump');
      a.paused = true;
      a.time = CLIMB.at * a.getClip().duration;
    } else if (h.spell) {
      // a spell holds the pose of the blade's blow; in the storm she spins with it; aiming, she draws her bow as far
      // as she is into it, and gathering the great heal she lifts her sceptre so
      const a = this.play('attack'), kind = h.spell.kind;
      const drawn = kind === 'aimed' || kind === 'heart' ? Math.min(1, h.spell.t / spellOf(kind).time) * ARCHER.shot.at : kind === 'grace' ? Math.min(1, h.spell.t / HEALER.grace.time) * HEALER.bolt.at : SLASH.at;
      a.paused = true;
      a.time = drawn * a.getClip().duration;
      if (h.spell.kind === 'storm') this.root.rotation.y = at.yaw + h.spell.t * SPIN;
    } else if (h.plunge) {
      // diving from the air (aerial.js): her blow's pose, held
      const a = this.play('attack');
      a.paused = true;
      a.time = SLASH.at * a.getClip().duration;
    } else if (h.swing >= 0) {
      // the cut is not played, it is set: the Sim knows how far into the swing she is, the clip shows exactly that (a
      // katana's cut wound up and let go like a whip, cut-curve.js; its blow's frame where the Sim's blow lands)
      // (the blade's chain: each of its three cuts its own clip, cut1..cut3, if her model has them; else her one blow)
      const R = this.rig, cut = KATANA.has(h.cls) && R.clips[CHAIN[h.combo]] ? CHAIN[h.combo] : 'attack', p = h.swing / h.cast;
      // (struck on the move, the cut is her body's from the waist up and her legs go on: hero-split.js)
      const split = h.moving && !h.air && !!R.gait && !!R.clips[cut + '.up'] && !!R.clips['walk.low'];
      const a = split ? this.go(h, dt, cut + '.up') : this.play(cut);
      R.now = cut;
      a.paused = true;
      a.time = (KATANA.has(h.cls) ? cutTime(p, SLASH.at, R.cuts[cut] ? { ...CUT, top: R.cuts[cut].top } : CUT) : p) * a.getClip().duration;
    } else if (h.air) {
      const a = this.play('jump');
      a.paused = false; // (let go of a ledge, she is in this very clip: it runs on)
      a.timeScale = this.rig.clips.jump ? this.rig.clips.jump.getClip().duration / ((2 * JUMP.v) / JUMP.g) : 1;
    }
    else if (h.moving && this.rig.gait) {
      this.go(h, dt);
      this.rig.now = h.run && this.rig.clips.run ? 'run' : 'walk'; // (what she does; which clip shows it is her speed's word)
    } else if (stands) this.play(life.idle(dt, this.rig.clips), this.rig.now.startsWith('idle') ? IDLE.fade : FADE).timeScale = 1; // (calm, and now and then something she does, blended slowly: hero-life.js)
    else this.play('idle').timeScale = 1;
    if (!h.moving && this.rig.gait) this.rig.gait.rest();
    life.undo();
    this.rig.flinch.undo();
    this.rig.waist.undo();
    if (climb) climb.undo();
    this.rig.anim.step(dt);
    this.rig.waist.pose(this.rig.anim.shareOf('.up')); // (a blow struck on the move stands upright over her running hips)
    if (climb && h.park && !h.dead) climb.pose(h, this.root, { x: at.x, y: this.y, z: at.z, yaw: at.yaw });
    // (struck, she rocks back and her knees give: hero-flinch.js; laid before her head's turn, which is in the world)
    this.root.position.y -= this.rig.flinch.pose(h.hurt, !!h.dead, dt, at.yaw);
    if (!h.dead) life.pose(dt, stands && this.flip < 0 && this.roll < 0, { x: at.x, y: this.y, z: at.z, yaw: at.yaw }, HERO.h, this.look); // (her head and her breath, over the clip's pose)
  }
}

class CarView {
  /** @param gltf  the model of its kind @param {import('../shared/car.js').Car} c */
  constructor(scene, gltf, c) {
    this.scene = scene;
    this.root = new THREE.Group(); // on the ground: the wheels are its children
    this.root.rotation.order = 'YXZ'; // first where it heads, then the slope under it
    this.body = new THREE.Group(); // on the springs: it leans over the wheels
    // every car is a copy of its kind's model: the shapes are shared (one upload to the video card), only the paint is its own
    const model = gltf.scene.clone(true);
    shadows(model);
    this.paints = [];
    model.traverse(o => {
      if (!o.isMesh || o.material.name !== 'paint') return;
      o.material = o.material.clone();
      o.material.color.setHex(c.color);
      this.paints.push(o.material);
    });
    // a police car's lamps (the model's parts siren_r, siren_b): each its own plain colour, lit in turn on a chase
    this.sirens = ['red', 'blue'].map(k => {
      const lamp = model.getObjectByName('siren_' + k[0]);
      if (lamp) lamp.material = new THREE.MeshBasicMaterial({ color: SIREN[k][1] });
      return lamp ? { mat: lamp.material, look: SIREN[k] } : null;
    }).filter(Boolean);
    this.flash = 0; // s of flashing so far
    // each wheel (a rear axle is one part) gets a pivot at its own middle: the pivot steers, the wheel inside it rolls
    this.wheels = [...model.children].filter(o => o.name.startsWith('wheel')).map(mesh => {
      const pivot = new THREE.Group();
      pivot.position.copy(mesh.position);
      mesh.position.set(0, 0, 0);
      pivot.add(mesh);
      this.root.add(pivot);
      return { pivot, mesh, front: pivot.position.z > 0 };
    });
    // where its wheels stand, from its own model: m from its middle to an axle, to a side; a wheel's radius
    const front = this.wheels.filter(w => w.front).map(w => w.pivot.position);
    this.axle = front[0].z;
    this.side = Math.abs(front[0].x);
    this.wheelR = front[0].y;
    this.body.add(model);
    this.root.add(this.body);
    scene.add(this.root);
    this.rolled = 0; // rad the wheels have turned
    this.last = null; // the last frame's yaw and speed: the bend and the push are their change
    this.y = 0;
    this.kerb = { y: 0, pitch: 0, roll: 0 }; // what the kerbs under its wheels add, on its springs
    this.land = null; // the slope of the land under it (in the air: the way it flies); null: not drawn yet
  }

  /** Out of the picture: what is its own is given back to the video card (its paint; the shapes are its kind's). */
  drop() {
    this.scene.remove(this.root);
    for (const m of this.paints) m.dispose();
    for (const l of this.sirens) l.mat.dispose();
  }

  /** @param {import('../shared/car.js').Car} c  @param at  its place and yaw, blended  @param speed  along its nose, m/s */
  update(c, at, speed, W, dt) {
    const sn = Math.sin(at.yaw), cs = Math.cos(at.yaw), a = this.axle, b = this.side, L = carLand(W);
    const spot = (along, left) => [at.x + sn * along + cs * left, at.z + cs * along - sn * left];
    // The kerb under each wheel (a kerb is a look: the Sim's land for a car has none). The car settles onto it on its
    // springs, on the middle of the four and tilted by their difference. On a bridge there are no kerbs.
    const onDeck = at.y - W.groundAt(at.x, at.z) > DECK;
    const kerbAt = (along, left) => (onDeck || c.air ? 0 : W.surfaceAt(...spot(along, left)) - W.groundAt(...spot(along, left)));
    const fl = kerbAt(a, b), fr = kerbAt(a, -b), rl = kerbAt(-a, b), rr = kerbAt(-a, -b);
    const k = ease(BODY.spring, dt), K = this.kerb;
    K.y += ((fl + fr + rl + rr) / 4 - K.y) * k;
    K.pitch += (Math.atan2((rl + rr - fl - fr) / 2, 2 * a) - K.pitch) * k;
    K.roll += (Math.atan2((fl + rl - fr - rr) / 2, 2 * b) - K.roll) * k;
    // the land: its height is the Sim's own (no springs: up a steep hill they would lag the car into the ground); it
    // lies along the slope under it, and in the air its nose follows its flight
    const rise = (along, left) => (L.landAt(...spot(along, left), at.y) - L.landAt(...spot(-along, -left), at.y)) / 2;
    const pitch = c.air ? clamp(-Math.atan2(c.vy, Math.max(Math.abs(speed), 4)), -NOSE.up, NOSE.down) : -Math.atan(rise(1, 0));
    const roll = c.air ? 0 : Math.atan(rise(0, 1));
    if (!this.land) this.land = { pitch, roll }; // (first seen: as it stands, no settling from level)
    this.land.pitch += (pitch - this.land.pitch) * ease(c.air ? CARFLY.noseEase : TILT, dt);
    this.land.roll += (roll - this.land.roll) * ease(c.air ? CARFLY.noseEase : TILT, dt);
    this.y = at.y + K.y;
    this.root.rotation.set(this.land.pitch + K.pitch, at.yaw, this.land.roll + K.roll);
    this.root.position.set(at.x, this.y, at.z);

    // the body leans out of a bend and sits back under the engine: from how the yaw and the speed changed this frame
    if (this.last && dt > 0) {
      const bend = (speed * Math.atan2(Math.sin(at.yaw - this.last.yaw), Math.cos(at.yaw - this.last.yaw))) / dt, push = (speed - this.last.speed) / dt;
      this.body.rotation.z += (clamp(bend * BODY.roll, -BODY.max, BODY.max) - this.body.rotation.z) * k;
      this.body.rotation.x += (clamp(-push * BODY.pitch, -BODY.max, BODY.max) - this.body.rotation.x) * k;
    }
    this.last = { yaw: at.yaw, speed };

    // after her, its lamps flash: red and blue in turn
    if (this.sirens.length) {
      this.flash = c.cop ? this.flash + dt : 0;
      const red = c.cop && Math.floor(this.flash * SIREN.rate) % 2 === 0;
      this.sirens.forEach((l, k) => l.mat.color.setHex(l.look[c.cop && red === (k === 0) ? 0 : 1]));
    }

    this.rolled += (speed * dt) / this.wheelR;
    for (const w of this.wheels) {
      w.mesh.rotation.x = this.rolled;
      if (w.front) w.pivot.rotation.y = c.steer;
    }
  }
}

/**
 * The cars in sight. The map holds hundreds of cars and the street's come and go: a car is given a view when it is
 * to be drawn, and its view is dropped when it is not (far away, or gone from the game).
 */
export class CarViews {
  /** @param {Map<string, any>} models  a model for every kind of car, and 'hers' */
  constructor(scene, models) {
    this.scene = scene;
    this.models = models;
    /** @type {Map<number, CarView>} a car's number → its view */
    this.views = new Map();
  }

  /** The car's own view: where it is drawn now (the camera follows the one she drives). */
  of(c) {
    return this.views.get(c.id);
  }

  /** @param {{c:import('../shared/car.js').Car, at:{x:number, y:number, z:number, yaw:number}, speed:number}[]} cars  the cars to draw, each with its blended place */
  update(cars, W, dt) {
    const drawn = new Set();
    for (const { c, at, speed } of cars) {
      let v = this.views.get(c.id);
      if (!v) this.views.set(c.id, (v = new CarView(this.scene, this.models.get(c.hers ? 'hers' : c.type), c)));
      v.update(c, at, speed, W, dt);
      drawn.add(c.id);
    }
    for (const [id, v] of this.views) if (!drawn.has(id)) (v.drop(), this.views.delete(id));
  }
}

// A training dummy: a post with a straw body. It reddens when cut and tips over the way the blow went.
export class DummyView {
  /** @param {import('../shared/sim.js').Dummy} d */
  constructor(scene, d) {
    this.straw = new THREE.MeshStandardMaterial({ color: DUMMY_LOOK.straw, roughness: 1 }); // its own: each reddens alone
    const wood = new THREE.MeshStandardMaterial({ color: DUMMY_LOOK.wood, roughness: 1 });
    const part = (geo, mat, y) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.y = y;
      m.castShadow = true;
      return m;
    };
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    this.root.add(
      part(new THREE.CylinderGeometry(0.06, 0.08, 1.2, 6), wood, 0.6),
      part(new THREE.CylinderGeometry(DUMMY.r * 0.8, DUMMY.r * 0.65, 0.75, 8), this.straw, 1.15),
      part(new THREE.BoxGeometry(1.1, 0.1, 0.1), wood, 1.35),
      part(new THREE.SphereGeometry(0.19, 8, 6), this.straw, 1.72),
    );
    this.root.position.set(d.x, d.y, d.z);
    scene.add(this.root);
    this.tilt = 0;
  }

  /** @param {import('../shared/sim.js').Dummy} d */
  update(d, dt) {
    this.straw.color.setHex(d.hit > 0 ? DUMMY_LOOK.hit : DUMMY_LOOK.straw);
    if (d.down) this.root.rotation.y = d.dir; // (it falls away from the blow)
    this.tilt += ((d.down ? Math.PI / 2 : 0) - this.tilt) * ease(DUMMY_LOOK.fall, dt);
    this.root.rotation.x = this.tilt + (d.hit > 0 ? 0.12 : 0); // a cut rocks it back
  }
}
