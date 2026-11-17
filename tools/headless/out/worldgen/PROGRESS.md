# The world generator, stage 1: progress

Task: `tools/worldgen/GENERATOR-TASK.md`. Agent: Fable 5.2, 15 Nov 2026, 21:45 - 23:59.
**State: stage 1 is built and proved; it waits for the owner's decision on the pictures. Stage 2 (into the game) is NOT begun.**

## What exists (new files only; the game imports none of them)
- `shared/config/worldgen.js`: every number, the plan's points written as `plan-map.py` writes them (`p(x, y)`, `polar(r, a)`).
- `shared/worldgen/det.js`: sin, cos, atan2 of + - * / and sqrt only (the same bits on every machine).
- `shared/worldgen/grid.js`: the grids (20 m; 40 m for erosion and roads), a heap, blur, distances, rounding of lines.
- `shared/worldgen/terrain.js`: the lands by the plan's bearings, the heights (shore, rim, pass, rift, peak, spurs, cliffs, hills), the plan's rivers' valleys.
- `shared/worldgen/water.js`: the flood (where water stands and where it runs), the erosion, the lakes, the rivers.
- `shared/worldgen/cover.js`: wetness, BIOME, forest by the plan's shares, `gloomAt(x, z)`.
- `shared/worldgen/roads.js`: paths with a price for slope, water and turning; height profiles within the grade; `reachOf`.
- `shared/worldgen/places.js`: the plan's places on level dry ground; side places, wrecks, packs by rule.
- `shared/worldgen/index.js`: `generate(seed)`, `printOf(W)`.
- `tools/worldgen/render.mjs`: the pictures (`.svg` always; `.jpg` with `PLAYWRIGHT=...`).
- `tools/worldgen-test.js`: 12 tests. NOT in `npm run test:fast` (the game does not use the generator).
- Pictures: `world-gen-1..3.jpg` (the map, the plan's view and legend), `world-heights-1..3.jpg` (heights, a cut through the pass and МИД, the build's times).

## How to run
- `node tools/worldgen-test.js` (the three seeds of `GEN.seeds`, 11 s here); `SEEDS=4,5,6 node tools/worldgen-test.js` for others.
- `node tools/worldgen/render.mjs [folder] [seed...]`: 5 MB an `.svg`, so write them outside the repo or do not commit them.

## Measured (15 Nov)
- A world: 1.2 - 1.3 s on the owner's computer (2.2 s in the agent's cloud workspace). `buildMap` today: about 3 s.
- Seeds 1, 2, 3: all 12 tests pass, no issue. The prints (c7b7fd93a37d98a3, c1e2a32c25630843, 43097495ac6f2d91) are
  equal in the cloud workspace and on the owner's computer.
- Seeds 1..60, each run through the whole test file (`SEEDS=n`): all 60 pass all 12 tests. On the way the sweep found
  what three seeds never showed (a railway's tunnel too steep, a deck held under its river by a meeting of ways, a
  track's end on a cliff): try more seeds than the pictures' after every change.
- `npm run lint`: 0 errors, 0 warnings. `npm run typecheck`: passes. `node tools/imports-test.js`: passes.
  The rest of `test:fast` was NOT run: nothing it tests was touched.

## Decisions the agent took (numbers of config/worldgen.js; the owner confirms or changes)
**The owner said «ok» to 1 and 2 (15 Nov, 23:28).** 3 - 7 stand until she says otherwise.
1. МИД's peak is 260 m, the rim's crest 480 - 640 m: МИД is not seen from outside (only its glow, the look's task), and
   comes into sight at the pass. The doc's older line «МИД виден отовсюду» cannot hold with the newer «кратер не виден снаружи».
2. The railway's branch into the crater goes through the rim in a tunnel of its own, fallen in like the three of the
   roads (4 shut tunnels): else the crater has a second way in.
3. The railway's grade is 0.04, not a flat line's 0.025: the crater's floor lies lower than the lands outside.
4. The east tunnel's mouth lies past the big river's gorge: a bridge over the gorge leads to it (`WAY_LIST` «gorge»).
5. The Tract has no stretch longer than 700 m with nothing within 1 km: a landmark is set by such a stretch (`POI.quiet`);
   the pass's hairpins get their viewpoints so. The Tract: 98 - 99% within 1 km of a place (the plan: 95%).
6. A track whose own last points the seed put on a cliff ends at the cliff's foot (it is not forced up it).
7. The pass's saddle is 245 m; everything outside the rim is at most about 210 m.

## What stage 1 does not do (for stage 2)
- A hairpin is a sharp corner cut twice, not a loop of a road's radius. A profile has no rounded humps.
- The land is not cut to the roads, the rivers have no beds (a river cell's ground is its water's level), the forest
  is not cleared from the ways.
- Two ways that cross between their turning cells are drawn crossing but are not joined (ways join at shared cells).
- The gorge is a valley 40 - 60 m deep with a bridge over it, not yet red rock walls: that is the look's.
- Erosion leaves fine parallel gullies on the canyons' east coast (the water runs along the grid there).

## Proposed, not done (the owner's word first)
- `.gitignore`: `/tools/headless/out/worldgen/*.svg` (5 MB each).
- `CLAUDE.md`, «Common tasks», one line: **Change the generated world:** a number in `shared/config/worldgen.js` ->
  `node tools/worldgen-test.js` (and `SEEDS=` a few others) -> `tools/worldgen/render.mjs` -> look at the pictures.
- `README.md`, `PLAN.md`: a note of the generator once the owner has said yes to the pictures.

## Next step
- 16 Nov, 00:57: the owner agreed to stage 2 with two words of her own: **online goes to the new world at once**, and
  **when the map is ready, deploy at once** (she runs the deploy; an agent prepares and checks it).
- The task is written: `tools/worldgen/STAGE2-TASK.md` (five slices, the proof, the bar for «ready»). Nothing of stage 2
  is coded. Begin with slice 1 (the land underfoot), in a session of its own.

---

# Stage 2 (the island becomes the game's world): progress

Task: `tools/worldgen/STAGE2-TASK.md`. Agent: Fable 5.2, 16 Nov 2026, 01:10 - 04:20.
**State: slice 1 (the land underfoot) is built and proved by tests and headless pictures; the owner has not played it yet. Slice 2 is NOT begun.**

## How the owner plays it
`start-island.bat` (`MAP=island node serve.js`) -> http://localhost:8092 alone, two windows of `/?online` online. `start.bat` is the old world, as before.

## Slice 1: what exists
- `shared/config/island.js` (ISLE), `shared/island-land.js` (heights smooth between the generator's cells, the 4 m mesh's ground,
  the rim's belt of cliffs and its rock as walls), `shared/island-water.js` (sea, lakes, rivers, the world's edge),
  `shared/island.js` (`buildIsland(seed)`, `mapOf(name)`, `MAPS`).
- `client/island.js`: the far land (16 pieces, 425 thousand triangles, a point every 40 m, its own haze), the sea, the lakes and rivers (169 squares of 1 km).
- The switch: `serve.js mapName()` (`MAP=island`), `index.html <body data-map>`, `client/game.js` builds `mapOf(mapName())`; the room is given the same.
- Edits of existing files, all small: `shared/map.js` (`startOf`/`carStartOf`: a map may say its start), `shared/monsters.js place()` and
  `shared/traffic.js parkedLife()` (a guard each: a map with no `W.decor` / `W.home`), `client/game.js` (the map by name; the old world's own
  drawers only on the old map), `client/terrain.js` (`export` of its colours; a grass square with no tuft keeps its colours: it built a shader
  mid-game at the first beach, on the old map too), `tools/lib/online.js duel()` (a page builds the map its room is on), `package.json` (the new tests in `test:fast`).
  Copies before the edits: `backups/stage2/` (`map.js` there already carries the two-line edit).
- Tests: `tools/map-asks-test.js` (18, both maps), `tools/island-test.js` (11), `tools/island-page-test.js`, `tools/island-online-test.js` (5);
  `tools/worldgen-test.js` is in `test:fast` now. Pictures: `tools/headless/island-shots.mjs`, a sheet in `island-slice1-sheet.jpg` here.

## Measured (16 Nov)
- `buildIsland`: 1.3 - 2.2 s on the owner's computer (the generator 1.3 s of it). 2 million `groundAt`: 85 ms.
- `npm run lint`, `npm run typecheck`: clean. All 36 files of `test:fast` pass (the 31 old ones untouched, 5 new).
- Headless Chrome on the island, `low` and `?look=high`: no error of the page; 40 s of driving (to 214 km/h) and turning the camera:
  0 shaders built after the first frame (`gl-probe.mjs`); about 52 draw calls and 440 thousand triangles a frame on `mid`.
- Online: the island's numbers are the old map's to the centimetre (her car on the other page 0.222 m on the mean over a fair network on both).
- Players' data: `shared/save.js` keeps no place (level, experience, cards, things, pet, class); `server/players.js` was not read yet (slice 5).

## Decisions the agent took (the owner confirms or changes)
1. **The rim is a wall by a belt of cliffs, and the cliffs' rock is a wall of `W.col`.** By `SLOPE` a car climbs 63 degrees, its tyres hold more
   than gravity pulls and a sport car's engine beats gravity: the rim's own slope (0.34 .. 2.2 at 300 - 340 m) stops no car. A sheer step of 70 m
   between 280 and 380 m (only the rim has ground there) stops 675 of 768 runs by the slope's rules alone, but 93 runs 3 to 5 degrees off the
   face's line climbed it (a wall of the land is a rise along the car's own way). With the face's cells as boxes of `W.col`: 0 of 768, and
   0 of about 3000 runs of the test. Teeth in the face were tried first and dropped: she could be caught in a notch between two steep faces.
2. Water deeper than `ISLE.wade` (1.1 m) is the world's edge: a body goes back up the bottom's slope. No swimming, as on the old map.
3. The forest's land carries no trees yet (its ground is 'taiga', not 'forest'): the game's forest is a trunk every 5 m, a car passes it only by a
   road, and the roads are slice 2. One word in `shared/island.js OF_BIOME` turns it on.
4. The ground's colours are the old map's ten kinds, each land mapped to the nearest (МИД's peak is drawn as a canyon's red): the look is a task of its own.
5. The far land's haze: low ground lies in the haze whole (as the loaded land does at its edge), high ground comes out of it over 900 m past the
   loaded land. Known: a hill of the LOADED land at the haze's edge stands as haze in front of clear far mountains behind it.
6. The island's seed is `ISLE.seed` 1; the map's name comes only from the server (no `?map=` in the address: the room and the page must agree).
7. **МИД's boss spire is seen from outside the rim** (the owner's wish of 16 Nov 05:41). It reverses a part of stage 1's decision 1 («МИД is
   not seen from outside»): the crater's ground and the peak's top are still hidden behind the crest; the spire alone stands over it. Its top is
   1600 m above the sea, not the 1400 first thought of: see «МИД's spire» below.

