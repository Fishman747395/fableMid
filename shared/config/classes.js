// The classes she can be, and the numbers of the archer, of the assassin, of the healer, of the warlock and of Лерони. Units: metres, seconds, m/s, radians.
// A class is its own way to fight: its blow on the left button and its spells on the keys. The blade's numbers are
// older than the classes and stay where they were (./core.js: SLASH, SPELLS).
import { SPELLS } from './core.js';

/**
 * Every class: its Russian name (the screen's), and its spells in the order of the keys that cast them: the right
 * button, E, R, 1, 2, 3, 4 (the page turns a key into the spell at its place: client/input.js); ult: her strongest
 * spell, hers from the first level as the right button is (SPELL_AT).
 */
export const CLASSES = {
  blade: { name: 'Клинок', spells: ['lunge', 'storm', 'phantom'], ult: 'phantom' },
  archer: { name: 'Лучник', spells: ['aimed', 'rain', 'pierce', 'trap', 'leap', 'quiver'], ult: 'pierce' },
  assassin: { name: 'Ассасин', spells: ['shadow', 'finisher', 'smoke', 'stealth', 'poison', 'doom'], ult: 'doom' },
  healer: { name: 'Хил', spells: ['mend', 'grace', 'renew', 'ward', 'purge', 'raise', 'haven'], ult: 'haven' },
  warlock: { name: 'Чернокнижник', spells: ['agony', 'leech', 'plague', 'rune', 'sleep', 'tap', 'reap'], ult: 'reap' },
  kinetic: { name: 'Лерони', spells: ['surge', 'push'], ult: 'push' },
};
export const CLASS_KEYS = /** @type {(keyof typeof CLASSES)[]} */ (Object.keys(CLASSES));
/**
 * The level a spell is hers from, by its key's place in her class's list (the right button, E, R, 1, 2, 3, 4); her
 * blow on the left button, the right button and her `ult` are hers from the first level (shared/progress.js spellAt).
 * Kept plain on purpose: the spells will be designed anew.
 */
export const SPELL_AT = [1, 3, 6, 10, 14, 18, 22];
/**
 * The classes every player may be (the archer only for now). The rest are in the game's code (DEV_CLASSES says
 * whether the developer may try them); to a player they are cards «coming soon».
 * @type {(keyof typeof CLASSES)[]}
 */
export const OPEN = ['archer'];

/**
 * The classes the developer may be (client/dev.js; online the room's: NET.classes): the players' ones, and Лерони
 * while she is being made (alone only: NET.classes does not have her yet); CLASS_KEYS opens every one to her again.
 * @type {(keyof typeof CLASSES)[]}
 */
export const DEV_CLASSES = [...OPEN, 'kinetic'];

// The archer (archer.js). mp: what a spell costs; cd: s until it can be cast again; dmg: × her blade's blow.
export const ARCHER = {
  // the bow (the left button): `cast` s the whole draw, the arrow leaves at the share `at` of it; `cd` s from one
  // draw's start to the next; she moves at the share `move` of her speed while she draws; the arrow flies `far` m
  shot: { cast: 0.4, at: 0.6, cd: 0.55, move: 0.6, dmg: 0.7, speed: 60, far: 45 },
  // the aimed shot (the right button): she draws for `time` s, turning with the camera, then one heavy arrow
  aimed: { mp: 20, cd: 6, time: 1.1, move: 0.25, dmg: 3, speed: 95, far: 70 },
  // the rain of arrows (E): on the creature nearest to her aim (within `far` m and ±`arc` rad of it; nobody: `ahead`
  // m before her) `hits` volleys, one every `every` s, each a blow on everybody within r m
  rain: { mp: 35, cd: 10, far: 22, arc: 0.5, ahead: 12, r: 4.5, hits: 5, every: 0.3, dmg: 0.6 },
  // the piercing arrow (R): it stops at no creature: everybody within `wide` m of its way takes the blow, once
  pierce: { mp: 60, cd: 24, dmg: 3.6, speed: 85, far: 55, wide: 1.1 },
  // the trap (1): laid at her feet, set after `arm` s, it lies `life` s; the first creature within r m of it takes a
  // blow and stands stunned `hold` s (a leader takes the blow only); `most` of them lie at once
  trap: { mp: 20, cd: 12, arm: 0.6, life: 25, r: 1.6, hold: 3, dmg: 1, most: 2 },
  // the leap back (2): `far` m away from her aim in `time` s, unhurt; the creatures within r m of where she stood
  // are slow for `slow` s
  leap: { mp: 15, cd: 8, far: 7, time: 0.25, r: 4, slow: 3 },
  // the quiver (3): her arrows' element, in turn. Fire: the struck burns `secs` s, losing the share `k` of the
  // arrow's own blow a second; ice: it is slow; venom: it takes more from every blow (AIL.soft)
  quiver: { cd: 0.5, kinds: /** @type {const} */ (['fire', 'ice', 'venom']), fire: { secs: 3, k: 0.25 }, ice: { secs: 2.5 }, venom: { secs: 4 } },
  // the eagle's eye (always hers): an arrow that has flown more than `from` m hits the harder, by `k` of its blow
  // at `full` m and further
  eye: { from: 8, full: 28, k: 0.5 },
  // an arrow in flight: it hits what is within r m of its way, across and up and down; it leaves her bow `chest` m
  // over her feet and flies straight along her aim, up or down by the slope the page sends (Input.tilt), `tilt` rad
  // at most; its way is tried for walls and the land every `probe` m as it leaves; land less than `graze` m over it
  // it goes through (a bump it grazes)
  arrow: { r: 0.45, chest: 1.3, tilt: 1.2, probe: 0.25, graze: 0.35 },
};

