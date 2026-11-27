// A real city's trees (shared/world/real-city-trees.js): a park is a wood, a tree every `park` m on a grid of its own,
// each moved up to `jitter` of that from its point; a street with cars has a row each side every `street` m from
// `street`/2 on (the parked cars stand between two: HOME.parked.step), `kerb` m in from the pavement's outer edge;
// none within `edge` m of the city's edge, none on a way (a grid of `cell` m marks where the ways run), none in the
// water or a wall. parks, streets: the kinds they are, by shares (an autumn city: the golden ones and the green).
// No wall for a trunk: these trees had none before they were the Sim's, and a wall would change the street's traffic
// and where its cars park (the owner's call).
export const CITY_TREES = { park: 9, jitter: 0.8, street: 13, kerb: 0.6, edge: 5, cell: 1.5,
  parks: [['gold', 5], ['oak', 3], ['birch', 2]], streets: [['lime', 6], ['gold', 4]] };
