// The zone's kit on the page: the models of the first zone's dress and the ONE material they all wear
// (tools/blender/zone-kit.py makes them: assets/models/zone/kit.glb, assets/tex/zone-kit.*).
//   a model     a mesh of kit.glb (`<name>`, and `<name>-far` for what is seen from afar): no picture of its own. A
//               point says which picture it wears (its layer), how much it sways in the wind, whether it shines by
//               night (a window's pane); its colour is its tint
//   a picture   a layer of one texture of many layers (the pictures of the kit's nine wall and roof materials, the
//               props' trim sheets, the leaves, the flowers): a house of nine pictures is ONE thing of the scene,
//               and every thing of the kits is drawn by one shader
//   its own     a model with a picture of its own (Higgsfield's windmill, tent, arch, slab; the boulder and the
//               wrecked boat the lands' own things use): a material each, worded the same
//   by code     a plain shape made here with the kit (client/zone-shapes.js: a camp's canvas tents, a log, a
//               woodpile, a rowboat...): the same points as kit.glb's, the layers' material
// Three ways a thing of the kits is drawn, a material each, all built with the game (no shader is built later):
//   near    a thing near the camera, one of many of its kind (instanced): it thins out in dots over the last metres
//           of its reach, where its far look thickens in the very dots it leaves (as the trees: tree-shapes.js)
//   far     a square's far things as one shape: there from the band on, out to where the kits are drawn at all
//   flora   what grows round her feet (island-flora.js): each plant sinks into the ground as it nears its own reach
//           (no dots, nothing pops), and sways in the wind
// A house's plaster takes its own tint and its tiles another, both the thing's (kitTint): no two houses alike.
// Until the pictures have come a thing wears its pictures' mean colours.
import * as THREE from 'three';
import { codeShapes } from './zone-shapes.js';
import { KITS } from '../shared/config/kits.js';
import { stream, PRIO } from './stream-loader.js';

const FILE = 'assets/tex/zone-kit', MODELS = 'assets/models/zone';
/** The layers, in the order of their numbers (tools/blender/zone-kit.py LAYERS: a file packed for another list is not worn). */
export const LAYERS = ['flat', 'plaster', 'wood', 'stone', 'rock', 'brick', 'tiles', 'metal', 'vine', 'furniture', 'iron', 'trim', 'cloth', 'leaves', 'flowers', 'grass', 'bush', 'bush-red', 'mushrooms', 'pathrocks', 'rocks', 'straw', 'planks'];
const NL = LAYERS.length, PLASTER = LAYERS.indexOf('plaster'), TILES = LAYERS.indexOf('tiles');
// (the picture's own numbers) cut: how clear a point of a picture may be and still be drawn; pane: a window's light
// by night (as light is counted), lit: the share of the panes that are lit; sway: m a leaf's tip moves in the wind,
// its waves a second and a metre; gain: a picture's colours times this (the kit's pictures are painted light: under
// the game's sun they glare); roofs: a house's tiles are of one of these: terracotta, clay, brick, red-brown, rose,
// brown, slate, weathered (times the kit's tile, which is packed pale and nearly colourless: zone-kit.py TILE)
export const KIT = { cut: 0.5, aniso: 4, gain: 0.8, pane: [1.9, 1.25, 0.55], lit: 0.55, sway: 0.045, wind: [1.7, 0.9], roofs: [0xc98a72, 0xd49c7c, 0xb07464, 0xa87e6c, 0xc99a8c, 0x9c8672, 0x8a949c, 0xc4a68e] };
const DOT = 'fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) )'; // (a dot of the screen's own number: tree-shapes.js)
const f = v => (Number.isInteger(v) ? v.toFixed(1) : String(v));

/** What the materials are told every frame: the pictures, the night (0..1), the time (s). */
export const kitUniforms = {
  kitPic: { value: null }, kitOn: { value: 0 }, kitMean: { value: new Float32Array(NL * 3).fill(0.5) }, kitNight: { value: 0 }, kitTime: { value: 0 },
  kitRoof: { value: KIT.roofs.flatMap(hex => new THREE.Color(hex).toArray()) },
};

/**
 * A thing's two tints as one colour of its instance: its own tint (each of r, g, b a sixty-fourth) and, in what is
 * left of the red, which roof it has (0..7). The shader takes them apart again; so does bake() for a far shape.
 * @param {THREE.Color} c  into this @param {number} r @param {number} g @param {number} b  its tint @param {number} roof
 */