// The assassin (assassin.js): quick and near, unseen until she strikes. mp, cd, dmg: as the archer's.
export const ASSASSIN = {
  // her daggers (the left button), one hand after the other (`hands`): `cast` s the whole stab, it lands at the
  // share `at` of it; `cd` s from one stab's start to the next; she moves at the share `move` of her speed while
  // she stabs; the nearest creature within `range` m and ±`arc` rad of where she looks takes it
  stab: { cast: 0.24, at: 0.5, cd: 0.36, move: 0.7, dmg: 0.5, range: 2.6, arc: 1, hands: 2 },
  // the marks: every stab that lands lays one on the creature, `most` at most; they hold `secs` s after the last
  mark: { most: 5, secs: 10 },
  // a blow in the back: from within `arc` rad of straight behind the creature it takes `k` times as much
  back: { arc: 1.2, k: 1.4 },
  // the shadow step (the right button): she stands behind the creature nearest to her aim (within `far` m and ±`arc`
  // rad of it, no wall between), `behind` m from its back, looking at it; nothing hurts her for `safe` s, and the
  // blow it was winding up is lost
  shadow: { mp: 20, cd: 6, far: 16, arc: 0.6, behind: 1, safe: 0.3 },
  // the finisher (E): it spends the marks on the creature in her daggers' reach (`range` m, ±`arc` rad): one blow of
  // `dmg`, and `per` more for every mark spent; no mark there: nothing is cast
  finisher: { mp: 25, cd: 5, range: 3, arc: 1, dmg: 0.6, per: 0.6 },
  // the smoke bomb (R): a cloud of r m at her feet for `life` s. As it bursts the creatures in it that were after
  // her let her go (a leader does not) and she is unseen for `hide` s; while it hangs, a creature in it is blind
  // (and `blind` s more: its blows miss); `most` clouds hang at once
  smoke: { mp: 30, cd: 20, r: 5, life: 5, blind: 1, hide: 3, most: 2 },
  // the stealth (1): she is unseen for `secs` s: a creature that is not after her yet does not notice her. Her first
  // blow out of it is a sure critical one and ends it; so does a blow she takes. She can hide only when no blow has
  // reached her for `calm` s (the owner's rule: it is a way into a fight, not a critical blow every 12 s inside one)
  stealth: { mp: 15, cd: 12, secs: 12, calm: 5 },
  // the poison (2): for `secs` s every stab that lands poisons: the struck loses the share `k` of what the stab
  // took a second for `burn` s (the burn's rule, AIL: her poison is her blow)
  poison: { mp: 20, cd: 16, secs: 8, burn: 4, k: 0.5 },
  // the mark of death (3): on the creature nearest to her aim (within `far` m, ±`arc` rad): for `secs` s every blow
  // takes more of it (AIL.soft), and at the end the share `share` of all it lost in that time falls on it once more
  doom: { mp: 50, cd: 30, far: 14, arc: 0.6, secs: 6, share: 0.3 },
};

