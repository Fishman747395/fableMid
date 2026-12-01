// The dungeons: six of them, laid past the world's east edge from MID's plans (shared/world/dungeon-data.js, made by
// tools/dungeons/import-mid.mjs; shared/world/dungeon.js lays them), played by shared/dungeons.js on this game's own
// creatures (config/bestiary.js SPECIES). A row of six portals stands just outside МИД (Mid-City), each with its name
// and its levels over it; one walks in on foot, from the first level of its range (the server decides online).
// Inside: packs of 4–5 along the way that notice as one, twice as strong as the open world's (twice the health, twice
// the blow, twice the experience: the owner's rule, the same as in a villa's rooms; MID's stood alone, four times as strong); the wardens
// are seals: while one lives, the way to the final boss is shut; a creature stands again a minute after it fell, a
// warden ten, the boss thirty. Units: metres, seconds, levels.

/** How they lie. */
export const DUNGEON = {
  cell: 2.4, // m: one cell of MID's grid (its 20 units): a corridor of MID's 8 cells is ~19 m
  y: 2, // m: the floor's height
  wall: 7, // m: how high the rock walls are drawn, and the ceiling over them
  roof: 10,
  x0: 7600, // m: the first one's west edge, past the world's east edge (±6900); the next lies `gap` m east of the one before
  z0: -700, // m: their north edge
  gap: 200,
  gate: 12, // m round the entrance: no creature stands there (the portal back is there)
  keep: 0.2, // of MID's single creatures' places, this share holds a pack (MID's stood every ~12 m: a pack every ~30 m, DEN.pack creatures each)
  r: 2.2, // m: a portal's ring, walked into on foot
  // the row of portals by МИД: beside the road out of the city its shop stands at (the kiosk, «Лавка Мид-Сити»), `past`
  // m along it beyond the shop, `side` m off the road's middle on the side away from the shop, `gap` m apart along it
  row: { past: 40, side: 22, gap: 13, clear: 9 },
  out: 4, // m from the portal she walked into to where she comes back out of a dungeon, towards the road
};

/**
 * The six. key: its name in the code (and its seal's bit by its place in the list); plan: MID's plan it is laid by
 * (mirror: left to right, the sixth is Kyiv's again); name: Russian, MID's own (60-big-dungeons.js BIG_DEFS) where it
 * has one; lv: the levels it is for: from the first one may walk in, its creatures are of levels in it (by how deep
 * they stand), as far as their tier's band allows (config/progress.js BANDS). fams: MID's families of creatures →
 * this game's kinds that look the part, of tiers a hero of its first level has opened (none of S before the fourth);
 * minis: its wardens in MID's order, [kind, name]; boss: [kind, name].
 */
export const DUNGEONS = [
  {
    key: 'bobr', plan: 'bobr', name: 'Казематы крепости', lv: [1, 22],
    fams: { cratrat: 'wolf', casebat: 'wispRed', sapper: 'orc', garrison: 'skeleton', powderkeg: 'wispBlue', bastion: 'yeti' },
    minis: [['wolf', 'Крысиный король'], ['orc', 'Сапёрный бригадир'], ['wispBlue', 'Призрачный канонир'], ['skeleton', 'Штабс-капитан Тень'], ['kraken', 'Кирпичный голем']],
    boss: ['yeti', 'Бобёр-Цитадель'],
  },
  {
    key: 'minsk', plan: 'minsk', name: 'Затопленные копи', lv: [22, 45],
    fams: { salamander: 'salamander', glowcap: 'salamander', drowned: 'nightmare', claygolem: 'nightmare', crystalspider: 'predator', orecentipede: 'unicorn' },
    minis: [['nightmare', 'Бригадир утопленников'], ['salamander', 'Матка саламандр'], ['nightmare', 'Грибной старейшина'], ['unicorn', 'Рудный змей'], ['predator', 'Сердце копей']],
    boss: ['salamander', 'Цмок'],
  },
  {
    key: 'wars', plan: 'wars', name: 'Янтарный лабиринт', lv: [45, 60],
    fams: { amberwasp: 'centaur', amberspirit: 'centaur', amberbeetle: 'naga', resin: 'naga', shrineguard: 'angel', minotaur: 'cerberus' },
    minis: [['djinn', 'Королева ос'], ['naga', 'Смоляной исполин'], ['angel', 'Янтарный голем'], ['angel', 'Ржавый маршал'], ['djinn', 'Хранитель печати'], ['cerberus', 'Золотой скарабей'], ['angel', 'Бронзовый страж'], ['cerberus', 'Минотавр-вожак'], ['djinn', 'Янтарная дева']],
    boss: ['angel', 'Хозяин Лабиринта'],
  },
  {
    key: 'msk', plan: 'msk', name: 'Хрустальные пещеры', lv: [60, 75],
    fams: { rimewolf: 'cerberus', crystalhog: 'cerberus', frostghoul: 'angel', blizzwisp: 'djinn', deathless: 'deathTyrant', icegolem: 'dragon' },
    minis: [['djinn', 'Метелица'], ['cerberus', 'Хрустальный медведь'], ['angel', 'Карачун'], ['dragon', 'Мёрзлая Жар-птица'], ['deathTyrant', 'Кощеев ключник']],
    boss: ['deathTyrant', 'Кощей Бессмертный'],
  },
  {
    key: 'kiev', plan: 'kiev', name: 'Пепельные курганы', lv: [75, 90],
    fams: { ashdead: 'angel', embersnake: 'cerberus', ashraven: 'djinn', mavka: 'deathTyrant', vovkulak: 'deathTyrant', stonebaba: 'dragon' },
    minis: [['dragon', 'Соловей-Разбойник'], ['deathTyrant', 'Волколак-вожак'], ['dragon', 'Баба-Яга'], ['dragon', 'Тугарин Змеевич'], ['deathTyrant', 'Курганный князь']],
    boss: ['deathTyrant', 'Идолище Поганое'],
  },
  {
    key: 'throne', plan: 'kiev', mirror: true, name: 'Трон тирана', lv: [90, 100],
    fams: { ashdead: 'deathTyrant', embersnake: 'dragon', ashraven: 'dragon', mavka: 'deathTyrant', vovkulak: 'deathTyrant', stonebaba: 'dragon' },
    minis: [['dragon', 'Чёрный змей'], ['deathTyrant', 'Палач трона'], ['dragon', 'Пепельная княжна'], ['dragon', 'Огненный страж'], ['deathTyrant', 'Тень тирана']],
    boss: ['deathTyrant', 'Тиран'],
  },
];

