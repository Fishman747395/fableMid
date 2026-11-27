// The landmarks of a real city: a building or a statue everybody knows, drawn as a model of its own (assets/models/landmark/
// <name>.glb: made by Higgsfield from a picture, fitted to these sizes by tools/hf/landmarks.py; shown by client/landmarks.js)
// where the map has it. The Sim knows nothing of them: its walls stay the map's boxes there, so a model is made to cover them.
//   city: the real city's key (shared/world/real-city.js); x, y: the model's middle on the city's map, m (x east, y north)
//   yaw: rad, where its front looks (0 along +z, south; growing to the left, as everything in the game)
//   w, d, h: m — across its front, from front to back, from its foot to its top (the model is made this size)
//   up: m over the ground it stands on (a house of the map left under it)
//   clear: the map's houses that lie wholly under it are not drawn (it stands in their place); a statue hides nothing
//   show: it stands in the game (false: its model is not good enough yet; its place is kept here for the one that will be)
// A model with no line here is fitted but not placed (the tram: it will drive).
export const LANDMARKS = {
  // the Palace of Culture and Science: on the map's own plinth (its wide low base with the Congress Hall stays the map's, and
  // the Sim's walls with it), its top where the map's is (296 m over the ground); its front to the parade square in the east.
  // Its model is built from numbers by tools/blender/palace.py (an image-to-3D one came as a hollow frame): tiers, ribs,
  // attics, corner towers, clocks, the spire, which the map's own plain stepped tower has none of
  palace: { city: 'warsaw', x: 265.5, y: -917, yaw: 1.92, w: 180, d: 180, h: 273.7, up: 22.5, clear: true, show: true },
  // the Royal Castle: its clock tower's front on Castle Square in the west; as high as the map's tower there
  castle: { city: 'warsaw', x: 852, y: 863.5, yaw: -1.635, w: 100, d: 102, h: 50, up: 0, clear: true, show: true },
  // the Mermaid of Warsaw: in the middle of the Old Town's market square, looking south
  mermaid: { city: 'warsaw', x: 678, y: 1084, yaw: 0, w: 0, d: 0, h: 4.5, up: 0, clear: false, show: true },
};
// (sizes of the models that are fitted but stand nowhere yet: m — h only: the rest keeps the model's own proportions)
export const LANDMARK_SIZES = {
  tram: { w: 2.4, d: 13.5, h: 3.9 },
};
// m: a house's outline may stand this far out from under a landmark and still count as under it
export const LANDMARK_MARGIN = 2;

/**
 * Is a house (its outline: decimetres, x east, y north, as the city's map has it) wholly under a landmark that clears its place?
 * @param {{ x: number, y: number, yaw: number, w: number, d: number, clear: boolean, show: boolean }} L @param {ArrayLike<number>} ring
 */
export function under(L, ring) {
  if (!L.clear || !L.show) return false;
  // (the landmark's own axes on the map: its front looks along (sin yaw, cos yaw) of the world's x, z — z is -y)
  const fx = Math.sin(L.yaw), fy = -Math.cos(L.yaw);
  for (let i = 0; i < ring.length; i += 2) {
    const dx = ring[i] / 10 - L.x, dy = ring[i + 1] / 10 - L.y;
    if (Math.abs(dx * fx + dy * fy) > L.d / 2 + LANDMARK_MARGIN || Math.abs(dx * fy - dy * fx) > L.w / 2 + LANDMARK_MARGIN) return false;
  }
  return true;
}
