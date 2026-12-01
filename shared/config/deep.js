// The deep dungeons, «Подземелья» (shared/deep-map.js: the map `deep`; their doors on the big island: shared/map-ways.js
// deepWays): MID's six big dungeons by its own plans (shared/world/dungeon-data.js, laid by shared/world/dungeon.js
// layDungeon), each a dungeon of its own in a row on a map under the ground, played as the old world's are
// (shared/dungeons.js: packs asleep while nobody is in, wardens holding the seals, a final boss), and each with a chest
// by its boss in a cage the boss holds shut. One walks in at its door on the big island (from its first level) and out
// by its way back to that door. The old world's six (config/dungeon.js DUNGEONS) stay as they are.
// Units: metres, seconds, levels; a dungeon's cell is MID's (config/dungeon.js DUNGEON.cell, 2.4 m).

/** How the map lies. */
export const DEEP_MAP = {
  key: 'deep', // the map's name (shared/island.js MAPS; ?map=deep)
  name: 'Подземелья',
  seed: 6,
  edge: 4000, // m each way from the middle: the world's square (the six lie in a row along x, the row's middle at 0)
  deep: -40, // m: the land under them, never seen (each dungeon's floor lies over it): answered where there is no dungeon
  y: 0, // m: the floor's height in every dungeon
  gap: 200, // m of rock between two dungeons of the row
  wall: 12, // m: the walls' height, as the page draws them (to the ceiling)
  roof: 12, // m from the floor to the ceiling: a hanging box over each dungeon (the camera and a jump stay under it; a ray under it passes)
  way: 'deep-', // a dungeon's way's word is this and its key (?map=deep&at=deep-bobr): the island's ring to Minsk has the word 'minsk'
  out: 'Наверх', // the name over a dungeon's way back to its door
  car: 6, // m to her right (or left) of where one comes in with no word of a way: her car waits there
  // the chest by the final boss: in a cage of iron (a seal the boss holds shut: shared/world/dungeon.js layDungeon): its
  // ring r cells from its middle, its middle `from`..`to` cells from the boss's; epic (3), of the boss's level; it lies
  // again `wait` s after it was first opened (as long as the boss is down: config/dungeon.js DEN.respawn.boss)
  cage: { r: 1, from: 5, to: 16 },
  chest: { rare: 3, wait: [1800, 1800] },
  pack: [3, 4], // creatures in a pack that stands where MID had one creature [least, most]: as the mine's (MID's packs of DEN.pack swarmed a heroine three levels over a dungeon's first: tools/dungeon-pay.js)
  // s after a pack fell until it stands again (out of everybody's sight): a warden an hour, so that a heroine alone fells
  // a seal's five wardens, spread over a dungeon of 800 m and more, before the first of them stands again, and still
  // has the time to reach the boss (MID's ten minutes were a party's: the bot alone needs 20–30 min for the five of
  // Казематы крепости, tools/deep-test.js); the boss half an hour, as the mine's (MINE.back); a pack five minutes, so
  // that a cleared hall stays cleared a while
  back: { mob: 300, warden: 3600, boss: 1800 },
  // the wardens and the boss: × the health and the blow a warden and a boss of a dungeon of their level have (config/
  // dungeon.js GRADES: MID's were a party's of eight; the owner's rule: harder than the field, yet a heroine three
  // levels over a dungeon's first gets through it alone without a fall: tools/dungeon-pay.js), their experience by their
  // health; the boss a leader (its guard, its blow on a circle, its rage: config/bestiary.js RAID), as the mine's
  warden: { hp: 0.5, dmg: 0.55 },
  boss: { hp: 0.55, dmg: 0.42 },
  // a door on the big island (map-ways.js deepWays): a mound of rock with a gate in it, its name and levels over it,
  // as the mine's (MINE.door), each dungeon's in its own stone (client/deep-door.js). m: the mound's width across and
  // its depth behind the mouth, the mouth's width, how far its sides come out before it, the back wall's from it; ahead:
  // m from where she stands to enter (the map's W.dunDoors: facing the door) to the mouth's ring. While the big island's
  // plan puts them nowhere, they stand as stand-ins in a row by where the game begins: looked for `from`..`to` m from
  // it in `ways` ways round it, `apart` m between two along the row, `room` m of free level ground at each (`level` m
  // of rise from where she stands to the mouth at most, `slope` at most under it), `keep` m from every thing there
  door: { wide: 9, deep: 7, mouth: 4.4, lip: 0.6, back: 3.2, ahead: 6, from: 60, to: 420, step: 8, ways: 24, apart: 13, room: 6, level: 1.2, slope: 0.18, keep: 14 },
};