/**
 * How strong a creature is, by its grade (a Mon's `grade`, its place here): × its kind's health and blow at its level,
 * × its size, × the experience it gives. A dungeon's and a villa's rooms': twice the health and the blow of the open
 * world's (they stand in packs of 4–5: a pack is ten of the open world's creatures); a pack's leader here and there is
 * seasoned (its health ×2 more, its blow a quarter more, a third bigger); the experience follows the health (MID:
 * «experience and gold follow the health»).
 */
export const GRADES = [
  { hp: 1, dmg: 1, k: 1, xp: 1 }, // 0: the open world's
  { hp: 2, dmg: 2, k: 1, xp: 2 }, // 1: a dungeon's, a villa's rooms' (the owner's: twice as strong as outside, in packs)
  { hp: 4, dmg: 2.5, k: 1.3, xp: 4 }, // 2: a seasoned one (MID's flag)
  { hp: 14, dmg: 2.6, k: 1.7, xp: 14 }, // 3: a warden
  { hp: 45, dmg: 3, k: 2.4, xp: 45 }, // 4: the final boss
];
/** The grade of a pack's leader, a dungeon's or the open world's elite (a pack's `lead`): seasoned. */
export const LEAD = 2;

/** The creatures of the dungeons (shared/dungeons.js, monsters.js). */
export const DEN = {
  respawn: { mob: 60, warden: 600, boss: 1800 }, // s after it fell until it stands again where it stood (MID: «крипы 1 минута», wardens 10 min, the boss — the owner's 30 min)
  leash: { mob: 32, warden: 35, boss: 35 }, // m from its place: further, it lets her go and walks back, whole (a pack goes as fast as she runs, MON.chase: from 70 m a flight dragged pack after pack along)
  aggro: 10, // m: a creature of a dungeon notices her this near at most (MID: under the spacing of the creatures, so the one fought does not bring its neighbours)
  patrol: 0.5, // a patrol walks at this share of its speed
  most: 3, // creatures in one patrol at most
  pack: [4, 5], // creatures in a pack that stands [least, most]: where MID had one creature (the owner's: as the villas' crowds, twice as strong)
  spread: 1.6, // m round its spot a pack's creatures stand
  every: 4, // a patrol's way: every this many of MID's cells
  deep: 0.7, // a warden's level: at least this share of the way up the dungeon's levels
  // What a dungeon pays (the owner's rule: «в подземельях должно быть выгоднее, но тяжелее качаться», dungeons pay
  // more than the open field, and are harder). Harder: its creatures twice as strong as the field's of their level
  // (GRADES), in packs (DEN.pack; the mine's and the deep dungeons' 3–4), its wardens and boss more. Its experience
  // follows their strength (GRADES xp) and they stand thick: the same bot gets three to four times the field's
  // experience a minute there at the dungeon's first level, and falls where it never falls in the field
  // (tools/dungeon-pay.js), so no more is laid on it. Its things: a creature of a den (the mine's, the deep dungeons',
  // the old world's; not a villa's rooms') drops a thing `drop` × as often as one of the field of its tier, its colour
  // as from the tier `up` over its own (as a leader's, loot.js), besides the chests by the bosses.
  pay: { drop: 2, up: 1 },
};
