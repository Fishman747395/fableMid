// The hero on foot: walking, running, the jump, the blade's swing. One pure step, the same on any machine.
// She stands on the map's own floors: the land with its hills, a kerb, a bridge's deck, the top of a low thing
// (map.js). Her height `y` is the height of her feet in the world, not over the ground: under a bridge and on it are
// the same place of the map at two heights.
import { HERO, JUMP, SLASH, MANA } from './config/core.js';
import { FIGHT } from './config/bestiary.js';
import { ARCHER, ASSASSIN, HEALER, WARLOCK } from './config/classes.js';
import { cdsOf } from './classes.js';
import { SLOPE } from './config/vehicles.js';
import { floorAt, footWall, pushOut } from './map.js';
import { stepPark, touchDown } from './parkour.js';

/**
 * @typedef {Object} Hero
 * @property {number} x
 * @property {number} z
 * @property {number} yaw  where she looks: 0 along +z, growing to the left
 * @property {number} tilt  the slope of her aim when she last took aim (Input.tilt, rad up): her arrows fly by it (archer.js)
 * @property {number} y  the height of her feet
 * @property {number} vy
 * @property {boolean} air  off her feet: a jump, a fall
 * @property {number} vx
 * @property {number} vz
 * @property {boolean} moving
 * @property {boolean} run
 * @property {boolean} slide  on rock too steep to stand on: it carries her down
 * @property {number} swing  s into the blade's swing, -1: none
 * @property {number} swingCd  s until the next swing
 * @property {number} jumpCd  s until the next jump
 * @property {number} again  how many jumps she has in the air (JUMP.again): one, given back each time she lands
 * @property {boolean} inCar
 * @property {number} r  her body's radius, m (a body among the creatures' bodies)
 * @property {number} hp  her health (life.js)
 * @property {number} dead  s she still lies, fallen (0: she is up)
 * @property {number} safe  s nothing hurts her and nobody goes for her (she has just risen)
 * @property {number} aegis  s nothing hurts her: the stream's bot fallen too often of late (server/bot-guard.js)
 * @property {number} calm  s since the last blow she took
 * @property {number} hurt  s she still shows a blow
 * @property {number} fast  her speed, times this (her boots: loot.js)
 * @property {number} quick  her blade is this many times as quick (her pet's gift: loot.js)
 * @property {number} mend  health a second a pet's skill gives her back, for `mendT` s more
 * @property {number} mendT
 * @property {number} combo  the place of her swing in the chain: 0, 1, 2 (the heavy one)
 * @property {number} chainT  s since her last swing began
 * @property {number} cast  s the swing she is in takes
 * @property {number} mp  her mana (spells.js)
 * @property {{vx:number, vz:number, left:number, roll?:number, step?:number} | null} rush  she is carried: a dash, the lunge, a roll, her step into a cut (m/s, s left; roll: 1 to her left, -1 to her right; step: 1, close-in.js)
 * @property {number} dashCd  s until the next dash
 * @property {number} rollCd  s until the next roll
 * @property {number} dodge  s nothing hurts her (a dash, a spell that carries her)
 * @property {{kind:string, t:number, n:number, hit:number[]} | null} spell  the spell she is in: s into it, blows dealt, the creatures the lunge has cut
 * @property {Record<string, number>} cds  s until each spell of her class can be cast again
 * @property {'blade' | 'archer' | 'assassin' | 'healer' | 'warlock' | 'kinetic'} cls  her class (classes.js; Лерони fights with the blade's chain)
 * @property {number} hold  the share of her speed a spell leaves her while it holds her (1: she is free)
 * @property {number} quiver  the archer's arrows: the place of their element in ARCHER.quiver.kinds
 * @property {number} unseen  s the assassin is still unseen (assassin.js): no creature that is not after her notices her; 0: she is seen
 * @property {number} venom  s the assassin's daggers still poison
 * @property {number} lvl  her level, 1..100 (progress.js; what it gives her: loot.js)
 * @property {number} xp  her experience towards the next level
 * @property {string} spec  her way, chosen at the change of class ('': none yet; spec.js)
 * @property {number} rally  s her pet still strikes harder by the tracker's call of the pack (spec.js)
 * @property {boolean} plunge  she dives from the air, her blow to land with her (aerial.js)
 * @property {import('./parkour.js').Park | null} park  the move of parkour she is in: a vault, a mantle, a hang, a leap (parkour.js); null: none
 */

