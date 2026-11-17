# Stage 3, step A: the island anew by plan v7

The owner's words (16 Nov): «Пусть МИД будет не по середине карты, а в самом верху посередине. Так будет легче
развивать карту, чем ходить кругами. Не нужны эти реки по всей карте, пусть будет пару крупных водоёмов.» She chose:
a half-ring of mountains round МИД (the sea behind it, one pass), one big lake and one sea bay, the start as now. She
approved plan v7: `tools/worldgen/plan-v7.py` → `tools/headless/out/worldgen/world-plan-v7.jpg` (read the script: its
numbers are the plan). The road map: `ROADMAP.md` (this is its step A).

## What the island must be

- **МИД at the top in the middle**: plan point (10, 3) km of the 20 × 20 km plan (north-west corner 0, 0; y south).
  The crater, the peak with МИД's spire, the rift with its bridge and the heart round the peak are as now, measured
  from МИД, not from the world's 0, 0.
- **A half-ring of mountains** round МИД (the plan: 4.6–5.6 km from МИД), its two ends meeting the north sea, so that
  the crater is entered only through **one pass in its south** (plan point (10, 8.1)). The rule that nothing of the
  crater is seen from outside the rim (`PROOF.eye`) may stay if it holds; МИД's spire is seen from afar by design
  (ISLE.spire). No spurs, no west cliffs (the old plan's walls between the start and the north: not in v7).
- **The lands in bands by level**, as plan v7 draws them (its `ZONES` and their rules), borders wandering by noise as
  the generator's borders do now: hope (SW) · meadows (S) · bay (SE, round the sea bay) · canyons (E) · moon (W) ·
  steppe (middle, round the lake) · swamps (at the pass's foot) · inside the crater: crystal (W), ash (E), sky (by
  the north sea), heart (round the peak). The lands' own numbers (levels, tiers, kinds, hilly, forest, damp, poi...)
  in `LANDS` stay as they are; only where each land lies changes (its `arc`/`inside` give way to plan v7's rule).
- **The water**: no rivers (the twelve `RIVERS`, their valleys, falls and the gorge go); **one big lake** (plan:
  centre (7.6, 11.0), half-axes 1.5 × 1.05 km) with a level of its own; **the sea bay** (plan: centre (16.4, 14.2),
  half-axes 3.4 × 0.95 km, turned −18°) cut into the island from the east as sea (its shore a beach like the coast).
  Small ponds the generator makes by itself may stay if they do not cut roads.
- **The places, the doors, the portal, the station** at plan v7's points (its `mark` calls); the camps inside the
  crater: «Запад» and «Восток» (the old «Юг»/«Последний костёр» go, or move: say what you did).
- **The ways**: the Tract along plan v7's `TRACT` (from Город Надежды through the lands in the order of their levels
  to the pass and МИД); the rift's bridge; side roads to places off the Tract as the generator makes them now
  (`PLACE.reach`). The old ring road, the tunnels and the railway go unless they fit v7 cheaply (say what you did).
- **The island on top** (`shared/config/island.js ISLE`, `shared/island*.js`): the spire at МИД, the start in Город
  Надежды as now, the west wall (`ISLE.wall`) gone if v7 has no west cliffs, the edge and the sea as now. Everything
  laid by rule over the land (forest, ground per land, props, packs, sites, POIs, wrecks, dungeon doors, the tasks'
  village of Hope: `shared/quests.js`) must come out right by itself.

## Rules (CLAUDE.md binds; these matter most here)

- The generator stays pure and deterministic (`shared/worldgen/det.js`: + − × ÷ and sqrt, its own sin/cos, its own
  noise streams); a new layer gets a stream of its own (`STREAM`).
- Numbers in `shared/config/worldgen.js` / `island.js` with units; old numbers that v7 makes dead are removed, not
  left behind (KISS); a comment says why a thing is as it is now, never its history.
- Players' records keep no place (checked): no save breaks. `PROTOCOL` must not change; if it must, stop and say why.
- The old world (`MAP=world`) must not change at all: `node tools/world-same-test.js` without `--save`.
- Tests: the island's tests that state a rule of the OLD plan (the west cliffs shut the way north, the gorge's
  bridge, the rivers' beds and falls, the ring of the rim all round) are rewritten to state v7's rules (the crater is
  entered only by the pass, on foot and on wheels; the lake and the bay are water, the roads go round or over them;
  the Tract is driven from the start to МИД). Tests of the game's rules find their places by what they are
  (`tools/lib/isle.js`): fix a finder that no longer finds, never weaken a rule. Say every test you changed and why.
- No file over ~600 lines; small steps; copies of every existing file you change in `backups/stage3/`.

## Proof

- `npm run lint` (0 errors), `npm run typecheck`, every file of `npm run test:fast`, `SEEDS=1,2,3,4,5,6 node
  tools/worldgen-test.js`, `node tools/world-same-test.js` (no `--save`).
- Pictures: the generator's view from above of seed 1 next to plan v7 (`tools/worldgen/render.mjs`), one sheet;
  headless shots on the ground: the start, the lake, the bay, the pass, МИД's top (`tools/headless/island-shots.mjs`);
  `gl-probe.mjs`: 0 shaders built after the first frame; the time `buildIsland` takes, before and after.
- Docs: `README.md` (Russian: the island's new shape in a few lines), `tools/headless/out/worldgen/PROGRESS.md`,
  `CLAUDE.md` (what changed of the island's rules; it must stay under 200 lines: edit lines in place).
- Then the owner plays it.
