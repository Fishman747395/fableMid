// Everything is drawn once when it is made (client/first-sight.js):  node tools/first-sight-test.js
// On real three.js objects, with no video card: which things are let past the camera's cone in a frame, and that each
// is let past once, a few a frame, and put back.
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { FirstSight, FIRST } from '../client/first-sight.js';

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
const shape = kb => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array((kb * 1024) / 4), 3));
const thing = (kb, parent = scene) => parent.add(new THREE.Mesh(shape(kb), new THREE.MeshBasicMaterial())).children.at(-1);
const fs = new FirstSight(scene, camera);
// a frame: returns the things drawn in it wherever they stand
const frame = (now, kb) => {
  fs.before(now, kb);
  const forced = [...fs.forced];
  assert.ok(forced.every(o => o.frustumCulled === false), 'a thing to be drawn wherever it stands is still culled');
  fs.after();
  return forced;
};

{
  const a = thing(100), b = thing(100), c = thing(100);
  const first = frame(0, 150), second = frame(16, 150), third = frame(32, 150);
  assert.equal(first.length, 2, 'the frame\'s share of things is not kept (one more than fits is the last)');
  assert.equal(second.length, 1);
  assert.equal(third.length, 0, 'a thing is drawn past the cone twice');
  assert.deepEqual(new Set([...first, ...second]), new Set([a, b, c]));
  assert.ok([a, b, c].every(o => o.frustumCulled) && fs.waiting === 0, 'after its frame a thing is not culled by the cone again');
  console.log('  ok  each thing is drawn once wherever it stands, a few a frame, and is culled as before after it');
}
{
  // made later: found at the next look over the scene, not before
  const d = thing(10);
  assert.equal(frame(40, 1000).length, 0, 'the scene is looked over every frame');
  assert.deepEqual(frame(40 + FIRST.every, 1000), [d]);
  // a big thing is not cut and never waits for a frame it fits into: it goes, and ends its frame's share
  const big = thing(5000), after = [thing(1), thing(1)];
  const got = [...frame(1000, 100), ...frame(1016, 100)];
  assert.ok(got.includes(big) && after.every(o => got.includes(o)) && got.length === 3, 'a thing bigger than a frame\'s share never goes, or goes twice');
  console.log('  ok  new things are found a few times a second; a big one goes whatever the frame\'s share');
}
{
  // hidden, or off the camera's layer (past the haze: far-cull.js): not drawn, and not forgotten
  const group = new THREE.Group(), hidden = thing(10, group), far = thing(10), always = thing(10);
  scene.add(group);
  group.visible = false;
  far.layers.disable(0);
  always.frustumCulled = false; // (the sky, the rain: drawn every frame anyway)
  assert.equal(frame(2000, 1000).length, 0, 'a hidden thing, one off the camera\'s layer or one never culled is forced');
  group.visible = true;
  far.layers.enable(0);
  assert.deepEqual(new Set(frame(3000, 1000)), new Set([hidden, far]), 'a thing that was hidden is not drawn when it is shown');
  // found, then taken out of the scene before its frame: nothing is forced, and it is found again if it comes back
  const gone = thing(10);
  fs.before(4000, 0);
  scene.remove(gone);
  assert.equal(frame(4016, 1000).length, 0, 'a thing taken out of the scene is forced');
  scene.add(gone);
  assert.deepEqual(frame(5000, 1000), [gone], 'a thing that came back is not drawn');
  assert.ok(always.frustumCulled === false, 'a thing never culled was switched to culled');
  console.log('  ok  the hidden and the far wait for their turn; what left the scene is let be');
}
{
  // two things of one shape: the shape goes up once, the second thing costs next to nothing
  const g = shape(400), m = new THREE.MeshBasicMaterial();
  scene.add(new THREE.Mesh(g, m), new THREE.Mesh(g, m), new THREE.Mesh(g, m));
  assert.equal(frame(6000, 403).length, 3, 'a shape shared by three things is counted three times'); // (400 KB + 1 for each drawing)
  console.log('  ok  a shape shared by many things is counted once');
}
