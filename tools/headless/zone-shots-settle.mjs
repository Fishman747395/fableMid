// The settlements' and the quest places' shots for tools/headless/zone-shots.mjs (agent SETTLE; it runs them after
// its own: the same helpers of the page, window.__lookAt, __at, __to). Each is [name, what puts her there].
//   URL='http://127.0.0.1:8222/?look=high&time=12' SPOTS=spots.json node tools/headless/zone-shots.mjs <out> high settle-
// Before/after: the same cameras on another build (SPOTS_IN=spots.json): where a settlement now stands, what stood there.
// (a shot made for each of a list is the text of its function called with the key: the page is sent a function's
// text, and a name it closed over would not go with it)
const each = (keys, look) => keys.map(([name, ...a]) => [name, `(${look})(${a.map(v => JSON.stringify(v)).join(', ')})`]);
export const SETTLE_SHOTS = [
  // the settlements: from over the road they stand by (a lived one), from the meadow by it
  ...each([['settle-inn', 'inn', 0.5], ['settle-abbey', 'abbey', 2.6], ['settle-mine', 'mine', 0.2], ['settle-outpost', 'outpost', 0.4], ['settle-woodcut', 'woodcut', 0.3], ['settle-herb', 'herb', 0.3]], (key, turn) => {
    const W = window.game.sim.world, q = W.settlements.find(s => s.key === key), s = W.sites.find(c => c.key === key);
    if (!s) return window.__lookAt(q.x, q.z, 60, 0.18, 0, 6);
    const x = s.x - s.nx * (s.r + 30) + s.tx * 22 * turn, z = s.z - s.nz * (s.r + 30) + s.tz * 22 * turn;
    window.__at(x, z, window.__to(x, z, s.x, s.z), 0.2, 8);
  }),
  ['settle-taken', () => { const q = window.game.sim.world.settlements.find(s => s.taken); window.__lookAt(q.x, q.z, 42, 0.2, 0, 6); }],
  // the quest places: each from a little off, a little up
  ...each([['quest-tower', 'tower', 34], ['quest-cave', 'cave', 22], ['quest-convoy', 'convoy', 18], ['quest-lair', 'lair', 20], ['quest-grave', 'grave', 14], ['quest-barrow', 'barrow', 22]], (kind, far) => {
    const q = window.game.sim.world.questPlaces.find(p => p.kind === kind);
    window.__lookAt(q.x, q.z, far, 0.16, 0, 2);
  }),
];
