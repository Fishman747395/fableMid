# Parkour: progress (the parkour agents' note)

State: FINISHED for the night (second agent). Everything is in the folder, nothing committed.

## What is in
- `shared/parkour.js` (vault, mantle, hang, shimmy, leap up / aside, drop, push off, landing roll), numbers
  `config/core.js PARKOUR`; called from `hero.js stepHero` (`hero.park`), the roll from its landing (`touchDown`).
- The course: `config/course.js`, `shared/island-course.js` (`W.course`, its boxes in `W.solids`), laid last in
  `island.js buildIsland`; 140 m from where the game begins (121 m west, 69 m north of it).
- The page: `client/hero-climb.js` (her limbs by bones over the held `jump` clip) and `client/course-view.js` (the grey
  checker mesh), both fetched by `late-models.js` with `import()` after the game has begun (not in the start's
  4.65 MB: it is 4.63); `views.js` holds the clip, lays the pose (`climbsBy`), draws the landing roll head over heels.
- `client/camera.js standBack`: the camera never stands past a wall's face (it did, by `CAM.near`, with her back to a
  wall or hanging on one).
- Tests: `tools/parkour-test.js` (14; in `test:fast` and `test:quick`, 7 s), the bot `tools/parkour-bot.js`
  (`tools/lib/parkour-bot.js`): the whole course in 10.2 s: 3 vaults, 3 mantles, 4 hangs, 3 leaps, 2 rolls.
- Pictures: `tools/headless/parkour-shots.mjs` → `parkour-*.jpg` here, `parkour.jpg` the sheet.

## Fixed on the way
- A terrace's rail (villas-test): at a run with no jump she now only steps up onto what she will stand on; over a
  thin wall or a rail she goes at a jump.

## Not done / to decide
- Online: `hero.park` rides in the hero's own keys of a snapshot (hers and the others': `protocol.js` sends every key
  of a hero), with no `PROTOCOL` + 1: the owner's yes is needed for the number. The online tests pass as it is.
- No clips for the moves (bones turned by code); a creature does not climb; no sound of a vault or a grab.
- With the camera turned to the wall she hangs on, it stands 0.7 m from her hands (a close-up): honest, not pretty.
- `_c.mjs` here is the first agent's scratch (moved from the root); `_to_delete/parkour-copy.tgz` is an emptied file.
