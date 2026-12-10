// The looks of the picture (client/look.js, client/atmosphere.js, client/night-lights.js):  node tools/look-test.js
// With no video card: that `low` is the game as it was (not a shader's text, not a light, not the day's hour is
// touched, nothing of the night is added), that every other look changes exactly the pieces of shader text it says
// it does, lights the day by its table of the hour and the night by its lamps, which look a browser gets, and the game
// built in a look on a renderer that draws nothing. How a look LOOKS is for the eyes: tools/headless/look-shots.mjs,
// tools/headless/daynight-shots.mjs.
import assert from 'node:assert/strict';
import { frames, runFrames } from './lib/page.js';

const THREE = await import('three');
const { LOOKS, LOOK_ORDER, LOOK_DEFAULT, chosenLook, clockAt, mountLooks, skyWay, nightAt } = await import('../client/look.js');
const { Atmosphere, lookShaders } = await import('../client/atmosphere.js');
const { DAY, hourOf, rainAt } = await import('../client/daynight.js');
const { DAYTIME } = await import('../shared/config/core.js');
const { hourAt } = await import('../shared/daytime.js');
const { lampsOf } = await import('../client/night-lights.js');
const { painted, paintWater, dressFigure, U } = await import('../client/paint.js');
const { cloudsOf } = await import('../client/clouds.js');
const { gloomSky, gloomRow, GLOOM_SKY } = await import('../client/gloom.js');
const { gloomAt } = await import('../shared/worldgen/cover.js');
const { MID } = await import('../shared/config/worldgen.js');
const { Grass } = await import('../client/grass.js');
const { W } = await import('./lib/creatures.js');

const NOON = (DAY * 3) / 24; // (client/game.js: the game's own second of the day)
const store = (kept = {}) => ({ getItem: k => kept[k] ?? null, setItem: (k, v) => void (kept[k] = v), kept });
// a stage's lamps as the day leaves them in a frame, and the same after a look's turn
const lamps = () => {
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffe9c4, 2.4), hemi = new THREE.HemisphereLight(0xdbeeff, 0x8a7f6a, 1.5), back = new THREE.DirectionalLight(0xc2d2ff, 1.2);
  scene.background = new THREE.Color(0x9cc3e6);
  scene.fog = new THREE.Fog(0x9cc3e6, 230, 880);
  scene.add(sun, sun.target, hemi);
  return { scene, sun, sky: { hemi, back, hour: 12, path: null, nightAt: null, update() {} }, renderer: { toneMappingExposure: 1.05 } };
};
const state = S => JSON.stringify([S.sun.intensity, S.sun.color, S.sky.hemi.intensity, S.sky.hemi.color, S.sky.hemi.groundColor, S.sky.back.intensity, S.scene.background, S.scene.fog.color, S.renderer.toneMappingExposure, S.scene.children.length, S.scene.environment, S.sun.shadow.camera.right, String(S.sky.path), String(S.sky.nightAt)]);

{
  assert.deepEqual(LOOK_ORDER, ['low', 'medium', 'high', 'ultra']);
  assert.equal(LOOK_DEFAULT, 'low');
  assert.deepEqual(Object.keys(LOOKS), LOOK_ORDER);
  const L = LOOKS.low;
  assert.ok(!L.light && !L.grade && !L.air && !L.sky && !L.shine && !L.cycle && !L.lights, 'the look «low» has a part: it is not the game as it was');
  // the shaders' text: three.js's own, to the letter
  const was = { ...THREE.ShaderChunk }, at = new Atmosphere('low');
  assert.deepEqual({ ...THREE.ShaderChunk }, was, 'the look «low» changed the shaders\' text');
  assert.equal(at.clock(NOON), NOON, 'the look «low» moved the day\'s clock');
  // the lamps, the sky, the fog, the shadows' box: as the day left them
  const S = lamps(), before = state(S);
  at.box(S.sun);
  at.stage(S, S.sky);
  at.update();
  const car = new THREE.MeshStandardMaterial({ name: 'paint', roughness: 0.35 });
  at.dress(new Map([['sedan', { scene: new THREE.Mesh(new THREE.BoxGeometry(), car) }]]));
  assert.equal(state(S), before, 'the look «low» touched the stage');
  assert.ok(car.envMap === null && car.roughness === 0.35, 'the look «low» touched a car\'s paint');
  console.log('  ok  «low» is the game as it was: the shaders\' text, the day\'s hour (it stands at noon), the lamps, the sky, the fog, the shadows\' box and the cars\' paint are not touched, and it has no lights of the night');
}

