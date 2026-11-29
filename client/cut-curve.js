// How a katana's cut is shown over the Sim's swing (the blade's, Лерони's): not evenly, but wound up, let go like a
// whip, and carried through. Her blow's clip is set frame by frame by how far into the swing she is (views.js); the
// moment her blow lands is the Sim's (SLASH.at) and stays where it is: the clip's frame there is the clip's own blow.
// Before it, she draws back quickly and lingers there (most of the wind-up), then the cut comes in the last part of it,
// faster and faster into the blow; after it, her blade runs on and slows. A cut seen evenly reads as a wave of the arm.
// top: the share of her clip where the cut itself begins (before it: the wind-up; measured from blade.glb: its hand is
// behind her until about here); hold: the share of the wind-up (0..SLASH.at of the swing) spent on getting there
export const CUT = { top: 0.22, hold: 0.7 };

/**
 * The share of her blow's clip shown at a share of her swing.
 * @param {number} p  the share of the swing done (0..1) @param {number} at  the share at which her blow lands
 * @param {{top:number, hold:number}} [C]
 */
export function cutTime(p, at, C = CUT) {
  if (p <= 0) return 0;
  const lead = at * C.hold;
  if (p < lead) {
    const x = p / lead;
    return C.top * (1 - (1 - x) * (1 - x)); // (drawn back fast, then it lingers)
  }
  if (p < at) {
    const x = (p - lead) / (at - lead);
    return C.top + (at - C.top) * x * x; // (the cut: faster and faster into the blow)
  }
  const x = Math.min(1, (p - at) / (1 - at));
  return at + (1 - at) * (1 - (1 - x) * (1 - x)); // (carried through, slowing)
}
