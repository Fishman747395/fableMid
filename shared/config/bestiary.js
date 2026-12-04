// The numbers of the creatures and of everything round them: the monsters (monsters.js), her health and her death
// (life.js), the cards and the things that drop (loot.js), the taming and the pet (pet.js), the invasions (raid.js).
// Units: metres, seconds, radians, m/s. A chance is a share of 1.
// This game's own file (the copied ./monsters.js is the old game's, kept for its map): tune the creatures here.

// The tiers, from the weakest and commonest to the strongest and rarest.
export const TIERS = /** @type {const} */ (['D', 'C', 'B', 'A', 'S']);

/**
 * A tier. share: of a city's packs (every tier has one pack at least); pack: how many stand together [least, most];
 * respawn: s after the last of a pack fell until it is back; lv: the level of a thing it drops (1..100);
 * xp: what a kill gives the pet. (Its cards and the taming: CARDS.)
 */
export const TIER = {
  D: { share: 0.5, pack: [2, 4], respawn: 90, lv: 10, xp: 20 },
  C: { share: 0.26, pack: [2, 3], respawn: 120, lv: 30, xp: 60 },
  B: { share: 0.14, pack: [1, 2], respawn: 180, lv: 50, xp: 150 },
  A: { share: 0.07, pack: [1, 1], respawn: 300, lv: 75, xp: 400 },
  S: { share: 0.03, pack: [1, 1], respawn: 600, lv: 100, xp: 1200 },
};

/**
 * A kind of creature. h: its height, m; r: its body's radius, m; hp; dmg: of one blow; bat: s between two blows;
 * wind: s a blow is seen coming (she can step out of it); range: m, the reach of its blow or how far it shoots;
 * speed: m/s; aggro: m, it goes for her from this near; shot: m/s of what it shoots (none: it strikes);
 * float: m over the ground it hangs; feat: its own trick (FEATS); size: of a form of the kind (config/forms.js;
 * shared/subs.js beastOf): × the kind's own h, r, reach and float it is made with. Its look is built by the page from its key (client/monster-views.js).
 * @typedef {{name:string, tier:'D'|'C'|'B'|'A'|'S', h:number, r:number, hp:number, dmg:number, bat:number, wind:number, range:number, speed:number, aggro:number, shot?:number, float?:number, size?:number, feat:'leap'|'charge'|'slam'|'blink'|'howl'}} Species
 * @type {Record<string, Species>}
 */
