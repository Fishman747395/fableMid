// The numbers of her progress (shared/progress.js): her level from 1 to 100, the experience a level takes, what a kill
// gives, what a death costs, what a level gives her, her rank, and from which level each tier of creatures is there
// for her at all. Units: levels, points of experience (XP), shares of 1.
// Why these numbers (tools/progress-test.js checks the shape): hunting creatures of her own level, the first levels
// take a few kills each and level 22 (rank C) ~440 kills (the first evenings); level 60 (rank A, the dragons) ~4000;
// level 100 ~24 000, each of the last ones ~600-1000 kills of the strongest creatures there are (a long goal).
// The first zone measured by a bot that plays it (tools/pace-bot.js; its packs: shared/island-packs.js): level 10 in
// ~30 min, level 20 in ~1.5–2 h of a play without a miss (a player: ~1.3–1.6 times that), as an MMO's first zone.

/** The highest level. */
export const MAX_LEVEL = 100;

/**
 * The experience from one level to the next: base × level × grow^level (it grows with every level, and faster and
 * faster: level 1 → 2 takes 36, level 50 → 51 takes ~19 500, level 99 → 100 ~420 000).
 */
export const NEED = { base: 34, grow: 1.05, hunt: { from: 5, full: 10, k: 2.2 } };
// hunt: the island's fields give `k` times the kills a minute the trainee island's lessons do (ISLE.packs: the hunt's
// pace), so a level costs `k` times as much from level `full` on, growing to it from level `from` (the level she
// comes to the island with: the trainee island's own levels cost what they did); the levels' pace stays what it was.

/**
 * A kill (shared/progress.js killXp): (base + per × the creature's level) × its tier's own share (a stronger tier is a
 * harder fight at the same level), × by the difference of the levels: a creature over her gives `up` more a level of
 * it, `over` levels at most; under her, `under` less a level (a creature 5 levels under her gives half), and from
 * `gray` levels under her it gives the share `least` (almost nothing: the weak are no way up).
 * Her pet's kill is hers. Online every player who struck the creature gets it whole (the room's: server/room.js).
 */
export const KILL = { base: 10, per: 1.6, tier: { D: 1, C: 1.25, B: 1.5, A: 1.8, S: 2.2 }, up: 0.06, over: 5, under: 0.1, gray: 10, least: 0.02 };

/**
 * Her fall costs the share `share` of the experience of her current level (not of all she has: at level 90 that would
 * be weeks of play); it never takes a level away, so she never falls under the start of her level. A fall to another
 * player costs nothing: a strong player must not be able to farm the weak.
 */
export const DEATH = { share: 0.1 };

/** A level gives her this share more, for each level over the first: her whole health, her blow (every class's), her mana. */
export const GROW = { hp: 0.04, dmg: 0.03, mp: 0.015 };

/** Her rank by her level (shown on the screen): the level each begins at. */
export const RANKS = /** @type {const} */ ({ D: 1, C: 22, B: 45, A: 60, S: 90 });

/**
 * The creatures' tiers by level: [the level a tier is there for her from, the highest level a creature of it has].
 * Under a tier's first level its creatures do not exist for her in any form: not drawn, not sent online, they never
 * go for her, never strike her, never stand in her way (a dragon is nobody's under 60). A creature's own level is
 * in its tier's band: a pack's by how far out it stands (monsters.js), an invasion's by hers.
 */
export const BANDS = /** @type {const} */ ({ D: [1, 20], C: [15, 40], B: [30, 55], A: [45, 75], S: [60, 100] });

/**
 * A creature has this share more health and blow for each level over the first of its tier's band; and `worn` more
 * health for each level of its own over the first, whatever its tier: what a heroine of that level wears of what she
 * found (her things give her blow as much again as her levels do: without it a creature knew nothing of her gear, she
 * felled it in a second or two and nothing could hurt her; tools/hunt-pace-test.js holds it). Its blow knows nothing
 * of her gear: what she wears is her answer to how many of them come at once (ISLE.packs).
 */
// late: from level `from`, a creature's blow `dmg` more for each level over it: there she wears gold of the 75th level
// found by the 50th, and nothing fell her under half her health (ANALYSIS.md shortcoming 3). 10 h of the auto-battle
// from level 20 (a hand at her bag), minutes a game hour under half her health at levels 51-56: none 5, 1, 0, 0;
// 0.01 12, 14, 5, 6 and two falls; 0.015 17, 14, 3, 6; 0.03 15, 10, 15, 18 (the aim 3-9: 5-15 %)
export const MON_GROW = { hp: 0.04, dmg: 0.03, worn: 0.02, late: { from: 50, dmg: 0.01 } };

/** The developer's keys for her level (client/progress-hud.js): one level, or `jump` with Shift. */
export const DEV_LEVEL = { jump: 10 };

/** Online (server/room.js): a player's changed level and experience are written to the server's disk at most this often, s (and as she leaves). */
export const KEEP = { every: 5 };