## Not done in slice 1, known
- Rivers have no beds (slice 3): their water lies 0.22 m over the ground, a car drives through. The painted look's grass grows on beaches.
- The west cliffs do not shut the way north from Город Надежды: one may wade round their foot (the bottom falls 4 cm a metre). Ask the owner.
- The rift is open: she can go down into it (-160 m) and not out. Its bridge is slice 2.
- Not seen on a real video card: the far land's cost (16 draw calls at most, 425 thousand triangles) and its look in motion.
- `CLAUDE.md` got one sentence (the second map); `README.md` two notes. `PLAN.md` is not updated: at the milestone (the switch).

## Beside the slices (16 Nov, 05:10): the F8 replay is kept by the page's own server
The owner's F8 wrote nothing she could find (the browser's folder is picked once in every browser, its permission asked again and again).
On her own computer `client/rec.js` now sends F8's files to `serve.js keepRec` (`POST /rec/<name>/<file>`), which writes them into
`videos10secforcloud\<name>\` of the game's folder: where CLAUDE.md says to look first. Never on the public server; only for a page of this
very server (Origin and Host); only a replay's own names. Shift+F8 is still the browser's own way. `tools/rec-test.js` (in `test:fast`);
tried in a headless Chrome: a video and a log were written. Waiting: the owner's F8 of the camera's lag on the island (her words: turning the
camera with the mouse lags; the page's own code takes 0.3 ms a frame there, 0.7 ms on the old map, so the video card is suspected: the far
land's 425 thousand triangles with `discard`, or the sea).

## Step 1 (16 Nov, 05:45): the owner's Windows computer took itself for the public server
Windows gives every program `PUBLIC=C:\Users\Public`; `serve.js` read any PUBLIC as the public server's word: on her own computer nobody
was the developer (F8 dead), and the game online was off (`/ws` refused: seen in her Chrome). `serve.js isPublic()`: a path is not the
service's word (`deploy/setup.sh` says `PUBLIC=1`; any other word is still the public server: the safe side). Proved in `tools/rec-test.js`;
rec, serve, deploy, page, island-page tests, lint, typecheck pass, and serve-test with Windows' PUBLIC set.

## The camera's lag (for the morning, not worked on): what her F8 of 16 Nov 05:38 shows
`Downloads\Videos10secForCloud\videos10secforcloud\gtamidfable-rec-20261116-053842` (the public server, three online; the browser's own
folder). 107 - 195 frames a second, no long frame while playing (only while loading). Six `камера рывок` notes: 0.76 - 1.56 rad in ONE frame
of 6 - 8 ms, the mouse's own move in that frame 346 - 709 counts (raw moves, `unadjustedMovement`). A hand does not move 600 counts in 6 ms:
the mouse's moves come in clumps (frames with none, then one with all of them), and the camera follows each clump at once. Suspects: Chrome's
raw pointer lock delivering WM_INPUT in bursts at a high polling rate; the page's own frames are not the cause. Next: count frames with no
move between clumps (a note per frame for a few seconds), try the usual capture vs the raw one, look at the .webm.

## Next step: slice 2 (the roads in the land)
The generator's `W.island.ways` (parts: pts every 10 m, y, deck 0/1/2/3) -> `W.roads` in the form `shared/roads.js` and the drawers read (`pts`,
`tan`, `w`, `hs`, `deck`, `len`), the ground cut and banked to the profile (in `island-land.js heightAt`, before the mesh), `deckAt`/`floorAt`/
`standAt` for the decks, `roadClear`/`roadNear`, hairpins as loops, tunnels' mouths shut, the page's road ribbons (`scene.js` draws `W.roads`
only on the old map now). Then `tools/island-test.js`: a car keyed by the Sim drives the Tract from Город Надежды over the pass to МИД.

## Beside the slices (16 Nov, 06:20): МИД's spire, the last boss's seat (a picture and a wall; slice 2 is still not begun)
- `shared/config/island.js ISLE.spire` `{x: 0, z: 0, r: 170, top: 1600, walls: 12}`: the one place the Sim and the page read.
- `shared/island.js`: its foot is a wall of any height, 12 boxes of `W.solids` making a round of 170 m (strips cut at even angles: their
  corners stand 0.93 .. 1.07 of the radius from the middle). Nothing else of the Sim changed; no new member of `W`.
- `client/island-spire.js` (new, `buildSpire`; built by `client/island.js buildIslandView`, updated in its `update(cam, loaded, t, night)`;
  `client/game.js` passes `t` and `sky.night`: one line): one shape of 398 flat triangles (five broken tiers, four buttresses, a flared crown
  with six uneven horns, a leaning needle through a crystal, nine glowing seams), coloured by its points, no picture, and a halo (a square
  turned to the camera, added light). 2 draw calls, 2 shaders, both built in the first frame; never culled (`frustumCulled = false`:
  far-cull.js and first-sight.js leave it alone). No light of the scene: the glow is the shape's own colours times one number
  (0.5 by day .. 1.5 deep in the night, beating slowly), the halo only from dusk on.
- Its own haze: under 300 m it lies in the scene's haze as the land round it, over 520 m only in a thin one (0.4 at most, at 12 km).
- The camera sees 9 km and the start is 9.9 km off: in its shader what is further than 0.94 of the camera's reach is drawn AT that depth
  (in front of the sky's dome, behind every mountain). `camera.far` is not changed (the far land's cost stays as measured).
- The material is `transparent` though nothing is seen through it: so it is drawn after the painted look's clouds (cards of the sky, nearer
  than it, writing no depth) and stands over them; otherwise a cloud drifting by hid it whole.

### Measured: the line of sight to МИД's axis (an eye 10 m over the ground; the least height above the sea that is seen over the land between)
| from | m from МИД | seen from, m | of the spire (top 1600) |
|---|---|---|---|
| Город Надежды (the start) | 9900 | 1156 (the crest 556 m, 4.7 km off) | 444 m |
| Порт Рассвет | 8773 | 1405 | 195 m |
| Кедровка / Лунная Пристань / Портал в Варшаву | 9862 / 10560 / 10542 | 1274 / 1123 / 1150 | 326 / 477 / 450 m |
| Рыбачий / Лунный хутор / Тихий Брод / Красный Яр | 7961 / 8732 / 8169 / 8709 | 1362 / 1380 / 1460 / 1488 | 238 / 220 / 140 / 112 m |
| Шахтёрский / Янтарная застава / Южные Врата | 7981 / 8130 / 6863 | 1533 / 1714 / 1998 | 67 m / hidden / hidden |
| the rim's foot (6.2 - 6.6 km) | | 2357 - 3203 | hidden |
| before the pass (6.5 km) / its saddle / the crater's camps (4.2 km) | | 936 / 384 / 305 | all but its foot / whole |
Rings round МИД (every 3 degrees, on land): at 9.5 km the worst place needs 1419 m, at 8.5 km 1930 m, at 7.5 km 2105 m.
So 1600 m, not 1400: at 1400 the start would see 244 m of it (10 pixels of a 450-pixel picture) and Порт Рассвет nothing.

### Checked
- `npm run lint`, `npm run typecheck`: clean. Every file of `test:fast` passes one by one (37; `online-cars-test`'s timing check fails
  only when run beside twelve other tests at once, alone it passes: 2.15 ms a step). `world-same-test` without `--save`: the old map is as it was.
- New in `tools/island-test.js` (14 tests now): the spire stands on the peak's level top (the ground under it within 4 m) and is seen as
  the table says (from the start 300 - 700 m of it, from the rim's foot none, from the pass all); she runs at its foot from 8 sides,
  jumping, and stays outside; a car driven at it from 8 sides stops outside. `tools/island-page-test.js`: it is on the stage, as tall as
  the map says, no wider than its wall, never culled, brighter by night.
- Headless Chrome (`island-shots.mjs`: new places `spire-start`, `spire-port`, `spire-rimfoot`, `spire-pass`, `spire-crater`,
  `spire-foot`; `mid-top` and `mid-south` moved 320 m off МИД's middle, which is a wall now): no error of the page by day (`low` look) and
  at 19:54 and 21:30 (`?look=high`); `gl-probe.mjs 40 mid`: 0 shaders built after the first frame, 55 - 63 draw calls a frame.
  Pictures: `island-spire-sheet.jpg` here.

### Not done, known
- Not seen on a real video card, nor by the owner. In a 1080p picture it is about 45 pixels tall and 30 wide from the start.
- At night the tower itself is dark on a dark sky from afar: only its crystal's glow is seen (a point of red-violet light); by day and at dusk the shape.
- A fake: no door, no inside, no boss; its wall is a plain round. МИД's city round it is a later slice; the place «Трон тирана» (0, 800) is outside its wall.
- Beyond 0.94 of the camera's reach the spire's own faces share one depth: where a horn stands before the needle either may be drawn (both are dark stone).
- `backups/stage2/game.js` was overwritten by mistake with the copy made before THIS change (the copy from before slice 1 is gone; git has the last commit's).
- `CLAUDE.md`, `README.md`, `PLAN.md` not touched.

---

# Slice 2 (the roads in the land): progress

Agent: Fable 5.2, 16 Nov 2026 (the owner asleep; decisions below are the agent's, hers to confirm).

## What exists (Sim's side)
- `shared/config/island.js ISLE.roads`: widths by kind, shoulder, slopes, the bends' radius, the tunnels' mouths (every number with its unit).
- `shared/island-ways.js linesOf(G, groundAt)` (new): the generator's ways -> lines a car can drive: sharp corners rounded
  (a hairpin grows a loop as long as its climb needs: the grade held), heights evened, ends led back onto the ways they met,
  the railway's embankment, each fallen-in tunnel as two dead ways in (its mouths). The generator itself is NOT changed.
- `shared/island-roads.js roads(W, G)`, `shutTunnels(W)`, `roadsPrint(W)` (new): `W.roads` (the old map's form + `hs`, `deck`,
  `bed`, `ford`, `kind`, `paved`, `rail`, `mouth`), `W.bedAt` (the beds: `island-land.js heightAt` asks it), `W.deckAt`/`floorAt`/
  `standAt`, `W.roadNear`/`roadClear`, `W.decks`, `W.tunnels`, `W.street = false`, `W.roadNotes`.
- Edits: `shared/island-land.js` (heightAt asks `W.bedAt`; deckAt/floorAt/standAt moved out), `shared/island.js` (calls `roads`,
  `shutTunnels`), `shared/traffic.js streetLife` (one line: `W.street === false` -> no street), `tools/map-asks-test.js` (lists),
  `tools/island-test.js` (8 new tests; the two start tests ask the floor: the Tract's first bridge is 70 m from the start).
  Copies before the edits: `backups/stage2/slice2/`.

**State (final for this session): slice 2 is built and proved by tests and headless pictures; the owner has not played it. Slice 3 is NOT begun.**

## What exists (the page's side)
- `client/island-roads.js buildIslandRoads(scene, W)` (new; called by `client/island.js buildIslandView`): a ribbon along every road on its
  bed (asphalt: the old map's `scene.js roadTexture`, now exported; a track's dirt; the railway's ballast, sleepers and rails: two small
  canvas pictures), each deck's slab, parapets, piers (down to the ground; every 20 m, every 40 m where over 12 m high) and abutments, each
  shut mouth's portal, wing walls and fallen rock. In squares of 1 km, each square's each kind ONE thing of the scene (236 things, 81
  thousand triangles in all, 4 materials), so `far-cull.js` hides what is past the haze and `first-sight.js` sends all up at the start.
- `tools/headless/island-shots.mjs`: 20 new places `road-*`. Sheet: `island-roads-sheet.jpg` here. The map (M) draws `W.roads` by itself.

## Measured (16 Nov, the owner's computer but for the pictures)
- `buildIsland`: 1.6 s (was 1.3 - 2.2 s; the roads' lines take 0.2 s of it). The drive of 69.4 km (59 min of the game, 212 thousand steps): 1.2 - 1.4 s of Node.
- Headless Chrome, `mid`, 40 s of driving and turning the camera at the start (on the Tract): 0 shaders built or linked after the first
  frame, no error of the page; 63 - 64 draw calls and 395 - 438 thousand triangles a frame (before the roads: 52 - 63 and 440 thousand).
- Every file of `test:fast` passes, one by one (37; `island-test` 22 tests now); `npm run lint` 0 errors 0 warnings; `npm run typecheck`
  clean; `world-same-test` WITHOUT `--save`: the old map is as it was. `SEEDS=4,5,6` and `7,8,9 node tools/worldgen-test.js` pass (the
  generator's files are untouched: its prints cannot have changed).
- A road's surface against its profile, 105 thousand places (middle line and both lanes): 16 are more than 10 cm off (0.19 m at most),
  all where two roads meet at two slopes; `island-test` holds it under 0.25 m everywhere and 5 cm at 499 of 500.
- The roads of seeds 2..12 were built too (not the game's: `ISLE.seed` is 1): one or two corners a seed stay sharp where the legs are
  too short (`W.roadNotes` says which); seed 1 has none.

## Decisions the agent took (the owner confirms or changes)
1. **The generator is not changed; the island's builder rounds the corners** (`island-ways.js`). So the prints of the 60 seeds stand, and
   the picture-maker (`render.mjs`) still shows the generator's sharp corners, not the game's bends.
2. **A hairpin is a loop that swings out first** (the legs bend away, then an arc of 15 to 48 m round further): a plain arc between the
   legs is shorter than the corner it replaces, and at the pass's full grade that would be 16% in the bend. The loop is as long as the
   climb needs; its two legs are a bed's width apart where it leaves them (they lie at two heights). 12 loops on the pass, 2 on МИД's road.
3. **Widths**: Tract 10 m, old/side/tunnel 9/8/9, track 5, railway 4.5 (`ISLE.roads.w`). The bed is level 6 m past the carriageway each
   side: the ground is a mesh of 4 m, a narrower shoulder and the carriageway's edge would sag. Cut and bank slopes 1:2.
4. **The railway is a road of `W.roads`** (`rail: true`), its embankment 1 m over its line, down at the height of a road it crosses (its
   own grade there up to 0.8% over the generator's 4%). Its fallen bridge is a gap of 800 m with nothing drawn.
5. **A fallen-in tunnel is not a road**: each end is a short dead road into the hillside (`mouth: true`, 20 m: the hill rises too slowly
   for more rock over it), shut by a wall of `W.solids` 6 m thick and the road's width + 8 m each side. One may walk round it onto the
   hillside behind: there is nothing there, the cliffs' belt is above.
6. **`mines:0` is left out** (a side road of 300 m weaving over the Tract inside one bend): `W.roadNotes` says so. And `ring:1` begins
   where it crosses the Tract's last loop, not 130 m before (it ran beside the Tract there).
7. **The street is off by `W.street = false`** (`traffic.js streetLife`): no drivers, so no crimes and no police. The test's own driver is
   the game's (`newDriver`, `driverPedals`, a goal 150 m ahead on its route).
8. Rivers have no beds yet, so a bridge over a river stands 1.3 - 2.4 m over the ground (2.5 m over the generator's water level).

## Not done, known
- Not seen on a real video card, nor by the owner. Two roads' surfaces at one meeting lie 6 mm apart: far off they may flicker there.
- A deck has no lamp, no kerb; the rift's bridge stands on piers 190 m tall (a look's task); the tunnels' portals stand in a shallow hollow.
- The far land (a point every 40 m) does not show the roads past the loaded kilometre.
- `mid-in` ends 360 m from МИД's middle (outside the spire's wall); `to-throne` goes on to (0, 800).
- A dirt track begins on the `reeds` bridge's head (the generator's meeting): its bed is banked up to the deck there.
- `CLAUDE.md` is at 199 lines: not touched. One rule worth a line when there is room: «never `prettier --write`: the repo has no
  prettier config, it rewraps a file to 80 columns» (the agent did it once and wrote both files again).
- Scratch copies to delete (the agent may not): `backups/stage2/island-roads.client.js`, `backups/stage2/xfer-roads.tgz` (52 MB).

## Next step: slice 3 (forest and beds)
- The forest: `shared/island.js OF_BIOME[BIOME.forest]` `'taiga'` -> `'forest'` turns the game's forest on; `forest.js` already asks
  `W.roadClear(x, z, F.road + r)` and `W.riverAt`, which answer now; `W.clearVeg` is there for the places. Check `forest-test`'s kind of
  checks on the island (a car drives a road through it), and the mouths' walls (`shutTunnels`) against trunks.
- The beds: cut them in `island-land.js bare()` BEFORE `W.bedAt` (a road's bed lies over a river's: `bedAt` gets the land with the bed
  in it and, under a deck, leaves it alone unless it stands over the deck). `W.decks` and `rd.deck[i]` say where a river passes under a
  road; `rd.ford[i]` where a track goes through it (the bed there is at the generator's water level: keep a ford's bottom no deeper than
  `ISLE.wade`). After the beds, look at `island-test` «a road's surface is its profile» and the bridges' heights over the ground.
- For slice 4 (the places): `W.roadNear(x, z, R)` gives the road by a place and its way (`tx, tz`); a place on the Tract should be
  levelled AFTER the beds with the road's own height (`rd.hs`); `W.roads` ends that are dead (`coast`, `portal`, `cape`, the dirt
  tracks) end at the plan's places and doors; turning the street on is `W.street` (and `police.js bust()` then needs a station).

---

# Slice 3 (forest and beds): progress

Agent: Fable 5.2, 16 Nov 2026 (the owner asleep; the decisions below are the agent's, hers to confirm).

## What exists (the Sim's side; all proved by `tools/island-forest-test.js`, 16 tests, in `test:fast`)
- `shared/island-rivers.js rivers(W, G)` (new; called first in `buildIsland`): `W.rivers` (the generator's lines, their corners cut twice:
  the page draws these very lines), `W.riverAt` (now also `half`: to the bed's edge, `side`: which bank), `W.riverCut(x, z, h)`: the beds.
  A bed is a bowl across (`ISLE.river`: 1.6 m + 0.07 x its width deep in the middle, 3.2 m at most), up to the water's level 2 m past the
  water's width; from there the bank rises, steeper and steeper, the land cut down to it; low land by the bed is raised to the water (a levee,
  at most 1.2 m: a waterfall's lip is left). The first 60 m of a river are shallow (one walks round its head).
- `shared/island-land.js`: `ledged()` exported; `bare()` = the generator's smooth land -> the belt of cliffs -> `W.riverCut` -> + the west wall;
  under the west cliffs the sea's bottom lies 8 m lower. `W.wall` (its line). `W.vegCell`: by the wall every sheer cell of the mesh is rock.
- `shared/island-water.js`: the rivers moved out; `W.waterAt` knows a river's water in its bed and the sea's level 60 m inland (the land's
  smooth curve dips under the sea by the shore); `W.clampEdge` leaves a body on a bridge's deck alone, and puts a body it moved onto the bottom.
- `shared/island-roads.js overRivers()`: a bridge is a deck over the whole bed and 10 m of each bank (the generator's is a cell long: its
  abutments stood in the water); a track through a bed is a ford 0.3 m under the water; a way that ends on a deck over a river has no abutment.
- `shared/island.js`: `W.biomeW(x, z).forest` is the generator's forest map, smooth between its cells (0.3 of it is half forest: the game's
  forest begins there; a forest cell's ground kind is its land's own); `W.biomeAt` says 'forest' where that is over a half; `W.zoneAt`:
  'water' under water, 'village' within `ISLE.places.clear` m of a place of the plan, else the land. The start is found before the forest grows.
- `shared/config/island.js`: `shore`, `river`, `forest`, `places.clear`, `wall`.
- Not touched: `forest.js`, `trees.js`, the generator.
- `shared/island.js` also: a place of the plan is a clearing: within `ISLE.places.clear` m of it (by its kind) the forest's share is 0
  (so no trees, no forest's haze, no leaves), coming back over 40 m outside it.

**State (final for this session): slice 3 is built and proved by tests and headless pictures; the owner has not played it. Slice 4 is NOT begun.**

## What exists (the page's side)
- `client/island.js`: the rivers' ribbons are the Sim's own lines (`W.rivers`), at the water's level, 4 m wider than the bed each side (the
  banks hide what is too much); the meshes are named `island-water`; the far land has no haze of its own any more.
- `client/island-roads.js`: no surface is drawn where a track goes into a ford (it lies under the water).
- `client/terrain.js addGrass`, `client/grass.js ask`: no grass under the island's water (`W.waterAt &&`: the old map has none, its picture is as it was).
- `client/island-haze.js islandHaze()` (new; `client/game.js` calls it after the look's shaders are worded, only on the island): THE HAZE'S
  SEAM. One rule in the fog's chunks for every thing of the picture: a point over 70 m above the sea and further than 200 - 300 m from the
  camera goes back from the scene's fog towards its own colour, wholly over 190 m (only the thin haze of the great distance is left). The
  land round the camera and the far land now take the same chunk: the nearer is never hazier than the further at the same height, the pale
  ghost at the rim's foot and in the gorge is gone (`island-forest-sheet.jpg`: before / after). Worded once before any shader is built.
- `tools/headless/island-shots.mjs`: places `forest-*`, `river-*`, `ford-close`, `lake-shore`, `wall-*`; `tools/headless/gl-probe.mjs`: `AT=<road>`
  puts her car on a road in the middle of its longest run deep in the forest (`AT=N` on the old map, `AT=tract`, `AT=moon` on the island).

## Decisions the agent took (the owner confirms or changes)
1. **Every river is a barrier** (the narrowest is 6 m wide: «wider than a few metres» is all of them): 1.5 m deep at the shallowest middle,
   crossed by a bridge, a ford (3 of them, on the dirt tracks) or round its head (its first 60 m are shallow). In the water a body is carried
   up the bottom along its own bank (the bottom rises upstream too): she does not get across.
2. **The west cliffs stopped nobody, with or without wading**: their plateau (130 - 160 m, its sides 0.4 steep) is walked and driven over
   (measured before the wall: of the arcs round МИД every 100 m from the rim's foot to the shore most were passed northward on foot and on
   wheels; the others were stopped by a river on the plateau or by the sea, none by the cliffs). The task said «deep water at their foot»;
   that alone would not shut the way. So: **a wall of rock** (`ISLE.wall`): a fin 90 m high, sheer (4 m a metre), along the bearing 181.5
   degrees from the rim's face across the plateau and 40 m out into the sea, every sheer cell of the mesh by it a wall of `W.col` (as the
   rim's face is); AND the sea's bottom under the cliffs' shore 8 m lower (deep 1 - 2 m off the waterline). No road and no river crosses
   that bearing. Proved: 48 runs northward (arcs every 150 m from the rim's foot to the shore, and along the shore itself), and runs straight
   at the wall from both sides all along it: none passes. It is a plain dark wall to the eye: its look is a later task.
3. **Bridges were lengthened in the island's builder, not in the generator**: a deck over the whole bed and 10 m of each bank.
4. **`W.waterAt` says the sea's level up to 60 m inland**: the land's smooth curve dips under 0 by the shore where the generator's cell is
   land; such ground was a dry pit under the drawn sea (seen when the cliffs' foot was deepened).
5. **The forest's kind of ground**: a forest cell's ground is its land's own kind; the share of 'forest' in the colours is the generator's
   forest map. All tall trees are the old forest's golden ones (`kind: 'gold'`): no other kinds were added (birch, pine, palm by land: not done).
6. **The plan's places are clearings already** (else the start stood among trunks and her car could not leave): `ISLE.places.clear`.
7. **The haze**: heights are over the sea (70 / 190 m), not over the camera: the lowlands keep the old haze whole, the rim, the pass, МИД's
   peak and the west wall stand clear. Things on high ground (a road's surface, a tree over 190 m) are not hidden by haze before they are
   left out at the haze's far edge (`far-cull.js`): they come in clear there. The forest lies lower (few trees stand over 150 m).
8. `tools/island-test.js`: «her car drives off from the start» now turns the car round first (a river runs 25 m ahead of it); «under the
   gorge's bridge» walks under it where no river is; «the land is smooth» skips the west wall.

## Measured (16 Nov; the owner's computer but for the pictures)
- `buildIsland`: 1.66 - 1.73 s (was 1.6 s). Trees on the island: about 2.2 million (150 a cell of 64 m deep in the forest, 46 at its edge),
  made a cell at a time when asked for. Forest by land: hope 30%, meadows 23%, bay 12%, canyons 7%, moon 73%, steppe 10%, swamps 46%, ash 22%, sky 14%.
- Rivers: 53, the shallowest middle 1.53 m (off the fords and the heads); the bank under the water at 7 of 39 670 edges. Lakes: 8; past the
  water's edge the land lies under the level at 4 of 2832 places.
- Headless Chrome, `mid`, 40 s of driving and turning the camera, her car put deep in the forest:
  | where | draw calls a frame | triangles a frame | shaders built after the first frame |
  |---|---|---|---|
  | the island, the Tract in the forest | 58 - 68 | 503 - 555 thousand | 0 |
  | the island, the Moon forest's road (the thickest) | 60 - 64 | 443 - 490 thousand | 0 |
  | the island, the Tract in the forest, `?look=high` | 65 | 674 - 766 thousand | 0 |
  | the old map, the forest road N | 69 - 111 | 405 - 709 thousand | 0 |
  No error of the page in any picture (`low` look and `?look=high`).
- Every file of `test:fast` passes, one by one (38: `island-forest-test` is new, 16 tests, 14 s); `npm run lint` 0 errors 0 warnings;
  `npm run typecheck` clean; `world-same-test` WITHOUT `--save`: the old map is as it was; the old `forest-test`, `trees-test`, `look-test`, `page-test` untouched and passing.

## Not done, known
- Not seen on a real video card, nor by the owner.
- Only golden trees; no small plants on the island (`W.vegCell` gives the cliffs' rock only).
- A river is cut by straight stretches of 5 m, the ground is a mesh of 4 m: the banks are jagged from near (`river-across` in the sheet).
- A waterfall's lip into the rift: the water's ribbon hangs over the edge for a few metres (the land falls away beside it).
- Where a river runs under the forest's edge its bank is cut through the trees' ground: a trunk may stand on a bank's slope (never nearer
  than 6 m to the water).
- The rivers' beds are not in the far land's picture beyond what its 40 m points catch.
- The west wall is a plain grey fin; from the sea it is not seen behind the cliffs' own bend.
- The painted look's grass still grows on beaches (slice 1's gap; under water it does not any more).
- `CLAUDE.md` is at 199 lines: not touched. Worth a line when there is room: «on the island a thing's haze is `client/island-haze.js`: never give a material a fog of its own».
- Scratch to delete (the agent may not): `_to_delete/xfer-forest*.tgz` (59 MB), `backups/stage2/slice3/` (copies before the edits).

## Next step: slice 4 (the places). What it needs from slice 3
- **Where a place clears the forest**: `ISLE.places.clear` (m by a place's kind) and `fade`; `shared/island.js` `placeBy(x, z)` gives the
  metres to the nearest place's edge: `W.biomeW().forest`, `W.zoneAt` ('village' inside) and so the forest, the leaves, the haze and the
  creatures' places (`monsters.js place()` skips 'village') follow it. A place with its own shape: give `clear` a list of its own, or call
  `W.clearVeg({minX, maxX, minZ, maxZ})` BEFORE `growForest(W)` in `buildIsland` (the forest reads `W.noVeg`, `W.camps`, `W.cars`, `W.ponds`
  when a cell is first made). A house's walls go into `W.solids` before `growForest` too: no trunk within 1.6 m of a wall.
- **The start** is 14.6 m beside the Tract, a river 25 m ahead, the Tract's first bridge 70 m on: lay the town's ground and her car by the
  road (`W.roadNear(x, z, R)`), not into the river's bed (`W.riverAt(x, z, R)` says how near its water is, `.half` its bed's edge).
- **Dry level ground for a place**: `W.waterAt(x, z) > W.groundAt(x, z)` is «under water» (sea, lake, river's bed); `W.zoneAt` says 'water'.
  A place levelled into the land: do it in `island-land.js bare()` after `W.riverCut` (as the west wall is added), or as a road's bed is (`W.bedAt`).
- **Packs by their lands' tiers**: the rivers part the lands now: a pack's home should not straddle a river (a creature is kept out of deep
  water by `W.clampEdge`, as she is); the west wall parts hope from the swamps; `W.riverAt(x, z, R).side` tells the two banks apart.
- **The doors and the portal** stand in clearings of 30 m; the six doors' and the portal's places are `G.places` kinds `door`, `portal`.
- The haze: a new material of a place needs nothing (the chunks are the island's); a material that REPLACES `#include <fog_fragment>` loses the rule.