export function kitTint(c, r, g, b, roof = 0) {
  const q = v => Math.max(1, Math.min(120, Math.round(v * 64)));
  return c.setRGB((q(r) + (roof & 7) / 8 + 1 / 16) / 64, q(g) / 64, q(b) / 64);
}
/** What a point of a layer is multiplied by, of a thing's colour (kitTint): into `out` [r, g, b]. */
export function tintOf(color, layer, out) {
  const t = color.r * 64, r = Math.floor(t) / 64, roof = Math.floor((t - Math.floor(t)) * 8), R = kitUniforms.kitRoof.value;
  if (layer === PLASTER) (out[0] = r), (out[1] = color.g), (out[2] = color.b);
  else if (layer === TILES) (out[0] = R[roof * 3]), (out[1] = R[roof * 3 + 1]), (out[2] = R[roof * 3 + 2]);
  else out[0] = out[1] = out[2] = (r + color.g + color.b) / 3;
  return out;
}

// ---------------------------------------------------------------- the wording
const VERT_HEAD = `
attribute vec4 kit;
uniform float kitTime;
uniform vec3 kitRoof[8];
varying vec2 vKitUv;
varying vec3 vKit;
varying vec3 vKitAt;
varying float vKitGrain;
`;
// a thing's colour: its point's own tint times what its layer takes of the thing's (see kitTint)
const VERT_COLOR = `
#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor.rgb *= color.rgb;
#endif
#ifdef USE_INSTANCING_COLOR
	{
		float kitT = instanceColor.r * 64.0;
		vec3 kitOwn = vec3( floor( kitT ) / 64.0, instanceColor.g, instanceColor.b );
		vColor.rgb *= kit.x == ${f(PLASTER)} ? kitOwn : kit.x == ${f(TILES)} ? kitRoof[ int( fract( kitT ) * 8.0 ) ] : vec3( ( kitOwn.r + kitOwn.g + kitOwn.b ) / 3.0 );
	}
#endif
	vKitUv = uv;
	vKit = vec3( kit.x, kit.y / 255.0, kit.z / 255.0 );
	vKitGrain = kit.w;
`;
const FRAG_HEAD = `
uniform mediump sampler2DArray kitPic;
uniform float kitOn, kitNight;
uniform vec3 kitMean[${NL}];
uniform vec4 kitFade;
varying vec2 vKitUv;
varying vec3 vKit;
varying vec3 vKitAt;
varying float vKitGrain;
`;
// (a point that wears only its picture's grain: the picture over its own mean colour, the colour the point's own)
const FRAG_MAP = `
	{
		int kitLayer = int( vKit.x + 0.5 );
		vec4 kitTexel = kitOn > 0.5 ? texture( kitPic, vec3( vKitUv, float( kitLayer ) ) ) : vec4( kitMean[ kitLayer ], 1.0 );
		if ( kitTexel.a < ${f(KIT.cut)} ) discard;
		diffuseColor.rgb *= ( vKitGrain > 0.5 ? kitTexel.rgb / max( kitMean[ kitLayer ], vec3( 0.04 ) ) : kitTexel.rgb ) * ${f(KIT.gain)};
	}
`;
// a window's pane by night: some are lit (a pane's own number, by where it is), warm
const FRAG_GLOW = `
	if ( vKit.z > 0.5 && kitNight > 0.01 ) {
		vec3 kitCell = floor( vec3( vKitAt.x * 0.55, vKitAt.y * 0.4, vKitAt.z * 0.55 ) );
		float kitLit = step( ${f(1 - KIT.lit)}, fract( sin( dot( kitCell, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ) );
		totalEmissiveRadiance += vec3( ${KIT.pane.map(f).join(', ')} ) * kitLit * kitNight;
	}
`;
const FADE = {
  near: `\tfloat kitDot = ${DOT}, kitFar = length( vViewPosition );\n\tif ( kitDot < ( kitFar - kitFade.x ) * kitFade.y ) discard;`,
  far: `\tfloat kitDot = ${DOT}, kitFar = length( vViewPosition );\n\tif ( kitDot >= ( kitFar - kitFade.x ) * kitFade.y || kitDot >= ( kitFade.z - kitFar ) * kitFade.w ) discard;`,
  flora: '',
};
// a plant: it sways by its points' weights; it stands whole near the camera and sinks into the ground over the last
// part of its own reach (kitFade.x m, less for some: by a plant's own number, floraOwn), so the ground thins out
// with the distance and nothing pops
const FLORA_VERT = `
#ifdef USE_INSTANCING
	{
		vec3 kitRoot = ( modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
		float kitReach = kitFade.x * ( kitFade.y + ( 1.0 - kitFade.y ) * floraOwn );
		transformed *= 1.0 - smoothstep( kitReach * 0.72, kitReach, distance( kitRoot, cameraPosition ) );
		float kitWave = sin( kitTime * ${f(KIT.wind[0])} + kitRoot.x * ${f(KIT.wind[1])} + kitRoot.z * ${f(KIT.wind[1] * 0.7)} ) + 0.5 * sin( kitTime * ${f(KIT.wind[0] * 2.3)} + kitRoot.z * 1.9 );
		transformed.xz += vec2( 0.8, 0.6 ) * kitWave * ${f(KIT.sway)} * kit.y / 255.0 * ( 0.4 + transformed.y );
	}
#endif
`;
const after = (text, at, more) => {
  if (!text.includes(at)) throw new Error(`zone-kit: the shader has no ${at}`);
  return text.replace(at, `${at}\n${more}`);
};

