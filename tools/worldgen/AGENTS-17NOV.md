# Three agents at once (17 Nov): how to work beside each other

The owner asked (in Russian, 17 Nov 10:44): change the map on M so that it is dragged and zoomed as in GTA, with the
name of a camp under the mouse; make the land not a plain; fill the zone 1–20 thoroughly, «more things: does it look
like the concept? So far emptiness and a plain». Her picture: `tools/hf/raw/concept/world/6-southern-meadows.png`
(the game beside the concepts: `tools/headless/out/zone1-vs-concept.jpg`). She is away; the lead agent reviews.

Three agents work in this folder at the same time, each on its own part:

| agent  | task file                         | owns (writes)                                                                 |
|--------|-----------------------------------|-------------------------------------------------------------------------------|
| MAP    | `tools/worldgen/MAP-TASK.md`      | `client/world-map.js` (+ a new client module if needed), its part of `tools/page-test.js`, `client/i18n-fable.js` lines of the map, `tools/headless/map-shots.mjs` |
| RELIEF | `tools/worldgen/RELIEF-TASK.md`   | the land's heights: `shared/worldgen/terrain.js`, `shared/config/worldgen.js` (HILLS, ROUGH, a new layer), `shared/island-land.js`/`island-ground.js` if heights are made there, the far view of the land (`client/island-view.js` or where the far land and haze are drawn, `client/look.js` haze numbers), `tools/worldgen-test.js` |
| FILL   | `tools/worldgen/FILL-TASK.md`     | what stands on the land: `shared/island-kit*.js`, `shared/island-props.js`, `shared/island-flora.js`, `shared/config/kits.js`, `shared/config/island.js` (props, flora), their drawers in `client/` (kits, flora, grass look), `assets/models/zone/`, `tools/zone-test.js`, `tools/island-props-test.js` |

Rules between you:
- Edit by exact replacement (python read-modify-write or the Edit tool on a staged copy), never by retyping a whole
  file: another agent may have changed another part of it a minute ago. Re-read a shared file just before you edit it.
- Files all of you may need (`README.md`, `CLAUDE.md`, `ROADMAP.md`, `tools/lib/isle.js`, `tools/world-same-test.js`'s
  print): add your own paragraph/lines; do not rewrite others'. `node tools/world-same-test.js --save` is fine for
  RELIEF and FILL (the map's print changes by both): say so in the report.
- A test that fails in a part you did not touch: run it again a few minutes later (another agent may be mid-edit);
  if it still fails, say so in your report, do not "fix" the other's part.
- The device's /tmp is shared: name your scratch files with your agent's name (`/tmp/relief-*`).
- Headless pictures: each of you has a copy of the game in the cloud workspace (`/home/claude/<map|relief|fill>/game`,
  with node_modules) and its own port (MAP 8201, RELIEF 8202, FILL 8203). Bring your changed files over with a tar:
  on the device `tar -czf backups/_sync/<agent>.tgz <the folders you changed>` (backups/ is git-ignored), then
  `device_stage_files` that path (C:\Users\fishm\Downloads\GtaMidFable\backups\_sync\<agent>.tgz), then in the cloud
  `tar -xzf /mnt/user-data/uploads/GtaMidFable/backups/_sync/<agent>.tgz -C /home/claude/<agent>/game`. Bring over the
  others' parts too when you want the whole picture (the same way: tar shared client assets/models/zone ...).
