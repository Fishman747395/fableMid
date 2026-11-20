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
// view plays (client/views.js) and those she may have besides (what she does now and then while she stands:
// client/hero-life.js); how far over her height her horns, her hood or her antlers may stand, as a share.
// `fine`: her detailed model's own numbers (assets/models/hero/fine/: client/hero-looks.js), the rest as above
const HERO_LOOK = { tris: 10000, kb: 1500, paints: 2, clips: ['idle', 'walk', 'run', 'jump', 'attack'], spare: ['idle2', 'idle3'], over: 0.12, fine: { tris: 31000, kb: 4500 } };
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
  const list = dir => (fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.glb')).sort() : []);
  const files = list(HEROES), fine = list(path.join(HEROES, 'fine')).map(f => 'fine/' + f);
  for (const f of fine) assert.ok(files.includes(f.slice(5)), `hero/${f}: a detailed model of a class with no model (the page falls back to it)`);
  let most = 0;
  for (const f of [...files, ...fine]) {
    const L = f.startsWith('fine/') ? { ...HERO_LOOK, ...HERO_LOOK.fine } : HERO_LOOK;
    const name = `hero/${f}`, { json: g, kb } = glb(path.join(HEROES, f));
    const prims = g.meshes.flatMap(m => m.primitives);
    assert.ok(g.meshes.length === 1 && prims.length <= L.paints && g.materials.length <= L.paints, `${name}: ${g.meshes.length} meshes, ${prims.length} parts, ${g.materials.length} paints`);
    assert.ok(!(g.extensionsRequired || []).length, `${name}: a packing the page has no reader for`);
    assert.ok((g.skins || []).length === 1 && g.skins[0].joints.length >= 20, `${name}: no skeleton, or more than one`);
    const clips = (g.animations || []).map(a => a.name);
    assert.deepEqual(clips.filter(c => !L.spare.includes(c)).sort(), [...L.clips].sort(), `${name}: its clips are ${clips.join(', ')}`);
    for (const a of g.animations) {
      assert.ok(a.channels.every(c => g.skins[0].joints.includes(c.target.node)), `${name}: the clip ${a.name} moves something that is not a bone`);
      // (a bone a clip leaves out goes back to its rest in the page, whatever the clip meant it to hold: each sets them all)
      const turned = new Set(a.channels.filter(c => c.target.path === 'rotation').map(c => c.target.node));
      assert.equal(turned.size, g.skins[0].joints.length, `${name}: the clip ${a.name} turns ${turned.size} bones of ${g.skins[0].joints.length}`);
    }
    const t = prims.reduce((n, p) => n + g.accessors[p.indices].count / 3, 0);
    assert.ok(t <= L.tris, `${name}: ${t} triangles, ${L.tris} at most`);
    assert.ok(kb <= L.kb, `${name}: ${kb.toFixed(0)} KB, ${L.kb} at most`);
    if (f.startsWith('fine/')) most = Math.max(most, t);
    assert.ok((g.images || []).length <= L.paints && g.images.every(i => i.mimeType === 'image/jpeg'), `${name}: its pictures`);
    // her size: the mesh is written as she stands at rest, in metres (her bones' node carries their own units, not hers)
    const ys = prims.map(p => g.accessors[p.attributes.POSITION]), lo = Math.min(...ys.map(a => a.min[1])), hi = Math.max(...ys.map(a => a.max[1]));
    assert.ok(Math.abs(lo) < 0.03, `${name}: its feet are at ${lo.toFixed(2)} m, not on 0`);
    assert.ok(hi > HERO.h * 0.93 && hi < HERO.h * (1 + L.over), `${name}: ${hi.toFixed(2)} m to its top, the hero is ${HERO.h} m`);
  }
  console.log(files.length ? `  ok  ${files.length} models of the heroes (${files.map(f => f.slice(0, -4)).join(', ')}): bones, the five clips, on 0, as high as the hero; detailed: ${fine.length ? fine.map(f => f.slice(5, -4)).join(', ') + `, ${most} triangles at most` : 'none yet'}` : '  ok  no models of the heroes');
}

