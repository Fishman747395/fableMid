// Enchanting, as in Rappelz (shared/enchant.js): a thing she has goes +1..+10 at a town's smith (Демид of Hope, and
// one in every town: config/quests.js SMITHS) for «кубы заточки» of its own colour, which creatures drop as they drop
// cards and which a thing of her bag is broken into («Разобрать»: `salvage`). Each level makes ALL a thing gives (its slot's
// stat and each of its properties) a share stronger; the higher the level, the likelier a try fails.
// A failed try spends its cubes and nothing more: the thing keeps its level and is never broken. (In Rappelz a failure
// could break a thing; here a thing is one drop of luck among few, there is no market to buy another, and losing a
// worn weapon of hours to one click would teach her never to try: the spent cubes are the price.)
// Only in the game alone (the drops on the ground: drops.js `on`); online a kill gives what it gave before.

export const ENCHANT = {
  most: 10, // the highest level of a thing
  // by the level 0..10: how much stronger a thing is than as it fell (a share of its stat and of each property, summed)
  add: [0, 0.05, 0.1, 0.16, 0.22, 0.3, 0.38, 0.48, 0.6, 0.75, 0.92],
  // by the level a try is FOR (1..10): the chance it succeeds
  chance: [0, 1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.12],
  // by the level a try is for (1..10): the cubes of the thing's colour it costs, spent whether it succeeds or not
  cost: [0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4],
  reach: 4, // m from the smith (on foot) at which his anvil takes her things
  // the cubes creatures drop: the chance a creature of a tier D..S leaves one (a leader: always, a colour over)
  drop: [0.1, 0.12, 0.14, 0.17, 0.2],
  // by the creature's tier (a row, D..S): the share of each colour of cube (white, green, blue, red, gold)
  of: [
    [0.75, 0.22, 0.03, 0, 0],
    [0.4, 0.45, 0.13, 0.02, 0],
    [0.15, 0.4, 0.35, 0.09, 0.01],
    [0.05, 0.2, 0.4, 0.28, 0.07],
    [0, 0.1, 0.3, 0.4, 0.2],
  ],
  // «Разобрать» (loot.js act 'salvage'): a thing of her bag becomes so many cubes of its own colour, by its tier 1..5
  // (a try at the anvil costs 1..4: a thing is worth about one try of its colour; an enchanted one gives no more)
  salvage: [0, 1, 1, 2, 2, 3],
  // «разобрать всё ниже»: the colour (a tier 2..5) under which the bag's window and the auto-battle break things at once
  // unless she chooses another: under blue (the white and the green ones)
  under: 3,
  colors: ['', 'белый', 'зелёный', 'синий', 'красный', 'золотой'], // a cube's colour by its tier 1..5, in words (LOOT.colors: its paint)
};
