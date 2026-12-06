// The numbers of the game's players that are programs: the pace-bot that measures the first zone (tools/pace-bot.js)
// and the autopilot that plays on the stream (shared/autopilot.js). Both press only keys, as a player does
// (shared/bot-player.js: how such a player runs and fights).

/** How a player plays: the numbers of the bot. */
export const BOT = {
  every: 6, // steps between two of its decisions (a tenth of a second: a player's reaction)
  talk: 7 * 5, // s the talk with the elder lasts (its seven lines, ~5 s each: client/quest-view.js TALKS)
  dare: 2, // levels over hers: a pack stronger than this she does not go for
  low: 3, // levels under hers: a pack weaker than this is no fun (it gives little): she goes on to her own level's, if there is one within `far`
  quest: 3, // the task's packs are worth this many times more to her (when none she dares stands near: else she goes to the nearest, as the gold mark leads her)
  far: 4000, // m: packs further than this are not thought of
  rest: [0.65, 0.95], // she rests when her health is under the first share and no one is after her, until the second
  walk: 0.5, // her health's share from which she rests on the go (walks on to her next pack); under it she stands: a pack passed on the way finds her too weak
  flee: 0.25, // her health's share under which she runs from the fight
  crowd: { n: 3, flee: 0.4 }, // with this many after her, she runs from this share already (a pack's blows come in bursts: from 30 % to none in one)
  shoot: 30, // m: the archer opens a fight from this far (her eagle's eye: the further, the harder)
  cell: 2, // m: the squares her ways are found on
  stuck: 2, // s without getting on: the way is looked for again
  after: 20, // m: online, a creature of the room that goes for somebody this near her is taken to be after her (protocol.js readMon says no more)
};

