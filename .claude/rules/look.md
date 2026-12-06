---
paths:
  - "client/{look,atmosphere,paint,clouds,grass,weather,rain,gloom,city-sky,glow,sound,first-sight,prewarm,night-lights,light,daynight,island-haze,dungeon-scene}.js"
  - "shared/{weather,daytime}.js"
  - "shared/config/weather.js"
  - "tools/{look,weather,first-sight}-test.js"
  - "assets/sound/**"
---
# Recipes: the picture and the sound (light, sky, weather, glow)

**Change how the picture looks** (light, colours, haze, sky, the cars' shine): a look's numbers in `client/look.js LOOKS` (`low` has no parts: it is the game as it was; a browser that chose no look gets the look of its graphics preset, `LOOK_OF_GFX`, so `low` only on a weak card: the painted look is what a newcomer must see first); how a part is drawn: `client/atmosphere.js` (it words `THREE.ShaderChunk` once before any material is built, never a pass over the picture; a look is taken as the page loads, a choice reloads it) → `node tools/look-test.js` → pictures: `tools/headless/look-shots.mjs` with `LOOK=`, and `pixel-diff.py` against a run without the change: `low` must stay identical. The painted look (`paint`: soft light, clouds, grass in the wind, water) is `client/paint.js`, `clouds.js`, `grass.js`: made with the game, the hour moves only their uniforms; before/after: `paint-shots.mjs` + `paint-sheet.py`. The weather (a storm front; WHEN is the room's step's: `shared/weather.js`, `config/weather.js`; its picture: `client/weather.js`, `rain.js`, numbers `look.js paint.weather`; `?weather=storm`, the developer's `[`): `node tools/weather-test.js`, then `weather-shots.mjs` + `weather-sheet.py`. The sky by the land (heavier towards МИД: `client/gloom.js GLOOM_SKY` over `gloomAt`, the hour's row tinted as `city-sky.js` does; `?gloom=0..1`): `tools/analysis/far-shots.mjs` + `sky-light.py`.

**Add a sound, make a thing glow:** a sound is a file `assets/sound/<name>.mp3` (never from Higgsfield: the owner's rule; she brings it or says where from) and its line in `client/sound.js` (`TOLD`: an event's kind; `BLOW`: a blow's kind; a change of her state: `state()`); the Sim plays nothing, it tells. A recording is fitted by the page (`fit`: its silence cut, its loudness evened), but one take in three is a hiss: make three, measure them (`ffmpeg -af volumedetect`), keep the one with a sharp beginning. A thing glows if it is added to `glow.root` and not to the scene (`client/glow.js`; additive, bright colours) → `node tools/page-test.js`, then look: `archer-shots.mjs`.

**Do not** give a material of the island a fog of its own: the island's haze is one rule for every thing of the picture (`client/island-haze.js`: it lies low, so a far mountain stands clear), and a thing hazed by another rule is a pale ghost before a clearer one behind it.

**Do not** leave a thing that hides itself while far (`visible = false` by its own update) to `prewarm.js` and `first-sight.js`: neither ever sees it, so its shaders are built in the frame she first comes near and the picture hangs. Build them as the game begins (`dungeon-scene.js warm`: `renderer.compileAsync`).
