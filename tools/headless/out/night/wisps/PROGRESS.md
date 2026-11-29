# The two wisps as living flame — progress note (night of 28→29 Nov)
State: code, test, sheets DONE in the cloud copy; see «On the device» at the bottom for what is in the tree.
Nothing committed to git (the agent never writes with git). Cloud scratch: /home/claude/wisp (from backups/wisps-src.tgz), server PORT=8171.

## What it is
- `client/wisp-life.js` (new, pure, no three.js): `WISP` (the picture's numbers, a set a kind) and `WispLife.step(m, S, lies, dt, going)`
  → how the flame burns this frame (scale, tilt, draw-in, glow, white-hot, burnt-away share, sparks) from the Sim's state only
  (swing, feat, dash, hit, dead, ail, x/z). The page decides nothing; the Sim and `protocol.js` are untouched.
- `client/wisp-fx.js` (new): the flame's shader written into the model's own MeshStandardMaterial (`dress()`: onBeforeCompile +
  `customProgramCacheKey` 'wisp-flame': tongues sway and lick up in the vertex shader, emissive flicker, white-hot add and a
  burn-away `discard` in the fragment shader); `WispView` (lays the view's `lean` about the flame's core, per-spirit material
  clone = own uniforms through the ONE shader, plain shapes moved part by part); `Embers` (one InstancedMesh for every
  spirit's halo and sparks, in `glow.root`).
- Shared files, a few lines each (backups/wisps/apply.py holds the exact replacements): `client/monster-views.js` (import(),
  one line in `drop`, two at the end of `BeastView.update`, one in `MonsterViews.update`), `client/monster-looks.js`
  (import(), two lines in `fetchModel`: the model is dressed before its shader is warmed), `client/game.js` (one line:
  `monsterViews.glow = glow.root`), `package.json` (wisp-test in test:quick and test:fast).
- `tools/wisp-test.js` (12 tests: a real Sim plays the shot, the bite, the blink, the charge, a stun, a hit, the death; the view over a made model).
- `tools/headless/wisp-shots.mjs` (deterministic strips: frames asked for by hand, taken at the Sim's own moments; counts) and `wisp-sheet.py`.

## Decisions (the owner asleep) and why
1. No bones, no new model, no Higgsfield call: the existing models + a shader. A flame has no joints; credits are the owner's.
2. Per-spirit material CLONE instead of per-object uniform tricks: a clone with the same `onBeforeCompile` function and cache key
   reuses the kind's program (three.js r160 `acquireProgram` by key) — measured: 0 `linkProgram` from the first scene on, through
   every scene and a crowd of 30. Clones are disposed in `drop()`; the model's own material keeps the program alive.
3. No transparency anywhere on the body (CLAUDE.md: never make a material see-through mid-game): the blink's guttering and the
   death are a `discard` by a pattern inside the same shader, plus scale.
4. Halo + sparks are ONE InstancedMesh for all spirits (additive, in glow.root so it blooms above «Низкие»): +1 draw call in the
   scene pass whatever the number of spirits. It heats itself (3 frames under the world when made, at page start).
5. «The blow landed» = the wind-up ended at ≥ 50 % with no stun/sleep/fear and no hit beginning in that frame (online the last
   steps of a wind-up may not be sent). A stunned spirit does not flare (tested).
6. Death: the page's own timer from the first frame `dead > 0` (online `dead` is a bit): swell 0.1 s, burn away by 0.75–0.85 s
   (< MON.corpse 2.5 s), never tipped (the common view's fall is undone for a spirit). Thrown down alive (`down`): burns low.
   A thrown spirit does not tumble (root kept upright).
7. The blink's arrival puts the view's eased place at the new spot at once (nothing slides across), sparks at both ends.
8. The plain shapes (`monster-models.js wisp()`) are NOT edited: their parts are scaled/turned by the same numbers.
9. Flare strength was cut by half after the first sheets (the first numbers whitened the whole picture through the bloom).
10. The hit/death scenes are shot from the side: her blows' own sparks (fight-fx.js) fly at her, i.e. into a camera behind her.
11. CLAUDE.md / README.md not edited (another session is in the shared files; proposed line in the report).

## Numbers (headless Chromium, swiftshader; counts are true, timings are not)
[draw calls, triangles] of one frame: no creature / 30 spirits standing / dearest frame of their fight (10 of them killed)
- high (fine models), before: [236, 414322] / [266, 789877] / [373, 790213];  after: [237, 414334] / [267, 790237] / [375, 791469]
- low (low-poly models), before: [93, 282252] / [123, 462387] / [207, 462641];  after: [94, 282258] / [124, 462567] / [208, 463295]
- plain shapes (BOX=1, high), before: [235, 414322] / [445, 440242] / [554, 440572];  after: [237, 414338] / [447, 440602] / [555, 441746]
- shaders linked from the first scene on (all scenes + the crowd): 0 before, 0 after, in all three looks.
- `blow-gl.mjs high blade`: linkProgram 0, compileShader 0 on every act.

## Sheets (before row over after row, same camera, same Sim frames)
`tools/headless/out/night/wisps/<scene>-<high|low|box>.jpg`, scenes: idle, blue-shot, red-bite, blink, charge, hit, death.

## On the device
NOTHING of this is in the tree yet: the Mac left the bridge (~01:45 UTC) before the first commit and did not come back in 80 min.
Only `backups/wisps-src.tgz` (the copy the cloud worked from) was written there. To install (from the cloud's
/mnt/user-data/outputs/w/, also packed as /mnt/user-data/outputs/wisps-work.tgz):
1. new files → `client/wisp-life.js`, `client/wisp-fx.js`, `tools/wisp-test.js`, `tools/headless/wisp-shots.mjs`, `tools/headless/wisp-sheet.py`;
   `sheets/*.jpg` and this note → `tools/headless/out/night/wisps/`; `apply.py` → `backups/wisps/apply.py`.
2. copy `client/monster-views.js`, `client/monster-looks.js`, `client/game.js`, `package.json` to `backups/wisps/`, then
   `python3 backups/wisps/apply.py .` (exact replacements, each asserted to be found once; safe to run twice).
3. `npx eslint .`, `npx tsc -p .`, `node tools/wisp-test.js`, `page-test`, `first-sight-test`, `looks-test`, `monsters-test`, `load-test`, `feats-test`.
