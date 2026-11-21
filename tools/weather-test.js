// The weather (shared/weather.js: a storm front by the room's step; client/weather.js: its picture in the painted
// looks):  node tools/weather-test.js
// With no video card: that the weather is a pure function of the step and the seed (two games at one step have one
// sky), that every state comes in its turn and can be found, that `low` has no weather at all, that a painted look
// words the clouds' shadows into the shaders once and the weather then moves numbers only: not a letter of a shader,
// not a thing of the scene, whatever the state. How it LOOKS is for the eyes: tools/headless/weather-shots.mjs.
import assert from 'node:assert/strict';
import './lib/page.js'; // (a page's words for the modules that ask for one as they load)

const THREE = await import('three');
const { TICK } = await import('../shared/config/core.js');
const { WEATHER } = await import('../shared/config/weather.js');
const { STATES, weatherAt, weatherOf, boltAt, bounds, stepOfState } = await import('../shared/weather.js');
const { LOOKS, skyWay } = await import('../client/look.js');
const { Atmosphere, lookShaders } = await import('../client/atmosphere.js');
const { Weather, WX, DEV } = await import('../client/weather.js');
const { Clouds } = await import('../client/clouds.js');
const { Sim, NO_INPUT } = await import('../shared/sim.js');
const { W } = await import('./lib/creatures.js');

const ROUND = WEATHER.cycle / TICK; // steps a round

// the cycle: the same at both ends, every state in its turn, the numbers within their bounds and without a jump
{
  const seed = 20261120, a = [], b = [];
  for (let s = 0; s < ROUND * 3; s += 977) (a.push(weatherAt(s, seed)), b.push(weatherAt(s, seed)));
  assert.deepEqual(a, b, 'the same step and seed gave another weather');
  assert.notDeepEqual(a.map(w => w.strength), a.map((_, i) => weatherAt(i * 977, seed + 1).strength), 'another seed has the same storms');
  // the states come in their order, round after round, each for its share of a round
  const seen = [], share = Object.fromEntries(STATES.map(k => [k, 0]));
  let last = weatherAt(0, seed), n = 0;
  for (let s = 0; s < ROUND * 2; s += 60) {
    const w = weatherAt(s, seed);
    if (!seen.length || seen[seen.length - 1] !== w.state) seen.push(w.state);
    share[w.state]++;
    n++;
    for (const k of ['cloud', 'rain', 'wet', 'gap', 'flash']) assert.ok(w[k] >= 0 && w[k] <= 1, `${k} is ${w[k]} at step ${s}`);
    assert.ok(w.wind >= 1 && w.wind <= WEATHER.wind + 1e-9 && w.part >= 0 && w.part <= 1);
    // (a second of steps: nothing but the lightning jumps)
    for (const k of ['cloud', 'rain', 'wet', 'gap']) assert.ok(Math.abs(w[k] - last[k]) < 0.05, `${k} jumps from ${last[k]} to ${w[k]} at step ${s} (${last.state} → ${w.state})`);
    assert.ok(Math.abs(w.wind - last.wind) < 0.05, 'the wind jumps');
    last = w;
  }
  const first = STATES.indexOf(seen[0]);
  seen.forEach((k, i) => assert.equal(k, STATES[(first + i) % 4], `the states came as ${seen.join(' → ')}`));
  assert.ok(seen.length >= 8);
  const B = bounds();
  for (const [k, want] of [['clear', B.front], ['front', WEATHER.parts.front], ['storm', WEATHER.parts.storm], ['clearing', WEATHER.parts.clearing]]) assert.ok(Math.abs(share[k] / n - want) < 0.01, `${k} takes ${(share[k] / n).toFixed(3)} of a round, not ${want}`);
  // a storm is a storm: the sky closed, it rains, the ground wet, the sun mostly gone; a fair day is none of it
  const storm = weatherAt(stepOfState('storm', 0.5), seed), fair = weatherAt(stepOfState('clear', 0.8), seed), clearing = weatherAt(stepOfState('clearing', 0.5), seed), front = weatherAt(stepOfState('front', 0.5), seed);
  assert.ok(storm.state === 'storm' && storm.cloud === 1 && storm.rain >= WEATHER.strength[0] && storm.wet === 1 && storm.gap < 0.5 && storm.wind > 1.5);
  assert.ok(fair.state === 'clear' && fair.cloud === 0 && fair.rain === 0 && fair.wet === 0 && fair.gap === 1 && fair.wind === 1 && fair.flash === 0);
  assert.ok(front.state === 'front' && front.cloud > 0.2 && front.cloud < 0.8 && front.rain === 0, 'the front: the sky half closed, no rain yet');
  assert.ok(clearing.state === 'clearing' && clearing.gap > storm.gap + 0.4 && clearing.cloud > 0.5 && clearing.wet === 1, 'the clearing: the sun through a sky still dark, the ground wet');
  // (the ground dries after the storm, the game's first minutes are fair)
  assert.ok(weatherAt(stepOfState('clear', 0.05), seed).wet > 0.5 && weatherAt(0, seed).state === 'clear' && stepOfState('front') * TICK > 240, 'the game begins in the rain, or the ground is dry at once');
  for (const k of STATES) assert.equal(weatherAt(Math.ceil(stepOfState(k, 0.5)), seed).state, k);
  console.log(`  ok  the weather is the step's and the seed's: ${seen.slice(0, 4).join(' → ')}, a round ${(WEATHER.cycle / 60).toFixed(0)} min (fair ${(B.front * WEATHER.cycle / 60).toFixed(1)}, the front ${(WEATHER.parts.front * WEATHER.cycle / 60).toFixed(1)}, the storm ${(WEATHER.parts.storm * WEATHER.cycle / 60).toFixed(1)}, clearing ${(WEATHER.parts.clearing * WEATHER.cycle / 60).toFixed(1)}); nothing jumps`);
}

