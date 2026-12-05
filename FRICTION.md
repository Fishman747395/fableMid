# FRICTION: the first 30 minutes of a new player (a first-time-user review)

Commit reviewed: `f73e3d4`. Nothing was fixed here; this is the raw material and the log.
Pictures: `tools/headless/out/first30/` (`NNN-what.jpg`, 960 px wide; below a picture is named by its number).
Contact sheets: `sheet-1-start-rostok.jpg`, `sheet-2-arrival-hope.jpg`, `sheet-3-hunts-ui.jpg`, `sheet-4-strip.jpg`.
Logs: `shots.jsonl` (a line a picture: her clock, why it was taken, what every HUD element said, where she was),
`events.txt` (every event of the Sim with her clock, every line of every talk).

## 1. How the material was captured

- `tools/headless/first30.mjs` (its head has the recipe) drives the REAL page in a headless Chrome (SwiftShader,
  1280×720, locale ru-RU, a browser with nothing kept), in parts that pass the browser's storage on:
  `start` (splash, menu, «Создать героя», class cards, settings, first look) → `noob` (Росток to the ship and the
  sailing) → `isle` (arrival, the film, the Old Fisherman, Hope, the elder, side tasks, hunts, to minute 30) →
  `ui` (bag, journal, map, B) → `looks` (the same first frame in the looks «Средняя» and «Высокая»).
- Her keys are a program's, pressed through the page's own input (`client/input.js bot`): `shared/noob-player.js`
  on Росток (every lesson, the bag, the boss and the ship too), `shared/autobattle.js` on the big island. The HUD is a
  hand player's: the «Автобой» line is not shown (one picture of it: 331).
- The game is run on by its own steps with nothing drawn until something happens (a lesson, a level, a task, a
  drop, a talk, or 20 s with nothing), then some frames are drawn on a made clock (a step a frame) and photographed.
  Talks and the film are never jumped: every line is photographed 0.4 s in, then Enter (4 s a line added to her
  clock for the reading). «Strips» are six pictures 0.1 s apart.
- Settings: graphics «Средние» (what a middling real video card is given; a software one would get «Низкие»);
  **the look is what a new browser gets: `low`, «Как было»** (`client/look.js LOOK_DEFAULT`). The server ran on the
  developer's own computer, so the page was in developer mode (all classes on the cards, a developer's line at the
  bottom of the pause): a player sees only the archer.
- `first30-fit.py` made the pictures 960 px wide; `first30-sheet.py` built the sheets.

What could NOT be captured, and why:
- **Sound.** Nothing was heard. Notes on sound are from `client/sound.js` and `assets/sound/` (what has a sound at all).
- **Feel**: frame rate, input lag, camera smoothness, hitches. A headless Chrome draws a frame a second.
- **Motion in full.** Strips exist for a bow shot, a level-up, the taming, getting into the car, the camera at the
  start; there is NO strip of her walk/run cycle, of a creature's blow landing, or of a pickup (the events I waited
  for, `slew`/`lies`/`item`, are not told in this play). `tools/headless/out/v9anim/` has the older motion sheets.
