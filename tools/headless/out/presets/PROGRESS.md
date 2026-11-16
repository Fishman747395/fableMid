# Looks of the picture (graphics presets for atmosphere): progress note

Written by an agent for the next agent. English. Update after each step.

## What exists already (found, not made)
`client/gfx.js` (COPIED from GTAMID, must not be edited) already has presets low/mid/high/ultra: resolution, shadows
on/off and map size, fog reach, draw distances. It switches in the game. ACES tone mapping was already on (`client/light.js`).
So the new presets are a SECOND, separate axis: the LOOK (light, colour, haze, sky, reflections), not a replacement.

## Done (all in this game's own files; no copied file, nothing in shared/, no dependency, no online change)
- `client/look.js` (new): `LOOKS` low/medium/high/ultra with every number commented with its unit; `chosenLook()`
  (`?look=` in the address, else localStorage `gtamidfable.look`, else `low`); `mountLooks()` the row on the start
  screen (a click stores the choice and reloads the page: a look is never changed in the game).
- `client/atmosphere.js` (new): applies a look. No pass over the picture. Colour grade is written into three.js's
  `tonemapping_pars_fragment` chunk (end of ACES); height haze into the four `fog_*` chunks; both before any material
  is built, so the shader count is unchanged and prewarm/first-sight build them as ever. Own sky dome (blue zenith,
  sun disc and glow, sun-lit clouds) replaces the map's dome (hidden, not removed). Sun/hemisphere/back light are
  multiplied each frame after `DayNight.update`. Sun stands at 15.3 h instead of noon. Shadow box 160/200/240 m.
  high: PMREM of the sky once at load, as `envMap` of the cars' materials (paint made glossier). ultra: the same
  picture, dimmer, as `scene.environment`.
- `client/game.js`: 6 lines wiring (`atmo`), `index.html`: `<div id="look">` + CSS. `package.json`: look-test in test:fast.
- `tools/look-test.js` (new, 6 tests, in test:fast): low touches nothing (shader chunks, lamps, clock, shadow box,
  car paint), other looks change exactly 5 chunks, choice logic, the game built and played in `ultra` in Node.
- `tools/headless/look-shots.mjs` (new): deterministic pictures (frame-driven clock, seeded Math.random, frames held
  while a picture is taken). `tools/headless/pixel-diff.py` (new): pixel compare of two folders.

## Measured (headless Chrome, SwiftShader on a 2-core cloud VM: counts are true, timings are not)
- Baseline before the change: lint 0 errors, typecheck clean, test:fast all passed.
- After, in the owner's folder (merged with another agent's edits of game.js / package.json made meanwhile): lint 0
  errors, typecheck clean, every test of test:fast passed, each run by itself (28 files; look-test is new).
- LOW IS IDENTICAL: baseline code vs new code on the default look, gfx high, 960x540, same frame numbers, places
  start, tower, street, avenue, park: 0 of 518400 pixels differ in each of the 5 pictures (max difference 0/255).
  Draw calls, triangles, programs, geometries, textures equal in every place. (car and map were not compared: the
  run was cut; gfx low was not compared.) The compare was made with the workspace copy of game.js, before the merge
  with the other agent's lines; the merged file was checked by tests only.
- high vs low, gfx high, 1120x630, same frames (start/tower/street/avenue/park/car/map):
  draw calls 342/344/282/289/215/417/358 in BOTH; programs 86/86/87/87/88/88/88 in BOTH; triangles +432 in high
  (the look's sky dome is 32x16, the map's 24x12); shadow map 2048 in both (the graphics setting's).
  So `high` costs no draw call and no shader program; it costs longer fragment shaders (grade, haze, env sample on
  cars), one PMREM texture, and softer shadows from a 200 m box on the same map. Real cost: only a real GPU shows.
- medium/ultra: quick pictures only (800x450): 86 programs at start, 88 after all places, same as baseline.
- Sim step in Node (solo game in Warsaw, 792 cars, 24 drivers, 22 creatures near): mean 0.73 ms, p50 0.58, p99 3.8.

## Pictures
`low/look-*.jpg` and `high/look-*.jpg` (start, tower, street, avenue, park, car, map), `low-vs-high-*.jpg`.

## Remaining / next steps
1. Pixel proof for car, map and for gfx low; proof again with the merged game.js.
2. Gallery for medium and ultra; `gl-probe.mjs` per look (`URL=http://127.0.0.1:<port>/?look=high`).
3. Tuning by the owner's eye on a real GPU: the shade is rather blue and dark on `street`; F8 while turning.
4. Ideas not built: cascaded shadows, a fade at the shadow box's edge, night lights (the clock stands).

## How to run
Server: `PORT=8142 node serve.js`. Pictures: `URL=http://127.0.0.1:8142/ LOOK=high GFX=high WAIT=0.35 SIZE=960x540
PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs node tools/headless/look-shots.mjs <folder>`.
Compare: `python3 tools/headless/pixel-diff.py <folderA> <folderB>`.