{
  // every other look: exactly the pieces it says, each once, and a three.js worded otherwise is not let through silently
  // (a painted look also softens the light: the sun wrapped round a thing, the sky's light in its shadows)
  const BASE = ['fog_fragment', 'fog_pars_fragment', 'fog_pars_vertex', 'fog_vertex', 'tonemapping_pars_fragment'];
  // (and the weather's clouds' shadows: client/weather.js, tools/weather-test.js)
  const PAINTED = ['lights_fragment_begin', 'lights_lambert_pars_fragment', 'lights_pars_begin', 'lights_phong_pars_fragment', 'lights_physical_pars_fragment'];
  for (const k of LOOK_ORDER.slice(1)) {
    const chunks = { ...THREE.ShaderChunk }, CHANGED = [...BASE, ...(LOOKS[k].paint ? PAINTED : [])].sort();
    lookShaders(LOOKS[k], chunks);
    const diff = Object.keys(chunks).filter(n => chunks[n] !== THREE.ShaderChunk[n]).sort();
    assert.deepEqual(diff, CHANGED, `the look «${k}» changed other pieces of shader text than it says: ${diff}`);
    for (const n of CHANGED) assert.ok(!/NaN|undefined|Infinity/.test(chunks[n]), `the look «${k}» wrote what is no number into «${n}»`);
    assert.ok(chunks.fog_fragment.includes('vLookUp') && chunks.fog_vertex.includes('vLookUp') && chunks.fog_pars_vertex.includes('vLookUp') && chunks.fog_pars_fragment.includes('vLookUp'), 'the haze\'s height is not carried from the vertex to the pixel');
    assert.throws(() => lookShaders(LOOKS[k], chunks), /r160/, 'the same text changed twice: a three.js worded otherwise would lose the look unseen');
  }
  console.log(`  ok  ${LOOK_ORDER.slice(1).join(', ')}: the colours and the haze (and, painted, the soft light) are written into ${BASE.length} (${BASE.length + PAINTED.length}) pieces of three.js's shader text, once, and nowhere else`);
}

{
  // the day going round: its table in order over the whole day, the day as it stood at 15.3 h, the sun up from rise
  // to set and its light never under `low`, the city's lights by night, and no hour of the day's clock rains
  for (const k of LOOK_ORDER.slice(1)) {
    const C = LOOKS[k].cycle, K = C.keys;
    assert.ok(C && LOOKS[k].lights, `the look «${k}»: its day does not go round, or its night has no lights`);
    assert.ok(K[0].h === 0 && K.at(-1).h === 24 && K.every((r, i) => i === 0 || r.h > K[i - 1].h), `the look «${k}»: its table is not the day in order`);
    for (const n of ['fog', 'zenith', 'sun', 'skyC']) assert.equal(K[0][n], K.at(-1)[n], `the look «${k}»: midnight is two colours of ${n}`);
    assert.ok(K.every(r => r.sunI >= 0 && r.sky > 0 && r.exp > 0 && r.glass >= 0 && r.glass <= 2), `the look «${k}»: a row of its table is no light`);
    // (the painted look: the night deep blue, not black; the shade a colour, never grey)
    const blue = c => (c & 0xff) > ((c >> 16) & 0xff) * 1.3 && (c & 0xff) > 0x40, grey = c => Math.max(c >> 16, (c >> 8) & 0xff, c & 0xff) - Math.min(c >> 16, (c >> 8) & 0xff, c & 0xff) < 0x18;
    const night = K.find(r => r.h === 0);
    assert.ok(blue(night.fog) && blue(night.zenith) && blue(night.skyC), `the look «${k}»: its night is not deep blue`);
    assert.ok(K.every(r => !grey(r.skyC) && !grey(r.fog)), `the look «${k}»: a shade or a haze of its day is grey`);
    // the light changes the way its shadows fall only where it is all but out (the sun going under, the moon coming)
    const strength = h => { let i = 0; while (K[i + 1].h <= h) i++; return K[i].sunI + ((K[i + 1].sunI - K[i].sunI) * (h - K[i].h)) / (K[i + 1].h - K[i].h); };
    for (let h = 0; h < 24; h += 0.01) {
      const w = skyWay(C.way, h), up = h > C.way.rise && h < C.way.set;
      assert.equal(w.sun[1] > 0, up, `the look «${k}»: at ${h.toFixed(2)} h the sun is ${w.sun[1] > 0 ? 'up' : 'down'}`);
      assert.ok(w.light[1] >= Math.sin(C.way.low) - 1e-9, `the look «${k}»: at ${h.toFixed(2)} h the light comes from under ${C.way.low} rad`);
      const next = skyWay(C.way, h + 0.01).light, turn = Math.acos(Math.min(1, w.light[0] * next[0] + w.light[1] * next[1] + w.light[2] * next[2]));
      assert.ok(turn < 0.05 || strength(h) < 0.05, `the look «${k}»: at ${h.toFixed(2)} h the light jumps ${turn.toFixed(2)} rad at a strength of ${strength(h).toFixed(2)}`);
      assert.equal(rainAt(clockAt(h, DAY)), 0, `the look «${k}»: it rains at ${h.toFixed(2)} h`);
    }
    assert.ok(nightAt(C.night, 12) === 0 && nightAt(C.night, 0) === 1 && nightAt(C.night, 23) === 1 && nightAt(C.night, 16) === 0, `the look «${k}»: the city's lights are on by day or out at night`);
    assert.ok(Math.abs(hourOf(clockAt(DAYTIME.start, DAY)) - DAYTIME.start) < 1e-9);
  }
  assert.equal(clockAt(12, DAY), NOON, 'noon is not the game\'s own second of the day');
  console.log('  ok  medium, high, ultra: the day goes round by a table of the whole day (a deep blue night, no grey shade), the sun up from rise to set, the light turning only where it is out, the lights by night, never rain');
}

