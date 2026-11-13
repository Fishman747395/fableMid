// The dungeons (shared/world/dungeon.js): their plans are MID's (shared/world/dungeon-data.js, tools/dungeons/import-mid.mjs), what is in
// them is GTA MID's. A dungeon lies past the edge of the world (nobody walks or drives there): a portal in the world takes one in,
// the portal by its entrance takes one back. Units: metres, seconds.
export const DUNGEONS = [
  {
    key: 'minsk', // MID's plan: its Flooded Mines
    id: 'mines',
    name: 'Затопленные шахты',
    sub: 'подземелье · монстры ур. 8–12',
    cell: 2.4, // m: one cell of MID's grid
    x0: 7600, // the plan's top-left corner, past the world's edge (±6900)
    z0: -600,
    y: 2, // the floor
    wall: 7, // how high the rock walls are drawn, and the ceiling over them
    roof: 10,
    // the portal in the world: in the fields by the airfield, north of the hangar (where new heroes come in)
    portal: { x: 2770, z: 1088 },
    gate: 12, // m round the entrance: safe (the portal back is there)
    // MID's six families of its creatures → the beasts of GTA MID that look the part (shared/config/monsters.js: the mine's own)
    fams: { claygolem: 'skel_brute', crystalspider: 'm_scorp', drowned: 'skel_warrior', glowcap: 'skel_archer', orecentipede: 'm_wolf', salamander: 'm_imp' },
    minis: ['m_ataman', 'm_yeti', 'm_alpha', 'm_drowned2', 'm_golem2'], // the wardens MB1…MB5
    boss: 'catfishking',
    keep: 0.5, // of MID's single creatures, this share (they stood every ~12 m: twice as thick as GTA MID's beasts)
    pace: 7, // m: a creature that does not stand walks to and fro along its passage, this far each way
    respawn: 60, // s: a creature stands again (MID: «крипы 1 минута»), a warden 10 min, the boss 30 min
    respawnMini: 600,
    respawnBoss: 1800,
    leash: 30,
  },
];
