// The creatures' forms: every kind (config/bestiary.js SPECIES) exists in three, small (1), grown (2), huge (3): the
// same model, bigger and stronger. A pet grows through them with its level (shared/pet.js); in the wild a kind stands
// in its forms across the island's level bands: a small djinn in the desert of levels 15–30, a huge skeleton in the
// crater of 60–100. This file is the ONE table of it; shared/subs.js answers a form's numbers (beastOf).
//
// The rule: the power is the band's, the look is the kind's. A form is of the TIER of the band it lives in (the gate:
// progress.js BANDS, a tier her level has not opened does not exist for her). Its health and its blows' harm a second
// are the middle of that tier's own kinds, times the square root of how its kind stands among the kinds of its own
// native tier: a huge wolf is about a dragon's match, a small dragon about a centaur's, and each keeps a part of what
// its kind is (a yeti is the stout one of any band, a wolf bites often and lightly: how often is its kind's). The
// root, because a kind twice as stout as its tier's middle would be twice as stout as a dragon; and it is what the
// ice band's sorts, tuned by hand before this table, already were (the ice wolf, the snow yeti: bestiary.js SUBS).
// Its level, what it drops, its experience and its pack's size are its tier's, as any creature's.
//
// A form is a creature's sort (its `sub`: 'f1', 'f2', 'f3') wherever a sort goes: the packs, the fight, the wire, the
// page. The form a kind's own numbers are (its native one) has no sub: a wolf is a wolf.
// Units: a share is of 1; a size and a power are × (times).

/**
 * tiers: by a kind's native tier, the tier of its forms 1, 2, 3 (its native tier is among them: that form is the kind
 *   as SPECIES has it). The weak kinds are born small and grow into the far lands; the strong ones are known grown or
 *   huge, and their young live in the lands before.
 * power: a tier's middle: the mean health and the mean harm a second (a blow over the s between two: dmg / bat) of
 *   the kinds native to it (SPECIES). A form's health: its tier's hp × √(its kind's hp / its native tier's hp); its
 *   blow: its tier's dps × √(its kind's dmg / bat / its native tier's dps) × its kind's bat.
 * size: a form's size, × form 1's. A kind's own h and r are its native form's: a huge wolf is 2.1 wolves high, a small
 *   dragon 1 / 2.1 of a dragon. Size is danger: of two creatures of a kind the bigger is of the further band.
 * share: of a land's packs (its guests': WILD) that are of another land's kinds in the form of this land's band; the
 *   rest are the land's own kinds (config/worldgen.js LANDS kinds), so a land keeps its face.
 * pet: a pet's form by its level: `at` the level each form begins at (1–49 small, 50–99 grown, 100 huge); hp, dmg: its
 *   health and blow in each form, × what its level gives (bestiary.js PET: the growth at 50 and 100 is a step).
 *   A pet is tamed small whatever it was in the wild, and its numbers are its kind's own (a dragon's cub is still a
 *   dragon's: a rare card stays worth its price), not the band's.
 * names: what a form that is not the native one is called, [of a «he», of a «she»]; small: form 1; huge: form 3;
 *   form 2: big when the kind is born small, young when it is known huge. she: the kinds whose Russian name is a «she».
 */
export const FORMS = {
  tiers: /** @type {Record<string, ('D'|'C'|'B'|'A'|'S')[]>} */ ({ D: ['D', 'B', 'S'], C: ['C', 'A', 'S'], B: ['C', 'B', 'S'], A: ['C', 'A', 'S'], S: ['B', 'A', 'S'] }),
  power: { D: { hp: 173, dps: 13.4 }, C: { hp: 495, dps: 28 }, B: { hp: 1000, dps: 39.5 }, A: { hp: 2133, dps: 64 }, S: { hp: 7250, dps: 87.5 } },
  size: [1, 1.45, 2.1],
  share: 0.5,
  pet: { at: [1, 50, 100], hp: [1, 1.25, 1.6], dmg: [1, 1.2, 1.45] },
  names: { small: ['Малый', 'Малая'], young: ['Молодой', 'Молодая'], big: ['Большой', 'Большая'], huge: ['Огромный', 'Огромная'] },
  she: ['salamander', 'naga'],
};

/**
 * The level curve: which kinds stand in which form in each land, beside the land's own kinds (LANDS kinds; a land's
 * levels and tier are there too, repeated here to be read as one table). A guest: [kind, form]; its tier is its
 * form's (FORMS.tiers), which is the tier of the land's band, so the gate holds: who may hunt the land sees them all.
 *
 *   land      levels  tier   its own kinds                      its guests (another land's kinds, in this band's form)
 *   hope       5–10    D     wolf, wisps, kraken                —  (the first zone is as it was: its pace is measured)
 *   meadows   10–18    D     orc, skeleton, wolf, yeti, kraken  —
 *   desert    15–30    C     salamander, predator               small djinn, cerberus, naga
 *   woods     15–30    C     unicorn, nightmare                 small angel, centaur
 *   tundra    30–40    B     centaur, ice wolf                  big orc, skeleton; small dragon
 *   swamps    30–45    B     naga                               big kraken, wisps; small death tyrant
 *   ice       40–55    B     ice wolf, snow yeti (cerberus: A)  big orc; small dragon
 *   crags     45–60    A     angel, djinn                       big salamander, predator, nightmare, unicorn; young dragon, death tyrant
 *   heart     60–100   S     dragon, death tyrant               huge wolf, yeti, skeleton, red wisp, nightmare, cerberus, djinn
 *
 * (No land has more than two kinds in five that shoot: who shoots from afar is harder to hunt than its numbers say.)
 * (The crater has few packs: seven guests, the dark ones, so that each is met; a huge form that stands nowhere is a
 * pet's of level 100, and one more line here puts it into the crater.)
 * (The wolf's and the yeti's grown forms in the wild are the ice band's own sorts, bestiary.js SUBS: the ice wolf and
 * the snow yeti; their plain grown forms are their pets'.)
 * @type {Record<string, [string, 1|2|3][]>}
 */
export const WILD = {
  desert: [['djinn', 1], ['cerberus', 1], ['naga', 1]],
  woods: [['angel', 1], ['centaur', 1]],
  tundra: [['orc', 2], ['skeleton', 2], ['dragon', 1]],
  swamps: [['kraken', 2], ['wispBlue', 2], ['wispRed', 2], ['deathTyrant', 1]],
  ice: [['orc', 2], ['dragon', 1]],
  crags: [['salamander', 2], ['predator', 2], ['nightmare', 2], ['unicorn', 2], ['dragon', 2], ['deathTyrant', 2]],
  heart: [['wolf', 3], ['yeti', 3], ['skeleton', 3], ['wispRed', 3], ['nightmare', 3], ['cerberus', 3], ['djinn', 3]],
};