- **A human's pace.** The programs never get lost, never read, never miss. Росток took 7:29 for the program; a
  person will need about twice that. So the timeline's clock is the LOWER bound; a real first 30 minutes ends
  earlier in this timeline (about where the elder's first task is half done).
- **The walk from the quay to Hope.** The auto-battle called the car and drove the 1.6 km in 90 s. On foot it is
  ~2.7 min at a run (10 m/s) or ~5 min walking. Not seen.
- **The death at 08:30 is partly my script's fault**: for 18 s my «walk to the fisherman» keys were sent while
  the auto-battle had already put her in the car, so she sat still 60 m from the quay and skeletons killed her.
  What it still shows is real: a pack that kills a level-5 newcomer stands a few seconds from where she lands.
- Online, a phone, and other classes than the archer were not looked at.
- Left in the folder and not part of the material: `p-*.jpg`, `sheet-tmp*.jpg`, `dom-after-create.txt`,
  `state-*.json` (I could not delete them: the sandbox refused the removal).

## 2. Timeline (her clock → what she sees and does)

| Clock | What happens | Picture |
|---|---|---|
| −1:30 | Splash «FABLE», a ring, a progress line, a tip. 60–85 s here (software); a real machine: seconds | 000, 001 |
| −0:30 | Start screen: «Как будешь играть?» → «Создать героя», «Выбрать героя», «Настройки», «Токеномика · Скоро»; «Что нового» about portals to Minsk and Warsaw | 002 |
| −0:20 | Click «Создать героя»: **the page loads again** (the splash again), then shows **«Пауза»** with «Продолжить» and a wall of key help over the world | 003 |
| −0:10 | «Выбрать героя»: six cards, five say «Скоро» (developer mode: all open) | 004 |
| 00:00 | «Продолжить». Camp on Росток: fire, tent, three dummies, a red hypercar. Lesson 1/12 «Первые шаги» | 007–015 |
| 00:11 | Ran 110 m to the yard. 2/12 «Удар»: three shots into an orc | 016–023 |
| 00:21 | 3/12 «Заклинание» (ПКМ) | 024–030 |
| 00:28 | 4/12 «Рывок» (Q) → level 2 | 031–039 |
| 00:36–01:10 | Runs 290 m through the wood to the meadow | 040, 041 |
| 01:10–01:21 | 5/12 «Первая охота»: 8 wisps die in 11 s to piercing shots from 60 m. One cube drops | 042–044 |
| 01:21–02:02 | Runs 330 m to the chest. 6/12 «Сундук»: F → «Стальной клинок собирателя» | 045–047 |
| 02:10 | 7/12 «Сумка»: wears it → level 3, three wolf cards | 048–054 |
| 02:10–02:51 | Runs 340 m to the glade | 055, 056 |
| 02:51–02:56 | 8/12 «Питомец»: T for 3 s, kills the wolf, it is her pet. A green amulet drops | 057–064 |
| 03:04–04:24 | 9/12 «Машина»: C, F, drives 900 m of the ring road. «У дороги раненый…» passes by in the news | 065–075 |
| 04:24–04:54 | 10/12 «Лагерь орков»: 10 orcs in 30 s. The pet goes from level 1 to 8. Level 4. A green ring | 076–083 |
| 04:54–05:38 | 11/12 «Старый Гром»: 350 m to the hill; the boss dies in ~3 s. Level 5 | 084–088 |
| 05:38–07:29 | 12/12 «В путь»: **runs 1010 m to the pier, 1 min 50 s, nothing on the way** | 089–094 |
| 07:29–07:35 | F: the sailing, 6 s | 095–099 |
| 07:35 | The page loads the big island (dark screen, «Корабль в Тихую Гавань…»), then **«Пауза» and the key wall again** | 100–102 |
| 07:35–08:11 | The film, 8 lines | 103–110 |
| 08:11 | The quay of Тихая Гавань: sand, nets, the Old Fisherman, her car, and a row of ~25 creatures of every kind and level | 111–119 |
| 08:30 | She dies to skeletons by the quay (see §1), rises on the quay after 4 s | 128–130 |
| 08:35–09:02 | The Old Fisherman, 7 lines | 132–138 |
| 09:16–10:45 | Car to Hope, 1.6 km. «Впереди на телегу напали твари!» passes in the news | 145–157 |
| 10:52–11:32 | The elder on the square, 9 lines → «Пятнадцать волков» | 158–167 |
| 11:40–13:50 | Hope: goatwife (bell), smith → farmer (horseshoes, wolves at the sheepfold), a child (toy), a note to the warden: 5 talks, 3 tasks handed in | 169–202 |
| 14:35–15:03 | A mill outside: two more tasks | 204–211 |
| 15:51–18:07 | Bell found; first wolves (4 of 15); level 6; cubes | 214–235 |
| 18:55–20:18 | An innkeeper's task; flour handed in; level 7 | 239–249 |
| 20:58–22:44 | Wolves 5–8; a ring and boots (green) worn by themselves; cards; level 8 | 252–275 |
| 23:03 | «Необычный сундук»: a RED visor, a green cube, a card | 276 |
| 23:48–25:13 | Wolves 9–15; level 9; «Пятнадцать волков» done → «Орки Южных лугов: 0 из 50» | 279–292 |
| 25:13–30:05 | Hunts round Hope: cards, white and green things into the bag, pet level 17, **level 10** at 29:57 («Пора выбирать путь») ; the orc count stays 0 of 50 | 293–326 |

## 3. The friction log

Severity: 5 = a new player quits or decides the game is cheap; 1 = polish. Pillars are VISION.md's (P1 loot moment,
P2 hunt don't commute, P3 darker towards МИД, P4 Rappelz mechanics, P5 cars, P7 together); «craft» = CRAFT.md.

### Before she plays

| # | Clock | What is wrong | Evidence | Category | Sev | Hurts |
|---|---|---|---|---|---|---|
| F1 | −0:20 | «Создать героя» does not start the game: it reloads the page (a second splash), then shows a screen titled **«Пауза»** whose first line is «Продолжить». A new player who has not played yet is told she is paused | 003 | clarity, pacing | 4 | craft §6 |
| F2 | −0:20, 07:35 | The pause's key help is a 15-line wall of grey text laid over the world at low contrast, on top of the lesson box and the «Догружаю детали» line; it lists Лерони, PvP, taming, auto-battle before her first step. Shown again after the ship | 003, 101 | UI/text | 4 | craft §4 «pictures before words» |
| F3 | −0:30 | The start screen's «Что нового» talks of portals to Minsk and Warsaw, «Токеномика · Скоро» sits in the menu: none of it means anything to a newcomer, and nothing says what the game IS | 002 | clarity | 2 | — |
| F4 | −0:10 | Five of six class cards say «Скоро». The choice is no choice; the cards promise what is not there | 004 | clarity | 2 | P4 |
| F5 | all | **The look a new browser gets is «Как было»** (`low`): flat lime grass, no painted light, no clouds' shadows, noon for ever. The same first frame in «Высокая» has dark tall grass, soft light, clouds. The best-looking game we have is behind Settings → «Картинка» | 007 vs 333, 334; 327 vs 332 | look/lighting | 5 | P3, craft §1 |

### Росток

| # | Clock | What is wrong | Evidence | Category | Sev | Hurts |
|---|---|---|---|---|---|---|
| F6 | 00:00 | The first line the game says to a new player is «Сохранение загружено: вещей 0, видов карт 0». It stays in the news for the first half minute | 007, 016 | UI/text | 3 | — |
| F7 | 00:00→30:00 | The spell bar is one line of text («ПКМ Прицельный · E Град (ур. 3) · R Пронзающая · 1 Капкан (ур. 10) …») lying over her health bar: «500 / 500» is unreadable under it in every picture. No icons, no cooldown ring, locked spells listed as text | 007, 043, 079 | UI/text | 4 | craft §4 |
| F8 | 00:00 | «60 FPS» is on by default in the corner; «Догружаю детали… 98%» sits under it | 007 | UI/text | 1 | — |
| F9 | 00:00 | A red hypercar is parked by the camp fire of a tutorial about sticks and dummies, and three dummies stand 10 m ahead while the lesson says «площадка с манекенами … 110 м»: the eye goes to the wrong dummies | 007 | clarity | 2 | — |
| F10 | 00:11–00:36 | The lesson's marker is a pillar of gold light with a ring, and it stands exactly on the target: her, the orc she strikes and the damage numbers are inside it. The «dummies» of the yard are a live orc, a skeleton and a wolf with giant serif labels «СКЕЛЕТ ур. 1» in a font nothing else uses | 018–030 (sheet-4 rows 2–3) | look, clarity | 3 | — |
| F11 | 00:21–00:36 | Lessons 2, 3, 4 are each done by one key press within 7 s; each ends with one more grey line in the news («Урок пройден: Удар»). No sound for a lesson done or a level won (`client/sound.js TOLD` has no `noobDone`, `lvlUp`, `questDone`). Level 2 is a white glow for 0.3 s | 031, 033–038 | feel/juice, sound cue missing | 4 | P1 |
| F12 | 00:36, 01:21, 02:10, 04:54, 05:38 | Between lessons she runs 290, 330, 340, 350 and 1010 m over empty grass and through the wood: **about 4 of the program's 7.5 minutes are running**. The last leg to the pier is 1 min 50 s of nothing after the boss | 040, 046, 055, 056, 086, 090–094 | pacing/boredom | 5 | P2 |
| F13 | 00:56, 05:28 | The wood: trunks striped like barcodes, bright white birches, a flat lime roof, and unlit pure-red blobs (bushes) that look like missing textures | 040, 086, 276 | look | 3 | craft §4 |
| F14 | 01:10–01:21 | «Первая охота» is shooting at red dots 60 m away on a bright meadow: the wisps are a few pixels, never seen close; all 8 die in 11 s to the piercing shot. Her first kill has no face | 041, 042 | feel, clarity | 4 | P1, P4 |
| F15 | 01:19, 02:56, 04:40, 04:52 | What a kill leaves **whites out a quarter of the screen**: an additive disc and burst where the creature fell, over bright grass. She, the pet and the thing dropped are inside the glare. This is the «loot moment» as a new player first sees it | 043, 063, 078, 082, 084 | look, feel | 5 | P1 |
| F16 | 01:10–01:21 | 8 kills, one white cube. The first hunt teaches that kills leave nothing | events.txt 01:16–01:21 | feel | 3 | P1 |
| F17 | 01:19 | The label over the drop says «Куб заточки · зелёная», the news says «Подобран куб заточки (белый)» in the same picture | 043 | bug, UI/text | 2 | P1 |
| F18 | 02:02 | The chest: no burst, no thing flying out, a small line «+Куб заточки · белая» and a news line. And it gives an ARCHER a «Стальной клинок»; the lesson says «надень клинок» | 047 | feel, clarity | 3 | P1 |
| F19 | 02:51 | Taming: 3 s standing by a wolf with a text bar «▱▱▱▱▱▱▱▱▱▱ (стой на месте)», the screen goes red (she is bitten) and the wolf then has to be killed. The reward moment is the same white glare as F15 | 057–063 | feel, clarity | 3 | P4 |
| F20 | 03:04–04:24 | The car lesson is the best 80 s of Росток to look at, but «У дороги раненый: Та тварь…» scrolls by with nothing to do about it, and the lesson's text is cut by its box («…до лагеря орков · 9») | 065–075 | clarity | 2 | P5 |
| F21 | 04:24–04:54 | The camp: 10 orcs in 30 s. The pet gains 7 levels in 15 s, so the news is seven lines of «Питомец: уровень N»; what she herself did is pushed out | 077–083 | UI/text, pacing | 3 | P4 |
| F22 | 04:43→30:00 | **The pet's health bar is drawn as a big green rectangle at the bottom middle of the screen** whenever the pet stands between her and the camera (it nearly always does). It looks like a broken HUD element | 079, 084, 087, 158, 252, 276, 324 | bug, UI | 4 | P4 |
| F23 | 05:03 | The camera goes into a tent's canvas: a third of the screen is a white wall | 082, 084 | camera | 3 | — |
| F24 | 05:35–05:38 | «Старый Гром, хозяин острова» is a grey ball in a stone ring 40 m off, hidden behind the marker's pillar; he dies in ~3 s to her arrows and a level-8 wolf. No bar of his, no roar, no drop seen. The tutorial's peak is its flattest moment | 087, 088 | feel, pacing | 4 | P4 |
| F25 | 07:29–07:35 | The sailing: a ship of plain boxes on flat blue, nobody on deck, no wake; the whole HUD (spell bar, «Убито 23», news) stays on over the scene | 095–099 | look, UI | 3 | craft §2 |

### The arrival

| # | Clock | What is wrong | Evidence | Category | Sev | Hurts |
|---|---|---|---|---|---|---|
| F26 | 07:35 | After the ship: a dark screen, then **«Пауза» and the key wall again**. The sailing's mood is thrown away; she must click «Продолжить» to arrive | 100–102 | pacing, UI | 4 | craft §6 |
| F27 | 07:35–07:53 | **The film's first four lines are over nothing**: lines 1–2 («Был обычный мир…», «полезли монстры») show a brown hill filling the frame; lines 3–4 («Кроме МИДа», «Бейн, Ночной кошмар») show an EMPTY BLUE SKY. МИД's spire, the one thing the film is about, is never seen | 103–106 | bug, look | 5 | P3 |
| F28 | 07:53–08:11 | Lines 5–6 are the same still beach; line 7's town is fine; the last line is a close-up of her back with the row of dummies and the hypercar behind | 107–110 | look | 3 | P3 |
| F29 | 08:11 | **«Тихая Гавань's quay» is bare sand with a row of ~25 creatures of every kind and level** (a dragon, «Тиран смерти», an angel, a djinn, a naga, «Кентавр ур. 30», «Тёмный кошмар ур. 15»), each with a huge label. The first thing she sees of the big world reads as a developer's test line, and every creature the game holds for later is spent in second one. No ship, no pier, no people of a harbour in sight | 110, 117–119, 133 | look, clarity | 5 | P3, craft §10 |
| F30 | 08:35–09:02 | The Old Fisherman and the elder of Hope are the same model; she meets both within 3 minutes. The fisherman speaks streamer slang («крч», «соу», «лудирую»): meant (the creator's cameo), but with no sign that it is a joke it reads as unfinished text | 133, 162 | look, UI/text | 3 | craft §4 |
| F31 | 08:30 | A pack that kills a level-5 newcomer stands seconds from the quay; death is a brown box «Ты пала. Возрождение на площади через 4 с» and «Потеряно опыта: 14» | 128 | pacing (partly my script) | 2 | P2 |
| F32 | 09:41, 10:45 | Road events («ambush», «Впереди на телегу напали твари!») are one news line among five while she drives past at 60 km/h. Nothing on the screen points at them | 153, 157 | clarity | 2 | P2, P5 |

### Hope and the hunts

| # | Clock | What is wrong | Evidence | Category | Sev | Hurts |
|---|---|---|---|---|---|---|
| F33 | 10:45 | Город Надежды is a clean modern European town (zebra crossings, bus stops, classic fronts) with almost nobody in the street. After a camp of tents and a beach it is a third style; nothing of «a zone that rots» | 157, 158, 169 | look | 3 | P3, craft §4 |
| F34 | 11:40–13:50 | The townspeople are box figures (cube heads, stick arms held out stiff) beside a detailed heroine and a detailed elder | 171, 179, 186 | look | 4 | craft §2, §4 |
| F35 | 10:52–13:50 | Six talks in three minutes, 28 lines. The talk's camera work is good, but the elder's close shot (162) sits low, his head in the frame's lower half, and nothing is voiced or has a sound | 159–202 | pacing, sound cue missing | 2 | — |
| F36 | 13:50→30:00 | The task list holds five tasks, covers the top right quarter of the screen, and is half see-through over the world; chest loot is drawn under it and overlaps it | 252, 276, 288 | UI/text | 3 | — |
| F37 | 23:03→24:56 | The chest's list («Необычный сундук / Опыт +57 / Забрало ужаса · красная / …») is still on the screen 1 min 50 s later, over the task list | 276, 288 | bug, UI | 3 | P1 |
| F38 | 23:03 | **A RED thing (tier 4 of 5) at level 8** comes as one small red line in the news, «Надето: Забрало ужаса собирателя (красная)», worn by itself. The rarest drop of the half hour has no moment at all, and nothing changes on her | 276 | feel/juice | 4 | P1 |
| F39 | 21:57, 22:25 | Things are worn by themselves («Надето: …»): she never opens the bag, never compares. When she does (I), the things are glyphs with «ур. 10», not their pictures, though the card on the ground had one | 260, 263, 328 vs 079 | feel, UI | 3 | P1 |
| F40 | 15:51–25:13 | The elder's «15 wolves» takes 13.5 min of a program's play; from 17:30 to 20:58 not one wolf. Most frames of the hunt are her alone in a field, the creature a few pixels at 30–60 m | 222–262 (sheet-3) | pacing | 3 | P2 |
| F41 | 25:13–30:05 | «Орки Южных лугов: 0 из 50» for five minutes while she kills orcs by Hope (not «Южные луга»): the count never moves and nothing says where to go; and 50 after 15 is a wall | 292–326 | clarity, pacing | 4 | P2 |
| F42 | 29:57 | Level 10, the class's first new spell and «Пора выбирать путь» are two news lines and a 0.3 s glow | 324 | feel/juice | 3 | P4 |
| F43 | 30:05 | Back in the game after a reload she stands on the quay again, not where she left | 327 | clarity | 2 | — |
| F44 | whole | No music, no footsteps, no ambience outside the wood, no sound of a creature dying, a level, a task or a lesson (read from `client/sound.js`; not heard) | — | sound cue missing | 4 | craft §6 |

## 4. TOP 10 to fix first (most change in feel for the least work)

1. **Give a new browser the good look** (F5). `client/look.js LOOK_DEFAULT` + `client/gfx.js guess`: the look follows
   the graphics guess («Средняя» for a middling card, «Высокая» for a strong one), `low` only for a weak one.
2. **Stop the kill's glare** (F15). `client/juice-fx.js` rings/stars and the drop's foot in `client/loot-fx.js` /
   the drops' view: on a bright ground draw the disc in its rarity's colour at a middle tone, not added white
   (`CLAUDE.md` already has this rule for wide things); cap its size by tier.
3. **Mend the film's first four shots** (F27). `client/intro.js SHOT.spire`, `spire2`: the aim's height (1900,
   2700 m) looks over the spire; aim at what is drawn (the beacon's own height) and check each line with
   `tools/headless/intro-shots.mjs` in the DEFAULT look.
4. **«Создать героя» starts the game** (F1, F2, F26). `client/menu.js show()`/`choose()`/`pause()`, `client/map-way.js`:
   after a new game or the ship, go straight to «Кликни, чтобы играть» over a clean world, not «Пауза»; the key
   wall (`index.html #keys`) only on a pause she asked for, shortened to what her class and level have.
5. **Take the drill line off the quay** (F29). `shared/config/drill.js` (`from`, the line) / `shared/island-drill.js`:
   move it out of sight of the spawn (behind the dune, or a fenced «полигон» 150 m off) so the first frame is a
   harbour: the pier, the ship she came on (`client/noob-view.js buildShip`), the fisherman.
6. **Hide the pet's bar when it is close to the camera, and the marker off the target** (F22, F10).
   `client/monster-views.js` (the bar's sprite: no bar within ~3 m of the camera or scale it by distance);
   `client/noob-view.js MARK`: the pillar fades within ~12 m and for `swings`/`kill` lessons stands beside the place.
7. **A HUD that reads** (F6, F7, F8, F21). `index.html #spells` over `#hp`: move the bar up one row and show only
   the spells her level has; `client/hud.js SAY.loaded`: nothing for an empty save; `petLvl`: one line per fight;
   FPS off by default (`client/gfx.js`).
8. **Sounds for winning, from files we have** (F11, F42, F44). `client/sound.js TOLD`: `lvlUp`, `noobDone`,
   `questDone`, `sideDone`, `noobChest` → existing `tamed`/`raise`/`renew` at other pitches (as `LAND`/`TOOK` already
   do); a bigger, longer level-up on her (`client/juice-fx.js`).
9. **Cut Росток's running** (F12, F14, F24). `shared/config/noob.js places`: bring the meadow, the chest and the
   glade within ~120 m of each other; put the pier's lesson on wheels («C — и на причал») or move the boss's hill
   by the pier; `packs.meadow.kind`: a creature with a body (a wolf cub, a boar) that comes AT her, not a dot;
   `packs.boss`: health ×3 and his own bar (`#boss`) so the fight lasts ~20 s.
10. **A rare drop is a moment; the next task is reachable** (F38, F37, F41). `client/loot-fx.js` (`LOOT.told` from
    blue: also for a thing out of a chest and one worn by itself: its card on the screen for 3 s);
    `client/chest-feed.js`: its list goes after ~6 s; `client/quest-view.js`: «Орки Южных лугов» says the way and
    the distance («к югу, 900 м») and the map's mark; consider 20, not 50.

Not in the ten, next: townspeople's models (F34: Higgsfield, the owner's credits), the wood's trunks and red bushes
(F13), the sailing (F25), the tent and the camera (F23).

## 5. What is already good (keep it)

- The talk scenes: bars, cuts between the two, over-the-shoulder shots, names in gold, Enter/Esc under the line
  (133, 162, 179). The best-looking minutes of the half hour.
- The elder's and the townspeople's writing: short, dry, in voice («Пятьдесят — это орки. Это потом.»).
- The lesson box: «РОСТОК · 5/12 · ПЕРВАЯ ОХОТА», what to do, the key, the count and the metres. Always clear.
- The thing's card on the ground: its picture, its numbers, «в этом слоте ничего не надето», «F — подобрать» (079),
  and the beam by rarity seen from far (043, 276).
- The heroine's model and the car: both hold a close-up (110, 157).
- The splash (001), the map with its legend (330), the journal with «▶ Автобой» on each task (329).
- The tempo of rewards on Росток: a level every 1–2 minutes, a pet at minute 3, a car at minute 3, a boss at 5.
- No page error in any part of the run (0 in ~2.5 h of pages).

## 6. After (the TOP 10, fixed on the branch `v10fix`)

The run was recorded again with the same script and settings (`tools/headless/first30.mjs`, graphics «Средние», a
browser with nothing kept, the same programs at the keys): `tools/headless/out/first30-after/` (`NNN-what.jpg`,
`shots.jsonl`, `events.log`). Every change that can be seen has a before/after pair of the same moment there,
`ba-NN-what.jpg` (`tools/headless/ba-sheet.py`). A moment that luck decides in a real run (a red thing out of a chest,
a level, the boss, the first hunt, the task of the orcs) was staged the same way on the code before (`2261d32`) and
after: `tools/headless/first30-moments.mjs`. Sound was not heard here either: a headless browser plays nothing.

| # | What | State | Before → after | Pair |
|---|---|---|---|---|
| 1 | The good look for a new browser (F5, F8) | done | the look follows the graphics preset («Средняя» here: painted light, clouds, tall grass) instead of «Как было»; the frame counter is off | `ba-01-first-look` |
| 2 | The kill's glare (F15) | done | a kill by the camera whites out 8.6 % → 2.5 % of the picture (`kill-white.mjs`) | `ba-02-kill-glare` |
| 3 | The film's first four shots (F27) | done | lines 1–4 show МИД's spire with its beacon, not a hill and an empty sky | `ba-03-film-spire` |
| 4 | «Создать героя» starts the game (F1, F2, F26) | done | no «Пауза» and no 15 lines of keys before her first step, nor after the ship: «Кликни, чтобы играть» over a clean world; the keys' help is her class's only | `ba-04-straight-into-play`, `ba-04-after-ship` |
| 5 | The drill line off the quay (F29) | done | the ~25 dummies and the test field stand on a yard of their own 650 m from the quay, 200 m from any road and any task's place (first moved 400 m: there it stood 38 m from a stop's inn, between the first side tasks, and the auto-battle fought its dragons; moved again) | `ba-05-quay` |
| 6 | The pet's bar, the lesson's pillar (F22, F10) | done | no bar is drawn by the camera; the pillar fades by its place | `ba-06-pet-bar` |
| 7 | A HUD that reads (F6, F7, F21) | done | the spell line holds only the spells her level has (9 entries → 5 at level 1) and is clear of «500 / 500»; no line for an empty save; one line for the pet's levels | `ba-07-hud` |
| 8 | Sounds for winning (F11, F42, F44) | done, not heard | `lvlUp`, `noobDone`, `questDone`, `sideDone`, `chest`, `noobChest` play chords of `tamed`, `raise`, `renew`, `crit` at other pitches (`client/sound.js WON`; no new file); a level is a moment on her: its number 60 px high for 2.6 s, a gold wave, her glow; with a new spell or rank, the fanfare of a gold thing. Still no music, steps, ambience or death sound of a creature (they need files the owner brings) | `ba-08-level-up` |
| 9 | Росток's running (F12, F14, F24) | done | on foot between the lessons 2470 m → 970 m (the longest run 1035 m → 250 m); the program's whole Росток 7:29 → 5:10; the first hunt is skeletons that come at her as a pack; Старый Гром has his own bar and 4176 health instead of 1114: 3 s → 21 s for the archer's program, none of the six classes falls to him (the slowest, the warlock, needs 55 s) | `ba-09-rostok-plan`, `ba-09-first-hunt`, `ba-09-boss` |
| 10 | A rare drop is a moment; the next task is reachable (F38, F37, F41) | partly | a blue or rarer thing out of a chest gets the moment a drop taken has (its name, the wave, her glow, its sound); a chest's list leaves 6 s of the GAME after it came (it was aged by frames: in the first run nothing was drawn for minutes, so it stayed; a tab not looked at did the same); a task of kills says «ближайшие к северо-востоку, 590 м» (the pack the map already marks). Not done: the thing's own card on the screen for 3 s; 50 orcs are still 50 (the elder's joke names the number: the owner's call); the «Южные луга» of the title are wherever the nearest orcs are | `ba-10-red-thing`, `ba-10-task-way` |


Tests: `npm run lint`, `npm run typecheck` and the whole `test:fast` (93 files) pass. `online-cars-test` and
`island-places-test` failed in their one test of a step's time («a step takes well under a step's time») while the
machine was loaded by other programs, on `2261d32` just the same, and pass on a quiet one. `autobattle-test` (the
hour: 3.0 kills a minute) and `i18n-test` (31 lines with no English) went red inside this work, at the first move
of the drill line and at the new start, and are green again. `tools/world-same-test.js` guards the old world's
print: neither the drill line nor Росток is in it, so nothing was saved with `--save`.

Seen on the way, not fixed: the camera still goes into a tent's canvas (F23); the boss's bar lies under the right
end of the lesson's box on a narrow screen; a creature's fire on her at dusk is a wide yellow glow.