export const SPECIES = {
  // D: the common ones
  wolf: { name: 'Волк', tier: 'D', h: 1.0, r: 0.5, hp: 130, dmg: 12, bat: 0.9, wind: 0.3, range: 1.4, speed: 8, aggro: 14, feat: 'howl' },
  orc: { name: 'Орк', tier: 'D', h: 2.0, r: 0.55, hp: 220, dmg: 20, bat: 1.4, wind: 0.5, range: 1.7, speed: 5.8, aggro: 13, feat: 'charge' },
  yeti: { name: 'Йети', tier: 'D', h: 2.4, r: 0.8, hp: 300, dmg: 26, bat: 1.7, wind: 0.6, range: 2.0, speed: 5.2, aggro: 12, feat: 'slam' },
  skeleton: { name: 'Скелет', tier: 'D', h: 1.9, r: 0.4, hp: 110, dmg: 16, bat: 1.1, wind: 0.4, range: 1.6, speed: 6, aggro: 14, feat: 'leap' },
  wispBlue: { name: 'Синий огонёк', tier: 'D', h: 1.0, r: 0.45, hp: 90, dmg: 14, bat: 1.6, wind: 0.5, range: 14, speed: 6.2, aggro: 16, shot: 16, float: 0.9, feat: 'blink' },
  wispRed: { name: 'Красный огонёк', tier: 'D', h: 1.0, r: 0.45, hp: 100, dmg: 9, bat: 0.7, wind: 0.25, range: 1.3, speed: 8.8, aggro: 15, float: 0.9, feat: 'charge' },
  kraken: { name: 'Спрут', tier: 'D', h: 1.3, r: 0.9, hp: 260, dmg: 22, bat: 1.5, wind: 0.55, range: 2.6, speed: 4, aggro: 11, feat: 'slam' },
  // C
  salamander: { name: 'Саламандра', tier: 'C', h: 0.9, r: 0.8, hp: 420, dmg: 30, bat: 1.6, wind: 0.5, range: 12, speed: 6.2, aggro: 15, shot: 18, feat: 'leap' },
  predator: { name: 'Хищник', tier: 'C', h: 1.3, r: 0.7, hp: 480, dmg: 34, bat: 0.9, wind: 0.28, range: 1.7, speed: 9.2, aggro: 17, feat: 'leap' },
  nightmare: { name: 'Тёмный кошмар', tier: 'C', h: 2.2, r: 0.8, hp: 560, dmg: 38, bat: 1.3, wind: 0.45, range: 2.0, speed: 8.8, aggro: 16, feat: 'blink' },
  unicorn: { name: 'Единорог', tier: 'C', h: 2.1, r: 0.75, hp: 520, dmg: 42, bat: 1.6, wind: 0.6, range: 2.4, speed: 9.5, aggro: 12, feat: 'charge' },
  // B
  centaur: { name: 'Кентавр', tier: 'B', h: 2.4, r: 0.8, hp: 900, dmg: 46, bat: 1.5, wind: 0.5, range: 20, speed: 8, aggro: 20, shot: 34, feat: 'howl' },
  naga: { name: 'Нага', tier: 'B', h: 2.3, r: 0.7, hp: 1100, dmg: 58, bat: 1.2, wind: 0.4, range: 2.3, speed: 6.8, aggro: 15, feat: 'slam' },
  // A
  cerberus: { name: 'Цербер', tier: 'A', h: 2.2, r: 1.1, hp: 2400, dmg: 80, bat: 1.0, wind: 0.35, range: 2.4, speed: 9, aggro: 18, feat: 'leap' },
  djinn: { name: 'Джинн', tier: 'A', h: 3.0, r: 0.8, hp: 1900, dmg: 90, bat: 1.8, wind: 0.6, range: 18, speed: 7, aggro: 20, shot: 24, float: 0.5, feat: 'blink' },
  angel: { name: 'Ангел', tier: 'A', h: 2.6, r: 0.6, hp: 2100, dmg: 100, bat: 1.6, wind: 0.55, range: 2.6, speed: 8.2, aggro: 18, float: 0.6, feat: 'slam' },
  // S: the rarest
  dragon: { name: 'Дракон', tier: 'S', h: 3.6, r: 1.8, hp: 6500, dmg: 150, bat: 2.0, wind: 0.7, range: 16, speed: 7.5, aggro: 24, shot: 26, feat: 'charge' },
  deathTyrant: { name: 'Тиран смерти', tier: 'S', h: 3.8, r: 1.2, hp: 8000, dmg: 190, bat: 1.9, wind: 0.7, range: 3.2, speed: 6.2, aggro: 20, feat: 'howl' },
};

/**
 * A kind's sorts (subspecies). Card, taming, pet, bestiary: the kind's. Own: name; hp, dmg: × the kind's; speed,
 * aggro, range, shot, feat: in the place of the kind's (shared/subs.js); tier: its own tier, where it is not its
 * kind's (a sort of a weak kind that lives in a strong land: its level's band, what it drops, whom it is there for).
 * Look: under the sort's key. Packs of it: a
 * land's kind with the sort as its third word (LANDS); mix: in land `in`, a pack of `from`+ has its last `n` of it.
 * @type {Record<string, Record<string, {name:string, tier?:Species['tier'], hp:number, dmg:number, speed?:number, aggro?:number, range?:number, shot?:number, feat?:Species['feat'], mix?:{in:string, from:number, n:number}}>>}
 */
export const SUBS = {
  skeleton: {
    // a pistol from afar, a rush with its sabre
    pirate: { name: 'Скелет-пират', hp: 3, dmg: 3, speed: 8, aggro: 16, range: 10, shot: 22, feat: 'charge', mix: { in: 'meadows', from: 3, n: 1 } },
  },
  // the ice band's own (the tundra and the ice land, levels 30–55): of tier B, as the kinds they hunt beside
  wolf: {
    // a pack hunter of the snow: faster than a wolf, sees further, its howl calls the pack
    ice: { name: 'Ледяной волк', tier: 'B', hp: 6.4, dmg: 3.7, speed: 9.2, aggro: 17 },
  },
  yeti: {
    // the snow's giant: slow, a blow like a naga's, its slam on the ice
    snow: { name: 'Снежный йети', tier: 'B', hp: 4, dmg: 2.4, speed: 5.6, aggro: 14, range: 2.3 },
  },
};

