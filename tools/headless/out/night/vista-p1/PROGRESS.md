# VISTA phase 1 (the view from Город Надежды): progress

Agent scratch: cloud container /home/claude/vista-agent/{base,game} (base = the folder as it was 19 Nov ~03:20, game = the working copy);
a tarball of the folder for it lies in _to_delete/vista-agent/game.tgz (may be deleted).

## Done
- Read the rules and the look's files. Wrote tools/headless/vista-shots.mjs (4 places by Hope x hours, deterministic frames).
- Baseline («before») shots running on the untouched copy: low, high, medium.

## Findings
- The far ring is 10.5-20 km from Hope and only 1 km wide (MOUNTS: inside the rim only): real foothills outside the rim are forbidden.
- The sun never stands in the north: from Hope the spire (NNE) and the sun are in one frame only in the morning (sun ESE, over the bay's side).
- `low` shares the far land's shader and the island's haze: every change is gated on the painted look (paint.js painted()).

## Plan (nothing applied to the owner's folder yet)
- client/vista.js (new): the sun's glare card (halo + shafts), the spire's beacon, pale far ranges beyond the sea (toggle).
- client/island.js far land (painted looks only): forested lower slopes, lower far snow line; client/island-haze.js: painted looks' own numbers (the foot melts, the near range keeps its colours).
- maybe MOUNTS (inside the rim): wider, less uniform summits.

## Next step
- see the baseline, write client/vista.js, iterate with vista-shots.mjs.

## 19 Nov, later: written and seen in the container (not yet in the owner's folder)
- client/vista.js (new): SunGlare (a premultiplied card: halo + shafts; seen at 7:00/12:00/19:00, none at night), Beyond (4 pale ranges beyond
  the sea N and E, 4160 tris, 1 draw call, no depth write, drawn at 0.96 of the camera's reach: at 0.999 it was cut in blocks), Beacon.
- client/island.js: FAR_WOOD (painted looks only), the far snow 300 m lower from afar; Beyond/Beacon hooked in buildIslandView.
- client/island-haze.js: HAZE_PAINT (the foot melts, the near range keeps its colours); game.js passes it for painted looks.
- client/look.js PAINT: sun, beyond, beacon, far. paint.js: SunGlare beside the clouds.
- tools/vista-test.js (new, in test:fast), tools/headless/vista-shots.mjs + vista-sheet.py (new).
- lint 0, tsc ok; look, vista, page, island-page, island, island-online, first-sight, imports, load, world-same, serve, deploy, i18n, daytime, looks pass.
- `low`: 4 places before/after identical pixel for pixel.
- MOUNTS tried (wider summits) with horizon.mjs and REJECTED: little gain, would change the map's print. Reverted.
## Next step
- final shots (high, medium, low) -> sheet -> apply to the owner's folder with `patch` (a unified diff base->game) -> report.

## 19 Nov ~05:20: APPLIED to the owner's folder
- New: client/vista.js, tools/vista-test.js, tools/headless/vista-shots.mjs, tools/headless/vista-sheet.py.
- Patched in place (exact hunks; copies of the files as they were: backups/vista-p1-19nov/): client/look.js, paint.js, island.js,
  island-haze.js, game.js (2 lines), package.json (vista-test in test:fast), README.md, tools/island-page-test.js (1 assert).
- On the device after applying: eslint . 0, tsc ok, vista/look/island-page/page/imports/load/first-sight tests pass.
## Next step
- the last shots (medium after, village before) -> pixel-diff low again with the final script -> tools/headless/out/vista-p1/sheet.jpg -> report.
