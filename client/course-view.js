// The obstacle course by Город Надежды, drawn (shared/island-course.js W.course says where each box is): one mesh of
// grey boxes in a checker of metres, the look of a level still being built, so that a height is read at a glance
// (a square is LOOK.cell m). Fetched after the game has begun, only on a map that has a course (late-models.js).
import * as THREE from 'three';

// cell: m a square of the checker; light, dark: its two greys; line: the seam between squares; deep: m the floor's
// sides go down into the ground
export const LOOK = { cell: 1, light: '#bdbab4', dark: '#a3a09a', line: '#8d8a85', deep: 1.5 };

/** The checker of metres the prototype boxes wear (the course, the town: client/town-view.js), its squares two a repeat. */
export function checker() {
  const c = document.createElement('canvas'), n = 128;
  c.width = c.height = n;
  const x = c.getContext('2d');
  for (let i = 0; i < 4; i++) {
    x.fillStyle = (i + (i >> 1)) % 2 ? LOOK.dark : LOOK.light;
    x.fillRect((i % 2) * (n / 2), (i >> 1) * (n / 2), n / 2, n / 2);
  }
  x.strokeStyle = LOOK.line;
  x.lineWidth = 2;
  for (const p of [0, n / 2, n]) x.strokeRect(p, -4, 0, n + 8), x.strokeRect(-4, p, n + 8, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The course's boxes as one mesh (late-models.js puts it into the scene, its shader built). @param W  the map (W.course) */
export function courseMesh(W) {
  const C = W.course, pos = [], nor = [], uv = [], k = 1 / (2 * LOOK.cell);
  // a face: its four corners round (seen from outside), its normal; the picture by the metres of the world
  const face = (a, b, c, d, n, st) => {
    for (const p of [a, b, c, a, c, d]) pos.push(...p), nor.push(...n), uv.push(...st(p).map(v => v * k));
  };
  for (const p of C.parts) {
    const y0 = p.base !== undefined ? p.base : p.id === 'floor' ? C.y - LOOK.deep : C.y, y1 = p.top, { minX: x0, maxX: x1, minZ: z0, maxZ: z1 } = p;
    face([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], q => [q[0], q[2]]);
    if (p.base !== undefined) face([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], q => [q[0], q[2]]);
    face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], q => [q[0], q[1]]);
    face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], q => [q[0], q[1]]);
    face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], q => [q[2], q[1]]);
    face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], q => [q[2], q[1]]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: checker() }));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'course';
  return mesh;
}
