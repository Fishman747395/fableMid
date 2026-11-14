// The shapes the trees are drawn with (trees.js), each made once: a trunk for each kind of tree, a cluster of leaves,
// the ball far trees are made of; and what the forest's and the trees' materials have in common.
// A trunk is in its own measures: 1 is its radius at the ground across, 1 is its height up (a tree scales it by its
// own radius and height). No trunk is wider at the ground than 1: its wall in the Sim is that wide, and bark drawn
// outside the wall is bark a car drives into.
import * as THREE from 'three';

const TAU = Math.PI * 2;
export const WHITE = new THREE.Color(1, 1, 1);

// A shape built from tubes and flat pieces. A ring of a tube: its middle c, its two half-axes e1 and e2 (e1 × e2 looks
// back down the tube), v: where along the picture it is.
export function builder() {
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const self = {
    tube(rings, sides, round, color) {
      const base = pos.length / 3, l2 = e => e[0] * e[0] + e[1] * e[1] + e[2] * e[2];
      for (const [c, e1, e2, v] of rings)
        for (let k = 0; k <= sides; k++) {
          const a = (k / sides) * TAU, cs = Math.cos(a), sn = Math.sin(a), k1 = cs / l2(e1), k2 = sn / l2(e2);
          pos.push(c[0] + cs * e1[0] + sn * e2[0], c[1] + cs * e1[1] + sn * e2[1], c[2] + cs * e1[2] + sn * e2[2]);
          // (the way out of an ellipse: so that a ring squashed here is round again once its tree is scaled)
          const n = [k1 * e1[0] + k2 * e2[0], k1 * e1[1] + k2 * e2[1], k1 * e1[2] + k2 * e2[2]], d = Math.hypot(...n);
          nor.push(n[0] / d, n[1] / d, n[2] / d);
          uv.push((k / sides) * round, v);
          col.push(color.r, color.g, color.b);
        }
      for (let i = 0; i < rings.length - 1; i++)
        for (let k = 0; k < sides; k++) {
          const a = base + i * (sides + 1) + k, b = a + 1, c = a + sides + 1, d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
    },
    // a flat square piece, turned by the matrix, its picture laid over it whole: what is painted reaches about 1
    // from its middle (the picture's rim is clear), so the piece itself is a little wider
    card(m4, color) {
      const base = pos.length / 3, p = new THREE.Vector3();
      for (const [x, z] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
        p.set(x * 1.1, 0, z * 1.1).applyMatrix4(m4);
        pos.push(p.x, p.y, p.z);
        nor.push(0, 1, 0); // (lit as from above whichever way it is turned: leaves let the light through)
        uv.push(0.5 + x * 0.5, 0.5 + z * 0.5);
        col.push(color.r, color.g, color.b);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    },
    done(colored) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (colored) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      g.computeBoundingSphere();
      return g;
    },
  };
  return self;
}

// A trunk. stem: its rings up from the ground [share of the height, radius, x, z of its middle in radii]; branches:
// bare ones [share of the height it leaves the trunk at, the way it goes rad, how far out in radii, how much higher
// in heights, its thickness at the trunk in radii]; tile: the bark's picture is laid this many times up it, `round`
// times round it.
function trunk(stem, branches, tile, round) {
  const b = builder();
  b.tube(stem.map(([y, r, ox, oz]) => [[ox, y, oz], [r, 0, 0], [0, 0, r], y * tile]), 5, round, WHITE);
  for (const [y, az, out, up, thick] of branches) {
    const cs = Math.cos(az), sn = Math.sin(az), side = [-sn, 0, cs], at = thick * 0.9;
    // (its thickness is given across in radii and up in heights: a tree is some sixty radii tall)
    b.tube([[[at * cs, y, at * sn], side.map(v => v * thick), [0, thick / 50, 0], 0], [[cs * out, y + up, sn * out], side.map(v => v * thick * 0.27), [0, thick / 190, 0], 1.2]], 3, 1, WHITE);
  }
  return b.done(false);
}
/** The trunks, by their name (trees.js LOOK). */
export function trunkShapes(tile, round) {
  return {
    // it bends a little, and carries two bare branches high up (the forest's tree; a birch)
    bent: trunk([[0, 1, 0, 0], [0.5, 0.74, 0.45, 0.2], [1, 0.32, -0.3, 0.4]], [[0.6, 0.6, 9, 0.13, 0.3], [0.72, 3.5, 7.5, 0.11, 0.3]], tile, round),
    // stout, with heavy boughs into its crown
    oak: trunk([[0, 1, 0, 0], [0.42, 0.82, 0.3, -0.2], [0.75, 0.5, -0.2, 0.3], [1, 0.16, 0.2, 0.1]], [[0.42, 0.4, 11, 0.2, 0.42], [0.5, 2.5, 12, 0.17, 0.4], [0.58, 4.4, 9, 0.2, 0.34], [0.7, 1.4, 7, 0.14, 0.26]], tile, round),
    // straight as a mast
    mast: trunk([[0, 1, 0, 0], [0.5, 0.7, 0, 0], [1, 0.14, 0, 0]], [], tile, round),
    // a palm's: it sways aside and comes back under its crown, hardly thinner at the top
    palm: trunk([[0, 1, 0, 0], [0.3, 0.72, 1.6, 0.4], [0.65, 0.62, 1.8, 0.6], [1, 0.55, 0, 0]], [], tile, round),
    // bare: broken at the top, its branches all it has
    bare: trunk([[0, 1, 0, 0], [0.5, 0.72, 0.5, 0.2], [0.85, 0.42, -0.2, 0.5], [1, 0.1, 0.3, 0.9]],
      [[0.4, 0.3, 10, 0.16, 0.36], [0.52, 2.2, 12, 0.2, 0.36], [0.62, 4.1, 9, 0.17, 0.3], [0.72, 5.5, 8, 0.12, 0.26], [0.8, 1.2, 6, 0.12, 0.22]], tile, round),
  };
}
/**
 * The clusters of leaves, 1 from the middle to the edge, by their name (trees.js LOOK).
 *   roof  three flat pieces, one level and two aslant: a roof of leaves, looked at from under it (the forest), a
 *         pine's bough, a palm's fronds
 *   ball  the same and two more standing upright across each other: a tree that stands alone is looked at from its
 *         side, where a level piece is a line
 */
export function crownShapes() {
  const m = new THREE.Matrix4(), e = new THREE.Euler();
  const roof = b => {
    b.card(m.makeRotationFromEuler(e.set(0, 0, 0)), WHITE);
    b.card(m.makeRotationFromEuler(e.set(0.62, 0.4, 0)).setPosition(0.1, 0.22, 0), WHITE);
    b.card(m.makeRotationFromEuler(e.set(-0.2, 2.2, -0.62)).setPosition(-0.1, -0.2, 0.1), WHITE);
    return b;
  };
  const ball = roof(builder());
  // (a little smaller than the level ones, and a little higher: the crown is round, not a cross)
  ball.card(m.makeRotationFromEuler(e.set(Math.PI / 2 - 0.12, 0.5, 0)).scale(new THREE.Vector3(0.9, 0.9, 0.9)).setPosition(0, 0.1, 0), WHITE);
  ball.card(m.makeRotationFromEuler(e.set(Math.PI / 2 + 0.1, 2.1, 0)).scale(new THREE.Vector3(0.9, 0.9, 0.9)).setPosition(0, 0.05, 0), WHITE);
  return { roof: roof(builder()).done(false), ball: ball.done(false) };
}
/** One flat piece (a patch of fallen leaves). */
export function cardShape() {
  const b = builder();
  b.card(new THREE.Matrix4(), WHITE);
  return b.done(false);
}
/** What a far tree is made of: a ball of twenty flat faces, 1 from its middle (a stem is a thin tall one, a crown a wide one). */
export function farShape() {
  const g = new THREE.IcosahedronGeometry(1, 0);
  g.computeBoundingSphere();
  return g;
}

// What a thing is drawn with into the sun's shadow, changed a little (its shader's text; `name` keeps the changed
// shaders apart: three.js tells two of them by the text of the function alone).
export function shadowOf(name, change) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = sh => void (sh.vertexShader = change(sh.vertexShader));
  m.customProgramCacheKey = () => name;
  return m;
}
// A thing that thins out in dots to nothing as it comes near the camera, from `to` m in front of it to `from`.
export function thinsNearEye(mat, [from, to]) {
  mat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>\n\tif ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) > ( vViewPosition.z - ${from.toFixed(2)} ) / ${(to - from).toFixed(2)} ) discard;`);
  };
  mat.customProgramCacheKey = () => 'forest-thins';
  return mat;
}
