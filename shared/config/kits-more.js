// The numbers of the zone's second filling (agent FILL2, 17 Nov evening; shared/island-kit-more.js lays it): what is
// laid inside the forest, on the shores and out on the meadows where the first kits left the land empty, and the two
// landmarks seen from afar. Units: metres, radians, shares of 1.
// Its things join KITS.things here, when this file is first read (the kits' code asks KITS.things for any kind):
// a kind that KITS.things already has is never written over. Their shapes: client/zone-shapes-more.js (made by code
// with the kit, as client/zone-shapes.js's), or a mesh kit.glb already has (a bush, a flower bed).
// A thing: w: [half its width, half its depth] m at size 1, its wall's box (none: a body goes through it); top: m its
// wall is this high (a body over it passes, she may stand on it); small: a wall to her and a car, not to a creature;
// sq: its wall is that square whatever way it is turned; slope: m a metre, the steepest land it stands on; code: its
// shape is made by code (client/zone-shapes-more.js). As KITS.things (shared/config/kits.js) says.
import { KITS } from './kits.js';

export const MORE_THINGS = {
  // the forest's
  stump: { w: [0.45, 0.45], small: true, sq: true, code: true, slope: 0.4 }, 'stump-axe': { w: [0.45, 0.45], small: true, sq: true, code: true, slope: 0.4 },
  trunk: { w: [4.5, 0.42], top: 0.8, code: true, slope: 0.35 }, // a fallen trunk: she jumps onto it, a creature goes round
  sawhorse: { w: [0.9, 0.35], small: true, code: true },
  hut: { w: [2.3, 1.95], top: 2.3, code: true, slope: 0.22 }, // a log hut (the woodcutter's, the hunter's, the shepherd's)
  'hide-frame': { w: [1.0, 0.15], small: true, code: true },
  toadstool: { code: true },
  idol: { w: [0.45, 0.45], small: true, sq: true, code: true, slope: 0.4 }, // the mossy stone figure of a hidden shrine
  // the shores'
  'stilt-hut': { w: [2.45, 2.45], sq: true, code: true, slope: 0.3 }, // a fisher's hut on a deck on stilts
  'fish-rack': { w: [1.3, 0.12], small: true, code: true },
  reeds: { code: true, slope: 0.6 },
  lighthouse: { w: [2.6, 2.6], sq: true, code: true, slope: 0.35 },
  // the meadows'
  'cart-broken': { w: [0.9, 1.7], top: 1.0, code: true, slope: 0.3 },
  beehive: { w: [0.35, 0.35], small: true, sq: true, code: true },
  grave: { w: [0.45, 0.95], small: true, code: true },
  lookout: { w: [1.4, 1.4], small: true, sq: true, code: true, slope: 0.25 }, // a bandits' platform on poles
  'tower-ruin': { w: [3.0, 3.0], sq: true, code: true, slope: 0.35 },
  // kit.glb's own bushes and flowers, laid as things where a story wants them just there (round a hidden shrine, on a grave)
  bush: {}, 'bed-red': {}, 'bed-gold': {}, 'bed-blue': {},
};
for (const [kind, K] of Object.entries(MORE_THINGS)) if (!(kind in KITS.things)) /** @type {Record<string, any>} */ (KITS.things)[kind] = K;

export const MORE = {
  // The forest's inside: in about `share` of the squares of `every` m that lie `depth` deep in the forest of the zone
  // (forest.js forestDepth), `road` m off a road's carriageway, `apart` m from another kit's middle and `place` m from
  // a place's edge at least, one of `mix` [its kind, how likely]. A camp (the woodcutter's, the hunter's) has a track
  // to the nearest road within `track` m; a hidden shrine wants the forest `deep` deep round it.
  forest: {
    every: 150, share: 0.85, depth: 0.2, road: 16, apart: 70, place: 70, track: 320, deep: 0.55,
    mix: [['glade', 3], ['fallen', 3], ['ring', 1.5], ['woodcutter', 1.1], ['hunter', 0.9], ['hidden-shrine', 0.3], ['mossy', 1.8]],
  },
  // The meadows' small stories: in about `share` of the squares of `every` m of the zone's open land (no forest
  // within `wood` m), `road` m off a carriageway, `apart` m from another kit's middle and `place` m from a place's edge,
  // on land no steeper than `slope`: one of `mix`
  meadow: {
    every: 300, share: 0.6, wood: 30, road: 16, apart: 80, place: 70, slope: 0.25,
    mix: [['cart-wreck', 1.1], ['shepherd', 1], ['hives', 1], ['grave', 0.6], ['lookout', 0.6], ['bounds', 0.8], ['tower-ruin', 0.45]],
  },
  // The shores. hamlet: a fishing hamlet on the beach (a jetty out over the shallows, huts on stilts, boats, nets, fish
  // drying): at most `count`, `apart` m from each other, `pier` m from another jetty and `light` m from a lighthouse,
  // `place` m from a place, a road within `road` m; its things stand on sand `low` m over the water at least.
  // reeds: a reedbed along still water (the bay's): in about `share` of the squares of `every` m of the bay's shore
  // where the beach is lower than `low` m over the sea, a few clumps along `along` m of its waterline.
  // lighthouse: on the zone's capes (where the most of the sea lies round a point of the shore: looked for within
  // `look` m), `count` at most, `apart` m from each other, a road within `road` m (the keeper's path to it)
  shore: {
    hamlet: { count: 3, apart: 1600, pier: 900, light: 500, place: 260, road: 900, low: 0.08 },
    reeds: { every: 100, share: 0.75, low: 1.2, along: 26 },
    lighthouse: { count: 2, apart: 3500, look: [150, 300, 520], road: 1800, place: 300 },
  },
  // The landmarks seen from afar, on the zone's crests (the highest open ground of each square of `every` m that stands
  // `rise` m over the land `round` m about it, `road` m off a road): the ruin of a castle on the best `castles` of them,
  // an old oak with its ring of stones on the next `oaks`; `apart` m from another kit's middle, `far` m from each other.
  // Those with a road within `see` m first: she sees them as she passes (the kits are drawn out to some 900 m)
  landmarks: { every: 300, round: 140, rise: 4, road: 45, apart: 60, far: 2200, castles: 2, oaks: 3, see: 650 },
};