// the lightning: only in heavy rain, the same bolt at both ends, a flash that fades
{
  const seed = 7, from = Math.ceil(stepOfState('storm', 0.3));
  let bolts = 0, on = false, most = 0;
  for (let s = from; s < from + 180 / TICK; s++) {
    const w = weatherAt(s, seed);
    assert.deepEqual(boltAt(s * TICK, w.rain, seed), { flash: w.flash, way: w.way, shape: w.shape });
    if (w.flash > 0 && !on) bolts++;
    on = w.flash > 0;
    most = Math.max(most, w.flash);
  }
  assert.ok(bolts >= 3 && bolts <= 60 && most > 0.9, `${bolts} bolts in three minutes of storm, the brightest ${most.toFixed(2)}`);
  for (let s = 0; s < 4000; s += 7) assert.equal(boltAt(s * TICK, WEATHER.flash.from - 0.01, seed).flash, 0, 'a bolt in a light rain');
  assert.equal(weatherOf(0.3).rain, 0);
  console.log(`  ok  lightning: ${bolts} bolts in three minutes of a storm, none in a light rain or on a fair day, the same at both ends`);
}

// two games at the same step have the same weather, and the weather changes nothing in a game
{
  const a = new Sim(W), b = new Sim(W);
  for (let i = 0; i < 300; i++) (a.step(NO_INPUT), b.step(NO_INPUT));
  assert.deepEqual(weatherAt(a.tick, W.seed), weatherAt(b.tick, W.seed));
  assert.ok(!('weather' in a), 'the Sim knows of the weather: it is the picture\'s');
  console.log('  ok  two games at one step have one weather; the Sim does not know of it');
}

// `low` has no weather: not a letter of its shaders, nothing of it in the look; a painted look words the shadows once
{
  assert.equal(LOOKS.low.paint, null);
  for (const k of ['medium', 'high', 'ultra']) assert.ok(LOOKS[k].paint.weather && LOOKS[k].paint.weather.rain.drops > 0, `the look ${k} has no weather`);
  const was = { ...THREE.ShaderChunk }, low = { ...was }, high = { ...was };
  lookShaders(LOOKS.low, low);
  assert.deepEqual(low, was, '`low` words a shader');
  lookShaders(LOOKS.high, high);
  const begin = high.lights_fragment_begin, pars = high.lights_pars_begin;
  assert.ok(pars.includes('wxShade') && !was.lights_pars_begin.includes('wxShade'));
  assert.equal(begin.split('wxShade( geometryPosition, ambientLightColor )').length, 2, 'the shadows are not asked once a pixel');
  assert.ok(begin.includes('#if ( UNROLLED_LOOP_INDEX == 0 )\n\t\tdirectLight.color *= max( wxSun, 0.0 );'), 'the shadows are not the sun\'s alone');
  assert.ok(!begin.includes('getAmbientLightIrradiance( ambientLightColor )'), 'the shadows\' numbers are still added as light');
  // (no other piece of three.js's text is touched by the weather)
  const plain = { ...was }, P = LOOKS.high.paint;
  lookShaders({ ...LOOKS.high, paint: { ...P, weather: null } }, plain);
  const changed = Object.keys(was).filter(k => plain[k] !== high[k]);
  assert.deepEqual(changed.sort(), ['lights_fragment_begin', 'lights_pars_begin']);
  console.log('  ok  `low` has no weather; a painted look words the clouds\' shadows into two pieces of the lit shaders, once');
}

