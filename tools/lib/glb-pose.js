// A rigged model's pose read straight from its .glb, with no video card and no loader: where its joints are at a
// second of a clip. For the tests of a model's clips (tools/looks-test.js: is the arm where the Sim's blow lands?).
// Only what such a file holds is read: float accessors, clips sampled a key a frame (the nearest key is taken).
import fs from 'node:fs';
import './three.js';
const THREE = await import('three');

/** A .glb file: its JSON, its numbers, its weight. */
export function readGlb(file) {
  const data = fs.readFileSync(file);
  if (data.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file} is not a .glb`);
  const len = data.readUInt32LE(12), json = JSON.parse(data.toString('utf8', 20, 20 + len));
  const bin = data.subarray(20 + len + 8, 20 + len + 8 + data.readUInt32LE(20 + len));
  return { json, bin, kb: data.length / 1024 };
}

const SIZE = { SCALAR: 1, VEC3: 3, VEC4: 4 };
/** An accessor's floats. */
export function floats(g, i) {
  const a = g.json.accessors[i], v = g.json.bufferViews[a.bufferView], n = a.count * SIZE[a.type];
  if (a.componentType !== 5126) throw new Error('not floats');
  const at = (v.byteOffset || 0) + (a.byteOffset || 0), out = new Float32Array(n);
  for (let k = 0; k < n; k++) out[k] = g.bin.readFloatLE(at + k * 4);
  return out;
}

/**
 * Where every node is at a second of a clip, in the model's space: node's name → THREE.Vector3.
 * @param g  readGlb's @param {string} clip  the clip's name @param {number} t  s
 */
export function poseAt(g, clip, t) {
  const J = g.json, anim = J.animations.find(a => a.name === clip);
  if (!anim) throw new Error(`no clip ${clip}`);
  g.keys ||= new Map();
  const local = J.nodes.map(n => ({ t: n.translation || [0, 0, 0], r: n.rotation || [0, 0, 0, 1], s: n.scale || [1, 1, 1] }));
  for (const ch of anim.channels) {
    const sm = anim.samplers[ch.sampler], key = clip + ':' + ch.sampler;
    if (!g.keys.has(key)) g.keys.set(key, [floats(g, sm.input), floats(g, sm.output)]);
    const [times, vals] = g.keys.get(key), n = ch.target.path === 'rotation' ? 4 : 3;
    let i = 0;
    while (i + 1 < times.length && Math.abs(times[i + 1] - t) <= Math.abs(times[i] - t)) i++;
    const v = Array.from(vals.subarray(i * n, i * n + n));
    if (ch.target.path === 'rotation') local[ch.target.node].r = v;
    else if (ch.target.path === 'translation') local[ch.target.node].t = v;
    else if (ch.target.path === 'scale') local[ch.target.node].s = v;
  }
  const parent = new Map();
  J.nodes.forEach((n, i) => (n.children || []).forEach(c => parent.set(c, i)));
  const world = new Map(), of = i => {
    if (world.has(i)) return world.get(i);
    const L = local[i], m = new THREE.Matrix4().compose(new THREE.Vector3(...L.t), new THREE.Quaternion(...L.r), new THREE.Vector3(...L.s));
    if (parent.has(i)) m.premultiply(of(parent.get(i)));
    return world.set(i, m).get(i);
  };
  const out = {};
  J.nodes.forEach((n, i) => n.name && (out[n.name] = new THREE.Vector3().setFromMatrixPosition(of(i))));
  return out;
}

/**
 * The file's skeleton and clips as three.js's own things (no meshes, no pictures): for a test that plays a model's
 * clips with the page's very code (a mixer, weights, blends) and asks where a bone is.
 * @param g  readGlb's @returns {{root: any, clips: Record<string, any>, bone: (name: string) => any}}
 */
export function rigOf(g) {
  const J = g.json, made = J.nodes.map(n => {
    const o = new THREE.Bone();
    o.name = n.name || '';
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    return o;
  });
  J.nodes.forEach((n, i) => (n.children || []).forEach(c => made[i].add(made[c])));
  const root = new THREE.Group();
  for (const i of J.scenes[J.scene || 0].nodes) root.add(made[i]);
  const PATH = { rotation: ['quaternion', THREE.QuaternionKeyframeTrack], translation: ['position', THREE.VectorKeyframeTrack], scale: ['scale', THREE.VectorKeyframeTrack] };
  const clips = {};
  for (const a of J.animations || []) {
    const tracks = a.channels.map(ch => {
      const sm = a.samplers[ch.sampler], [word, Track] = PATH[ch.target.path];
      return new Track(`${J.nodes[ch.target.node].name}.${word}`, floats(g, sm.input), floats(g, sm.output));
    });
    clips[a.name] = new THREE.AnimationClip(a.name, -1, tracks);
  }
  return { root, clips, bone: name => root.getObjectByName(name) };
}
