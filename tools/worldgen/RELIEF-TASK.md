# The land is not a plain (agent RELIEF, 17 Nov)

Read first: `CLAUDE.md`, `tools/worldgen/AGENTS-17NOV.md`, `ROADMAP.md`, `tools/worldgen/STAGE3-TASK.md` (how the
island v7 was built), `shared/worldgen/terrain.js` (`heightOf`), `shared/config/worldgen.js` (HILLS, ROUGH, LANDS:
`hilly`), the island layer over it (`shared/island*.js`: where the Sim's land height comes from, how places, roads,
the lake and the beach flatten or cut it), the page's land (`client/` terrain / island view).

## The problem

Look at `tools/headless/out/zone1-vs-concept.jpg` and the concept `tools/hf/raw/concept/world/6-southern-meadows.png`.
In the game the zone 1–20 (Берег Надежды lv 1–10, Южные луга 10–21, the bay's land) is a plain to the horizon: the
hills are 70 m × hilly × a noise 1430 m wide that is flat half the time, plus ±6 m at 800 m; at the scale a player
sees (50–600 m round her) nothing rises. The concept: green rolling hills, a path winding over them, fields lying on
gentle slopes, trees on the crests, and behind it all blue mountains and МИД's spire.

## What to build

1. **Rolling land.** A new layer of the heights on the human scale: waves ~200–500 m wide, 6–25 m high (more in
   the meadows than on the coast of Hope), softly rounded (billows, not noise grit), with its own seeded stream
   (`STREAM` + a new number: it must not shift the others). Its numbers in `config/worldgen.js` with units. Keep:
   the places' flat ground (towns, villages, farms' plots, the start, the elder's square), the roads' grades (a road
   still drivable: the ways' slope rules; cuts/banks as the roads code makes them), the beach and the lake's shores,
   the Tract's bridges. Steep enough here and there for a crest worth climbing, never a wall a car hits on a road.
2. **The horizon.** From the start and from the meadows looking north/east the half-ring of mountains and МИД's spire
   should be seen through the haze, as in the concept (a far, blue, soft silhouette), and nearer hills break the
   line. Find why they are not seen now (the far land's drawing, the haze's numbers per look, `camera.far`) and fix it
   cheaply (the far island is one mesh; no new lights, no passes over the picture: CLAUDE.md's «Do NOT»).
3. Everything laid over the land by rule (kits, props, flora, packs, trees, houses) must still come out right: they
   check slope (`KITS.open.slope`, places' plots). The FILL agent adds more things at the same time: you change the
   heights, not what stands on them.

## Proof
- `node tools/world-same-test.js` names what changed → `--save` (say so); `node tools/worldgen-test.js` (six seeds),
  every island test, `npm run test:fast` in chunks, lint, typecheck. A test that measures the relief: in the meadows
  the height's spread in a 400 m square is ≥ X m on most squares (pick X from what you build), the roads' grade
  stays within the ways' rule, houses stand on flat plots.
- Pictures before/after from the same spots: `tools/headless/zone-shots.mjs` (meadows, farm, camp, shore, hope-high,
  town) on `high`, plus a view from a crest looking north; a sheet beside the concept (`tools/headless/zone-sheet.py`).
  LOOK at them yourself; say what you saw.
- Frame cost: the land's triangles and draw calls before/after (`tools/headless/gl-probe.mjs` or the counts zone-shots
  prints).
- README: a paragraph in Russian («Холмы»: what makes them, where the numbers are).