{
  // which look a browser gets: none chosen — low; its choice; the address's word over it; a word that is no look — low
  assert.equal(chosenLook('', store()), 'low');
  assert.equal(chosenLook('', store({ 'gtamidfable.look': 'high' })), 'high');
  assert.equal(chosenLook('?look=ultra', store({ 'gtamidfable.look': 'high' })), 'ultra');
  assert.equal(chosenLook('?look=best', store({ 'gtamidfable.look': 'toString' })), 'low');
  assert.equal(chosenLook('?online', store({ 'gtamidfable.look': 'constructor' })), 'low');
  // a browser that chose none gets the look of its graphics preset: the painted one for a real card, `low` for a weak one; her choice stays hers
  assert.deepEqual(['low', 'mid', 'high', 'ultra'].map(g => chosenLook('', store(), g)), ['low', 'medium', 'high', 'ultra']);
  assert.equal(chosenLook('', store({ 'gtamidfable.look': 'low' }), 'high'), 'low', 'a strong card took away the look she chose');
  assert.equal(chosenLook('?look=low', store(), 'mid'), 'low');
  assert.equal(chosenLook('', store(), 'toString'), 'low');
  // the row on the start screen: a click keeps the choice and loads the page anew; a click on the look it has does nothing
  const kept = store(), buttons = LOOK_ORDER.map(k => ({ dataset: { k }, onclick: null })), went = [];
  const el = { innerHTML: '', onclick: null, querySelectorAll: () => buttons };
  const real = globalThis.location;
  globalThis.location = /** @type {any} */ ({ href: 'http://localhost:8092/?online&look=ultra', search: '?online&look=ultra', replace: u => went.push(u) });
  mountLooks(el, 'medium', kept);
  for (const k of LOOK_ORDER) assert.ok(el.innerHTML.includes(`data-k="${k}"`) && el.innerHTML.includes(LOOKS[k].name), `the look «${k}» is not in the row`);
  buttons[1].onclick({ stopPropagation() {} });
  assert.ok(went.length === 0 && !kept.kept['gtamidfable.look'], 'a click on the look the page has reloaded it');
  buttons[2].onclick({ stopPropagation() {} });
  globalThis.location = real;
  assert.deepEqual([kept.kept['gtamidfable.look'], went], ['high', ['http://localhost:8092/?online=']], 'a chosen look is not kept, or the page is not loaded anew without the address\'s own look');
  console.log('  ok  a browser that has not chosen gets «low»; a choice is kept and loads the page anew; a word that is no look is «low»');
}