/** @param {{x:number, z:number, y:number, yaw:number}} at @returns {Hero} */
export const newHero = at => ({
  x: at.x, z: at.z, yaw: at.yaw, tilt: 0, y: at.y, vy: 0, air: false, vx: 0, vz: 0, moving: false, run: false, slide: false,
  swing: -1, swingCd: 0, jumpCd: 0, again: 1, inCar: false, r: HERO.r, hp: FIGHT.hp, dead: 0, safe: 0, aegis: 0, calm: 0, hurt: 0, fast: 1, quick: 1, mend: 0, mendT: 0,
  combo: 0, chainT: 99, cast: SLASH.cast, mp: MANA.max, rush: null, dashCd: 0, rollCd: 0, dodge: 0, spell: null, cds: cdsOf('blade'), cls: 'blade', hold: 1, quiver: 0, unseen: 0, venom: 0, lvl: 1, xp: 0, spec: '', rally: 0, plunge: false, park: null,
});

// the blow on the left button of a class that has its own (the archer's bow, the assassin's daggers, the healer's
// bolt, the warlock's bolt of shadow); null: the blade's chain
const OWN = { archer: ARCHER.shot, assassin: ASSASSIN.stab, healer: HEALER.bolt, warlock: WARLOCK.shade };
const ownBlow = h => OWN[h.cls] || null;

/** The shortest turn from angle a to angle b, in -π..π. */
export const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

const approach = (v, to, step) => (Math.abs(to - v) <= step ? to : v + Math.sign(to - v) * step);

/**
 * One step of the blade: the click starts a swing (she turns to where the camera looks), the swing runs its time.
 * Returns true on the step the blow lands. The archer's bow is drawn the same way (no chain: every draw is alike),
 * and the step the blow would land is the step the arrow leaves; so are the assassin's daggers, one hand after the
 * other (`combo` is the hand), the healer's bolt and the warlock's.
 * @param {Hero} h @param {import('./sim.js').Input} inp
 */
export function stepSwing(h, inp, dt) {
  h.swingCd = Math.max(0, h.swingCd - dt);
  h.chainT += dt;
  const bow = ownBlow(h);
  if (inp.attack && h.swing < 0 && h.swingCd === 0 && !h.spell) {
    // (soon after the last one: the next of the chain; the third, or a pause, ends it)
    if (h.cls === 'assassin') h.combo = (h.combo + 1) % ASSASSIN.stab.hands;
    else h.combo = !bow && h.chainT <= SLASH.cd + SLASH.chain && h.combo < 2 ? h.combo + 1 : 0;
    h.chainT = 0;
    h.cast = (bow ? bow.cast : SLASH.casts[h.combo]) / h.quick;
    h.swing = 0;
    h.swingCd = (bow ? bow.cd : SLASH.cd) / h.quick;
    h.yaw = inp.aim;
    h.tilt = inp.tilt || 0; // (her bow's arrow leaves by the aim of the click, up or down as well)
    return false;
  }
  if (h.swing < 0) return false;
  const before = h.swing, at = h.cast * (bow ? bow.at : SLASH.at);
  h.swing += dt;
  if (h.swing >= h.cast) h.swing = -1;
  return before < at && before + dt >= at;
}

/**
 * One step on foot. Returns true on the step the blade lands (the Sim then asks who stood in its way).
 * @param {Hero} h @param {import('./sim.js').Input} inp @param W  the map (map.js)
 */
