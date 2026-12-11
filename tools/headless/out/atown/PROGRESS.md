# The abandoned town by the Tract (Old Brod): progress

## Built
- **Where:** 1025 m along the Tract from the harbour (`ATOWN.find.at`), on the right going to Город Надежды, its
  middle at 712, 3273, its level the Tract's own (11.8 m), its round 96 m. Тихий Брод (848 m, 185 m away) is kept: it
  is a living village (the innkeeper `NPCS.innkeeper`, the tasks «door», «banner», «fish», the skeletons of «bones»).
  The left of the Tract there holds the old castle of «banner», so the town is on the right.
- **How the place was found:** a search of the Tract's 400–1300 m on both sides (the lot's ground sampled every 8 m
  against the road's height, the road's own rise over 60 m each way, the bend, the other places and roads). Before
  Тихий Брод the best was 697 m (ground within 1.4 m, but the Tract climbs 2.8 m over the front); past it 996–1036 m
  (ground within 2.2 m, the road within 0.3 m): chosen. Further on the land is hills (14–22 m). The Tract runs 39°
  askew to the map there and a wall is a box along the map's axes, so the plan is laid in a frame along the Tract and
  each house stands along the nearer axis (askew to its street). The search is not in the game's code (the start's
  weight guard, `tools/load-test.js`): the place is a number of the plan.
- **The Sim** (`shared/atown.js`, `shared/config/atown.js`): the lot levelled, the map's plants cleared in its round;
  15 houses of `town-parts.js` (2–4 storeys; ruins, roofed shells, bare frames; doors, floors, stairs to the tops), the
  fountain, the fallen water tower, 7 wrecks, 2 road blocks, 4 signs, 6 dead lamps, ~45 heaps of rubble as boxes of
  `W.solids`; 15 packs and the boss. Laid LAST over a land built as if the town were not there: every kit, task's
  place and creature outside its round is the same as without it (20 555 creatures compared by id, place and timers);
  the 6 packs of the land that stood in the round give their places in the list (and their sizes) to the town's.
- **The page** (`client/atown-view.js`, after the game begins): 8 draws; models `assets/models/atown/atown.glb`
  (`tools/blender/atown.py`), pictures `assets/tex/atown/*` (`tools/textures/atown-tex.py`), credits
  `assets/CREDITS-atown.md`. The boss wears a land's boss's look (`W.darkBoss`, `client/monster-views.js`).
- **Tests:** `node tools/atown-test.js` (12, in `test:fast`); the danger: `node tools/atown-fight.js`.

## How to see it
`node serve.js`, then drive up the Tract from the harbour for a kilometre (past Тихий Брод), or
`tools/headless/atown-shots.mjs` (views road, street, square, boss, above; `HOURS=13,23.5`). The plan from above as
the Sim has it: `plan-v3.png` (an earlier layout's station; the houses are the final ones).

## Left
- Online: the boss's dark look (a body in a player's game has no `home` to tell it by); nothing of online was touched.
- The page's map (M) does not mark the town; no chest in it; no task sends her there.
- The paintings' wet cobbles, puddles and one flickering lamp; the Tract's own surface is the island's.
- The fight: the owner's numbers are not hard for blue gear (see PLAN.md); the knobs are `ATOWN.up`, `size`, `boss.up`.
- The page was looked at only in a headless Chrome (software drawing): frame times are not measured.
