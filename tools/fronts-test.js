// The walls a house's entrances stand on, and the pictures they wear:  node tools/fronts-test.js
// client/real-city-walls.js on real three.js outlines (no video card), and assets/tex/tex.json as client/real-city-facade.js
// reads it: every kind of front has its entrance, and the sheet has room for all.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import { wallRuns } from '../client/real-city-walls.js';

// a house as the scene makes it (client/real-city-scene.js): an outline in the map's x, y → extruded, stood up, not indexed
const house = (pts, holes = []) => {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
  const g = new THREE.ExtrudeGeometry(s, { depth: 12, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g; // (an extruded outline has no index)
};
// the walls found: [start, length] of each, as the triangles tell; and the check that every point of a wall lies in its run
const OX = 300, OZ = -900, SHIFT = 11.1;
const runsOf = geo => {
  const pos = geo.attributes.position.array, nrm = geo.attributes.normal.array, out = wallRuns(pos, nrm, OX, OZ, SHIFT), seen = new Map();
  assert.equal(out.length, (pos.length / 3) * 2);
  for (let i = 0; i < pos.length / 3; i++) {
    const nx = nrm[i * 3], ny = nrm[i * 3 + 1], nz = nrm[i * 3 + 2];
    if (Math.abs(ny) > 0.5) {
      assert.ok(out[i * 2 + 1] < 0, 'a roof\'s point is given a wall');
      continue;
    }
    const l = Math.hypot(nx, nz), along = ((pos[i * 3] + OX) * -nz + (pos[i * 3 + 2] + OZ) * nx) / l + SHIFT, u = along - out[i * 2];
    assert.ok(u > -0.01 && u < out[i * 2 + 1] + 0.01, `a wall's point lies outside its run: ${u.toFixed(2)} of ${out[i * 2 + 1].toFixed(2)}`);
    seen.set(`${out[i * 2].toFixed(1)} ${out[i * 2 + 1].toFixed(1)} ${Math.round(Math.atan2(nx, nz) * 100)}`, out[i * 2 + 1]);
  }
  return [...seen.values()].map(v => +v.toFixed(2)).sort((a, b) => a - b);
};

{
  assert.deepEqual(runsOf(house([[0, 0], [30, 0], [30, 10], [0, 10]])), [10, 10, 30, 30]);
  console.log('  ok  a box has four walls, each as long as its side, and every point of a wall lies in its run');
}
{
  // (points in the middle of the long sides, as the map's outlines have — one of them where the outline starts)
  const runs = runsOf(house([[10, 0], [20, 0], [30, 0], [30, 10], [18, 10], [0, 10], [0, 0]]));
  assert.deepEqual(runs, [10, 10, 30, 30], 'a wall with a point in its middle is not one wall');
  console.log('  ok  edges that go on straight are one wall, round the outline\'s start too');
}
{
  const runs = runsOf(house([[0, 0], [40, 0], [40, 30], [0, 30]], [[[10, 10], [10, 20], [30, 20], [30, 10]]]));
  assert.deepEqual(runs, [10, 10, 20, 20, 30, 30, 40, 40]);
  console.log('  ok  a yard\'s walls are walls of their own');
}
{
  // a slanted house: the runs are counted along the wall itself
  const c = Math.cos(0.6), s = Math.sin(0.6), turn = p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
  assert.deepEqual(runsOf(house([[0, 0], [25, 0], [25, 8], [0, 8]].map(turn))), [8, 8, 25, 25]);
  console.log('  ok  a wall that runs askew is as long as it is');
}
{
  const info = JSON.parse(readFileSync(new URL('../assets/tex/tex.json', import.meta.url), 'utf8'));
  const src = readFileSync(new URL('../client/real-city-facade.js', import.meta.url), 'utf8');
  const kinds = JSON.parse(src.match(/FRONT_KINDS = (\[.*?\])/)[1].replace(/'/g, '"')), room = +src.match(/const FRONTS = (\d+)/)[1];
  assert.ok(info.fronts.length <= room, `the sheet has ${info.fronts.length} pictures, the shader room for ${room}`);
  assert.ok(info.fronts.length <= info.cols * info.rows);
  for (const f of info.fronts) {
    assert.ok(f.kind === 'entry' ? kinds.includes(f.of) && f.of !== 'shop' : kinds.includes(f.kind), `${f.name}: a kind the shader does not know`);
    assert.ok(f.mean.length === 3 && (f.wall || f.mean).length === 3 && f.box.length === 4);
    if (f.kind === 'entry' || f.kind === 'shop') assert.ok(f.bays === 1 && f.storeys === 1 && f.bay === 0, `${f.name}: a ground-storey picture is one cell, a storey wide`);
  }
  for (const k of kinds) if (k !== 'shop' && info.fronts.some(f => f.kind === k)) assert.ok(info.fronts.some(f => f.kind === 'entry' && f.of === k), `the ${k} fronts have no entrance`);
  console.log(`  ok  the sheet: ${info.fronts.length} pictures fit the shader, every kind of front has its entrance`);
}
console.log('fronts-test: all passed');
