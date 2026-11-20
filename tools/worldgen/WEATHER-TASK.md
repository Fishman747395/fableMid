# WEATHER-TASK: a storm front over the starting zone (20 Nov)

The owner's ask: Берег Надежды / Южные луга round Город Надежды should have the view of the reference clip
(`tools/headless/out/ref/storm-*.jpg`): a heavy slate/teal storm sky low over a land that is BRIGHTER than the sky,
vivid green grass in gusts, cloud shadows moving over the land, rain, wet ruts with puddles, lone oaks as silhouettes.

## What is built (picture only: the game's rules do not change)

- **A. The cycle** — `shared/weather.js weatherAt(step, seed)`, numbers `shared/config/weather.js WEATHER`: clear →
  front → storm → clearing, a pure function of the room's step and the map's seed (as the hour is: no clock, no
  `Math.random`, nothing on the wire). `?weather=clear|front|storm|clearing` (and `&flash=1`) stands it for a picture;
  the developer's key `[` goes through the states.
- **B. The picture** — `client/weather.js` (the state on the stage: the hour's row tinted, the sky's deck, the clouds,
  the cloud shadows' numbers, the rain's haze, the lightning), `client/rain.js` (one draw call of streaks round the
  camera), numbers in `client/look.js PAINT.weather`. Everything is made with the game; the weather moves numbers only:
  - cloud shadows: worded into `THREE.ShaderChunk` once (every lit material: land, grass, roads, trees, houses), their
    numbers carried by the scene's ambient light's colour (no material is given a new uniform);
  - the sky's deck and its lit gaps, the bolt: the look's own sky dome; the cumulus cards grow and darken;
  - wet roads (darker, glossier, more puddles in the ruts) and the grass's gusts and wet sheen: their own shaders.
- **C. Composition** — the country roads already have ruts and puddles (`client/island-roads.js`); lone trees stand in
  the fields round Hope already. No tree is planted, `shared/worldgen/*` is not touched (another agent works there).
- **D.** `low` has no `paint`, so no weather: pixel-identical. Counts on medium/high, clear vs storm.

## Proof

`tools/headless/weather-shots.mjs` → `tools/headless/out/weather/` (`sheet.jpg` by `weather-sheet.py`),
`tools/weather-test.js`, `tools/look-test.js`; progress: `tools/headless/out/night/weather/PROGRESS.md`.