// The monsters round the cities (monsters.js).
export const MON = {
  ring: [50, 420], // m from a city's edge: its packs stand this far out
  per: 190, // m of a city's border for one pack (a city has `least` packs at least)
  least: 16,
  apart: 45, // m between two packs at least
  portals: { kind: 'yeti', size: 4 }, // one pack more stands among the airfield's portals, by where she comes into the world
  // the show: one creature of every kind along the far edge of the airfield's runway, each alone: m between two of
  // them, m from the runway's edge. They stand and go for nobody; one that is struck fights, alone
  show: { gap: 11, off: 4 },
  spread: 5, // m: the creatures of a pack stand this far round its place
  room: 40, // m: a creature put where a wall is stands at the free place nearest to it, looked for this far
  wake: 120, // m from her: the packs nearer than this live (the others stand as they are, nothing is worked out)
  leash: 48, // m from its pack's place: further, it lets her go, walks home and is whole again
  // After somebody, a creature goes at least this many times as fast as she runs (HERO.run), whatever its own speed
  // (strolling and going home: its own); and it winds its blow up on the run while its foe is out of its reach. Without
  // them she ran from every blow: a wolf goes 8 m/s, she 10, and a blow stood still for its wind-up. Her dash, her
  // roll and the leash are her ways out.
  chase: 1.05,
  // A pack of `from` creatures or more of a land that has a kind that shoots (of the pack's own tier) has `n` of
  // them in it [in a pack under `more`, in one of `more` or over]: one cannot fight it all at arm's length.
  shooters: { from: 3, more: 5, n: [1, 2] },
  level: 3, // m of height between a creature and whom it strikes: more, and the blow does not reach
  reach: 0.4, // m more than its range a blow still lands at (she backs off as it falls)
  wander: { r: 6, every: [3, 9], speed: 0.35 }, // at home it walks about: m round its place, s between two walks, the share of its speed
  turn: 9, // rad/s it turns to where it goes
  // round a wall: s not getting on before it goes round; rad aside of its way it then goes; m of clear way to its
  // goal that ends the going round; s one way round before the other is tried
  stuck: 0.5, round: 1.3, look: 8, detour: 12,
  shot: { r: 0.6, far: 1.3 }, // what it shoots hits within r m of a body; it flies `far` × its range and is gone
  flash: 0.18, // s it shows a blow
  hits: 24, // the blows that landed last are kept for the page to show, this many
  corpse: 2.5, // s it lies before it is gone
  far: 70, // m from her: a pack whose time has come is back only when she is further than this
};

// The creatures of the city the game is played in (shared/home.js; HOME in config/core.js): packs in its parks, on its
// lawns and its squares, the weak round where she starts and the strong far from it.
export const WILDS = {
  green: 800, // m²: a park, a lawn or a square at least this big may hold a pack
  grid: 80, // m: a big park holds a pack every this far, and no two packs are nearer than this
  clear: 8, // m round a pack's place with no wall, no water and no street's asphalt (a pack's spread and stroll, and a little)
  keep: 70, // m from where she starts: no pack of the city stands nearer
  tiers: { D: 0, C: 1200, B: 2000, A: 2700, S: 3400 }, // m from where she starts: a pack this far or further is of this tier
  // one pack more near where she comes into the world: a fight from the first minute, not on top of her (it sees her
  // from 12 m); off: m from every creature of the show at least (who looks at the show is not in a fight)
  starter: { kind: 'yeti', size: 4, far: 45, off: 30 },
  // the show by where she starts: one creature of every kind in a row, as by the old world's runway (MON.show: the
  // same gap, the same rules), the row nearest to the square's hub that has the room. far: m from the hub to the
  // row's middle: from, to, and the step it is looked for by; ways: the row may lie this many ways (and its middle
  // twice as many ways from the hub); before: m from the row's middle to where she comes into the world, the row
  // in plain sight on her left as she looks at the tower
  show: { far: [10, 150, 5], ways: 16, before: 14 },
};

