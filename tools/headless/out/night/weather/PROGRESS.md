# Weather agent — progress (20 Nov) — DONE

Task: `tools/worldgen/WEATHER-TASK.md`. Proof: `tools/headless/out/weather/sheet.jpg` (+ the 15 frames beside it).

## Built
- A — `shared/config/weather.js`, `shared/weather.js`: `weatherAt(step, seed)`; a round 38 min: fair 19.8, front 4.9,
  storm 8.4, clearing 4.9; from step 0 the front comes at 8.6 min, the rain at 13.5. Lightning by 9 s slots. Nothing
  on the wire, `PROTOCOL` as it was, the Sim does not know of it.
- B — `client/weather.js`, `client/rain.js`; hooks in `atmosphere.js` (row tint, the sky's deck and bolt),
  `clouds.js`, `grass.js` (gusts, wet sheen), `island-roads.js` (wet, puddles), `game.js` (+5 lines), `look.js`
  (`PAINT.weather`), `i18n-fable.js` (5 lines). Cloud shadows through `THREE.ShaderChunk` (two pieces), their numbers
  in the scene's ambient light's colour.
- C — nothing planted, no worldgen edit: the lane to the farm, the open meadow and lone oaks are there already.
- D — `low`: 0 pixels differ at two places (track, prairie) against the code before.

## Numbers (headless, 960x540, GFX high unless said)
| | calls | triangles | programs |
|---|---|---|---|
| high, prairie, fair | 472 | 1 936 725 | 114 |
| high, prairie, storm | 469 | 1 936 135 | 114 |
| medium (GFX mid), prairie, fair → storm (the place still loading) | 469 → 474 | 1.52 M | 113 |
| low, prairie (before = after) | 468 | 1 588 791 | 104 |
While the weather turns (fair → front → storm → clearing → night storm with a flash): 0 shaders compiled, 0 programs
linked, 0 textures; buffers 0 once the place is loaded. Not measured: the same high frame on the code before (the
weather adds one draw call, the rain, and one program).

## Checks
lint 0 errors (1 warning in `tools/headless/chest-shots.mjs`, not this task's), typecheck clean, test:fast file by
file on a copy of the device's folder taken after the edits: all pass (`warsaw-test`'s timing part failed once while
a software browser was rendering beside it and passed alone; `deploy-test` run on the device). New:
`tools/weather-test.js` (6 parts, in `test:fast`).

## Not done / to look at with a real video card
- The cost of the shadows' noise in every lit pixel (two reads of noise) was not timed: software GL times nothing.
- The cumulus cards are flat next to the reference's towers; the land's green is deeper than its lime.
- Chimney smoke stays white under the storm; trees do not sway; no splashes; rain falls under roofs.
- Leftovers: `_to_delete/weather-agent/` (tars, patch scripts).
