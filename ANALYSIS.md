# ANALYSIS: the ten biggest shortcomings past the first 30 minutes

Commit analysed: `6f0ea48` (the game of 4 Dec plus `FRICTION.md`). Nothing of the game was changed; nothing here
repeats F1–F44 of `FRICTION.md` (the first 30 minutes). Where an item touches one of those, it says so.
Judged against `VISION.md`'s seven pillars (P1 loot moment, P2 hunt don't commute, P3 darker towards МИД, P4 Rappelz's
mechanics, P5 cars, P6 value a bot cannot farm, P7 together).

## 1. How it was measured

All scripts are in `tools/analysis/` (analysis only: they wrap methods of ONE Sim to count what passes through them;
no file of the game is touched); their printed tables are in `tools/analysis/out/`. Island seed 1 (`ISLE.seed`), the
archer (the one class a player may be), a heroine of level 5 on Тихая Гавань's quay with her tasks given, drops on
the ground, road events on: the page's game alone. Every key goes through the wire's words (`packInput`/`readInput`),
as online. Deterministic: the same run, the same numbers.

| Run | Script | Game time | What it is |
|---|---|---|---|
| A «plain» | `soak2.mjs --hours 6`; the older `soak.mjs --hours 40`, read to hour 31 | 6 h, 31 h | the auto-battle (`shared/autobattle.js`) as a player has it: it never opens the bag |
| B «hand» | `soak2.mjs --hours 30 --hand` | 30 h | the auto-battle plus a careful hand on the bag: a better thing is worn at once, the rest thrown away |
| C «hand + pet» | `soak2.mjs --hours 30 --hand --pet wolf` | 23.7 h (stopped) | B with a wolf from the first minute (the bots never tame) |
| D «stream bot» | `soak.mjs --hours 40 --bot pilot` | 34 h (stopped) | the 24/7 stream's bot (`shared/autopilot.js`) |
| E what-if | `soak2.mjs --hours 10 --hand --dense 4`, `--dense 9` | 10 h each | B on an island whose own packs are made denser IN THE PROCESS ONLY (the table after the ten) |

Read with `soak2-read.mjs` / `soak-read.mjs`. Besides: `curve.mjs`, `world.mjs`, `packs-by-level.mjs`, `travel.mjs`,
`step-cost.mjs`, `room-cost.mjs`, `far-shots.mjs` (pictures in `tools/headless/out/v10ana/far/`; the map from above:
`tools/headless/out/v10ana/world/world-gen-1.jpg`), `tools/load-test.js`, `tools/headless/load-probe.mjs`,
`tools/headless/gl-probe.mjs`.

**What the numbers are not.** The bots never miss, never read, never get lost and never get bored: every time is a
LOWER bound for a person (1.3–1.6×). A headless Chrome draws a frame a second: what it counts is true, what it times
is not. Pictures taken in the first minutes of a software Chrome show box creatures and bare lots
(`out/v10ana/before-details/`); the ice land, crater, Зимовье and bastion were re-taken at 99 % details.

## 2. Key numbers