// A creature's own trick, one a kind (SPECIES feat; feats.js). Each is wound up where it is seen, `wind` s, so that
// she can get out of it; then it waits `cd` s before the next (the first time in a fight, a share of that, its own).
// It is tried when its foe is between `near` and `far` m from it, on its level. dmg: × its plain blow.
// leap: it jumps to where she stood when it crouched, `time` s in the air, `top` m high; who is within r m of where
//   it lands is struck. charge: it runs at `speed` × its own along the line it looked at, `over` m past where she
//   stood, and strikes the first it runs into, throwing it `throw` m/s; a wall stops it. slam: all within r m of it
//   are struck and thrown. blink: it is gone and stands `behind` m at her back, its blow begun. howl: every creature
//   within r m that is after nobody comes for her too, and all of them go `fast` × quicker for `secs` s.
// jump: who is more than this m over the ground when a leap lands or a slam falls is not struck (she jumps it).
export const FEATS = {
  leap: { cd: 7, wind: 0.55, near: 4, far: 11, time: 0.5, top: 2.5, r: 1.8, dmg: 1.5 },
  charge: { cd: 8, wind: 0.7, near: 5, far: 15, speed: 3, over: 4, dmg: 1.6, throw: 9 },
  slam: { cd: 7, wind: 0.9, near: 0, far: 3, r: 4, dmg: 1.4, throw: 6 },
  blink: { cd: 8, wind: 0.45, near: 4, far: 16, behind: 1.8 },
  howl: { cd: 25, wind: 0.8, near: 0, far: 30, r: 22, fast: 1.4, secs: 6 },
  jump: 0.9,
};

// Her blow throws a creature (knock.js): pushes it back by the blow's strength over its weight, or launches it. Its
// weight: its body (r × h, m², over `body`; never under `least`), times its tier's and its grade's (config/dungeon.js
// GRADES: the open world's, a dungeon's, seasoned, a warden, a dungeon's boss), a leader's `boss` times more: a wolf
// ~0.6, a yeti ~1.9, a cerberus ~7, a dragon ~39. push: m a blow of each kind pushes a creature of weight 1 back
// (none listed: it stands; her pet's blows: none), sliding at `slide` m/s; under `still` m it stands. launch: the kinds
// that launch it: up to `top` m over the floor and down `far` m away (a weight of 1; by weight, never higher than `top`
// nor further than `most`); a critical blow of a kind that pushes pops it up where it is: the share `crit` as high,
// `pop` times its push away (a dagger's critical stab must not throw it out of her reach). A launch lower than `low` m
// is a push as far; g: m/s² it falls by; down: s it lies where it landed. One in the air is kept there by a blow that
// pushes (a juggle): carried `carry` of a slide and given `hold` m/s up. fling: a kind that launches further than
// `far`: m for a weight of 1 (and its own most: Лерони's push flings what stands before her away).
export const KNOCK = {
  body: 1, least: 0.6, tier: { D: 1, C: 1.2, B: 1.6, A: 3, S: 6 }, grade: [1, 1.5, 2, 8, 20], boss: 20,
  push: { slash: 0.35, stab: 0.15, arrow: 0.25, bolt: 0.25, shade: 0.25, surge: 0.6 },
  launch: ['heavy', 'lunge', 'phantom', 'aimed', 'pierce', 'finisher', 'doom', 'reap', 'plunge', 'car', 'push'],
  fling: { push: 8 },
  crit: 0.6, pop: 3, far: 3.5, most: 6, top: 2.4, low: 0.4, g: 25, slide: 8, still: 0.05, carry: 0.3, hold: 3, down: 0.6,
};