{
  // a look lights the stage by its table of the hour, every frame from the table (not piling up), and leads the sun
  const real = { ...THREE.ShaderChunk };
  const at = new Atmosphere('medium'), L = LOOKS.medium, S = lamps();
  at.box(S.sun);
  at.stage(S, S.sky);
  assert.ok(typeof S.sky.path === 'function' && typeof S.sky.nightAt === 'function', 'the look does not lead the sun its way');
  for (const h of [12, 19.3, 0]) {
    S.sky.hour = h;
    for (let i = 0; i < 3; i++) {
      S.sun.intensity = 2.4;
      S.sky.hemi.intensity = 1.5;
      S.sky.back.intensity = 1.2;
      S.scene.background.setHex(0x9cc3e6);
      at.update();
    }
    const R = at.at(h), w = skyWay(L.cycle.way, h).light, p = S.sky.path(h);
    assert.ok(Math.abs(S.sun.intensity - R.sunI) < 1e-9 && Math.abs(S.sky.hemi.intensity - R.sky) < 1e-9 && S.scene.fog.color.equals(R.fog) && S.scene.background.equals(R.fog), `at ${h} h the light is not the table's`);
    assert.ok(Math.abs(S.renderer.toneMappingExposure - L.light.exposure * R.exp) < 1e-9, `at ${h} h the exposure is not the table's`);
    assert.ok(Math.abs(Math.hypot(...p) - L.cycle.way.dist) < 1e-6 && p.every((v, i) => Math.abs(v / L.cycle.way.dist - w[i]) < 1e-9), `at ${h} h the sun does not stand on its way`);
  }
  const noon = at.at(12).sunI, dusk = at.at(19.3).sunI, night = at.at(0).sunI;
  assert.ok(noon > dusk && dusk > night && at.at(0).exp > at.at(12).exp, 'the light does not go down to the night');
  assert.equal(S.sun.shadow.camera.right - S.sun.shadow.camera.left, L.light.shadowBox);
  assert.ok(S.scene.children.some(o => o.isMesh && o.material.uniforms.uZenith && o.frustumCulled === false), 'the look\'s sky is not on the stage');
  assert.ok(!at.mirror && !S.scene.environment, 'a renderer that draws nothing made a mirror');
  Object.assign(THREE.ShaderChunk, real); // (the game below is built in a look of its own)
  console.log(`  ok  a look lights the stage by its table each frame (the sun ${noon.toFixed(2)} at noon, ${dusk.toFixed(2)} at 19.3 h, the moon ${night.toFixed(2)}), leads the sun its way, puts its sky on the stage, widens the shadows' box`);
}

{
  // the street lamps of the city she plays in: along its streets, the same every time, over the street's ground
  const A = LOOKS.high.lights.lamps, a = lampsOf(W, A), b = lampsOf(W, A);
  assert.ok(a.n > 2000 && a.heads.length === a.n * 3 && a.pools.length === a.n * 16, `${a.n} lamps in ${W.home.city.name}`);
  assert.deepEqual([a.heads, a.pools], [b.heads, b.pools], 'the lamps are not the same from the same map');
  let off = 0;
  for (let i = 0; i < a.n; i++) {
    const x = a.heads[i * 3], y = a.heads[i * 3 + 1], z = a.heads[i * 3 + 2], p = a.pools.subarray(i * 16, i * 16 + 16);
    // (its pool on the ground, or on a bridge's deck over it; the head `high` over its pool's middle, a few metres off)
    const floor = p[13] - 0.06, ground = W.groundAt(p[12], p[14]);
    if (!(Math.abs(floor - ground) < 0.01 || floor > ground + 1) || Math.min(Math.abs(y - floor - A.high), Math.abs(y - floor - A.walk.high)) > 1.5) off++;
    assert.ok(W.realCityAt(x, z) && W.realCityAt(x, z).id === W.home.city.id, 'a lamp stands out of the city');
  }
  assert.ok(off < a.n * 0.02, `${off} of ${a.n} lamps stand neither over the ground nor on a deck`);
  console.log(`  ok  ${a.n} lamps along the streets and the footways of ${W.home.city.name} (every ${A.every} and ${A.walk.every} m), the same from the same map, each over its ground`);
}