---

# Slice 4 (the places): progress

Agent: Fable 5.2, 16 Nov 2026 (the owner asleep; the decisions below are the agent's, hers to confirm). The agent was stopped once
(a restart, 06:24 UTC) and went on at 09:10 from this note.

**State (final for this session): slice 4 is built and proved by tests and headless pictures; pieces 1 - 4 are done, piece 5 is its fallback
(a stone that says the way is not open: Warsaw is not built). The owner has not played it. Slice 5 is NOT begun (it needs her word first).**

## What exists (the Sim's side)
- `shared/config/island.js`: `ISLE.sites` (the template's numbers by a place's kind), `ISLE.dens` (where the dungeons lie), `ISLE.packs`.
- `shared/island-places.js` (new): `sites(W, G)` finds each town's, village's and camp's lot by its road (the cheapest place along the road
  within 240 m of the plan's place: dry, off the rivers, under the cliffs, nearly level, no bridge beside it, room for all its houses) and gives
  `W.lotCut` (the lot levelled into the land at the road's height, meeting the land over 20 m; `island-land.js bare()` asks it after the rivers'
  beds, the roads' beds are cut into that); `settleSites(W)` puts the houses' walls into `W.solids` (before the forest), the board's two posts
  (small walls), the waiting car into `W.cars`, and gives `W.riseAt(x, z)`. `W.sites`: 18 places.
- `shared/island-doors.js` (new): `doors(W, G)`: the six dungeons laid by `shared/world/dungeon.js dungeons(C, lay)` (a new second argument:
  where the first one's west edge is and where each way in stands; the old map calls it with none and is as it was) past the island's east edge
  (x from 10 600 to 17 980, out at sea), each door at the plan's place (`G.places` kind `door`), looking at its road; the way out brings her
  back 4 m before the door. It wraps the island's own `W.waterAt`. And the Warsaw stone (below).
- `shared/island-packs.js` (new): `packs(W, G)`: `W.packs` from the generator's `G.packs` (270; 4 moved to the free place nearest, none left out).
  `shared/monsters.js place()`: a map with `W.packs` has them stood by `own()` (their luck a stream of their own); the room's `Herd` inherits it.
- `shared/map.js riseOf(W, x, z)`, `shared/life.js rise()`: she rises where `W.riseAt` says (the old map has none: where the game begins, as before).
- `shared/dungeons.js`: a ring of the map marked `closed` takes her nowhere and tells `wayShut` (`client/hud.js SAY`: «<имя>: путь пока закрыт»).
- `shared/island.js buildIsland`: `rivers, land, roads, water, sites` (before the first height is asked of the mesh) ... the walls, the spire,
  the tunnels, the start, `settleSites`, `packs`, `doors`, the forest, the trees. A place's lot is a clearing too (`ISLE.sites.zone` past it).

## What exists (the page's side)
- `client/island-places.js buildIslandPlaces(scene, W)` (new; called by `client/island.js buildIslandView`): a place's houses (plaster box, gable
  roof, door towards the yard, windows; a camp's huts), its yard (trodden earth), its board (the name on both faces, one picture of all the
  names): 3 things of the scene a place (54), 3 materials, 2764 triangles in all; no light, nothing made later.
- `client/world-map.js`: the places' names on the map (M). The dungeons, their doors and the Warsaw stone are drawn by the game's own
  `client/dungeon-scene.js`, which draws what `W.dungeons` and `W.portals` hold.
- `tools/headless/island-shots.mjs`: places `place-*`.

## Decisions the agent took (the owner confirms or changes)
1. **A house is one box along the map's axes**, whatever way its road runs (the houses stand on an arc round the yard, open to the road). A wall
   askew is a row of small boxes, and a body pushed out of one stands in the next (CLAUDE.md); one box is one clean wall.
2. **The lot lies by the place's nearest driven road, on either side of it**, up to 240 m along it from the plan's place, where all its houses have
   room. Город Надежды's lot lies ACROSS the Tract from where she starts (54 m from the plan's place: a river runs on her side), with 6 of its 8
   houses (a second road crosses the lot). The start itself (`W.start`, her car) is where it was.
3. **Her own car is the car that waits at the start**; every other place has one more car of the map on the shoulder (hub: sport, town: sedan,
   village: taxi, camp: truck). 17 + hers = 18.
4. **She rises in the place nearest to where she fell** (straight line), on her side of the ring of mountains (a fall in the crater never throws
   her out of it); fallen in a dungeon, by the place nearest to its door. Not «the nearest she has reached»: that needs a kept word (her places
   reached) in `shared/save.js` and `server/players.js`, which keep no place today; the rule chosen is a pure function of where she fell, so the
   server's game and the page's foresight agree with nothing new on the wire or on disk. In Город Надежды she rises where the game begins.
5. **Safe = nobody stands there and nobody is led there**: the old map has no rule that stops a creature at a village's edge (monsters.js only puts
   no pack in one), so none was added; the generator keeps packs 600 m from a town and 1300 m from the start, a creature is led 48 m.
   The test holds every pack's home further from a place's edge than a leash.