| | Number | Source |
|---|---|---|
| Level 10 / 20 / 30 / 40 / 50 / 60 | 18 min / 77 min / 2.9 h / 5.0 h / 9.3 h / 16.8 h (B); 60 only at 29.8 h in starter gear (A) | runs A, B |
| Level 61, 62 | 19.1 h, 22.8 h; then no kill for the last 5.2 h | run B |
| Experience to 100 | 7.08 M; 0.51 M of it by 60 (7 %); a level costs 34·L·1.05^L | `curve.mjs`, `config/progress.js NEED` |
| Kills of her level a level | 21 (10), 34 (20), 51 (30), 86 (40), 120 (50), 164 (60), 443 (80), 1139 (99) | `curve.mjs` |
| Her last new spell | level 18 (minute 63 of B); one choice in the game, at 10 | `config/classes.js SPELL_AT`, `SPECS` |
| In a fight / on the move / at the wheel | 8.1 % / 90.2 % / 1.7 % of 30 h | run B |
| Run on foot / driven | 763 km / 32 km in 30 h | run B |
| Kills a minute | 3.2–4.7 (5–43), 2.2–4.1 (45–59), 0.1–1.7 (60+) | run B |
| Seconds between kills | median 18.3, 90th 40.5, 99th 197 (B); median 11.3, 90th 39.4 (A) | `gapS` |
| Falls; minutes under half health | 0 in 30 h, 3 of 1800 min (B); 1 fall in 31 h in starter gear (A) | runs A, B |
| Things that fell in 30 h | 1004: 191 white / 422 green / 285 blue / 87 red / 19 gold | run B |
| Of them an upgrade | 53: 24 in hours 1–2, 13 in 3–6, 16 in the other 24 h; the last at 21.2 h | run B |
| First red / gold; all six slots gold | minute 81 (lv 20) / minute 326 (lv 41); hour 13 (lv 55) | run B |
| Thrown away by the hand | 993 of 1004 (98.9 %) | run B |
| The auto-battle's bag | full at minute 59.5; took 36 of 232 things in 6 h; same six worn at hour 31 as at hour 1 | run A |
| Held and never used by the bots | 1157 cards, 564 cubes | run B |
| Her blow and health at 61, bare → all gold | 179 → 802 (×4.5), 1955 → 5352 (×2.7) | runs A, B |
| Pet's level 50 / 100 | minute 103 (she is 23) / minute 250 (she is 34) | run C |
| Land | 48 km²; the crater (60–100) 1.29 km² | `world.mjs` |
| Packs | 1149 (≈ 2350 creatures); 20–51 a km²; homes ≥ 160 m apart, 1–3 creatures each | `world.mjs`, `ISLE.packs.zone` |
| Packs worth hunting at her level (−3…+2) | 138 (10), 202 (20), 92 (30), 110 (40), 69 (50), 34 (60), 17 (62), **8 (65–95)**, 5 (100) | `packs-by-level.mjs` |
| People who give a task | 15: 14 on the south coast and in the forest, 1 at a pass, 0 in the six lands past them | `world.mjs` |
| Tasks | 3 main, 43 side, none over level 20; the last handed in at minute 112 (B), 204 (A) | `config/quests.js`, runs |
| Dress by land | forest 1082, meadows 652, coast 439 / desert 6, swamps 3, ice 2, tundra 1, crater 1 | `W.dress.list` |
| Road to a far town | Зимовье 8.6 km / 7.2 min, bastion 9.6 / 8.0, crater's camp 11.1 / 9.2 | `travel.mjs` |
| Seats on the public server | 16 over all rooms (`NET.players`) | config |
| A room's step, 16 hunting players | 1.73 ms mean (10.4 % of one thread), 99th 6.9 ms, worst 30.6 ms; 28 KB/s a player | `room-cost.mjs` |
| A first visit | 375 requests, 16.8 MB; a second 4.1 MB | `load-probe.mjs` |
| The start's code | 305 modules, 4.92 MB against 4.93 | `load-test.js` |
| A frame in the ice land | 231–326 draws, 0.68–0.77 M triangles, 29 texture uploads every frame | `gl-probe.mjs` |
| The page's memory | 170 MB at the start screen, 300–380 MB in a land | `load-probe`, `far-shots` |

## 3. The ten, ranked by what they do to «people play and come back»

### 1. The hunt is nine parts running: she fights 8 % of the time
**Problem.** 30 h of auto-battle in the best gear (B): fighting 8.1 %, moving 90.2 %, 763 km run; kills a minute never
above 4.7; median 18 s between kills. Worse as she grows: kills get shorter, walks do not. Cause: the lands' pack homes
are ≥ 160 m apart (`ISLE.packs.zone.apart`), one in a square of 190–220 m, a pack 1–3 creatures (`TIER.pack`). The
`density-bot.js` metric («95.5 % within 15 s of something») counts a pack of any level; the honest metric is the share
of the clock spent fighting.
**Why.** P2 by name. Related, not the same: F40.
**Studios.** Rappelz, Black Desert grind spots (next pack 10–20 m, back in 30–60 s); Diablo IV Helltide. Time to the
next fight ≤ 3–5 s; density scales with what she can kill.
**Direction (S–M).** `ISLE.packs.zone.lands` 220 → ~110, `zone.apart` 160 → ~70, `fields.every` 55 → ~25, `TIER.pack`
+1…+2, `TIER.respawn` B/A/S 180/300/600 → ≤ 120; then a chaining pull (a pack within `MON.leash` joins); a test «a
geared bot fights ≥ 35 % of an hour in every land». Watch `step-cost.mjs`, `room-cost.mjs`, `world-same-test --save`.
**Proof.** `soak2.mjs --hand` per land: fight share ≥ 35 %, kills/min ≥ 8, median gap ≤ 6 s; online `server/stats.js`
«s between kills» for every level.

