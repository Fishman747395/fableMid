// The daily boss challenge (shared/daily.js; the owner's wish of 26 Nov: «боссов разных по силе и на выбор 1 раз в
// день»). Once a day she may choose one of the bosses her level and her gear admit, at the challenge board of Город
// Надежды, and fight it alone in an arena of her own. A win adds its points; a loss (her death, or her leaving the
// arena) burns the day's attempt. Nothing is put in to fight (no stake: a stake on an outcome is gambling in law); the
// points are to be a share of a pool later (no tokenomics now). Units: metres, seconds.
export const DAILY = {
  // the game in development (the owner: any boss from any level, as often as she likes): no bar of level, gear or day,
  // nothing spent and no points; a tier her level has not opened is still not there for her (the game's rule, CLAUDE.md).
  // OFF before players come (TODO.md «Last»)
  test: true,
  reset: 0, // the UTC hour the day turns over (01:00 in Warsaw in winter): the server's clock says it, never the Sim's
  // The bosses, the easiest first. key: its word in a record; kind: SPECIES (its model, its trick, its tier: open to
  // her at `lv`, tools/daily-test.js); name: its own; lv: her level at least, and the boss stands at `lv` + `over`
  // (the same boss for everybody: a fair share of a pool); gear: her gear's strength at least (daily.js gearOf: the
  // sum of what she wears, loot.js itemWorth; a bot of level 10 wears ~0.45, of 15 ~1.3); hp, dmg: × its kind's
  // health and blow at its level (set by the bot's table, tools/daily-bot.js: at its least gear the archer bot wins the
  // yeti and the nightmare 6 of 6, the naga 1 and the cerberus 2 of 6, with their own moves, MOVES; at 1.5 times that gear all of them); tall: its height, × hers;
  // points: a win's (the harder, the more than its risk: the hardest must be worth trying); moves: its own moves
  // (MOVES below), taken in turn with its kind's trick
  bosses: [
    { key: 'yeti', kind: 'yeti', name: 'Ледяной Йети', lv: 10, gear: 0.3, hp: 16, dmg: 1.4, tall: 2.2, points: 1, moves: ['crash'] },
    { key: 'nightmare', kind: 'nightmare', name: 'Кошмар без сна', lv: 15, gear: 1, hp: 19, dmg: 1.45, tall: 2.4, points: 3, moves: ['rush'] },
    { key: 'naga', kind: 'naga', name: 'Королева наг', lv: 30, gear: 2.5, hp: 18, dmg: 1.75, tall: 2.6, points: 8, moves: ['combo', 'crash'] },
    { key: 'cerberus', kind: 'cerberus', name: 'Страж трёх врат', lv: 45, gear: 4, hp: 19, dmg: 1.6, tall: 2.8, points: 20, moves: ['rush', 'combo'] },
  ],
  over: 2, // levels the boss stands over its `lv`
  // the challenge stone, the way into the arenas, at the plan's place of it by Город Надежды (shared/daily-arena.js):
  // on the free ground nearest that place, looked for in rings `step` m apart out to `reachFar` m; `reach` m F reaches
  // it from, `r` its wall's half side, `h` its height
  stone: { step: 3, reachFar: 60, reach: 2.6, r: 0.6, h: 2.4 },
  // the arenas, one a player of a room (online the room gives her hers; alone the first): a stone floor of `side` m
  // square, `lift` m over the highest ground or water under it, walled round `wall` m high and `thick` m thick; the
  // first's middle at x0, z0 (over the sea in the world's north-west corner, 2 km from the nearest shore), the next
  // `step` m east, `row` in a row, the next row `step` m south (further than a player sees another: NET.sight); `n` of
  // them (NET.players); she comes in `in` m south of the middle, facing the boss in it
  arena: { side: 36, lift: 30, wall: 3, thick: 1, x0: -4760, z0: -4760, step: 400, row: 4, n: 16, in: 8 },
  lasts: 180, // s a fight lasts at most: past it the boss is gone and the day's attempt is lost
  moveAt: 2, // s into the fight the boss's first trick or move comes (MOVES below)
  home: 6, // s she stays after a win (its things to pick up), then she is back by the stone
};

// A daily boss's own moves (shared/boss-moves.js). A move is made of parts (as many as `winds`), each wound up where
// she sees it: winds: s each part is wound up; track: s of a part's wind-up its aim still follows her (then its mark
// on the floor stands); turn: rad/s the boss turns to its aim; cd: s of the fight until its next trick or move (in its
// rage, RAID.rage, the sooner; the first comes DAILY.moveAt s into the fight); it is
// begun with its foe between `near` and `far` m; as: the trick whose sound and warning it has (FEATS); rest: s the
// boss gathers itself after the last part (her time to strike), then × `then` of its kind's `bat` until its plain blow.
// A part that flies (`fly`: a hop, a leap) goes at most `step` m to where she stood, `time` s in the air `top` m
// high, and strikes all within `r` m of its body's edge where it lands, × `dmg` its blow, thrown at `throw` m/s.
//   crash: one great leap; then a wave rolls out over the floor from the ring's edge to `wave` m from its body at
//     `waveV` m/s: who stands on the floor as it passes takes × `waveDmg` and is thrown `waveThrow` m/s; more than
//     `jump` m up (a jump over it), or in a roll, she takes nothing. (`rest` outlasts the wave.)
//   rush: it runs at `v` m/s along the line through where she stood and `over` m past it (a wall ends a pass),
//     striking whoever is within `side` m of its body once a pass; then turns and runs again (a part a pass).
//   combo: three pounding hops at her, the last the highest and the heaviest.
export const MOVES = {
  crash: { as: 'leap', fly: true, cd: 4.5, near: 0, far: 24, turn: 6, winds: [0.8], track: [0.35], step: [24], time: [0.55], top: [5], r: [2], dmg: [1.5], throw: 9, wave: 9, waveV: 13, waveDmg: 0.5, waveThrow: 5, jump: 0.5, rest: 0.9, then: 0.6 },
  rush: { as: 'charge', fly: false, cd: 5, near: 0, far: 30, turn: 8, winds: [0.7, 0.5], track: [0.3, 0.3], v: 26, over: 9, side: 0.3, dmg: [1.3, 1.3], throw: 10, rest: 0.7, then: 0.6 },
  combo: { as: 'leap', fly: true, cd: 4, near: 0, far: 9, turn: 8, winds: [0.5, 0.38, 0.6], track: [0.1, 0.1, 0.15], step: [4, 4, 5], time: [0.16, 0.16, 0.26], top: [0.5, 0.5, 1.8], r: [1.2, 1.2, 2.2], dmg: [0.7, 0.7, 1.4], throw: 7, rest: 0.8, then: 0.6 },
};
