// The gameplay numbers (shared/config.js gathers them): heroes: health, spells, jumps, climbing, the wings, falls, commands, experience, the MID duel and its rating. Units: metres, seconds.
// hurt: a landing breaks it from (m/s)
// wings (as the top tier of MID: a wallet holding 30 000 MET): in the air Space again opens them. Speeds m/s: flying, diving (Shift),
// climbing (Space held), gliding down (neither), sinking with no strength left; acc: m/s² of steering; time: s of flight in full strength
// (climbing costs more), regen: s on the ground to full; ceil: m over the ground at most; low: m over the ground where trees still stop
export const WINGS = { holdMet: 30000, speed: 15, dive: 24, climb: 7, glide: 1.4, sink: 9, empty: 4, acc: 26, vAcc: 14, time: 40, climbCost: 1.6, regen: 20, ceil: 160, low: 10 };
export const FALL = { safe: 4, dead: 26, pow: 1.35 }; // a fall (m): up to safe nothing, then more and more, dead from `dead`
export const HG = { up: 4, miss: 0.25 }; // a shot from below at a hero standing this much higher misses this often (MID's high ground)
export const MID = {
  pre: 6, len: 180, wave: 30, endShow: 6, // seconds: before the first wave, the match, between waves, the result on screen
  hgA: 37.5, hgB: 62.5, riverA: 47, riverB: 53, // the high ground ends at hgA / hgB, the river is between riverA and riverB
  base: [3.75, 96.25], towerX: [19.5, 80.5], towerY: [-4.4, 4.4], heroX: [10.5, 89.5], heroY: [1.5, -1.5],
  hero: { spd: 7.5, vis: 45, r: 0.4 },
  m: { hp: 550, dmg: 21, range: 2.5, bat: 1, ap: 0.47, proj: 0, spd: 8.1, r: 0.45, gold: 40, xp: 57, vis: 18.75 },
  r: { hp: 300, dmg: 23, range: 12.5, bat: 1, ap: 0.5, proj: 22.5, spd: 8.1, r: 0.45, gold: 50, xp: 69, vis: 18.75 },
  t: { hp: 1800, dmg: 110, range: 17.5, bat: 1, ap: 0.15, proj: 20, r: 1.3, vis: 47.5 },
  acq: 12.5, aggroR: 12.5, aggroCd: 2.3, aggroT: 3, xpR: 37.5, miss: 0.25, deny: 0.5,
  resist: 0.4, // a hero takes 60% of the other hero's spell damage (the spells were made for monsters; a duel should last)
  bush: [{ u: 41, v: -5.9, r: 2.9 }, { u: 59, v: 5.9, r: 2.9 }, { u: 33.25, v: 6.25, r: 2.6 }, { u: 66.75, v: -6.25, r: 2.6 }],
  gateR: 8, // how near the gate F starts a duel
  reward: [100, 150, 200], drawReward: 25, pvpReward: 150, // world gold for a win (easy / normal / hard bot), a draw, a win over a player
  queueBot: 30, // online: alone in the queue this long — a normal bot instead
  // the bot: think (s between decisions), lh (chance to go for a last hit it sees), aim (m of error), agr (harass), retreat (HP share)
  bots: [
    { name: 'Бот · лёгкий', think: 0.4, lh: 0.45, deny: 0.2, aim: 1.6, agr: 0.12, retreat: 0.35, kill: false },
    { name: 'Бот · нормальный', think: 0.22, lh: 0.75, deny: 0.5, aim: 0.7, agr: 0.22, retreat: 0.3, kill: true },
    { name: 'Бот · сложный', think: 0.12, lh: 0.95, deny: 0.8, aim: 0.25, agr: 0.38, retreat: 0.3, kill: true },
  ],
};
export const HERO = {
  hp: 700, hpL: 40, // MID: 700 HP, +40 a level
  mp: 400, mpL: 15, // MID: 400 mana, +15 a level
  hpReg: 1.5, // MID
  mpReg: 12, mpRegL: 0.5, // much faster than MID (1.6): spells are the only damage
  ooc: 5, oocReg: 0.04, // out of combat for 5 s: +4% max HP a second
  walk: 4.2, run: 7.5,
  r: 0.4,
  respawn: 5, respawnL: 1, // seconds dead: 5 + 1 a level
  callCd: 12, // seconds between calls of your own car
};
// the jump (Space on foot), like GTA: ~1 m high, ~0.6 s in the air. Spells can be cast in the air; it is no dodge.
// Space right in front of a ledge from min to h m higher: she climbs it instead of jumping (shared/sim.js tryClimb);
// near: how close the ledge must be (m past her body); dur: s for the climb (more for a higher one: + per m)
export const CLIMB = { min: 0.6, h: 2.6, near: 0.7, dur: 0.42, per: 0.17 };
export const JUMP = {
  v: 6.7, // take-off speed, m/s: apex v²/2g ≈ 1.02 m
  g: 22, // gravity for the hero, m/s² (snappier than the real 9.8)
  step: 0.35, // a ledge this much higher than the feet is stepped onto (so the reach of a jump is ~1.37 m)
  snap: 0.45, // walking down: the feet follow a ground this much lower, more is a fall
  coyote: 0.1, // a jump still works this long after walking off an edge
  cd: 0.15, // after landing
  airAcc: 10, // m/s² of steering in the air (the take-off speed mostly carries on)
};
// what a client may send (the server checks the same numbers): commands are spent from a bucket
export const CMD = { burst: 12, rate: 10 }; // at most 12 at once, then 10 a second
// MID experience table (level n needs XP[n-1] in total), 10 levels
export const XP = [0, 240, 640, 1160, 1760, 2440, 3200, 4000, 4900, 5900];
export const SPELL_L = 0.05; // MID: spells grow 5% a level
// k: key slot. anim: [first cell, cells] in the hero's sheet; cast: seconds; at: the moment the spell goes out (share of cast).
// aim: how the client aims it — null: at the crosshair at once; 'circle' (range, rad): hold, a circle on the ground; 'line' (len, wid):
// hold, a strip along the ground; 'self': at once, on herself
export const SPELLS = [
  { id: 'fireball', name: 'Огненный шар', key: 'ЛКМ', icon: 0, mp: 20, cd: 0.8, cast: 0.55, at: 0.55, anim: [17, 11],
    dmg: 55, splash: 0.6, rad: 2.2, range: 30, speed: 32 },
  { id: 'stun', name: 'Огненный стан', key: 'ПКМ', icon: 1, mp: 70, cd: 7, cast: 0.69, at: 0.5, anim: [28, 11], aim: 'circle',
    dmg: 90, stun: 1.8, rad: 3.4, range: 14, delay: 0.25 },
  { id: 'beam', name: 'Солнечный луч', key: 'R', icon: 3, mp: 180, cd: 28, cast: 0.93, at: 0.55, anim: [50, 13], aim: 'line',
    dmg: 380, len: 40, wid: 3.2 },
  { id: 'heat', name: 'Жар', key: 'E', icon: 2, mp: 50, cd: 16, cast: 0.6, at: 0.4, anim: [39, 11], aim: 'self',
    dur: 6, ms: 1.3, cdr: 1.35 }, // MID Heat Flow: +30% speed; the +35% attack speed becomes +35% cooldown speed
];
// The Assassin («Пламенный клинок», kenshiro of MID): a melee hero, so her spells are the blade. MID's Bladestorm, Fatal Lunge and
// Phantom Assault, plus a cut for the left button (there is no basic attack). Her sheet: assets/assassin-*.png (sheet-pl-kenshiro of MID)
export const SPELLS_ASSASSIN = [
  { id: 'slash', name: 'Огненный клинок', key: 'ЛКМ', icon: 0, mp: 16, cd: 0.7, cast: 0.42, at: 0.55, anim: [9, 8],
    dmg: 64, range: 3.8, arc: 1.05 }, // a cut in front: everything within range and ±arc radians of the look
  { id: 'lunge', name: 'Роковой выпад', key: 'ПКМ', icon: 1, mp: 55, cd: 6, cast: 0.3, at: 0.35, anim: [39, 9], aim: 'line',
    dmg: 150, len: 12, wid: 2.2, speed: 60 }, // a dash through everything on the line: a sure critical strike to each
  { id: 'phantom', name: 'Призрачный натиск', key: 'R', icon: 2, mp: 150, cd: 30, cast: 0.45, at: 0.5, anim: [48, 11], aim: 'circle',
    range: 14, rad: 7, dmg: 95, hits: 7, hop: 0.22 }, // ult: leaps from foe to foe near the point; untouchable while leaping
  { id: 'storm', name: 'Вихрь клинков', key: 'E', icon: 3, mp: 60, cd: 14, cast: 0.15, at: 0.5, anim: [17, 11], aim: 'self',
    dur: 3, dmg: 34, tick: 0.4, rad: 3.2, ms: 1.15 }, // MID Bladestorm: hurts all around, shrugs off stuns, she can move
];
// The Wanderer («Странник»): a hooded swordsman with a blue laser sword. His sheet: assets/wanderer-*.png (PixelLab,
// GTAMID/video/hero): 0 stand, 1–8 walk, 9–16 the double cut, 17–26 the throw, 27–36 the guard, 37–46 the push, 47–50 breathing
export const SPELLS_WANDERER = [
  { id: 'saber', name: 'Удар меча', key: 'ЛКМ', icon: 0, mp: 14, cd: 0.6, cast: 0.42, at: 0.45, anim: [9, 8],
    dmg: 62, range: 3.9, arc: 1.15 }, // a double cut in front: everything within range and ±arc radians of the look
  { id: 'hurl', name: 'Бросок меча', key: 'ПКМ', icon: 1, mp: 50, cd: 6, cast: 0.5, at: 0.5, anim: [17, 10], aim: 'line',
    dmg: 105, len: 16, wid: 1.6, speed: 30 }, // the sword flies out spinning along the line and comes back to his hand: hits each on the way out and back
  { id: 'guard', name: 'Отражение', key: 'R', icon: 2, mp: 90, cd: 20, cast: 0.3, at: 0.4, anim: [27, 10], aim: 'self',
    dur: 4, red: 0.5, arc: 1.75 }, // shots that hit him from the front fly back at the shooter; everything else does half the harm
  { id: 'push', name: 'Толчок', key: 'E', icon: 3, mp: 70, cd: 12, cast: 0.5, at: 0.55, anim: [37, 10], aim: 'line',
    dmg: 70, len: 10, wid: 6, knock: 30, stun: 0.8, car: 22 }, // a wave in front: knocks monsters, people and cars away
];
// heroes: who you play. sheet: the sprite sheets (assets/<sheet>-<dir>.png, cell cw×ch, cols, the foot point), anims
export const HEROES = {
  pyra: { name: 'Fire princess', ru: 'Огненная принцесса', role: 'маг: шар издалека, стан, луч', spells: SPELLS,
    sheet: { key: 'pyra', cw: 128, ch: 108, cols: 12, rows: 6, ox: 62, foot: 100, idle: [63, 4, 4], walk: [1, 8, 10], run: [1, 8, 16], jump: [3, 7] },
    model: 'assets/models/pyra.glb' }, // (made by tools/models/pyra.py; the sheet stays for the start screen and the icons)
  assassin: { name: 'Assassin', ru: 'Пламенный клинок', role: 'ассасин: клинок вблизи, выпад, вихрь, призрачный натиск', spells: SPELLS_ASSASSIN,
    sheet: { key: 'assassin', cw: 112, ch: 114, cols: 12, rows: 6, ox: 56, foot: 108, idle: [59, 4, 3], walk: [1, 8, 10], run: [1, 8, 16], jump: [3, 7] },
    model: 'assets/models/assassin.glb', // in the world she is 3D (client/hero-model.js; made by tools/models/assassin.py)
    // her looks, chosen on the start screen: another model of the same heroine (the same skeleton, clips and spells). The first
    // is the usual one, `model` above
    skins: { samurai: { ru: 'Самурай', model: 'assets/models/assassin.glb' }, ninja: { ru: 'Ниндзя', model: 'assets/models/assassin-ninja.glb' },
      urban: { ru: 'Городской', model: 'assets/models/assassin-urban.glb' } } },
  wanderer: { name: 'Wanderer', ru: 'Странник', role: 'мечник: синий лазерный меч, бросок, отражение пуль, толчок', spells: SPELLS_WANDERER,
    sheet: { key: 'wanderer', cw: 112, ch: 114, cols: 12, rows: 5, ox: 56, foot: 108, idle: [47, 4, 3], walk: [1, 8, 10], run: [1, 8, 16], jump: [3, 7] },
    model: 'assets/models/wanderer.glb' }, // (made by tools/models/wanderer.py)
};
export const HERO_KEYS = Object.keys(HEROES);
// a key of this table itself (not '__proto__', 'constructor' or 'toString' from a hostile client or a broken save)
export const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
// a hero's looks (null: she has only one), and the look `k` if it is one of hers and not the usual one, else '' — `k` comes
// from a browser, so it is checked as a hero's key is
export const skinsOf = hk => (own(HEROES, hk) && HEROES[hk].skins) || null;
export const skinOf = (hk, k) => {
  const S = skinsOf(hk);
  return S && own(S, k) && k !== Object.keys(S)[0] ? k : '';
};
// every model a hero may wear (to load them at boot, to hold them to a hero's budget)
export const heroModels = () => Object.values(HEROES).flatMap(H => [H.model, ...Object.values(H.skins || {}).map(s => s.model)]).filter(Boolean);
export const heroModel = (hk, skin) => {
  const k = skinOf(hk, skin);
  return k ? HEROES[hk].skins[k].model : HEROES[hk].model;
};
export const spellsOf = h => (own(HEROES, h && h.hk) ? HEROES[h.hk] : HEROES.pyra).spells;
// ================= the duel rating (online, player against player): Elo, a season a month =================
export const RATING = { start: 1000, k: 32, pairDay: 3 }; // pairDay: rated matches of the same two players a day
