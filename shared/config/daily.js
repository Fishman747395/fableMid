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
  // yeti and the nightmare 6 of 6, the naga and the cerberus 2 of 6; at 1.5 times that gear all of them); tall: its height, × hers;
  // points: a win's (the harder, the more than its risk: the hardest must be worth trying)
  bosses: [
    { key: 'yeti', kind: 'yeti', name: 'Ледяной Йети', lv: 10, gear: 0.3, hp: 16, dmg: 1.4, tall: 2.2, points: 1 },
    { key: 'nightmare', kind: 'nightmare', name: 'Кошмар без сна', lv: 15, gear: 1, hp: 19, dmg: 1.45, tall: 2.4, points: 3 },
    { key: 'naga', kind: 'naga', name: 'Королева наг', lv: 30, gear: 2.5, hp: 18, dmg: 1.52, tall: 2.6, points: 8 },
    { key: 'cerberus', kind: 'cerberus', name: 'Страж трёх врат', lv: 45, gear: 4, hp: 21, dmg: 1.85, tall: 2.8, points: 20 },
  ],
  over: 2, // levels the boss stands over its `lv`
  // the challenge stone, the way into the arenas, by the portals to Minsk and Warsaw (shared/daily-arena.js): in their
  // row, `beyond` m past the outer one (on the side away from her way from the start; further by `step` m if that is
  // taken), `reach` m F reaches it from, `r` its wall's half side, `h` its height
  stone: { beyond: 9, step: 2, reach: 2.6, r: 0.6, h: 2.4 },
  // the arenas, one a player of a room (online the room gives her hers; alone the first): a stone floor of `side` m
  // square, `lift` m over the highest ground or water under it, walled round `wall` m high and `thick` m thick; the
  // first's middle at x0, z (over the sea north of the island), the next `step` m east (further than a player sees
  // another: NET.sight); `n` of them (NET.players); she comes in `in` m south of the middle, facing the boss in it
  arena: { side: 36, lift: 30, wall: 3, thick: 1, x0: -8000, z: -9500, step: 400, n: 16, in: 8 },
  lasts: 180, // s a fight lasts at most: past it the boss is gone and the day's attempt is lost
  home: 6, // s she stays after a win (its things to pick up), then she is back by the stone
};
