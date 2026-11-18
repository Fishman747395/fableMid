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

## Measured (17 Nov, evening): the bot that plays it

`node tools/pace-bot.js` plays a new archer by the Sim's inputs (the elder, the talk, the task's gold mark, then the
pack worth the most experience for the way to it; rests, flees at a quarter of her health, waits for a fallen pack out
of its sight). The minutes of game on island 1 (the game's), archer:

| | the elder | 15 wolves | lvl 5 | lvl 10 | lvl 15 | lvl 20 | deaths | running / fighting / waiting |
|---|---|---|---|---|---|---|---|---|
| before (the generator's packs only) | 0.7 | 11.7 | 11.7 | 45.3 | 92.6 | 167 | 0 | 48 % / 3 % / 48 % |
| after | 0.7 | 6.5 | 10.9 | 32.9 | 68.5 | 111.5 | 0 | 76 % / 6 % / 18 % |

(A small change of the layout moves these minutes by ±20 %: a run before the last one had level 20 at 86 min. Islands 2
and 3, after: lvl 10 at 36 and 31 min, lvl 20 at 100 and 101.) What changed: 1–3 above are done
(`shared/island-packs.js zonePacks`: 8 young packs of levels 1–2 round the village, a lone wolf in sight of her first
way; the zone's own packs between the generator's, a square of 420 m in the first land and 480 m in the meadows;
the levels of both lands by the distance from the start), and the experience: a level takes `34 × lvl × 1.05^lvl`
(was 30), a kill gives `10 + 1.6 × its level` (was 2). The aim: the bot plays without a miss, a player is ~1.3–1.6
times slower: level 10 in 40–50 min, level 20 in 2–3 h, as an MMO's first zone. Left: the archer kills a pack of
her level in seconds, so fights are a small share of the time even with packs ~250 m apart; tougher creatures or
denser packs (and less experience a kill) would make the zone a fight more than a walk: the owner's choice.
