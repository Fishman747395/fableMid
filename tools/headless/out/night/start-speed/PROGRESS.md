# Start speed: progress (the start-speed agent, 20 Nov)

Two tasks: (1) the trees' crown pictures smaller (4.6 MB of the 7.3 MB the start waits for), (2) the map build
speedups of tools/headless/out/night/loading/shared-map-speedups.diff, if the map stays the same.

## Step 0: started
- The game copied to the agent's cloud workspace (no hf, free-assets, videos, backups, .git): its own server there.
- Baseline island prints (a full-precision dump of W, heights on a 37 m grid asked in two orders, every tree, the
  kits' and the dress's cells), seeds 1-3, before any change: 42aa6187 / fa839acf / 4b644598.

## Step 1: the map's build speedups (shared-map-speedups.diff), in the cloud copy
- Both hunks still apply to the current shared/island-land.js and shared/island-kits.js (the glens agent's changes
  are elsewhere in them): `patch --dry-run` clean, no offsets.
- Same map: the full prints of seeds 1, 2, 3 after are byte-for-byte the ones before (42aa6187 / fa839acf / 4b644598;
  2.44M / 2.58M / 2.51M trees).
- Build time, seed 1 (the game's), node 22, five runs alternated before/after on the cloud's 2 cores:
  16.3 16.9 16.6 17.4 19.1 s -> 10.9 11.3 12.6 12.6 11.4 s; median 16.9 -> 11.4 s (-33 %).
- Running now: world-same, worldgen (SEEDS 1-6), the island tests, zone, glens, villas... on the copy with it.

## Step 2: the crown pictures as WebP (in the cloud copy)
- The pictures are already 512 px (the size a clump is seen at near the camera: no smaller without loss near).
  A 512 px PNG of leaves is 400-600 KB (leaves are noise to PNG). WebP, colours at quality 85, see-through lossless
  and the colour under it kept (`exact`: the far crowns are drawn from the picture made smaller): 3601 -> 508 KB for
  the six crowns and the fallen leaves. Mean colour error on the leaves 3.5-5 of 255 at full size, under 1 of 255 at
  the smaller sizes (mipmaps) and in the picture's mean colour; the see-through is bit-exact.
- tools/textures/web-pics.py makes assets/tex/<name>.webp of each <name>.png (the PNG stays the master: cutout.py,
  summer-crown.py, birch-crown.py keep writing it); client/tree-looks.js LOOK pic and client/forest.js PIC read the .webp.
- Pictures before/after (tree-probe, mid and high) are being taken.

## Step 3: the map's speedups applied here
- Tests on the cloud copy with it, all pass: world-same (no --save), worldgen SEEDS=1..6, island, island-forest,
  island-places, island-ground, island-props, map-asks, zone, zone-more, side-roads, villas, glens, pace.
- Applied here as the diff's hunks (exact old -> new; backups in backups/start-speed-20nov/shared/): the two files
  are now byte-identical to the tested copy (md5). island-ground-test run here too: passes.

## Step 4: pictures before/after, «Высокие» (tree-probe on the old world, MAP=world: its places are named there)
- Eight places (fields, coast, swamp, hills, taiga, street, port, edge), PNG crowns vs WebP crowns, side by side and
  their difference x4: the crowns are the same to the eye, full size too (an oak by the fields' road, the street's
  limes); what differs is what moves between two runs (the clouds, her idle pose, a traffic light, the road's
  shadow dots): the crowns differ no more than the road does. Mid graphics and the forest probe are being taken.
- eslint 0 problems, tsc 0 errors on the copy with both changes.

## Step 5: «Средние» pictures, test:fast
- tree-probe mid, the same eight places: mean difference 0.25-1.6 of 255, no pixel off by more than 24 but 0.12 % of
  the street's (a traffic light's phase): on «Средние» no clouds move, so this is what the WebP crowns change: nothing
  the eye finds.
- test:fast file by file on the copy with both changes: 55 of 56 pass; online-cars-test failed its timing («a step
  takes 4.43 ms» of a full room) while two headless Chromes drew beside it on 2 cores: rerun alone below.
- A smaller crown for «Низкие» (256 px): 508 -> 252 KB; not done (0.25 MB, ~1.3 s on slow 4G, for a loader that
  chooses by the setting and crowns cut out coarser): left as an idea.

## Step 6: the WebP crowns applied here
- New: tools/textures/web-pics.py, assets/tex/{forest-crown,forest-floor,tree-crown-oak,-pine,-birch-deep,-lime,-palm}.webp.
  Changed (exact old -> new; backups in backups/start-speed-20nov/): client/tree-looks.js (LOOK pic -> .webp),
  client/forest.js (PIC -> .webp, its head comment), client/trees.js (head comment), README.md (where the crowns
  lie, how the .webp is made), CLAUDE.md («Add trees to a map»: one clause, still 200 lines). The PNGs stay as masters.
- Caught: a picture sent from the cloud to this folder by the agents' file tool comes with a C2PA chunk added
  (5.8 KB of provenance in each WebP). So the .webp were made HERE by `python3 tools/textures/web-pics.py`
  (Pillow 12.3 / libwebp 1.6 here as in the cloud): byte-identical to the cloud's (md5), the script is reproducible.
- Every changed file here is byte-identical to the tested cloud copy (md5).

## Step 7: the forest picture, the start measured (details-probe, the island, «Низкие», cold, headless Chrome)
- forest-probe «Высокие», on foot on the forest road (the golden crowns and the fallen leaves): the same picture
  before/after; only the falling leaves differ (they move). (forest-probe's own state() line fails on `g.forest.blocks`,
  a name the forest's view no longer has: it took its first picture and stopped there, before and after alike;
  its screenshot also needed a longer timeout than 30 s on this machine: done in a scratch copy only.)
- online-cars-test rerun alone: passes (12/12); so test:fast is 56 of 56 on the copy with both changes.
- First round (before -> after; the bytes are exact, the seconds only good side by side):
  fast 4G: can play 26.7 -> 23.6 s, the world's build 17.2 -> 12.9 s, files the start waits for 5.61 -> 2.44 MB
  (+1.43 MB of code both), the trees' and the floor's pictures 3.76 -> 0.59 MB.
  slow 4G: can play 42.4 -> 29.9 s, first frame 46.7 -> 31.5 s, the same bytes.
- A second round (in the other order) is running.

## Step 8: done. Before -> after, two rounds each (details-probe, island, «Низкие», cold)
| line    | can play (s)             | first frame (s)          | world's build (s)       | files the start waits for |
|---------|--------------------------|--------------------------|-------------------------|---------------------------|
| fast 4G | 26.7, 24.9 -> 23.6, 21.2 | 28.3, 26.5 -> 25.4, 22.8 | 17.2, 15.6 -> 12.9, 12.5| 5.61 -> 2.44 MB (+1.43 code) |
| slow 4G | 42.4, 42.0 -> 29.9, 29.3 | 46.7, 46.3 -> 31.5, 34.2 | 17.3, 16.8 -> 12.9, 12.2| the same                  |
- The trees' and the floor's pictures the start waits for: 3.76 MB (crowns, floor, two barks) -> 0.59 MB.
- buildIsland(1) alone in node: median 16.9 -> 11.4 s.
- In play: the same 17 shaders linked, no new errors.
- Leftovers: _to_delete/start-speed-agent/ (the copy of the folder sent to the cloud, 79 MB; the diff's copy).
- To commit: shared/island-land.js, shared/island-kits.js, client/tree-looks.js, client/forest.js, client/trees.js,
  tools/textures/web-pics.py, assets/tex/*.webp (7), README.md, CLAUDE.md, this folder.