6. **The dungeons lie past the EAST edge at sea** (x0 10 600: the generator's square ends at 10 000, the sea is drawn to 24 000). A door on its
   road's very end (the caves', the throne's) stands on the road, looking back along it.
7. **A pack's level**: the share of the way through its land along the player's way round the island (its arc's bearings), in the first land by how
   far from the start, in the rift's heart towards МИД; clamped to its tier's band. So Рассветная бухта's packs are 18 - 20 (the plan says to
   24, tier D ends at 20), Лунный лес 35 - 40 (to 44; C ends at 40), Топи 52 - 55 (to 59), Пепельные поля 71 - 75, **Небесные руины all 75**
   (the plan says 80 - 89; tier A ends at 75). The plan's levels and `BANDS` do not agree: the owner's call (raise the bands, or the lands' tiers).
8. **Warsaw is NOT built on the island: a stone that says «путь пока закрыт»** (piece 5's fallback). Why: see «What Warsaw needs».
9. `tools/island-online-test.js`: the car's test drives 100 m south of the start (where it circled before, Город Надежды's houses stand now;
   a crash into a wall is not what it measures); the room's test says the room HAS the island's packs and dungeons.

## What Warsaw needs (not done)
- `shared/world/real-city.js realCities(C)` lays Minsk AND Warsaw at fixed places of `config/minsk.js`, `warsaw.js` (x −21 000: in the island's
  sea, but its west half past the drawn sea), adds their streets to `W.roads` (`city: true`; the island's road drawer, `roadsPrint` and the tests
  go through every road), asks `W.hubs`. It needs: one city laid at a place given; the island's `W.roads` readers told to skip `city` roads.
- `shared/home.js settle(W)` (the square, the packs in the parks, 6000 parked cars) reads only `W.realCities`, `W.roads`, `W.col`: it would work;
  `monsters.js own()` must then add `W.home.packs`; `traffic.js parkedLife` is called after `W.street === false` returns: move it before.
- Nothing walks her through a real city's portal today (dungeons.js takes only rings with `di`; game.js does not draw the real cities' portals):
  a way there and back is new code (the `closed` ring is where it goes: give it `to`).
- The page: `buildRealCities` is already called on the island; under the island's haze and sea it has never been looked at.
- `buildIsland` would take the real city's build on top (measure it on the old map first).

## Besides the places: three hitches of the island found by the pictures and cured (the page's side)
- `client/dungeon-scene.js warm()` (called once from `game.js`): a portal's ring and a dungeon's rock are hidden while the camera is far, so
  neither `prewarm.js` nor `first-sight.js` saw them, and their shaders were built in the frame she first came to a door (3 programs) or into a
  dungeon (5; on the old map too, measured). Now built in the background as the game begins (`compileAsync`). On the old map as well.
- `client/monster-looks.js warmLooks()`: a creature's model has its shader built when the model has come, not when a creature is first seen
  (2 programs at the first fight: on the old map creatures stand by the start, on the island none does).
- Measured after both (headless Chrome, a walk start -> door -> into the dungeon -> a pack): programs 74 -> 74 -> 75 -> 75.
  **One is left: a shadow's shader (`depth`) built the first time she comes to a place's houses or into a dungeon**, whichever is first. Its
  cause was not found (a small thing that casts a shadow, put under the ground at the start, did not cure it; it is not the houses' material's side).

## Measured (16 Nov; the owner's computer but for the pictures)
- `buildIsland`: 2.0 - 2.2 s in a fresh Node (+0.6 s to load the modules); it was 1.7 s before the slice. The dungeons' plans take 0.2 s (as on
  the old map), the lots' search and the packs 0.2 s. (The lead measured 5.9 s once; not seen again: 2.2 s in every test's own print.)
  The first `new Sim(W)` on it takes 0.12 s (it stands 569 creatures), every next one 3 ms.