/**
 * A material of the kits, worded.
 * @param {'near' | 'far' | 'flora'} how @param {{value: THREE.Vector4}} fade  near, far: x m where the band begins,
 *   y 1 / its length, z m where the far things end, w 1 / the length of that edge; flora: x m a plant's reach, y the
 *   share of it the shortest-lived plants have @param {THREE.Texture} [map]  a model's own picture (none: the layers)
 */
export function kitMaterial(how, fade, map) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: !map, side: THREE.DoubleSide, ...(map ? { map } : {}) });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, kitUniforms, { kitFade: fade });
    let v = sh.vertexShader, fr = sh.fragmentShader;
    if (!map) {
      v = after(v, '#include <common>', VERT_HEAD);
      v = v.replace('#include <color_vertex>', VERT_COLOR);
      v = after(v, '#include <worldpos_vertex>', '\tvKitAt = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\n#ifdef USE_INSTANCING\n\tvKitAt = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz;\n#endif');
      if (how === 'flora') v = after(v.replace('#include <common>', '#include <common>\nuniform vec4 kitFade;\nattribute float floraOwn;'), '#include <begin_vertex>', FLORA_VERT);
      fr = after(fr, '#include <common>', FRAG_HEAD);
      fr = fr.replace('#include <map_fragment>', FRAG_MAP);
      fr = after(fr, '#include <emissivemap_fragment>', FRAG_GLOW);
      // (a leaf is lit from above whichever way it faces: its normal is not turned to the camera)
      if (how === 'flora') fr = fr.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\tnormal = normalize( vNormal );');
    } else fr = after(fr, '#include <common>', 'uniform vec4 kitFade;');
    if (FADE[how]) fr = after(fr, '#include <clipping_planes_fragment>', FADE[how]);
    sh.vertexShader = v;
    sh.fragmentShader = fr;
  };
  mat.customProgramCacheKey = () => `zone-kit-${how}-${map ? 'own' : 'layers'}`;
  if (map) mat.alphaTest = 0; // (its picture is whole)
  return mat;
}

// ---------------------------------------------------------------- the pictures and the models
/**
 * The kit's pictures are of the start (stream-loader.js PRIO.first; its models are details): cut into one texture of
 * 24 MB, a few hundred ms of the frame's own thread and as much for the video card, which must not fall in play. The
 * island's page asks for them as it starts: they come while the map is built.
 */
