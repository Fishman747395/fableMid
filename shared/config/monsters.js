// The gameplay numbers (shared/config.js gathers them): monsters, animals and their camps. Units: metres, seconds.
// Monsters. h: height on screen (m); r: body radius; range: attack reach (melee) or shot range;
// wind: wind-up before the blow lands; bat: time between blows; aggro: notices a hero this close.
// proj: shoots (bullet / arrow / bolt — a ball of magic of the given colour); slam: a wind-up blow on a circle around it.
export const MON = {
  // The animals of the open lands (shared/gta/country.js): they do not fight — they graze and run from people; drawn as low-poly
  // models (client/animals.js), not sprites. Hunting them pays a little; the cows belong to the farms. A target of the shooting range too.
  deer: { name: 'Олень', model: 'deer', passive: true, h: 1.5, r: 0.6, hp: 120, dmg: 0, bat: 1, wind: 0.3, range: 1, spd: 8.5, aggro: 22, xp: 30, gold: [6, 12] },
  hare: { name: 'Заяц', model: 'hare', passive: true, h: 0.5, r: 0.3, hp: 40, dmg: 0, bat: 1, wind: 0.3, range: 1, spd: 9.5, aggro: 14, xp: 12, gold: [2, 5] },
  cow: { name: 'Корова', model: 'cow', passive: true, h: 1.4, r: 0.8, hp: 260, dmg: 0, bat: 1, wind: 0.3, range: 1, spd: 2.6, aggro: 5, xp: 0, gold: [0, 0] },
  dummy: { name: 'Мишень', model: 'target', passive: true, h: 1.7, r: 0.45, hp: 50, dmg: 0, bat: 1, wind: 0.3, range: 1, spd: 0, aggro: 0, xp: 0, gold: [0, 0] },
  // the fields and the southern hills
  wolfling: { name: 'Волчонок', sprite: 'u0_wolfling', glb: 'assets/models/wolfling.glb', h: 1.25, r: 0.55, hp: 140, dmg: 9, bat: 0.9, wind: 0.25, range: 1.3, spd: 6.2, aggro: 11, xp: 30, gold: [2, 5] },
  boar: { name: 'Кабан', sprite: 'boar', glb: 'assets/models/boar.glb', h: 1.15, r: 0.75, hp: 230, dmg: 16, bat: 1.3, wind: 0.35, range: 1.5, spd: 5, aggro: 10, xp: 45, gold: [3, 7] },
  poacher: { name: 'Браконьер', sprite: 'u0_poacher', glb: 'assets/models/poacher.glb', h: 1.85, r: 0.45, hp: 160, dmg: 14, bat: 1.6, wind: 0.5, range: 15, spd: 4.2, aggro: 16, xp: 45, gold: [5, 10],
    proj: { kind: 'bullet', spd: 45 } },
  // the dark forest (north)
  bandit: { name: 'Бандит', sprite: 'bandit', glb: 'assets/models/bandit.glb', h: 1.85, r: 0.45, hp: 380, dmg: 28, bat: 1.1, wind: 0.3, range: 1.6, spd: 5.2, aggro: 13, xp: 90, gold: [10, 20] },
  bear: { name: 'Грозовой медведь', sprite: 'bear', glb: 'assets/models/bear.glb', h: 1.9, r: 1.0, hp: 650, dmg: 40, bat: 1.5, wind: 0.45, range: 1.9, spd: 4.6, aggro: 11, xp: 120, gold: [12, 24] },
  archer: { name: 'Лучница', sprite: 'u1_reedarcher', glb: 'assets/models/archer.glb', h: 1.85, r: 0.45, hp: 280, dmg: 30, bat: 1.7, wind: 0.55, range: 19, spd: 4.4, aggro: 19, xp: 100, gold: [12, 22],
    proj: { kind: 'arrow', spd: 30 } },
  alpha: { name: 'Вожак-оборотень', sprite: 'u0_wolfalpha', glb: 'assets/models/alpha.glb', h: 2.5, r: 0.8, hp: 1200, dmg: 45, bat: 1.2, wind: 0.35, range: 2, spd: 5.8, aggro: 14, xp: 260, gold: [30, 50],
    elite: true, slam: { r: 4.2, dmg: 90, stun: 1, cd: 8, wind: 1.0 } },
  ironbear: { name: 'Железный медведь', sprite: 'boss_ironbear', glb: 'assets/models/ironbear.glb', h: 4.4, r: 1.8, hp: 5000, dmg: 85, bat: 1.7, wind: 0.5, range: 2.4, spd: 4.4, aggro: 18, xp: 1500, gold: [300, 400],
    boss: true, slam: { r: 6.5, dmg: 220, stun: 1.3, cd: 9, wind: 1.3 } },
  // the swamps (west)
  shishiga: { name: 'Шишига', sprite: 'u1_shishiga', glb: 'assets/models/shishiga.glb', h: 1.6, r: 0.45, hp: 260, dmg: 18, bat: 0.9, wind: 0.25, range: 1.4, spd: 6, aggro: 12, xp: 60, gold: [6, 12] },
  marshboar: { name: 'Топяной кабан', sprite: 'u1_marshboar', glb: 'assets/models/marshboar.glb', h: 1.35, r: 0.85, hp: 480, dmg: 30, bat: 1.4, wind: 0.4, range: 1.7, spd: 5, aggro: 10, xp: 85, gold: [8, 16] },
  boghag: { name: 'Болотная ведьма', sprite: 'u1_boghag', glb: 'assets/models/boghag.glb', h: 1.9, r: 0.45, hp: 300, dmg: 26, bat: 1.8, wind: 0.6, range: 17, spd: 4, aggro: 18, xp: 90, gold: [10, 18],
    proj: { kind: 'bolt', spd: 22, color: 0x8dff4a } },
  drownknight: { name: 'Утопленный рыцарь', sprite: 'u1_drownknight', glb: 'assets/models/drownknight.glb', h: 2.3, r: 0.7, hp: 1300, dmg: 42, bat: 1.3, wind: 0.4, range: 1.9, spd: 4.6, aggro: 13, xp: 280, gold: [30, 50],
    elite: true, slam: { r: 4.2, dmg: 95, stun: 1, cd: 8, wind: 1.0 } },
  catfishking: { name: 'Сом-Царь', sprite: 'u1_catfishking', glb: 'assets/models/catfishking.glb', h: 4.0, r: 1.8, hp: 6000, dmg: 90, bat: 1.6, wind: 0.5, range: 2.6, spd: 4.2, aggro: 18, xp: 1500, gold: [300, 400],
    boss: true, slam: { r: 7, dmg: 210, stun: 1.3, cd: 9, wind: 1.3 } },
  // the steppe (east)
  ashwolf: { name: 'Пепельный волк', sprite: 'u4_ashwolf', glb: 'assets/models/ashwolf.glb', h: 1.5, r: 0.7, hp: 520, dmg: 34, bat: 1.0, wind: 0.3, range: 1.6, spd: 6.8, aggro: 13, xp: 120, gold: [12, 22] },
  sandscorp: { name: 'Песчаный скорпион', sprite: 'u4_sandscorp', glb: 'assets/models/sandscorp.glb', h: 1.3, r: 0.8, hp: 700, dmg: 42, bat: 1.4, wind: 0.4, range: 1.8, spd: 5, aggro: 11, xp: 140, gold: [14, 26] },
  centaur: { name: 'Кентавр', sprite: 'u4_centaur', glb: 'assets/models/centaur.glb', h: 2.1, r: 0.6, hp: 520, dmg: 38, bat: 1.6, wind: 0.5, range: 21, spd: 6, aggro: 20, xp: 150, gold: [15, 28],
    proj: { kind: 'arrow', spd: 34 } },
  kharakternik: { name: 'Характерник', sprite: 'u4_kharakternik', glb: 'assets/models/kharakternik.glb', h: 1.9, r: 0.45, hp: 480, dmg: 44, bat: 1.9, wind: 0.6, range: 18, spd: 4.6, aggro: 18, xp: 150, gold: [16, 30],
    proj: { kind: 'bolt', spd: 24, color: 0xff8a2a } },
  ataman: { name: 'Атаман', sprite: 'u4_ataman', glb: 'assets/models/ataman.glb', h: 2.4, r: 0.7, hp: 1900, dmg: 60, bat: 1.3, wind: 0.4, range: 2, spd: 5.2, aggro: 14, xp: 400, gold: [45, 70],
    elite: true, slam: { r: 4.5, dmg: 130, stun: 1.1, cd: 8, wind: 1.0 } },
  threehead: { name: 'Змей Горыныч', sprite: 'u4_threehead', glb: 'assets/models/threehead.glb', h: 5, r: 2.2, hp: 8000, dmg: 110, bat: 1.7, wind: 0.5, range: 2.8, spd: 4.6, aggro: 20, xp: 2000, gold: [450, 600],
    boss: true, slam: { r: 7.5, dmg: 260, stun: 1.4, cd: 9, wind: 1.3 } },
  // the mountains (the far south, Лысая гора)
  goat: { name: 'Козёл-бодун', sprite: 'u0_goat', glb: 'assets/models/goat.glb', h: 1.55, r: 0.6, hp: 560, dmg: 36, bat: 1.1, wind: 0.3, range: 1.6, spd: 7, aggro: 13, xp: 130, gold: [14, 24] },
  snowleopard: { name: 'Снежный барс', sprite: 'u3_snowleopard', glb: 'assets/models/snowleopard.glb', h: 1.15, r: 0.75, hp: 640, dmg: 44, bat: 0.9, wind: 0.25, range: 1.6, spd: 7.6, aggro: 14, xp: 150, gold: [16, 28] },
  eagle: { name: 'Горный орёл', sprite: 'u4_eagle', glb: 'assets/models/eagle.glb', h: 1.7, r: 0.6, hp: 430, dmg: 38, bat: 1.0, wind: 0.3, range: 1.8, spd: 7.4, aggro: 16, xp: 140, gold: [14, 26] },
  harpy: { name: 'Гарпия', sprite: 'harpy', glb: 'assets/models/harpy.glb', h: 2.0, r: 0.5, hp: 480, dmg: 42, bat: 1.7, wind: 0.5, range: 19, spd: 5.5, aggro: 20, xp: 160, gold: [16, 30],
    proj: { kind: 'bolt', spd: 26, color: 0xc27aff } },
  snowtroll: { name: 'Снежный тролль', sprite: 'u3_snowtroll', glb: 'assets/models/snowtroll.glb', h: 2.4, r: 0.9, hp: 1150, dmg: 56, bat: 1.5, wind: 0.45, range: 2.0, spd: 4.8, aggro: 12, xp: 210, gold: [20, 36] },
  yeti: { name: 'Йети-шатун', sprite: 'u3_yeti', glb: 'assets/models/yeti.glb', h: 2.9, r: 1.0, hp: 2400, dmg: 68, bat: 1.3, wind: 0.4, range: 2.2, spd: 5.4, aggro: 14, xp: 470, gold: [50, 80],
    elite: true, slam: { r: 4.8, dmg: 140, stun: 1.2, cd: 8, wind: 1.0 } },
  // by the airfield, where everybody comes into the world (shared/sim/bossfight.js spawnBossCamp): a boss with a fight of its
  // own (fight: BOSS_FIGHT.wyrm), for a hero of the first levels with friends or of the tenth alone
  firewyrm: { name: 'Огнезмей', sprite: 'u4_threehead', glb: 'assets/models/threehead.glb', h: 4.2, r: 1.9, hp: 4500, dmg: 60, bat: 1.7, wind: 0.5, range: 2.8, spd: 4.6, aggro: 22, xp: 900, gold: [200, 300],
    boss: true, fight: 'wyrm' },
  baldwitch: { name: 'Ведьма Лысой горы', sprite: 'u4_baldwitch', glb: 'assets/models/baldwitch.glb', h: 3.8, r: 1.3, hp: 9500, dmg: 120, bat: 1.6, wind: 0.5, range: 2.6, spd: 4.8, aggro: 20, xp: 2400, gold: [500, 700],
    boss: true, slam: { r: 7.5, dmg: 280, stun: 1.4, cd: 9, wind: 1.3 } },
};
// The beasts of the dungeons (shared/config/dungeon.js): the look of a beast of the open lands, their own name, stronger (k: health,
// experience and gold); a warden (big) and a little bigger body
const deep = (base, name, k = 1.3, big = false) => {
  const B = MON[base];
  return { ...B, name, hp: Math.round(B.hp * k), xp: Math.round(B.xp * k), gold: B.gold.map(g => Math.round(g * k)), dmg: Math.round(B.dmg * (big ? 1.3 : 1.1)), h: B.h * (big ? 1.25 : 1), r: B.r * (big ? 1.2 : 1), boss: big || B.boss,
    grow: big ? 1.25 : 1 }; // (grow: its 3D model is drawn this much bigger than the beast's it is made from, as `h` grew: client/monster-model.js)
};
Object.assign(MON, {
  m_scorp: deep('sandscorp', 'Хрустальный скорпион'),
  m_wolf: deep('ashwolf', 'Пещерный волк'),
  m_imp: deep('shishiga', 'Шахтная шишига'),
  m_ataman: deep('ataman', 'Атаман штолен', 4, true),
  m_yeti: deep('yeti', 'Хозяин глубин', 3.5, true),
  m_alpha: deep('alpha', 'Вожак пещерной стаи', 4, true),
  m_drowned2: deep('drownknight', 'Затопленный капитан', 4, true),
  m_golem2: deep('snowtroll', 'Рудный великан', 4, true),
});
// The dead of the dungeons, drawn as 3D models (client/monster-model.js; made by tools/models/skeleton.py). A fifth taller than a
// hero. The warrior: sword and shield; the archer: shoots from afar; the brute: a huge two-handed sword, slow, hard to kill.
Object.assign(MON, {
  skel_warrior: { name: 'Скелет-мечник', glb: 'assets/models/skel-warrior.glb', h: 2.2, r: 0.5, hp: 900, dmg: 40, bat: 1.2, wind: 0.4, range: 1.9,
    spd: 4.8, aggro: 13, xp: 160, gold: [16, 28] },
  skel_archer: { name: 'Скелет-лучник', glb: 'assets/models/skel-archer.glb', h: 2.2, r: 0.45, hp: 480, dmg: 34, bat: 1.8, wind: 0.6, range: 20,
    spd: 4.4, aggro: 20, xp: 140, gold: [14, 26], proj: { kind: 'arrow', spd: 32 } },
  skel_brute: { name: 'Скелет-громила', glb: 'assets/models/skel-brute.glb', h: 2.45, r: 0.75, hp: 2600, dmg: 75, bat: 2.0, wind: 0.75, range: 2.6,
    spd: 4.2, aggro: 12, xp: 380, gold: [36, 60], elite: true, slam: { r: 4.6, dmg: 140, stun: 1.1, cd: 9, wind: 1.1 } },
});
// Camps (neutral camps as in Dota) are placed by the world generator, `count` per land, the further from the city
// the later (harder) composition. They come back some time after the whole camp is dead.
export const CAMP_SETS = {
  fields: { count: 16, comps: [['wolfling', 'wolfling', 'wolfling', 'boar'], ['boar', 'boar', 'poacher'], ['wolfling', 'wolfling', 'wolfling', 'wolfling'],
    ['poacher', 'poacher', 'boar'], ['boar', 'boar', 'wolfling', 'wolfling'], ['poacher', 'wolfling', 'wolfling']] },
  hills: { count: 9, comps: [['boar', 'boar', 'boar'], ['bandit', 'poacher', 'poacher'], ['wolfling', 'wolfling', 'wolfling', 'bandit'], ['poacher', 'poacher', 'poacher'], ['bandit', 'bandit', 'boar']] },
  swamp: { count: 10, comps: [['shishiga', 'shishiga', 'shishiga'], ['marshboar', 'shishiga', 'shishiga'], ['boghag', 'shishiga', 'shishiga'], ['marshboar', 'marshboar', 'boghag'], ['drownknight', 'shishiga', 'shishiga']] },
  forest: { count: 11, comps: [['bandit', 'bandit', 'archer'], ['bear', 'bandit', 'archer'], ['archer', 'archer', 'bandit'], ['bear', 'bear'], ['alpha', 'wolfling', 'wolfling']] },
  mountains: { count: 8, comps: [['goat', 'goat', 'goat'], ['goat', 'eagle', 'eagle'], ['snowleopard', 'snowleopard', 'goat'], ['harpy', 'harpy', 'eagle'],
    ['snowtroll', 'harpy', 'harpy'], ['snowtroll', 'snowleopard', 'snowleopard'], ['yeti', 'snowtroll', 'harpy']] },
  steppe: { count: 11, comps: [['ashwolf', 'ashwolf', 'ashwolf'], ['sandscorp', 'sandscorp', 'centaur'], ['centaur', 'centaur', 'kharakternik'], ['kharakternik', 'ashwolf', 'ashwolf'], ['ataman', 'sandscorp', 'ashwolf']] },
};
// the new lands' camps (placed after the old ones, with their own randomness)
export const OUTER_CAMPS = {
  coast: { count: 9, comps: [['poacher', 'poacher', 'bandit'], ['shishiga', 'shishiga', 'drownknight'], ['bandit', 'bandit', 'archer'], ['drownknight', 'drownknight', 'boghag'], ['bandit', 'archer', 'archer', 'poacher']] },
  desert: { count: 11, comps: [['sandscorp', 'sandscorp', 'sandscorp'], ['centaur', 'sandscorp', 'sandscorp'], ['ashwolf', 'ashwolf', 'kharakternik'], ['centaur', 'centaur', 'ataman'], ['ataman', 'kharakternik', 'sandscorp']] },
  taiga: { count: 11, comps: [['bear', 'bear', 'alpha'], ['alpha', 'wolfling', 'wolfling', 'wolfling'], ['snowleopard', 'snowleopard', 'bear'], ['snowtroll', 'bear', 'archer'], ['yeti', 'snowtroll', 'snowleopard']] },
  canyon: { count: 11, comps: [['harpy', 'harpy', 'eagle'], ['bandit', 'bandit', 'archer', 'archer'], ['centaur', 'harpy', 'harpy'], ['snowtroll', 'harpy', 'eagle'], ['ataman', 'archer', 'archer', 'harpy']] },
};
// A boss's own fight (shared/sim/bossfight.js). place: where the airfield's boss stands — `out` m outside its safe circle, the
// first free spot from the angle `from` (rad) on, level (`flat` m round it rise under `rise` m) and dry (the ground over `dry` m).
// Of a fight: gap: s between its moves [calm, enraged]; rage: enraged under this share of its health; roar: s it roars then;
// order: its moves in turn [calm, enraged].
//   breath: a cone of fire — range m, half its angle (rad), wind: s it is seen coming, dur: s it burns, a tick every `tick` s of dmg;
//   rain: fire falls into circles of r m — n of them [calm, enraged], one on every hero within reach m, the rest within spread m of
//     its target; wind: s till it lands, dmg; cast: s the boss stands calling it;
//   wave: a ring of fire wid m wide runs out from it at speed m/s as far as max m, after wind s; dmg to whoever stands on the ground
export const BOSS_FIGHT = {
  place: { mon: 'firewyrm', out: 70, from: 2.4, flat: 16, rise: 2.5, dry: 0.5 },
  wyrm: {
    gap: [3, 1.8], rage: 0.5, roar: 1.4, order: [['breath', 'rain'], ['wave', 'breath', 'rain']],
    breath: { range: 17, half: 0.45, wind: 1.1, dur: 1.6, tick: 0.2, dmg: 24 },
    rain: { n: [4, 7], r: 3.2, reach: 40, spread: 9, wind: 1.4, dmg: 120, cast: 0.7 },
    wave: { speed: 11, max: 26, wid: 1.4, wind: 0.9, dmg: 100 },
  },
};
export const CAMP_LEASH = 28, CAMP_RESPAWN = 40, BOSS_LEASH = 46, BOSS_RESPAWN = 120;