// The healer (healer.js): she heals herself and her friends (alone: her pet; allies come with online) and hurts with
// one thing, her bolt. mp, cd: as the archer's; dmg: × her blade's blow; a heal is a share of the healed one's whole
// health (and grows with what makes her spells harder).
export const HEALER = {
  // the bolt of light (the left button): `cast` s the whole gesture, the bolt leaves at the share `at` of it; `cd` s
  // from one cast's start to the next; she moves at the share `move` of her speed while she casts. It flies at
  // `speed` m/s at the creature nearest to her within `far` m and ±`arc` rad of her aim (no wall between) and turns
  // as that one moves; nobody in her aim: straight along it, `far` m. It hits what is within r m of its way; land
  // that rises more than `rise` m in one step of its flight stops it; drawn `chest` m over the floor
  bolt: { cast: 0.5, at: 0.5, cd: 0.6, move: 0.6, dmg: 0.7, speed: 55, far: 32, arc: 0.4, r: 0.5, rise: 1.2, chest: 1.3 },
  // whom a heal is for: of her friends within `far` m of her (herself, her pet on its feet) the one that has lost the
  // greatest share of its health; nobody has lost more than the share `whole`: herself
  whom: { far: 30, whole: 0.02 },
  // the quick heal (the right button): at once, the share `heal` of the whole health of whom it is for; nobody is
  // hurt: nothing is cast
  mend: { mp: 20, cd: 4, heal: 0.18 },
  // the great heal (E): she gathers light for `time` s, slow on her feet (`move`); then the share `heal` to the one
  // who needs it most as it lands, and the share `rest` to her other friends in reach
  grace: { mp: 40, cd: 14, time: 1.4, move: 0.3, heal: 0.45, rest: 0.15 },
  // the renewal (R): the share `heal` of its whole health a second for `secs` s
  renew: { mp: 25, cd: 10, secs: 10, heal: 0.04 },
  // the shield (1): it takes the blows in its friend's place, up to the share `takes` of that one's whole health,
  // for `secs` s
  ward: { mp: 30, cd: 16, secs: 8, takes: 0.3 },
  // the cleansing (2): a wave of light r m round her: every creature in it loses the blow or the trick it was
  // winding up (a leader does not) and the fury of a howl, and is weak for `weak` s (AIL.weak)
  purge: { mp: 25, cd: 12, r: 8, weak: 5 },
  // the raising (3): her fallen pet stands up by her at once, with the share `hp` of its health; nobody lies:
  // nothing is cast
  raise: { mp: 50, cd: 45, hp: 0.5 },
  // the sanctuary (4): a circle of r m at her feet for `life` s: a friend who stands in it cannot fall (a blow that
  // would fell it leaves it `least` health) and gets the share `heal` of its whole health a second
  haven: { mp: 60, cd: 60, r: 6, life: 8, heal: 0.03, least: 1 },
};

// The warlock (warlock.js): she hurts by the second. Her curses lie on a creature and bite it, two kinds at once;
// she drinks a creature's health, pays her own for mana, puts one foe to sleep and stuns those that come to her.
// mp, cd: as the archer's; dmg: × her blade's blow (of a curse: a second).
export const WARLOCK = {
  // the bolt of shadow (the left button): `cast` s the whole gesture, the bolt leaves at the share `at` of it; `cd` s
  // from one cast's start to the next; she moves at the share `move` of her speed while she casts. It flies straight
  // along her aim at `speed` m/s, `far` m, as far as a wall, and the first creature within r m of its way takes it:
  // by the share `feed` more for every curse of hers that lies on it. Land that rises more than `rise` m in one
  // step of its flight stops it; drawn `chest` m over the floor
  shade: { cast: 0.5, at: 0.5, cd: 0.6, move: 0.6, dmg: 0.5, speed: 50, far: 32, r: 0.6, rise: 1.2, chest: 1.3, feed: 0.15 },
  // whom a spell of hers is for: the creature nearest to her within the spell's own `far` m and ±`arc` rad of her
  // aim, on her level, no wall between
  aim: { arc: 0.5 },
  // a curse bites every `every` s (a bite is no blow: it wakes nobody and wears no guard)
  curse: { every: 0.5 },
  // the curse of agony (the right button): the creature in her aim loses `dmg` of her blow a second for `secs` s
  agony: { mp: 15, cd: 2, far: 26, secs: 10, dmg: 0.45 },
  // the leech (E): a thread between her and the creature in her aim for `secs` s: every `every` s it takes `dmg` of
  // her blow from it and gives her the share `heal` of what it took. She is free meanwhile; the thread snaps when
  // the creature is further than `snap` m from her, or behind a wall
  leech: { mp: 30, cd: 12, far: 16, snap: 22, secs: 4, every: 0.5, dmg: 0.4, heal: 0.6 },
  // the plague (R): a second curse, weaker and longer; when the one that bears it falls, it passes to the nearest
  // creature within `spread` m that has none, with its time anew: `jumps` times at most
  plague: { mp: 30, cd: 10, far: 26, secs: 12, dmg: 0.25, spread: 8, jumps: 3 },
  // the rune of stunning (1): laid under her own feet, awake after `arm` s, it lies `life` s; a creature that comes
  // within `trip` m of its middle sets it off: everybody within r m takes a blow and stands stunned `hold` s (a
  // leader takes the blow only)
  rune: { mp: 25, cd: 16, arm: 0.5, life: 20, trip: 1.6, r: 3.5, hold: 3, dmg: 0.8 },
  // the sleep (2): the creature in her aim sleeps `secs` s; any blow ends it (a bite of a curse or of a burn is no
  // blow); a leader never sleeps
  sleep: { mp: 20, cd: 18, far: 22, secs: 8 },
  // the blood toll (3): the share `hp` of her whole health for `mana` mana; it leaves her `least` health at least
  // (less than the toll and that: nothing is cast)
  tap: { cd: 3, hp: 0.15, mana: 30, least: 1 },
  // the reaping (4): every curse of hers on a creature within `far` m ends at once: what it had still to bite falls
  // on the creature in one blow, × `k`, and she gets the share `heal` of what the blows took. No curse: nothing is cast
  reap: { mp: 50, cd: 30, far: 30, k: 1.2, heal: 0.25 },
};

