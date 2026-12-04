// The auto-battle (shared/autobattle.js plays; client/autobattle.js is the page's part: B, a phone's button): every
// player's own, in her browser, as MID's was: she hunts at one place a while, then drives (or walks) to another of her
// level, does her tasks, and never what only a hand does (a dungeon, a boss, an event, a window). It is a player that
// presses keys (the stream's autopilot's ways of running, fighting, looting and driving: shared/autopilot.js): none of
// these numbers changes the game, only how she plays it. Seconds, metres, levels.
export const AUTOBATTLE = {
  // a stay: `secs` s she hunts round one place (the owner's 15 minutes) before she moves on; its packs within `near` m
  // of the place. A place with no pack of her level within `near` m is no place to stay (outgrown: its packs all over
  // `low` levels under hers): she moves on at once
  stay: { secs: 900, near: 600, low: 3 },
  // a move to another place, `min` m off at least: by car (the autopilot's drive: AUTOPILOT.drive), or on foot when no
  // car comes (or no road leads there) and the place is within `walk` m. A place whose land's tier her level has not
  // opened is never one, nor a road through such a land (its points looked at every `every` m). A place's worth: its
  // packs of her level and over (BOT.dare: she grows into them while she stays) count whole, a level under her `one`
  // each, more (BOT.low) `under` each: `packs` at least, `most` counted at most; her tasks' kinds there `task` more
  move: { min: 600, walk: 1500, every: 60, packs: 4, most: 12, one: 0.7, under: 0.3, task: 2, again: 1800 }, // again: s a place left with nothing of hers is not chosen again
  // the lands with no creatures of their own count as the tier of what lies behind them: the mountains' ring and its
  // pass lead to the inner lands, the rift and МИД are the heart of it
  behind: { pass: 'A', rim: 'A', peak: 'S', rift: 'S' },
  // a land not open to her: her ways keep `keep` m off its edge (her ways' squares are 2 m, her body 0.8 m wide), her
  // keys look `look` m on along her walk and never take her over it
  land: { keep: 1.5, look: 2 },
  // the rings of W.portals that take her elsewhere (a dungeon's way in, a way to another map, one not open yet): she
  // keeps `keep` m off each beyond its round (her ways go round, her keys never take her nearer); within `spells` m of
  // one she casts nothing and dashes nowhere (a lunge, a leap, a shadow step carry her); F never within `use` m of a way
  // to another map (F takes her through it), nor by the challenge stone (its board is a window)
  rings: { keep: 6, spells: 16, use: 6.5 },
  // a fall: within `r` m of where she fell she does not hunt for `rest` s, and dares no pack over her own level meanwhile
  fell: { r: 400, rest: 1200 },
  // her tasks: a person, a thing or a place within `far` m is gone to (further than `walk` m: by car first, the rest on
  // foot); a person who offers a task, within `offer` m; one step of a task `secs` s at most and `perKm` s more a km of
  // the way, F `tries` times at most (`again` s between two), or it is given up for this run (and she says so). Her
  // last `close` m to a thing or a person straight (nearer than her ways' squares see): `stuck` s no nearer, given up
  task: { far: 4000, walk: 700, offer: 1200, secs: 90, perKm: 260, tries: 4, again: 1.5, close: 6, stuck: 3, road: 2.5 }, // road: a road there up to this many times the way straight (more: on foot if near, else given up)
  // her errands (a task's steps but her main task's and her focus's: to a person, a thing, a place, by car or on foot)
  // take `share` of a stay's time at most (B.stay.secs: its 15 minutes), counted from the stay's beginning to the next
  // one's, its end's far steps too; spent, she hunts on (the stay's end: she moves on). A task that comes back (the
  // town's bounties, `again`) is never a trip of its own: taken only where its creatures are those she hunts anyway
  // (of her level, within B.stay.near m of where she stays), offered and handed in only within `pass` m of her (she is
  // in the town anyway), at the stay's end within `walk` m
  errands: { share: 0.1, pass: 150 },
  lesson: { read: 3 }, // s she stands at a new lesson of the trainee island (its words come on the screen)
  away: 45, // m: a creature only a hand fights (a boss, an event's) after her: she goes this far away from it
  idle: 30, // s she waits where there is nothing for her (no pack round her, nowhere to go) before she looks again
  roll: 5, // s at most her car rolls on, slow, when it has stopped by a ring (she gets out clear of it)
};
