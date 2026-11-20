// Storeys: a house of the map with floors one over another (a villa: villas.js) tells which storey a body is on
// (W.storeyOf). A map with no such house has no such question: everybody is on the ground.
// Plain functions of the map: no DOM, no three.js, no Math.random, no clock.

/** Are two bodies on one storey (or neither in a house with storeys)? A creature does not notice through a floor. */
export const sameStorey = (W, a, b) => !W.storeyOf || W.storeyOf(a) === W.storeyOf(b);