// What a pet's skill can lay on a creature for a while (monsters.js afflict): stun: it stands and does nothing; fear: it
// runs from her pet; blind: its blows miss; soft: a blow takes `soft` times as much of it; weak: its own blows take
// `weak` times as much; burn: it loses health by the second (fire, poison, a bleeding wound: one rule), in bites
// `tick` s apart; seed: a mark that one skill plants and another sets off; slow: it goes at the share `slow` of its
// speed (the archer's ice, her leap back); sleep: it stands and does nothing until its time is out or a blow wakes it
// (the warlock's; a bite of a burn or of a curse is no blow). A leader is never stunned, never afraid and never
// asleep («a leader stands»); the rest holds on it for `boss` of the time. flee: the share of its speed it runs away at.
export const AIL = { soft: 1.3, weak: 0.7, boss: 0.5, tick: 0.5, flee: 0.8, slow: 0.5 };
export const AILS = /** @type {const} */ (['stun', 'fear', 'blind', 'soft', 'weak', 'burn', 'seed', 'slow', 'sleep']);

// Her fight (life.js). hp: her health; calm: s without a blow after which it comes back, `regen` of the whole a second;
// down: s she lies before she rises at the airfield; safe: s after rising nobody goes for her (until she strikes);
// runOver: her car going faster than `from` m/s hurts a creature in its way by `dmg` for each m/s, once in `every` s.
// flash: s she shows a blow; crit: a critical blow of her blade, ×;
// armorMax: per cent of a blow her armour takes at most.
export const FIGHT = { hp: 500, calm: 5, regen: 0.04, down: 4, safe: 10, flash: 0.25, crit: 2, armorMax: 60, runOver: { from: 4, dmg: 14, every: 0.6 } };

// The taming and the pet (pet.js).
export const PET = {
  // The taming: T by a creature of a kind she holds a card of (CARDS), `r` m at most from its body's edge, in her
  // sight; she casts `cast` s standing. Her step, jump, blow, spell or car breaks it, and the creature `far` m away;
  // a blow at her does not (a creature at full health is in a fight with her). Cast, the creature bears her mark: one
  // at a time (a new one takes the old one's place); it fades, her card kept, when the creature lets her go (walks
  // home) or is gone unfelled.
  tame: { cast: 3, r: 12, far: 18 },
  hp: 1.6, dmg: 1.2, // the pet's health and blow: its kind's, times these (it fights packs)
  perLvl: 0.03, // and this much more of both for each level over the first
  maxLvl: 100,
  xp: { base: 5, pow: 1.2, boss: 8, share: 45 }, // a level takes base × level^pow; a leader gives `boss` times; a kill counts within `share` m of the pet
  heel: 3.2, // m: nearer to her than this it stands
  run: 10.8, // m/s at least, coming to her (she runs 10)
  far: 55, // m from her: further (she drove off), it is put by her side when she is on foot
  guard: 20, // m round her (or round the place it was sent to): what fights there it goes for
  leash: 60, // m from her: a pet sent to a place comes back when she is further
  down: 20, // s a fallen pet lies before it stands up by her, whole
  order: { far: 80, step: 1 }, // an order's ray is followed this far, in steps of this many m
  // (its skills, kind by kind: config/pets.js)
};

// The invasions (raid.js): now and then a crowd of creatures of every tier comes into the city she is in, with a leader.
export const RAID = {
  first: 90, every: [300, 540], // s of the game before the first one; s between the end of one and the next
  retry: 20, // s until it is tried again when she is in no city (or no place was found)
  from: [45, 80], // m from her: the crowd comes on a street this far away
  mob: [8, 12], // how many come with the leader
  tiers: { D: 50, C: 28, B: 14, A: 6, S: 2 }, // how often a creature of the crowd is of a tier
  leader: { D: 40, C: 30, B: 18, A: 9, S: 3 }, // and its leader
  tall: 3.5, // the leader is this many times her height
  hp: 30, dmg: 2, // and has this many times its kind's health and blow
  slam: { r: 7, dmg: 2.2, wind: 1.3, cd: 9 }, // its blow on a circle: m from its body's edge, × its blow, s it is seen coming, s between two
  // The leader's guard. While it holds, a blow takes `shut` of what it would; every blow wears it by its kind (her
  // plain cut 1, the heavy third and the lunge the most; the archer's arrow 0.7, her aimed and piercing ones the
  // most; the assassin's stab 0.5, her finisher and the end of her mark of death the most; the healer's bolt as an
  // arrow; the warlock's bolt a little less, her rune and her reaping the most, a bite of a curse nothing); worn through, the leader is open for `open` s: it stands stunned and a blow takes `openK` times as much;
  // then the guard is whole again.
  guard: {
    max: 6, shut: 0.5, open: 4, openK: 2,
    wear: { slash: 1, heavy: 3, lunge: 3, storm: 0.7, phantom: 1.5, car: 2, pet: 0.5, arrow: 0.7, aimed: 3, heart: 3, rain: 0.5, pierce: 3, trap: 2, stab: 0.5, finisher: 3, doom: 3, bolt: 0.7, shade: 0.7, curse: 0, leech: 0.5, rune: 2, reap: 3, plunge: 3, surge: 2, push: 2 },
  },
  // its rage: under each of these shares of its health it strikes and winds up its circle `rage` times as often
  stages: [0.66, 0.33], rage: 0.8,
  aggro: 160, // m: the crowd knows where she is from this far
  lasts: 300, // s: the leader not felled by then, the crowd leaves
  leave: 15, // s after the end the creatures left are gone
};