- 18 places (1 start, 1 hub, 8 towns, 5 villages, 3 camps), 88 houses, 18 cars of the map (17 waiting + hers), 270 packs (569 creatures;
  4 packs moved, none left out), 6 dungeons (2198 spots, stood only when somebody comes in), 13 rings on the island's land + the dungeons' own.
- A room's step, 16 players each by a pack of her level, 42 living creatures: 1.2 ms (a step is 16.7 ms). Nobody near: under 0.5 ms a step.
- Headless Chrome, `mid`, 40 s at the start in Город Надежды (her car on the Tract, the camera turning): 0 shaders compiled or linked after the
  first frame, no error of the page; 92 - 99 draw calls and 538 - 606 thousand triangles a frame (the forest's edge is in the picture).
  The pictures at the places: 44 - 87 draw calls, 221 - 527 thousand triangles. No error of the page in any of the 15 pictures.
- Every file of `test:fast` passes, one by one (39: `island-places-test` is new, 19 tests, 5 s); `npm run lint` 0 errors 0 warnings;
  `npm run typecheck` clean; `world-same-test` WITHOUT `--save`: the old map is as it was; `deploy-test` passes.
- Pictures: `island-places-sheet.jpg` here (15 places: the start, the yard, a village, a board, a town, a town from over it, the hub, a camp,
  three doors, a dungeon from inside, the Warsaw stone, a pack, the map).

## Not done, known
- Not seen on a real video card, nor by the owner. One shadow's shader is still built at the first houses (above).
- **Warsaw** (piece 5): a stone only. The stone looks like an open portal (the same ring and vortex): its look is a later task.
- The houses are plain shapes made by code (boxes, gable roofs): their models and textures are Higgsfield's task (CLAUDE.md «Higgsfield first»;
  nothing could be fetched this night). No lamp, no fence, no people; a camp has no fire. A house's door opens nowhere.