{
  // the sky by the land (client/gloom.js): heavier and darker towards МИД, and never less to see
  const real = { ...THREE.ShaderChunk }, lumOf = c => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
  assert.equal(gloomSky(new Atmosphere('low'), lamps().scene, ''), null, 'the look «low» has a sky by the land');
  const at = new Atmosphere('high'), S = lamps(), sky = gloomSky(at, S.scene, ''), far = S.scene.fog.far;
  assert.ok(sky && at.tint === sky && at.gloom === sky);
  const plain = JSON.stringify(at.at(12));
  const shore = [MID[0], MID[1] + 7000], lands = [7000, 5000, 3000, 2000, 1000, 400, 0].map(r => [MID[0], MID[1] + r]);
  assert.ok(gloomAt(...shore) === 0 && gloomAt(MID[0], MID[1]) === 1, 'the gradient is not 0 on the shore and 1 at МИД');
  sky.update(...shore, 1);
  assert.equal(JSON.stringify(at.at(12)), plain, 'the shore\'s sky is not the hour\'s own');
  assert.equal(S.scene.fog.far, far, 'the shore\'s haze is nearer');
  // from the shore to МИД at noon: the horizon and the zenith darker with every land, the clouds over more of the sky;
  // the light on the land (the sun's and the sky's, through the exposure) stays over a share of the shore's
  const seen = R => (R.sunI * lumOf(R.sun) + R.sky * lumOf(R.skyC)) * R.exp, u = { uGloom: { value: new THREE.Vector2() } };
  let was = null, shoreFog = 0;
  const said = [];
  for (const [x, z] of lands) {
    S.scene.fog.far = far;
    sky.update(x, z, 1000); // (long after she came)
    const R = at.at(12), now = { fog: lumOf(R.fog), top: lumOf(R.zenith), light: seen(R), far: S.scene.fog.far };
    sky.dress(u, null);
    now.cover = u.uGloom.value.x;
    if (was) assert.ok(now.fog <= was.fog && now.top <= was.top && now.cover >= was.cover && now.far <= was.far, `the sky ${Math.round(gloomAt(x, z) * 100)} % dark is not heavier than the land's before it`);
    was = was || now;
    assert.ok(now.light > 0.55 * was.light, 'a dark land is lit less than 55 % of the shore: darker is colour, never less to see');
    shoreFog = shoreFog || now.fog;
    said.push(`${sky.g.toFixed(2)}: ${(now.fog / shoreFog).toFixed(2)}`);
    was = { ...now, light: was.light };
  }
  const mid = at.at(12), noonFog = lumOf(mid.fog), red = mid.fog.r > mid.fog.b;
  assert.ok(red, 'МИД\'s horizon is not the fire\'s colour');
  // the night keeps most of its light; a leap of hers is eased, never a jump
  sky.update(...shore, 1000);
  const night0 = lumOf(at.at(0).fog);
  sky.update(MID[0], MID[1], 1000);
  assert.ok(lumOf(at.at(0).fog) > 0.6 * night0, 'МИД\'s night is blind');
  sky.update(...shore, 0.016);
  assert.ok(sky.g < 1 && sky.g > 1 - 2 * 0.016 / GLOOM_SKY.ease, 'the sky jumped as she leapt');
  // a picture's: the address stands it
  Object.assign(THREE.ShaderChunk, real);
  const stood = gloomSky(new Atmosphere('high'), lamps().scene, '?gloom=0.5');
  stood.update(...shore, 1);
  assert.equal(stood.g, 0.5);
  assert.ok(gloomRow(GLOOM_SKY, 0).fogK === 0 && gloomRow(GLOOM_SKY, 0).cover === 0);
  Object.assign(THREE.ShaderChunk, real);
  console.log(`  ok  the sky by the land: «low» has none; the shore's is the hour's own; towards МИД the horizon, the zenith and the haze only darken and the clouds only close (the horizon's brightness of the shore's, by darkness: ${said.join(', ')}; at МИД ${noonFog.toFixed(3)}, the fire's colour), the land's light stays over 55 %, the night over 60 %; a leap is eased`);
}

