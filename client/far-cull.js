// What stands past the fog is not drawn.
// The fog hides everything further than its far edge (the sky is of the fog's colour), but three.js culls by the camera's cone
// only, and the camera sees 9 km (for Лысая гора on the horizon): looking across the map every campfire stone, fence and
// signpost out there was still a draw call — two thirds of all the calls of a frame over the city.
// Every top object of the scene whose every part is deeper than the fog's far edge is taken off the camera's layer (it and all
// inside it), and put back when it is not. Its `visible` is not touched: that belongs to who made it.
// Left alone: what is meant to be seen through the fog (a material with fog: false), what has no fixed place (frustumCulled
// off: the sky, the rain, the particles), instanced meshes (their makers hide them by distance themselves).
// No three.js here (the objects' own fields only): tools/far-cull-test.js runs it in Node.

// margin: m past the fog's far edge a thing must be to go; back: m nearer than that it comes back (no flicker at the edge);
// perFrame: how many of the scene's top objects are measured anew in one frame
export const FARCULL = { margin: 60, back: 30, perFrame: 400 };
const LAYER = 0; // the layer the camera (and the sun's shadow camera) draws

// the ball round everything drawable inside o (world): {x, y, z, r}, or null — nothing to cull by, or it must stay
function ball(o) {
  let n = 0, keep = false, x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  o.traverse(c => {
    const g = c.geometry, m = c.material;
    if (!g || !m || keep) return;
    if (c.frustumCulled === false || c.isInstancedMesh || (Array.isArray(m) ? m : [m]).some(q => q.fog === false)) return void (keep = true);
    if (!g.boundingSphere) g.computeBoundingSphere();
    const s = g.boundingSphere, e = c.matrixWorld.elements, p = s.center;
    const x = e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12], y = e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13], z = e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14];
    const r = s.radius * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
    if (!(r >= 0)) return void (keep = true); // (a geometry with no size yet)
    n++;
    x0 = Math.min(x0, x - r), y0 = Math.min(y0, y - r), z0 = Math.min(z0, z - r);
    x1 = Math.max(x1, x + r), y1 = Math.max(y1, y + r), z1 = Math.max(z1, z + r);
  });
  if (keep || !n) return null;
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 };
}

const KEY = Symbol('farCull'); // on a top object of the scene: {b: its ball, hidden}

export class FarCull {
  constructor(scene) {
    this.scene = scene;
    this.at = 0; // where in scene.children the next frame's measuring goes on
    this.hidden = 0;
  }
  // camera: its matrixWorld says where it is and where it looks; fogFar: the fog's far edge, m
  update(camera, fogFar) {
    const L = this.scene.children, e = camera.matrixWorld.elements;
    // (the fog thickens with the depth along the camera's look, not with the distance: a thing at the edge of the picture is
    // nearer by that measure — so by the depth it is hidden, every frame: the camera may turn to it at once)
    const cx = e[12], cy = e[13], cz = e[14], fx = -e[8], fy = -e[9], fz = -e[10];
    // the balls, a few hundred a frame in turn: most things stand still, the rest are near the camera or slow
    for (let k = Math.min(L.length, FARCULL.perFrame); k > 0; k--) {
      this.at = (this.at + 1) % L.length;
      const o = L[this.at], st = o[KEY];
      // new in the scene: not placed by a frame yet (its world matrix is still the one it was made with) — next time round
      if (!st) o[KEY] = { b: null, hidden: false };
      else st.b = ball(o);
    }
    for (const o of L) {
      const st = o[KEY];
      if (!st || (!st.b && !st.hidden)) continue;
      const b = st.b, hide = !!b && (b.x - cx) * fx + (b.y - cy) * fy + (b.z - cz) * fz - b.r > fogFar + FARCULL.margin - (st.hidden ? FARCULL.back : 0);
      if (hide === st.hidden) continue;
      st.hidden = hide;
      this.hidden += hide ? 1 : -1;
      o.traverse(c => (hide ? c.layers.disable(LAYER) : c.layers.enable(LAYER)));
    }
  }
}