const atmo = new Atmosphere('high'); // (one for the file: it words three.js's own text)

// on the stage: the weather moves numbers only; the land stays brighter than the sky; nothing new in the scene
{
  const scene = new THREE.Scene(), K = LOOKS.high.paint.weather;
  scene.background = new THREE.Color(0x9cc3e6);
  scene.fog = new THREE.Fog(0x9cc3e6, 230, 880);
  const X = new Weather(scene, atmo, 1234, ''), clouds = new Clouds(scene, LOOKS.high.paint.clouds);
  const things = scene.children.length, text = [X.rain.mesh.material.vertexShader, X.rain.mesh.material.fragmentShader, clouds.mesh.material.vertexShader, clouds.mesh.material.fragmentShader].join();
  assert.ok(atmo.weather === X && X.data.isAmbientLight && X.rain.mesh.frustumCulled === false && X.rain.mesh.visible, 'the rain is not in the picture from the first frame');
  const u = { uWxEdge: { value: new THREE.Vector2() }, uWx: { value: new THREE.Vector4() }, uWxDeck: { value: new THREE.Color() }, uWxLit: { value: new THREE.Color() }, uWxGap: { value: new THREE.Color() } };
  const lum = c => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722, paint = { clouds, sun: null };
  const at = (state, hour, part) => {
    X.force(state, part);
    scene.fog.far = 880;
    scene.fog.near = 230;
    X.update(1000);
    const R = atmo.at(hour), way = skyWay(LOOKS.high.cycle.way, hour);
    scene.fog.color.copy(R.fog);
    clouds.update(R, way, R.fog);
    X.dress(u, paint);
    return { sky: lum(R.fog), zenith: lum(R.zenith), sun: R.sunI, light: R.sky * lum(R.skyC) + R.sunI * lum(R.sun) * 0.6, far: scene.fog.far, near: scene.fog.near, drops: X.rain.mesh.geometry.instanceCount, rainA: X.rain.u.uRainC.value.w, shade: X.data.color.g, cover: X.data.color.b, wet: WX.uWxWet.value, wind: WX.uWxWind.value, edge: u.uWxEdge.value.clone(), grow: clouds.u.uCloudWx.value.x, deck: lum(u.uWxDeck.value), gap: lum(u.uWxGap.value), cloud: lum(clouds.u.uCloudLit.value), mirror: lum(WX.uWxMirror.value) };
  };
  const fair = at('clear', 13), front = at('front', 13), storm = at('storm', 13), clearing = at('clearing', 13), night = at('storm', 23), fairNight = at('clear', 23);
  // a fair day: the hour's own row to the letter but the shadows (soft), no rain, no deck
  atmo.weather = null;
  atmo.hour = -1;
  const own = atmo.at(13), bare = { ...own, fog: own.fog.clone(), zenith: own.zenith.clone(), sun: own.sun.clone(), skyC: own.skyC.clone() };
  atmo.weather = X;
  X.force('clear');
  X.update(1000);
  const R = atmo.at(13);
  for (const k of ['fog', 'zenith', 'sun', 'skyC']) assert.ok(R[k].equals(bare[k]), `a fair day's ${k} is not the hour's own`);
  for (const k of ['sunI', 'sky', 'exp']) assert.equal(R[k], bare[k]);
  assert.ok(fair.drops === 1 && fair.rainA === 0 && fair.edge.x > 50 && fair.grow === 0 && fair.wet === 0 && fair.wind === 1 && fair.far === 880 && fair.near === 230, 'a fair day has rain, a deck or a wet road');
  assert.ok(fair.shade > 0 && fair.shade < storm.shade && fair.cover < storm.cover, 'the clouds\' shadows: softer and fewer on a fair day');
  assert.ok(Math.abs(fair.mirror - fair.sky) < 1e-9, 'a fair day\'s puddle does not mirror the horizon, as it did');
  // the storm: the sky far darker than a fair day's, the land's light most of what it was: the land is the brighter
  assert.ok(storm.sky < fair.sky * 0.25 && storm.zenith < fair.zenith * 0.6 && storm.deck < fair.sky * 0.25, `the storm's sky: ${storm.sky.toFixed(3)} of ${fair.sky.toFixed(3)}`);
  assert.ok(storm.light > fair.light * 0.5 && storm.light < fair.light * 1.5, `the land's light under the storm: ${storm.light.toFixed(2)} of ${fair.light.toFixed(2)}`);
  assert.ok(storm.light / storm.sky > 4 * (fair.light / fair.sky), 'under the storm the land is not brighter against the sky than on a fair day');
  assert.ok(storm.gap > storm.sky * 3 && storm.gap > storm.deck * 8, 'the torn sky is not bright against the deck');
  assert.ok(storm.drops > K.rain.drops * 0.9 && storm.rainA > 0 && storm.far < 880 * 0.75 && storm.near < 230 * 0.5 && storm.wet === 1 && storm.wind > 2 && storm.grow === K.clouds.tall && storm.cloud < fair.cloud * 0.3 && storm.edge.x < -50 && storm.edge.y > 2 && storm.edge.y < 5.5 && storm.mirror > storm.sky * 2);
  // the front comes in from one side, the clearing leaves by the other; the sun is back before the deck is gone
  assert.ok(front.edge.x > -5.5 && front.edge.x < 5.5 && front.edge.y > 50 && clearing.edge.y > -5.5 && clearing.edge.y < 5.5 && clearing.edge.x < -50);
  assert.ok(front.sky < fair.sky && front.sky > storm.sky && front.drops === 1 && clearing.sun > storm.sun * 1.3 && clearing.wet === 1);
  // a storm at night is darker than the night
  assert.ok(night.sky < fairNight.sky * 0.4 && night.light < fairNight.light && night.drops === storm.drops, 'a storm at night is not darker than the night');
  // a flash: the sky's light jumps, the row comes back after it
  X.force('storm');
  X.hold = { flash: 1, way: 0.3, shape: 5 };
  X.update(1000);
  const lit = atmo.at(23).sky;
  X.dress(u, paint);
  assert.ok(lit > 2 && u.uWx.value.y === 1 && u.uWx.value.w === 0.3);
  X.hold = null;
  X.update(2000, true); // (under the rock: no shadows, no rain, no flash)
  assert.ok(X.data.color.g === 0 && X.rain.mesh.geometry.instanceCount === 1 && atmo.at(23).sky < 1);
  // nothing was made, no shader's text changed, whatever the weather did
  assert.equal(scene.children.length, things, 'the weather put a thing into the scene');
  assert.equal([X.rain.mesh.material.vertexShader, X.rain.mesh.material.fragmentShader, clouds.mesh.material.vertexShader, clouds.mesh.material.fragmentShader].join(), text, 'the weather changed a shader\'s text');
  // the shadows drift with the room's time, and their number stays small
  X.update(1000);
  const d0 = X.data.color.r;
  X.update(1060);
  assert.ok(Math.abs(X.data.color.r - d0 - K.shade.wind) < 1e-6 && X.data.color.r < 256 * K.shade.size);
  X.update(1e9);
  assert.ok(X.data.color.r >= 0 && X.data.color.r < 256 * K.shade.size);
  console.log(`  ok  on the stage numbers only: the storm's horizon ${(storm.sky / fair.sky * 100).toFixed(0)}% of a fair day's, the land's light ${(storm.light / fair.light * 100).toFixed(0)}%; ${storm.drops} streaks of rain (1 unseen on a fair day), the fog ${storm.far.toFixed(0)} m; a flash, a dungeon, the night`);
}

// the address and the developer's key
{
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0, 230, 880);
  const X = new Weather(scene, atmo, 1, '?look=high&weather=storm:0.2');
  assert.deepEqual(X.forced, { state: 'storm', part: 0.2 });
  assert.equal(new Weather(scene, atmo, 1, '?weather=snow').forced, null);
  const Y = new Weather(scene, atmo, 1, '');
  assert.equal(Y.key(DEV.key, false), '', 'a player turned the weather');
  assert.equal(Y.key('KeyX', true), '');
  const said = [];
  for (let i = 0; i < 5; i++) (said.push(Y.key(DEV.key, true)), Y.update(100 + i));
  assert.ok(said.every(s => s.startsWith('Погода: ')) && new Set(said).size === 5 && Y.forced === null, said.join(' | '));
  Y.update(Math.ceil(stepOfState('storm', 0.5)));
  assert.equal(Y.now.state, 'storm', 'given back, the weather is not the room\'s');
  console.log('  ok  ?weather=storm stands it for a picture; the developer\'s key goes through the states and gives the weather back to the room');
}

console.log('\nall 6 passed');
process.exit(0);