export function askKitPics() {
  stream.json(FILE + '.json', PRIO.first).catch(() => {});
  for (const f of [FILE + '.jpg', FILE + '-a.png']) stream.image(f, PRIO.first).catch(() => {});
}
// the pictures: one file of squares, and what is see-through of them, cut into the layers of one texture
function pictures(info) {
  const load = url => stream.image(url, PRIO.first);
  return Promise.all([load(FILE + '.jpg'), load(FILE + '-a.png')]).then(([img, mask]) => {
    const S = info.size, cols = info.cols, cv = document.createElement('canvas');
    cv.width = img.width;
    cv.height = img.height;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const rgb = ctx.getImageData(0, 0, cv.width, cv.height).data;
    ctx.drawImage(mask, 0, 0);
    const a = ctx.getImageData(0, 0, cv.width, cv.height).data, data = new Uint8Array(S * S * 4 * NL);
    for (let l = 0; l < NL; l++) {
      const x0 = (l % cols) * S, y0 = Math.floor(l / cols) * S;
      for (let y = 0; y < S; y++) {
        const from = ((y0 + y) * cv.width + x0) * 4, to = (l * S * S + y * S) * 4;
        for (let x = 0; x < S * 4; x += 4) (data[to + x] = rgb[from + x]), (data[to + x + 1] = rgb[from + x + 1]), (data[to + x + 2] = rgb[from + x + 2]), (data[to + x + 3] = a[from + x]);
      }
    }
    const tex = new THREE.DataArrayTexture(data, S, S, NL);
    tex.format = THREE.RGBAFormat;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = KIT.aniso;
    tex.needsUpdate = true;
    // (sent to the video card on the start screen: worn only by the kit's things, which come in play, it would go up then)
    return stream.send(tex).then(() => {
      kitUniforms.kitPic.value = tex;
      kitUniforms.kitOn.value = 1;
    });
  });
}

// a code shape's arrays (zone-shapes.js) as a shape of the scene, as kit.glb's are
function geometryOf(a) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(a.normal, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(a.uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(a.color, 4, true));
  g.setAttribute('kit', new THREE.BufferAttribute(a.kit, 4));
  g.setIndex(new THREE.BufferAttribute(a.index, 1));
  g.computeBoundingSphere();
  return g;
}

/**
 * Asks for the kit, once for the page: its pictures and its models. Nobody waits for it.
 * @param {Record<string, string>} own  the models with a picture of their own: name → its file
 * @returns {{ready: Promise<void>, shapes: Map<string, {near: THREE.BufferGeometry, far: THREE.BufferGeometry | null, map: THREE.Texture | null}>, info: any, failed: boolean}}
 *   shapes: every model that has come (those of kit.glb all at once); ready: when all have come, or failed
 */
export function loadKit(own = {}) {
  const kit = { shapes: new Map(), info: null, failed: false, ready: /** @type {any} */ (null) };
  const fix = g => {
    // (the file's own attribute is named _kit; a point with none wears the plain layer)
    if (g.attributes._kit) (g.setAttribute('kit', g.attributes._kit), g.deleteAttribute('_kit'));
    return g;
  };
  const meta = typeof fetch === 'undefined' ? Promise.resolve(null) : stream.json(FILE + '.json', PRIO.first).catch(() => null);
  const layers = meta.then(info => {
    if (!info || info.layers.join() !== LAYERS.join()) return void (kit.failed = true);
    kit.info = info;
    kitUniforms.kitMean.value.set(info.mean.flat());
    return typeof document !== 'undefined' && document.createElement('canvas').getContext ? pictures(info).catch(() => {}) : undefined;
  });
  const models = stream.glb(`${MODELS}/kit.glb`, PRIO.near).then(g => {
    const all = new Map();
    g.scene.traverse(o => o.isMesh && all.set(o.name, fix(o.geometry)));
    for (const [name, near] of all) if (!name.endsWith('-far')) kit.shapes.set(name, { near, far: all.get(name + '-far') || null, map: null });
    for (const [name, S] of codeShapes(layer => LAYERS.indexOf(layer))) kit.shapes.set(name, { near: geometryOf(S.near), far: S.far && geometryOf(S.far), map: null });
    for (const [name, K] of Object.entries(KITS.things)) if (K.model && kit.shapes.has(K.model)) kit.shapes.set(name, kit.shapes.get(K.model)); // (a thing drawn with another's model: a road's fence)
  }, e => (console.warn('the kit\'s models did not load:', e && e.message), (kit.failed = true)));
  const others = Object.entries(own).map(([name, file]) => stream.glb(file, PRIO.land).then(g => {
    const near = /** @type {any} */ (g.scene.getObjectByName(name)), far = /** @type {any} */ (g.scene.getObjectByName(name + '-far'));
    if (!near || !far) throw new Error('no mesh of that name in it');
    kit.shapes.set(name, { near: near.geometry, far: far.geometry, map: near.material.map });
  }).catch(e => console.warn('a kit\'s model did not load:', name, e && e.message)));
  kit.ready = Promise.all([layers, models, ...others]).then(() => {});
  return kit;
}
