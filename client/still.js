// Things that never move, drawn as a few: every mesh under `root` is baked where it stands and joined with the others of the same
// material (and the same shadows) in the same square of the map. A village was five meshes a house, a campfire ten — each one a
// draw call when in view and, in view or not, one more object for three.js to walk through three times a frame (matrices, the
// picture, the shadows). The squares keep the far ones cullable (client/far-cull.js, the camera's cone).
// No three.js imported here (the objects' own fields only; addStill is handed it): tools/still-test.js runs this file in Node
// against three.js's own maths.

// cell: m, the side of a square (the ground's chunks are as big: client/terrain.js)
export const STILL = { cell: 256 };

// a 4x4 world matrix (column-major, as three.js keeps it) -> what turns a normal: the cofactors of its 3x3 part (the inverse
// transpose times the determinant: right under any scale, and flipped with a mirror — as the triangles are below)
function normalMatrix(e) {
  const a = e[0], b = e[4], c = e[8], d = e[1], f = e[5], g = e[9], h = e[2], i = e[6], j = e[10];
  const n = [f * j - g * i, g * h - d * j, d * i - f * h, c * i - b * j, a * j - c * h, b * h - a * i, b * g - c * f, c * d - a * g, a * f - b * d];
  return { n, det: a * n[0] + b * n[1] + c * n[2] };
}

// root: an Object3D not in the scene, holding the meshes (in groups or not). Returns the joined pieces as plain arrays:
// [{material, castShadow, receiveShadow, position, normal, uv (or null: one of the parts had none), index}]
export function mergeStill(root, cell = STILL.cell) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse(o => {
    if (!o.isMesh) return;
    const e = o.matrixWorld.elements, key = `${o.material.uuid}|${+o.castShadow}${+o.receiveShadow}|${Math.floor(e[12] / cell)},${Math.floor(e[14] / cell)}`;
    let G = groups.get(key);
    if (!G) groups.set(key, (G = { material: o.material, castShadow: o.castShadow, receiveShadow: o.receiveShadow, parts: [], verts: 0, tris: 0, uv: true }));
    const A = o.geometry.attributes, n = A.position.count;
    G.parts.push(o);
    G.verts += n;
    G.tris += (o.geometry.index ? o.geometry.index.count : n) / 3;
    if (!A.uv) G.uv = false;
  });
  const out = [];
  for (const G of groups.values()) {
    const position = new Float32Array(G.verts * 3), normal = new Float32Array(G.verts * 3), uv = G.uv ? new Float32Array(G.verts * 2) : null;
    const index = new (G.verts > 65535 ? Uint32Array : Uint16Array)(G.tris * 3);
    let v0 = 0, i0 = 0;
    for (const o of G.parts) {
      const A = o.geometry.attributes, P = A.position.array, N = A.normal.array, n = A.position.count, e = o.matrixWorld.elements, { n: m, det } = normalMatrix(e);
      for (let k = 0; k < n; k++) {
        const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2], q = (v0 + k) * 3;
        position[q] = e[0] * x + e[4] * y + e[8] * z + e[12];
        position[q + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        position[q + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        const a = N[k * 3], b = N[k * 3 + 1], c = N[k * 3 + 2];
        const nx = m[0] * a + m[1] * b + m[2] * c, ny = m[3] * a + m[4] * b + m[5] * c, nz = m[6] * a + m[7] * b + m[8] * c;
        const l = (Math.hypot(nx, ny, nz) || 1) * Math.sign(det || 1);
        normal[q] = nx / l;
        normal[q + 1] = ny / l;
        normal[q + 2] = nz / l;
      }
      if (uv) uv.set(A.uv.array.subarray(0, n * 2), v0 * 2);
      // (a mirrored part — a negative scale — has its triangles turned over: wound the other way, they face out again)
      const I = o.geometry.index ? o.geometry.index.array : null, count = I ? I.length : n, flip = det < 0;
      for (let k = 0; k < count; k += 3) {
        const a = I ? I[k] : k, b = I ? I[k + 1] : k + 1, c = I ? I[k + 2] : k + 2;
        index[i0 + k] = v0 + a;
        index[i0 + k + 1] = v0 + (flip ? c : b);
        index[i0 + k + 2] = v0 + (flip ? b : c);
      }
      v0 += n;
      i0 += count;
    }
    out.push({ material: G.material, castShadow: G.castShadow, receiveShadow: G.receiveShadow, position, normal, uv, index });
  }
  return out;
}

// the joined pieces of `root` as meshes in the scene. T: three.js (handed in: this file is run in Node without the page's import map)
export function addStill(T, scene, root, cell = STILL.cell) {
  for (const b of mergeStill(root, cell)) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(b.position, 3));
    g.setAttribute('normal', new T.BufferAttribute(b.normal, 3));
    if (b.uv) g.setAttribute('uv', new T.BufferAttribute(b.uv, 2));
    g.setIndex(new T.BufferAttribute(b.index, 1));
    const m = new T.Mesh(g, b.material);
    m.castShadow = b.castShadow;
    m.receiveShadow = b.receiveShadow;
    m.matrixAutoUpdate = false; // (baked where it stands: its own matrix stays the identity)
    scene.add(m);
  }
}
