// The autopilot: the game playing itself for the 24/7 stream (shared/autopilot.js plays, client/autopilot.js is the
// page's part: ?bot), and the server's guard of the bot (server/bot-guard.js). Seconds, metres, m/s.
// The autopilot is a player that presses keys: none of these numbers changes the game, only how she plays it.

export const AUTOPILOT = {
  // her class alone; online the class must be one the game online has (NET.classes): she is then the first of those
  cls: 'blade',
  name: 'Бот Fable', // her name online, the room's word (server/bot-guard.js); the «бот» mark over her head says what she is
  // what she does, in turn: `hunts` hunts (each followed by her loot) and then a drive to another place; a place she
  // has come to by car: a stroll if it is a town or a village, else a hunt. wheel: the share of her time of late (over
  // `over` s) at the wheel above which a hunt looks for its packs further on foot (`hunt.roam`) before she drives on
  plan: { hunts: 5, wheel: 0.35, over: 900 },
  // a hunt: `secs` at most, or `kills` creatures; the packs' places within `far` m of her (further: she drives, or runs
  // up to `roam` m when she has driven much of late);
  // `near` m round a place: its creatures are hers to fight; `empty` s at a place with nobody to fight and she gives it
  // up, not chosen again for `rest` s
  hunt: { secs: 150, kills: 10, far: 450, roam: 1200, near: 32, empty: 8, rest: 240, seen: 90 }, // seen: m: a pack's place this near her with nobody alive by it is no place to go to (she sees it is empty; under MON.wake and NET.sight: her game knows its creatures)
  // her loot after a hunt: `secs` at most; what a kill left within `far` m, a chest within `chest` m; F `tries` times at one.
  // On a hunt or a task's walk, between fights, what a kill left within `back` m is gone back for once it has lain `ripe` s
  // (each drop its own whole seconds in [ripe[0], ripe[1]], by its number): a drop lies DROPS.life s and a hunt lasts as
  // long, so what the first kills left was gone before the hunt was over and its loot came (the owner saw none picked
  // up); and in those seconds she has run on to the next creature, up to 100 m
  // Her last `close` m to it straight (her ways' squares see no nearer); not nearer for `stuck` s: let be.
  loot: { secs: 40, far: 30, chest: 80, tries: 4, ripe: [1, 3], back: 120, close: 6, stuck: 3 },
  // a stroll through a town she came to: `secs` at most, through `points` places of its streets, walking
  stroll: { secs: 70, points: 6 },
  quest: { secs: 180 }, // s at most to walk to whom her task sends her to (the elder of Hope)
  // a drive: to a place `min`..`max` m off (straight), not one of the last `recent` she came to; she walks to a road
  // within `road` m (else her car is called where she stands), calls her car, gets in, drives the roads at `speed`
  // m/s at most (bends slower: the drivers' rule, traffic.js) and stops `arrive` m from the place's road point. A
  // drive lasts `secs` s and `perKm` s a km of the way at most; `calls` calls of her car that bring none: she gives up.
  // A place's worth: its packs of her level (6 at most), a town now and then (every `town`th drive), less a point for
  // each `km` m off; `packs`: m round a place its packs are counted in
  drive: { min: 400, max: 2200, km: 400, recent: 3, road: 300, speed: 20, arrive: 30, secs: 60, perKm: 110, calls: 5, packs: 400, town: 3 },
  // the watchdog: she has got nowhere (moved `moved` m, felled, struck, earned, healed) for `after` s: her way out by a
  // finer search, or her car backed up; for `abandon` s: what she is at is given up (the creatures she fights are let
  // be) and she sweeps; for `away` s: she calls her car and drives off; `most` s and it is counted as a stall she could
  // not get out of, and it all begins again. ignore: s the creatures she could not reach are let be; back: s at most
  // she walks her way out (autopilot.js wayOut: out of a wall's square, of a house whose door her ways do not see);
  // sweep: s she tries each of the eight ways round her, s she then goes the one that took her furthest
  // her keys walk her and she has not got `moved` m on in `secs` s: a jump where she is going, and again each `secs`
  // while she stays (out of a pit, over a rock's lip, off a prop's edge: the owner, «застревает — пусть прыгает»);
  // the watchdog (`watch`) is for what a jump does not get her out of
  hop: { secs: 1.2, moved: 0.6 },
  watch: { after: 12, moved: 3, abandon: 24, away: 40, most: 90, ignore: 60, ignoreMost: 3600, dry: 20, back: 10, sweep: [0.6, 2] }, // ignoreMost: s at most one creature is let be (each time it is not reached, twice as long as the last); dry: s of a fight with no blow of hers landed: its creatures are let be
  // the page (client/autopilot.js): loaded again every `reload` h (its memory); out of the room for `lost` s (a lost
  // line, the server restarted): loaded again; a snapshot not come for `quiet` s while in: loaded again
  page: { reload: 6, lost: 20, quiet: 30 },
};

// The bot on the server (server/bot-guard.js): players may fight it (its PvP is always on) and fell it, but at most
// `deaths` times in any `window` s: after that it takes no blow, of a player or a creature, until the oldest of those
// falls is `window` s old.
export const BOT_GUARD = { deaths: 3, window: 3600 };