- Город Надежды's houses stand across the Tract from where she begins, 45 - 90 m off; a second road (the coast's) runs through its lot.
- A place's yard is a round of earth 5 cm over the level lot; where another road's bed crosses the lot (Город Надежды) the yard lies by it.
- The far land (a point every 40 m) does not show the lots. The map (M) shows the places' names, not the doors'.
- The plan's levels and the tiers' bands disagree (decision 7): Небесные руины' angels are all of level 75.
- `W.street` is still false: no traffic, so no police; a waiting car is the only car besides hers.
- Online: a creature's blow, the dungeons and the doors work as on the old map; pets, invasions and drops are not online (as on the old map).
- The new event `wayShut` goes over the wire as any event does (its kind and its name inside `news`): no word of the wire changed, `PROTOCOL` is as it was.
- `client/dungeon-scene.js` and `client/monster-looks.js` now call `renderer.compileAsync` once a thing: a browser without
  `KHR_parallel_shader_compile` (the headless one) prints three.js's warning for each (about 80 lines in the console, harmless).
- `CLAUDE.md` is at 199 lines: not touched. Worth a line when there is room: «a thing hidden while far (`visible = false` by its own update) is
  seen by neither prewarm.js nor first-sight.js: build its shader at the start (`dungeon-scene.js warm`)».
- Scratch to delete (the agent may not): `_to_delete/xfer-places.tgz` (52 MB), `backups/stage2/slice4/` (copies before the edits).