// The landmarks (shared/config/landmarks.js; client/landmarks.js): each that is shown has its model, one piece with one
// paint and no picture, standing on 0 over its own middle, the size it has in the city; and it stands where it should:
// inside its city, a building over the map's houses of it (which it takes the drawing of), a statue on open ground.
{
  const { LANDMARKS, LANDMARK_SIZES, under } = await import('../shared/config/landmarks.js');
  const { WARSAW_MAP } = await import('../shared/world/warsaw-data.js');
  const MAPS = { warsaw: WARSAW_MAP }, MARKS = path.join(DIR, '..', 'landmark'), MARK = { tris: 8000, kb: 600 };
  // is a point (m) inside a house's outline (decimetres)?
  const inside = (r, x, y) => {
    let n = false;
    for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) {
      const ax = r[i] / 10, ay = r[i + 1] / 10, bx = r[k] / 10, by = r[k + 1] / 10;
      if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) n = !n;
    }
    return n;
  };
  const shown = Object.entries(LANDMARKS).filter(([, L]) => L.show), fitted = [...shown, ...Object.entries(LANDMARK_SIZES)];
  for (const [name, L] of fitted) {
    const file = path.join(MARKS, name + '.glb');
    assert.ok(fs.existsSync(file), `${name}: no model (the map's houses under a landmark that is shown are not drawn: it must be there)`);
    const { json: g, kb } = glb(file), prims = g.meshes.flatMap(m => m.primitives);
    assert.ok(g.meshes.length === 1 && prims.length === 1 && g.materials.length === 1 && !(g.images || []).length, `${name}: not one piece with one paint and no picture`);
    assert.ok(!g.skins && !g.animations && !(g.extensionsRequired || []).length && g.nodes.every(nd => !nd.scale && !nd.rotation && !nd.translation), `${name}: bones, clips, a packing, or a size not made its own`);
    assert.ok('COLOR_0' in prims[0].attributes, `${name}: no colours in its corners`);
    const pos = g.accessors[prims[0].attributes.POSITION], size = [0, 1, 2].map(i => pos.max[i] - pos.min[i]);
    assert.ok(g.accessors[prims[0].indices].count / 3 <= MARK.tris && kb <= MARK.kb, `${name}: too heavy`);
    assert.ok(Math.abs(pos.min[1]) < 0.01 && Math.abs(pos.max[0] + pos.min[0]) < 0.02 && Math.abs(pos.max[2] + pos.min[2]) < 0.02, `${name}: not on 0 over its own middle`);
    for (const [want, has, what] of [[L.w, size[0], 'wide'], [L.d, size[2], 'deep'], [L.h, size[1], 'high']])
      if (want) assert.ok(Math.abs(has / want - 1) < HIGH, `${name}: ${has.toFixed(1)} m ${what}, ${want} m in the city`);
  }
  for (const [name, L] of shown) {
    const D = MAPS[L.city];
    assert.ok(D && Math.abs(L.x) < D.half && Math.abs(L.y) < D.half, `${name}: it stands outside its city`);
    const houses = D.b.filter(b => under(L, b[3])), over = D.b.some(b => inside(b[3], L.x, L.y));
    if (L.clear) assert.ok(houses.length > 0, `${name}: no house of the map under it: it stands in the wrong place`); // (its middle may be its yard)
    else assert.ok(!over && !houses.length, `${name}: a statue stands inside a house`);
    // (what it clears is its own building: nothing higher than itself, nothing of another kind than the most of them)
    const kinds = houses.map(b => D.buildingKinds[D.bk[D.b.indexOf(b)]]);
    assert.ok(houses.every(b => b[0] / 10 <= L.h + L.up + 1) && new Set(kinds).size <= 1, `${name}: it clears houses that are not its own (${[...new Set(kinds)]})`);
  }
  for (const [name, L] of Object.entries(LANDMARKS)) if (!L.show) assert.ok(!MAPS[L.city].b.some(b => under(L, b[3])), `${name}: not shown, yet it clears houses`);
  console.log(`  ok  the landmarks: ${shown.map(([n]) => n).join(', ')} stand in their places, each its true size; fitted and not placed: ${Object.keys(LANDMARK_SIZES).join(', ')}`);
}

