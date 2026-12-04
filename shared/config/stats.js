// What the server counts of its players' first minutes (server/stats.js), and how. Units: seconds, levels, numbers.
// The funnel's steps (STEPS) are told by what her game on the server is, never by what her page says; the page that
// shows them is the developer's (server/stats.html, serve.js `/auth/stats`).
//   every   s between two writes of the day's numbers to the disk (and as the server stops)
//   merge   s: she comes in again within this of leaving (a map's way: the ship, a portal; a lost line), and it is one sitting
//   newbie  the level under which one who comes back on another day is still followed through the steps she has not
//           reached (the funnel's last mark: level 10)
//   kills   s between two kills of hers are counted while she is under `under` (a whole second a bin; `most` and over
//           in one bin: she stopped to do something else)
//   most    numbers of one list a day at most (a step's times, the sittings): the rest are counted, not timed
//   days    days the developer's page sums at most (the files of older days stay on the disk)
//   back    days since her record was last written, the bins of those who come back on another day: [from, to]
//   tiers   a thing's tier the steps `green` and `blue` are from (config/bestiary.js LOOT.tiers: 1 white, 2 green, 3 blue, 4 red, 5 gold)
//   fisher  the Old Fisherman's key (config/quests.js NPCS): F by him is the step `fisher`
export const STATS = {
  fisher: 'oldfisher',
  every: 60,
  merge: 300,
  newbie: 10,
  kills: { under: 10, most: 600 },
  most: 20000,
  days: 30,
  back: { '1': [1, 1], '2-6': [2, 6], '7+': [7, Infinity] },
  tiers: { green: 2, blue: 3 },
};

// The funnel, in the order a new heroine meets it (the trainee island's lessons are put in place of `noob:*`: those
// online has, config/noob.js LESSONS without `solo`, but its ship, which is `ship`). The words are the page's
// (server/stats.html). Each is reached once a day: the first time her game is so, counted in her own seconds of play
// since she first came in that day.
//   came    she came in                        noob    she is on the trainee island (its room)
//   ship    she boarded the ship from its pier  quay    she stands in the big island's room at the lessons' level: Тихая Гавань's quay
//   fisher  F by the Old Fisherman              hope    within the town of Hope's round (W.hopeTown, or its place's)
//   elder   her main task of the elder is done  kill    her first creature felled (no dummy)
//   item    a thing hers (worn or carried)       green   one of green or better (a coloured one)
//   blue    one of blue or better               lv5 lv8 lv10   her level
//   side    a side task taken                   handed  one handed in
// The auto-battle is not here: it is her page's (client/autobattle.js), and the server sees only her keys.
export const STEPS = ['came', 'noob', 'noob:*', 'ship', 'quay', 'fisher', 'hope', 'elder', 'kill', 'item', 'green', 'blue', 'lv5', 'lv8', 'lv10', 'side', 'handed'];
