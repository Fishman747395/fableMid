// Small happenings on the first zone's roads (shared/road-events.js; road map stage 2.2's rest: «small road events»):
// now and then, as she travels a road of the first zone, something waits a little way ahead of her by its side, a
// fight of a minute with a reward. Units: metres, seconds.
export const ROAD_EVENTS = {
  // where: the roads of these lands (the first zone's: config/island.js ISLE.packs.zone), she within `near` m of a
  // road's carriageway; she has travelled `every` m [least, most] of them (on foot or at the wheel) since the last one
  // ended; it lies `ahead` m [least, most] on along the road the way she goes, `off` m [least, most] off its edge, on
  // dry free ground out of every place (not in a village, the town or a villa's grounds) and `apart` m from the
  // land's packs' homes; looked for every `look` s
  // gate: m from a walled town's wall that none begins within (the road before its gate is the safe one: hope-wall.js)
  lands: ['hope', 'meadows', 'desert', 'woods'], near: 12, every: [500, 900], ahead: [70, 110], off: [7, 14], apart: 35, look: 0.5, gate: 110,
  // it is over when its creatures are felled (its reward, told) or she is `far` m from it (its creatures are gone, nothing
  // told); what it left stands `linger` s more after it is won; one not met within `life` s is over too
  far: 260, linger: 25, life: 240,
  // the kinds: its creatures [least, most] (its land's kinds there, of her level in their tier's band), `ring` m round
  // the thing [least, most], and how many of them a leader (config/dungeon.js LEAD: a seasoned one, a thing surely);
  // shares: how often each kind is the one; rare: its reward's rarity (as a chest's, 0..3) is rolled by its land's tier
  // (config/chests.js CHESTS.rare) and raised by `up`
  kinds: {
    wreck: { n: [2, 2], ring: [3, 5], lead: 0, share: 3, up: 0 }, // a broken-down car: two creatures at it; felled, its boot is hers
    ambush: { n: [3, 4], ring: [3, 6], lead: 0, share: 2, up: 1 }, // a cart beset by creatures, its carter hiding by it; felled, he shares his load
    wounded: { n: [1, 1], ring: [18, 24], lead: 1, share: 2, up: 1 }, // a survivor sitting by the road, the creature that tore him a little off; felled, he gives what he has
  },
};