## What was found in the players' records (for slice 5)
- `shared/save.js` (the browser's record, alone): `v, lvl, xp, cards, worn, pity, pet, cls`. **No place, no position, no car's place.**
- `server/players.js` (online): `{v, lvl, xp}` a player. **No place.** So the switch breaks no record: a player comes in where the game
  begins on whichever map, with her level. (Her level decides which tiers she sees: on the island the first land is levels 1 - 10.)

## Next step: slice 5 (the switch). STOP: the owner's word first (STAGE2-TASK.md). What it needs
- The default: `serve.js mapName()` and `client/island.js mapName()` say `'world'` unless `MAP=island`; `shared/island.js MAPS[0]` is the default;
  `shared/sim.js` `new Sim()` builds `buildMap()`; `deploy/` starts the service with no `MAP`. The deploy must pack `shared/worldgen/`, `shared/island*.js`.
- The old tests stand at places of the old map by name: `tools/lib/creatures.js` (`FIELD`, `X0`, `Z0`, `HOUSE`, `W.spawn`: the airfield's runway,
  a house of the old city), `tools/sim-test.js` (`BRIDGE`, `HILL`, `ROCK`), `warsaw-test.js`, `dungeons-test.js` (the row by МИД), `online-test.js`,
  `pet-test.js`, `monsters-test.js` (the show, the cities' rings), `forest-test.js`, `trees-test.js`, `streets-test.js`, `floors-test.js`.
  On the island: a flat open field for the fights is a place's lot or the salt lake (`SALT`); a house is `W.sites[k].houses[0]`; a bridge is
  `W.decks`; a hill `W.slopeAt`; the doors `W.portals` by `id`; a pack `W.packs` by `city` (its land's key).
- What of the old world would be dead: `shared/world.js`, `shared/world/*` but `dungeon.js`, `dungeon-data.js`, `util.js` (and `real-city.js`,
  the two cities' data, `home.js`, `floors.js` unless Warsaw is laid by the island), `shared/gta/decor.js`, `hq.js`, `roadside.js`, `metro.js`,
  `mountain.js`, the page's `scene*.js`, `farmountain.js`, `hq-view.js`, `gta-scene/*`, `real-city-*.js`, `night-lights.js`' city part,
  `tools/world-same-test.js` and its print. Deleting files: ask her first.
- The show of every kind (the old airfield's row), the starter pack by the start, the police's station, traffic (`W.street`), the shop's kiosk:
  each is a system that stands on the old map's places and has none on the island yet.
- Warsaw: «What Warsaw needs» above.

## The deploy of the island (16 Nov, 15:10): prepared, the owner runs it
The owner asked to deploy the island before slice 5 and before playing it herself (she moved the bar of STAGE2-TASK «Ready»). Prepared:
`deploy/setup.sh` writes `Environment=MAP=island` into the service (the public server plays on the island; its page and room build it);
`tools/deploy-test.js` checks it. Tried as the public server on her computer (`PUBLIC=1 ONLINE=1 MAP=island`): the page says
`data-online="1" data-map="island"`, nobody is the developer, F8's keeper refuses (403), a player comes in at /ws and gets 20 snapshots a
second; the server holds 264 MB (the old map: 341 MB). Back to the old world on the server: take the `MAP=island` line out of setup.sh and
deploy again. The agent did not run the deploy (CLAUDE.md: never).

## Trees: no swap (16 Nov, evening)
The owner: «the swap of the trees catches the eye as I drive up». It was `client/trees.js`: a 128 m block drawn whole within 90 m and as
plain stems with flat-coloured blobs further (a share of its trees), a whole block changing at once.
- **What is drawn now** (mid, high, ultra; `low` keeps the old picture: `PRESETS.low.plainTrees`): a far tree is the near tree seen from afar.
  Its crown is one flat piece turned to the camera whose picture is drawn ONCE, when the kind's own picture has come, from that kind's real
  crown seen from its side (four trees a kind, all the kinds in one picture, a kind a row: `TreesView.drawFar`, a render target of 1024 x 1280);
  it has the tree's own tint, the near crown's width and height, and is mirrored for half of the trees. Its stem is a strip turned to the
  camera of the trunk's place, lean, width and colour. Both are in ONE call a block for all its kinds, and EVERY tree of the block is in it
  (no share is left out near; on `mid` the far share thins a tree at a time between 40 and 260 m past the near reach).
- **How one becomes the other**: by each dot's own distance, never by the block. Over a band of 30 m (50 - 80 m on high) the near tree (trunk,
  crown, the fallen leaves under it) thins out in screen dots and the far one thickens in the very dots it left (`tree-shapes.js fadesFar`,
  `farLook`). The words are in the materials from the first frame, the distances are uniforms: no shader is built on the way. A block whose
  near things are not built yet shows its far trees whole (no hole at any speed). At the far edge (the graphics' `vegR`) the trees thin out
  in dots over 90 m instead of a block appearing at once. Far trees cast no shadow (as before) and take none; a far stem takes 0.3 of the sun.
- **Tried first and dropped**: the near crowns themselves at every distance. It looked right but filled about twenty times the far blobs'
  area with see-through leaves: the software renderer took 3.5 s over the trees of a frame where it had taken 0.5 - 0.8 s.
- **Measured** (headless Chrome, island, high, `?look=high&time=12`; the machine was shared, so few frames):
  - `tree-approach.mjs` (new: her car on the Tract before the first long forest, a picture every 5 m from 200 to 40 m) + `tree-approach-sheet.py`
    (the change of the coarse picture between two frames; `jump` = a step over the mean of its two neighbours): before, the largest jump 1.72
    at 110 - 105 m (the block swapping, plain to see in the strip); after 1.21 at 180 - 175 m, no step over 1.5, no frame where the trees
    change look. 0 shaders built on the way, no error of the page. The sheet: `tools/headless/out/trees-approach-sheet.jpg` (before | after).
  - The same frames: 72 - 84 draw calls after, 73 - 82 before; 733 - 784 thousand triangles after, 894 - 960 thousand before (-17 %).
  - `gl-probe.mjs 20 high`, `AT=tract`: straight 52 -> 54 draw calls a frame, 631 -> 627 thousand triangles; sweeping 56 -> 60 calls, 676 -> 678
    thousand triangles; 0 shaders compiled or linked after the first frame, before and after. A block with its near things costs one call
    more than it did (its far trees stay drawn beside them): +2 - 4 calls a frame.
  - Software time over the trees alone, 120 m before the forest: about 0.9 s a frame after, 0.5 - 0.8 s before (a far crown's piece is
    bigger than the blob was): the fill of the far trees is somewhat dearer, their triangles six times fewer.
- **Tests**: `page-test` (new asserts: every block in sight draws its far trees in one call, the near and the far change places by the same
  distances, the plain picture on `plainTrees` and back), `island-page-test`, `trees-test`, `forest-test`, `island-forest-test`, `look-test`,
  `first-sight-test` pass; lint 0/0; typecheck clean.
- **Not done**: `gl-probe` `AT=moon` and `AT=N`, `tree-probe` counts, and the AFTER strip on the old map (the before one was taken: the old
  picture swaps there too) did not finish in time on the shared machine: the oak's, pine's, birch's and palm's far crowns were NOT looked
  at in a picture (the same code as the gold one's; a far block on the old map is one call, as before). Not seen on a real video card: the
  dots of the band at her resolution, the cost at 360 Hz. The trunks' and crowns' shadows stay whole through the band. The numbers to turn:
  `WOOD.band`, `lead`, `edge`, `thin`, `far` (`client/trees.js`).
- Scratch to delete (the agent may not): `_to_delete/xfer-trees.tgz` (52 MB), `backups/trees/` (copies before the edits).

# Slice 5 (the switch): done, 16 Nov 2026
The island is the default (serve.js mapName, island.js MAPS/mapOf, new Sim(), client/island.js mapName); the old world behind
MAP=world (start-world.bat). Tests of the game's rules are played on the island at places found by what they are
(tools/lib/isle.js); the street, the drivers and the police on the old map (tools/traffic-test.js, new, in test:fast);
pet/progress/monsters use the old map only for invasions, cities, the airfield (OLD.). Players' records keep no place
(save.js, players.js read). PROTOCOL unchanged. On the server: Environment=MAP=island stays; back to the old world there is
Environment=MAP=world. What is dead: DEAD-OLD-WORLD.md.
Known: invasions never come on the island (raid.js needs a city); the island's page still loads Warsaw's and Minsk's data
(static imports). Not moved: online-test, online-cars-test, dungeons-test, page-test (old map by name).

# Stage 3 «А», 16 Nov 2026: each land its own ground and its own things
Ground: shared/island-ground.js (drawing-only, 14 grounds), client/island-ground.js (LOOK, texture array of 14 Higgsfield
pictures made seamless by tools/textures/island-ground.py), near chunks and farLand share one colour function; old map's
low look pixel-identical. Props: 10 Higgsfield (Tripo) models fitted by tools/hf/props.py (two LODs, glow masks),
33.7 thousand placed by shared/island-props.js (walls in W.solids, added once at build), drawn by client/island-props.js.
Tests: island-ground-test, island-props-test (in test:fast). buildIsland ~+0.7 s for the props.
Next: tree kinds per land (crowns moon/willow/blossom/acacia, charred bark in tools/hf/raw/tex/island/); the moon forest
still wears the autumn trees. Not yet seen by the owner on her video card.

# Tasks, 16 Nov 2026 (Opus): the first 20 levels' stand-in chain
shared/quests.js + config/quests.js: reach the village of Hope (a new heroine stands 400 m out, facing it), the elder's
talk (plain lines, client/quest-view.js), 15 wolves, 50 orcs. Kept in the save (quest: {i, got}; an older record of a
heroine who has played starts at the wolves). Alone only: online kills are the room's (server/room.js), not wired yet
(PROTOCOL untouched). Next: the talk as a scene «as in San Andreas»; big lakes instead of narrow rivers.

# Stage 3, step A (ROADMAP «А»), 17 Nov 2026: the island rebuilt by plan v7
Task: `tools/worldgen/STAGE3-TASK.md`. The plan: `tools/worldgen/plan-v7.py`, `world-plan-v7.jpg`. Originals of every file
changed: `backups/stage3/` (40 files). PROTOCOL unchanged; players' records keep no place (nothing to move).

## What changed
- The generator. `shared/config/worldgen.js`: МИД at `MID = p(10, 3)` (not at 0, 0): `polar`, `fromMid`, `roundMid` measure
  from it; the coast (`ISLAND`: nothing within `mid` 2.6 km of МИД is sea; the half-ring's ends stick `cape` 300 m out into
  the north sea); `BAY` (the sea bay from the east, an ellipse turned -18°); the lands' `where` as boxes and rounds in plan km
  by v7's ZONES (the LANDS' numbers are as they were); one lake (`LAKES`); `WAY_LIST` by v7's TRACT; 12 `PLACES`, `DOORS`,
  `PORTAL`. Gone: RIVERS, VALLEY, RIVER, SPURS, CLIFFS, RING, STATION, the isles, the old places and camps.
  `shared/worldgen/terrain.js` (lands by `where`, the coast with the bay, the half-ring, the rift with a flat floor),
  `water.js` (lakes only), `cover.js`, `roads.js` (no ring, no river costs; a `through` bridge is laid straight across the
  land it names; side roads join roads, never the railway), `places.js` (`tractOf`; no station, no waterfalls), `index.js`.
- The island. `shared/island.js` (`W.rivers = []`, `W.riverAt = () => null` for the old map's askers; the start found along
  the Tract), `island-land.js` (the west wall gone; the capes: deep water at their foot, their sheer cells walls:
  `ISLE.ends`), `island-roads.js` (decks named by what they cross: `rift`, `bay`; no fords, no tunnels), `island-ways.js`,
  `island-water.js`, `island-packs.js`, `island-places.js`, `island-props.js`, `island-ground.js`, `island-doors.js`,
  `config/island.js`. `island-rivers.js` is an empty file now (nothing imports it: it may be deleted).
- The page: `client/island.js` (no river ribbons), `client/island-ground.js`, `client/island-roads.js` (three materials:
  no tunnels, fords, dirt).
- The tools: `tools/worldgen/render.mjs` (v7's lands and labels, the bridges, МИД at MID), `island-shots.mjs` (the lake, the
  bay, a cape; places found round МИД; the elder's words hidden), `lands-shots.mjs`, `gl-probe.mjs` (a comment).

## Tests changed (no rule weakened; the finders find their places by what they are)
- `worldgen-test.js`: «every river goes down» became «no rivers: the big lake at a level of its own, the bay a beach round
  it»; the reach test also asks that the Tract runs from the start over the pass to МИД; new: «the crater is walled» (the
  lands outside reach nothing of it but through the pass; the half-ring's ends stand in the sea).
- `island-test.js`: the cliffs' belt and the climbing tests run along the half-ring (it is not a ring any more); the
  driver takes the Tract over the bay's bridge, the pass and the rift's bridge to МИД's square (58 km); walking over both
  bridges, and under the rift's on its floor; the shut tunnels' test became «nobody walks, wades or drives round a cape».
- `island-forest-test.js`: the rivers' four tests and the west wall's two went with them; new: «the big lake is an edge,
  as the sea» and «the sea is deep at the capes' foot»; the Moon forest's track and ford became the side roads into the
  Moon forest and Берег Надежды's forest.
- `island-page-test.js`: the lakes (≥ 5 pieces, the big lake's water at its level over its middle) instead of the rivers'
  ribbons; the roads have 3 kinds and materials (the dirt went with the tracks); the places counted by the plan.
- `island-online-test.js`: the same lakes and shores instead of rivers, beds and the wall; the places counted by `PLACES`;
  the cars' field is found on open level ground near the start (100 m south of it is now the town's yard).
- `island-places-test.js`, `island-props-test.js`: «inside» and «МИД's peak» measured from MID; no spur, cliffs, rivers.
- `island-ground-test.js`: 8000 samples (the lands are wider bands now: 4000 found only 86 borders, the rule asks 100).
- `map-asks-test.js`: `riverCut`, `wall`, `tunnels` are gone from the island's own list.
- `sim-test.js` + `tools/lib/isle.js`: BRIDGE is a rift bridge (its deck over the rift's dry floor), the way onto it is
  given (`before`); ROCK is the face with the gentlest ground before it (else she walked up the ledge beside it).

## Decisions the agent took (the owner confirms or changes)
1. The heart is a round of 1.95 km round МИД (v7's HEART: 1.9); the rift round it has a flat floor (35% of its width), so
   its two bridges stand on dry ground and the bridge tests have a floor to walk on.
2. The bay's east half is longer (4.4 km against 3.4): on every seed the bay is open to the sea.
3. The Tract crosses the bay on a straight 3 km bridge on v7's line; it turns at camp «Запад» itself (a fork of two roads
   at 103° there threw the driver off the road); `mid` and `mid-e` (from the second rift bridge, by camp «Восток») both
   end on МИД's square.
4. Doors: kiev and throne at the half-ring's inner foot (4.3 km from МИД); msk stays at its plan point, outside.
5. Kept: the railway, as one line along the south. Removed: the old ring, the tunnels, the tracks, the station, the isles.
6. The salt flat at p(6.6, 8.5); yetis stand on uplands; a pack's level grows with nearness to МИД within its land
   (in the first land, with the way from the start).
7. The start: along the Tract within 200 m of Город Надежды's point, on the side away from its lot; her car and the
   dummies 3 m off every road. `ISLE.roads.sunk` 1.8 m (a deck's end goes into the ground), the heart's hoodoos every 330 m.

## Measured (17 Nov)
- On the owner's computer: `npm run lint` 0 errors 0 warnings, `npm run typecheck` clean; every file of `test:fast` passes
  (43 files, each run alone); `world-same-test` (no `--save`): all the same; `SEEDS=1,2,3,4,5,6 node tools/worldgen-test.js`:
  all 13 pass, prints 0cc8ee295251f926, dcc6dfae5f0de54e, c4329885d635f37b, f76599d714434543, 5417a3548fa9b588,
  38c1554b87f42927 (the same in the cloud).
- `buildIsland(1)` on the owner's computer: before 2381 / 2286 ms, after 1803 / 1749 / 1915 ms (the cloud: 3.7 - 4.0 s → 2.9 - 3.1 s).
- Seed 1: Большое озеро 4.83 km² at 35.0 m, the bay's shore a beach; 93 km of ways, the steepest 0.070, the deepest cut
  3.6 m; the half-ring whole over 221.5°; the crest 480 - 627 m, the saddle 241 m, outside at most 185 m, МИД's peak 260 m;
  from 5495 points outside nothing of the crater is seen; the Tract 57.7 km, 99% near a place; 125 side places, 64 wrecks.
- The island: 12 places, 6 doors and the portal; 58 houses; 290 packs; about 2.49 million trees; 40,739 things of the lands.
  The spire is seen from the start (816 m of it) and from the port (733 m). 24 runs round the capes (bearings 164° and 17°)
  on foot, wading and driving: none gets round; the sea there is at least 5.7 m deep.
- `gl-probe.mjs` (mid): at the start and on `tract-n` deep in the forest, driving and sweeping the camera: 0 shaders
  compiled or linked after the first frame. `island-shots.mjs`: 0 page errors.

## Pictures (this folder)
`world-gen-1.jpg`, `world-heights-1.jpg` (seed 1 from above), `plan-v7-vs-seed1.jpg` (the plan beside seed 1),
`island-v7-shots.jpg` (on the ground: the start, the lake, the bay's bridge, a cape, the pass, МИД's top).

## Not done, known
- Where `mid` and `mid-e` fork before the square their two beds blend: the carriageway's edge is up to 0.32 m off its bed
  there (the bed test passes such crowded places).
- The side roads mostly skirt the forest; few run through deep forest.
- The owner has not played it; only the proof places of `island-shots.mjs` were pictured, not its whole list.
- Could go (the owner's word; nothing was deleted): `shared/island-rivers.js`; `tools/worldgen/plan-map.py` and
  `GENERATOR-TASK.md` (the old plan); `world-gen-2/3.jpg`, `world-heights-2/3/2k.jpg` (the old plan's seeds).

# B5: the first zone's dress (Берег Надежды, Южные луга, the bay's west) - PART BUILT (17 Nov)

Stopped early (the owner's budget). What is on the device works and passes its tests; the look has had two rounds
of pictures, not the sheet beside the concept art. Task: `tools/worldgen/ZONE1-TASK.md`. Originals of every changed
file: `backups/zone1/` (same paths).

## Built
- Models and pictures: `tools/blender/zone-kit.py` → `assets/models/zone/{kit,windmill,tent,arch,slab}.glb`,
  `assets/tex/zone-kit.{jpg,json}`, `zone-kit-a.png`: 76 models, ONE texture array of 23 layers, one material family
  (`client/zone-kit.js`: near instanced / far merged / flora). Sheet of them: `tools/hf/sheets/zone-kit.jpg`.
- The Sim: `shared/config/kits.js` (`HOUSES`, `KITS`, `FLORA`), `shared/island-kits.js` (the engine: `W.kits`,
  `W.dress`, walls into `W.solids`, trees through `W.trees.plant`), `shared/island-kit-plans.js` (farm, homestead,
  fields, orc camp, wolf den, ruin, wisp stones, wreck, pier, windmill, watch, henge, hermit, ghost, race, wayside,
  cart, shrine, well, grove, stones, copse), `shared/island-kit-places.js` (a place's dress), `shared/island-flora.js`
  (what grows, a 16 m cell at a time). A place's houses are the MegaKit's six buildings (`island-places.js houseAt`).
- The page: `client/island-kits.js` (a 192 m square: far = one merged shape, near = one instanced thing a kind),
  `client/island-dress.js` (trodden squares, paths, fields with rows), `client/island-flora.js` (25 kinds round her),
  `client/island-smoke.js` (hearths' smoke, camp fires, a fire's glow by night: three draw calls, no light).
- Tests: `tools/zone-test.js` (12 tests, in `test:fast`); `island-places-test`, `island-page-test`,
  `island-forest-test`, `lib/isle.js` follow the new houses and the kits' trees.
- Seed 1: 1423 kits (1151 of them copses), 4295 things, 1985 patches of ground, 4757 trees; print `d1828e51`.

## Not built / to do next (in order)
1. Pictures: `tools/headless/zone-shots.mjs` works (shots in the agent's cloud only); the sheet
   `tools/headless/out/zone1-vs-concept.jpg` and `tools/headless/zone-sheet.py` are NOT made; no «before» pictures.
2. `gl-probe.mjs` before/after at the thickest place: NOT measured (zone-shots printed 62 - 135 draw calls and
   0.72 - 1.34 M triangles a frame on `high`; flora is about 0.35 - 0.45 M of that: thin it if it costs too much).
3. Only one windmill or tower stands within 420 m of the Tract (the task wants 2 - 3): `KITS.hill.rise` 7 m finds
   few heights on the flat land; lower it or lay them by the Tract without a height.
4. Not looked at in pictures: den, windmill, watch, homestead, fields, wayside, shrine, henge, village, town gate,
   tract, shore, the copses, night (windows, the fire's glow).
5. Docs: README.md, CLAUDE.md («Add a kit to a zone»), ROADMAP.md are NOT updated.
6. The whole of `test:fast` one by one on the owner's computer (only the island's and the zone's were run).

# B5 continued on Opus, 17 Nov (Fable's budget ran out)
- Landmarks by the Tract: `KITS.hill` takes the highest open ground when the flat land has no top (`rise` 3 m, every
  1800 m): 9 windmills and towers within 420 m of the Tract (was 1); `zone-test` asks for 3 at least.
- The open meadow: `KITS.open` every 160 m, share 0.65, a copse, a lone tree or a hedgerow (`mix` 0.5/0.25/0.25).
- The lands' props keep `ISLE.props.tree` (3.5 m) from a kit's tree (`island-props.js treeNear`).
- The beach grows dry tufts and pebbles only (`island-flora.js` ON.sand by the generator's BIOME.beach).
- `tools/headless/zone-sheet.py` → `tools/headless/out/zone1-vs-concept.jpg` (the concept art beside the game).
- Every file of test:fast passes on the owner's computer (44), lint and typecheck clean.
