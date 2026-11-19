// The shapes the trees are drawn with (trees.js), each made once: a trunk for each kind of tree, a cluster of leaves,
// the piece a far tree is made of (and the ball of the plain far trees); and what the forest's and the trees'
// materials have in common: how a thing thins out in dots by its distance, so that a far tree turns into a near one
// a dot at a time and nothing is ever swapped at once.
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
    // a flat square piece of a clump of leaves (`clump` below): as a card, but lit as a piece of a ball: the light
    // falls on it as on a round thing about the clump's middle, so a clump has a lit side and a dark one
    puff(m4, color) {
      const base = pos.length / 3, p = new THREE.Vector3(), n = new THREE.Vector3(), out = new THREE.Vector3(0, 1, 0).transformDirection(m4);
      for (const [x, z] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
        p.set(x * 1.1, 0, z * 1.1).applyMatrix4(m4);
        pos.push(p.x, p.y, p.z);
        n.copy(p).addScaledVector(out, 0.5).normalize();
        nor.push(n.x, n.y, n.z);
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
// It stands on a foot: over its lowest part it narrows from its radius at the ground (1, its wall: never wider) to
// FOOT[1] of that at FOOT[0] of its height, and `roots` ridges run from it down to the ground's edge of the radius.
const FOOT = [0.045, 0.84];
function trunk(stem, branches, tile, round, roots = 0) {
  const b = builder(), [fy, fr] = FOOT, up = stem[1];
  // (the foot's ring lies on the stem's own line)
  if (roots) stem = [stem[0], [fy, fr, up[2] * (fy / up[0]), up[3] * (fy / up[0])], ...stem.slice(1)];
  b.tube(stem.map(([y, r, ox, oz]) => [[ox, y, oz], [r, 0, 0], [0, 0, r], y * tile]), roots ? 6 : 5, round, WHITE);
  for (let k = 0; k < roots; k++) branches = [...branches, [fy * 0.9, (k + 0.3) * (TAU / roots) + (k % 2) * 0.5, 0.93, -fy * 1.1, 0.34]];
  for (const [y, az, out, up, thick] of branches) {
    const cs = Math.cos(az), sn = Math.sin(az), side = [-sn, 0, cs], at = thick * 0.9;
    // (its thickness is given across in radii and up in heights: a tree is some sixty radii tall)
    b.tube([[[at * cs, y, at * sn], side.map(v => v * thick), [0, thick / 50, 0], 0], [[cs * out, y + up, sn * out], side.map(v => v * thick * 0.27), [0, thick / 190, 0], 1.2]], 3, 1, WHITE);
  }
  return b.done(false);
}
/**
 * The trunks, by their name (trees.js LOOK). tile, round: the bark's picture is laid so many times up a trunk and
 * round it; skin: the same for a trunk of a bark picture of its own (a birch's marks are short, laid more often)
 */
export function trunkShapes(tile, round, skin = { tile, round }) {
  const BENT = [[0, 1, 0, 0], [0.5, 0.74, 0.45, 0.2], [1, 0.32, -0.3, 0.4]], TWO = [[0.6, 0.6, 9, 0.13, 0.3], [0.72, 3.5, 7.5, 0.11, 0.3]];
  // (limbs that fork from the trunk under the crown and go up into it, the lowest the stoutest: seen under the crown
  // and between its lobes)
  const LIMBS = [[0.27, 1.9, 12, 0.22, 0.56], [0.34, 4.6, 12, 0.22, 0.5], [0.43, 0.3, 11, 0.2, 0.42], [0.53, 3.2, 10, 0.18, 0.36], [0.64, 5.6, 8, 0.15, 0.3], [0.74, 2.4, 7, 0.12, 0.26]];
  const SLIM = [[0.33, 1.9, 9, 0.2, 0.42], [0.42, 5.2, 9, 0.18, 0.36], [0.52, 0.6, 9, 0.15, 0.32], [0.62, 3.5, 8, 0.13, 0.3], [0.74, 2.2, 7, 0.11, 0.26]];
  return {
    // it bends a little, and carries two bare branches high up (the forest's tree)
    bent: trunk(BENT, TWO, tile, round),
    // a birch: slender, a few limbs, in its own bark; and one deep in the forest: the forest's plain trunk in that bark
    birch: trunk(BENT, SLIM, skin.tile, skin.round, 3),
    pale: trunk(BENT, TWO, skin.tile, skin.round),
    // a lime (the summer forest's tree): the forest's bend, limbs into its crown, a foot with roots
    limbed: trunk(BENT, LIMBS, tile, round, 4),
    // stout, with heavy boughs into its crown
    oak: trunk([[0, 1, 0, 0], [0.42, 0.82, 0.3, -0.2], [0.75, 0.5, -0.2, 0.3], [1, 0.16, 0.2, 0.1]],
      [[0.25, 3.4, 13, 0.21, 0.66], [0.31, 0.4, 13, 0.24, 0.62], [0.39, 2.0, 12, 0.22, 0.54], [0.47, 5.0, 11, 0.22, 0.46], [0.58, 1.2, 9, 0.2, 0.38], [0.69, 4.0, 7, 0.16, 0.3]], tile, round, 5),
    // straight as a mast
    mast: trunk([[0, 1, 0, 0], [0.5, 0.7, 0, 0], [1, 0.14, 0, 0]], [], tile, round, 4),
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
 *   clump a ball of leaves: five pieces round its middle, each facing out and lit as a piece of a ball (`puff`).
 *         Its own +x is the way out of its tree's crown (trees.js turns it so; leafLook lights it by that): the
 *         piece that would face the crown's inside is left out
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
  const clump = builder(), out = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), twist = new THREE.Quaternion();
  // (the way a piece faces, how far it is turned about that, its size)
  for (const [x, y, z, turn, size] of [[1, 0.1, 0, 0.3, 0.84], [0.15, 1, 0.1, 1.1, 0.8], [-0.1, -1, 0.2, 2.3, 0.74], [0.2, 0.15, 1, 0.7, 0.8], [0.15, -0.1, -1, 1.9, 0.8]]) {
    out.set(x, y, z).normalize();
    q.setFromUnitVectors(Y, out).multiply(twist.setFromAxisAngle(Y, turn));
    clump.puff(m.compose(out.clone().multiplyScalar(0.42), q, new THREE.Vector3(size, size, size)), WHITE);
  }
  return { roof: roof(builder()).done(false), ball: ball.done(false), clump: clump.done(false) };
}
/** One flat piece (a patch of fallen leaves). */
export function cardShape() {
  const b = builder();
  b.card(new THREE.Matrix4(), WHITE);
  return b.done(false);
}
/**
 * What a far tree is made of: one flat piece, stood up and turned to the camera by its material (farLook). As a
 * crown it reaches 1 from its middle to its sides, up and down, its picture laid over it whole; as a stem (`stemAt`)
 * it is a strip from the ground (0) to the top (1), 1 to its sides at the ground and `top` at the top.
 */
export function farPiece(top) {
  const g = new THREE.BufferGeometry(), at = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap(([x, y]) => [x, y, 0]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(at.flatMap(() => [0, 1, 0]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(at.flatMap(([x, y]) => [0.5 + x * 0.5, 0.5 + y * 0.5]), 2));
  g.setAttribute('stemAt', new THREE.Float32BufferAttribute(at.flatMap(([x, y]) => [x * (y > 0 ? top : 1), y > 0 ? 1 : 0, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeBoundingSphere();
  return g;
}
/** What a plain far tree is made of (the lowest graphics): a ball of twenty flat faces, 1 from its middle (a stem is a thin tall one, a crown a wide one). */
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

// ---- thinning out in dots by the distance ----
// A far tree turns into a near one a dot at a time: over a band of some tens of metres the far tree first thickens
// in dots behind the near one (farLook: it is drawn as deep as its far side), then the near tree (its trunk, its
// leaves, the fallen leaves under it) thins out in dots before it (a dot of the screen has its own number, the same
// in every frame). So nothing is swapped at once, a tree at a time or a block at a time, and no shader is built on
// the way: these words are in the materials from the first frame, the distances are numbers given to them
// (`fade.value`: x m where a thing's part of the band begins, y 1 / its length, z m where all trees end, w 1 / the
// length of that edge; TreesView.setQuality).
const DOT = 'fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) )';
const after = (text, at, more) => {
  if (!text.includes(at)) throw new Error(`tree-shapes: the shader has no ${at}`);
  return text.replace(at, `${at}\n${more}`);
};
// (a material may be worded twice: what was asked of it before stays)
const words = (mat, name, word) => {
  const was = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    was.call(mat, sh, r);
    word(sh);
  };
  mat.customProgramCacheKey = () => name; // (three.js tells two worded shaders apart by this alone)
  return mat;
};
/**
 * A near thing (a trunk, a crown, the leaves on the ground): gone in dots over the band, further than it nothing of
 * it (and past the far edge, if its numbers give one: a bare tree's trunk, which is its whole look far and near).
 * With `eye` [from, to] it also thins out to nothing as it comes near the camera, from `to` m in front of it to
 * `from` (the camera goes through trunks, and one between it and her would hide her).
 * @param mat  the material @param fade  {value: Vector4} @param {string} name  of its shader (one a wording) @param {number[]} [eye]
 */
export function fadesFar(mat, fade, name, eye) {
  return words(mat, name, sh => {
    sh.uniforms.treeFade = fade;
    sh.fragmentShader = after(after(sh.fragmentShader, '#include <clipping_planes_pars_fragment>', 'uniform vec4 treeFade;'), '#include <clipping_planes_fragment>',
      `\tfloat treeDot = ${DOT}, treeFar = length( vViewPosition );\n\tif ( treeDot < ( treeFar - treeFade.x ) * treeFade.y || treeDot >= ( treeFade.z - treeFar ) * treeFade.w ) discard;` +
      (eye ? `\n\tif ( treeDot > ( vViewPosition.z - ${eye[0].toFixed(2)} ) / ${(eye[1] - eye[0]).toFixed(2)} ) discard;` : ''));
  });
}
// How a clump of leaves is lit as a part of its crown (GLSL; `n`: the clump's own way out at a point of it, `out`:
// the way out of the crown at the clump (its own +x), `up`; all in one space; r: x how much of the way out of the
// crown and y of the way up are added to the clump's own; z: how much darker a point that faces the crown's inside
// is; w: no point is lit from further under than this (the least of its way out's part up: leaves let the light
// through, a crown is not black under itself)). The near crown's and the far crown's picture word it the same.
const ROUND = `
vec3 leafRoundN( vec3 n, vec3 crownOut, vec3 up, vec4 r ) { vec3 m = normalize( n + crownOut * r.x + up * r.y ); return normalize( m + up * max( 0.0, r.w - dot( m, up ) ) ); }
float leafRoundShade( vec3 n, vec3 crownOut, vec4 r ) { return 1.0 - r.z * ( 0.5 - 0.5 * dot( n, crownOut ) ); }`;
// A flat piece of a clump seen from its edge is a streak across its crown: a dot of a piece that lies along the
// look (the sine of its angle to it under `graze`) is not drawn (GLSL; `view`: from the camera to the dot).
const edgeOn = (view, graze) => `\tif ( leafRound.x + leafRound.y > 0.0 && abs( dot( normalize( cross( dFdx( ${view} ), dFdy( ${view} ) ) ), normalize( ${view} ) ) ) < ${graze.toFixed(2)} ) discard;`;
/**
 * A crown's leaves near the camera: they thin out as `fadesFar`, and a kind whose crown is clumps (`round`: {value:
 * Vector4}, above; all noughts: flat pieces lit from above as they were) is lit round: every clump has a lit side,
 * and so has the crown as a whole; inside it is dark. Its pieces seen from their edge are left out (`graze`).
 */
export function leafLook(mat, fade, round, graze) {
  return words(fadesFar(mat, fade, 'tree-leaf'), 'tree-leaf', sh => {
    sh.uniforms.leafRound = round;
    const v = after(sh.vertexShader, '#include <common>', `uniform vec4 leafRound;${ROUND}`);
    sh.vertexShader = after(v, '#include <defaultnormal_vertex>', `#ifdef USE_INSTANCING_COLOR
	if ( leafRound.x + leafRound.y > 0.0 ) {
		vec3 clumpN = normalize( transformedNormal ), crownOut = normalize( normalMatrix * instanceMatrix[ 0 ].xyz );
		transformedNormal = leafRoundN( clumpN, crownOut, normalize( normalMatrix * vec3( 0.0, 1.0, 0.0 ) ), leafRound );
		vColor.xyz *= leafRoundShade( clumpN, crownOut, leafRound );
	}
#endif`);
    sh.fragmentShader = after(after(sh.fragmentShader, '#include <clipping_planes_pars_fragment>', 'uniform vec4 leafRound;'), '#include <clipping_planes_fragment>', edgeOn('vViewPosition', graze));
  });
}
/**
 * What a kind's far crowns' picture is drawn with (trees.js drawFar): the near crown's leaves with no light of the
 * scene's, a round kind's clumps shaded as `leafLook` shades them and lit a little from above and from the front
 * (lit: its darkest and lightest), its pieces seen from their edge left out: a far crown shows its clumps as the
 * near one does.
 */
export function bakedLeaf(mat, round, lit, graze) {
  return words(mat, 'tree-bake', sh => {
    sh.uniforms.leafRound = round;
    let v = after(sh.vertexShader, '#include <common>', `uniform vec4 leafRound;\nvarying vec3 vLeafView;${ROUND}`);
    v = after(v, '#include <project_vertex>', '\tvLeafView = mvPosition.xyz;');
    sh.vertexShader = after(v, '#include <color_vertex>', `#ifdef USE_INSTANCING_COLOR
	if ( leafRound.x + leafRound.y > 0.0 ) {
		vec3 clumpN = normalize( mat3( instanceMatrix ) * normal ), crownOut = normalize( instanceMatrix[ 0 ].xyz );
		float bakeLit = 0.5 + 0.5 * dot( leafRoundN( clumpN, crownOut, vec3( 0.0, 1.0, 0.0 ), leafRound ), normalize( vec3( 0.0, 0.8, 0.6 ) ) );
		vColor.xyz *= leafRoundShade( clumpN, crownOut, leafRound ) * mix( ${lit[0].toFixed(2)}, ${lit[1].toFixed(2)}, bakeLit );
	}
#endif`);
    // (the picture's camera looks level, every dot along the same way: the piece's own way out against that)
    sh.fragmentShader = after(after(sh.fragmentShader, '#include <clipping_planes_pars_fragment>', 'uniform vec4 leafRound;\nvarying vec3 vLeafView;'), '#include <clipping_planes_fragment>',
      `\tif ( leafRound.x + leafRound.y > 0.0 && abs( normalize( cross( dFdx( vLeafView ), dFdy( vLeafView ) ) ).z ) < ${graze.toFixed(2)} ) discard;`);
  });
}
/**
 * A far tree's material (its shape: farPiece): a crown and a stem, each one flat piece stood up and turned to the
 * camera, both in one call.
 *   a crown   the piece about its middle (the thing's place), as wide and as tall as the thing's sizes across and
 *             up (across less than nothing: its picture the other way round), lit from above as the near leaves are,
 *             and, by as much as its matrix says in its third column's y (0..1: a crown of clumps), as a ball: a far
 *             crown has the lit side and the dark one the near crown has;
 *             its picture is one of those laid in the material's picture, `cols` in a row and `rows` rows:
 *             which, is the thing's size along the look, counted from 1 along the rows
 *   a stem    a thing whose colour is given as less than nothing: a strip from its place up along its own way up,
 *             as long as its size up and as wide as its size across (narrower at the top), round as a trunk to the
 *             light, of that colour (taken as more than nothing) and with no picture. It takes no shadow (a shadow
 *             asked for by every dot of every far tree would be the dearest thing of the picture) and stands under
 *             its crown: of the sun's own light it takes the share `sun`, as a near trunk in its crown's shade
 * A crown is drawn where it stands but as deep as its far side: while its near tree is still there, all of that is
 * before it, so the far crown comes in behind the near one (seen only round it and through it) and the near one
 * then goes out in dots before it, leaf over leaf: where the two differ no dots stand against the sky.
 * It thickens in dots over the first part of the band, and thins out to nothing at the far edge.
 * ball: a round crown's way out at its edge to the sides and up and down, and towards the camera (the light on it).
 */
export function farLook(mat, fade, cols, rows, sun, ball = [1, 0.6, 0.5]) {
  return words(mat, 'tree-far', sh => {
    sh.uniforms.treeFade = fade;
    let v = after(sh.vertexShader, '#include <common>', 'attribute vec3 stemAt;\nvarying float vStem;');
    v = after(v, '#include <uv_vertex>', `#ifdef USE_MAP\n\tfloat farPic = floor( instanceMatrix[ 2 ].z - 0.5 );\n\tvMapUv = ( vMapUv + vec2( mod( farPic, ${cols.toFixed(1)} ), floor( ( farPic + 0.5 ) / ${cols.toFixed(1)} ) ) ) / vec2( ${cols.toFixed(1)}, ${rows.toFixed(1)} );\n#endif`);
    v = after(v, '#include <color_vertex>', '\tvStem = 0.0;\n#ifdef USE_INSTANCING_COLOR\n\tif ( instanceColor.r < 0.0 ) { vStem = 1.0; vColor.xyz = - instanceColor.xyz; }\n#endif');
    // (the piece's middle line first: a crown's middle, a point of a stem's own line; then aside from it, across
    // the look: a crown along the world's level, a stem across its own line)
    v = after(v, '#include <begin_vertex>', '\ttransformed = vStem > 0.5 ? vec3( 0.0, stemAt.y, 0.0 ) : vec3( 0.0 );');
    v = after(v, '#include <project_vertex>', `#ifdef USE_INSTANCING
	vec3 farEye = normalize( - mvPosition.xyz );
	if ( vStem > 0.5 ) {
		vec3 stemUp = normalize( ( modelViewMatrix * instanceMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
		vec3 stemSide = normalize( cross( stemUp, farEye ) );
		mvPosition.xyz += stemSide * stemAt.x * length( instanceMatrix[ 0 ].xyz );
		vNormal = normalize( stemSide * sign( stemAt.x ) * 0.85 + cross( stemSide, stemUp ) * 0.5 );
	} else {
		vec3 farUp = normalize( ( modelViewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
		vec3 farSide = normalize( cross( farUp, farEye ) );
		mvPosition.xyz += farSide * position.x * instanceMatrix[ 0 ].x + farUp * position.y * instanceMatrix[ 1 ].y;
		vNormal = normalize( farUp + instanceMatrix[ 2 ].y * ( farSide * position.x * sign( instanceMatrix[ 0 ].x ) * ${ball[0].toFixed(2)} + farUp * ( position.y * ${ball[1].toFixed(2)} - 0.25 ) + farEye * ${ball[2].toFixed(2)} ) );
	}
	gl_Position = projectionMatrix * mvPosition;
	if ( vStem < 0.5 ) {
		vec4 farBack = projectionMatrix * vec4( mvPosition.xyz - farEye * abs( instanceMatrix[ 0 ].x ), 1.0 );
		gl_Position.z = farBack.z / farBack.w * gl_Position.w;
	}
#endif`);
    sh.vertexShader = v;
    const f = after(after(sh.fragmentShader, '#include <clipping_planes_pars_fragment>', 'uniform vec4 treeFade;\nvarying float vStem;'), '#include <clipping_planes_fragment>',
      `\tfloat treeDot = ${DOT}, treeFar = length( vViewPosition );\n\tif ( treeDot >= ( treeFar - treeFade.x ) * treeFade.y || treeDot >= ( treeFade.z - treeFar ) * treeFade.w ) discard;`);
    sh.fragmentShader = after(after(f, '#include <map_fragment>', '\tif ( vStem > 0.5 ) diffuseColor = vec4( 1.0 );'),
      '#include <lights_fragment_end>', `\tif ( vStem > 0.5 ) reflectedLight.directDiffuse *= ${sun.toFixed(2)};`);
  });
}
