# Fill the zone 1–20 thoroughly (agent FILL, 17 Nov)

Read first: `CLAUDE.md`, `tools/worldgen/AGENTS-17NOV.md`, `ROADMAP.md` (B5), `tools/worldgen/ZONE1-TASK.md` and
`ZONE1-PACE.md` (the first pass: what was built and what was left), `shared/island-kits.js`, `island-kit-plans.js`,
`island-kit-places.js`, `island-props.js`, `island-flora.js`, `shared/config/kits.js`, `shared/config/island.js`, their
drawers in `client/` (grep `W.kits`, `W.dress`, flora), `tools/zone-test.js`, `assets/models/zone/` (arch, kit, slab,
tent, windmill), the free CC0 packs `tools/free-assets/{megakit,nature,props-kit}` (glTF; how the first pass fitted
them into `assets/models/zone/kit.glb` + `assets/tex/zone-kit.*`: find the script in `tools/`).

## The owner's words (translated)

«Think how to fill the map even more. Fill it, think it through. Put more things. Does it look like the screenshot?
So far emptiness and a plain.» «Fill it thoroughly.» Her picture: `tools/hf/raw/concept/world/6-southern-meadows.png`
(also `2-village-hope.png`, `5-shore-of-hope.png`, `7-southern-gates.png` there). The game beside them now:
`tools/headless/out/zone1-vs-concept.jpg` — a farm in a bare field, a camp of three dark huts on a bare plain, a
beach of sand with spikes of grass, nothing on the horizon.

## What the concept has that the game lacks (make each of these real)

1. **Paths** (dirt tracks, ~2–3 m, worn) from the roads to every camp, farm, ruin, stone circle, pier, and between
   neighbouring places; winding with the land; their edges with pebbles, tufts and flowers. (The ways' code may
   already lay `path` ground: make there be many more of them and make them seen.)
2. **Fields** as a patchwork: several plots of different crops/colours (wheat gold, green rows, ploughed brown,
   flowering), divided by hedgerows / rows of trees / fences, on the gentle slopes by every farm; haystacks, a cart.
3. **Camps** that read as camps: 4–6 tents round a fire WITH smoke (the fire seen by day), banners/totems on poles,
   crates, a weapon rack, logs to sit on, a cooking pot, a short palisade; the pack's creatures standing about it.
   The current orc camp's huts are dark lumps: make the tents light canvas/hide in colour (concept: beige/brown
   tents with poles).
4. **Stones**: standing stones and a stone circle on a rise; mossy boulders in groups along paths and field edges;
   rock outcrops on slopes.
5. **Trees**: big round-crowned trees in clumps and lone big trees on crests and by fields; bushes along forest edges
   and hedgerows. (Trees go through `W.trees.plant`: one tree, one place; their trunks are walls.)
6. **The ground**: the grass now is sparse tall spikes; make it a lower, denser meadow with colour patches, flower
   meadows (yellow and white in drifts, as in the concept's foreground), clover; the beach with dune grass in tufts,
   driftwood, shells/pebbles, a boat pulled up. Measure the cost.
7. **Little things of a lived land**: wayside shrines, signposts at forks, wells, woodpiles, a windmill on a rise by
   each farm group, fences along the road by farms, a ruined wall/arch on a hill, a fishermen's pier with boats, nets.
8. **Density**: walking any road of the zone she should see something worth a look every ~100–150 m and never a
   stretch of 300 m of nothing (write the test: `zone-test.js` measures the longest empty stretch along the Tract and
   the zone's other roads, and the things per km²; give the numbers before/after).

Use the free CC0 models first (props-kit has banners, barrels, crates, chests, cauldron, weapon stand, stall cart,
torch, bench; nature has rocks, bushes, flowers, clover, ferns, trees, pebbles, rock paths; megakit has fences, wagon,
crates, vines). A shape a pack has not: plain code shapes if simple (a tent cone, a pole, a log), a Higgsfield model
only if nothing else will do (ask the lead first; credits are few).

## Rules that matter here (CLAUDE.md)
- Everything is laid by rule from the seed in `buildMap`'s island layers (the map is only read by the Sim), walls into
  `W.solids` once at build; one texture kit, one draw call per kind (instancing); no light per thing (a fire's glow is
  drawn, not lit); nothing first shown in a fight; KISS.
- The land is getting hills at the same time (agent RELIEF): place by slope rules, never assume flat; lay a wide thing
  tilted with the ground.
- Performance: measure draw calls and triangles on `high` before and after (`tools/headless/gl-probe.mjs` or what
  `zone-shots.mjs` prints); state them. The owner plays at 360 FPS: keep it.

## Proof
- `tools/zone-test.js` (the density numbers), `island-props-test`, `island-test`, the whole `test:fast` in chunks,
  lint, typecheck; `world-same-test --save` (say so).
- Pictures: `tools/headless/zone-shots.mjs` at the same spots as `tools/headless/out/zone1/` (farm, camp, camp-in,
  meadows, pier, ruin, shore, hope-high, town-square) + new ones (a field patchwork from a rise, a stone circle, a path
  to a camp); the sheet beside the concept (`tools/headless/zone-sheet.py` → `tools/headless/out/zone1-vs-concept.jpg`).
  LOOK at every picture and judge it against the concept honestly; iterate until it reads like it.
- README: the paragraph «Первая зона одета» updated (Russian): what stands where, how dense, where the numbers are.