// The beasts of the farms' pens and pastures (client/island-animals.js; tools/blender/animals.py): every kind the map
// places (KITS.animals.kinds) is listed as drawn and has its model, a body on bones in one piece with one paint (one
// call to the video card a beast), its flat colours in its corners, the clips the page plays (and its walk), as long as
// KITS says, standing on 0 over its own middle, and light.
{
  await import('./lib/three.js');
  const { LOOK } = await import('../client/island-animals.js');
  const { KITS } = await import('../shared/config/kits.js');
  const BEAST = { tris: 2000, kb: 260, long: 0.02 };
  const kinds = Object.keys(KITS.animals.kinds);
  assert.deepEqual([...LOOK.have].sort(), [...kinds].sort(), 'a kind the map places is not drawn, or one drawn is not placed');
  const sizes = [];
  for (const kind of LOOK.have) {
    const name = `animal/${kind}`, file = path.join(DIR, '..', 'animal', kind + '.glb');
    assert.ok(fs.existsSync(file), `${name}: no model`);
    const { json: g, kb } = glb(file), prims = g.meshes.flatMap(m => m.primitives);
    assert.ok(g.meshes.length === 1 && prims.length === 1 && g.materials.length === 1 && !(g.images || []).length, `${name}: ${g.meshes.length} meshes, ${prims.length} parts, ${g.materials.length} paints, ${(g.images || []).length} pictures`);
    assert.ok('COLOR_0' in prims[0].attributes && !(g.extensionsRequired || []).length, `${name}: no colours in its corners, or a packing the page has no reader for`);
    assert.ok((g.skins || []).length === 1, `${name}: no skeleton, or more than one`);
    const clips = (g.animations || []).map(a => a.name);
    for (const [ours, tries] of Object.entries(LOOK.clips)) assert.ok(clips.some(c => tries.some(re => re.test(c))), `${name}: no clip the page plays as ${ours} among ${clips}`);
    assert.ok(clips.includes('walk'), `${name}: no walk`);
    for (const a of g.animations) assert.ok(a.channels.every(c => g.skins[0].joints.includes(c.target.node)), `${name}: the clip ${a.name} moves something that is not a bone`);
    const t = g.accessors[prims[0].indices].count / 3, pos = g.accessors[prims[0].attributes.POSITION], long = pos.max[2] - pos.min[2];
    assert.ok(t <= BEAST.tris && kb <= BEAST.kb, `${name}: ${t} triangles, ${kb.toFixed(0)} KB`);
    assert.ok(Math.abs(pos.min[1]) < 0.01, `${name}: its feet are at ${pos.min[1].toFixed(2)} m, not on 0`);
    assert.ok(Math.abs(long / KITS.animals.kinds[kind].size - 1) < BEAST.long, `${name}: ${long.toFixed(2)} m long, KITS says ${KITS.animals.kinds[kind].size}`);
    assert.ok(Math.abs(pos.max[0] + pos.min[0]) < 0.02 && Math.abs(pos.max[2] + pos.min[2]) < 0.02, `${name}: it does not stand over its own middle`);
    sizes.push(`${kind} ${t} tris ${kb.toFixed(0)} KB`);
  }
  console.log(`  ok  ${LOOK.have.length} beasts (${sizes.join(', ')}): bones, one paint, idle, graze and walk, on 0, as long as KITS says`);
}