{
  // the painted look (client/paint.js, clouds.js, grass.js): none of it in «low»; in the others each part as it says
  const before = { ...THREE.ShaderChunk };
  new Atmosphere('low');
  const pond = new THREE.MeshStandardMaterial(), hero = new THREE.MeshStandardMaterial(), figure = { a: { scene: new THREE.Mesh(new THREE.BoxGeometry(), hero) } };
  assert.ok(painted() === null && paintWater(pond) === pond && !pond.onBeforeCompile.toString().includes('waterShader'), 'the look «low» painted its water');
  dressFigure(figure);
  assert.ok(!hero.onBeforeCompile.toString().includes('uLookRim'), 'the look «low» dressed her figure');
  for (const k of LOOK_ORDER.slice(1)) assert.ok(LOOKS[k].paint && LOOKS[k].paint.clouds.count > 0 && LOOKS[k].paint.grass.far > LOOKS[k].paint.grass.near, `the look «${k}» is not painted`);
  new Atmosphere('high');
  assert.equal(painted(), LOOKS.high.paint);
  assert.ok(paintWater(pond) === pond && pond.customProgramCacheKey() === 'paint-water', 'a painted look does not paint the water');
  dressFigure(figure);
  assert.equal(hero.customProgramCacheKey(), 'paint-figure', 'a painted look does not dress her figure');
  // (the shader text each of them writes: what three.js gives onBeforeCompile, worded as r160's)
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  pond.onBeforeCompile(sh);
  assert.ok(sh.fragmentShader.includes('vLookW') && sh.vertexShader.includes('vLookW =') && sh.uniforms.uLookHorizon === U.uLookHorizon, 'the water\'s mirror is not written into its shader');
  const fs = { uniforms: {}, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  hero.onBeforeCompile(fs);
  assert.ok(fs.fragmentShader.includes('uLookRim *') && fs.uniforms.uLookFill === U.uLookFill, 'her figure\'s rim is not written into its shader');
  // the soft light: in the shaders' text (the wrap, the sky's light in a shadow)
  assert.ok(THREE.ShaderChunk.lights_fragment_begin.includes('lookShade') && THREE.ShaderChunk.lights_physical_pars_fragment.includes(`+ ${LOOKS.high.paint.light.wrap} )`), 'the soft light is not in the shaders');
  Object.assign(THREE.ShaderChunk, before);
  // the clouds: the same every time, all round the sky, within the look's numbers, the furthest drawn first
  const C = LOOKS.high.paint.clouds, a = cloudsOf(C), b = cloudsOf(C), quarter = new Set(a.map(c => Math.floor((((c.way % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 2))));
  assert.deepEqual(a, b, 'the clouds are not the same every time');
  assert.ok(a.length === C.count && quarter.size === 4 && a.every((c, i) => c.far >= C.far[0] && c.far <= C.far[1] && c.base >= c.far * C.base[0] - 1e-6 && c.tall <= c.far * C.tall[1] + 1e-6 && (i === 0 || c.far <= a[i - 1].far)), 'the clouds are not where the look says');
  // the grass: where the map has grass (a meadow, Warsaw's parks, МИД's lawns), never on a road, a pavement, a square,
  // water or the runway; its tiles filled round the camera into the same buffers, anew where the camera goes
  const G = LOOKS.high.paint.grass, scene = new THREE.Scene(), grass = new Grass(scene, W, G, null);
  const lawn = W.urb.find(o => o.t === 'g' && o.k === 'grass'), A = W.decor.airfield, st = W.home.start, road = W.roads.find(r => !r.real && r.pts.length > 4);
  const meadow = (() => {
    for (let r = 300; r < 2400; r += 40)
      for (let k = 0; k < 24; k++) {
        const x = A.x + Math.sin(k) * r, z = A.z + Math.cos(k) * r;
        if (W.biomeAt(x, z) === 'fields' && W.roadClear(x, z, 30) && !W.inCity(x, z, 60) && !W.realCityAt(x, z)) return { x, z };
      }
  })();
  const park = (() => {
    const m = W.home.city, D = m.map;
    for (const g of D.green) if (!g[0]) for (let i = 0; i < g[1].length; i += 2) {
      const x = m.x + g[1][i] / 10, z = m.z - g[1][i + 1] / 10, cx = x + (m.x + g[1][(i + 8) % g[1].length] / 10 - x) * 0.5, cz = z + (m.z - g[1][(i + 9) % g[1].length] / 10 - z) * 0.5;
      if (grass.ask(cx, cz)) return { x: cx, z: cz };
    }
  })();
  assert.ok(meadow && grass.ask(meadow.x, meadow.z), 'no grass on a meadow');
  assert.ok(park, `no grass in a park of ${W.home.city.name}`);
  const onLawn = grass.ask(lawn.x + lawn.w / 4, lawn.z + lawn.d / 4);
  assert.ok(onLawn && onLawn.lift === lawn.y, 'no grass on a lawn of МИД, or not on its plate');
  assert.equal(grass.ask(st.x, st.z), null, `grass on the square of ${W.home.city.name}`);
  assert.equal(grass.ask(A.x, A.z), null, 'grass on the runway');
  assert.equal(grass.ask(road.pts[2][0], road.pts[2][1]), null, 'grass on a road');
  const lake = W.ponds.find(p => p.lake) || W.ponds[0];
  assert.equal(grass.ask(lake.x, lake.z), null, 'grass in a pond');
  // (a street's pavement and a footway are not a lawn: along every way within 150 m of the park, out to its paved edge)
  {
    const m = W.home.city, D = m.map, px = park.x - m.x, py = -(park.z - m.z);
    let ways = 0, paved = 0;
    for (const [w, k, l] of D.r) {
      const walked = ['footway', 'path', 'cycleway', 'steps', 'pedestrian', 'crossing'].includes(D.roadKinds[k]), half = w / 20 + (walked ? 0 : m.pavement);
      for (let i = 2; i < l.length; i += 2) {
        const ax = l[i - 2] / 10, ay = l[i - 1] / 10, bx = l[i] / 10, by = l[i + 1] / 10, len = Math.hypot(bx - ax, by - ay);
        if (len < 1 || Math.hypot((ax + bx) / 2 - px, (ay + by) / 2 - py) > 150) continue;
        ways++;
        for (const side of [-1, 0, 1]) {
          const x = (ax + bx) / 2 - ((by - ay) / len) * half * side * 0.98, y = (ay + by) / 2 + ((bx - ax) / len) * half * side * 0.98;
          if (grass.at(m.x + x, m.z - y)) paved++;
        }
      }
    }
    assert.ok(ways > 20 && paved === 0, `grass on a way or a pavement of ${m.name}: ${paved} places of ${ways} stretches`);
  }
  const fill = at => {
    grass.update({ x: at.x, y: 0, z: at.z }, true);
    let n = 0, off = 0;
    for (const B of grass.bands) {
      const P = B.attrs.aPos.array, L = B.attrs.aLook.array;
      for (let i = 0; i < B.mesh.geometry.instanceCount; i++) {
        if (L[i * 4] <= 0 || Math.hypot(P[i * 4] - at.x, P[i * 4 + 2] - at.z) > B.R) continue;
        n++;
        const c = grass.at(P[i * 4], P[i * 4 + 2]); // (the map's word on the tuft's own cell)
        if (!c || Math.abs(P[i * 4 + 1] - Math.max(W.groundAt(P[i * 4], P[i * 4 + 2]), c.lift)) > 1e-3) off++;
      }
    }
    return { n, off };
  };
  const arrays = grass.bands.map(B => B.attrs.aPos.array), m1 = fill(meadow), p1 = fill(park), s1 = fill(st);
  assert.ok(m1.n > 3000 && m1.off === 0, `on a meadow ${m1.n} tufts, ${m1.off} where the map has no grass or off its ground`);
  assert.ok(p1.n > 100 && p1.off === 0, `in a park ${p1.n} tufts, ${p1.off} where the map has no grass or off its ground`);
  assert.ok(s1.off === 0 && s1.n < p1.n, `on the square ${s1.n} tufts, ${s1.off} where the map has no grass`);
  assert.ok(grass.bands.every((B, i) => B.attrs.aPos.array === arrays[i]) && scene.children.filter(o => o.name === 'grass').length === 2, 'the grass made new buffers as the camera went');
  const tris = grass.bands.reduce((t, B) => t + B.mesh.geometry.instanceCount * B.mesh.geometry.index.count / 3, 0);
  // the life of the air (client/birds.js): over the meadow birds by day and none at night, fireflies at night and none by
  // day, each one thing of the stage; the same from the same frames
  const { Birds, Fireflies, FLIES } = await import('../client/birds.js'), air = new THREE.Scene(), birds = new Birds(air, W), flies = new Fireflies(air, W), eye = { x: meadow.x, y: W.groundAt(meadow.x, meadow.z) + 2, z: meadow.z };
  for (let i = 0; i < 30; i++) birds.update(eye, i / 60, 1 / 60, 0), flies.update(eye, i / 60, 0);
  const byDay = [birds.shown, flies.shown];
  birds.update(eye, 1, 1 / 60, 1);
  flies.update(eye, 1, 1);
  const fly = new THREE.Matrix4(), flyAt = new THREE.Vector3();
  let low = 0;
  for (let i = 0; i < flies.mesh.count; i++) {
    flyAt.setFromMatrixPosition((flies.mesh.getMatrixAt(i, fly), fly));
    if (flyAt.y > -100 && flyAt.y - W.groundAt(flyAt.x, flyAt.z) < 3 && Math.hypot(flyAt.x - eye.x, flyAt.z - eye.z) < 60) low++;
  }
  assert.ok(byDay[0] >= 8 && byDay[1] === 0 && birds.shown === 0 && flies.shown > FLIES.count * 0.6 && low === flies.shown && air.children.length === 2, `over a meadow ${byDay[0]} birds and ${byDay[1]} fireflies by day, ${birds.shown} and ${flies.shown} at night (${low} of them low round her)`);
  console.log(`  ok  «low» paints nothing; the painted looks: the soft light in the shaders, the water mirrors the sky, her figure's rim; ${a.length} clouds all round the sky, the same every time; the grass on a meadow (${m1.n} tufts round her), in a park of ${W.home.city.name} (${p1.n}), on МИД's lawns, never on its square, a road, a pond or the runway (high: ${Math.round(tris / 1000)} K triangles, 2 draw calls); over the meadow ${byDay[0]} birds by day, ${flies.shown} fireflies at night`);
}

{
  // the game itself, built in the heaviest look on a renderer that draws nothing: nothing throws, the frames go
  const was = { ...THREE.ShaderChunk };
  globalThis.location.search = '?look=ultra';
  document.body.dataset.map = 'world'; // (on the OLD world, said by name as its server says it with MAP=world: the night's lamps are Warsaw's)
  const { startGame } = await import('../client/game.js'), { Hud } = await import('../client/hud.js');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9cc3e6);
  scene.fog = new THREE.Fog(0x9cc3e6, 230, 880);
  const camera = new THREE.PerspectiveCamera(62, 4 / 3, 0.1, 1500), sun = new THREE.DirectionalLight(0xffffff, 2);
  scene.add(new THREE.HemisphereLight(0xdbeeff, 0x4a4436, 0.9), sun, sun.target);
  let drawn = 0;
  const renderer = { shadowMap: {}, properties: { get: () => ({}) }, capabilities: { getMaxAnisotropy: () => 1 }, setPixelRatio() {}, setSize() {}, getContext: () => null, render: () => void drawn++ };
  const starting = startGame({ renderer, scene, camera, sun }, document.getElementById('view'), new Hud());
  let game = null, t = 0;
  starting.then(g => (game = g));
  // (and real time while it asks no frame: the old world's map and drawers come by import() as it starts, shared/old-map.js)
  for (let i = 0; i < 400 && !game; i++) t = await runFrames(1, 16, t), frames.length || (await new Promise(done => setTimeout(done, 50)));
  await starting;
  assert.ok(game && frames.length === 1, 'the game did not start its frames in the look «ultra»');
  game.input.locked = true;
  // (the lamps of the night are those of Warsaw's streets (night-lights.js lampsOf): she and her car are on its square, as
  // the game began there before МИД)
  const sq = game.sim.world.home.car;
  Object.assign(game.sim.car, { x: sq.x, z: sq.z, yaw: sq.yaw, y: game.sim.world.groundAt(sq.x, sq.z), vx: 0, vz: 0, vy: 0 });
  Object.assign(game.sim.hero, { x: sq.x + 4, z: sq.z, y: game.sim.world.surfaceAt(sq.x + 4, sq.z) });
  await runFrames(30, 16, t);
  const L = LOOKS.ultra.light;
  assert.ok(game.look.key === 'ultra' && drawn === 30 && game.sim.tick > 20, `in the look «ultra» ${drawn} frames were drawn and the Sim made ${game.sim.tick} steps`);
  assert.ok(Math.abs(hourOf(game.clock) - hourAt(game.sim.tick)) < 1e-3 && hourOf(game.clock) > DAYTIME.start && sun.shadow.camera.right === L.shadowBox / 2, `the game's day does not go by its steps (${hourOf(game.clock)} h at ${game.sim.tick}), or its shadows are not the look's`);
  assert.ok(THREE.ShaderChunk.fog_fragment !== was.fog_fragment && renderer.toneMappingExposure !== 1.05, 'the game did not take the look');
  assert.ok(document.getElementById('look').innerHTML.includes('data-k="ultra" class="on"'), 'the start screen does not show the look the page has');
  // the night: its lights on, her headlights before the car she drives; the day: out
  const N = game.night, spot = game.scene.children.filter(o => o.isSpotLight);
  assert.ok(N && spot.length === 1 && spot[0] === N.beam, 'the look has no lights of the night, or not one real light for her headlights');
  game.day.fixed = 0;
  Object.assign(game.sim.hero, { inCar: true });
  t = await runFrames(10, 16, t);
  assert.ok(game.look.sky.night === 1 && N.root.visible && N.glows.material.opacity === 1 && N.glows.geometry.drawRange.count > 50 && N.pools.count > 20, `at midnight the city's lamps are not lit (${N.glows.geometry.drawRange.count} glows, ${N.pools.count} pools)`);
  assert.ok(N.beam.intensity > 0 && [...game.carViews.views.values()].every(v => v.lamps && v.lamps.visible), 'at midnight her headlights or the cars\' lamps are out');
  const birdsAtNight = game.birds.shown, fliesAtNight = game.flies.shown;
  game.day.fixed = 12;
  await runFrames(10, 16, t);
  assert.ok(game.look.sky.night === 0 && !N.root.visible && N.beam.intensity === 0 && spot[0].parent === game.scene, 'at noon the lights of the night are on, or her headlights\' light has left the scene');
  // the painted look's things: on the stage from the first frame (their shaders built with the game), the same at night
  assert.ok(game.grass && game.scene.getObjectByName('clouds') && game.scene.children.filter(o => o.name === 'grass').length === 2 && game.look.paint, 'the painted look\'s clouds or grass are not on the stage');
  // (birds: on the stage from the first frame, flying by day, none at night: client/birds.js)
  assert.ok(game.birds && game.scene.getObjectByName('birds') && game.birds.shown > 0 && birdsAtNight === 0, `${game.birds && game.birds.shown} birds fly at noon, ${birdsAtNight} at midnight`);
  assert.ok(game.flies && game.scene.getObjectByName('fireflies') && game.flies.shown === 0, `${game.flies && game.flies.shown} fireflies at noon`);
  console.log(`  ok  the game is built and played in the look «ultra» on a renderer that draws nothing: ${game.sim.tick} steps, the day going by them; at midnight ${N.glows.geometry.drawRange.count} lamps round her lit and her headlights on, at noon out; ${game.birds.shown} birds by day, none at night; no firefly by day (${fliesAtNight} at midnight on Warsaw's square: none in a city)`);
}

console.log('\nall 8 passed');
process.exit(0); // (the game's frames and its sounds' clock would keep Node waiting)