### 2. Things to do for 20 levels, nothing but packs for the other 80
**Problem.** Level 20 at minute 77; the last task handed in at minute 112, then 28 h with none. Main story 3 tasks
(«stand-ins until the lore is written»), 43 side tasks end at 20, 14 of 15 people on the south coast and in the
forest. Stops 23, all in the first three lands; the five far towns are the same kit with nobody in them
(`far/far-11-site-winter.jpg`, `far/far-13-site-bastion.jpg`, `world/world-gen-1.jpg`). Invasions cannot start on the
island (`island-cover.js cityAt: () => null`). Dungeons and the daily boss exist, nothing in the world points at them.
**Why.** P4, P3.
**Studios.** WoW since Cataclysm (a hub every 2–3 levels, a breadcrumb to the next); Genshin (a story chapter a region).
**Direction (M, mostly data and words).** The `config/stop-quests.js` loop for each `W.sites` town/hub: a warden (`NPCS`
`at: <site key>`), four tasks from the land's data (fell N of `LANDS[land].kinds`; bring from `W.island.pois`; find
`door:<id>`; an `again` bounty), one main task a land in `QUESTS` ending at the next town; words in
`client/side-words.js`; new tasks appended after the old (a task's place is its place on the wire).
**Proof.** Tasks handed in ≥ 4 an hour to level 60 (now 9, 2, 0); people ≥ 3 a land; a funnel step a land.

**After (wave 2, 6 Dec; `PLAN.md` «Wave 2»).** Seven far towns with a commandant, a tracker and five tasks each, and
the main thread on from the orcs town by town. From level 20 (10 h, the archer, a hand at the bag): 36 tasks handed
in, 3.6 an hour (by hour 4, 7, 3, 2, 2, 2, 3, 2, 4, 7), the thread at the chapter of Последний бастион by level 56.
Under the aim of 4 an hour in the middle hours (levels 40-54): the towns' side tasks are used up as she outgrows them.

### 3. Nothing can hurt her, so nothing she finds matters
**Problem.** A: starter white gear, no pet, level 55 in 18 h with one fall. B: 0 falls in 30 h, 3 minutes of 1800
under half health. A creature of her level needs 13–44 blows to fell her; she fells it in 1.6–12 s. Gear makes her
×4.5 blow, ×2.7 health; creatures grow +4 %/+3 % a level (`MON_GROW`) and know nothing of gear. Pets (C no faster),
enchanting (564 cubes unused), cards: four systems with no question. Red at minute 81, gold at 5.4 h, all gold at 13 h;
a thing has five levels in the game (`TIER.lv` 10, 30, 50, 75, 100).
**Why.** P1, P4.
**Studios.** Diablo IV World Tiers/Torment; Lost Ark item-level gates.
**Direction.** (a) Tune the world to a heroine who wears what she finds (a table «expected gear by level» from B, then
`MON_GROW`/`SPECIES`, elites first). (b) A thing's level is its creature's, not its tier's. (c) Rarer colours; gold
only from what a bot cannot farm (P6).
**Proof.** A falls ≥ 3 times by 30 where B passes with 5–15 % of minutes under half health; upgrades ≥ 1 an hour to
60; the first gold after level 60.

**After (wave 2, 6 Dec).** The bot runs from a crowd at 40 % (a pack of four skeletons felled her from full health).
The same 10 h: no fall; minutes under half her health 10, 3, 3, 8, 2, 8, 8 % at levels 20-52 (the aim: 5-15 %), 0-2 %
past it; 58 upgrades (the aim: 1 an hour). Tried and taken back: (b) a thing of its creature's level and 10 more (no
danger past 50 came of it, and a new heroine's hunting fell to 63 % of her hour); (a) `MON_GROW.dmg` 0.045 (it felled
her, dressed, at 26 in `hunt-pace-test`). Past level 52 is open.

