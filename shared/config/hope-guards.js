// The gate's defenders of Город Надежды (shared/hope-guards.js; their posts: config/hope-town.js HOPE_WALL.posts; drawn
// by client/hope-guards-view.js): heroes of the town who fight what comes to the gate. In the game alone; online they
// only stand (PLAN.md). Fetched with their code, after the game has begun. Units: metres, seconds, m/s.
//   reach    m from the gate's middle (outside) a creature must come within to be theirs (inside the wall: anywhere)
//   blows    by class: `range` m it lands from (a blade walks up to its foe, no further than `leash` m from its post, and
//            back), `wind` s it is wound up, `every` s between two, `speed` m/s of what a bow or a spell sends (none: a blade)
//   dmg      a blow takes this share of a creature's full health (`boss`: of a leader's or a boss's): the defenders are
//            the town's best; nobody hurts them
//   hers     a creature they fell is hers (its things, its experience, a task's kill) only if the defenders dealt at most
//            this share of its health: they finish her fight, they do not farm for her
//   run      m/s a defender walks to a foe and back to the post
export const HOPE_GUARDS = {
  reach: 46, leash: 34, run: 9,
  blows: {
    blade: { range: 2.2, wind: 0.32, every: 0.9 }, assassin: { range: 1.9, wind: 0.22, every: 0.6 },
    warlock: { range: 40, wind: 0.5, every: 1.5, speed: 34 }, healer: { range: 40, wind: 0.45, every: 1.4, speed: 30 }, archer: { range: 60, wind: 0.42, every: 1.2, speed: 60 },
  },
  dmg: 0.22, boss: 0.02, hers: 0.5,
};
