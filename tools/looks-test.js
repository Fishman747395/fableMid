// The creatures' models (assets/models/mon), checked without Blender:  node tools/looks-test.js
// The page draws a creature from plain shapes or from a model (client/monster-looks.js); the models are made
// elsewhere (Higgsfield, then tools/hf/build.py) and nothing but this test says that a file is fit for the game:
// one piece with one paint (one call to the video card a creature), within its look's triangles and size, standing
// on 0 and as high as its kind (SPECIES[kind].h): the reach of its blow and the bar over its head are the Sim's
// numbers, and the picture must agree with them.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPECIES } from '../shared/config/bestiary.js';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'models', 'mon');
// by look: triangles and KB a model at most; pictures it carries
const BUDGET = { low: { tris: 7000, kb: 600, pictures: 0 }, fine: { tris: 14000, kb: 1600, pictures: 1 } };
const HIGH = 0.02; // the share a model's height may differ from its kind's

/** The JSON part of a .glb file. */
function glb(file) {
  const data = fs.readFileSync(file);
  assert.equal(data.readUInt32LE(0), 0x46546c67, `${file} is not a .glb`);
  const len = data.readUInt32LE(12);
  assert.equal(data.readUInt32LE(16), 0x4e4f534a, `${file}: its first part is not JSON`);
  return { json: JSON.parse(data.toString('utf8', 20, 20 + len)), kb: data.length / 1024 };
}

if (!fs.existsSync(path.join(DIR, 'index.json'))) {
  console.log('  ok  no models yet: every creature is drawn from plain shapes');
} else {
  const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8'));
  let n = 0, tris = 0;
  for (const look of Object.keys(BUDGET)) {
    const B = BUDGET[look];
    for (const kind of index[look] || []) {
      const name = `${look}/${kind}`, { json: g, kb } = glb(path.join(DIR, look, kind + '.glb'));
      assert.ok(SPECIES[kind], `${name}: there is no such kind`);
      const prims = g.meshes.flatMap(m => m.primitives);
      assert.ok(g.meshes.length === 1 && prims.length === 1 && g.materials.length === 1, `${name}: ${g.meshes.length} meshes, ${prims.length} parts, ${g.materials.length} paints: one of each is one call to the video card`);
      assert.ok(!g.skins && !g.animations && !(g.extensionsRequired || []).length, `${name}: bones, clips or a packing the page has no reader for`);
      assert.ok(g.nodes.every(nd => !nd.scale && !nd.rotation && !nd.translation), `${name}: its size or place is not made its own`);
      const t = g.accessors[prims[0].indices].count / 3, pos = g.accessors[prims[0].attributes.POSITION];
      assert.ok(t <= B.tris, `${name}: ${t} triangles, ${B.tris} at most`);
      assert.ok(kb <= B.kb, `${name}: ${kb.toFixed(0)} KB, ${B.kb} at most`);
      assert.equal((g.images || []).length, B.pictures, `${name}: ${(g.images || []).length} pictures`);
      if (look === 'low') assert.ok('COLOR_0' in prims[0].attributes, `${name}: no colours in its corners (it would be white)`);
      const h = pos.max[1] - pos.min[1];
      assert.ok(Math.abs(pos.min[1]) < 0.01, `${name}: its feet are at ${pos.min[1].toFixed(2)} m, not on 0`);
      assert.ok(Math.abs(h / SPECIES[kind].h - 1) < HIGH, `${name}: ${h.toFixed(2)} m high, its kind is ${SPECIES[kind].h} m`);
      assert.ok(Math.abs(pos.max[0] + pos.min[0]) < 0.02 && Math.abs(pos.max[2] + pos.min[2]) < 0.02, `${name}: it does not stand over its own middle`);
      n++;
      tris += t;
    }
  }
  console.log(`  ok  ${n} models of the creatures: one piece and one paint each, ${Math.round(tris / Math.max(1, n))} triangles on average, each as high as its kind`);
}