export function stepHero(h, inp, W, dt) {
  const landed = stepSwing(h, inp, dt);
  h.jumpCd = Math.max(0, h.jumpCd - dt);
  if (stepPark(h, inp, W, dt)) return landed; // (a vault, a mantle, a hang carries her: parkour.js)

  // her feet: the keys give a direction, her speed follows it (fast on the ground, slowly in the air)
  const len = Math.hypot(inp.mx, inp.mz);
  h.moving = len > 0;
  h.run = h.moving && inp.run;
  const slow = h.swing < 0 ? 1 : (ownBlow(h) || SLASH).move; // (swinging, drawing her bow, stabbing)
  const top = (h.run ? HERO.run : HERO.walk) * h.fast * slow * h.hold;
  const wx = h.moving ? (inp.mx / len) * top : 0, wz = h.moving ? (inp.mz / len) * top : 0;
  const acc = (h.air ? HERO.airAcc : HERO.acc) * dt;
  const dvx = wx - h.vx, dvz = wz - h.vz, dv = Math.hypot(dvx, dvz);
  if (dv <= acc) (h.vx = wx), (h.vz = wz);
  else (h.vx += (dvx / dv) * acc), (h.vz += (dvz / dv) * acc);
  // (held by a spell she looks where it is aimed, not where her feet go)
  if (h.moving && h.swing < 0 && h.hold === 1) h.yaw += approach(0, turnTo(h.yaw, Math.atan2(inp.mx, inp.mz)), HERO.turn * dt);
  // carried (a dash, the lunge): her speed is the rush's, whatever the keys say; a wall stops her as ever
  if (h.rush) {
    h.vx = h.rush.vx;
    h.vz = h.rush.vz;
    if ((h.rush.left -= dt) <= 0) (h.rush = null), (h.vx = h.vz = 0);
  }

  // rock too steep to stand on carries her down it, whatever the keys say (she got there from above: up it is a wall)
  const s = !h.air && h.y <= W.surfaceAt(h.x, h.z) + HERO.deck && !W.underAt(h.x, h.z, h.y) ? W.slopeAt(h.x, h.z) : null; // (under the land its slope is not hers: under.js)
  h.slide = !!s && s.s > SLOPE.walk;
  if (h.slide) (h.vx = (-s.sx / s.s) * SLOPE.slide), (h.vz = (-s.sz / s.s) * SLOPE.slide);

  // the jump; in the air, once more
  // (off an edge with no jump, the one in the air is hers all the same)
  if (inp.jump && !h.air && !h.slide && h.jumpCd === 0) (h.air = true), (h.vy = JUMP.v);
  else if (inp.jump && h.air && h.again > 0) (h.again -= 1), (h.vy = JUMP.again);

  const ox = h.x, oz = h.z;
  h.x += h.vx * dt;
  h.z += h.vz * dt;
  // a wall of the land (the side of a ramp, a ledge, rock too steep to climb): she slides along it if she can
  const wall = (x, z) => footWall(W, ox, oz, x, z, h.y, h.air);
  if (wall(h.x, h.z)) {
    if (!wall(h.x, oz)) h.z = oz;
    else if (!wall(ox, h.z)) h.x = ox;
    else (h.x = ox), (h.z = oz);
  }
  pushOut(W, h, HERO.r, h.y);
  if (wall(h.x, h.z)) (h.x = ox), (h.z = oz); // (a wall has pushed her into the land's own wall: she stays where she was)

  // The floor under her now. On her feet she follows it, up a hill, onto a kerb, down a step; where it falls away by
  // more than a step down (the lip of a ramp, the edge of a deck) she is in the air. In the air she falls to it.
  const floor = floorAt(W, h.x, h.z, h.y);
  if (!h.air) {
    if (floor >= h.y - JUMP.snap) h.y = floor;
    else (h.air = true), (h.vy = 0);
  }
  if (h.air) {
    h.vy = Math.max(h.vy - JUMP.g * dt, -JUMP.fall);
    const cap = W.col.roof(h.x, h.z, h.y) - HERO.h; // (a ceiling over her: a house's floor above, grid.js; the sky: none)
    h.y += h.vy * dt;
    if (h.y > cap) (h.y = cap), (h.vy = Math.min(h.vy, 0));
    if (h.y <= floor) {
      h.y = floor; // (still rising past a ledge she can reach: lifted onto it, the jump goes on)
      if (h.vy <= 0) touchDown(h, h.vy), (h.vy = 0), (h.air = false), (h.jumpCd = JUMP.cd), (h.again = 1);
    }
  }
  return landed;
}
