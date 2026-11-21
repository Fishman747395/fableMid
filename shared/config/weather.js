// The weather's numbers (shared/weather.js: a storm front comes over the land and goes, the same for everybody).
// The picture's own numbers (colours, how dark, how many drops) are the page's: client/look.js `paint.weather`.

// cycle: s of steps a whole round takes: clear → the front comes in → the storm → it clears (38 min: not a share of the
//   day's 24, so the storm comes at another hour every time);
// first: the share of a round the game's step 0 stands at (the first minutes are clear, the front is not far off);
// parts: the shares of a round: `front` the sky closes, `storm` it rains, `clearing` the sun breaks through and the
//   sky opens; the rest is clear weather;
// strength: [from, to]: how heavy a round's storm is (0..1), by the round's number and the map's seed;
// rain: the shares of the storm over which the rain comes to its full and of the clearing over which it ends;
// drizzle: the share of the front's end at which the first drops fall, and how heavy they get (of the storm's);
// dry: the share of the clear weather over which the wet ground dries;
// wind: how many times the clear day's wind the storm's is; gust: the share of the front over which it rises;
// gap: how much of the sun comes through the deck in the storm (0..1; whole at the clearing's middle);
// flash: lightning: slot: s: at most one bolt in each; chance: of a slot having one in the heaviest storm; from: the
//   rain (0..1) under which there is none; life: s a flash lasts; again: s after it a second, fainter one, and how
//   bright (a share); lead: the share of a slot a bolt may fall in from its beginning.
export const WEATHER = {
  cycle: 2280, first: 0.3,
  parts: { front: 0.13, storm: 0.22, clearing: 0.13 },
  strength: [0.7, 1],
  rain: { in: 0.12, out: 0.45 }, drizzle: [0.75, 0.25], dry: 0.4,
  wind: 2.2, gust: 0.6, gap: 0.35,
  flash: { slot: 6, chance: 0.75, from: 0.45, life: 0.5, again: [0.14, 0.7], lead: 0.6 },
};
