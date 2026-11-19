// The view from Город Надежды (client/vista.js: the painted looks' sun glare, far ranges, spire's sign; the far
// land's wood and the painted haze): `low` has none of it, the hour moves numbers only, the same on every page.
//   node tools/vista-test.js
import assert from 'node:assert/strict';
import './lib/page.js'; // (a page's words for the modules that ask for one as they load)

const THREE = await import('three');
const { LOOKS, skyWay } = await import('../client/look.js');
const { SunGlare, Beyond, Beacon, rangesOf } = await import('../client/vista.js');
const { islandHaze, HAZE, HAZE_PAINT } = await import('../client/island-haze.js');
const { Atmosphere } = await import('../client/atmosphere.js');

// `low` is the game as it was: no part of the view; every other look has all of them
{
  assert.equal(LOOKS.low.paint, null);
  for (const k of ['medium', 'high', 'ultra']) for (const part of ['sun', 'beyond', 'beacon', 'far']) assert.ok(LOOKS[k].paint[part], `the look ${k} has no ${part}`);
  // the haze: the game's own text for `low` (not a letter of the painted looks' in it), the painted looks' own numbers for the rest
  const chunks = () => ({ ...THREE.ShaderChunk });
  const plain = chunks(), again = chunks(), paint = chunks();
  islandHaze(plain);
  islandHaze(again, HAZE);
  islandHaze(paint, HAZE_PAINT);
  assert.equal(plain.fog_fragment, again.fog_fragment);
  assert.ok(!plain.fog_fragment.includes(HAZE_PAINT.lowFar.toFixed(1)) && paint.fog_fragment.includes(HAZE_PAINT.lowFar.toFixed(1)) && paint.fog_fragment !== plain.fog_fragment, 'the painted haze is not worded apart from the game\'s own');
  assert.ok(HAZE_PAINT.thin[0] > HAZE.thin[0] && HAZE_PAINT.lowFar > HAZE.low[1], 'the painted haze: a near range must keep more of its colours, a far foot melt higher');
  console.log('  ok  `low` has no part of the view and its haze is worded as it was; medium, high and ultra have the sun, the ranges, the sign, the wood');
}

// the far ranges: the same every time, none over the open sea of the south-west, the further the higher
{
  const B = LOOKS.high.paint.beyond, a = rangesOf(B), b = rangesOf(B), at = deg => Math.round(((deg % 360) / 360) * B.cols) % B.cols;
  assert.deepEqual(a.map(r => Array.from(r.tops)), b.map(r => Array.from(r.tops)));
  assert.equal(a.length, B.ranges.length);
  let last = 0;
  a.forEach((r, k) => {
    const [far, low, high] = B.ranges[k], most = Math.max(...r.tops);
    assert.equal(r.far, far);
    assert.ok(r.tops[at(B.middle)] >= low && most <= high && most > low, `the range ${k}: ${most.toFixed(0)} m at most, of ${low}..${high}`);
    assert.ok(r.tops[at(B.middle + 180)] === 0 && r.tops[at(225)] === 0, `the range ${k} stands over the open sea of the south-west`);
    assert.ok(most > last, 'a further range is not higher than the nearer: it would not be seen over it');
    last = most;
    // no cliff along a ridge: from a strip to the next it rises less than it is wide
    const wide = (far * 2 * Math.PI) / B.cols;
    for (let i = 0; i < B.cols; i++) assert.ok(Math.abs(r.tops[i] - r.tops[(i + 1) % B.cols]) < wide * 2.5, `the range ${k} has a cliff at strip ${i}`);
  });
  assert.ok(B.ranges[0][0] > 14142 + 3000 && B.ranges.every(r => r[0] > 21000 * B.keep), 'a range stands on the island, or nearer than the depth it is drawn at');
  const scene = new THREE.Scene(), ranges = new Beyond(scene, B);
  assert.ok(ranges.mesh.parent === scene && ranges.mesh.frustumCulled === false && ranges.mesh.material.depthWrite === false && ranges.mesh.material.fog === false);
  assert.ok(ranges.mesh.renderOrder > -1 && ranges.mesh.renderOrder < -0.5, 'the ranges are not drawn between the clouds and the island\'s far land');
  const tris = ranges.mesh.geometry.index.count / 3;
  assert.ok(tris > 1000 && tris < 8000, `${tris} triangles of ranges`);
  console.log(`  ok  ${a.length} ranges beyond the sea, ${tris} triangles in one draw call: the same every time, none to the south-west, each further one higher`);
}

// the sun's glare: by the hour, numbers only; none at night, the strongest under a low sun; the spire's sign beats
{
  const P = LOOKS.high.paint, scene = new THREE.Scene(), glare = new SunGlare(scene, P.sun), atmo = new Atmosphere('high');
  const at = hour => { const R = atmo.at(hour); glare.update(R, skyWay(LOOKS.high.cycle.way, hour), R.fog); return glare.u.uK.value; };
  const shader = glare.mesh.material.fragmentShader, noon = at(12), gold = at(19), dawn = at(7), night = at(0), dusk = at(20.3);
  assert.ok(night === 0 && dusk === 0, `the sun's glare at midnight ${night}, after sunset ${dusk}`);
  assert.ok(noon > 0 && gold > noon * 1.5 && dawn > noon * 1.5, `the glare: noon ${noon.toFixed(2)}, 19:00 ${gold.toFixed(2)}, 7:00 ${dawn.toFixed(2)}`);
  assert.ok(glare.mesh.material.fragmentShader === shader && glare.mesh.frustumCulled === false && glare.mesh.material.depthWrite === false, 'the glare\'s shader changed with the hour, or it is not always drawn');
  // (in a dungeon's dark, the forest's shade: the horizon of the frame is darker than the hour's: the glare goes with it)
  const R = atmo.at(12);
  glare.update(R, skyWay(LOOKS.high.cycle.way, 12), new THREE.Color(0, 0, 0));
  assert.equal(glare.u.uK.value, 0);
  const sign = new Beacon(scene, P.beacon, new THREE.Vector3(0, 2900, -7000));
  sign.update(0, 0);
  const day = sign.u.uK.value;
  sign.update(Math.PI / 2 / P.beacon.beat[0], 0);
  assert.ok(day > 0 && sign.u.uK.value < day && sign.mesh.frustumCulled === false && sign.mesh.position.y === 2900, 'the spire\'s sign does not beat, or is not at the crystal');
  assert.ok(scene.children.length === 2 && scene.children.every(o => o.isMesh), 'a thing of the view is more than one draw call');
  console.log(`  ok  the sun's glare: ${noon.toFixed(2)} at noon, ${gold.toFixed(2)} at 19:00, ${dawn.toFixed(2)} at 7:00, none at night or in the dark; the spire's sign beats; one draw call each`);
}

console.log('\nall 3 passed');
process.exit(0);