/**
 * The six, by their levels (the new world's bands: config/progress.js BANDS). key: its name in the code (and its seals'
 * bits by its place here); plan: MID's plan it is laid by (mirror: left to right: the sixth is Kyiv's again); name:
 * MID's own (60-big-dungeons.js BIG_DEFS); lv: the levels it is for (its door lets one in from the first; its creatures
 * are of levels in it by how deep they stand, as far as their tier's band allows); at: where its door stands on the
 * big island by the world's plan (W.dunDoors). fams: MID's families of creatures → this game's kinds that look the
 * part, of tiers a hero of its first level has opened (D till 15, C from 15, B from 30, A from 45, S from 60); a kind's
 * sort is 'kind/sort' (config/bestiary.js SUBS), and a list is the first this game has (the ice sorts come with the
 * world's rebuild; till then the kind after them). minis: its wardens in MID's order, [kind, name]; boss: [kind, name].
 */
export const DEEP = [
  {
    key: 'bobr', plan: 'bobr', name: 'Казематы крепости', lv: [12, 22], at: 'east of Город Надежды',
    fams: { cratrat: 'wolf', casebat: 'wispRed', sapper: 'orc', garrison: 'skeleton', powderkeg: 'wispBlue', bastion: 'yeti' },
    minis: [['wolf', 'Крысиный король'], ['orc', 'Сапёрный бригадир'], ['wispBlue', 'Призрачный канонир'], ['skeleton', 'Штабс-капитан Тень'], ['kraken', 'Кирпичный голем']],
    boss: ['yeti', 'Бобёр-Цитадель'],
  },
  {
    key: 'wars', plan: 'wars', name: 'Янтарный лабиринт', lv: [20, 30], at: 'the desert of the west way',
    fams: { amberbeetle: 'salamander', amberspirit: 'nightmare', amberwasp: 'predator', minotaur: 'unicorn', resin: 'salamander', shrineguard: 'nightmare' },
    minis: [['predator', 'Королева ос'], ['salamander', 'Смоляной исполин'], ['nightmare', 'Янтарный голем'], ['nightmare', 'Ржавый маршал'], ['salamander', 'Хранитель печати'], ['predator', 'Золотой скарабей'], ['unicorn', 'Бронзовый страж'], ['unicorn', 'Минотавр-вожак'], ['nightmare', 'Янтарная дева']],
    boss: ['nightmare', 'Хозяин Лабиринта'],
  },
  {
    key: 'minsk', plan: 'minsk', name: 'Затопленные копи', lv: [30, 45], at: 'the swamps of the east way',
    fams: { salamander: 'salamander', glowcap: 'centaur', drowned: 'naga', claygolem: 'nightmare', crystalspider: 'predator', orecentipede: 'naga' },
    minis: [['naga', 'Бригадир утопленников'], ['salamander', 'Матка саламандр'], ['centaur', 'Грибной старейшина'], ['naga', 'Рудный змей'], ['nightmare', 'Сердце копей']],
    boss: ['naga', 'Цмок'],
  },
  {
    key: 'msk', plan: 'msk', name: 'Хрустальные пещеры', lv: [45, 55], at: 'the ice land',
    fams: { rimewolf: ['wolf/ice', 'cerberus'], crystalhog: 'cerberus', frostghoul: ['yeti/snow', 'angel'], blizzwisp: 'djinn', deathless: 'angel', icegolem: ['yeti/snow', 'angel'] },
    minis: [['djinn', 'Метелица'], [['yeti/snow', 'cerberus'], 'Хрустальный медведь'], ['angel', 'Карачун'], ['djinn', 'Мёрзлая Жар-птица'], ['angel', 'Кощеев ключник']],
    boss: ['angel', 'Кощей Бессмертный'],
  },
  {
    key: 'kiev', plan: 'kiev', name: 'Пепельные курганы', lv: [55, 70], at: 'the sky crags by Последний бастион',
    fams: { ashdead: 'angel', embersnake: 'cerberus', ashraven: 'djinn', mavka: 'djinn', vovkulak: 'cerberus', stonebaba: 'angel' },
    minis: [['djinn', 'Соловей-Разбойник'], ['cerberus', 'Волколак-вожак'], ['djinn', 'Баба-Яга'], ['angel', 'Тугарин Змеевич'], ['angel', 'Курганный князь']],
    boss: ['angel', 'Идолище Поганое'],
  },
  {
    key: 'throne', plan: 'kiev', mirror: true, name: 'Трон тирана', lv: [75, 100], at: 'inside МИД\'s crater',
    fams: { ashdead: 'deathTyrant', embersnake: 'dragon', ashraven: 'dragon', mavka: 'deathTyrant', vovkulak: 'deathTyrant', stonebaba: 'dragon' },
    minis: [['dragon', 'Чёрный змей'], ['deathTyrant', 'Палач трона'], ['dragon', 'Пепельная княжна'], ['dragon', 'Огненный страж'], ['deathTyrant', 'Тень тирана']],
    boss: ['deathTyrant', 'Тиран'],
  },
];