// The things that drop (loot.js). As in MID (mid.now): a thing has a slot, a tier (its colour) and the level of the
// creature it fell from; its stat is its slot's by tier, a share of it by level; it carries as many random properties
// as its tier. What is NOT as there: a tier's stat never falls under `floor` of the whole (there every tier began
// at 0.15: a blue thing of the first levels was hardly better than a white one), blue from the weak is rare and
// comes surely after a run of bad luck (`pity`), and the weak drop nothing over blue.
export const LOOT = {
  item: [0.08, 0.12, 0.18, 0.29, 0.4], // the chance a creature drops a thing, by its tier D..S (a leader: always)
  // the share of each colour among the drops, by the creature's tier D..S (white: the rest)
  gold: [0, 0, 0, 0.01, 0.05],
  red: [0, 0.005, 0.03, 0.1, 0.25],
  blue: [0.03, 0.07, 0.15, 0.3, 0.4],
  green: [0.3, 0.38, 0.45, 0.45, 0.3],
  pity: 0.02, // every drop under blue adds this to the share of blue, until a blue one falls
  leaderTier: 3, // a leader's thing is blue at least, rolled as from the tier over its own
  elite: 2, // a creature of this grade and over (config/dungeon.js GRADES: seasoned, a warden, a boss) surely drops a thing, its colour as from the tier over its own
  floor: [0, 0.15, 0.22, 0.45, 0.55, 0.65], // by the thing's tier: the share of its stat it has at level 1 (all of it at level 100)
  lo: [0.05, 0.5], hi: [0.25, 1], // a property is rolled between lo and hi of its top (each grows from level 1 to 100)
  tm: [0, 0.35, 0.5, 0.65, 0.8, 1], // times this, by the thing's tier
  tiers: ['', 'белая', 'зелёная', 'синяя', 'красная', 'золотая'],
  colors: ['', '#e6e9f0', '#6ee58c', '#4aa3ff', '#ff5a5a', '#ffd24a'],
  told: 3, // a thing of this tier or over is told of on the screen in its colour
};

// The cards (loot.js drops them, pet.js spends them). A card is a card of a kind: it tames that kind, and its tier is
// its kind's. A creature that bore her mark (PET.tame) and is felled by her or her pet spends its card, and luck by the
// card's tier says whether it rises as her pet (leaving nothing) or lies as any other: one card, one try.
// drop: the chance a creature of a tier D..S leaves a card at all (a leader: always, of its own kind): the stronger,
//   the rarer and the longer to fell, the oftener.
// of: by the creature's tier (a row, D..S), the share of each tier of card (D..S): mostly its own tier or under, now and
//   then over («the weaker the creature, the weaker the card, as a rule»). A tier her level has not opened is not
//   there for her in any form (progress.js sees): its share goes to the others.
// own: a card of the creature's own tier is of its own kind this often (wolves leave wolves' cards); else, and in every
//   other tier, of any kind of that tier, each as likely.
// tame: by the card's tier D..S, the chance the felled creature is tamed. A try costs a card, a cast and a whole kill,
//   so the common cards tame more often than not; the rare ones seldom, a dragon's very seldom: a pet of a tier takes
//   about 1.7, 2.9, 5.6, 12.5 and 50 cards of its kind.
export const CARDS = {
  drop: [0.15, 0.18, 0.22, 0.27, 0.35],
  of: [
    [0.85, 0.12, 0.025, 0.004, 0.001],
    [0.4, 0.45, 0.12, 0.025, 0.005],
    [0.2, 0.3, 0.38, 0.1, 0.02],
    [0.1, 0.2, 0.3, 0.33, 0.07],
    [0.05, 0.15, 0.25, 0.3, 0.25],
  ],
  own: 0.5,
  tame: [0.6, 0.35, 0.18, 0.08, 0.02],
};

