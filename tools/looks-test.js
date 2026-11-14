// The creatures' models (assets/models/mon) and the heroes' (assets/models/hero), checked without Blender:  node tools/looks-test.js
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
import { HERO } from '../shared/config/core.js';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'models', 'mon');
const HEROES = path.join(DIR, '..', 'hero');
// a hero's model (tools/hf/heroes.py): triangles, KB and paints at most (her body, and what she holds); the clips her
// view plays (client/views.js); how far over her height her horns, her hood or her antlers may stand, as a share
const HERO_LOOK = { tris: 10000, kb: 1400, paints: 2, clips: ['idle', 'walk', 'run', 'jump', 'attack'], over: 0.12 };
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

// The heroes: each a body on bones with the five clips the page plays, standing on 0, about as high as the Sim's hero.
// (A class of the game is checked to wear one of them where the page's loader reads it: tools/page-test.js.)
{
  const files = fs.existsSync(HEROES) ? fs.readdirSync(HEROES).filter(f => f.endsWith('.glb')).sort() : [];
  const L = HERO_LOOK;
  for (const f of files) {
    const name = `hero/${f}`, { json: g, kb } = glb(path.join(HEROES, f));
    const prims = g.meshes.flatMap(m => m.primitives);
    assert.ok(g.meshes.length === 1 && prims.length <= L.paints && g.materials.length <= L.paints, `${name}: ${g.meshes.length} meshes, ${prims.length} parts, ${g.materials.length} paints`);
    assert.ok(!(g.extensionsRequired || []).length, `${name}: a packing the page has no reader for`);
    assert.ok((g.skins || []).length === 1 && g.skins[0].joints.length >= 20, `${name}: no skeleton, or more than one`);
    const clips = (g.animations || []).map(a => a.name);
    assert.deepEqual([...clips].sort(), [...L.clips].sort(), `${name}: its clips are ${clips.join(', ')}`);
    for (const a of g.animations) {
      assert.ok(a.channels.every(c => g.skins[0].joints.includes(c.target.node)), `${name}: the clip ${a.name} moves something that is not a bone`);
      // (a bone a clip leaves out goes back to its rest in the page, whatever the clip meant it to hold: each sets them all)
      const turned = new Set(a.channels.filter(c => c.target.path === 'rotation').map(c => c.target.node));
      assert.equal(turned.size, g.skins[0].joints.length, `${name}: the clip ${a.name} turns ${turned.size} bones of ${g.skins[0].joints.length}`);
    }
    const t = prims.reduce((n, p) => n + g.accessors[p.indices].count / 3, 0);
    assert.ok(t <= L.tris, `${name}: ${t} triangles, ${L.tris} at most`);
    assert.ok(kb <= L.kb, `${name}: ${kb.toFixed(0)} KB, ${L.kb} at most`);
    assert.ok((g.images || []).length <= L.paints && g.images.every(i => i.mimeType === 'image/jpeg'), `${name}: its pictures`);
    // her size: the mesh is written as she stands at rest, in metres (her bones' node carries their own units, not hers)
    const ys = prims.map(p => g.accessors[p.attributes.POSITION]), lo = Math.min(...ys.map(a => a.min[1])), hi = Math.max(...ys.map(a => a.max[1]));
    assert.ok(Math.abs(lo) < 0.03, `${name}: its feet are at ${lo.toFixed(2)} m, not on 0`);
    assert.ok(hi > HERO.h * 0.93 && hi < HERO.h * (1 + L.over), `${name}: ${hi.toFixed(2)} m to its top, the hero is ${HERO.h} m`);
  }
  console.log(files.length ? `  ok  ${files.length} models of the heroes (${files.map(f => f.slice(0, -4)).join(', ')}): bones, the five clips, on 0, as high as the hero` : '  ok  no models of the heroes');
}
