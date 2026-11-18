// The second filling's shots for tools/headless/zone-shots.mjs (it runs them after its own; the same helpers of the
// page: window.__kits, __lookAt, __at, __to). Each is [name, what puts her there], run in the page.
//   URL='http://127.0.0.1:8218/?look=high&time=12' node tools/headless/zone-shots.mjs <out> high glade,fallen,hamlet
// (a shot made for each of a list of kinds is the text of its function called with the kind: the page is sent a
// function's text, and a name it closed over would not go with it)
const each = (kinds, look) => kinds.map(kind => [kind, `(${look})(${JSON.stringify(kind)})`]);
export const MORE_SHOTS = [
  // the forest's inside: a kit of each kind, the one deepest in the forest; and a walk among them
  ...each(['glade', 'fallen', 'ring', 'mossy', 'woodcutter', 'hunter', 'hidden-shrine'], kind => {
    const W = window.game.sim.world, list = window.__kits(kind);
    const k = list.reduce((b, q) => (W.forest.depth(q.x, q.z) > W.forest.depth(b.x, b.z) ? q : b), list[0]);
    window.__lookAt(k.x, k.z, Math.min(26, Math.max(11, k.r * 0.9)), 0.16, 0, 1.5);
  }),
  ['forest-walk', () => {
    // (in the forest of the zone, where most of its kits are within 150 m: looking at the nearest)
    const W = window.game.sim.world, wood = ['glade', 'fallen', 'ring', 'mossy', 'woodcutter', 'hunter', 'hidden-shrine'], all = W.kits.sets.filter(q => wood.includes(q.kind));
    let best = null;
    for (const k of all) {
      const n = all.filter(q => Math.hypot(q.x - k.x, q.z - k.z) < 150).length;
      if (!best || n > best.n) best = { k, n };
    }
    const k = best.k, near = all.filter(q => q !== k).sort((p, q) => Math.hypot(p.x - k.x, p.z - k.z) - Math.hypot(q.x - k.x, q.z - k.z))[0];
    window.__at(k.x + (k.x - near.x) * 0.25, k.z + (k.z - near.z) * 0.25, window.__to(k.x, k.z, near.x, near.z), 0.08);
  }],
  // the shores
  ['hamlet', () => { const k = window.__kits('hamlet')[0]; window.__lookAt(k.x, k.z, 42, 0.26, 0, 7); }],
  ['hamlet-in', () => { const k = window.__kits('hamlet')[1] || window.__kits('hamlet')[0]; window.__lookAt(k.x, k.z, 22, 0.12); }],
  ['reeds', () => { const k = window.__kits('reeds')[4] || window.__kits('reeds')[0]; window.__lookAt(k.x, k.z, 18, 0.16, 0, 1.5); }],
  ['lighthouse', () => { const k = window.__kits('lighthouse')[0]; window.__lookAt(k.x, k.z, 60, -0.06); }],
  ['lighthouse-far', () => { const k = window.__kits('lighthouse')[1] || window.__kits('lighthouse')[0]; window.__lookAt(k.x, k.z, 320, 0.0, 0.3, 4); }], // (turned a little: she stands not in front of it)
  // the meadows' small stories
  ...each(['cart-wreck', 'shepherd', 'hives', 'grave', 'lookout', 'bounds', 'tower-ruin'], kind => {
    const k = window.__kits(kind)[2] || window.__kits(kind)[0];
    window.__lookAt(k.x, k.z, Math.max(14, Math.min(30, k.r * 1.1 + 6)), 0.12);
  }),
  // the crests: a castle's ruin near and far, an old oak
  ['castle', () => { const k = window.__kits('castle')[0]; window.__lookAt(k.x, k.z, 62, 0.02); }],
  ['castle-far', () => { const k = window.__kits('castle')[0]; window.__lookAt(k.x, k.z, 420, 0.0, 0.3, 3); }],
  ['old-oak', () => { const k = window.__kits('old-oak')[0]; window.__lookAt(k.x, k.z, 46, -0.04); }],
  // an overview of the meadows from a height: as many of the second filling's kits in view as there are
  ['meadow-high', () => {
    const W = window.game.sim.world, mine = ['cart-wreck', 'shepherd', 'hives', 'grave', 'lookout', 'bounds', 'tower-ruin', 'castle', 'old-oak'], all = W.kits.sets.filter(q => mine.includes(q.kind));
    let best = null;
    for (const k of all) {
      const n = all.filter(q => Math.hypot(q.x - k.x, q.z - k.z) < 500).length;
      if (!best || n > best.n) best = { k, n };
    }
    window.__lookAt(best.k.x, best.k.z, 220, 0.12, 0, 30);
  }],
];