// What a kill leaves lies on the ground by the body (drops.js), each with a beam of light in its tier's colour
// (LOOT.colors; a card's: its kind's tier D..S as white..gold): cards are hers when she walks over them, things she
// picks up with F into her bag. So alone and online (`sim.drops.on`: the page's game alone, every game online); in a bare
// Sim a kill gives its card and thing straight to her.
export const DROPS = {
  life: 150, // s a drop lies before it is gone
  near: [0.5, 1.5], // m from the body's edge a drop falls (each drop its own way round it)
  fly: 0.6, // s a drop flies in its arc out of the body to where it lies: not hers while it flies (the page draws the arc)
  walk: 1.5, // m: a card this near her feet is hers
  reach: 2.5, // m: a thing this near is picked up with F
  up: 2.5, // m of height between her feet and a drop that she still reaches
  bag: 30, // the cells of her bag
  sight: 35, // m: a creature that comes this near is counted as seen (book.js, the bestiary)
};

/**
 * The slots. k: what it gives (dmg: her blade's blow; hp: her health; armor, speed, crit: per cent; regen: health a
 * second); v: how much, by the thing's tier 1..5 at level 100; names: by tier.
 */
export const SLOTS = [
  { k: 'dmg', v: [0, 8, 20, 42, 90, 190], names: ['', 'Ржавый клинок', 'Стальной клинок', 'Клинок бури', 'Клык феникса', 'Клинок рассвета'] },
  { k: 'hp', v: [0, 90, 230, 480, 1000, 2100], names: ['', 'Кожаный шлем', 'Железный шлем', 'Шлем стража', 'Забрало ужаса', 'Корона пепла'] },
  { k: 'armor', v: [0, 2, 4, 7, 11, 16], names: ['', 'Стёганка', 'Кольчуга', 'Латы', 'Драконья чешуя', 'Эгида зари'] },
  { k: 'speed', v: [0, 5, 8, 12, 16, 20], names: ['', 'Стоптанные сапоги', 'Быстрые сапоги', 'Сапоги ветра', 'Сапоги тени', 'Поножи кометы'] },
  { k: 'crit', v: [0, 3, 6, 9, 12, 16], names: ['', 'Медное кольцо', 'Серебряное кольцо', 'Рубиновый перстень', 'Кольцо бездны', 'Кольцо королей'] },
  { k: 'regen', v: [0, 1, 2.5, 5, 10, 20], names: ['', 'Костяной оберег', 'Нефритовый амулет', 'Сапфировый талисман', 'Медальон души', 'Сердце звёзд'] },
];

/**
 * The random properties of a thing. v: [least, top] at tier 5, level 100; of: what it says after the thing's name.
 * dmK, hpK, rgK: her blow, her health, her calm regeneration, a share more; ls: she heals by this share of her blows;
 * pet: her pet's blow; tame: the chance to tame; card: the chance of a card.
 */
export const AFFIX = {
  dmK: { v: [0.04, 0.12], of: 'силы', what: 'урон' },
  hpK: { v: [0.05, 0.14], of: 'быка', what: 'здоровье' },
  ls: { v: [0.03, 0.08], of: 'вампира', what: 'вампиризм' },
  rgK: { v: [0.1, 0.4], of: 'тролля', what: 'восстановление' },
  pet: { v: [0.06, 0.2], of: 'вожака', what: 'урон питомца' },
  tame: { v: [0.05, 0.2], of: 'укротителя', what: 'шанс приручить' },
  card: { v: [0.05, 0.2], of: 'собирателя', what: 'шанс карты' },
};