**After (6 Dec, morning).** `MON_GROW.late` {from 50, dmg 0.01}: a creature's blow 1 % more a level from the 50th.
The same 10 h from level 20: minutes under half her health at levels 51-56, 5 / 1 / 0 / 0 a game hour → 12 / 14 / 5 / 6,
two falls (at 50 and 53), level 56 instead of 57. Tried: 0.015 (17 / 14 / 3 / 6), 0.03 (15 / 10 / 15 / 18), 0.06. Tasks
handed in a game hour at levels 40-55 are still 0-3 (6-8 at 46-49): the far towns' side tasks are used up as she
outgrows them; untouched.

### 4. Loot has nowhere to go: no coin, no trader, no salvage, a bag of 30
**Problem.** No currency, nobody buys or sells. The hand threw away 98.9 %. The auto-battle never opens the bag: full
at minute 59.5; then 36 of 232 things in 6 h, 1028 F presses at a full bag, 27 better things left lying, the same six
worn at hour 31 as at hour 1. Cubes only at the one smith in Hope (8.6 km from the ice land).
**Why.** P1, P6; «Сумка полна» is the first thing a returning player meets.
**Studios.** Diablo III/IV salvage; Path of Exile loot filter; Rappelz merchants.
**Direction (S).** «Разобрать»: a thing → cubes of its colour (`shared/loot.js act`, a word of `BAG_DO`; online
`PROTOCOL` + 1, the owner's yes). The auto-battle after a hunt: wear what `itemDiff` calls better, break the rest under
a colour she chose. A smith in every town. A coin can wait for P6.
**Proof.** A again: «bag full» 0; things used 100 %; cubes spent an hour > 0; gear at hour 6 = B's.
**After (wave 1, 5 Dec; `PLAN.md` «Wave 1»).** «Разобрать» in the bag and on the wire (`PROTOCOL` 26), a lock, a smith
in every town, the auto-battle's hand on its bag (`shared/autobattle-bag.js`). Run A again, 6 h (`soak2.mjs --hours 6`,
the same seed): «bag full» 1150 → **0** (the first was at minute 59.1); things picked up 36 of 252 → **293 of 287**
(chests' too: every thing that fell); worn by her hand 0 → 32, broken into cubes 0 → 261 times; tries at a smith
0 → **65** (47 won), 1.5 % of the clock at the anvil; her gear at hour 6 `3/10 3/7 1/10 2/9 2/10 2/10` →
**`3/50 4/50 3/50 4/50 4/50 4/50`** (run B's careful hand: `4/50 4/23 3/50 4/50 5/50 4/50`); level 39 with 2 falls →
41 with none (B: 41, none). Still open: white and green cubes pile up once she wears blue (128/186 held at hour 6):
a coin or an exchange is P6's.

### 5. Nothing brings her back tomorrow
**Problem.** The daily boss is in test mode (`DAILY.test: true`), its points buy nothing, on no board. No daily/weekly
tasks, no hour events, no first kill of the day, no rested experience, no season, no board. The server counts who comes
back (`server/stats.js`); nothing in the game works on it.
**Why.** P6, P7.
**Studios.** Genshin daily commissions; WoW Great Vault; Legend of YMIR seasons.
**Direction (S–M).** (a) The daily boss on, its day, a win gives cubes of a colour the field does not drop and a place
on a board (server points: `server/players.js`). (b) Three tasks of the day at the elder from the `again` machinery,
the day the server's clock (`DAILY.reset`). (c) A field boss a land at fixed hours at the generator's boss lairs
(`worldgen/places.js` kind `boss`), fought with `daily-fight.js` / `boss-moves.js`.
**Proof.** `/stats` comeback after 1 and 7 days; sittings a week; sittings beginning with the day's tasks.

### 6. The public game is the lesser game, and «together» has no verbs
**Problem.** The public server is online only; online has no pets, taming, road events, invasions; the trainee island
skips the chest, bag and pet lessons there. Two players can see each other, share a kill, crash cars, duel; they
cannot chat, party, find each other, trade. 16 seats in all rooms, while 16 hunting players cost 10.4 % of one thread.
Identity is one browser's `localStorage` key unless a Phantom wallet.
**Why.** P7, P4; 20 stream viewers at once do not all get in.
**Studios.** Rappelz/Albion parties; Lost Ark/MapleStory channels; a chat line in every MMO.
**Direction.** S: seats measured at 32 and 64 (`room-cost.mjs`), the owner raises `NET.players`. S: a chat line
(`PROTOCOL` + 1). M: a party of 5 (+10 % experience a member in sight; `Herd.strikers`). L: pets online. M: a sign-in
that is not a wallet.
**Proof.** `/stats` share of sittings with another player within 100 m for 5 min; two auto-battle pages in a party
level ≥ 1.3× faster; «full» refusals 0.

### 7. Every session past level 30 begins with a 6–9 minute drive
**Problem.** A save keeps no place (`shared/save.js saveOf`, `server/players.js`): every sitting starts on the quay. No
teleport, mount, bind. Песчаный форпост 3.7 min, Степной лагерь 5.8, Болотный приют 6.2, Зимовье 7.2, бастион 8.0,
the crater's camp 9.2. The far towns have no smith, no trader, nobody. Touches F43.
**Why.** P2; P5 (the car becomes a taxi: 32 of 795 km driven).
**Studios.** WoW log in where you left, hearthstone, flight masters; Genshin/Diablo IV waypoints.
**Direction (S + S).** (a) Her record keeps the key of the nearest `W.sites` place (`W.riseAt` puts her there). (b) A
board in every town (a ring as in `shared/map-ways.js`) to the towns she has stood in.
**Proof.** `/stats` seconds from coming in to the first kill at level ≥ 30 (aim < 90 s; now ≥ 430 s).
**After (wave 1, 5 Dec).** Her record keeps the key of the place she was by (`at`, alone and on the server) and a
waystone stands in every town and at «Рубеж» (`shared/waystones.js`). Seconds from sitting down to the first kill, the
auto-battle in blue things of the land's level (`tools/analysis/first-kill.mjs`), from the quay → from the town kept:
Песчаный форпост (22) 242 → **13**, Лесная заводь (22) 242 → **11**, Степной лагерь (35) 403 → **13**, Болотный приют
(38) 465 → **18**, Последний бастион (40) 501 → **140** (its packs of her level stand 600 m off: shortcoming 1's),
Зимовье (48) 558 → **15**, «Рубеж» (62) 669 → **29**. Still open: the far towns have a smith and a stone now, and
nobody else (shortcoming 2); `/stats` does not count this second yet.

### 8. Her kit is complete at level 18, and there is one of it
**Problem.** `OPEN = ['archer']`; spells at 1, 1, 3, 10, 14, 18 (`SPELL_AT`), one choice at 10. From 18 (minute 63) to
100: no new key, rank or point. A creature stands 1.7 s at 5, 5 s at 25, 9 s at 40, 29–52 s from 60. Five tricks over
18 kinds; past the desert half the packs are another land's kind tinted (`config/forms.js`).
**Why.** P4.
**Studios.** Diablo IV skill points and paragon; Lost Ark tripods.
**Direction (M).** (a) `SPELL_RANK` beside `SPELL_AT` (more harm, less wait; at ranks 3 and 5 one line of behaviour the
Sim has); `spellOf` reads it; something new every 4–5 levels. (b) The second change at 50 (`SPECS`). (c) The assassin
online (`NET.classes`) before more spells for one class.
**Proof.** A test reads the longest stretch with nothing new from the configs (now 82; aim ≤ 5); spells cast a kill by
level band; `/stats` where 20–40 players leave.

### 9. Levels 62–100 are closed, and МИД is a monument
**Problem.** The crater (60–100) is 1.29 km² with 55 packs spread over forty levels (`ISLE.packs.even`), back after 600 s.
At 65–95 the whole island has 8 packs within −3…+2: about one kill a minute for all players together. 60 → 100 needs
~22 000 kills. B reached 62 at 22.8 h and walked 5.2 h without a kill. No Bane: МИД's foot is a wall.
**Why.** P7 and the lore: the last 93 % of experience has the least world under it.
**Studios.** Diablo IV Pit, Path of Exile maps; WoW zone → raid.
**Direction.** (a) The crater: `zone.lands.heart` 200 → ~90, levels by rings towards МИД, `TIER.S.respawn` 600 → 150. (b)
Bane as the stone's fifth boss (`config/daily.js bosses`, `boss-moves.js`) on МИД's square. (c) Meanwhile say «уровень
60: край мира» on the screen.
**Proof.** ≥ 40 packs within −3…+2 at every level 60–100; a soak from 60 in gold: ≥ 2 kills a minute, no hour without
one; a level-100 bot fells Bane in gold and falls bare.

### 10. Past the forest the world is a bright plain with one prop, under the shore's sky all the way to МИД
**Problem.** P3 says darker towards МИД. Pictures (`high`, noon): the tundra a sunlit field (`far/far-05-land-tundra.jpg`),
the ice land a white plane with crystals (`far/far-06-land-ice.jpg`), the crags pale flagstones
(`far/far-08-land-crags.jpg`), the crater's black glass under a blue holiday sky (`far/far-09-land-heart.jpg`). One or two
prop kinds a far land (`ISLE.props.lands`), no ruin of the era, the same red-roofed village. `GLOOM`
(`config/worldgen.js`) and `gloomAt` (`shared/worldgen/cover.js`) are read by no file of `client/`. The forest proves the
game can be beautiful (`far/far-04-land-woods.jpg`).
**Why.** P3, `CRAFT.md` §1.
**Studios.** Elden Ring Limgrave → Caelid; WoW zone skyboxes and fog blended at borders.
**Direction.** (a) Sky, haze and sun by `gloomAt(her x, z)`: uniforms of `client/atmosphere.js`, `clouds.js`,
`weather.js`, never less to see; loaded with the painted look's modules (the start is at its budget). (b) One landmark
kit a far land from `tools/blender/` (a wrecked overpass, a dead tower block, a crashed flying car).
**Proof.** `far-shots.mjs` before/after; the sky's mean brightness must fall from the coast to the crater; `look-test.js`:
`low` unchanged.

### The what-if of shortcoming 1 (run E against B; no file of the game changed)

| | Now (B) | 2.7× packs, +1 a pack (`--dense 4`) | 4.9× packs, +1 a pack (`--dense 9`) |
|---|---|---|---|
| Packs on the island | 1149 | 3054 | 5684 |
| In a fight, hours 1–10 | 10–17 % | 12–21 % | 18–33 % |
| Kills a minute, hours 1–10 | 2.2–4.7 | 4.7–6.2 | 4.6–7.6 |
| Seconds between kills, median / 90th | 18.3 / 40.5 | 3.9 / 23.6 | 4.5 / 22.4 |
| Level 30 / 50 / 57 at minute | 177 / 557 / 831 | 120 / 373 / 562 | 120 / 350 / 500 |
| Level at hour 10 | 51 | 57 | 60 |
| Falls | 0 | 0 | 0 |

Five times the packs brings level 60 at hour 10 instead of 16.8 and still leaves her fighting under a third of the
time, with no fall. Density, pack size, respawn and creatures' health move together: shortcomings 1 and 3 are one
tuning pass, and `NEED` must be looked at after it.

## 4. Strong candidates that did not make the ten

- **The 24/7 stream's bot stops for good**: from minute 732 (level 33) it stands at (167, 3606) in Южные луга for the
  remaining 22 h (`tools/analysis/out/run-D-stream-bot-34h.txt`; `soak.mjs --bot pilot --hours 14` repeats it).
- **The auto-battle is lost from level 60** (309 min without a kill); it never tames, enchants or enters a dungeon.
- **Pets burn out in four hours**: level 100 at minute 250, when she is 34; one pet, no stable.
- **Performance unmeasured where it matters**: no frame time from a real card or phone; 29 textures re-sent every frame
  standing in the ice land; the details line at 99 % for 7+ minutes in a software Chrome.
- **Box creatures and bare lots before details arrive** (`out/v10ana/before-details/`).
- **The car is not part of the hunt** (32 of 795 km).
- **Dungeons pay 3–4× the field** and nothing in the world says so.
- **A fall costs nothing felt** (10 % of a level, back in 4 s).
- **Rank is a letter** (D…S changes only the HUD's colour).
- **Two games to keep**: every system alone first, «online later»; a rule «online in the same task or not at all».
- **The trainee island online skips three lessons** (chest, bag, pet).

## 5. What could not be measured

Frame rate, input lag, hitches; sound; a real phone; a person's pace and boredom; two real players in a room; the
dungeons' and the daily boss's pace (the docs' numbers taken); the public server; the other five classes; the old world.
