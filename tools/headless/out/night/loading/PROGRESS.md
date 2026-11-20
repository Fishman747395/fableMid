# Loading: progress (the loading agent, 20 Nov)

## Step 0: started
- The game's folder copied to the agent's workspace (cloud), its own server on its own port.
- Baseline measurements running (below when done).

## Step 1: resumed by a second agent (the first ran out of budget)
- Its work lay in its cloud workspace, nothing applied here yet. Read and judged: a queue by priority
  (client/stream-loader.js), the models the game begins without (client/late-models.js), every loader of models,
  pictures and sounds put through the queue, serve.js packs text and models (brotli/gzip, node's zlib) and keeps a
  file asked for by its mark for a year, a line top right «Догружаю детали… N%», tools/stream-test.js, load-test and
  page-test checks.
- Its first numbers (headless, cable, «Низкие», cold): before play 43.8 MB / 336 requests -> 9.3 MB before the
  details begin (the code packed 4.4 -> 1.4 MB, models before play: her low-poly model and the cars, 0.9 MB).
- Now: checking shaders built in play while the details come (gl counts), then applying it here as hunks.

## Step 2: shaders in play, measured and fixed; applied here
- gl counts in play while the details come (headless, cable, she clicks at once): 30 shaders linked in play with the
  first agent's queue, 12 of them in the frame's own thread (the trees' crowns and far crowns: their pictures came in
  play), and frames of 38 MB (the island kit's 24 MB texture and its shapes at once).
- Fixed: the trees' and the forest floor's pictures, and the island kit's pictures, are of the start (PRIO.first,
  asked for as the page starts, awaited before the first frame: stream.first()); a big texture made here goes up in a
  frame of its own (stream.send); the late hero models, the blade's after-images and the landmarks have their
  shaders built beside the frames before any view wears them (stream.built); the kit's squares wait until its seeds'
  shapes have gone up a few hundred kB a frame.
- After: 2 shaders built in the frame's own thread in play (the villa's DoubleSide lambert, ~77 s in: not found yet),
  the rest ahead and in parallel; heaviest frames 4 MB (one model picture a frame) and one 17 MB picture.
- Applied here as hunks (backups in backups/loading-20nov/). shared/island-land.js and shared/island-kits.js speedups
  of the map's build (same map, same print) NOT applied: the glens agent's files; the diff waits in
  tools/headless/out/night/loading/shared-map-speedups.diff.
- Here: imports, load, stream, serve, deploy, i18n, first-sight, looks, page, island-page, zone tests, eslint pass.

## Step 3: before / after (tools/headless/details-probe.mjs, the island, «Низкие», headless Chrome on a shared
## 2-core machine: the bytes are exact, the seconds only good side by side; NET=9,20 fast 4G, 1.6,150 slow 4G)
| line, cache      | can play (s)  | first frame (s) | MB before play | all details in (s) |
|------------------|---------------|-----------------|----------------|--------------------|
| cable, cold      | 37.9 -> 21.3  | 42.7 -> 26.2    | 43.8 -> 7.3*   | -> 81              |
| cable, warm      | 34.8 -> 20.5  | 38.1 -> 25.3    | 0.05 -> 0.01   | -> 73              |
| fast 4G, cold    | 47.4 -> 21.7  | 52.4 -> 23.5    | 37.8 -> 7.4    | -> 67              |
| fast 4G, warm    | 29.0 -> 16.3  | 31.4 -> 20.6    | 0.05 -> 0.01   | -> 61              |
| slow 4G, cold    | 188.4 -> 42.4 | 191.0 -> 47.4   | 32.4 -> 7.3    | -> 133             |
| slow 4G, warm    | 28.0 -> 15.5  | 30.5 -> 19.8    | 0.05 -> 0.01   | -> 58              |
(*) what the game waits for; on cable 11.3 MB had come by then, details fetched while the map was built.
- What the start waits for now: the code (1.4 MB packed), her low-poly model and the cars (0.9), the trees' and the
  forest floor's pictures (4.6), the kit's pictures (1.0). The rest of the 10-14 s is the map's build (CPU).
- In play while the details come: 16-17 shaders linked, of them 2 in the frame's own thread (the villa's), the rest
  ahead and in parallel (stream.built, compileAsync); heaviest frames: one 16 MB picture of a model, one 13 MB
  instance buffer of the island's flora (island-flora.js: preallocated, uploaded when the kit comes).

## Step 4: «Низкие» picture, tests
- tools/headless/look-shots.mjs LOOK=low GFX=low, the old world's start, before and after (pixel-diff.py): 76
  shaders both, the same triangles; the only pixels that differ (1 %) are her figure: the same model, her idle clip at
  another phase (the order of the seeded random draws moved). The world itself is identical.
- On this folder, file by file: every test of test:fast (with stream-test and glens-test), eslint 0, tsc 0.
## Left for later
- The trees' crown pictures are 4.6 MB of the 7.3 MB the start waits for (on slow 4G: ~25 s): smaller pictures
  (or a stand-in picture from the start, so a crown's shader does not change when its own comes) would halve it.
- The map's build is the rest of the start (CPU): shared-map-speedups.diff here cuts ~35 % of it, same map (same
  print); waits for the glens agent's files to settle.
- The villa's DoubleSide lambert is still built in a frame in play (2 links), the flora's 13 MB instance buffer goes
  up in one frame when the kit comes.