// Лерони (kinetic.js): a blade of light and the mind's push. Her blow on the left button is the blade's chain (SLASH in
// ./core.js): only its picture is her own (client/kinetic-fx.js). mp, cd, dmg: as the archer's.
export const KINETIC = {
  // the surge (the right button): she flies at the creature nearest to her aim (within `far` m of its edge and ±`arc`
  // rad of the aim, on her level, no wall between) at `speed` m/s, stops `stop` m short of its edge and strikes it
  // once; nothing hurts her while she flies and `safe` s after
  surge: { mp: 20, cd: 4, far: 14, arc: 0.6, speed: 40, stop: 0.6, safe: 0.15, dmg: 1.6 },
  // the push (E): every creature within `far` m of its edge and ±`arc` rad of her aim, on her level, no wall between,
  // takes a blow and is flung away from her (KNOCK.fling in ./bestiary.js: how far)
  push: { mp: 30, cd: 7, far: 9, arc: 0.8, dmg: 0.7 },
};

// The change of class (as in Rappelz, where the jobs change at levels 10, 50 and 148; the first change only for now):
// at level `SPEC_AT` she chooses one of her class's two ways at the elder (`by`: a talk with two answers, shared/spec.js),
// and it stays hers. Each way: some passives and one spell of its own, on the free key after her class's (4), hers
// from that level. The archer only for now.
export const SPEC_AT = 10;
export const SPEC_BY = 'elder';
export const SPECS = {
  archer: {
    // the pet's path (Rappelz's spirit-caller): her pet's health × (1 + `petHp`), its blow × (1 + `petDmg`); a card
    // tames with the chance × (1 + `tame`); her spell: the call of the pack
    tracker: { name: 'Следопыт', spell: 'pack', petHp: 0.3, petDmg: 0.25, tame: 0.5 },
    // the bow's path: her arrows fly × (1 + `far`) as far and strike × (1 + `dmg`) as hard; her eagle's eye (ARCHER.eye)
    // adds `eye` more at its full; her spell: the shot to the heart
    sniper: { name: 'Снайпер', spell: 'heart', far: 0.25, dmg: 0.15, eye: 0.5 },
  },
};
/** The spells of the ways (mp, cd: as the archer's; dmg: × her blade's blow). */
export const SPEC_SPELLS = {
  // the call of the pack (the tracker's): her pet, on its feet, gets back the share `heal` of its whole health, and for
  // `secs` s its blows are × (1 + `dmg`); no pet on its feet: nothing is cast
  pack: { mp: 30, cd: 25, secs: 8, dmg: 0.6, heal: 0.3 },
  // the shot to the heart (the sniper's): she draws for `time` s, turning with the camera, slow on her feet (`move`),
  // then one arrow of `dmg` that stops in the first creature and stuns it `hold` s (a leader takes the blow only)
  heart: { mp: 40, cd: 18, time: 1.6, move: 0.15, dmg: 6, speed: 120, far: 80, hold: 1.5 },
};

/** A spell's numbers, whichever class it is of. @returns {{mp?:number, cd:number}} */
export const spellOf = kind => SPELLS[kind] || ARCHER[kind] || ASSASSIN[kind] || HEALER[kind] || WARLOCK[kind] || KINETIC[kind] || SPEC_SPELLS[kind];
