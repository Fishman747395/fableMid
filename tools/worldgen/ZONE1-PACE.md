# Step B1: how the first zone paces (seed 1, plan v7, 17 Nov)

Measured from the island as built (`buildIsland(1)`) and the game's numbers (`shared/config/progress.js`,
`config/bestiary.js`). A script, not a bot yet: the bot that plays the route comes when the zone is dressed.

## What stands there

| land | kind | packs | their levels | a pack | back after |
|---|---|---|---|---|---|
| Берег Надежды (1–10) | wolf | 15 | 4–10 | 2–4 | 90 s |
| | wispBlue | 12 | 4–10 | 2–4 | 90 s |
| | wispRed | 10 | 3–9 | 2–4 | 90 s |
| | kraken (coast) | 2 | 6–8 | 2–4 | 90 s |
| Южные луга (10–21) | orc | 14 | 12–20 | 2–4 | 90 s |
| | skeleton | 12 | 10–19 | 2–4 | 90 s |
| Рассветная бухта (18–24) | orc 16, skeleton 19, kraken 5 | | 18–20 | 2–4 | 90 s |

## How many kills (hunting creatures of her own level)

- Level 1 → 10: **87 kills** (3 for the first level, 15 for the ninth).
- Level 10 → 21: **265 kills** more (17 for the tenth, 32 for the twentieth); 352 from the start.
- At about 20 s a kill with the walking between packs: ~30 min to level 10, ~2 h to level 21.
- The tasks: 15 wolves end at about level 4–5; 50 orcs at about level 13–14. Both fit.

## What is wrong, and what to do

1. **Nothing of levels 1–3 to fight.** The nearest packs stand 1.3 km from the start (`PACKS.start`) and the
   levels grow from there, so the first wolves are level 3–4 and in packs of up to four: a heroine of level 1 meets
   three level-4 wolves at once. Do: for the first land only, let a few small packs (1–2 wolves, levels 1–2) stand
   300–700 m round the village of Hope, the first task's hunting ground.
2. **The run to the village has nothing on the way** (by design: it is the first minute). Keep it so, but let a
   lone weak wolf be seen from the road (a promise of the next task).
3. **The packs' levels go up by the distance from МИД, not by the distance from the start**: in Берег Надежды this
   makes the far west corner, behind the village, the hardest. Do: for the first two lands, the level by the
   distance along the Tract from the start (the way she goes).
4. Then the bot: plays the route (the village, the wolves, the meadows' orcs) with the fight's real rules and
   measures the minutes to level 10 and 21; its numbers replace the estimates above.
