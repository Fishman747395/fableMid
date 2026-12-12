# The plan of GtaMidFable

The decision and its reasons: GTAMID `PLAN-CODE.md`, «A new game round the Fable core: GtaMidFable» (12 Nov).
Each milestone: write, tests, the owner looks at it in the game, then the next.

| # | What | State |
|---|---|---|
| 0 | The folder: the core as it stood, `CLAUDE.md`, lint, typecheck, the tests green | built 12 Nov (its code is kept in `backups/milestone-0/`: the core's own 5×5 city, 40 tests) |
| 1 | The core on the real map, single player: she walks its hills, decks and kerbs; cars by type, crashes by weight, the camera; the drivers on the road graph | built 12 Nov; the owner drove it the same night (the camera hitched on turning: fixed, see below; **the fix is not yet seen by the owner**) |
| 2 | Online: the copied server, a new snapshot, a new `PROTOCOL`; the browser predicts with the same Sim | first slice built 14 Nov (below, «Online, the first slice»), then the shared creatures («Online, stage A») and the players' cars («Online, stage B»): players in one room, archer against archer; on the public server since the owner's word the same evening («чтобы люди заходили и могли играть со мной»); next the Fable polish from the F8 logs |
| 3 | The game's systems, in the order the owner names (**next, the owner on 13 Nov: the shop and progress**): the police, spells and monsters, the shop and progress, jobs, races, aircraft and the dragons, the dungeons' play, the MID duels. **The story is not built at all until the rest of the game is ready** (the owner, 13 Nov): do not propose it, do not prepare for it | the police: built 13 Nov (first cut, below), **not yet driven by the owner**; the monsters (with the fight, the cards, the taming, the pet, the invasions, the things that drop): built 13 Nov at night with the owner asleep (below), **not yet played by the owner**; the classes: the frame and the archer built 13 Nov, the assassin and the healer 14 Nov (below), **not yet played by the owner**; progress (levels 1-100, ranks, tiers and spells by level, alone and online): built 15 Nov at night (below), **not yet played by the owner**; the start in МИД by the Defenders' HQ and the dungeons' play (six dungeons by MID's plans, alone and online): built 15 Nov at night (below), **not yet played by the owner**; the rest not started |

## The infrastructure by the roads and round Город Надежды (11 Dec, night): the owner's paintings `tools/gpt/raw/infra-*.png`, pillar 2

Built by an agent overnight; the owner looks in the morning. **A layer over the island, laid last** (`shared/infra.js
infra(W)`, after the abandoned town's packs): it moves nothing (`tools/infra-test.js` builds the island with the layer
off and compares every pack, kit, prop, place, stop, task, portal and road). One early step, `infraLots`, levels the
gas station's ground into the hillside on the Tract (a lot by the wolves' den at 1416 m re-rolled kits and a task's
place: the checkpoint there has no lot and stands on the land as it lies).

- **The roadside** (`INFRA`): along `tract`, `west`, `east`, `hope-ring` a site every 470 m ± 60 (the kinds in turn:
  billboard, bus stop, motel, wreck, station, checkpoint; one that does not fit there gives way to a small one), the
  longest stretch with none 622 m on the Tract, 570 m west, 599 m east (25 s at 25 m/s). The hero pair by name
  (`fixed`): the station at 1410 m on the right, the checkpoint at 1426 m on the left. Power poles with wires along the
  Tract and the ring road.
- **Round the town** (`HOPE_INFRA`, `shared/infra-hope.js`): each place found by its bearing from the town's middle
  and how far, the nearest ring first: the scrapyard (east, on the hill), the cemetery (north-east, the highest
  ground that fits), the pumping station (south-east), the market (before the gate, left of the Tract), the turbines
  and five pylons (north), two farms (north: three plots; west: five), a yard where at least three plots fit.
- **The rules of a place** (`infra-parts.js clearOf`, `unfit`): no pack's home on its ground, no portal, task, stop,
  place of the plan, the wall's keep, the abandoned town, the start within its round; every wall's corner on dry
  ground clear of every road by 1.2 m and of every wall and trunk by 1 m; no kit's ground under it; no roadside site
  within 18 m of another road (a junction's corner: the test's driver cut one through a motel).
- **The dead of the cemetery** (`shared/graves.js`, `GRAVES`): by night (21:30 to 4:30 of the step's hour), she
  within 70 m, up to three skeletons of her level rise by the graves; at dawn, or she 140 m off, they are gone. The
  game alone (fetched after it begins, as the gate's defenders).
- **One look**: `tools/infra/build-models.py` (a flat colour a face, one rule of wear, no pictures, one material);
  `client/infra-view.js`: a mesh a site, instanced rows, fences and graves, one mesh of signs, of wires, of laid
  ground; by night halos and pools of what glows, no light.
- **Open**: the start's weight guard (`tools/load-test.js`, 5.16 MB) fails by 46 KB: the builder is shared code of
  `buildIsland` and cannot come after the game begins without two maps (the server's and the page's); the owner's
  word is needed (raise it with a note, as every builder before, or lay the layer late on the page). Car upgrades at
  the garage, living farmers and traders, wolves that come for the farms, the dead online: not built.

## Город Надежды walled: a safe city (11 Dec): the owner's «большой город за стеной, один вход, защитники у ворот»

**What.** The town's round is 1.5 times what it was (180 m: `HOPE_TOWN.round`; two cross streets and two back streets
each side, 204 houses), and a wall stands round it (`shared/hope-wall.js`, numbers `HOPE_WALL`): sixteen stretches,
a tower at each corner, real walls of `W.solids` of any height, **one gate**, where the Tract crosses the ring, square
to it (a car drives through; the Tract runs on inside as before, onto the main street). A wall askew to the map's
axes is a row of boxes cut fine (`slice`), so that a body slides along it. **The portals stand inside**, in their
court by the gate, between the gate's road and the main street (`T.court` → `W.byHope.portals`; the same builder,
the same four rings in their order); the park is across the main street. The daily boss's stone stays where it was,
outside (it is not cut off). **The roads**: the generator is untouched (so are its packs, stops, hamlets, lanes); the
island cuts the west and the east way where they cross the round 236 m from the town's middle
(`island-ways.js walled`) and a ring road, `hope-ring` «Объездная», leads to them from the Tract 38 m before the gate,
round the north of the wall; a cut way's points keep how far along it they were (`island-roads.js`), so every field
and roadside thing along it stands where it stood. Of the whole island only the twelve young packs round the town
moved (every other pack, every site and stop, all but five kits by the town are as they were).

**Safe.** Inside the wall nothing goes for her and nothing hurts her: `keepSafe` (a step of her game) keeps her
`safe` up while she is inside and strikes nobody; the creatures' own rule does the rest (alone `monsters.js foeOf`,
online `herd.js`: the room asks her `safe` as ever, nothing new on the wire). No pack stands nearer than 285 m from
the middle (the zone's own rule), and an invasion never begins there (the island has no city of the invasions:
`raid.js cityAt`): **invasions are off for Hope**, by the rule that already was.

**The defenders** (`shared/hope-guards.js`, numbers `config/hope-guards.js`; the game alone: the page fetches them
after the game begins and sets `on`, as the field bosses): six heroes of five classes at their posts before the gate
(a warlock, a healer, a blade, an assassin; two archers on the pylons' ledges), her own classes' models. A creature
within 46 m of the gate, or inside the wall, is theirs: a blow takes 22 % of its full health (2 % of a leader's);
nobody goes for them, nothing hurts them. What they fell is hers only if they dealt at most half of it.

**The look.** `client/hope-wall-view.js` + `hope-guards-view.js`, fetched after the game begins (`client/hope-late.js`,
which now also fetches `hope-village.js`: the start is no heavier than it was): parts from
`tools/blender/hope-wall.py` (`assets/models/hope/wall.glb`), welded into one mesh a material (five draws), the
port's concrete and steel (CC0), a sheet of signs of its own (`tools/textures/hope-wall-tex.py`); lit slits, the
arch's coffers and the town's name glow by night, the lamps' halos and pools of light lead in. Pictures:
`tools/headless/out/hope-wall/` (`hope-wall-shots.mjs`). Test: `node tools/hope-wall-test.js` (in `test:fast`).

**Online, the next step (not built: no `PROTOCOL`, no server change now).** The defenders only stand (the page
draws them at their posts). To make them fight there: (1) they are the room's, as the herd is: `Guards` stepped by
the room over `room.herd` (`near` → the herd's creatures by the gate; `monsters.fall` → the herd's own fall, with the
strikers' share: `afterHerd` gives a kill only to those who struck); (2) their state on the wire: six short arrays
(place, yaw, swing, foe) only to players within `NET.sight` of the gate, only when changed, and their shots as
notes (`PROTOCOL` + 1); (3) the page draws them `NET.behind` in the past, as the creatures. Also to decide with the
owner: inside the wall a player is safe from players too (`hurtHero` is shut by `safe`), and one who shoots out of
the gate is unsafe only while her blow is wound up.

## The abandoned town by the Tract, Old Brod (11 Dec): the owner's «заброшенный город у Тракта», pillars 2 and 3

**Where and why.** Тихий Брод is a living village (its innkeeper, two tasks, a third's skeletons), so it is kept; the
abandoned town stands 1025 m along the Tract from the harbour (`ATOWN.find.at`), 185 m past Тихий Брод's middle, on the
right going to Город Надежды (the left has the old castle of the task «banner»). The place was chosen by a search of
the Tract's 400–1300 m: the most level ground by a level, straight stretch (its ground within 2.2 m of the road's
height; the road within 0.3 m over the town's front), now a number of the plan.
**What.** `shared/atown.js` (numbers `config/atown.js`), its houses the half-abandoned town's (`town-parts.js`): no
wall; a main street off the Tract through a square with a dead fountain (25 m off the road, open to it from the
harbour's side), a side street each way, 15 ruins of 2–4 storeys (three across the Tract), a fallen water tower, seven
wrecks, signs «BROD» and «KEEP OUT», rubble; nobody lives in it. A frame along the Tract lays the plan; a house's box
lies along the map's axes (the Tract runs 39° askew there, so the houses stand askew to their streets).
**Nothing of the land moves for it.** It is laid LAST over a land built as if it were not there (only its lot is
levelled early and its houses' and paving's plants cleared): every kit, every pack outside its round, every task's
place is as before; the six packs of the land in its round are taken away (measured against the copy without it).
Registered as a place it reshuffled 5 300 packs of the zone's one stream and changed a field boss's kind: not done.
**The hunt.** The land's kinds (wolf, blue and red wisps) at +3 levels (10 where the land is 7), three to a pack, the
first a seasoned one: 5 packs in the streets, 10 in the walled houses' ground storeys, and the boss by the fountain, a
warden wolf of level 12 drawn as a land's boss (`W.darkBoss`), on a 34 m leash. No pack within 26 m of the Tract's
middle (a room's: 13 m). `node tools/atown-fight.js`: an archer of level 7 in six blue things clears the main street's
packs in 8 s at full health and the boss in 16 s (her lowest health ~65 %); in green things the boss takes her to ~25 %.
Not hard for blue gear with the numbers the owner gave: the knobs are `ATOWN.up`, `size`, `boss.up`.
**The look.** `client/atown-view.js`, fetched after the game begins: the Sim's boxes in a broken-plaster photograph
(Poly Haven, CC0: `assets/CREDITS-atown.md`), eight draws for the whole town; broken wall tops, rafters, chimneys, ivy
are the picture's alone; models `tools/blender/atown.py`, pictures `tools/textures/atown-tex.py`. Iterations against the
owner's paintings: `tools/headless/out/atown/LOG.md`. Tests: `node tools/atown-test.js` (in `test:fast`).
**Left:** online the boss's dark look (a body there has no home to tell it by); the town on the page's map (M); a
chest; a task that sends her there; puddles and wet asphalt as the paintings'; the Tract's own surface there.

## The field bosses (11 Dec): the owner's wish, pillar 4 («field bosses») and 6, the game alone
In every land of the island that has creatures one boss roams, and one super boss on the whole island
(`shared/field-bosses.js`, numbers `shared/config/field-boss.js`, `sim.bosses`; the page sets it on, alone only).
- **Who.** A land's boss is its most common creature, counted in the map's open packs as the game stands them
  (`commonIn`: the generator's packs, the zone's, the fields'; not a villa's rooms, a stop's hosts, a glen's), in the
  form or sort it has there: Берег Гавани a blue wisp, Южные луга a wolf, Пустыня a salamander, Лес и озеро a small
  centaur, Тундра an ice wolf, Ледяной край a small dragon, Болота a naga, Небесные утёсы a djinn, Кратер МИДа a death
  tyrant. Its level is its land's last. The super boss lives in the crater (the strongest land with creatures, levels
  60–100: it is reached by the rim's pass, and the level gate keeps everyone under 60 from it): the crater's NEXT most
  common kind, a dragon, because its most common one is already its land's boss (two death tyrants in one land would
  be one boss twice).
- **How strong.** A boss is a creature of a warden's grade (`GRADES[3]`: health ×14, blow ×2.6, experience ×14), the
  super boss of a dungeon's final boss's (`GRADES[4]`: ×45, ×3, ×45); the size is its own: ×1.5 and ×2 a creature of
  its kind and form. (The brief said ×8 and ×20 for the health: the file's grades are 14 and 45, and one rule for a
  dungeon's strong ones and the field's was kept; `FIELD_BOSS.sorts[n].hp` makes it another number in one place.) It
  is a leader (`boss`): its guard, its blow on a circle, its rage, never stunned, afraid or asleep.
- **Where it walks.** Six stops of its land's packs' homes spread over the land (the furthest from those taken),
  joined by hops of 50–260 m from home to home, every hop looked over every 5 m: its own land, dry, not steep, no wall,
  out of every town, village and villa by its leash (60 m). 1.6–10 km a way, walked there and back at 2 m/s. Far from
  her it is no creature of the game (a few numbers a step); within `MON.wake` it is a loose creature that walks its
  way as a dungeon's patrol does. Led 60 m from where it left its way, or over its land's border, it lets her go,
  walks back and is whole again.
- **The gate.** A boss of a tier her level has not opened is never one of the creatures: not stepped as one, not
  drawn, not on the map, not told of.
- **What it leaves.** A land's boss: a thing of blue or better every time (a leader's roll), a card as any creature
  of its tier. The super boss: red or gold, and a card of its own kind. Back 10 minutes after it fell, the super boss
  60, at a point of its way of its own luck, never before her eyes.
- **No other number moves.** Its luck is `rng(seed ^ FIELD_BOSS.seed)`, its creature's number is of a range of its own
  (`FIELD_BOSS.ids`): with the bosses on, the packs, the creatures' numbers and every other stream are what they were
  (the test compares two games).
- **The page.** Its look is its kind's model in its form, tinted (`monster-looks.js BOSS_LOOK`: a land's boss dark
  blood red, the super boss black-violet, each burning from within; no new file), a ring and a diamond of its colour
  (`monster-views.js FIELD`), its name over the fight's bar and by her («Вожак лугов: Волк», «Гроза острова: Дракон»:
  `client/field-boss-words.js`, English in `i18n-fable.js`), a mark on the map (M) where it walks, two lines of news.
  The looks are asked for before one is met (`MonsterViews.update`): no shader is built in the frame a boss is first
  seen (counted in a headless Chrome: `tools/headless/boss-shots.mjs`).
- **Measured** (`node tools/field-boss-fight.js`: a heroine of the boss's level, dressed as its land's hunters, the
  pace-bot's keys): the first lands' bosses fall in 4–15 s, the middle lands' in 26–81 s with her health down to
  13–78 %, the archer falls to the swamps' naga; the crater's two cannot be felled alone at level 100 (she falls in
  9–24 s with 1–3 % of its health taken): they are for a party, which the game does not have yet.
- **Tests.** `node tools/field-bosses-test.js` (13: who, how big and strong, its way, the roam far and near, the leash
  and the border, the gate, the drops, the respawn, the same game twice, no other number moved, none online, the
  fight), in `test:quick` and `test:fast`.
- **Not done, known.** A boss's fall is not kept between visits (a page loaded again has every boss alive: its
  record is the next step, with the online one); the auto-battle goes round a boss as round every leader (pillar 6:
  by hand only); no sound of its own; a land's boss walks through its land's packs' homes, so a fight with it may wake
  a pack; not seen on a real video card (headless Chrome only).
- **The online step** (the owner's: anything of online is asked first). (1) The bosses are the room's: `Herd` gets a
  `FieldBosses` of its own stepped by the room (`eyes()` and `wakes` of every player in the place of `sim.hero`;
  the gate by each player's level: `Herd.wakes`, `foeOf`, `seen`), its creature one of the herd's loose ones, so
  blows, guard and `afterHerd`'s drops work as for any creature; `loot.js drop` already reads `m.field`.
  (2) The wire: `protocol.js packMon`/`readMon` carry `field` (a boss's look and name on the page), `PROTOCOL` + 1;
  the map's marks need the bosses' places beyond `NET.sight` (a small word in the snapshot now and then, or a mark
  only while near). (3) Its fall and its time back are the room's, kept across a restart if the owner wants
  (`DATA`), one for all players of the room; who gets its things: every striker (`afterHerd`, each by her own
  `fate`), which makes a boss a thing to fell together (pillar 7). (4) The away-play (`server/away.js`) must go round
  a boss as the auto-battle does. (5) `tools/online-test.js`: a boss in a `bare()` room struck by two, the gate for a
  low player, the bytes of a snapshot.

## The graphics' ten points (7 Dec): the owner's «составь 10 пунктов переображения», «делай все по порядку до утра»
An audit (the skill `threejs-aaa-graphics-builder`'s scorecard: ~1.5 of 3, cyberpunk nowhere, loot whitening the
picture, the town over its draw budget), then the points in the owner's order. Everything new to the picture is a
look's part (`lights.neon`, `paint.light.rimNight`, `lights.cars.under`): `low` has none (its night never comes) and
stays as it was; numbers are the picture's, in `client/look.js`. No light of three.js, no pass over the picture.
- The loot (`drops-view.js`): a beam's halo is laid over in its tier's own deep colour (`haloTone`), not a colour
  brighter than itself (it went white over sky and sand: every tier one white column); smaller pools on the ground.
- Neon on Hope's main street (`real-city-facade.js NEON_FN`, `facadeMaterial(neon)`): over each shop of a row a sign
  of tubes (a panel, a tube round it, letters of segments), now and then a tall one down the wall; five colours, lit by
  day, glowing at night with a light round it on the wall. The front's own shader: no draw added.
- Her figure's neon rim at night (`paint.js`, `rimNight`): its own colour, only partly her clothes'.
- The frame: the people's unshown «!» «?» and sacks were drawn shrunk (~96 draws on the main street): hidden after
  the first `WARM` frames (`npc-view.js`); the would-be heroes further than 130 m not drawn, their shadows only within
  50 m (`hope-village.js`). Main street, high: 427 → 331 draws (low: 422 → 327).
- The wet street: each lamp mirrored where its head meets the street, drawn out along the look (`streaksOf`: one draw).
- Neon under her car and the fast kinds' at night (`night-lights.js`, `cars.under`).
- A creature's health drains from the right in a frame; what a blow took stays a pale bar a moment (`monster-views.js`).
- The town's glow over it from afar at night (`skyGlowOf`: one quad, out near the town).
- Not done: softer shadows (past 3 texels the PCF filter's edge breaks into bands: gfx.js's own reason; a real fix is
  cascades, two shadow passes); the brown «slab» behind the town's entry (not the ground's picture: the far land's);
  МИД as a megacity (pillar 3: МИД is the fallen city's nightmare behind the rim; the neon is the towns' — the owner's
  word to come). The lands darken towards МИД already (`gloom.js`, 15 Nov).

## A jump when she is held (6 Dec, evening): the owner, «на автобое персонаж может застрять в текстурах; если застревает, пусть прыгает»
- The auto-battle's keys walk her and she gets no further than `AUTOPILOT.hop.moved` (0.6 m) in `hop.secs` (1.2 s): a
  jump where she is going, again each 1.2 s while she stays (`autopilot.js hop`); only on her way somewhere (in a fight
  her walk is held by the creatures she is at), only the auto-battle's (`hopping`: the stream's bot plays as tuned).
  The watchdog (12 s and more) is for what a jump does not get her out of. 1-8 jumps an hour of play.
- Its test (`autopilot-test`: into the spire's wall, a jump each 1.2 s; on open ground none). The hour's test of the
  auto-battle now takes four starts (the owner's choice): one jump in an hour sent one start from 67 % of hunting to
  61 %; four starts with and without the jump gave the same (66-72 % against 67-70 %, the same kills). Its errands'
  bar now holds a step's own time (`task.secs` and `perKm` a km, within `task.walk`): 182 s measured against 180.

## The room quicker, room.js and monsters.js split, the others' things seen (6 Dec, morning): the owner's «делай твой порядок + рефакторинг», «6 да»
- **The room's step** (a full room of 16 among the island's packs, `island-places-test`, red since wave 1): ~5.7 →
  ~4.1 ms on this 2.3 GHz core (back to back, three runs each). Where it went (a profile of the steps alone): every
  pair of 414 creatures kept apart (85 000 a step) → only the pairs that may touch (`monster-space.js apartAll`, the
  same order); every pack of 6 266 asked of each of 16 players → a grid of the packs (`nearPacks`); a creature's place
  a step kept as a new object → the oldest reused (`herd.js` trails); each player's game asked all 414 for those in
  her sight → the cells round her (`sightGrid`); every person of the far towns asked for his spot every step of every
  game → worked out once a map (`quests.js spotsOf`). No rule changed: the creature, fight, pet, online tests green.
- **Split, no behaviour change:** `server/snapshot.js` (what she is sent) out of `room.js` (675 → 573 lines);
  `shared/monster-walk.js` (a body's walk, goTo) and `monster-space.js` out of `monsters.js` (848 → 728).
- **The others' things seen online** (TODO stage 1, item 3; PROTOCOL 28): another's armour and weapon tiers go in
  `them` (`wr`) when they change; her page draws them as on the heroine (`hero-wear.js WearFx`: the glow, the colour,
  the halo). Bag, cards, cubes and the drops online were already there (PROTOCOL 25, 26). Not looked at in a browser.
- **Danger past level 50** (ANALYSIS.md shortcoming 3): `MON_GROW.late` {from 50, dmg 0.01}, a blow 1 % more a level
  from the 50th; 10 h from level 20: minutes under half her health at 51-56 from 5/1/0/0 a game hour to 12/14/5/6, two
  falls. Single runs, noisy (0.015 and 0.03 measured too: ANALYSIS.md).

## The auto-battle while she is away, and the others only near her (6 Dec, night): the owner played it on mid.now
- **What he saw:** his heroine ran to the wolves and away, past them three times, then 600 m for a new task. The cause
  was the pause: the mouse let go as he went to another window paused the page, a pause took the hero back (the
  auto-battle off), and B began a new plan each time. A pause is no hand now (`client/autobattle.js keys`).
- **Offers within 300 m** (`AUTOBATTLE.task.offer`, was 1200). Measured, 40 game minutes, three starts each:
  1200 → 300 gave a level more in two of three and 14 % more kills, her main thread as far, side tasks as many.
  Asked for and measured, not taken: «her main task only» (a level or two less, the thread no faster: the old play
  felled the wolves and the orcs in ~20 minutes anyway); «by car from 300 m» (a level less, 5 % fewer kills: a call of
  her car, the walk to a road and the roads' bends lose to her run under ~700 m).
- **The room plays her while her page is away** (`server/away.js`; the owner: «ушёл на 24 часа», «не на главной
  вкладке»; 24 h the limit, `NET.away`): her page says its auto-battle is on (`{t:'a'}`); hidden or gone, the room
  plays her by the same auto-battle; gone, she stays in the room (her place held: the simplest, the owner did not say
  otherwise); back with her record, she comes in where she is, told what she did (`away`), her auto-battle on (`hi`.auto).
  0.43 ms a room's step with one such heroine (the whole room's step).
- **The others only near her** (the owner's yes to «каналы», item 1): within `NET.peers` (150 m, kept 30 m more), as
  bodies in her game and in `them`; how many play, `n`. PROTOCOL 27 for both. Measured (`/tmp/load/roomz2.mjs`, one
  2.3 GHz core, a room's step and its traffic, before → after): 64 spread over the island 23.0 → 11.0 ms, 118 → 6.7
  Mbit/s; 32 spread 7.7 → 5.2 ms, 31 → 3.2 Mbit/s; 64 at the packs round the start 25.2 → 14.5 ms, 120 → 28 Mbit/s;
  64 in one town 15.8 → 18.1 ms (the same: all are near; the spread of one run), 117 Mbit/s as before (TODO «Many
  players at once»).
- **The night, and a little day** (the owner: «вечерней без смены дня и ночи, ночью очень красивая картинка», then
  «циклируем ночь», then «день от 15:30 до 20:30, примерно 1/5 всего геймплея»): `DAYTIME.loop` {day: [15.5, 20.5],
  to: 5, share: 0.2}: the clock goes from 15:30 to the sunset in 1.7 min, through the night to 05:00 at its own pace
  (6.9 min), and back the same way: never the morning, never a jump (`shared/daytime.js`; its test: every hour shown
  in the loop, no step jumps, the day 20 % of the time). The hour is the picture's only: the game knows none.
- **Why 502 at 04:09:** the service was stopped and started (systemd), no crash (`NRestarts=0`); 19 s of building the
  maps. `server-log.command` reads the server's journal into `backups/server-log/` (never the screen).

## The game's numbers (3 Dec): where new players leave, how the first minutes feel; the owner's «решения по цифрам»

The public server is online only, so the server counts every player's first minutes (`server/stats.js`, numbers
`config/stats.js`): the funnel of a new player (came in → Росток and each of its lessons online → the ship → the quay →
the Old Fisherman → the town of Hope → the elder → the first kill, thing, green, blue → levels 5, 8, 10 → a side task
taken, handed in), each step's count and her seconds of play from coming in (median, 75th); one who comes back on another
day under level 10 apart; the feel (s between kills under level 10, sittings, how many came back on another day). Each
step is told by her game on the server, never by her page. A day's file in `DATA/stats/` holds counts and seconds only;
who is who lives in the server's memory for the day. The owner's page: `/stats` (the developer alone). Tests:
`tools/stats-test.js`. No wire change.

Not built: the auto-battle (the page's: the server sees only keys; it would need a word of the keys, `PROTOCOL` + 1, if
the owner wants it); a funnel over several days of one player (it would need a lasting id of her outside her record,
which the privacy rule forbids: those who come back are counted by when their record was last written instead).

## The world by plan v8, «Хребет со льдом» (1 Dec, night): the owner's plan B1, built by an agent

The big island is built anew by the owner's plan (10 × 10 km; a unit of the plan is 10 m, `config/worldgen.js p(u, v)`):
a north–south ridge with two passes; the south coast's meadows with Тихая Гавань (the port: the ship from Росток lands
her on its quay, `W.start`) and Город Надежды 1.8 km up the Tract (placed only: level free ground, `W.cities.hope`); the
west way desert → tundra → ice land (a frozen lake), the east way forest and lake → swamps → sky crags; both meet at
Последний бастион under the one pass into МИД's crater, the darkest land. Two sorts for the ice land: «Ледяной волк»,
«Снежный йети» (`SUBS`, a sort may have a tier of its own; 18 kinds still). For the other builders: `W.cities`,
`W.mine`, `W.byHope`, `W.dunDoors` (the six dungeons' doors of the plan).

Measured (seed 1): the Tract 1.8 km, 1.6 min by the game's driver; Город Надежды ↔ Последний бастион 8.6 km / 7.4 min
by the west, 7.8 km / 6.9 min by the east (the same both ways); the bastion → МИД 2.0 km / 2.0 min. Density
(`tools/density-bot.js`): within 15 s of something on 95.5 % of the 43 km² she reaches (it was 78.6 % of 310 km²);
without the chests 88.8 % (was 31.9 %).

Not built, left for their own tasks (the town of Hope, the mine and the six dungeons as the map `deep` were built since
by tasks of their own, and merged with it: `PROTOCOL` 23): the harbour town itself, the western isle's play and its ferry, the dress (kits, glens, stops, villas) of the lands past the south coast and the
forest, the lands' own trees and ground pictures (the ice land's forest is the golden one under snow), models of
their own for the ice sorts (a wolf's and a yeti's, tinted).

## The auto-battle, every player's (1 Dec): «как в mid.now»

The owner: «Надо сделать автобой, как в mid.now, для любого желающего: фармит 15 минут в какой-то точке и едет в
другую, тоже бить крипов; и ещё можно добавить, чтобы квесты сам делал». Decided with him: in the browser while the tab
is open (no play on the server); never dungeons, field bosses or events (pillar 6); experience and common loot as
anyone's play; no bonus for the hand. Built by an agent:
- **The page** (`client/autobattle.js`, its words `client/autobattle-words.js`): B, a phone's «Ещё» → «Автобой»; the
  line at the top; any key, click, the stick or a key's button takes the hero back at once (it is asked for her keys
  before the hand: `client/input.js bot`); the map, the bag, the journal, the camera leave it on. The journal (J): a
  task's «▶ Автобой» (↑ ↓ and Enter) is her focus (MID's 57-quest-focus: that task alone until handed in, pressed again
  let go, a fall on it drops it). Off by default, never on `?bot`. Its play (117 KB) is fetched when first turned on.
- **The play** (`shared/autobattle.js`, a player made of the stream's autopilot: keys only; numbers
  `config/autobattle.js`): a stay of 15 min round a place of her level (its packs within 600 m; left sooner when
  outgrown), then a move by car or on foot to another place of her level ≥ 600 m off (the towns, villages and stops,
  and past the first zone the generator's packs); her tasks (`shared/autobattle-tasks.js`: the elder's chain, the
  people's and the stops' hosts' side tasks by the interfaces of `quests.js`/`side-quests.js`, so a new settlement's
  quest-givers plug in); on Росток its lessons (`shared/noob-player.js`, the noob-bot's code moved into shared/) but the
  bag, the boss and the ship. Never (`shared/autobattle-safe.js`): a ring of W.portals (ways go round with 6 m of keep,
  keys turned off, no F by a way to another map, her car not left by one), a villa's lot, a boss (one after her: she goes
  away), the road's happenings (fought off only when they come at her), a land whose tier her level has not opened (nor
  a road through one), the challenge stone, the elder's ways. After a fall: elsewhere, no stronger pack for 20 min.
- Proof: `tools/autobattle-test.js` (in test:quick and test:fast, 13 tests, ~1 min); `--soak 4 --vs`: 4 h of a new
  heroine (the blade): level 27, 536 kills, 0 falls, 30 707 xp (128 a minute), 9 stalls all got out of (the longest
  25 s), main tasks 3 of 3, side tasks 17; the stream's bot the same 4 h: level 25, 768 kills, 1 fall, 23 668 xp (99 a
  minute). Pictures: `tools/headless/autobattle-shots.mjs`; touch-shots checks «Автобой» in «Ещё» (now four a row).
- **Not done / the owner's**: no bonus for the hand; the bag's lesson on Росток is left to her (a window); Город
  Надежды's new quest-givers (another agent's) were not in this copy: their tasks come through the same interfaces. Found on the way: the bots' `Player.toward` keeps the way to an old goal when the
  goal changes (a hunt's next pack, the next drop): the new one looks out of reach; fixed for the auto-battle only
  (`AutoBattle.toward`), the stream bot keeps its play.
- **Hunting first (2 Dec)**: the owner, having played it, wants her to hit creatures more often than she runs to town. Her
  errands (a task's steps but the elder's chain and her focus) take a tenth of a stay at most (`errands.share`: 90 s of
  15 min, its end's far steps too); the town's bounties (`again`) are taken only in a stay whose packs of her level are
  their creatures, offered and handed in only by their giver (150 m), at a stay's end within a walk: never a trip. An
  hour of a new heroine, four starts 2 m apart: hunts and loot 73-76 % (was 29-57 %), 4.5-4.9 kills a minute (1.3-2.6),
  183-207 experience a minute (102-168), side tasks handed in 6-7 (16-18, of them 5-12 bounties).

## Played on a phone (1 Dec): the owner's decisions, built by agents

The owner: iPhone and Android, held sideways only; on the screen «Удар» and four spells (ПКМ, E, R, 1), the rest behind
«Ещё»; «пусть машина призывается рядом с респауном человека с телефона и надо ему тоже дать возможность призвать
машину». Built: `client/phone.js` (is this a phone; at the page's start: `body.phone`), `client/touch.js` (fetched only
on a phone: the stick, the camera's finger, the buttons as the very keys of the keyboard, the pause ☰, the ✕ of the
map, the bag and the journal, her car called as she first plays and as she rises, the camera coming round to her way),
`client/touch-aim.js` (a blow or a spell with the stick let go is aimed at the nearest creature before her: only the aim
her keys carry), the map zoomed with two fingers, the hints of the keys in the phone's words, the PWA manifest. Nothing of
the Sim, the server or `PROTOCOL` changed. Found on the way: a tab that had chosen before a load (a new hero, the
language) had no lines in its pause's menu, on the computer too (fixed: `menu.js choose`). **Not yet tried on a real
iPhone or Android** (headless Chrome with real touches only: `tools/headless/touch-shots.mjs`).

## The stream's bot: the game plays itself (30 Nov, night): the owner's 24/7 stream, decided with him

A Twitch stream from his home PC, day and night, in which the game plays itself on the public server, like a player,
and is worth watching (an arcade's attract mode, not the quickest climb). Built by an agent overnight.
- **The page that plays** (`?bot`: `client/autopilot.js`, fetched only then; the island's start does not carry it):
  the menu answered (a guest: the browser's own key, the same player after every load), no mouse captured
  (`Input.auto`), no pause menu, the HUD as a player's; a camera director that moves the follow camera as a mouse would
  (behind her going, nearer and lower towards whom she strikes, further back at the wheel: `FollowCam.zoom`); her
  shield on screen; loaded again every 6 h and when the line is lost or quiet; `?bot&id` once, off stream: her id.
- **The autopilot** (`shared/autopilot.js`): a player that gives keys, nothing more (they go on the wire as anyone's:
  the Sim and the room know nothing of it). A director loops activities with time budgets: a hunt at a pack's place of
  her level near her (the map's `W.packs`: what a player sees, the same alone and online), her loot (drops, a chest),
  a second hunt, then her car called (C) and driven **along the roads** to another place (`W.sites`, the old town, the
  stops), a stroll through a town she came to, the elder when her task sends her. How she runs and fights is the
  pace-bot's, moved into `shared/bot-player.js` and `shared/bot-ways.js` (`config/bot.js`): one code for both (the
  pace-bot's run is the same to the step). At the wheel: Dijkstra over the junctions of `roadsOf` and the street
  drivers' own `driverPedals`, given a view of the game with a junctions' map and a luck of its own (no number of the
  Sim's luck is taken, no junction of the game reserved: `shared/autopilot-drive.js`); its pedals pressed as keys
  (-1/0/1, the mean kept over steps: the wire carries no fraction).
- **The watchdog**: no progress (moved past her last marks, struck, felled, earned, healed resting) for 12 s: her way
  out by a finer search (squares of 0.5 m: a door her 2 m squares do not see, a wall's square a blow put her in), her
  car backed up; 24 s: what she is at given up (the creatures she cannot reach let be) and a sweep (each of the eight
  ways round her in turn, then the one that took her furthest: a prop's boxes the searches do not see); 40 s: her car
  called where she stands and a drive away; 90 s: counted as not got out of, and it all begins again. Counted: stalls
  by level, the longest, those never got out of (the soaks found two traps, each fixed and kept in the tests).
- **The server** (`server/bot-guard.js`): the bot is known by its record (`players.js recordOf`: the hash of its key,
  worked out from the key the page sent, never from a word of the page), listed in `BOT_IDS` (the owner's
  `deploy/gtamidfable.env` → `/etc/gtamidfable/bots.env`, as `ADMIN_WALLET`). Its name `AUTOPILOT.name`, «бот» over its
  head for the others, its PvP always on, and at most `BOT_GUARD.deaths` (3) falls in `window` (3600 s): then no blow
  lands on it, a player's or a creature's (`hero.aegis`, s left, the room's word, checked in `life.js hurtHero`) until the
  oldest fall is an hour old. Its falls are kept in the room's memory (a restart forgets them), not in the Sim, not on
  the disk: the players' records keep their shape. `PROTOCOL` 22: `bot` in 'hi' and `them`, `aegis` with a hero.
- **Online her class is the archer** (`NET.classes`): the blade's chain does not know players yet. Alone the class is
  `AUTOPILOT.cls` (the blade) where it is open.
- Proof: `tools/autopilot-test.js` (in test:quick and test:fast): an hour of the blade (level 15, 233 kills, 23 km
  driven in 12 drives to 12 places, 3 stalls all got out of, the longest 25 s; activities: hunt 53 %, drive 44 %, the
  rest the quest, the loot, the strolls), twenty minutes of the archer, the same play twice, a heroine walled into a
  house gets out, and four minutes online (a page's `Link` against the island's room: 24 kills, level 5, the room knows
  her as the bot). `--soak 8`: eight hours in ~3 minutes of the machine, no stall unresolved, the heap steady
  (120–155 MB): the blade level 26, 1451 kills, 201 km driven in 71 drives to 23 places, 6 stalls (the longest 25 s);
  the archer level 24, 873 kills, 198 km in 86 drives to 35 places, 7 stalls (the longest 25 s). Activities over the 8
  hours: hunt ~47 %, drive ~50 % (with the walk to the car and the call), loot and strolls ~1–2 %, fights 3–12 %. `tools/online-test.js`: the bot by its record, its PvP, three falls then the shield (the fourth
  lethal arrow deals nothing; the window frees after the hour), a page that sends the bot's id as its key, or a wallet,
  is no bot. Pictures: `tools/headless/autopilot-shots.mjs` (alone, in jumps to its moments; online, a second page that
  fells it until it is shielded).
- **Not done / the owner's**: the line `BOT_IDS=` of `deploy/gtamidfable.env.example` (the file is not in the agent's
  copy); half her time is on the road (a cleared place gives no more packs for minutes, and the next is a drive off:
  more hunts before a drive, `AUTOPILOT.plan`, or teleports between villages, an open decision of VISION.md); the
  class online (opening the blade online is `NET.classes` and `Rivals.cut`); she does not fight back at a player.
- Found on the way: a short sound's `stop()` was set before its `start()` (`client/sound.js`): Chrome throws, and the
  jump, swing, dash, leap and bolt sounds were lost; fixed.

## The 24/7 stream: the studio's overlay round the clock (30 Nov, night; `tools/stream/`, no game code)

The owner's goal: a Twitch stream from the home PC around the clock, the game playing itself (`?bot`, another agent's)
under the studio's overlay. Built (`tools/stream/config.js` holds every number and text; the owner's clock is
`STUDIO.tz`, Europe/Warsaw, whatever the PC's):
- **«Как помочь разработке»**: a big panel top left (over the sky, clear of her and of the game's bars) at every
  `help.every` s of the clock (600: 12:00, 12:10 …) for `help.show` s (15), never in the prompt of the day's minutes;
  the game's address (`fable.mid.now`; the QR made anew for it), `!идея`, `!за`, «в 20:00 промт дня»; Telegram /
  Discord / GitHub links wait off in `help.links`.
- **The prompt of the day** (`daily`: 20:00, from 10 min before to 30 after): the overlay counts down and shows the
  day's top 5 by votes (ties: the older first) in the place of the ideas; at the time «выбираем»; then «Выбран: №…».
  In the studio one click («Выбрать», «Сделать промтом дня») only marks the idea (`act pick`: `idea.day`, to the poll)
  and opens it for her words: approving is still only her `approve` (a test walks every other word, the votes and the
  clock through 20:00 and finds nothing approved).
- **Suspicious ideas** (`suspicious`: rules for orders to an AI, secrets, wallets, the economy, players' data, the
  server, links) are flagged in the studio and never reach the overlay (its ideas, the day's top, the taken list).
- **«Последние взятые промты»** top left: the last 5 approved or built, 3 at a time, turning every 8 s; «строим» /
  «построено» / «в игре с DD.MM» (`act ship`; an idea keeps `taken`, `builtAt`, `shipped`: a record without them is
  read as before and says no date).
- The cancelled daily AI share (30 Nov) is gone from the overlay and the studio; what is left of the week stays.
- **`start-autostream.bat`**: the studio minimized, waits for it and the internet, the game in a Chrome of its own
  profile (`--app` 1920×1080 or `--kiosk`, no background throttling, autoplay, the GPU), then OBS
  `--startstreaming --minimize-to-tray` (its OBS 32 crash mark taken away first, or it waits on «safe mode?») or
  Streamlabs (one click). Windows, BIOS, Twitch's 48 h (a nightly restart by `schtasks`), Parsec, the daily check and a
  friend's setup with the Claude app: `README-STREAM.md`, «Автострим на домашнем ПК».
- Proof: `tools/stream-studio-test.js` (14 tests, now in `test:quick` too); pictures at 1920×1080 and 720p over a game
  shot, with a seeded state and the clock set (`STUDIO_CLOCK`, `STUDIO_DATA`, `STUDIO_PORT`):
  `tools/headless/overlay-shots.mjs`. **Not done:** the .bat never ran on Windows; the live Twitch chat never read
  from the cloud.

## Город Надежды as a town of today, its people who walk and give tasks (1 Dec)

The owner: «Hope is made very poorly. A modern town, but not overly modern; NPCs running around who give quests, mostly
to kill creeps; not many other NPCs.» Built:
- **The town** (`shared/hope-town.js`, numbers `shared/config/hope-town.js`): where the world names it (`W.cities.hope
  {x, z, r, yaw}`), else by the plan's village of Hope, past the Tract (r 96 m; `hopeAt`). Its lot is levelled into
  the land (`W.lotCut`), the village's lot gives up its houses and its dress (`site.town`: island-kit-plans.js skips
  it). A main street along the map's axis nearest `yaw` (a house is one box of the Sim along the axes), two cross and
  two back streets, the square with the hall and its tower, a park with a café and a playground, 54 houses of 1–5
  storeys round yards (plaster, brick, panels, small houses with tiled roofs at the edge), lamps, benches, limes in
  beds, a bus stop, 5 parked cars (cars of the map: she may take one). The notice board stands on the square, the
  elder before the hall, the smith at his workshop's door (`hope-square`, `hope-smithy`: quest-places.js finds the
  town's places).
- **Drawn** (`client/hope-town-view.js`, fetched after the game has begun from `client/hope-village.js`): the fronts
  of the real cities (`real-city-facade.js`: windows, shops, doors, felt and tiles, lit windows at night), their
  paving (`real-city-ground.js`), kerbs, lines and crossings, the things, signs (РАТУША, МАСТЕРСКАЯ, АВТОБУС), the lamps'
  halos and pools at night: some fifteen draws.
- **Its people** (`shared/hope-folk.js`, `config/hope-quests.js`, words `client/hope-words.js`): the captain of the
  watch, the doctor, and the village's farmer, goatwife and child walk rounds on the pavements in today's clothes (the
  street people's models, `ped-a`, `ped-b`, their own colours) and stay at the corners; one she stops by (on foot,
  4.5 m, not running past) stops, faces her and waits. Where each is: the room's schedule (the step's time) less how
  long he has waited for her; standing at a corner afterwards he cuts his stay short until he is back on it. A step
  her page plays again over the server's word is not counted twice. «!»/«?» over the head, F: the talk.
- **Their tasks**: eight, seven of them to fell wolves, wisps, the coast's krakens, the meadows' orcs near the town,
  by her level; a bounty comes back once handed in (`again`: never kept as done, so the record has no new word); the
  child sends a drawing to the captain. The village's tasks of the smith, the child, the farmer and the goatwife are
  kept and can be finished in the town (a record of before it loads as it was: the toy now lies in the park).
- Proof: `tools/hope-test.js` (in test:quick and test:fast; with a bot by keys that takes the captain's and the
  doctor's tasks and hands both in, in ~9 game minutes); pictures `tools/headless/hope-shots.mjs` (`NIGHT=1`).
  Start budget 4.82 → 4.88 MB (the town's plan, the people's rounds and their words, 63 KB). The video card, at the
  main street's end on `high` (`STILL=1 AT=-7059.77,7012.43,0 gl-probe.mjs`, every pass of a frame): draws 386 → 468
  looking down the street (the five parked cars are some fifty of them), 322 → 321 with the camera sweeping round;
  triangles 1.47 → 1.24 M and 1.59 → 1.29 M (the village's kits were dearer than the town's boxes). The would-be heroes
  of the village (`HOPE.folk`) are none now; `shared/hope-dress.js` (the village's dress) is no longer laid.

## The half-abandoned town and the road's happenings (29 Nov, night): road map 2.3 and the rest of 2.2 (pillar 2)

**The town, as a grey box** (`shared/town.js`, its houses `shared/town-parts.js`, numbers `shared/config/town.js`; the
owner's of 20 Nov: «many people lived here, few are left»; its era 2020–Cyberpunk is its dress, the next slice's):
- **Where:** found by rule, the nearest good ground to the start's village (`townLot`, before a height is asked of the
  mesh): of the points 260–760 m from Hope's lot, the one with the least of (the land's range under it + m / 30), its
  ground within 12 m, dry, no road within 8 m, the forest under 0.7, off the stops, the other lots and three rounds
  round the drill spawn (the spawn, the drill line's far end, the test field). On seed 1: at (-7328, 6838), 364 m
  west-north-west of the village's middle, 317 m from where the game begins, a run of 33 s; its lot levelled at
  18.96 m (`W.lotCut`, 34 m of fade). **The owner's to decide:** its place (next to the village, as now, or another)
  and its size (5 × 5 cells of 40 m, a round of 116 m).
- **What:** a plaza in the middle (the core: no pack; `W.town.core`, the places of the elder, the trader, a fire, a
  board and the survivors, for the next slice), 8 inner blocks (houses of 2–3 storeys, whole) and 12 outer ones (the
  hunt: houses of 2–4 storeys with a third of their upper bays fallen out, towers of 4–5, the bare frames of houses
  never finished, ruins without a roof; rubble and a burnt-out car in their streets). Every house: a doorway on its
  face (and one to its yard), windows (sill 1 m, lintel 2.3), floors, two lanes of stairs up its back wall to its roof
  with a rim (a ruin's to its top floor). 30 houses, **6362 boxes of `W.solids`** (a floor, a lintel, a step up there
  hangs: `base`), heights the world's: she, a car and a creature meet them as any wall. The town is a place of the
  map (`W.zoneAt` 'village' in its round): no tree, kit, thing of the land or pack of the land's in it; its paving
  bare of flora and tufts.
- **The hunt:** 24 packs of Hope's kinds (wolves, wisps; levels 3–4, the land's there +1, +2 inside), layer 'town'
  (after the villas', before the glens'): one in each outer block's yard or street, one inside the ground storey of
  each of its houses (kept to its room: leash 22, aggro 9; a third led by a seasoned one); none within 40 m of the
  plaza. A creature inside comes out of its door to her (goTo's detour finds the doorway: tested for every house);
  **creatures keep to the ground storeys**: a floor above or a roof is hers (the archer can shoot down from a roof:
  the owner's to judge; `villa-ways.js` made a factory would take them up the stairs). Chests: a square of the map that
  holds the town's outer houses has its chests there only, on the highest floor of a house, across from its stairs
  (8 places in 2 squares: 2 chests alive at once; `chests.js find`).
- **Drawn** (`client/town-view.js`, fetched after the game has begun by `late-models.js`): the course's checker of
  metres, tinted by what a box is and by ring (inner warm, outer cold), a mesh a block and the paving: 22 draws; at the
  town about **+25–30 draw calls and +90 k triangles a frame** (every pass, the town shown against hidden in the same
  page: `high`, headless). Pictures: `zone-shots.mjs <dir> mid town-` (`zone-shots-town.mjs`).
- **Cost:** `townLot` about 0.14 s of the island's build; the island's start +49 KB of code with the road's
  happenings (`load-test` budget 4.72 → 4.77 MB); `density-bot`: Hope's land without the chests 91.5 → 91.8 % within
  15 s (packs 2103 → 2121; all of the land 78.6 %, as before).
- Tests: `tools/town-test.js` (in `test:quick`, `test:fast`): its place clear of the start's things, its ground level,
  its plan, the same town from the same seed, a bot by her keys from the start into the plaza and through every outer
  block (no stuck spot), up every house to its top (87 floors and roofs), a wall and a sill stop her, its packs, a
  creature out of each door, its chests. The bot: `tools/lib/town-bot.js`. Older tests taught the town: `chests-test`
  (a town chest lies in a place), `island-places-test` (the town's packs stand in a place, close together; the
  dungeon test looks for its own creatures, not for any seasoned one), `glens-test` (unchanged: the town's packs come
  before the glens'), `island-test` (her 500 m walk north leaves out the test field, whose creatures' luck the town's
  packs moved).
- Not built: its dress (concrete, glass, signs, broken neon), its name on the map (M), the people of the core, a car
  street through it (none of the island's roads goes in: she walks or drives over the open land), creatures up the
  stairs, a lamp a street by night.

**Small happenings by the roads** (`shared/road-events.js`, numbers `shared/config/road-events.js`): as she travels the
roads of Берег Надежды and Южные луга (on foot or at the wheel), every 500–900 m of them a happening waits 70–110 m
ahead by the road's side, 7–14 m off its edge, out of every place: **a wreck** (a broken-down car, 2 creatures at it:
its boot is hers), **an ambush** (a cart beset by 3–4, the carter hiding by it: he shares his load), **a wounded man**
(sitting by the road, the seasoned creature that tore him 18–24 m off: he gives what he has). Its creatures are loose
ones (`monsters.add`), of Hope's or the meadows' kinds there, of her level in their tier's band, only of a tier open to
her. Felled, its reward is a chest's loot by the thing (`chests.js give`: the page opens a chest there and lists it),
a rarity rolled by the land's tier, an ambush's and a wounded man's one higher; left behind 260 m or unmet for 4 min,
it is over, its creatures gone, nothing told. One at a time, a look every 0.5 s, its own stream (`rng(seed ^ 0x40ade)`).
Told by `sim.tell('road', {what, of})`: `hud.js ROAD_SAY`, its English in `i18n-fable.js`; its things grey boxes
(`client/road-view.js`, made with the game and heated). **The game alone only** (`sim.roadEvents.on`, set by the page
as `drops.on`): online a happening of hers would be the room's to make (`PROTOCOL`: the owner's). On 2.5 km of the
Tract from the start: a wreck and a wounded man. Tests in `town-test.js`. Not built: their sound, their dress, the
man's own words when she comes near, a happening online.

## Her cut made a cut (29 Nov): the owner's video of a sword fight («как он машет мечом — самое главное»)

- **Built, the page:** the katana's cut is no longer shown evenly over the swing (`client/cut-curve.js`, its test
  `tools/cut-curve-test.js`): drawn back fast and held, then let go like a whip into the Sim's blow (its frame where
  the Sim's blow lands, `SLASH.at`), then carried through; in her real clip the last 0.15 of the swing before the blow
  now holds 0.48 of her hand's way (evenly 0.29). Its light (`blade-fx.js LOOK.fan`): a fan of the whole blade from
  by the hilt with a white edge, drawn only from the moment the cut is let go; the heavy third: longer, seen longer.
- **Built, the Sim:** her step into a cut (`shared/close-in.js`, `SLASH.close`): a swing of the blade's chain begun
  with a creature within reach + 3 m and ±1.2 × the arc of her aim turns her to it and carries her (a `rush` marked
  `step`, drawn as no dash) to 0.5 m from its edge by 0.4 of the swing; a wall stops it, a dash, a roll or a spell
  break it (`fight-test` «steps her»). Online: the same Sim on both ends, `rush` already goes on the wire;
  `PROTOCOL` not raised (an old page would mispredict her step until it reloads: the owner's word before a deploy).
- **Built, her three cuts** (`tools/hf/hero-cuts.py`, new; Mixamo's auto-rigger failed on her body, so the cuts were
  taken on Mixamo's Y Bot and carried onto her own Meshy skeleton, her A-pose first turned onto Mixamo's T): `cut1`
  Stable Sword Outward Slash (flat, right to left), `cut2` Inward Slash (flat, left to right: its wave mirrored,
  `blade-fx.js LOOK.wave.back`), `cut3` Great Sword Downward Slash (two hands, over the shoulder; Power Slash walked a
  metre and read as a parry); each lands at `SLASH.at`, its `top` in the scene's extras `cuts`, read by
  `views.js cutsOf`; the old `attack` stays (spells, the plunge, the other classes). Her file: 1380 KB, its old
  bytes untouched. Raw: `tools/blender/raw/mixamo/heroine/`; look: `tools/hf/cut-sheet.py`; test: `cut-curve-test`.
  Known: in `cut2` the katana brushes her left arm for ~3 frames; cut1/cut2 begin in a low side-on stance.
- **Not yet seen in a browser of the owner's:** the curve, the fan, the step, the three cuts.

## Creatures that move like creatures (28-29 Nov): the yeti on bones, the wisps as flame (the owner: «бьёт телом… дёшево», «все крипы на уровне босса»)

- **The yeti on bones** (Mixamo, the owner's Adobe account, in Chrome): its fine model given to Mixamo's auto-rigger
  (`tools/blender/raw/yeti-for-mixamo.fbx`), 10 of its clips back (`tools/blender/raw/mixamo/yeti/*.fbx`: idle with the
  skin, walk and run in place, swipe, punch, slam (two hands over its head), crash (a jump attack), roar, hit, death).
  `python3 tools/blender/mixamo-rig.py yeti` (bpy; one script for every kind Mixamo rigs, a line of `KINDS` each) joins them into `assets/models/mon/<low|fine>/yeti.glb`: 33 bones, the low
  model hung on the same skeleton; each clip cut to the Sim's numbers (its blow's frame where `SPECIES.yeti.wind`,
  `RAID.slam.wind`, `MOVES.crash` land), floor travel taken out, the marks in the scene's extras.
  `client/monster-rig.js` plays it by the creature's state (the wind-up laid over the Sim's, so the arm lands in the
  frame the blow does; the legs by the way gone, the run past 1.5× the walk's speed); it reads only what is on the
  wire, so it works online. `boss-act.js` keeps its dust and cracks; the whole-body lean is dropped for a body on bones.
  Proof: `tools/looks-test.js` (marks on the Sim's frames, the hand in front of the hips at the mark),
  `tools/monster-rig-test.js`, `page-test.js`, the bot (yeti 6/6), shaders linked in a fight 0. Sheets:
  `tools/headless/out/night/yeti-rig/`. Left: roar unused (no feat of the yeti's uses it), the zombie clips' stance in
  the flinch and the slam's first frames, its hunched idle (the bar floats a little high).
- **The wisps as living flame** (Fable 5.2): no bones; `client/wisp-life.js` (pure: the Sim's state → this frame's
  flame) and `client/wisp-fx.js` (the flame's shader written into the model's own material, `customProgramCacheKey`
  `wisp-flame`; one instanced mesh of sparks for all, in `glow.root`). The blue gathers and flares on its shot, the red
  rears and lunges, blink gutters out and flares up, charge streams like a comet, death bursts into embers. +1..2 draw
  calls whatever the count, shaders linked 0. `tools/wisp-test.js`; sheets `tools/headless/out/night/wisps/`. Not seen
  on a real video card yet.
- **The orc on bones** (29 Nov, the owner: «орки ваще никак не бьют, телом как раньше»): the other tab's Mixamo files of
  it (`tools/hf/raw/mixamo/orc/`, copied to `tools/blender/raw/mixamo/orc/`) through the same converter:
  `python3 tools/blender/mixamo-rig.py orc` (25 bones; its club comes down in front of it at 0.5 s, `SPECIES.orc.wind`).
  Its plain models kept in `tools/blender/raw/orc/`. Tests that took the orc for «a model in one piece» now take the naga.
- **The skeleton on bones** (29 Nov): Mixamo's auto-rigger fails on its sword (a blade hung by the leg is taken for a
  limb), so `mixamo-rig.py skeleton --for-mixamo` writes the body without it (`tools/blender/raw/skeleton-for-mixamo.fbx`),
  and the converter puts the blade back from the plain model, given wholly to the right hand with the hilt and the
  fingers round it (`KINDS.skeleton.weapon`): it never bends. 9 clips of Mixamo's «Sword And Shield» (a downward
  slash and a lunging cut by turns at 0.4 s, its leap cut to `FEATS.leap`, the crouch the pirate gathers itself in
  before its rush); `home`: a lunge's leftover travel taken out evenly. The pirate (its sort) wears the same model.
- **The tyrant of death on bones** (29 Nov): a knight in a cloak to the floor, its great sword cut off for Mixamo by two
  capsules (`weapon.parts`: a blade aslant by the cloak) and put back in its right hand. Mixamo's «Great Sword» clips: a
  downward slash, and a sword raised high and brought down (the turn about before it cut: `looks-test` refuses a clip
  whose hand is fastest before its mark), both at 0.7 s; the sword raised to the sky as it howls (`FEATS.howl`); a fall
  forward. The sheets' cameras stand as far again for a kind as tall again.
- **The angel on bones** (29 Nov): Mixamo would take a wing for an arm, so its wings and its sword are cut off
  (`--for-mixamo`, `KINDS.angel.wings`: far out to the side, behind the back over the hands, over the shoulders); after
  Mixamo the sword goes back to its right hand and the wings onto four bones of their own from `Spine2` (two a wing,
  the tip's weight blended in along the wing: `mixamo-rig.py wings`). Mixamo's clips have no wings: `beat()` writes
  theirs into every clip (a slow beat standing; raised over a blow's wind-up and brought down hard as it lands, the
  more for the slam; a cringe struck; drooping as it dies; the tip a little late, like a whip). It flies: no walk (it
  glides in its stance). 37 bones. `looks-test`: a kind may strike with one hand (`one`), and has its own `high` where
  its height is not its body's (the halo and the wings' tops).
- **The four-legged on bones** (29 Nov, night; Fable 5.2): `tools/blender/mon-rig.py <kind>`, the wolf's own skeleton
  and keyed clips, now written where the page reads a creature: `assets/models/mon/<low|fine>/<kind>.glb` with the
  marks in the scene's extras (as Mixamo's kinds; the wolf's old `mon/rig/` + `rig.json` was read by nothing: left
  there, the owner may delete it). A kind is a file `tools/blender/mon_kind_<kind>.py` (its joints read off
  `mon-rig-look.py`'s ruled grid, its own bones, its clips); its two models are different shapes, so the low one has
  its own joints (`low`; `mirror`: it is the detailed one's mirror image). Clips are cut from the wolf's
  (`mon_rig_clips.py`: `sized`, `timed` to the kind's `wind`, `paced`, `leap` for `FEATS.leap`); the plain models are
  kept in `tools/blender/raw/<kind>/`. `looks-test`: `QUAD` (it strikes with its head: the head is further forward
  or lower as the blow lands, `lunge`). In the page: `tools/headless/rig-shots.mjs <folder> <kind>` (the Sim stepped
  by hand to each moment: a headless frame takes a second).
  - **wolf**: 32 bones (low 31: no jaw), a bite at 0.3 s, a howl (`roar`, 0.8 s: `FEATS.howl`), 1504 / 408 KB.
  - **cerberus**: 36 bones (two more necks, heads and jaws; no ears), 12445 / 2492 triangles, 1326 / 425 KB. The
    three heads bite one after another round 0.35 s (the one that looks aside swings to the front and snaps last);
    its leap `crash` 0.55..1.05 s; walk 1.5 m a round, gallop 4.0 m.
  - **predator** (a sabre-toothed cat): 30 bones (no ears), 12472 / 6938 triangles, 1314 / 679 KB. It stalks low and
    lashes its tail; its blow at 0.28 s: it rears, the right paw raised beside the fangs, and comes down with both;
    its leap `crash` 0.55..1.05 s. Its low-poly model stands on straight legs and has two tails (one chain of bones
    moves both; `ease` 0.72: its clips' ways shorter).
  - **nightmare** (a war horse, its mane and tail burning): 29 bones (no ears, no jaw), 12467 / 4086 triangles,
    1450 / 523 KB. A horse's leg on the common skeleton: the front `foot` is knee to hoof, the hind one hock to hoof
    (they fold back in the air). Its blow at 0.45 s: it rears, paws the air and comes down on her with both front
    hooves (`mon_kind_nightmare.py rear`); before it blinks it rears to its full height (`roar`, gone at 0.45 s); a
    walk with a nodding head, a gallop 4 m a round. `HORSE`: the clips any horse has (the unicorn's are cut from them).
  - **unicorn**: 29 bones, 12477 / 3262 triangles, 1342 / 448 KB. A horse's clips (`HORSE`); its blow at 0.6 s is
    the horn's: it rears, then comes down with its neck low and its chin in, the horn driven forward; before its
    charge (`roar`, 0.7 s) it levels the horn and scrapes the ground twice with a front hoof, and holds the horn
    low into the rush.
  - **salamander** (a lizard of fire, 2.8 m long on sprawled legs): 30 bones, 12531 / 5606 triangles, 1218 / 631 KB.
    It goes as a lizard: opposite feet together, one wave down its body and tail (`slither`); its blow at 0.5 s is its
    spit of fire: it coils back, the jaws opening, and throws its head forward; its leap `crash` 0.55..1.05 s. Its
    legs are short: a round of its run is 0.62 m in 0.3 s, so at its full speed (6.2 m/s) its feet slide (the
    player's `RIG.pace` lets a clip go 1.8 times its own speed at most): a lizard's skitter, said here, not hidden.
  - **dragon**: 36 bones (three a wing from the chest, the fingers' skin with the last; no ears), 12510 / 5049
    triangles, 1335 / 665 KB. Its wings are never still (`mon_kind_dragon.py wings`, `beat`): they breathe as it
    stands, beat once to every bound of its run, rise as it draws breath and come down hard as the fire leaves
    (its blow at 0.7 s is its breath: the neck drawn back, then thrown out, the jaws held wide); before its charge
    (`roar`, 0.7 s) it throws its head up, the wings spread full, then drops the head and folds them back. It dies
    on its chest: the legs give way, the neck and the wings come down last. Its low-poly model is another shape (a
    short body, a long straight tail): its own joints and its own death (`low.clips`).
  - **centaur** (the first of the torsos: it has four legs, so it is on the common skeleton): 35 bones (its trunk is
    the skeleton's neck; its arms its own, `upper`, `lower`, `hand`: the bow is the left hand's, walled off the knee
    it rests against), 12396 / 5968 triangles, 1382 / 694 KB. A horse's clips with the trunk riding upright; its blow
    at 0.5 s is its arrow: it raises the bow, reaches for the string, draws to its shoulder (the draw is the hand's
    fastest: `looks-test` holds it to that) and looses; before it calls its pack (`roar`, 0.8 s) it rears, the bow
    over its head.
- **Not done** (the night's budget): naga, djinn, kraken: no legs, so they need skeletons of their own (`mon-rig.py`
  asks for four legs: a chain of bones with a wave down it, as `tail_wave`, is the start). **Not seen on a real video
  card or by the owner yet**: all eight kinds (headless Chrome only: `tools/headless/rig-shots.mjs`). Known: the
  low-poly predator's mesh has near-doubled faces (the stretch check counts them, the picture is whole); the
  salamander's feet slide at its full speed; a sheet of every kind's clips:
  `python3 tools/blender/mon-rig-sheet.py <kind> <folder> [low]`.
- **The test field** (29 Nov, the owner: «все пачки крипов рядом с надеждой как тест»): `shared/island-test-packs.js`,
  `config/test-packs.js`: a live pack of every kind and sort (19) in a grid past the drill line, 62..170 m from the
  start; its creatures count as tier D at level 1 (`monsters.js fill`: `test`), so every level sees them and they are
  weak. OFF before players come (`TODO.md` «Last»). Online a test pack's shots are still filtered by their kind's tier
  (`monsters.js`, `room.js` read `SPECIES[s.kind].tier`): a low player online does not see a test dragon's fire.
  `tools/test-packs-test.js`; the start's budget `load-test` 4.70 → 4.72 MB (its few KB).
- **The rest of the creatures:** `TODO.md` «Every creature on bones, as the yeti». Another tab rigs the orc and the
  wolf (`tools/blender/mixamo-mon.py`, `mon-rig.py`, `assets/models/mon/rig/`); `monster-rig.js` plays their models too
  (`rigOf(g, marks)`), so the game keeps one player.
- Found by the full test pass: a local `W` (not the map) in `boss-act.js` and `monster-rig.js` was read by
  `map-asks-test` as a question to the map; renamed (`was`, `walkM`). All 75 files of `test:fast` pass, lint, typecheck.

## The daily bosses act (28 Nov, evening, by Fable): the owner, «анимация очень дешёвая… эффектно, красиво, быстрее»

No bones (a creature's model is one piece), so the whole body acts (`client/boss-act.js`, every leader's: raid
leaders too): it squashes wide as it gathers itself, snaps into the blow stretched in 0.05 s (3 frames), holds 0.14 s,
and recovers slowly, swinging past its place. Weight (`client/boss-fx.js`): dust, cracks, a dark shock ring (in the
scene, not the glow: a ring of light whitened the arena), a streak and dust behind a rush, a camera shake by the blow
and the distance. Both modules by `import()` (the start 4.7 MB). Moves of their own, the daily bosses' only
(`shared/boss-moves.js`, `MOVES` in `config/daily.js`), each wound up on the floor where she sees it (`warnOf`):
- crash (the yeti, the naga): its mark follows her 0.35 s of a 0.8 s wind-up, then stands; 0.55 s 5 m in the air; the
  landing strikes ×1.5 within 2 m and throws her; a wave rolls 9 m out at 13 m/s, ×0.5: jumped or rolled through;
- rush (the nightmare, the cerberus): a lane 0.7 s, then 26 m/s through where she stood and 9 m past, ×1.3; turns, runs back;
- combo (the naga, the cerberus): three pounding hops, ×0.7, ×0.7, ×1.4.
Cooldowns shorten with the leader's rage. A broken guard now stops a leader's trick or move (a leader stunned in a leap
hung in the air). Online: `PROTOCOL` 20 — a leader goes with its size, whole health, guard, open time, its ring's
wind-up and its move (before, the page drew the daily boss at its kind's plain size); a common creature's wire is as it
was. Proof: before/after strips `tools/headless/out/night/boss-fx/` (`yeti-blow-before-over-after.jpg`, each move's
sheet); the bot at the least gear: yeti 6/6, nightmare 6/6, naga 1/6 (on a cliff: dmg 1.70 gives 6/6), cerberus 2/6
(naga 18/1.75, cerberus 19/1.6 retuned); 0 shaders linked in a 16 s cerberus fight; `tools/boss-moves-test.js` (7).
Not done: not seen on a real GPU nor online in a browser; no new sounds; a big boss by the camera clips into it.

## The daily boss (28 Nov): the owner's wish of 26 Nov, road map stage 4 / TODO stage 5, alone and online (PROTOCOL 19)

Once a day she chooses a boss at the challenge stone, in the row of the portals to Minsk and Warsaw by Hope (F: the stone speaks as a talk scene,
`client/daily-view.js`, its last line the four bosses with what each asks and gives, or why it is barred; keys 1-4)
and fights it alone in an arena of her own. Built:
- **Rules** (`shared/daily.js`, numbers `config/daily.js`): her gear's strength `gearOf` (the sum of `itemWorth` of what
  she wears), `barOf` (tried today, level, gear), `settle`; the day `dayOf` turns at 00:00 UTC by a clock outside the
  Sim. Her record `daily {day, boss, won, points}`: in the browser's record (`save.js`) and the server's
  (`server/players.js`, written once she has tried one); a record of before has tried none.
- **Places** (`shared/daily-arena.js`): the stone (a wall) in the portals' row, 9 m past the outer one (the owner's wish: the way in by the portals); 16 arenas (`NET.players`), stone floors walled
  round 30 m over the sea north of the island, 400 m apart (out of each other's sight). The deep sea's rule that puts a
  body back to the shore (`W.clampEdge`) lets a body on an arena be; the boxes are `storey`, so a ray at her height
  (her arrows, the bot's «do I see it») passes over the floor she stands on. Drawn by `client/daily-arena-view.js`
  (plain boxes, an arena a mesh: one mesh kilometres wide was hidden by `far-cull.js`), fetched after the start.
- **The fight** (`shared/daily-fight.js`, `sim.daily`): her choice is her step's `daily`; the attempt is spent as it
  begins (a page closed in it has lost it); she is put 8 m south of the boss, a leader (`boss`: its guard, its circle,
  its rage) of its kind's trick, 3 minutes; felled: its points and its sure thing, back by the stone after 6 s; she falls
  or the time is out: a loss. The HUD's boss bar shows it with the seconds left.
- **Online**: her keys carry the boss's key (`protocol.js`, `PROTOCOL` 19); the room's game begins and ends the fight,
  her boss is a creature of the room's herd after her (`spawn`, `bossBy`), the day is the server's clock, her arena the
  first nobody of the room has; her page begins nothing (`daily.off`) and is sent `me.daily`; she leaves in the fight:
  her boss goes, the attempt stays spent.
- **Measured** (`node tools/daily-bot.js`: the archer bot, six lucks each): at its least gear the Ice Yeti 6/6, the
  Sleepless Nightmare 6/6, the Naga Queen 2/6, the Warden of Three Gates 2/6; at 1.5 times that gear all 6/6; a win
  takes 25-50 s. Points a try at the threshold: 1, 3, 2.7, 6.7 (the naga is worth less than the nightmare there: the
  owner's call whether it should be). Tests: `tools/daily-test.js` (13, in `test:quick`). Pictures:
  `zone-shots.mjs <dir> high daily` → `tools/headless/out/night/daily/`.
- **Test mode** (`DAILY.test`, on: the owner, 28 Nov, «с любого уровня зайти постреляться»): no bar of level, gear or
  day, nothing spent or counted; a tier her level has not opened is still not there for her (the game's rule). Off before
  players (`TODO.md` «Last»).
- Not done: the points into a share of a pool (no tokenomics now); the stone and the arenas are plain boxes (a model
  and a dressed arena are the look's task); a boss's own new tricks (each has its kind's and the leader's).

## What she wears, kept on the server (27 Nov, night): road map 1.5, the owner's yes of 20 Nov

Online a thing is hers by the room's game (a kill's, a chest's): it was lost when she left. Now it is a word of her
record (`server/players.js`: `worn`, written only when she wears something; read by `shared/save.js readWorn`, the
browser record's own rule, so one rule says what a thing may be). The room puts it on her as she comes in, before
her health is filled (it counts at once), and her page is sent it in her first snapshot (`me.worn`, a word the wire
already had: no `PROTOCOL` + 1). A record of before has none; a forged thing (one the game never made) makes the whole
word none and is told in the server's log, her level kept. Her bag, cards, cubes and bestiary followed on 2 Dec
(«Loot online», at the end). Test: `online-test.js` «what she wears is kept».

## Parkour (27 Nov, night): vault, mantle, hang, shimmy, leap, the landing roll; a course by Hope (road map stage 3, by Fable)

Built by two Fable agents in turn (their note: `tools/headless/out/night/parkour/PROGRESS.md`). The rules are the Sim's
(`shared/parkour.js`, called from `hero.js`; numbers `PARKOUR` in `config/core.js`): a ledge is a box's `top` ahead at
her hands' height. Reach: a vault at a run ≤ 1.25 m, a mantle ≤ 2.2 m, a hang at 1.55–1.95 m over her feet, a leap from
a hang up 0.3–1.7 m or aside 2.6 m; with no jump she only steps up onto what she will stand on (a villa's terrace rail
holds her: `villas-test`). The course: `shared/island-course.js`, `config/course.js`, 140 m from the start, drawn by
`client/course-view.js` (grey checker), her poses by code over the held `jump` clip (`client/hero-climb.js`, both by
`import()`: the start 4.63 of 4.65 MB). `client/camera.js standBack`: the camera stops 5 cm before a wall's face (it
went inside a wall nearer than 0.9 m, hanging or standing with her back to one). Proof: `node tools/parkour-bot.js`
runs the whole course by keys in 10.2 s (3 vaults, 3 mantles, 4 hangs, 3 leaps, 2 rolls), `tools/parkour-test.js`
(14, in `test:quick`); pictures `parkour-shots.mjs` → `tools/headless/out/night/parkour/parkour.jpg`.
**Switched off** (the owner, 27 Nov, 22:23: the poses are not good enough): `PARKOUR.on: false` — no move, no landing
roll, no course (`W.course` null); the code stays, `tools/parkour-test.js` and `parkour-bot.js` turn it on
(`tools/lib/parkour-on.js`) and a test proves the switch. Back on with real clips of her moves (Meshy, when there are
credits) or Fable's poses redone. Open then: `hero.park` rides in snapshots without `PROTOCOL` + 1.
Not done: real clips (the bow stays in her hand while she hangs), sounds, a hint, a close-up camera facing the wall.

## The hunt's rhythm (27 Nov, night): fields along the ways, elites, camps round a chest (road map 2.2, pillar 2)

The aim: not only something near (2.1 made the zone dense) but a peak now and then, as in Rappelz. Built, alone and
online (the room's herd lays the same packs from the same map):
- **The fields** (`island-packs.js zonePacks`, `ISLE.packs.fields`): along every road that is driven through the first
  zone's lands, a home every 55 m of road, its two sides in turn, 12–40 m off the carriageway; 1–3 creatures; 45 m from
  every other pack (over two aggros: a fight wakes no other: so `island-places-test` lets the fields be nearer than two
  leashes, as the villas' and the glens' crowds), off the places, the villas' grounds and the young wolves' ring. 395
  packs: a pack within 60 m of 64 % of Hope's roads (was 18 %), 74 % of the meadows' (17 %); the rest is the villages
  and the start's ring. Their own stream: nothing older moves.
- **The elites** (`elites`, `ISLE.packs.elite`): 20 % of the packs laid by then (not the young ones; not the villas'
  and glens', laid after) get `lead`, and `monsters.js fill` makes their first creature after the shooters seasoned:
  the grade dungeons already had (`config/dungeon.js LEAD`: ×4 health and experience, ×2.5 blow, ×1.3 size). Chosen
  over a new grade because the grade is already on the wire (3 bits): no `PROTOCOL` + 1. Its kill surely leaves a thing,
  its colour rolled as from the tier over its own (`loot.js`, `LOOT.elite`: so every seasoned one, a dungeon's leader
  too, and wardens and bosses; the luck is drawn as before, the kills after it get the same numbers). The page writes
  «· элита» in the foe's line (`hud.js`) and marks it at a glance (`monster-views.js ELITE`): a golden ring at its
  feet, a golden diamond turning over its head (a sprite of the bars' kind, a ring of the rings': no new shader).
- **The camps** (`ISLE.packs.camp`): a generator's pack at a kit of its own (orc camp, wolves' den, ruin, wisp stones,
  wreck: 105) is always led, and its square's chest always lies by its fire, 3–9 m off (`chests.js find`: the camp's
  place is its square's only one; `chestAt` always takes it): the chest moves on as any and is back in the camp.
- Measured: `pace-bot --to 15` — an elite felled every 2.8 min of game (none before), the longest wait 8.5 min (the
  first task's wolves have none), level 10 at 21.6 min (23.5), 15 at 39.0, no death; `density-bot` — the zone's land
  without the chests 91.5 % / 90.4 % within 15 s (91.2 / 90.2), its new line «along the roads». The Sim's cost: the
  creatures live only round her, as before (not measured again).
- Tests: `tools/hunt-test.js` (in `test:quick` and `test:fast`); the pictures `zone-shots.mjs <dir> high hunt`
  (`zone-shots-hunt.mjs`): `tools/headless/out/night/hunt/`. `tools/load-test.js`'s start budget 4.6 → 4.65 MB.
- Not done: small road events; the bot does not open chests, so the camps' chests are not in its peaks.

## Stage 1, items 2–4 (29 Nov, night): the things' models, a thing's card, things seen on her

Built by an agent overnight, alone-first; nothing of the wire, the server or the save changed.
- **The models (1.4).** `tools/blender/items.py` builds every slot of every rarity: `assets/models/item/<rarity>/<slot>.glb`
  (white, green, blue, red, gold × dmg, hp, armor, speed, crit, regen). Four builders were added to the two samples (a
  blade, a breastplate, boots, an amulet), four rows to `RARITY` (the metal, the enamel, the heart's nebula of each),
  and `rich`: how much ornament stands out of the silhouette (white: a plain helmet; gold: nine points on its crown).
  A white thing has no heart: a boss of its own metal. `shine`: the metal's share is under 1, because the lowest
  graphics have no sky to mirror and a pure metal is black there. 792–2292 triangles a thing (budget 3000), 70–191 KB a
  file, 3.7 MB all thirty; the sheet: `SHOTS=<folder> PX=320 SAMPLES=16 python3 tools/blender/items.py --shots`.
  One model a slot for every class (the weapon is a blade for the archer too): a class's own weapon is a builder more.
- **On the ground.** `client/item-models.js`: a model is fetched when a thing of its slot and rarity is first to be
  drawn, through the page's queue (its pictures go up one a frame); `ITEM.keep` (10) are kept on the video card, the
  longest unused give their pictures back. `drops-view.js` draws the body in the scene and the heart among what glows,
  the plain shape until the file has come. The page's start fetches none of it, nor the module: `client/things.js` is
  an `import()` of `game.js` (the start weighs what it did: `load-test.js`). Every body wears one recipe of material
  and every heart another; a stand-in of each is drawn in the heat when the module comes: no shader is built when a
  thing drops or its card opens (`tools/headless/things-gl.mjs`: noughts on `high` and `low`).
- **A thing's card (1.2).** What a thing gives and which of two is better is one rule, `shared/loot.js` `itemGives`,
  `itemDiff` (her sum, the bag, the smith and the card read it; `better` is `itemWorth`, the rule that chooses what
  she wears). `client/thing-words.js` makes the lines (green and red against what she wears, «▲ Лучше надетого»);
  `client/item-card.js` shows them by the nearest landed thing within `CARD.near` (4 m), at the screen's right, and
  puts the thing's turning model (a renderer of its own, one 132 px canvas made once) there and into the bag's card.
  Hidden, it draws and writes nothing.
- **Seen on her (1.3).** `client/hero-wear.js`: her armour's rarity is her model's own light in that colour (little:
  more paints her over) with a soft halo from blue up, a sprite in the scene behind her as the camera sees her (among
  what glows it lay over her and made her a gold statue: the glow knows no bodies); her weapon's rarity glows on what her model holds (the katana,
  the bow, the sceptre: `hero-grip.js`). No light, no new shader (a material's own light is there from the start).
Tests: `tools/things-test.js` (in `test:quick` and `test:fast`), `page-test.js` (the card, the model on the drop, the
glow on her). Pictures: `tools/headless/things-shots.mjs`.
Not done: wings and a cloak (a mesh bound to her bones: a decision of its own); the helmet, boots, ring and amulet do
not show on her; other players do not see her things online (their rarities are not on the wire: `PROTOCOL` + 1, the
owner's yes); the models were looked at in Cycles' sheet and a headless Chrome, never by the owner; a model a class's
weapon; `ITEM-STYLE.md`'s weak points left (the carving is flat at grazing edges; green's bronze reads brown).

## The loot moment, step 2 (3 Dec): a drop reads its rarity from afar, a pickup is a moment (road map 1.1)

Built (the page's only, alone and online alike: the Sim never pauses and knows nothing of it). On the ground
(`drops-view.js LOOK`): the arc fast out of the body, a hop and a flash of the tier's colour as it lands; a ring of the
colour over a dark patch round it (read on sand and grass), falling in as it lands; the beam taller, wider and, from
blue, pulsing, the rarer the more, never thinner than a few pixels however far (`beam.far`: a gold one a 40 m column
read from 100 m); the name with its rarity under it on a dark plate, shown from 7 m (white) to 28 m (gold). One draw
call a beam and a plain shape (merged): 30 drops lying cost 386 draw calls a frame, 506 before, the rings counted.
Taken (a drop gone while it lay in her reach, before its end of life), it flies to her in 0.16 s and its moment comes
(`loot-fx.js MOMENT`): a star of its colour at her chest (juice-fx.js's) and its sound by rarity (`sound.js TOOK`,
pitched: stand-ins); under blue its `+name` rises over her; from blue a ring wave round her, her model aglow a moment
(`hero-wear.js WEAR.pulse`) and a bigger line on the screen; gold: the screen's edges glow 0.6 s and the camera is
pushed 0.5 m in along its own look and back (yaw and pitch untouched). No new shader or picture at any drop, landing
or pickup (`loot-gl.mjs`: noughts). Tests: `page-test.js` (made at start, a red, a gold and a green pickup),
`online-test.js` (what lies on her page is drawn, each drop she takes comes to her once). Pictures:
`loot-fx-shots.mjs` (`NIGHT=1`).
Not done: the owner's own sounds (`drop1..5`, `take1..5`; `item`, `card`, `petLvl` are takes of hiss); never seen
or heard live by the owner; a chest opened has no moment of its own yet (`chest-feed.js` lists its things).

## The loot moment, step 1 (26 Nov): a thing bursts out of the body and lies as its own shape (road map 1.1)

Built (alone; online a kill's things are still hers at once, as before): a drop keeps where it burst out of (`ox oy oz`,
the body's middle) and flies `DROPS.fly` s to where it lies, not hers until it lands (`drops.js flying`: a rule, so it
is the Sim's; the arc's height and tumble are the page's, `drops-view.js LOOK.arc`). A thing lies as a shape of its
slot (`SHAPES`: stand-ins of plain three.js shapes, lit as the world is, in its tier's colour), the beam shoots up as
it lands, a landing sound by tier (`sound.js LAND`: stand-ins of the sounds there are), its name over it in its tier's
colour when she is within 7 m (four at most, a name lifted over a nearer one's). Every shape and tier is drawn in the
heat: no shader is built in a fight. Tests: `loot-test.js` (the arc), `page-test.js` (the shape in the air, the beam
and the name once landed). Pictures: `loot-shots.mjs` (`close`, `burst`).
Not done: the arc and the sounds were never seen or heard live (a headless Chrome draws a frame a second); the real
models (1.4); the owner's landing sounds `drop1..5`; online drops on the ground (the room must decide whose a thing is:
PROTOCOL + 1, the owner's yes).

## The chests (20 Nov, night): the owner's wish, «добавь рандомные сундуки, как в этой игре», built by an agent

Built (`shared/chests.js`, `config/chests.js`, `client/chests-view.js`, `client/chest-feed.js`, `tools/chests-test.js`):
one chest alive a 256 m square of land, in a hidden place found from the map's seed (by a rock, a ruin, a big tree,
the water); F opens it at once; four rarities by the land's tier; experience, things of the land's level, alone also
cubes and a card; back after 5–10 min in another place of its square. Online the room decides (personal loot: each
player opens a chest once), the wire carries a chest as one number, PROTOCOL 14.

Not built, to decide with the owner:
- Online what she wears is not kept on the server between visits (`server/players.js` keeps no things): a chest's
  thing lasts the session. Keeping it is a word `worn` in her record (players' data: the owner's decision).
- Alone the opened chests are not in her record: a page loaded again has them all back (as its creatures).
- A chest is no wall: she and a car go through it. A sound of its own (now a thing's: `sound.js TOLD.chest`).
- The others do not see her open a chest (its lid stays shut for them: personal loot); no key, no trap, no mimic.
- Balance is a first guess (`CHESTS.xp`, `things`, `cubes`): measure with `tools/pace-bot.js` once it opens chests.

## The zone's trees (nights of 18 and 19 Nov): crowns of lobes, a summer forest, the swap not seen

The owner's answer of 17 Nov at night («Fable on the trees») and her concept: big summer-green broad-leaved trees with
full, round, many-clumped crowns lit from one side, trunks with limbs, a forest's edge of dark green masses; no
«lollipops», no band of dots where a near tree becomes a far one. Three agents (two were stopped: a budget, a restart
of the machine). All of it is the page's: the Sim, the map and its print are untouched (a tree's place, its trunk's
wall `r` and its height are the Sim's; no trunk is drawn wider than `r`, no wall laid anew).

- **A crown is lobes of clumps** (`client/tree-looks.js LOOK` `crown`, `client/trees.js clumpsInto`, the shape
  `clump` of `tree-shapes.js`): one lobe on the trunk's line under the crown's top and four to eight wound up the
  trunk round it (golden angle, bottom to top), each of three clumps of five leaf pieces. Bays and shade between the
  lobes, a dark belly under each (`WOOD.crown.belly`), the lit side towards the sun (`leafLook`: a clump is lit as a
  ball about its lobe's way out). Why not one ball of clumps (the second agent's first cut: 14 clumps evenly round a
  ball): it read as a ball on a stick. A crown tall for its reach (a slim one by a house, one of the forest's rim) has
  more lobes (`tall`, `most`), or it is beads on a string. A leaf piece seen from its edge is not drawn (`graze`:
  such pieces were streaks across every crown), near and in the far crowns' picture.
- **Trunks**: a foot with root ridges inside the wall's radius; limbs that fork under the crown and go up into it,
  the lowest the stoutest (`trunkShapes`: `oak`, `limbed`, `birch`). Deep in the forest and under a slim crown the
  look's plain trunk (`wood.trunk`: the forest is thousands of trunks; limbs would stand out of a slim crown): one
  thing more a look a block.
- **The summer forest** (`TREES.wear` in `shared/config/core.js`, `client/tree-wear.js`): the Sim's forest tree is
  `gold` everywhere; the page dresses it by the land it stands in: in hope, meadows and bay limes, oaks and birches in
  groves (pines in the bay), a green floor (`FLOOR.summer`), a green shade for the golden haze (`AIR.summer`). **Back
  to the golden forest everywhere: `wear: {}`** (one line; the other lands keep it anyway). By the forest's rim
  (`rimOf`: within 16 m of the open land, falling to nothing 38 m in; found in metres on a grid of 12 m, because the
  island's own forest depth is full a few steps in) a tree carries the lone tree's full crown from a fifth of its
  height: from the meadow the forest is a wall of green masses, its trunks behind and under it. Deep in the forest:
  the top lobe alone, grown: the roof of leaves the forest had.
- **The far tree** (one piece turned to the camera, its picture drawn once of the kind's own crown): its stem ends
  in its crown (`WOOD.far.into`; it stood through it to the top: the «lollipop»). **The swap in two steps** over a
  band of 18 m (`WOOD.band`, `swap`; was 30 m, the two in the same dots): the far crown is drawn where it stands but
  as deep as its far side (`farLook`: `gl_Position.z`), so it first comes in BEHIND the near tree, seen only round
  it; then the near tree goes out in dots before it, leaf over leaf. Where the two differ no dots stand against the
  sky. No new shader on the way: the same materials, other numbers.
- **Pictures by code** (no Higgsfield file can be fetched in the cloud): the lime's crown from the forest's golden one
  (`tools/textures/summer-crown.py`), the birch's from its own flat disc, cut ragged and shaded
  (`tools/textures/birch-crown.py` → `tree-crown-birch-deep.png`: a clump of the disc read as a bubble).
- **Tools**: `tools/headless/trees-shots.mjs` (seven cameras, the frame's and the trees' draw calls and triangles,
  `SWAP=`), `trees-sheet.py`, `trees-swap.py`; and, because the cloud's one headless Chrome was taken for hours by
  seven agents, `trees-dump.mjs` + `trees-soft.py`: the trees round a place drawn by software in seconds, through a
  copy of the shaders' words (checked against the page's own picture of the base: the same trees in the same
  places, the same dots of the band). The crowns were shaped with it and then looked at in the page.

Measured, the trees alone, with no browser (`trees-dump.mjs`: the things and triangles of the blocks drawn whole
round the camera; the far trees are the same 2 triangles a tree as before), the base → now, at the seven cameras of
`trees-shots.mjs`:

| camera | near things | near triangles | far triangles |
|---|---|---|---|
| a lone oak | 18 → 18 | 3.6 K → 10.4 K | 2.0 K |
| a lone birch | 8 → 8 | 0.9 K → 2.4 K | 4.5 K |
| a grove | 10 → 10 | 1.7 K → 5.0 K | 5.9 K |
| the band (a row of trees 50–120 m off) | 18 → 18 | 5.1 K → 15.0 K | 33.6 K |
| the forest's edge from 55 m | 14 → 24 | 26 K → 96 K | 86.7 K |
| the forest's edge from 18 m | 20 → 42 | 73 K → 187 K | 90.8 K |
| on the Tract in the forest | 18 → 46 | 126 K → 249 K | 100.9 K |

A lone oak is 114 + 192 triangles (trunk + crown; was 54 + 60), a birch 84 + 223, a tree deep in the forest 32 + 30
(the base's golden one: 32 + 18), one of its rim some 80 + 100..250. In the open land the frame gains a few thousand
triangles of 1.3–1.6 M and no draw call. In the summer forest it gains 70–125 K triangles (5–9 % of the frame) and
10–28 things: the forest of a land is three looks, each its trunks, its crowns and its plain trunks (the golden
forest: one look, two things a block), and what stands in the sun's box is drawn once more into the shadow.
In the page (headless Chrome, High, 960×540, the same cameras; draw calls and triangles of the whole frame, the base →
now): a lone oak 174 → 168 and 1.60 → 1.62 M; a birch 155 → 155, 1.30 → 1.31 M; a grove 164 → 162, 1.45 → 1.46 M; the
band 187 → 186, 1.55 → 1.57 M; the forest's edge from 55 m 218 → 228, 1.43 → 1.56 M; from 18 m 200 → 242, 1.60 → 1.82 M;
on the Tract in the forest 180 → 240, 1.44 → 1.69 M; Hope from above 168 → 187, 1.21 → 1.24 M; the meadows 159 → 154,
1.31 → 1.31 M. Shaders in use 96 → 96 (two more are linked as the game begins: the far crowns' picture's), none built
on the way; the page's errors: 0. The trees' seven were taken one change before the last (the crowns' undersides
lightened: the same things and triangles). Pictures: `tools/headless/out/trees-17nov/sheet.jpg` (the page) and
`sheet-soft.jpg` (the same cameras by software, of the code as it stands).

Not done, and why:
- **Not seen in the owner's browser**, and the timings are not known: the cloud's Chrome draws by software (its counts
  are true, its timings are not). If the summer forest costs frames at 360 FPS, the knobs are: fewer looks a land
  (`TREES.wear`: each look is up to three things a block), a narrower rim (`RIM` in `tree-wear.js`), fewer lobes
  (`side`, `most`, `per` of a look's `crown`).
- A far tree is one of four pictures of its kind, taken from one side: it is like its near tree, not the same. The
  swap hides the difference (behind, then leaf over leaf); a near crown that stands out past its far one still goes
  out in dots against the sky there, for the 10 m of its turn. The cure, if it is ever seen: the far crowns' picture
  from eight sides of two trees a kind (16 pictures a kind, 4096 px wide) and the near crown laid as that tree.
- The leaves of the oak's and the lime's pictures are big for trees of 20–30 m (a leaf is half a metre): a picture of
  finer leaves is Higgsfield's work (the owner's `hf-fetch.bat`); the birch's and the lime's are made by code.
- A trunk is as thin as the Sim's wall (`r` 0.3 m in the open land): a stout trunk is a change of the map
  (`TREES.trunk`, the walls, `world-same-test --save`) and the owner's call.
- The pine is as it was but for its top (a tuft stood apart from it); the palm and the dead tree are untouched.
- `tools/island-ground-test.js` fails on this branch's base as it does here («hope / meadows are 0.070 apart»): the
  ground's colours, not the trees'; the merged base has its fix (`a8f61cd`).

## The zone's look (17 Nov, evening): the owner's items 5, 6, 9, built by an agent (LOOK) while she was away

Her words: «луг не должен выглядеть как газон» (the grass, its colour, the ground's small unevenness); «бледные
берёзы, кроны слишком высоко»; «птицы, зона ночью, мягкий вечерний свет вместо полуденного». Her target: the concept
of 17 Nov (the southern meadows: grass in layers of greens and golds with seed heads, flowers in drifts, round full
oaks, a warm low sun, blue haze, birds). All of it is the page's: the Sim, the map and its print are untouched.

- **A wild meadow, not a lawn** (`client/island-ground.js LOOK.wild`, `client/grass.js`, `client/look.js paint.grass.wild`).
  One field of patches (two waves of smooth noise, 13 and 37 m) over the green grounds: under it lush hollows (the
  ground darker, the blades taller, their tips deep green), over it dry patches (the ground towards straw, the blades
  tallest, their tips gold: seed heads in the sun). The land's points and the blades read the same field, so a blade
  is of the ground it stands on. A third noise (23 m) gives drifts of flowers: there a third of the far band's tufts
  (20-75 m, past the kit's own flowers) have yellow or white tips. Tufts are lighter and darker one by one (0.78..1.14),
  their roots darker (0.42 of the ground's colour). Why not more blades or a second grass mesh: the same two calls and
  the same triangles; the patches cost nothing a frame (they are written as a tile is filled).
- **Hope's land wears the meadow's picture** (long grass, buttercups) in its own colours: the turf's own picture is a
  mown lawn with daisies (`LOOK.grounds.turf.pic`). A picture of Higgsfield's of a wild turf would be better; none could
  be fetched from the cloud (the owner's `hf-fetch.bat`).
- **The ground's unevenness in the light** (`LOOK.bump`): the land's normal is bent by hummocks of 2.6 m (16 cm) and a
  grain of 0.9 m (5 cm), the bottom of a hollow up to 11 % darker; it fades out where a pixel is wider than 6..50 cm
  (no shimmer). Not in the Sim's ground: her feet, a car's wheels and every test stand where they stood.
- **Trees** (`client/trees.js LOOK`, `WOOD.crown`). An oak's crown begins at a third of its height (six clusters,
  was four from a half), a birch's at 0.4 (five, was three from 0.58), both wider; a lone tree's lowest cluster is
  0.62 as light as its colour, its highest 1.06 (round, lit on top: the far crown's picture is drawn of the same
  clusters, so it is so far off too). The birch wears its own bark (`assets/tex/bark-birch.jpg`, laid 14 times up it:
  white with black marks; was the forest's dark bark lit eightfold, pink-grey) and greener crowns. The forest's trees
  at its edge carry two clusters more under the roof (`gold.low`, `edge`: none from half the forest's depth): from
  the meadows the forest is a wall of leaves, not a row of poles with crowns on top. **Not changed: the trees'
  heights** (`TREES.kinds`: they are the map's, in its print, and the owner's rule «never the height of a person»;
  `trees-test` asks 75 % of 18..31 m). If «crowns too tall» meant the trees themselves, that is a choice of hers: oak
  and birch lower (e.g. 14..22 m) is one line of `TREES.kinds` and `world-same-test --save`.
- **The light** (`client/look.js CYCLE`): the sun climbs to 37° at most (`way.top` 0.64, was 1.0 = 57°): the whole
  day is a soft afternoon's (long shadows, a warm low light), the evening as it was. Why not a fixed hour or a clock
  of the look's: the hour is the room's, the same for every player (shared/daytime.js); a softer noon keeps it so.
  The day's light warmer (`sun` 0xffd09a at noon), its sky's light a little less (1.12), the horizon's haze paler,
  the grade less full (saturation 1.14, was 1.24: the greens were neon) and warmer in the lights.
- **The night**: a navy sky (the zenith 0x0c1442, the horizon 0x26355e: was an electric blue) over a moonlit land: the
  moon 0.6 (was 0.4: its shadows are seen), the sky's light 0.6 (was 0.75: a meadow and a crown lit from above by a
  strong blue sky were a day under a blue glass, their green bright).
- **Birds by day, fireflies by night** (`client/birds.js`, new): four flocks of 4-8 over open land 90-260 m round
  the camera, wheeling, banked into their turn (gulls white over the beach), wings beaten in the vertex shader with
  glides; none at night or in a dungeon. Seventy fireflies over the grass 6-42 m round her by night, blinking, their
  light added (no lamp, no glow pass). One call each, made with the game and drawn from its first frame; by day the
  fireflies, by night the birds are of no size (nothing is built when the hour turns).

Measured (headless Chrome, High, 960×540, the same cameras before and after: `tools/headless/zone-shots.mjs` with
`SPOTS_IN`): draw calls 146 → 150 on the meadows at noon, 145 → 147 on the path to the camp, 168 → 178 by Hope at noon
and 175 → 184 at night (the birds and the fireflies are one call each; the rest is the wider crowns: more of them in the
sun's box and the camera's; a second run by Hope gave 199: the count moves by some twenty from run to run as blocks are
still being built); triangles within 1 % (1.446 → 1.456 M, 1.314 → 1.315 M, 1.188 → 1.190 M); by a farm at the
forest's edge 177 → 210 calls and 1.29 → 1.41 M triangles, measured while every tree of the forest still had its two
low clusters, of no size deep in it (they are not drawn now: a deep tree is the base's own, three clusters); shaders
94 → 96 (the birds', the fireflies'), built with the game. Not measured: `gl-probe.mjs` (the machine's one headless
Chrome was taken). Pictures before and after: `tools/headless/out/look-17nov/sheet.jpg`.

Not done, and why:
- The forest stays autumn gold: every tree of the forest, on any map and in any land, is the kind `gold`
  (`shared/forest.js`), drawn with the forest's golden crown picture (`assets/tex/forest-crown.png`) and orange tints
  (`client/trees.js LOOK.gold`), golden fallen leaves (`client/forest.js FLOOR`) and a golden air (`forest-air.js AIR`).
  The concept's is a summer green; the gold forest is the forest the owner liked, so a green one is her call. The way,
  the page's alone (the colour of leaves is nothing to the Sim, so no new kind and no new map print): a `summer` look
  beside `gold` in `trees.js LOOK` (a green crown picture: Higgsfield's, cut out by `tools/hf/cutout.py`; the oak's
  would stand in), chosen for a forest tree by the land it stands in (the first zone's: hope, meadows, bay), one more
  row of the far crowns' picture, and the floor's and the air's tints by the same land. No new shader (the same
  materials, another picture), one call more a block where the two meet.
- Up close a crown is still flat pieces of leaves, and at 90-120 m a near tree turns into its far picture in dots
  (the band is seen on a lone tree against the sky).
- The flowers of the meadow are the kit's (`shared/island-flora.js`, WORLD's placement): more drifts of them near her
  is a change of the placement; the grass's own drifts are only seen from 20 m on.
- Hope's turf wears the meadow's picture until a picture of a wild turf comes from Higgsfield.

## A blow that is felt (15 Nov): thrown creatures, air blows and the plunge, stars, rings, ribbons, the held picture, numbers, the count of kills

The owner's reference video; NOT constant hordes: the packs and raids stay as they are. Built by two agents (the first
was stopped half-way); checked whole by the second.

- **Where a creature flies is the Sim's** (`shared/knock.js`, `KNOCK` in `config/bestiary.js`, called by
  `monsters.js damage`): a plain blow pushes it back by the blow's push over its weight (its body × its tier × its
  grade; a leader × 20: bosses, wardens and S-tier barely move); a heavy blow, a critical one, a class's ultimate, a
  car and her plunge launch it: an arc (up to 2.4 m high, 3.5 m far for a wolf), it turns over, lands, lies 0.6 s. No
  luck is taken (no stream at all). It goes as it walks: in pieces no longer than its radius, stopped by walls, its
  feet never under a floor. Online the room's herd does it; a snapshot carries two more bits and the lift
  (`protocol.js THROWN`): **`PROTOCOL` 7**.
- **Her blows from the air** (`shared/aerial.js`, `PLUNGE` in `config/core.js`), every class's: rising, her plain blow
  reaches what flies level with her; falling from 1.2 m or more, it is a plunge: she dives at 24 m/s and all within
  3.2 m take her blow × 1.8 and are thrown up.
- **The page only draws** (`client/juice-fx.js`, numbers in `JUICE` there): star bursts (gold: plain and heavy steel;
  cyan: critical and spells), shock rings on the ground (a creature leaving it and landing, her plunge) through
  `glow.js`, a ribbon from `heroView.held()` for the classes with none of their own and in her plunge, a streak behind
  arrows; a hit-stop of the PICTURE of 50-90 ms with a camera tremble (the Sim never pauses: `game.js` draws what it
  kept); the start screen's box «Стоп-кадр и тряска при ударах» turns it off (kept in the browser). Damage numbers are
  one instanced thing of the scene, one draw call (`client/numbers.js`: crits bigger and gold with «!», heals green
  with «+»). The count of kills with a pop: `client/kills.js`, `#kills`.
- **Checked** (15 Nov): lint 0, typecheck, all 31 files of `test:fast` one by one. `fight-test`: the throw is the same
  for the same cuts, never into a wall nor under the floor, a leader stands; the air blow; the plunge of every class.
  `online-test`: both pages are sent the flight and the same landing place. `blow-gl.mjs high blade`: 0 shaders, 0
  programs, 0 pictures in every act (cut, heavy cut, storm, lunge, rush, dash, plunge, a fall, a critical cut).
  `juice-probe.mjs high` (six orcs, 6 s): draw calls a frame 188 (max 198) before, 203 (max 251) after; programs 81
  before, 86 after (the «before» tree is also older in the painted look), none built in the fight. The Sim's step in a
  fight of twelve (`backups/juice/bench.mjs`): 0.020 ms before, 0.020 ms after. Pictures: `tools/headless/juice-shots.mjs`
  → `tools/headless/out/night/juice/*.jpg` (sixteen, looked at; the plunge's rings were one white disc: made smaller).
- **Not done:** the owner has not played it; nothing lays a throw on a PLAYER online (creatures only); real clips of a
  creature falling (a model is one piece: it turns over whole); a sound of its own for a landing.

## The painted look (15 Nov, evening): the owner's art direction, «anime-urban», a GTA city painted like a Ghibli film

Built by one agent, stopped half-way, checked and finished by a second (its notes: `tools/headless/out/night/paint/PROGRESS.md`).

- **In the looks Средняя, Высокая, Ультра** (`paint` in `client/look.js`; `client/paint.js`, `clouds.js`, `grass.js`).
  «Как было» (`low`) has none of it: its picture at the start before and after is identical pixel for pixel
  (`paint-shots.mjs` with `LOOK=low` + `pixel-diff.py`: 0 of 518400 pixels differ at МИД's start and in open country; the one change in `low` is asked for: the old tufts no longer stand on the runway's tarmac, `terrain.js`); look-test checks no line of it runs there.
- **Clouds** (`clouds.js`): 22 big cumulus round the horizon (16 medium, 30 ultra), each a card standing 2.4–5.2 km
  off, turned to the camera, its heap painted by its own shader: a row of round puffs and a crown, each the dome of a
  ball, so it has a slope to be lit by: the side to the sun and the top white, the far side and the flat bottom a light
  blue, golden under a low sun, silver edges with the sun behind, lost in the haze low over the horizon, dim blue at
  night, drifting 7 m/s round. One draw call (2 triangles a cloud), one shader. Why cards: the flat sky's noise (kept,
  thinner: cover 0.16) seen low is a streak, never a tower; a volume marched by rays costs many times the picture.
- **Grass in the wind** (`grass.js`): tufts of blades in two bands round the camera, each a square of tiles sliding
  with it into fixed slots of its buffers (nothing made or freed in the game; 3 tiles filled a frame, the nearest
  first): near 20 m dense (8 tufts a m², 4 blades of 3 triangles; full to 12 m), far to 75 m sparse (1.6 tufts, 3 wide
  blades of one triangle), fading into each other and out by the distance in the shader. Where: asked of the map by
  cells of 1 m: the open land (off roads, rivers, ponds, villages, the airfield, walls, dungeons; thinner on steppe,
  forest, desert), МИД's lawns (`W.urb` grass, inside the plate's edge), Warsaw's greens and pitches but never its
  ways, the pavements beside its streets, its tracks, streams, water or squares (look-test walks every way within
  150 m of a park). A blade's root is the land's own colour under it, its tip lighter. The wind: a wave running across
  the field leans and lightens the blades, each flutters; the same waves are painted on the green land past the blades
  (`dressLand`). Lit as the ground (shadows, the hour; dark blue-green at night). The old static tufts are off in a
  painted look. Budget at high: 2 draw calls, 370 K triangles (medium 150 K; the graphics setting's `grass` scales it).
- **Light** (written once into three.js's lights chunks, `paintShaders`): the sun's diffuse light wrapped round a
  thing (`wrap` 0.45: soft forms); where a thing is shadowed from the sun, 35% of the sky's light added (a shadow is the
  sky's colour: blue by day, rose-violet at dusk, never a grey hole); the light from behind takes the sun's colour
  under a low sun. Her figure (`dressFigure`): a rim of the sky's light and a fill that grows at night (`night` 0.75:
  readable in the dark, never a black cut-out).
- **The three faults the owner named**: the golden hour's ground was lavender: the sky's light at 18.5 and 19.3 h is
  now warm (peach, rose) and the light from behind golden, so a square in a tower's shadow is warm brown; the violet
  starts at dusk (19.8 h on). Noon was washed out: the high sun's exposure is 0.88 (0.94 at 8 h, 0.92 at 15.3 h) and
  the grade's saturation 1.14 → 1.24, so a pale pavement keeps its colour and the sky is a deeper blue. Her figure at
  night: the rim and the fill above.
- **Haze**: the power 1.6 of the distance (near clear, far stronger), density 0.0021/m, thinning over the camera
  every 260 m, up to 0.92; the middle distance bluer than the horizon (×[0.74, 0.88, 1.12]) before it melts into it.
- **Water**: the map draws water, so it is painted (`paintWater`, `waterShader`): the old world's lakes, rivers and
  sea, МИД's water and the real cities' water layer mirror the sky by a Fresnel mirror (the horizon at a grazing look,
  the deep sky straight down), two trains of slow ripples, the sun's sparkle. No shore tint (no mesh knows its
  distance to the shore).
- **No shader built as the day turns** (everything is made with the game and drawn in its first frames; the hour
  moves uniforms only). `daynight-probe.mjs` at the start, 12 → 18.5 → 20.5 → 0 → 6 → 12 h: 0 shaders compiled, 0 programs linked at every hour, 86 programs throughout (before: 77 throughout), 278–308 draw calls, 1.14 M triangles (before: 278–304, 0.77 M).
  Measured by `paint-shots.mjs` (headless, software: counts true, timings not), before → after, at noon (the same at
  18.5 h but for the lamps' and the cars' lights); «compiled» is while the hour went 12 → 18.5:
  | place | draw calls | triangles | programs | compiled 12 → 18.5 h |
  |---|---|---|---|---|
  | МИД's start (HQ) | 286 → 292 | 774 K → 1138 K | 77 → 86 | 0 → 0 |
  | a МИД street | 261 → 262 | 771 K → 1147 K | 77 → 86 | 0 → 0 |
  | Warsaw's square | 317 → 282 | 732 K → 1000 K | 90 → 100 | 0 → 0 |
  | a Warsaw park | 250 → 241 | 709 K → 1064 K | 92 → 101 | 0 → 0 |
  | open country | 156 → 169 | 303 K → 658 K | 81 → 89 | 0 → 0 |
  | the lake | 170 → 181 | 261 K → 604 K | 83 → 91 | 0 → 0 |
  (the triangles added are the grass; the 8–10 programs are the look's own: clouds, grass, land, water, her figure)
- Pictures: `tools/headless/out/night/paint/` (`sheet-12.jpg`, `sheet-18_5.jpg`: before | after, a row a place: МИД's
  start by the HQ, a МИД street, Warsaw's square, a Warsaw park, open country, Warsaw's water; `paint-shots.mjs` →
  `paint-sheet.py`).
- Not done: the clouds are not in the cars' mirror; the creatures have no rim; grass does not bend under her or a
  car; no grass in Minsk's or the new lands' cities' yards; the shore tint; МИД's and the land's trees are not
  repainted; the owner has not seen it on a real video card (the grass's cost there is not measured: if it is felt,
  `per` in `PAINT.grass` or the graphics setting's `grass`).

## The day goes round (15 Nov, night): a golden sunset and a lit night city; the owner's art direction, «anime-urban»

- **The clock is a step's** (`shared/daytime.js`, `DAYTIME` in `config/core.js`): the hour comes from a count of
  steps, the room's online (every snapshot carries it: `k`), the Sim's own alone; never from a clock, so every player
  of a room sees the same hour (`tools/daytime-test.js`: two players who came at different moments). No change of the
  wire: `PROTOCOL` stays. A day is 24 min: from dawn to dusk (5.5 to 21 h) 72% of it, ~17 min; the night ~7 min.
  Step 0 is 15.3 h, the hour the looks stood at: alone the sun goes down some 5 min after the start.
- **Only in the looks Средняя, Высокая, Ультра** (their `cycle` and `lights`, `client/look.js`). «Как было» (`low`)
  is untouched: its day stands at noon, nothing of the night is added (look-test; its picture at the start before and
  after the change: identical pixel for pixel, `look-shots.mjs` + `pixel-diff.py`; the same 348 draw calls, 83 programs).
- `?time=21.5` in the address stands the day at that hour (a test's, a picture's); the developer's key `]` moves her
  own picture on by an hour (`client/day-clock.js`; the game's hour stays the room's). The F8 log's line has `hour`.
- **The light by the hour**: a table of 18 rows (the horizon and the haze, a low sun's band, the zenith, the sun's
  colour and strength, the sky's light and its colour, the exposure, which picture the mirror shows), eased between
  rows. The sun goes its own way (rises 5.95 h in the east, 57° at noon, sets 20.05 h; its light never comes from
  under 3.4°, so the shadows of the golden hour are long but not stripes); at night the light is the moon's, cool.
  The colours are the owner's art direction (painted, anime-urban, one light for the city and the wilds): a blue haze
  by day, a warm saturated gold at 18-19.5 h, a pink and violet dusk, a deep blue night (never black); the shade is
  always a colour (lavender, blue), never grey (the test checks the night is blue and no shade is grey).
- **The sky** (`atmosphere.js`): a low sun's band (orange → pink/violet → the deep blue overhead), its glow coming down
  to the horizon, clouds in its colour, the moon's disc; the stars (`daynight.js`) at night.
- **The mirror** (high, ultra): three pictures of the sky made at load (the day's, a low sun's, the night's); the one
  mirrored is their mix by the hour, drawn into a picture of its own (one small pass when the weights move by a step
  of colour). The cars mirror the sunset, and nothing mirrors a day sky at night (ultra's world did).
- **The night's lights, without a light each** (`client/night-lights.js`): 48759 lamps along Warsaw's
  streets (every 34 m, both sides of a street 9 m wide or more, the head leaning over the road) and along its footways
  and pedestrian streets (every 30 m: the squares and parks are crossed by them): a glow at each head (one `Points`)
  and a pool of warm light on the ground (one `InstancedMesh`, each laid on the slope under it), the nearest chosen
  twice a second (the glows to the haze's edge, the pools within 260 m); 5334 traffic lights at the
  crossings (red or green by the crossing's number; they do not change); every car's head and tail lamps (four glows,
  a shape a kind of car, one material); her headlights, the one real light (a spot light, no shadows) before the car
  she drives, in high and ultra, in the scene from the first frame (its cost is in every shader from the start, the
  same by day and by night). The windows and the shops' signs light up by the houses' own shaders (`uNight`), as before.
- **No shader is built as the day turns**: day and night change numbers and what is seen; the night's things are drawn
  in the first frames (`HEAT`). Measured (headless, high, by software: counts true, timings not):
  `daynight-probe.mjs`, the start, the hour set 12 → 18.5 → 20.5 → 0 → 6 → 12: **0 shaders compiled**, 86 programs
  all along; draw calls a frame 351 at noon, 370 at night (each car's lamps are one), triangles ~0.78 M either way.
  `gl-probe.mjs` (driving, then sweeping the camera): before the change (the day standing at 15.3 h) 135 programs
  when all is drawn once, 338 draws and 761 K triangles a frame driving; after, 137 at noon (the pools' and the cars'
  lamps' shaders) and 136 at midnight (one less came into sight in that run), 338 / 377 draws, 761 K / 762 K
  triangles; the 2 shaders built while sweeping are the same before and after (new streets coming into sight).
- Pictures: `tools/headless/out/night/daynight/` (`daynight-shots.mjs`: the start, a street, an avenue, her car; at 12,
  18.5, 20.5 and 0 h).
- **Not done**: rain on the room's step (the day's clock never rains: the old rule's three windows of a day are dry);
  the traffic lights do not change; no posts under the lamps (a glow hangs at 7.5 m, 4.5 m on a footway); no new
  lamps in the old world or Minsk; her figure at night is lit only by the sky and the moon (a lamp's glow lights
  nothing); the owner has not seen it on a real video card.

## МИД, the Defenders' HQ and six dungeons by MID's plans, alone and online (15 Nov, night): the owner's decisions, built by an agent

- **The game starts in МИД** (Mid-City, the old world's first city), alone and online, and she rises there: by the
  **Defenders' HQ** (`shared/hq.js`, `W.hq`): the tallest tower of the old middle that one of its parks looks at across a
  street; she stands in that park facing it, her car at the kerb on her right; the page writes «ШТАБ DEFENDERS» on its face
  with a blue banner (`client/hq-view.js`). Warsaw stays on the map as it was (`W.home`: its square, show, packs, parked
  cars); its tests put her on its square as the game began there (`tools/warsaw-test.js inWarsaw`, `onSquare`).
- **Six dungeons** laid past the world's east edge (x 7600–15000) from MID's plans (`tools/dungeons/import-mid.mjs` →
  `shared/world/dungeon-data.js`, 132 KB; `shared/world/dungeon.js`; numbers `shared/config/dungeon.js`): Казематы крепости
  1–22 (bobr), Затопленные копи 22–45 (minsk), Янтарный лабиринт 45–60 (wars), Хрустальные пещеры 60–75 (msk), Пепельные
  курганы 75–90 (kiev), Трон тирана 90–100 (kiev mirrored). Their **portals stand in a row** of six, 13 m apart, beside the
  road out of МИД that its kiosk stands at (the northern exit), each with its name and levels over it. On foot one steps
  into a ring; from the first level of its range (`sim.levels`; online the server's game decides, the page foresees), else
  «… — с N ур.» (`sim.tell('dunLocked')`); the portal «Наверх» by the entrance takes her back beside the one she went in by.
- **MID's rules on our creatures** (`shared/dungeons.js`, `monsters.js` dens): MID's families → our 18 kinds by look and
  by the tiers a hero of the dungeon's first level has opened (D only in the first; C in the second; B/A in the third; A/S
  from the fourth: `DUNGEONS[].fams`); levels by how deep from the entrance, inside the range and the kind's band. They
  stand alone (half of MID's singles, `keep`), stroll, stand (MID's flag) or patrol (MID's ways), notice her from 10 m
  (`DEN.aggro`), are led 70 m (wardens and boss 35). Strength by `GRADES`: ×3.6 health ×2 blow, one in ten seasoned
  (×7.2/×2.5, a third bigger: the mean ×4), a warden ×14, the boss ×45; the experience as the health (`killXp`).
  **Wardens are seals**: MID's gate cells shut while a warden of that gate lives (Kyiv's three rings each by its own two/two/one
  wardens; the Labyrinth's last pad); she does not step from before a gate into it or past it; drawn as an iron grate
  (`client/dungeon-scene.js`). Respawn: 60 s, a warden 600 s, the boss 1800 s (`DEN.respawn`).
- **Asleep while nobody is in**: a dungeon's packs are not even made until somebody first comes in (`openDen`, its own
  seeded stream), and are stepped only while somebody is inside (`Monsters.awake`; the herd: any player); asleep it only
  counts the seconds, and its fallen are back as if it had been stepped. Measured (`tools/dungeons-test.js`): a step in МИД
  0.20 ms with the six dungeons, 0.19 ms without them (noise); inside by an entrance 0.03 ms with 10 creatures living.
- **Online (PROTOCOL 6)**: the room's herd holds the dungeons' creatures (one world for all, sent within NET.sight as any
  creature); a creature's grade rides in its bits (the page knows its health and size); the snapshot carries the seals
  shut (`sh`), put into her game before every step on both ends; a seal that opens is told to those inside.
- Not done: MID's boss phases and adds, the shelters, gold and drops of the dungeons (they drop as any creature), the
  wardens' and bosses' own models (our kinds made bigger), the real-city portals by the airfield still lead nowhere one
  walks (only the dungeons' rings are walked), the night lamps are Warsaw's only (МИД is dark at night: client/night-lights.js),
  not played by the owner, online not seen in two real windows.

## Progress: levels 1-100, ranks, tiers and spells by level, alone and online (15 Nov, night): the owner's decisions, built by an agent

- **Her level and XP are on her** (`hero.lvl`, `hero.xp`); the rules `shared/progress.js`, the numbers
  `shared/config/progress.js`. A level costs `30 × L × 1.05^L` (32 for 1→2, ~17 000 at 50, ~370 000 at 99). A kill gives
  `(10 + 2 × its level) × its tier's share` (D 1, C 1.25, B 1.5, A 1.8, S 2.2), +6% a level over her (5 at most), −10%
  a level under, 2% from 10 under («almost nothing»). Hunting her own level: rank C (22) after ~340 kills (the first
  evenings), 60 after ~2 900, 100 after ~17 000 (the last levels ~500-800 kills each). Her pet's kill is hers.
- **A fall costs 10% of her current level's XP and never a level** (she never goes under the start of her level: losing
  a level would also take spells and tiers away). A fall to another player costs nothing: the strong must not farm the weak.
- A level gives +4% health, +3% blow (every class: `loot.blow`), +1.5% mana (`GROW`; `loot.hpMax`, `loot.mpMax`); a
  new level refills her. **Rank** by level: D 1-21, C 22-44, B 45-59, A 60-89, S 90-100.
- **Tiers by level** (`BANDS`): D 1-20, C 15-40, B 30-55, A 45-75, S 60-100: a tier is there for her from its first
  level; a creature's level is in its band (a pack's by how far out it stands among its tier's packs round its city: in
  Warsaw, further from the start is higher; the show and the starter at the band's first), health +4% and blow +3% a
  level over the band's first. Under a tier's level its creatures do not exist for her: alone their packs are not
  stepped (so not drawn, not on the map M, never after her, never in her way); an invasion brings only open tiers,
  each creature of her level as far as its band allows.
- **Spells by level** (`config/classes.js SPELL_AT`, by the key's place: RMB 1, E 3, R 6, 1: 10, 2: 14, 3: 18, 4: 22);
  LMB always, and each class's `ult` from level 1 (the blade's phantom, the archer's pierce, the assassin's doom, the
  healer's sanctuary, the warlock's reaping). Locked: «(ур. N)» on the spells line; pressed: «… откроется на уровне N».
- `sim.levels` switches the rules on: the page's game (`client/game.js`) and every arena game (`rivals.js arena`). A
  bare Sim (the older tests) has every spell and tier and earns nothing: their numbers stay as they were. Weighed: on
  by default with the old tests opting out would have touched ~15 test files and their tuned numbers.
- **The HUD** (`client/progress-hud.js`, `index.html #lvl`): the rank in its tier's colour, «Ур. N», the XP bar, «+N
  опыта» for a while; the level-up news in gold; the creature by her and the other players show their level.
- **Online (PROTOCOL 5).** The room gives the XP: every player who struck a creature that falls gets it by her own level
  (`Herd.strikers`, cleared when it is whole at home again). A page only sends keys: her level is never taken from it
  (her page's own copy is put back by the next snapshot). A creature of a tier her level has not opened: its pack lives
  only for players who see it, it is never her foe, it is not a body in her game (`Herd.seen`), it is not sent, nor its
  shots, blows or tricks (`snapshot`, `afterHerd`), what it shoots or slams passes through her (`bodies()` carry
  `lvl`). A creature on the wire carries its level (its whole health comes from it).
- **Who she is online:** her page's first word is `{t:'in', key, sid}`: the session of her wallet (the Phantom sign-in of
  the developer's door, now offered to every player as «Войти кошельком (Phantom)»; only `ADMIN_WALLET` is the
  developer) or else the browser's own random key (`localStorage gtamidfable.key`). The server keeps `{lvl, xp}` per
  player in `DATA/<sha256 of who>.json` (`server/players.js`): read as she comes in, written whole (tmp + rename) every
  5 s when changed, as she leaves and on SIGTERM (a deploy's restart loses nothing); a broken record is put aside, never
  written over. Her wallet's first record begins with her browser's. The same player from a second page: the first is
  let go (`'elsewhere'`, and it does not reload: two pages would push each other out for ever).
- **The deploy keeps it:** `setup.sh` makes `/opt/gtamidfable/data` (the service's own, 700), the one folder the
  service may write (`ReadWritePaths`, `DATA`); it is never packed and never in the deploy's `rm` (`deploy-test.js`).
  On the developer's computer: `data/`, git-ignored.
- **The developer:** PageUp/PageDown ±1 level, Shift ±10 (alone the Sim's `setLevel`; online `{t:'lv'}`, which the room
  takes only from the developer's session). Alone her level is kept in the save (`SAVE_V` stays 1: a record without
  `lvl` is of level 1).
- Tests: `tools/progress-test.js` (10: the curve, a kill, rising, what a level gives, a fall, spells, tiers alone, an
  invasion, the creatures' levels, the server's records), `online-test.js` (+3: XP by the room, tiers online, records
  kept), `save-test.js` (+1), `page-test.js` (the HUD), `deploy-test.js`, `serve-test.js`. Pictures:
  `tools/headless/progress-shots.mjs` → `tools/headless/out/night/progress/`.
- Not done: XP from calls (jobs) and dungeon bosses; a thing's level is still its tier's (`TIER.lv`), not its
  creature's; no XP for PvP; the wallet's sessions live in the server's memory (dev-gate.js): after a restart a player
  who signed in plays on her browser's record until she signs in again (her wallet's record waits, nothing is lost);
  no copy of `data/` is taken before a deploy; not played by the owner, online not seen in two real windows.

## The fork from GTAMID (15 Nov): the owner's decision

- No file here is kept the same as GTA MID's any more. What was «copied, kept the same» (the map: `shared/world.js`,
  `world/*`, `grid.js`, `noise.js`, `metro.js`, `mountain.js`, `roadside.js`, `gta/decor.js`; the numbers of
  `shared/config/*`; the map's drawing in `client/`; `rec.js`; `tools/world-same-test.js`, `tools/imports-test.js`) is
  this game's own: fixed and improved here like the rest. What had waited on it: Warsaw's trees («needs a change to a
  copied file», `TODO.md`), and every fix of the map went the round trip through GTAMID.
- GTA MID (`Downloads\GTAMID`) is a read-only archive: the rules of the systems not rebuilt yet (the shop, jobs, races,
  aircraft, the dungeons' play, the duels) are read there and written here on the Sim. Nothing is synced from it;
  its code is still never imported.
- `tools/world-same-test.js` guards OUR map: it builds it as the game does (`buildMap`: the world, the decor, the
  forest, the trees, Warsaw) and compares 16 parts with its own print, `tools/lib/world-print.json`: the old ten (the
  ground, roads, buildings, camps, villages, cities, bridges, cars, hubs, `urb`) and the real cities' data and decks,
  every tree, the dungeons' portals, where the game is played (start, tower, her car), the packs, the parked cars. A
  change meant: `--save`, and say so. Before the print was saved, nine of the old ten came out exactly as in GTA MID's
  print (`urb` differs by the trees `trees.js` takes out of it), so the first print is the map as it stood; moving one
  number (`FOREST.step`) makes it fail on `trees`.
- The cars' Blender scripts are here, `tools/blender/` (README «Машины из Blender»): `traffic.py` builds the nine
  `car-<type>.glb`, `hypercar.py` her car `hypercar.glb`, with `kit.py`; `preview.py` draws a sheet of a model. Run in a
  sandbox (`bpy` 5.3) into a scratch folder, they gave the game's very models (the same shapes, materials and bytes of
  geometry; only the exporter's version line differs). Nothing was rebuilt.
- The deploy takes the developer's wallet from this game's own `deploy\gtamidfable.env` (the owner makes it from
  `deploy\gtamidfable.env.example`; git never takes it); while it is missing, from GTA MID's env file, with a note.
  `tools/deploy-test.js` checks the order, and that the example holds no value.
- Not done: the old game's other models (people, its monsters, plants) are still built only by GTAMID's
  `tools/models/*.py`; comments in the code still call the map «the copied map» here and there (a word, not a rule:
  the rules that kept files the same were taken out of `CLAUDE.md`, `.claude/rules/`, `trees.js`, `forest.js`,
  `i18n-fable.js`).

## The looks of the picture (15 Nov): «make it look more like GTA» by presets

- A second axis beside the graphics setting (`client/gfx.js`, copied: how much is drawn): the LOOK, how it is lit and
  coloured. `client/look.js` holds four (`low`, `medium`, `high`, `ultra`), `client/atmosphere.js` applies one.
- `low` is the default and is the game as it was: pictures before and after the change are identical pixel for pixel
  (`tools/headless/look-shots.mjs` + `pixel-diff.py`; the notes: `tools/headless/out/presets/PROGRESS.md`).
- No pass over the picture. The colour grade is written into the end of the ACES tone curve and a height haze into
  the fog, in three.js's shader text, once, before the first material is built: as many shaders as before. Its own
  sky (blue zenith, sun, lit clouds); the sun warmer and standing at 15.3 h, the sky's light cooler; from `high` the
  cars mirror one picture of the sky made at load (PMREM); in `ultra` the whole world does, dimly.
- A look is chosen on the start screen and reloads the page; `?look=high` in the address is for a test or a picture.
- Not built: cascaded shadows (every material would need shader variants and N shadow passes), lights at night (the
  day's clock stands), the owner's look at it on a real video card.

## Online, stage B: the players' cars and their crashes (14 Nov): the owner's words, «на клавишу C призови машину»

- **C calls her car** (`shared/garage.js`, `RIDE` in `config/core.js`): online the class is fixed, so C (the key's
  bit `swap`) calls her car to her side, its nose where she looks: by her right, by her left if a wall, a car or
  somebody is there, nowhere if neither has room (told); once in `RIDE.wait` s; called again, the same car is
  brought. F as alone. Alone C is still the next class.
- **Her car is a car of her own game** (`sim.car`, `sim.cars[0]`): the server steps it by her keys (the keys on the
  wire carry the pedals now: PROTOCOL 4), the page foresees it by the same code, a snapshot carries it whole
  (`me.ride`). Driving over a fair network: 0 corrections in 20 s (test).
- **The others' cars are cars of her game too** (`theirs`; she cannot take them, cannot walk through them). Weighed:
  (1) one world of cars in the room: one true crash, but her own car is then foreseen only roughly and every crash
  is a correction of metres for both; (2) the others' cars hard-set every step: a light car's ghost throws a truck
  back like a train; (3) the room carries one game's push into the other: a blow twice when both drive. Chosen:
  **each game moves its own car** by the game alone's crash (`crash.js`, by weight), nothing goes between games;
  another's car that took a blow is `loose` for `RIDE.hold` steps (her game rolls it itself, with its owner's pedals).
- **Where another's car is put: now, not in the past.** First built as the players on foot are (where her page
  drew them, `NET.behind` back): two cars closing at 50 m/s, each 0.2 s in the other's past, went through each other.
  Now it is the newest snapshot's car rolled on by its speed and its wheels' bend to the room's step her keys are
  stepped at (`protocol.js rideAt`, `RIDE.lead` steps at most); the page sends those two numbers with her keys (`c`)
  and the server uses them: the same cars at both ends, a crash foreseen exactly. A driver's body (for arrows) is
  where her car is.
- **Run over:** `Rivals.step`, the game alone's rule (`FIGHT.runOver`): a blow noted and dealt by the room, to a
  player (`PVP.dmg` of it) or to a creature of the herd. The one on foot is pushed out of the car in her own game.
- **Measured (tests, `tools/online-cars-test.js`, 12):** a head-on crash truck against sport car: the changes of
  speed as the weights (2.3); over 40 ms 0 corrections on both pages, over 120 ms with stalls 10, 0.65 m at most;
  another's car on a page is 0.22 m on the mean (0.78 m at worst, turning and braking) from where the room has it
  at that step; a step of 16 players all driving and crashing ~2.7 ms; the cars are ~1.4 KB of a 12 KB snapshot.
- **Not built, not seen:** not driven by the owner in two windows (headless: both pages have the car, it goes, she
  is at its wheel); no street's cars and no police online; a car has no health; a player's own choice of a car
  (`Garage.type` is ready for it, the test drives a truck); another's car pops a little when it stops being loose.

## Online, stage A: the creatures shared by all players (14 Nov, night): the owner's wish, «чтобы крипов били одновременно»

- **One world of creatures, the room's** (`shared/herd.js`, `Herd extends Monsters`): the packs of the game alone
  from the same seed (the show and the portals' pack too), stepped once a room's step; only the packs near some
  player live, a fallen pack is back out of every player's sight. `Herd` answers for many what `Monsters` asked of
  «her» (`wakes`, `watched`, `bodies`, `foeOf`, `strike`): a foe is a player's number, the nearest seen; struck, it
  goes for the striker (a burn's bite does not take it off its foe: two archers' burns pulled it to and fro). Their
  shots and their tricks (`feats.js`, through `M.bodies()`) work as alone. The game alone is untouched but for that
  small refactor (its 266 checks pass).
- **In a player's game** the creatures within `NET.sight` (100 m) are bodies beside the other players (`Rivals.near`),
  with a number under 0 and `shared` (not to be tamed), put where her page drew them (the herd keeps trails:
  `NET.rewind`). Her blow, and what it lays on a creature, is a note the room deals to the herd (`Herd.take`); a
  creature's blow is dealt in the struck one's game (`hurtHero`). Who fells one is told `felled`.
- **The wire, PROTOCOL 3:** a snapshot carries `mons` (a creature as a short array, only if changed since her last
  snapshot or new in her sight), `gone`, `shots`; the blows near her only. Measured in the test (16 players, each
  before one of the show): 43 bytes of creatures a snapshot calm, 491 in a fight, 911 at worst (before deflate).
  The rest of a snapshot is the fifteen others, whole heroes: ~14 KB in a full room. That is the next thing to pack.
- **The page** predicts nothing of them: `link.js` keeps each snapshot's table of creatures and draws them between
  two, `NET.behind` in the past; their shots flown on to the server's now. `MonsterViews`, the health bars, the
  sparks and the sounds are the game alone's, reading the bodies in `sim.monsters.near`.
- **Measured:** a step of a full room among the packs, all shooting: ~1.5 ms with 57 living creatures (bare: 0.23).
  Over 60 ms of network a wolf is drawn within centimetres of where the room had it; of the arrows her page saw
  strike a running wolf the server dealt nearly all; a creature biting her costs her page a correction or two in 20 s.
- **Found on the way:** two players at one place to a hair (both just come in, idle) were pushed out of each other
  the same way every step, across the map, together. Each now has the other a hair aside (`room.js APART`).
- Not yet: invasions, pets and taming, drops and cards (they need the server's saves), cars; the packs on the map
  (M) online; the other players packed as the creatures are.

## Online, the first slice (14 Nov, evening): the owner's wish, «сделаем онлайн и посмотрим, как будут два героя PvP»

Agreed with the owner: Opus builds it all, Fable polishes it from the owner's F8 logs; PvP everywhere on the map; `ws`
8.21.3 the one new dependency. Built while the owner was away (his decisions taken: the archer only, the only class
open to players; a blow between players deals damage only).

- **Not the copied server.** GTA MID's server ran the old game's physics; this game's Sim is the game. The room
  (`server/room.js`) runs one Sim per player, the arena's (`shared/rivals.js arena`: no street, no creatures, no pets,
  no invasions), on the one map. Her Sim is the game alone, so online changes none of its code and none of its tests.
- **The others are bodies in her game** (`Rivals`, in the place of `sim.monsters`, with a creature's face to her blows:
  `x y z r h k id dead gone boss hp max`). Her blow is noted (`out`) and dealt by the room in the struck one's game
  (`deal` → `hurtHero`): her armour, the peace after rising and her fall work as against a creature. `PVP.dmg` 0.6.
- **The wire** (`shared/protocol.js`, PROTOCOL 1): her keys of a step as a short array, numbered; a snapshot 20 a
  second with her game after her last keys taken (`a`), the others now, the blows landed, the news (what was done to
  her). JSON, compressed by permessage-deflate; ~37 KB/s down before it for two players, 2.4 KB/s up.
- **Prediction and reconciliation** (`client/link.js`): her game steps at once by her keys; at a snapshot it takes the
  server's state and plays the keys sent since over it again, with its tells muted. Over a fair network (40 ms, 10 ms
  of jitter) not one correction in 20 s of a fight (the test).
- **The server never steps her by keys she did not press**: late, her game waits (`NET.hold` 6 steps) and catches up
  one step more a step. The first version walked her on by her last keys: 85 corrections in 20 s over a bad network
  (120 ms, 60 ms jitter, 2% stalls), up to 4.8 m; waiting: 25, up to 0.9 m.
- **Lag compensation** (`NET.rewind` 20 steps): her keys carry the room's step her page drew the others at; the room
  keeps a trail of places and puts the others back there for her steps. In the test (both running across each other's
  aim): without it 0 of the 14 hits her page saw were hits on the server; with it all of them.
- **The others drawn 100 ms in the past** (`NET.behind`), between the two snapshots round that moment; their arrows
  flown on from the older; what they did and their blows shown when that moment is drawn.
- **On the page** (`client/online.js`): the others in the hero's models (copies), their arrows and sparks
  (`ArcherFx` on a game's face of theirs), name and health over the head (and «неуязвим(а)» while safe), heard
  (`Sound.other`), on the world map; the developer's line of the wire's numbers (top right) and in the F8 log.
- **On the public server** by the owner's word: the service has `ONLINE=1` (`deploy/setup.sh`; `serve.js isOnline`),
  the deploy packs `server/` and `node_modules/ws` as they lie on the owner's computer (no npm on the server). For
  strangers: 16 places (`NET.players`; a full room of fighters steps in 0.23 ms), a player who pressed nothing for 5 min
  gives her place up (`NET.idle`), a page that sends more than `NET.rate` messages a second or does not take what is
  sent (`NET.backlog`) is shut out, a step of the room that fails is logged and the room goes on. A start-screen
  button leads to the other game (alone ↔ online).
- **The same evening, the owner playing on the server:** it is online only there (`serve.js onlineOnly`: the page is
  told by `<body data-online>`, no way to the game alone); top left for everyone «Онлайн: N игроков · пинг»; and a
  roll aside, Ctrl with A or D (`ROLL`: 4.5 m across the aim in 0.35 s, unhurt 0.4 s, every 1.5 s; `spells.js`, drawn
  as a turn over her side in `views.js`), his way out of another player's shot. PROTOCOL 2 (the roll's side in the keys).
  Its sound is the dash's for now (a sound of its own: Higgsfield). Asked why no creatures stand before him online:
  each player's game is her own, so its creatures would be hers alone; creatures all players fight are one shared
  world of them on the server, the next big step.
- Not yet: the other classes against players (each must ask a body's words only), what is laid on a creature laid on
  a player (a slowing, a stun, a burn), cars, creatures and pets online, the wallet's name instead of «Игрок N», a
  reconnect without a reload, a limit of messages a second from a page. Then the Fable polish: corrections smoothed
  over a few frames instead of at once, the others' arrows from their own bow, the look of the tags.

## The classes, and the archer (13 Nov, late evening): the owner's wish

The owner asked for five classes (the assassin, the archer, the healer, the summoner, the warlock), about eight
spells each, and chose: the archer first, all of its spells at once (the keys 1 to 4 added), a model of its own.
The design of all five (talked through with the owner; of it the archer, the assassin and the healer are in the code):
- **The assassin**: unseen until she strikes; her blows lay marks (up to 5) that a finisher spends; a step behind
  the foe, a smoke bomb; the mark of death as the last spell.
- **The healer**: a bolt of light on the left button (the owner's wish: one spell that hurts, a plain blow), a quick
  heal and a great one, a heal over time, a shield, a cleansing, a raising, a sanctuary where nobody falls. Alone she
  heals herself and her pet: allies come with online.
- **The summoner**: two pets from some level on (the owner's wish), the main one whole and the second at about 70%
  of its strength; her spells are the main one's (a link that takes a part of her hurt, a swap of places, a
  sacrifice); a third pet for a while as the last spell.
- **The warlock**: curses that hurt by the second, a leech, mana for health; a sleep that any blow ends and a rune
  of stunning under her own feet (both the owner's wish; no fear beside them: three ways to hold a foe are too many).
- **Built: the frame of classes.** `config/classes.js` (the classes: a name and its spells in the order of the keys
  ПКМ, E, R, 1–4), `shared/classes.js` (her class; chosen on a card of the start screen, which is the pause's screen
  too: `client/class-pick.js`; C makes her the next one; never in a fight, which is a creature near her being after
  her or her pet; the record keeps it: an old record is the blade's), `client/input.js` (a key is a place in her class's list),
  `hud.js` (the line of her class's spells), `views.js` (a model for each class).
- **Built: the archer** (`shared/archer.js`, numbers `ARCHER`): the bow on the left button (an arrow along the
  camera's yaw, over the floor: up a hill and down it; a wall or a ledge stops it; ×0.7 of her blade's blow, no
  chain), the eagle's eye (the further it flew the harder, +50% from 28 m), the aimed shot (ПКМ: 1.1 s, ×3), the
  rain (E: five volleys of ×0.6 within 4.5 m of the creature in her aim), the piercing arrow (R: ×3.6 to everybody
  by its way), the trap (1: at her feet, a blow and 3 s stunned; a leader takes the blow only), the leap back (2:
  7 m, unhurt, those by her slow), the quiver (3: fire burns, ice slows, venom makes every blow take 30% more). A
  new thing laid on a creature: `slow` (half its speed). A burn has an owner now (`burnBy`): one lit by her arrow is
  her blow, with no pet to take it for.
- **The agent's decisions** (her model is her own since: «The heroes' models from Higgsfield», below): her model is the old game's archer (`assets/models/archer.glb`: it has bones and clips
  to stand, walk and shoot; no run and no jump of its own: it walks the faster and stands in the air), not one of
  Higgsfield's, which is one piece and could only rock; «sees the unseen» of the eagle's eye is left out (nobody
  is unseen in this game yet); the rain needs no aiming at the ground (it falls on the creature in her aim); the
  dash (Q) is every class's.
- Checked: 13 tests in `tools/archer-test.js`, one more in `save-test.js` and in `page-test.js`; seen by the agent
  in a headless Chrome (`tools/headless/archer-shots.mjs`: her model from the front and walking, an arrow in
  flight, the aimed shot's line, a trap, a rain, the piercing arrow). **Not played by a hand: every number is a
  first guess** (her bow against a pack that runs at her, the eagle's eye's reach, the rain's and the trap's size).
- **Not done**: the other classes (the assassin came the night after: below); her spells' own clips (she holds the bow's pose); the English words of the
  new lines (`client/i18n-en.js` is a copied file).

### The assassin (14 Nov, night): the second class, built whole by an agent while the owner slept

The design's line: «unseen until she strikes; her blows lay marks (up to 5) that a finisher spends; a step behind the
foe, a smoke bomb; the mark of death as the last spell». The kit the agent filled it in with (`shared/assassin.js`,
numbers `ASSASSIN` in `config/classes.js`; × is of her blade's blow, 64):
- **The daggers** (the left button): a stab every 0.36 s, ×0.5, on the nearest creature within 2.6 m and ±1 rad of
  her aim (one creature, not all in the arc: she is the class of one foe), one hand after the other; she moves at
  0.7 of her speed while she stabs. Every stab that lands lays a **mark** on the creature (`Mon.marks`), 5 at most;
  they fade 10 s after the last. **A blow in the back** (within 1.2 rad of straight behind) takes ×1.4.
- **The shadow step** (ПКМ, 20 mana, 6 s): she stands 1 m behind the creature nearest to her aim (16 m, ±0.6 rad, no
  wall between), looking at its back, unhurt for 0.3 s; the blow it was winding up is lost. It does not strike.
- **The finisher** (E, 25, 5 s): spends the marks of the creature in her reach (3 m): ×0.6 and ×0.6 more a mark
  (×3.6 with five). No mark there: nothing is cast, nothing is paid.
- **The smoke bomb** (R, 30, 20 s): a cloud of 5 m for 5 s at her feet. As it bursts, the creatures in it that were
  after her let her go (a leader does not) and she is unseen for 3 s; while it hangs, a creature in it is blind.
- **The stealth** (1, 15, 12 s): unseen for 12 s: a creature that is not after her yet does not notice her (the hook
  is three lines of `monsters.js foeOf`: `hero.unseen`); one that is after her keeps her. Her first blow out of it
  is a sure critical one (×2) and ends it; so does a blow she takes, and the wheel of a car. **The owner's rule
  (14 Nov, morning): she can hide only when no blow has reached her for 5 s** (`ASSASSIN.stealth.calm`, her
  `calm`); refused, nothing is spent and she is told how long to wait (`noCalm`). And the owner confirmed: the smoke
  does not fool a leader.
- **The poison** (2, 20, 16 s): for 8 s every stab that lands poisons: half of what the stab took a second for 4 s
  (the `burn` rule with her as its owner).
- **The mark of death** (3, 50, 30 s; the last spell): on the creature nearest to her aim (14 m): for 6 s every blow
  takes ×1.3 of it (`AIL.soft`; half the time on a leader), and at the end 30% of all it lost in that time, by
  anybody's hand, falls on it once more. One at a time; it is gone with a creature that falls.
- A leader's guard is worn by a stab 0.5, by the finisher and by the end of the mark of death 3.
- **The agent's decisions**: six spells, not seven (a seventh would be a thrown knife: more state and one more
  picture for little; the key 4 is free); the shadow step does not strike (the step and the blow are two choices:
  out of the stealth the step keeps her unseen, and the stab after it is the critical one in the back, ×0.5 × 2 ×
  1.4); the stealth may be cast in a fight only when she has not been struck for 5 s (the owner's rule: see «The stealth»); it shakes nobody off, the
  smoke is what shakes them off; a creature's howl still calls the creatures round to her, unseen or not; the
  mark of death counts what the pet took too; her model (her own since: «The heroes' models from Higgsfield», below) is the old game's `assassin-ninja.glb` (rigged, the same
  five clips as the blade's: she holds one sword, not two daggers; no new model was made); the blade keeps
  `assassin.glb`. Unseen, her model is drawn see-through (`views.js UNSEEN`): its materials are see-through from
  the start, so that hiding builds no shader. The cards of the start screen are a row under her feet now (three
  did not fit beside her), its words over her head.
- **Her numbers against the others'** (a probe on one creature that turns to her, nothing worn, no pet): ten
  seconds of the blade's cuts take about 1170 (1480 with its spells), of the archer's bow 925 (1660), of her
  daggers 864 (1290 with the finisher; 1830 beginning from the stealth with everything). Thirty seconds with
  everything: the blade 4990, the archer 5430, she 4450. **Not played by a hand: every number is a first guess**,
  above all the stealth's 12 s, the smoke's 3 s of hiding and the reach of her daggers against creatures that leap.
- **The picture** (`client/assassin-fx.js`, in the group of what glows; everything made once): a violet crescent
  for each dagger (green while poisoned), little daggers over a creature's head as many as its marks (bigger and
  beating with five), wisps about her and her model see-through while she is unseen, three thin lines from where
  she stood and a burst where she comes at the shadow step, a cloud of smoke over a circle of runes, a burst and
  two slashes at the finisher that grow with the marks spent, a red sign over the marked creature with a ring
  under it and the sign bursting at the end. Five pictures from Higgsfield (`assets/fx/`: `mark-dagger`,
  `death-mark`, `smoke`, `burst-shadow`, `circle-smoke`); a soft dot stands for one that has not come.
- **The sounds**: eight from Higgsfield, brought and in `assets/sound/`: `dagger`, `stealth`, `shadowStep`, `smoke`,
  `finisher`, `poison`, `deathMark`, `deathBlow`; her stab's swing is the blade's `swing`.
- Checked: 16 tests in `tools/assassin-test.js`, one more in `save-test.js`, a part of `page-test.js`; seen by the
  agent in a headless Chrome (`tools/headless/assassin-shots.mjs`). Found there and mended: light added to a bright
  sky is not seen (the marks and the sign have a dark patch behind them and their own colours), a streak of 1.5 m
  by 13 m and a cloud of additive puffs whitened the whole picture (thin lines; smoke laid over, not added).
- **Not done**: clips of her own (she holds the blade's pose for a stab); two daggers in her hands; the smoke is
  thin seen from afar; nobody has heard the sounds (a headless Chrome plays them, nobody listens); the English
  words of the new lines; the three other classes.

### The healer (14 Nov, morning): the third class, built whole by an agent while the owner slept

The design's line: «a bolt of light on the left button (the owner's wish: one spell that hurts, a plain blow), a quick
heal and a great one, a heal over time, a shield, a cleansing, a raising, a sanctuary where nobody falls. Alone she
heals herself and her pet: allies come with online». The kit the agent filled it in with (`shared/healer.js`, numbers
`HEALER` in `config/classes.js`; × is of her blade's blow, 64; a heal is a share of the healed one's whole health and
grows with what makes her spells harder, `spK`):
- **The bolt of light** (the left button): a cast of 0.5 s, the bolt leaves in the middle of it; one every 0.6 s, ×0.7;
  she moves at 0.6 of her speed while she casts. It flies at 55 m/s **at the creature nearest to her within 32 m and
  ±0.4 rad of her aim** (no wall between) and turns as that one moves, so it does not miss («flying at the creature
  in her aim like a lightning», the owner's words); the first creature in its way takes it; nobody in her aim: straight,
  32 m, as far as a wall (so it fells a dummy). It is her one thing that hurts; it has her blade's thirst (`ls`).
- **Whom a heal is for** (`Healer.whom`): of her friends within 30 m (herself; her pet on its feet) the one that has
  lost the greatest share of its health; nobody has lost more than 2%: herself. A friend is a word (`'hero'`, `'pet'`),
  not a body: with online an ally is one more word, and only `body`, `full` and `friends` learn of it.
- **The quick heal** (ПКМ, 20 mana, 4 s): at once, 18% of whom's health. Nobody hurt: nothing is cast, nothing paid.
- **The great heal** (E, 40, 14 s): she gathers light for 1.4 s, at 0.3 of her speed, no bolt meanwhile; then 45% to
  the one who needs it most as it lands and 15% to her other friend. A blow does not break it.
- **The renewal** (R, 25, 10 s): 4% a second for 10 s (40% in all); a new one takes the old one's place on the same friend.
- **The shield** (1, 30, 16 s): for 8 s it takes the blows in its friend's place, up to 30% of that one's health (after
  her armour's share); a blow it takes whole is no blow to her (no flash, the assassin would stay unseen).
- **The cleansing** (2, 25, 12 s): a wave of 8 m round her: every creature in it loses the blow or the trick it was
  winding up and the fury of a howl, and strikes at 0.7 for 5 s (`AIL.weak`). A leader keeps its blow and is weak
  half the time.
- **The raising** (3, 50, 45 s): her fallen pet stands up by her at once with half its health (`Pet.rise`, which its
  own getting up uses too). Nobody lies: nothing is cast.
- **The sanctuary** (4, 60, 60 s; the last spell): a circle of 6 m at her feet for 8 s: a friend who stands in it
  cannot fall (a blow that would fell it leaves it 1 health; told once a friend) and gets 3% a second.
- What she laid does not outlast her fall nor her being the healer. A leader's guard is worn by a bolt 0.7.
- **The agent's decisions, and why**:
  - *A heal chooses whom by itself, the most hurt.* There is no key to choose a friend, and the pet fights where she
    aims: a rule by her aim would give the pet the heal she needs herself. With online the ally in her aim can be
    asked first, in `whom` alone.
  - *The cleansing is a wave on the creatures, not a taking-off from friends.* Nothing lays a thing on her or on her
    pet in this game yet (the creatures' tricks strike and throw, they leave nothing), so a cleansing of friends
    would be a key that does nothing. It takes from the creatures what a howl gave them and the blow they were about
    to land; the place where a friend's ills would be taken off is marked in `healer.js START.purge`.
  - *The raising is the pet's only.* She cannot cast when she lies, and what keeps her from falling is the
    sanctuary. Without a pet the key says so and costs nothing.
  - *The bolt turns in flight but is no sure hit by a rule*: it is a point that flies, as an arrow is, and whoever
    stands in its way takes it; it ends at a wall and at land that rises.
  - *Seven spells, every key taken*: the design named seven.
- **Her numbers against the others'** (the same probe as the assassin's: one creature that comes back to her, nothing
  worn, no pet): ten seconds of her bolts take 762 (the blade's cuts 1174, the archer's bow 913, the daggers 864: she
  has no other blow, the others have their spells on top); thirty seconds 2240 (3693, 2699, 2624). Standing against
  one creature that strikes, healing as her spells come ready: an orc, a nightmare and a naga do not fell her in a
  minute (the blade that only cuts falls at 47, 24 and 18 s); a cerberus fells her at 41 s (the blade at 9).
  **Not played by a hand: every number is a first guess**, above all how much mana a heal is worth (seven a second
  bring about 40 health a second: one creature of the first three tiers cannot fell her at all), the bolt's reach and
  aim, the shield's size, the sanctuary's 8 s.
- **The picture** (`client/healer-fx.js`; everything made once): the bolt is a **lightning from her sceptre's head**
  (read from her model, `heroView.held`) **to where it flies**, six pieces of the lightning's picture through points
  thrown off the straight way and thrown anew 22 times a second, with a glowing head; as it lands the lightning
  stands a moment between the sceptre and the struck, with a burst. A heal: a pillar of light, motes that rise, and
  the number it gave over the healed (`+90`, green: `fight-fx.js number`); the great one: a circle of leaves that
  grows under her and light that gathers at the sceptre, then a taller pillar and wings; a renewal: the circle
  under the friend and motes; a shield: a golden bubble that swells at a blow and bursts into shards; the cleansing:
  a ring that runs out; the raising and a friend kept by the sanctuary: wings; the sanctuary: a seal of runes on the
  ground with motes rising from it. Eight pictures from Higgsfield (`assets/fx/`: `bolt-light`, `burst-light`,
  `pillar`, `wings`, `ward`, `wave-light`, `circle-heal`, `circle-haven`; 1.7 MB, `.png` drawn over the world).
- **Found in the headless pictures and mended**: from behind her a straight lightning is a dot (hence the zigzag in
  space, from the sceptre); a white pillar, burst and wings with their own glow were one white blot that hid her
  (big solid pictures are painted gold or green and half seen through: `LOOK.solid`); the seal of 12 m and the wave
  of 16 m among the things that glow whitened the whole screen (they lie in the scene now, as painted); an event's
  word named `n` wrote over the event's number, so the page never saw the cleansing (`foes` now; a line in `CLAUDE.md`).
- **The sounds**: eleven from Higgsfield, in `assets/sound/`: `bolt`, `boltHit`, `heal`, `graceCast`, `grace`, `renew`,
  `ward`, `wardBreak`, `purge`, `raise`, `haven`. 32 takes were made; the silent ones (both first `boltHit`, three of
  five `ward`) were made again; each was chosen by its loudness and by how soon it begins (`ffmpeg volumedetect`,
  `silencedetect`), not by ear. The takes are in `tools/hf/raw/sound/healer/`.
- **Her model** was made the night before (`assets/models/hero/healer.glb`: white and gold, a sceptre with a sun);
  it is wired now (`views.js HERO_MODELS`). Her blow's clip lands at 0.5 of the cast, as `tools/hf/heroes.py` cut it,
  so nothing was built again. Gathering the great heal she lifts her sceptre by the same clip.
- **Tests changed, and why**: `archer-test.js` and `assassin-test.js` pressed C a fixed number of times to come back
  to the blade: they go through `CLASS_KEYS` now (one more class is in the turn); `page-test.js` counted three cards
  and passed from the assassin to the blade (now to the healer, and from her to the blade), and looked for the
  blade's burst after the swing was over: a fifth of a second that the new frames before it shifted by one (it is
  looked for while the swing goes on).
- Checked: 17 tests in `tools/healer-test.js`, a part of `page-test.js`, one more check in `save-test.js`; seen by the
  agent in a headless Chrome (`tools/headless/healer-shots.mjs`: 28 pictures, from behind, from her side and on sand;
  `hero-shots.mjs healer`: her model standing from three sides, walking, running, in the air, casting; no error of
  the page); what a first cast gives the video card, counted by `blow-gl.mjs <high|low> healer`: no shader built and
  no picture sent by any of her eight (the raising: four small buffers, 4 KB, which seem to be the pet's own as it
  stands up). The first count found the three circles' pictures sent at their first cast: a picture put into its
  group after the group was freed from culling was culled in the frames of the heat (mended; `page-test.js` looks
  for a part of her picture that can be culled).
- **Spent**: 28.2 of the 60 credits given (1193.8 → 1165.6): 8 pictures, 32 takes of sounds.
- **Not done**: clips of her own for a spell (a heal cast at once moves no limb of hers); a choice of whom by a key
  or by her aim; nothing to cleanse off a friend; the raising of herself; the sounds were not heard by anybody; on
  bright sand a heal is still a pale blot for a third of a second and the leaves' circle is not seen on the runway's
  white marks; from behind her the bolt is a short bright flicker between her sceptre and the creature (a lightning
  only from the side: the way of looking along it); the raised pet stands up behind her, between her and the camera,
  so its wings fill the screen for a second; the English words of the new lines; the summoner and the warlock.

### The heroes' models from Higgsfield (14 Nov, night): the owner's order, «всех героев и всё вообще делать с Higgsfield»

Each class has a model of its own now, made with Higgsfield, on bones, with the five clips her view plays (idle,
walk, run, jump, attack) and her weapon in her hand: the blade (a samurai in red armour, a golden katana), the
archer (a green hood, a quiver, a bow), the assassin (black and violet, a half-mask, two daggers); and three that
wait for their classes: the healer (white and gold, a sceptre with a sun), the summoner (teal and orange, antlers,
empty hands), the warlock (black, a crown of horns, a staff with a green crystal). `assets/models/hero/<class>.glb`,
about 1 MB each; the three classes of the game wear theirs (`client/views.js HERO_MODELS`).
- **What was wrong with the old ones** (looked at in a headless Chrome before anything was made: `tools/hf/sheets/
  heroes-before-after.jpg`): the blade's was a clean, bright samurai but a doll: plain colours, a mask for a face,
  legs as two sticks set side by side, stiff clips; the archer's was a townswoman in a green jumper with a bow, no
  run and no jump of her own (she walked the faster and stood in the air); the assassin wore the blade's skeleton
  with a katana, not daggers. The new ones are better in all three: a face, armour and cloth that are painted, a
  body that turns with its blow, a run and a jump for each, the right weapon. Where the old blade is still ahead:
  its flat bright look is the world's own, the new one is painted (lightened to match, `heroes.py LIGHT`).
  The old files stay in `assets/models/`: one line of `HERO_MODELS` brings one back.
- **How a hero is made** (the recipe is in `CLAUDE.md`): a picture (`nano_banana_pro`, 2 credits: the whole figure
  from the front, A-pose, on white; drawn from the blade's picture as its style, so that the six are one family) →
  a body (`meshy_v7_image_to_3d`, 8000 triangles, a picture on it, `pose_mode: 'a-pose'`, 38 credits) → bones and
  a clip (`meshy_rigging` on the body's address, 8 credits a clip) → a weapon: its own picture, lifted by
  `sam_3_3d` (1 credit) → `tools/hf/heroes.py` (Blender's module) joins it all into one file → `tools/hf/
  hero-sheet.py` draws the sheet (`tools/hf/sheets/heroes.jpg`) → `tools/headless/hero-shots.mjs` shows her in the
  game.
- **The agent's decisions, and why**:
  - *Not `model_type: 'lowpoly'`*: Higgsfield fails every such call tonight (five tries, none charged). The
    standard kind at 8000 triangles from a low-poly picture gives the same look.
  - *The weapon is a thing of its own, put into her fist by the script.* `pose_mode: 'a-pose'` gives a body the
    bones fit well, but it takes away what she holds (the blade came without her katana). A weapon bound whole to
    the hand's bone does not bend, and one model of it serves both hands (the daggers). The bow's string is too
    thin to be lifted from a picture: the script draws it, two thin strips from tip to tip.
  - *Four clips are the blade's, carried over to the others* (idle, walk, run, jump; 32 credits once, not 160):
    every body is rigged apart, even two calls on one body differ, so a clip is carried bone by bone as «how far
    the bone is turned from its rest, in the world», not as the file's numbers. Each class has its own blow: the
    blade a slash (Meshy's `Right_Hand_Sword_Slash`), the archer a shot (`Archery_Shot`: Meshy's archer shoots to
    her left, the clip is turned so that the arrow leaves along her yaw), the assassin a thrust (`Thrust_Slash`,
    her feet pinned: its lunge is not a step of the Sim's), the three casters a cast each.
  - *A blow is cut out of its clip so that it lands where the Sim lands it*: the page sets the clip by how far the
    Sim is into her swing (`SLASH.at`, `ARCHER.shot.at`, `ASSASSIN.stab.at`), so `heroes.py HEROES` names the
    clip's beginning, its hit and its end. A class that changes its `at` changes its line there.
  - *The idle is Meshy's `Idle_02`*, not its first `Idle`: that one looks about and over her shoulder all the
    time, her hips turned up to 80° from where the camera looks. The jump is the airborne part of `Regular_Jump`
    with her hips pinned (the Sim lifts her). The walk is `Casual_Walk` made 1.7 times quicker: `HERO.walk` is
    5.5 m/s, a brisk pace.
  - *Her size*: her shoulders at 0.8 of `HERO.h`, so the top of her head is about 1.8 m and horns, a hood's peak
    and antlers stand over it (1.83 to 1.98 m to the top): by the mesh's own top a horned class would be smaller
    than a bare-headed one.
  - *Every clip sets every bone*: the exporter leaves out a bone that stands still through a clip, and in the
    page such a bone goes back to its rest, whatever the clip held it at (`tools/looks-test.js` checks it).
  - *Every class's model is drawn in the first three frames, under her feet* (`views.js WARM`): a hero is a
    megabyte with a picture now, and `first-sight.js` does not find a skinned or a hidden thing, so the model of a
    class she had not worn yet went to the video card in the frame she changed to it (counted in a headless
    Chrome: 2 shapes, 3 pictures and, for the assassin, 2 shaders in that frame; now none: all go up as the game
    begins).
  - *`tools/lib/page.js` tells the page that a picture has come* (it is not read): three.js's loader waits for a
    model's own picture, and `page-test.js` would hang on a hero. The detailed creatures are built there too now.
- **Checked**: `tools/looks-test.js` (the six files: bones, the five clips, every bone in every clip, triangles,
  size, feet on 0, the height), `tools/page-test.js` (every class of `CLASSES` wears a model of its own, read by
  the page's loader, with bones and the five clips); seen by the agent in Blender (the sheet: all six, at rest
  from three sides and eleven moments of the clips) and in a headless Chrome (`hero-shots.mjs`: the three classes
  standing from three sides, walking, running, in the air, striking; the assassin see-through when unseen; the
  start screen's cards): no limb fused, no rig twisted, no error of the page.
- **Spent**: 362 of the 500 credits given (1584 → 1222): 16 pictures, 6 bodies, 12 clips of which 2 are spare
  (the first idle and a fighting stance, in `tools/hf/raw/model/hero/`), 6 lifts of weapons (one of a bow drawn
  wrong). A hero more costs about 50: a picture, a body, one clip of its own.
- **Traps met** (in the recipe now): `sam_3_3d` finds a thing by a word it knows («sword» found the staff that
  «staff», «stick» and «wand» did not; a failed call costs nothing); a picture's sword that crosses her skirt
  would be fused to it (hence the weapons apart); a script named `inspect.py` beside Blender's module breaks its
  start (Python takes it for its own `inspect`).
- **Not played by a hand: every number is a first guess**: where a blow is cut, how fast she walks, how her fist
  holds a thing (the katana's lean, the bow's size), how light her picture is.
- **Not done**: a clip of her own for a spell (a spell holds the pose of her blow, as before), for her fall (she
  lies on her back in her idle), for the dash; the assassin stabs with her right hand only (the Sim changes
  hands); she slides while she strikes on the move (the whole body plays the blow: no layers of clips); a hero is
  1 MB where the old was 0.3 (the picture is a quarter of it, the rest is Meshy's mesh cut along every seam of
  its picture); the three waiting classes are not wired and their casts were chosen by their names, not seen
  moving before they were bought. Not seen on the owner's video card.

### The blade and the archer, checked and finished with Higgsfield (14 Nov, night): the owner's «чекни ассасина и лучницу и доделай, переделай с Higgsfield, если надо»

Every blow and spell of the two heroes was looked at in a headless Chrome, one picture each (`tools/headless/
blow-shots.mjs`; the pictures before and after: `backups/night/polish/pictures/`), judged as the owner would, and what
was a plain shape was drawn anew with pictures from Higgsfield. Their sounds were measured (nobody can listen here).
- **The verdicts, before** (plain: a shape of one colour; magic: something painted, with light of its own):
  - *The blade's three cuts*: plain, and in the wrong place: a flat yellow crescent 3 m before her, swept from her
    left to her right, while the new model's katana goes from her right to her left 1 to 1.6 m from her.
  - *A blow that lands, the lunge, the phantom rush, the dash*: plain: square sparks (points with no picture) and
    nothing else; the lunge near the camera was one white blot.
  - *The storm*: plain: the same crescent going round her.
  - *The archer's arrow (any element, the aimed one, the piercing one)*: plain: a glowing bar with a ball, in another
    colour for each element; as it left the bow its tail stood 2 m out of her back.
  - *The aimed shot*: half magic: the star at her bow is Higgsfield's, the line of her aim was hardly seen.
  - *The rain*: half: the circle is Higgsfield's, the arrows a white blur of bars. *The leap back*: plain (sparks).
  - *The trap, its snap, an arrow's hit, the quiver's turn*: magic already; left as they were.
- **Built: the blade's picture** (`client/blade-fx.js`, new; the old crescent is gone from `fight-fx.js`):
  the katana leaves a **ribbon of light exactly where it goes**: the page reads the hand's bone of her model every
  frame (`client/hero-grip.js` finds what a model holds; `views.js held()`), so the ribbon follows whatever clip
  her model plays: an arc in a cut, a ring round her in the storm, a streak behind her in the lunge. A cut lets a
  **wave** go (the picture of a slash, laid across the blow's own arc and flying out to its reach: 3.4 m, the heavy
  one 4.25 m and of ember, with a burst at her blade); the storm turns a **whirl** (a picture) with sparks flung
  off; the lunge, the dash and the phantom rush leave a **streak** and **after-images** (her own model once more, of
  one pale colour, standing as she stood); a blow of a rush draws a **slash of light** across the struck; every blow
  of hers throws a painted **burst**. All sparks are round and soft now (`fight-fx.js`).
- **Built: the archer's picture** (`client/archer-fx.js`): an arrow is the **picture of an arrow of its element**
  (fire, ice, venom), turned to the camera, with a glowing head; it **grows out of her bow** and is never drawn
  behind her; the piercing arrow is a **lance** and leaves a beam along its whole way; the rain's arrows are
  pictures of arrows of gold; the **light of the aimed shot and the flash of a shot are at the hand that holds her
  bow** (read from her model, as the katana is), the ray of her aim begins there and is seen now; her leap back
  and her dash leave a streak of wind; a blow of hers throws the painted burst.
- **Ten pictures made** (`nano_banana_pro`, 2 credits each): `slash`, `whirl` (made twice: the first came on white),
  `streak`, `impact`, `arrow-fire`, `arrow-ice`, `arrow-venom`, `arrow-rain`, `lance`. All were looked at before
  they were used.
- **The agent's decisions, and why**:
  - *The ribbon follows the model's bone, the wave is laid by the Sim's numbers.* The katana is a metre long and
    the blow reaches 3.4 m: a trail at the katana alone would lie about the blow's reach, a crescent at the reach
    alone (the old one) had nothing to do with the katana. So both: the ribbon is the katana's, the wave is the blow's.
  - *One clip, one way.* The model has one clip of a blow, so all three cuts of a chain go from her right to her
    left; the picture no longer pretends the second goes the other way. The heavy one differs by its size, its
    colour and its burst.
  - *The new pictures are drawn over the world, not added to it* (`fx-parts.js over()`), as `.png` whose black is
    see-through (`tools/hf/light-pic.py`): added light is lost on bright sand and on the sky, and by the green of a
    picture alone (three.js's `alphaMap`) a red flame was all but unseen. They cost 1.1 MB together (the JPEGs
    would be 0.3). The old pictures (the circles, the star) stay `.jpg`, added: they were fine.
  - *An arrow is a quarter as wide as it is long, drawn a little taller*: it is mostly seen from behind her, flying
    away, where any arrow is all but a line; its head and its sparks are what is seen there.
  - *She is not drawn half-way through a jump of the Sim* (`game.js LEAPT`): a step that moves her more than 2 m
    (the phantom rush, the assassin's shadow step) used to be blended as a walk, one frame in mid-air.
  - *What is hidden is given to the video card as the game begins* (`fx-parts.js HEAT`): the two modules' things are
    drawn for three frames far under the world, at the start and whenever a picture has come; the sparks' clouds
    are drawn empty for three frames; one bar of health is drawn from the start (`monster-views.js`: a bar was
    first seen, and its shader built, at her first blow that landed). Counted in a headless Chrome
    (`tools/headless/blow-gl.mjs`, on `low` and on `high`): every blow and spell of the two builds no shader and
    sends no picture; before, her first blow that landed built two shaders.
- **The sounds** (`client/sound.js`). Measured, of the two heroes' 22: five were recordings of nothing but a hiss
  (`swing`, `heavy`, `crit`, `bow`, `trapSet`: their loudest 26 to 52 dB under full), `quiver` was silence with a
  blip at its end, and nine began late (`cut` 0.2 s, `dash` 0.23, `arrowHit` 0.4, `lunge` 0.47, `hurt` 0.5,
  `trapSnap` 0.54, `aimed` 0.74, `click` 0.78: a blow heard half a second late is another blow's).
  - *Every recording is measured once, when it has come* (`fit`): it is played from where its sound begins and as
    loud at its loudest as the others (never more than 12 times louder: a hiss stays a hiss); some are quieter by
    their kind (`LOUD`) and a few are cut short (`LONG`: a leap of a quarter of a second had a second of wind).
    This mends the late and the quiet ones of every system, and those that come later.
  - *Made again* (`mirelo_text_to_audio`, 0.25 credits a take; one take in three is silence, so several were made
    and the best taken by its shape: `backups/night/polish/pictures/sounds-before-and-first-takes.png`): `swing`,
    `cut`, `heavy`, `crit`, `bow`, `aimed`, `pierce`, `trapSet`, `leap`. *New*: `swingHeavy` (the third cut of a
    chain), `jump` (her jump and the one in the air), `quiverFire`, `quiverIce`, `quiverVenom` (the quiver's new
    element; the old `quiver.mp3` is in `_to_delete/`). The old files: `backups/night/polish/sound-old/`.
- **Checked**: one more test in `tools/page-test.js` (the ribbon's newest piece is within half a metre of her
  katana's tip in every frame of a cut; the wave where she stands; the whirl; the streak and the after-image of a
  lunge; the after-images and slashes of the phantom rush; the arrow's picture never behind her; the light of the
  aimed shot at her bow's hand; the lance and its beam; `swingHeavy`, `jump`, `quiverIce` asked for; `fit` on made
  recordings); its checks of the blade's trail now look at `bladeFx.trail` (the trail changed its module, not its
  rule). Seen by the agent in a headless Chrome: 41 pictures after (`after-blade-1/2.jpg`, `after-archer-1/2.jpg`,
  `after-sand.jpg`), no error of the page.
- **Spent**: 28.4 of the 100 credits given (1222.2 → 1193.8): 10 pictures, 33 takes of sounds.
- **Not played by a hand: every number is a first guess**: how long the ribbon and the wave are seen, how bright
  the whirl is, how big the bursts are, how loud each sound is among the others. **Not heard by anybody**: the
  sounds were chosen by their loudness and their shape in time, not by ear; one that sounds wrong for its action
  is made again for a quarter of a credit.
- **Not done, or weak still**: from behind, the lunge into a creature near the camera is still a white flash for
  its fifth of a second, and the rain seen from its side is a pillar of light (the glow of many bright things
  together); the three cuts look alike but for the third; the blade has no picture of its own for a critical blow;
  other systems' recordings that are nothing but a hiss are not made again (`card`, `item`, `tameFail`: measured,
  under −38 dB); the assassin was not touched (its own task, the night before). The white `whirl.png` is still in
  `tools/hf/raw/fx/` (moved away it would be fetched again): `whirl-2.png` is the one used.

### A quicker fight (14 Nov, night): the owner wanted her faster, her jump higher, the creatures faster and with tricks

The owner chose: +30 % of her speed, a jump of 2 m and one more in the air, a trick for every kind.
- **Built: her** (`config/core.js`): she walks 5.5 and runs 10 m/s (were 4.2 and 7.5); her jump rises 2 m (was 1)
  and in the air she jumps once more (`JUMP.again`, `hero.again`). The pet keeps up at 10.8.
- **Built: her second jump is a somersault** (the owner, 14 Nov: «так будет эффектнее»): the picture's own
  (`client/views.js FLIP`: one turn forward in 0.5 s about her middle, begun when the Sim takes her jump in the air
  away, over as she lands). The Sim knows nothing of it. Her body turns stretched out: a tuck wants a clip.
- **Built: the creatures** are a quarter faster, every kind (`SPECIES speed`); she still outruns them all.
- **Built: the tricks** (`shared/feats.js`, numbers `FEATS`, one a kind in `SPECIES feat`): a leap at where she
  stood (skeleton, salamander, predator, cerberus), a charge along a line (orc, red wisp, unicorn, dragon), a slam
  of the ground round it (yeti, kraken, naga, angel), a blink to her back (blue wisp, nightmare, djinn), a howl
  that calls the creatures round and makes them quicker (wolf, centaur, death tyrant). Each is wound up 0.45 to
  0.9 s and drawn where it will fall (`monster-views.js warnOf`: a red circle, a red lane, a flicker, a yellow
  ring); a leap's landing and a slam miss her in the air; a charge and a slam throw her. No luck is taken.
- **Made, and brought since**: six sounds of the tricks (`featLeap`, `featCharge`, `featSlam`, `featBlink`,
  `featHowl`, `featWarn`), in `assets/sound/`.
- Checked: 8 tests in `tools/feats-test.js`, one more in `sim-test.js` (the second jump) and in `page-test.js`;
  seen by the agent in a headless Chrome (the circle, the lane, the ring). **Not played by a hand: every number is
  a first guess**, above all how often the tricks come (`cd`) and how hard they hit against her 500 health.
- Not done: a leader of an invasion uses its kind's trick as any other (not tuned for its size); the pet has none.

### The look and the sound of magic (13 Nov, night): the owner found the effects weak and raw

The owner chose all four: particles and trails in code, pictures from Higgsfield, a glow of the picture, sounds
from Higgsfield.
- **Built: sparks, trails, flashes** (`client/archer-fx.js`, rewritten): an arrow leaves a trail of sparks of its
  element's colour, a blow throws sparks and a flash, the aimed shot gathers light at her bow, a leap throws wind,
  a rain's volleys fall as streaks; the trap and the rain have a magic circle.
- **Built: the glow** (`client/glow.js`, three.js's `UnrealBloomPass` from `vendor/addons/`). The first try put
  the whole picture through a buffer (`EffectComposer`) and **the camera hung at every turn again**: a buffer wants
  other shaders than the screen, so none of the ones built ahead fitted. Now the world is drawn straight to the
  screen as before, and only what glows (`glow.root`: the archer's things and the look of a blow) is drawn once
  more into a buffer of half the size, blurred and added over. It glows through walls; off on the lowest graphics.
- **Built: the sounds of the fight** (`client/sound.js`; N: off and on, M since 14 Nov is the map): 21 of the sounds brought before are
  heard now (the blade's swing and blows, a critical blow, the three spells, the dash, her hurt and her fall, a
  creature's fall, a card, a thing, taming, the pet's level, an invasion, a leader's guard broken, a car's door,
  the stars). The Sim plays nothing: the page reads its events, the blows' notes and her state.
- **Made, and brought since** (they are in `assets/sound/` and `assets/fx/`; several sounds were made again: «The blade and the archer, checked», above): ten sounds of the archer
  (`bow`, `arrowHit`, `aim`, `aimed`, `rain`, `trapSnap`, `trapSet`, `pierce`, `quiver`, `leap`) and three
  pictures (`fx/circle-trap`, `fx/circle-rain`, `fx/flare`).
- **Not done**: music, the cars' sounds (the engine, a skid, a crash, the siren need sounds that last and a note
  of a crash from the Sim), a creature's growl and blow. Not heard by the agent: a headless Chrome loads and plays
  the sounds, nobody listens. The glow's cost on the owner's video card is not measured.

## The developer's mode, and the archer alone for the players (14 Nov, afternoon): the owner's wish

The owner: «чернокнижника и вообще всех героев, кроме лучника, пока удали из игры, но оставь в коде и для разработчика»,
and «режим разработчика по кошельку, копию того, что в GTA MID, на тот же кошелёк».
- **Built: the door** (`dev-gate.js`, wired in `serve.js`), GTA MID's own way (its `server/gate.js`, `common/chain.js`,
  cut down): `/auth/nonce` gives a text with a code, Phantom signs it (`signMessage`: no transaction), `/auth/verify`
  checks the Ed25519 signature (node's crypto) and keeps a session (in memory: a restart ends it), `/auth/adm` says
  whether the session's wallet is `ADMIN_WALLET`. 30 requests a minute from a visitor, 2 KB a request. The address
  never leaves the server. On the developer's own computer she is the developer with no wallet, as before.
- **Deploy** (prepared, not run): `deploy.ps1` reads the `ADMIN_WALLET` line of `..\GTAMID\deploy\gtamid.env` (the
  same wallet as GTA MID's) and sends it; `setup.sh` keeps it in `/etc/gtamidfable/admin.env`, root's alone, and the
  service reads it (`EnvironmentFile`). `dev-gate.js` is packed. Nothing of it is printed.
- **Built: the classes open to players** (`OPEN` in `config/classes.js`: the archer). `shared/classes.js`
  `openClasses`, `classesOf`: a closed class is refused (`noClass`), C goes round the open ones; the page opens them
  all to the developer (`client/dev.js`). The start screen: closed classes are dim cards «Скоро», their lines of the
  keys' help are hidden; the button «Я разработчик (Phantom)» in its corner.
- Checked: `tools/serve-test.js` (a real Ed25519 wallet signs: the developer's let in, another not; a forged
  signature, a code used twice, another wallet's code refused; the address in no answer; 429), `deploy-test.js`,
  `archer-test.js` (open classes), `page-test.js` (a player's cards, the developer's); headless start screen as a
  player (PUBLIC=1) and as the developer. **Not checked**: Phantom itself (no wallet in a headless browser), the
  deploy script on Windows (no PowerShell here).

## One system of trees, and every tree tall (14 Nov, afternoon): the owner's wish

The owner: every tree of the map must be big, of several kinds, never her own height; and new maps (Warsaw, Paris)
must not cost the work again. Built by an agent (stopped by a server restart before its report; this section is
the orchestrator's, from the agent's notes in `backups/night/trees/NOTES.md` and its own checks).
- **Built**: `shared/trees.js` (`TREES` in `config/core.js`; `map.js` calls `growTrees`): every tree of the map's
  plants, of the cities (`W.urb`), the dead trees and the forest's is one kind of data, asked by cells; the trees
  are taken out of the copied drawers' data, no copied file is edited. `client/trees.js` (`TreesView`) and
  `client/tree-shapes.js` draw them all (moved out of `client/forest.js`, which keeps the leaves and the air).
  Kinds: oak, pine, birch, palm, dead, and the forest's gold. Crowns from Higgsfield (`assets/tex/tree-crown-*.png`).
- Known: a tree inside a wall or by a deck is not taken (it stays short or is not drawn); the real cities past the
  edge (Minsk, Warsaw) are not in the system yet.
- Checked: `tools/trees-test.js` (10 tests), lint 0, typecheck 0, `test:fast` 247 ok; `world-same-test` in it.
  Headless (`tools/headless/tree-probe.mjs`), still frames, before → after: fields 174 → 237 draw calls, 0.81 → 0.77 M
  triangles; a city street 179 → 221, 0.89 → 0.81 M; the coast 179 → 228, 0.45 → 0.35 M; the forest 123 → 121. No
  shader built in any. Not measured again while turning; not run on a real video card.
- A new map's trees: CLAUDE.md «Add trees to a map».

## The map of the world (14 Nov, noon): the owner's wish, «нажать M, чтобы увидеть карту»

- **Built**: `client/world-map.js`. M opens and shuts it (`input.map`, as Tab is the bag); the sound's key moved
  from M to N. The world (13.8 km) is painted once into a picture of 4096 px (3.4 m a pixel): the lands' tint by
  `W.biomeAt` (a sample each 27 m, smoothed), ponds and rivers, the cities' grounds and houses (`W.urb`), the 4660
  roads (14 m wide or more: yellow). It is painted while the game stands (the start screen, the pause): about a
  quarter of a second in a headless Chrome, felt nowhere; opened, a frame of it costs about 5 ms there.
- Marks (`marksOf(sim)`, read from the Sim): her arrow by her yaw, the car she drove last, the packs that stand by
  their tier's colour (the things' colours; not the show by the runway), an invasion's leader (a pulsing ring) and
  its creatures, her pet and the place it was sent to, the police after her. Names of the cities and, nearer, of
  the villages. The wheel: five scales, 600 m to 15 km across the screen.
- Checked: `tools/page-test.js` (open, shut on the pause, she in the middle, the marks as the Sim has them, the
  wheel); looked at in a headless Chrome at the airfield, in the city, in the forest and the whole world.
- Not done: a minimap in a corner; no names of the lands; the lands' borders are stepped when near.

## The forest (14 Nov, night): the owner's video, built by an agent while the owner slept

The owner showed a video of a hand-painted autumn forest: «можно ли сделать лес таким же? чтобы деревья прям до
неба будто и ты едешь прям по лесу, по дороге, тропинке». His decisions that night: a real dense forest (its trees
are obstacles), this game's own layer over the map, the forest land no longer GTA MID's. What was there: a pine of
7.6 m every 15 m. **No copied file was touched.**

The design, the smallest that does it:
- **The Sim: `shared/forest.js`**, called once by `buildMap` after the map and its decor. Trees stand about the
  points of a 5 m grid of the whole world, each moved up to 1.6 m (so two trunks are never nearer than she is wide:
  she always passes, a car does not), 20 to 31 m tall. A point's numbers come from the point itself (its own seeded
  stream), so a cell of 64 m is made when asked for, in any order, the same. About 140 trees a cell, 514 000 in the
  13.7 km² of forest land.
- **No line at the edge.** `W.forest.depth(x, z)` is 0 at the edge of the forest land and 1 some 75 to 250 m in (from
  the land's own soft share, `W.biomeW`). The trees thin out by it (12% of the grid's points at the edge, 92% deep),
  and the page's haze, light, falling leaves and sound thicken by the same number.
- **A road stays a road**: no trunk within 3 m of a road's edge (`W.roadClear`), none in a village, an arena, a
  camp, a lot by the road (`W.noVeg`), a river, on a cliff, round a car of the map, or within 1.6 m of anything
  solid.
- **Collisions**: `W.col`'s source of plants is replaced by one that answers with the map's own boxes and the
  trunks, kept in squares of 16 m (the map's own are 64 m: a look through 600 boxes for every circle of every car
  was too many). A trunk is `small` with no top: a wall as high as the sky to her and to a car, **nothing to a
  creature or the pet** (they go through every trunk and post already, `monsters.js outOfWalls`: with trunks as
  walls a crowd wedges itself for good; five times as many trunks would make it worse), and nothing to an arrow, a
  spell or the camera.
- **The map's own short trees under the tall ones become bushes** (`W.vegCell` is wrapped: the same place, kind
  `shrub`, no trunk), all of them from half the depth on, fewer towards the edge. Why: a green cone among golden
  trunks is another forest; the copied `terrain.js` draws whatever `W.vegCell` gives. Rocks stay.
- **The page: `client/forest.js`** (the trees) and `client/forest-air.js` (the mood). Blocks of 128 m round the camera. Near (a block any point of which is within 90 m, times the
  graphics setting): three instanced things a block: trunks (bark, two bare branches), crowns (three cut-out clusters of
  leaves a tree, 15 m up and higher: over the camera's usual look), fallen leaves laid on the ground as it tilts.
  Further, as far as the map's plants are drawn: one thing a block, a stem and a blob a tree. Past the haze:
  nothing. Never a mesh a tree. A block is built in steps within 2.5 ms a frame; every material is drawn from the
  first frame (tiny seeds under the camera) so no shader is built on the way into the forest.
- **The mood**, blended by the depth where she is: the fog from 230..880 m to 4..170 m and golden, the sun and the
  sky's light warmer, the sky's horizon the haze's colour; 220 leaves falling round the camera; shafts of light
  between the trunks; the forest's air (a 15 s loop that fades into itself) and a bird now and then
  (`sound.js air()`). `game.js` keeps the open land's haze in a number of its own, so the two do not fight.
- **Light on the ground in patches**: whole, the crowns roof the forest and everything under them is shade. In
  the sun's shadow a crown's picture is drawn 1.8 times smaller, a trunk twice as wide (a thin shadow is blurred
  away by the shadows' soft edge). Both by a changed depth shader (`shadowOf`).
- **Pictures and sounds from Higgsfield** (15.75 credits of 120): bark, a cluster of golden leaves, a patch of fallen
  leaves (`assets/tex/forest-*`; the two on black are cut out by `tools/hf/cutout.py`), `forestAir`, two birds, a
  woodpecker. A first, orange pair of leaf pictures was made again in gold: nearer to the video.

Measured (headless Chrome, High, standing in the car in the middle of the forest road, `tools/headless/forest-probe.mjs`):

| | draw calls a frame | triangles a frame | while the camera turns twice round |
|---|---|---|---|
| before | 139 still, 165 avg and 264 at most turning | 0.49 M still, 0.72 M avg and 1.06 M at most turning | 0 shaders built; 220 buffers, 206 KB, 142 KB in the biggest frame |
| after | 138 still, 177 avg and 249 at most turning | 0.92 M still, 1.03 M avg and 1.37 M at most turning | 0 shaders built; 139 buffers, 208 KB, 190 KB in the biggest frame |

The draw calls did not grow (the near haze hides what stood behind it, and a block is one to three calls). The
triangles nearly doubled standing still: some 3 800 whole trees round the camera at 50 triangles each, drawn twice
(the picture and the sun's shadow), and 5 500 plain ones at 14. Turning the camera builds no shader and sends no
heap: the biggest frame is under `first-sight.js`'s 256 KB. If the forest is heavy on the owner's video card, the
knobs are `WOOD.near` (how near trees are whole), `WOOD.crown.at` (clusters a tree) and `WOOD.far.share`.
Tests: `tools/forest-test.js` (9: the road N driven its whole 1.3 km both ways by a driver of the street, nearest
bark 4.8 m from the car's body; off the road a car hits a trunk in 3 s and stands 63 m in; she walks 200 m between
the trunks in 39 s; a creature goes through a trunk, she does not; the same forest in any order; out of the forest
the map's walls are its own), a part of `tools/page-test.js` (what is drawn is the Sim's own trees, all of them
near her). `tools/world-same-test.js` is unchanged and passes: it builds the copied world alone.

Seen by the agent in a headless Chrome (the pictures, beside the video's frame: `backups/night/forest/shots/`); the
sounds were measured (their length and loudness), nobody has listened to them.

Not done, or not known:
- **Not played by a hand: every number is a first guess** (the grid's step, the haze's 170 m, the crowns' height,
  how much sun comes through). The haze may be too near for driving fast: `AIR.mood.far` in `client/forest-air.js`.
- The video's brush-stroke rendering is its engine's own and was not copied; long evening shadows are not there
  either: the game's clock stands at noon, the sun is high.
- The ground itself is still the map's dark green where no leaves lie (its colour is in the copied `terrain.js`),
  and so is the strip of 3 m between a road and the first leaves.
- At the forest's edge, where the haze is thin, the change from whole trees to plain ones (90 to 270 m away, by where the blocks lie) can be seen,
  and the fallen leaves end there.
- The taiga, the hills and the other lands are as they were. No paths of their own in the forest: she walks
  between any two trunks.
- Walking straight into the middle of a trunk's side stops her dead, as at every wall (the map's boxes are
  squares); she slides off its corners.

## The trees (14 Nov, day): one system for every map, and every tree tall, built by an agent

The owner: «лес получился супер, надо бы заменить все деревья на карте большими деревьями такими... Они не могут
быть роста с персонажа», and: will every new map (Warsaw, Paris) cost as much again? The answer built: ONE system.

- **The Sim: `shared/trees.js`**, called by `buildMap` after the forest. `W.trees.cell(ix, iz).trees` is every tree
  of a 64 m cell as plain data `{x, z, r, h, k, kind, c, y?}`, the same from the same seed in any order. Sources: the
  forest (`kind: 'gold'`, its own generator and sizes), the map's own plants (oak, pine, birch, palm, dead: 188 000
  of them), the cities' trees in `W.urb`, the port's palms, the dead trees round a pool. 710 000 trees in all.
- **The copied files are untouched.** The trees are taken out of their DATA when the map is built: `W.vegCell` is
  wrapped once more (it gives the bushes, reeds, rocks and cacti, so the copied `terrain.js` draws no tree),
  `W.urb` loses its trees (not its cacti), a city's `trees` and `W.deadTrees` are emptied. `world-same-test` (the
  copied world alone) is unchanged.
- **Decision: the walls stay where they are.** Every tree already had a `small` box of half 0.3·s m from its
  builder; a tree's `r` IS that half-size, so nothing of the collisions changed (the drivers' and the creatures'
  tests were tuned on them) and `forest.js` goes on owning the forest's buckets. Why not one new collider layer:
  it would move walls in every city for no gain. The price: `trees.js` gathers, it does not own the walls; only
  `W.trees.plant(list)` (a new map's trees) adds walls of its own (`W.solids.add`).
- **Tall by kind** (`TREES.kinds`): oak 18..28 m, pine 20..30, birch 16..25, palm 13..19, dead 12..18, gold as the
  forest makes it; never under `TREES.least` 12 m. Measured over the map: 76 % of all trees are 18..31 m.
- **A crown does not cut into a house** (decision): a tree's `c` (m from trunk to the crown's edge) is the room to
  the nearest wall that stands over 5 m, less 0.5 m, between 1.6 m and its kind's most; a tree squeezed to a slim
  crown is also lower (down to 0.7 of its kind, never under 12 m): a street's tree by a tower is a slim column, in
  a park a broad one. Why not move or drop the tight ones: the map's places and walls stay the map's.
- **Left the map's own short tree:** one within 8 m of a bridge's deck (77: a tall one would stand through the
  road) and one the map put inside a wall (376: it would stand out of the roof; a city's is drawn by nobody).
- **The page: `client/trees.js`** (`TreesView`, the forest's block machinery generalised) draws every tree;
  `client/tree-shapes.js` holds the shapes; `client/forest.js` keeps what is the forest's own (the fallen leaves,
  laid under the blocks that view draws whole, and the air). A kind is a line of `LOOK`: trunk's shape (bent, oak,
  mast, palm, bare), bark's colour over the one bark picture (a birch: lit until only its dark strokes are left),
  its clusters of leaves (shares of the height, widths as shares of `c`), the cluster's shape (`roof`: three
  pieces, seen from under; `ball`: two more upright, for a tree that stands alone and is seen from its side), its
  far ball. Near: a trunk mesh and a crown mesh a kind a block. Far: ONE mesh a block for all kinds (two balls of
  twenty faces a tree: a thin tall one, a wide one). A block of at most 160 trees (not the forest) is whole twice
  as far (180 m on High): alone against the sky a plain tree is seen for what it is.
- **A trunk is never drawn wider than its wall** (the task's rule): every trunk's shape is 1 radius wide at the
  ground. The forest's was 1.25: its trunks are a fifth slimmer at the very foot now, nothing else of its look changed.
- **Higgsfield**: four crown pictures (`nano_banana_pro`, 2 credits each: oak, pine, birch, palm), cut out by
  `tools/hf/cutout.py` into `assets/tex/tree-crown-*.png`. The pine came on white: its ground was made black by
  hand first (`backups/night/trees/pine-on-black.png`). Balance 1165.56 before.
- **A city's street trees stand where the map put them**, 1.2 m from the street's edge (bark 0.9 m at the least),
  most on the pavement: NOT a car's width from the edge, as the task asked. Out of the cities every trunk is at
  least 2.6 m from a road's edge (a car is 1.9 m wide). To move them is to move their walls in `W.solids`: the owner's call.
- **Not done: the real cities (Minsk, Warsaw).** Their trees are made and drawn inside the copied
  `client/real-city-scene.js` (`trees(g, t)`, about line 310, called at line 291) and exist nowhere in the map's
  data; they are tall already (a wood in a park). To hand them over, that function would have to give its `spots`
  to `W.trees.plant` instead of building meshes: an edit of a copied file, so it was left.

Measured (headless Chrome, High, on foot, 29 frames still and 121 turning twice round; `tools/headless/tree-probe.mjs`):
@@COUNTS@@
No shader is built and no program linked while turning, at any place, before or after.

Tests: `tools/trees-test.js` (10), `tools/forest-test.js` (9; its last test now looks for the map's edge trees in
`W.trees`), `tools/page-test.js` (the forest's part reads the blocks a kind at a time; the city's trees are checked
there too). `npm run test:fast`: 247 ok lines (237 before).

Seen by the agent in a headless Chrome (before and after: `backups/night/trees/shots/`). What is not yet good:
- Far trees are balls on sticks; in open land the line where whole trees end (180 m) can be seen, more than in the forest.
- A birch's trunk is pale pink-grey rather than white with black marks: it wears the forest's bark picture, lit.
- An oak's trunk is slim for its crown (its wall is 0.6 to 0.9 m across and the bark may not be wider).
- Crowns are flat pieces: from right under a lone tree one sees the crossing planes.
- Shrubs, reeds, rocks and cacti are the map's own low models still, beside 20 m trees.
- Not played by a hand: every number is a first guess.

## Milestone 3, the police, as built (13 Nov)

`shared/police.js`, called from `Sim.step()`; its numbers are `POLICE` in `config/core.js` (GTAMID's own where the rule
is the same: the stars a crime adds, how long out of sight loses them, how near a police car sees, how many come).
- **Stars** (0..5). Crimes there are parts of the game for: a car of the street taken from its driver (`jack`), a
  police car rammed (`ram`: the one that went faster into the blow rammed; one ram counts in 4 s).
- **Police cars**: as many as her stars, each comes on a road 150–230 m from her. One in eight cars of the street is
  a patrol on its round; a crime within its sight, and it is after her at once.
- **The chase**: a police car is a driver of the street (`traffic.js`) with a `goal` (her, or where she was last seen:
  at a junction it takes the way that heads straightest for it, and turns back on a road when she is behind) and a
  `rush` (38 m/s whatever the road, no waiting at a junction, round a standing car at once). Within 60 m with no wall
  between them it leaves the road and drives at where she will be in a moment. **No path is searched** on the road
  graph (GTAMID's `roadPath`): in a grid of streets the straightest way is good enough; in a tangle of country roads
  it may not be.
- **The PIT** is the police's (`crash.js`, GTAMID's rule and numbers): its push on a going car's rear quarter breaks
  that car's tail loose and brings it round.
- **Losing them**: out of every police car's sight for `lose[stars]` s, the stars are gone and the cars go back to
  their round.
- **The arrest is NEW, not GTAMID's rule** (there the policemen get out and shoot; here there are no people on foot
  and no damage yet): slower than 2 m/s with a police car within 7 m for 3 s, she is taken to the door of the police
  station of Mid-City, out of her car, the stars gone. To be replaced or joined by the policemen on foot when people
  and damage are in the game: the owner's call.
- Not there, for want of their parts: policemen on foot and their guns, the helicopter (from 3 stars), crimes against
  people, the shop's robbery, the paint shop that clears the stars, a siren's sound.

## What is kept between visits, and files not sent twice (13 Nov)

Before the game goes to the server: a visitor who tames a pet and loads the page again must find it.
- **The record** (`shared/save.js`, form `SAVE_V` 1): the things she wears, her cards, the loot's `pity`, her pet
  (kind, level, learning). **Not kept** (the agent's decision): where she is, her health, her stars, the creatures,
  the cooldowns: every visit begins at the airfield, whole, her pet at her left hand.
- **Where**: the browser's `localStorage` (`client/save.js`, key `gtamidfable.save`), written when it has changed:
  looked at every 5 s and as the page is left. No server and no account are needed while the game is one player's;
  with online the server will keep the same record by the player, and the browser's will be worth nothing.
- **A record is checked whole before a word of it is taken** (kinds that exist, numbers a drop could have, lists of
  the right length) and only known words are copied out: a broken record never breaks the game. One that cannot be
  read (broken, or of a later form after the code was rolled back) is put aside under `gtamidfable.save.bad`, not
  written over. There is no guard against a player who writes her own record: the game is hers alone.
- **No way to begin anew in the game** yet: the browser's console, `localStorage.removeItem('gtamidfable.save')`.
- **Files not sent twice** (`serve.js`): every file but the page goes out with a mark (`ETag`: its size and the time
  it was written) and `Cache-Control: no-cache`; the browser asks with the mark and is answered 304 with no body.
  Seen in a headless Chrome (`tools/headless/save-probe.mjs`): 12.5 MB at the first visit, 0.01 MB at the second,
  117 files of 119 not sent again. **Known**: the build's name in every address is new at each start of the server
  (as before), so after a restart everything is sent once more.

## The creatures' looks and Higgsfield (13 Nov, evening)

The owner connected Higgsfield (3000 credits) and asked for all of: models of the creatures, pictures for the cards,
sound and music, icons; both a low-poly and a detailed style, changed with a key.
- **Built: three looks of the creatures, V in turn** (`client/monster-looks.js`): low-poly models (the first visit's),
  detailed models, plain shapes (what there was). All 18 kinds have both models (`assets/models/mon/`, 6.5 MB low, 19 MB fine, loaded a look at a time); the two spirits' models give out their own light (`monster-looks.js GLOW`) and cast no shadow. The choice is kept in the
  browser. Until a model has come the creature is drawn from plain shapes.
- **The wisps (15 Nov)**: pictures of a solid flame body (a haze cannot be lifted into a mesh); low/wispBlue came
  with dark hollows for its white eyes and core (white on white): a picture's light parts must not be pure white.
- **How a model is made**: a picture (GPT Image, 0.5 credit) → a mesh (Tripo P2 for low, 34 credits; Meshy 7 for fine,
  38) → `tools/hf/build.py` (Blender): the kind's height, feet on 0, looking ahead, one piece, one paint; low: the
  picture's colours go into the faces' corners and the picture is dropped. Checked by `tools/looks-test.js` and seen
  by the agent in a headless Chrome in both looks (`LOOK=low|fine tools/headless/monster-shots.mjs`).
- **A model is one piece: it has no legs to swing.** Walking, its whole body rocks and rises a little; winding up and
  struck it leans as before. **Not seen by the owner; the numbers (`LOOK.rock`, `hop`) are a first guess.** Real clips
  (bones and a walk, a blow, a death) can be had for the two-legged ones from Meshy (about 10 credits a clip more);
  the four-legged ones it rigs badly. The owner's call.
- **The files come by the owner's computer** (`hf-fetch.bat`): an agent's sandbox is refused by Higgsfield's file
  server, on purpose.
- **Made, brought, not yet in the game** (`tools/hf/raw/`): 36 pictures for the cards (18 kinds, two styles),
  30 sounds (blows, spells, creatures, cars, the police, the shop) and 3 pieces of music (the city, a fight, an
  invasion). Next: the cards' pictures in the list of her things (Tab). The sounds of the fight are in the game
  (`client/sound.js`, see «The look and the sound of magic»); the music and the cars' sounds are not.
- **Not made**: the icons of things and spells.
- **Spent** by this work: about 1230 credits of 3000 (32 models 1152, a failed one given back; 62 pictures 31; sound
  and music 44). Somebody else spent about 50 on the same account meanwhile (video, pictures, music). Left: 1721.

## The pets' skills (13 Nov, night): the owner's list

The owner brought a list of skills for all 18 pets (about ten a kind, levels 10 to 150, from another game's pets of
the same names) and asked for all of it, laid over levels 1 to 100, the pet using them by itself.
- **Built**: `config/pets.js` (the kits: 185 skills, a bond and a belt's gift a kind), `pet-skills.js` (eight types:
  hit, area, leap, heal, passive, rise, revive, finish), the things a skill lays on a creature (`AIL` in
  `config/bestiary.js`, `monsters.js afflict`: stun, fear, blind, soft, weak, burn, seed; a leader is never stunned nor
  afraid), five new gifts to her (mana, mana a second, blows that miss her, harder spells, a quicker blade). The six
  abilities every pet had are gone: their rules live on in the kits (the leap, the taunt, the storms, the leech,
  the rising).
- **How the list was fitted** (the head of `config/pets.js` has it whole): the levels 10..150 → 1..100; no mana of
  the pet (a skill waits, two skills are 2.5 s apart, the one that has waited longest goes first); the buffs that
  cost a thing are auras; «Unity» is the bond (twice as much at level 100), the belt is a gift from level 60; a
  slow, a sleep, a stoning are a stun or a weakness; the skills with no description there got one of the agent's
  own; the names are this game's own Russian ones.
- **Not built: riding** (the unicorn, the nightmare, the dragon). It is a system of its own (a key, her speed in the
  saddle, her blade from it, the camera): the owner's call.
- Checked: 31 tests in `tools/pet-test.js` (each type, each thing laid, every gift, and a fight in which every skill
  of every kind is used). The list by Tab was seen by the agent in a headless Chrome. **Not played by a hand: every
  number is a first guess** (a pet of level 100 uses a skill every 2.5 s: it may well be too strong).

## The show by the runway (13 Nov, evening): the owner's wish

«Сделать крипов вдоль дороги по отдельности друг от друга»: asked, the owner chose a show at the start.
- **Built** (`monsters.js place()`, `MON.show` in `config/bestiary.js`): one creature of every kind (all 18) in a row
  along the far edge of the airfield's runway (the hangar and the pad are on the near one), 11 m apart, looking at
  the runway; all of them are seen from where she comes into the world. Each is a pack of one (`city: 'show'`).
- **They stand and go for nobody** (`Mon.stand`); one that is struck fights, alone: its neighbours do not join. Led
  48 m off it walks back and is whole, and peaceful again. Fallen, it is back after its tier's time (1.5 to 10
  minutes), before her eyes: the only pack that comes back in sight.
- The agent's decisions: they drop cards and things and can be tamed as any creature (the weak ones by the start are
  an easy first pet); they take nothing from the creatures' luck, so every other creature gets the numbers it got
  before. The four yetis among the portals stay.
- Checked: a test in `tools/monsters-test.js`; seen by the agent in a headless Chrome. **Not seen by the owner.**

## The fight to be made a thing to see (13 Nov): the owner's wish, step by step

The owner saw a browser game with a striking sword fight (a boss with glowing weak points, trails, bursts of
shards, numbers, flashes, a camera that takes part) and asked for the like. What makes it is mostly ways of showing
a blow, not costly graphics. The steps, each looked at before the next:
1. **The look of a blow on what there is: built 13 Nov** (`client/fight-fx.js`; the Sim notes every blow in
   `sim.monsters.hits`): the blade's trail (a crescent), sparks back at the striker, the number flying up (a critical
   one big and gold, the pet's small and green), the camera's shake (by the square of what the blows add up to), the
   creatures' picture standing 50–100 ms at a blow (the Sim never stops), a ring where one fell, a white flash at a
   critical blow, a creature rocking back when struck. On the lowest graphics half the sparks. Seen by the agent in
   a headless Chrome stopped at the moments; **not felt by a hand: every number in `FX` is a first guess**.
2–5. **The fight itself: built 13 Nov** (`shared/spells.js`, `hero.js stepSwing`, `monsters.js cut()/damage()`; the
   numbers: `SLASH`, `DASH`, `MANA`, `SPELLS` in `config/core.js`, `RAID.guard/stages/rage` in `config/bestiary.js`;
   9 tests in `tools/fight-test.js`, pictures by `tools/headless/monster-shots.mjs`):
   - **The chain**: a cut begun within 0.55 s of when the last one could be followed is the next of three: ×1,
     ×1.15, ×1.9. The third is slower (0.56 s), reaches a quarter further, shoves a creature 3.5 m back and keeps it
     from striking 0.8 s (a leader stands).
   - **The dash** (Q): 4.8 m in 0.2 s the way she goes (standing: the way she looks), nothing hurts her for 0.32 s,
     again after 1.1 s. Carried, she goes through creatures; walls and cars stop her.
   - **Mana**: 100, 7 a second back. **The lunge** (the right button; 25 mana, 5 s): 9 m along the camera's aim,
     ×2.2 to each creature by her way, once, unhurt. **The storm** (E; 35, 9 s): four blows of ×0.8 on everybody
     within 4 m in 1.2 s, she walks the while. **The phantom rush** (R; 60, 22 s): six blows of ×1.6, she by a
     creature within 13 m at each (two creatures: in turn), unhurt; nobody near: not cast, nothing paid.
   - **The keys moved** (the spells' keys are the old game's): taming is T, the pet's order is the middle button or
     Ctrl + the left one.
   - **A leader's guard and rage** (the agent's decision, in place of weak points on its body: a creature of boxes
     has no spot the blade's arc could tell from the rest; a guard gives the same play: open it, then strike). 6
     points; while it holds a blow takes half and wears it (a cut 1, the heavy one and the lunge 3, the rush 1.5, a
     storm's blow 0.7, the pet 0.5, a car 2); worn through, the leader stands stunned 4 s and takes double, then
     the guard is whole again. Under 66% and under 33% of its health it strikes and slams 20% the oftener each
     time, and she is told.
   - **The look**: the second cut's trail goes the other way, the third's is wider; the heavy blows shake harder;
     the storm's trail goes round her; sparks behind her when carried; the screen blinks at the rush's blows; the
     stunned leader hangs forward; the screen shows the mana, each spell's seconds, the leader's guard.
   - **Not done**: a key pressed while she is carried or casts is dropped (no buffer of keys); the spells have no
     levels; her model has no clips of its own for them (the blow's pose is held). Every number is a first guess,
     tried by tests and seen in a headless Chrome, **not felt by a hand**.
6. Post-processing (a glow, a blur at a heavy blow): last, when the rest shows what the frame can bear (three's
   addons would have to be vendored: ask first).
Not to be had as in that game: its many kinds of blows (her model has five clips: new ones are made in Blender,
in GTAMID), its mirror of a floor (the scene drawn twice: too dear for an open world).

## The deploy (13 Nov): in the place of GTA MID

The owner's decision: this game goes to the server **in the place of GTA MID**: gta.mid.now shows it (single player,
no wallet login), the old online game is stopped. `deploy-gtamidfable.bat` → `deploy/deploy.ps1` → `deploy/setup.sh`
on the server; `restore-gtamid.bat` puts GTA MID back. The pattern is the core's own (`GTAMID/fable-core/deploy/`,
«in the place of CS MID»).
- The service `gtamid` is stopped and disabled; nothing of it is deleted (`/opt/gtamid`: the saves, the settings).
  A copy of its `data` is taken to `..\GTAMID\backups` first; that copy failing, the deploy stops before anything
  is stopped.
- This game: `/opt/gtamidfable`, its own system user, the service `gtamidfable` on the port `gtamid` had (found from
  the running service, kept in `/opt/gtamidfable/port.taken`): Cloudflare is not touched.
- It not coming up, `gtamid` is started again by the script itself.
- On the server `PUBLIC=1`: nobody is the developer (`serve.js isDeveloper`), the F8 replay is off for visitors.
- Checked: `tools/deploy-test.js` (the list packed, no address in the files, GTA MID never deleted), and a dry run
  of `setup.sh` by the agent with stand-ins for `systemctl`, `ss`, `curl` (first deploy, update, restore, a failed
  start, `gtamid` not running). **Not checked: the real server** (an agent never deploys).
- Known: with GTA MID stopped, everything its server did stops too (the online world, the wallets' sessions, its
  rounds of chain reads).
- Git: the owner chose (14 Nov) a repository of its own, `fableMid` on GitHub, private (this folder; GitHub Desktop).

## Milestone 3, the monsters, as built (13 Nov, night, the owner asleep)

`shared/monsters.js` (the creatures), `life.js` (her health, her fall and rising), `pet.js` (the taming, the pet),
`raid.js` (the invasions), `loot.js` (the cards, the things), each called from `Sim.step()`; every number in
`shared/config/bestiary.js`; 42 tests in `tools/monsters-test.js` (the monsters, the fight) and `tools/pet-test.js`
(the cards, the taming, the pet, the invasions, the things); the picture in `client/monster-models.js` and
`client/monster-views.js`, the words in `client/hud.js`. Seen by the agent in a headless Chrome
(`tools/headless/monster-shots.mjs`): all eighteen kinds, a fight, the pet and the list of things, an invasion with
its leader and its circle, her fall. **Not played by a hand yet: how it feels and whether the numbers are right is
the owner's to say.**

What is built:
- **18 kinds in 5 tiers** round the three cities (75 packs, 190 creatures): the weak near a city, the strong far out;
  of a city's packs 50% are D, 26% C, 14% B, 7% A, 3% S (one pack of every tier at least); the kinds of a tier are
  taken in turn, so every kind is somewhere. A pack far from her is not stepped. A fallen pack is back after 1.5 (D)
  to 10 (S) minutes, out of her sight.
- **The fight**: her health (500), her blade against them, their blows (wound up: she can step out; shots she can
  sidestep), her health back after 5 s of peace, her fall (4 s lying) and her rising whole where she came into the
  world, 10 s safe or until she strikes.
- **The start and the rising are at the airfield, by the portals** (the owner, 13 Nov: «where it was last time»;
  GTA MID's own place: `decor.airfield.hub`, her car at `carAt`; `map.js startOf`), wherever she fell. A pack of
  four yetis stands among the three portals, 47 m from her (`MON.portals`). Known: no street is near the airfield,
  so no drivers come there, the police's cars cannot come for her there, and an invasion begins only once she is in
  a city; the yetis are back only when she is 70 m away.
- **Cards** (rebuilt 17 Nov by the owner's rules, LORE.md): a card is a card of a kind and one try at taming it. Any
  creature may leave a card of any tier, the weaker mostly a weaker one (`CARDS.of`: a wolf's are 85% D, 12% C...; a
  card of its own tier is half the time of its own kind); a card of a tier her level has not opened never drops. A
  creature leaves one at 15% (D) up to 35% (S); a leader always, of its kind.
- **Taming** (T, rebuilt 17 Nov): by a creature she holds a card of, 12 m at most, in sight, at any health: a 3 s cast
  standing (her step, jump, blow, spell or car breaks it; a blow at her does not); cast, the creature bears her mark
  (one at a time; it fades, the card kept, when the creature walks home or is gone). Felled by her or her pet while
  marked: the card is spent and luck by the card's tier decides, 60% (D), 35%, 18%, 8%, 2% (S); tamed, it rises as
  her pet of the first level and leaves nothing. A leader, a dungeon's warden or master cannot be tamed; online none.
  The picture: `client/tame-fx.js` (the healer's circle of leaves under it, a thread, a light over the marked one).
- **The pet**: at her heel, in her car with her, fights what fights her or it; an order (the middle button, or
  Ctrl + the left) is the camera's ray: on a creature — attack, on the ground — go there and hold. Levels 1–100 by the
  kills near it; its kind's skills open with its levels («The pets' skills», above).
- **Invasions**: the first 90 s into the game, then every 5–9 minutes, in the city she is in: 8–12 creatures of every
  tier on a street 45–80 m from her, and a leader of a random kind, 3.5 times her height, with 30 times its kind's
  health, twice its blow and a blow on a circle that is seen coming. Felled: its card and a thing, blue at least.
  Not felled in 5 minutes: the crowd leaves.
- **Things** (the drop of MID, mid.now `sim.js` «drops», read for its rules): 6 slots, 5 tiers by colour, the level of
  the creature, as many random properties as the tier, the better of two is worn. Made better for the start of the
  game: a tier's stat never falls under a floor (blue: 45% at level 1; in MID every tier began at 15%), the weak drop
  nothing over blue, blue from them is rare (3%) and comes surely after a run of bad luck (+2% a drop).

What the agent decided for the owner (each is a number or a few lines; say which to change):
1. **The order is the middle button too.** Ctrl + the left button is as asked, but with Ctrl held and W pressed the
   browser closes the tab (Ctrl+W: no page can stop it). So: the middle button does the same (the right one is the
   lunge's), every other key with Ctrl is kept from the browser, and the browser asks before it closes a game that
   is on.
2. **T tames** (E is the storm's); a new pet takes the old one's place** (with its levels: a rare creature at level 1
   or the old friend at level 40 is her choice; the hint over T says it will). (The cards' use, asked for later: one
   card, one try: «Cards», «Taming» above.)
3. **She has no levels.** Her growth is what she wears and her pet. (The owner asked for health, damage, death.)
4. **At the wheel she is not safe, and her car is a weapon**: the creatures strike her in the car; her car, going,
   hurts them (14 a m/s). They do not stop a car, and the street's drivers go through them (no rule for that yet).
5. **Death takes nothing** (no gold or bag to lose yet).
6. **The leader's size is by height** (3.5 × hers). The task's «10 times by volume» is another size (3.5 times the
   height is about 40 times the volume): the height was the plainer of the two.
7. **Things are worn at once or left**: no bag, no sale (there is no gold and no shop yet).
8. **No path is searched**: a creature goes straight at its foe and round a wall by sliding along it. Posts, lamps
   and trunks are no walls to creatures (with them a crowd wedged itself between a lamp and a house's corner).
9. **The creatures' luck is not `sim.random()`**: each system has its own seeded stream, so that the street's traffic
   is, for the same inputs, what it was before the monsters. Still no `Math.random()`.
10. **Files**: the numbers in a new `config/bestiary.js` (`config/core.js` would have doubled; `config/monsters.js` is
    the old game's copy), the tests in new `tools/monsters-test.js` and `tools/pet-test.js` (`sim-test.js` is over
    600 lines already).
11. **Looks of the agent's own**: the «Хищник» is a sabre-toothed beast with a spined back (not the film's hunter),
    the «Тиран смерти» a crowned king of the dead in iron with a cold fire in his chest, the «огоньки» plain
    shining spirits, the «Спрут» crawls on land.

Not there, or not known:
- No music and no sounds of cars (the fight is heard), no marks of the packs or of an invasion on a map (there is no map), no picture of a card.
- A creature has no way through a maze: in a yard with one gate it may stand at the wall. The camera does not get
  out of a huge leader's body.
- A shot flies through posts and trunks (as spells do in MID); a creature falls no cliff (its feet follow the floor).
- The numbers were tried by tests, not by play: how long a fight is, how hard an invasion.
- Online (milestone 2): all of it is new state for the snapshot.

## Milestone 1 as built

- **The map** is GTAMID's, file for file (`tools/world-same-test.js`), with its decor (`shared/gta/decor.js`: the stunt
  ramps, the airfield, the pier, the sign) but without `gta/places.js` (contacts, the story's spots, errands: milestone 3).
- **The seam `drive-core.js` / `carhit-core.js` is gone:** what it learned about the map is `shared/map.js` (the land
  as three questions with decks and rock walls, the rails) and `shared/car.js` (a car's numbers by its type, `rough`
  and `springs`); a car of the game IS the engine's car, nothing is copied in and out every step.
- **She on foot** (`hero.js`, new): her `y` is a height in the world. The floor is the ground with its kerbs, a deck
  no more than a step over her feet, the top of a low thing. A rise over a step, and rock steeper than `SLOPE.walk`
  going up, are walls; on such rock she slides down. Off an edge she falls.
- **The drivers** (`traffic.js`, new; the plan was «Step 5: where to start» of GTAMID's `PLAN-CODE.md`): all seven
  behaviours of the core's driver on the map's roads. What came out differently from that plan, and why:
  - a junction is where roads' lines cross or a road's end meets a road (`roads.js`), not «a point of another road
    within 11 m»: by nearness two carriageways side by side were one long crossing, and one crossing had no one name;
  - a junction's stop line and its «left it» are measured from the edge of its widest road, not 10 m from its middle:
    the city's streets are 18 m wide, 10 m from the middle is inside the crossing street;
  - a bend's speed comes from its curve (`v² / R` no more than `DRIVERS.bend`), reached by braking in time; and a
    driver whose nose is far off its way (a corner it is turning) goes slowly;
  - behind a car nobody drives it stops `DRIVERS.room` (9 m) back, not `gap` (3 m): from 3 m it cannot steer round;
  - two drivers that block each other (each in the other's way) go round after `DRIVERS.jam` s; one that waits at a
    junction's line for `giveUp` s goes anyway.
- **The cars of the map** (627 at kerbs and in yards) and the street's (7 round her on a road, 15 in a city) are one
  list; a car at rest with nobody in it is not stepped.

## The hitch on turning the camera (12 Nov, night)

The owner: «turning the camera, the game hangs for 0.1 s». On his recordings the game went on (207–263 frames a
second, no long frame in the F8 log) while the picture stood for 3–5 video frames and then jumped. Three causes
were found, in this order; the third is the one measured:
1. the camera's distance beside a wall changed half a metre at a time (the way back was tried every 0.5 m): the
   wall's face is now halved in on (`client/camera.js freeBehind`);
2. Chrome's false moves of a captured mouse: the mouse is taken with its raw moves (`captureMouse`), the old game's
   filter of jumps is kept behind it (`MouseFilter`);
3. **first sight**: three.js sends a thing to the video card when the camera first sees it, and the map is built
   round the camera in every direction. Counted in a headless Chrome (`tools/headless/gl-probe.mjs`, Ultra): 17 s
   of driving straight sent 0.9 MB up and built 1 shader; the first turn of the camera sent 5 MB in 571 buffers in
   ONE frame, 15 MB in all, and built 9 shaders. With `client/first-sight.js` (every thing drawn once when it is made,
   256 KB of them a frame) the same turn sends 0.3 MB a frame at most and builds none.
4. the filter of cause 2 itself (found in the F8 log of 13 Nov, 01:26: no long frame, nothing waiting for its
   first sight, and eleven «jumps» dropped in seven seconds, each a real quick move of the hand): raw moves are
   hundreds of counts a frame, the filter was made for the usual capture. With raw moves nothing is filtered now;
   the log says how the mouse was taken and, at a jerk, the mouse's own move of that frame.
Also from that log: the first step froze for 258 ms (the roads' junctions were found in it): they are found at the
start now (`Sim` constructor).
Not known: whether the owner's hitch is gone (his video card was never the one measured), and how much of it the
F8 recorder's own video adds (it reads the canvas back 30 times a second; F9 turns the video off, the log stays).

## Known gaps of milestone 1 (to decide with the owner)

- Seen so far: by the owner, a drive through the city (two recordings); by the agent, eight places in a headless
  Chrome (`tools/headless/shots.mjs`: the start, a kerb, her car, a hill, a bridge, under it, the street's cars; no
  error of the page). Not seen by anybody: the real cities, the dungeons, the mountain, a long drive out of town.
- No water: she and the cars go down into the sea's and the ponds' basins as onto land.
- She cannot stand on a car (its circles push her aside), and cannot climb.
- A car on a bridge is stopped by a wall standing on the ground under it (the walls are asked without a height while
  a car is on its wheels: as in GTAMID's `drive-core.js`).
- The drivers: no moods (rage, flee) after a ram, no people in their way (there are none yet), no creatures in
  their way either; at a dead end they turn round in the road.
- Day and night stand at noon; the dungeons and the real cities are drawn and walkable, their portals do nothing.
- The server side of the drivers' search (`wayAhead` walks every car of the world for every driver) is fine for one
  player; for 60 it wants the grid.
- Decided: git is a repository of its own, `fableMid` («The deploy»). To decide: what of GTAMID's
  `docs/GAMEPLAY.md` stays the game's rules. (Its address on the server: decided, see «The deploy».)

## The villas (20 Nov; tools/worldgen/VILLAS-TASK.md)

Built: up to eight modern villas in the first zone, each at a lane of its own (`VILLA_STOPS`), one layout for the Sim's
boxes and the model (`shared/config/villa.js` → `villa-parts.js`, `tools/blender/villa.py`); she walks in and up its
stairs (a box of `W.solids` may hang: `base`); a crowd of 8 packs of 4–5 outside (level + 2, back in 30 s, noticing as
one), packs twice as strong inside, a named boss on the top floor; creatures find the door and the stairs
(`villa-ways.js`). The dungeons' creatures stand in packs of 4–5 too, twice as strong as the open world's.
Not built: a cutaway of the roof (the camera stays in the room by its walls and ceilings instead); furniture beyond a
few blocks; a fence round the grounds; the boss's own fight (it is a big creature of its kind); a villa's own task;
arrows still meet a creature a floor above or below within 6 m of height; a body wider than 0.75 m takes no stairs.

Kiting (the same day): a creature after somebody goes no slower than she runs and winds its blow up on the run
(`MON.chase`); packs of three or more in a land with a kind that shoots have one or two of them (`MON.shooters`:
Берег Надежды's blue wisps; Южные луга has no kind that shoots). Not built: the glens and the quiet nooks by Hope
(tools/worldgen/VILLAS-TASK.md, phase 7, with notes).


## The glens and the quiet nooks (20 Nov; tools/worldgen/GLENS-TASK.md)

Built: by the place the game begins in, up to four glens (a winding trough with a stream dug into the island's land
down its own slope: `shared/glens.js`, `W.lotCut`; its dress `shared/glen-kits.js`; its water the page's alone,
`client/glens.js`; numbers `shared/config/glens.js`) with the land's own creatures in groups of 1–3 every 20–30 m of
the bed, back in 60 s, and five quiet nooks (a blind ravine, a pond, a hut in the wood, a lone oak, a spring). Found by
rule on the land as it is: the generator's world does not move. On the map (M) by name. `tools/glens-test.js`,
`tools/glen-bot.js`, `tools/headless/glen-shots.mjs`.
Not built: the stream is no water to the Sim (no wading sound, no splash); a nook is on the map from the start (not
only once found); no task leads to a glen; a lane a car drives to a glen (a trodden path leads from the road).

## The trainee island, Росток (1 Dec; the owner's yes: a ship from a pier, players with progress skip it)
Built: a third map, `noob` (shared/noob-island.js over the island's own layers; config/noob.js), where a heroine under
level 5 begins; twelve lessons in turn (shared/noob.js), the last a ship to Город Надежды (the page plays a sailing
scene, then loads the big island where the game begins there: the owner's word, no harbour of its own yet). Where
she is among the lessons is her level and experience alone: no new word in a browser's record or the server's, no
change of `PROTOCOL`. Proof: tools/noob-test.js, tools/noob-bot.js (a bot's run by the keys: ~9 min), pictures
tools/headless/noob-shots.mjs.
Not built, to decide with the owner: a harbour on the big island for the ship to land at (Город Надежды's own pier
stands 1.9 km west of it); people on the trainee island (a teacher who speaks the lessons as a talk scene: now they
are lines of the HUD); a look of its own for the ship (now a model made by code) and sounds; the lessons of the
chest, the bag and the pet online (they wait for things and pets online); a counter of the lesson's kills on the
page online (the server counts; the page shows the lesson without its number).

## The mine, «Шахта» (1 Dec; the owner: «near the town there will also be a dungeon — a mine»)
Built: a fourth map, `mine` (shared/mine-map.js over an island's shell, as the trainee island's; config/mine.js): an
underground mine on two levels joined by a ramp, its chambers (the adit's hall, the cart depot, the flooded gallery,
the collapsed shaft open to daylight, the crystal vein, the boss's hall, the vault), its creatures a den (levels
5–10; two elites hold the hall's gate, the boss — a leader — the vault's grate), the vault's chest a chest of the map.
Its door on the big island at W.mine (the world's plan near Тихая Гавань; a stand-in by the start while there is
none: map-ways.js mineWay); its ways out the adit's mouth and the lift, both back to the door. Online: a room of its
own; no change of `PROTOCOL`, no new word in a player's record. Proof: tools/mine-test.js (a bot clears it by the keys:
~7.5 min for a level-6 archer with a green bow), tools/mine-page-test.js, pictures tools/headless/mine-shots.mjs.
Not built, to decide with the owner: the lore (plain names: «Шахта», «Хозяин шахты»); the experience of a clear (a
level-6 bot leaves at 12–13: the game's rate per kill, twice an open-world kill's in a dungeon); its own sounds (drips,
the lamps); a level gate at the door (none: its levels are only said); the door's place on the big island (W.mine).

## The deep dungeons, «Подземелья» (1 Dec; the owner: «copy the maps of my first game's dungeons into ours»)
Built: a fifth map, `deep` (shared/deep-map.js over the mine's shell under the ground, shared/under-shell.js;
config/deep.js): MID's six big dungeons by its own plans in a row, each laid by world/dungeon.js layDungeon (the old
world's six are laid by it too, unchanged), on the new world's bands: Казематы крепости 12–22, Янтарный лабиринт 20–30,
Затопленные копи 30–45, Хрустальные пещеры 45–55, Пепельные курганы 55–70, Трон тирана 75–100; kinds re-picked by the
tiers a heroine of the first level has opened (the ice sorts «Ледяной волк», «Снежный йети» named, cerberus and angel
until SUBS has them); MID's wardens and bosses with their names, their own shares of a grade's strength (as the mine's
boss), the boss a leader; a chest by each boss in a cage the boss holds (a seal); packs 3–4 back in 5 min, wardens in an
hour (five alone, solo), the boss in 30. Their doors on the big island (map-ways.js deepWays): at W.dunDoors (the
world's plan), else stand-ins in a row by the start; a door lets in from its first level; in a dungeon under its level
she is taken out by its way back (the server's game holds her). The island lays no dungeon of its own any more. The
page builds only the dungeon she is in (client/deep-view.js: its rock by squares, baked light, its theme's things,
deep-props.js; its door: deep-door.js). Online: a room of its own; no change of `PROTOCOL`, no new word in a player's
record. The owner's rule for all dungeons, the mine's too («выгоднее, но тяжелее»): config/dungeon.js DEN.pay (a den's
creature drops twice as often, of the colours of the tier over its own; its experience follows its strength), measured
by tools/dungeon-pay.js against the field. Proof: tools/deep-test.js, tools/deep-page-test.js, pictures
tools/headless/deep-shots.mjs.
Not built, to decide with the owner: MID's boss phases and adds, its shelters, a run's timer and keys (MID's plan B);
the wardens' and bosses' own models (our kinds made bigger); the bar «three levels over its first: no falls» is met by
the hunting bot in Казематы, not in the mine nor by the clearing bots (1–2 falls: they pull two packs at once); the
dungeons pay three to four times the field a minute (the owner said not to cut the mine's): if too fast, a share of
their experience; two heroes together not measured (no two-bot run online yet); their own sounds.

## The creatures' forms (1 Dec, night; the owner: «pets grow at 50 and 100: every kind in three forms across the level bands»)
- Built: `shared/config/forms.js` is the one table (`FORMS`: a form's tier by the kind's native tier, the tiers'
  middles of health and harm a second, the sizes 1 / 1.45 / 2.1, the pet's levels 1 / 50 / 100 and its steps; `WILD`:
  the guests of each land). A form is a creature's sort `f1..f3` (`shared/subs.js`): the packs, the fight, the wire
  (`PROTOCOL` 24: six bits for a sort) and the page carry it as any sort; its size is the creature's `k`.
- The rule: the power is the band's, the look is the kind's: a form's health and harm a second are its tier's middle
  times the square root of how its kind stands in its native tier (what the ice wolf and the snow yeti were by hand).
- The wild: half of a land's packs from the desert on are guests in the form of the land's band; the first zone
  (Берег Гавани, Южные луга) is as it was. The crater's levels are spread evenly over its packs (`ISLE.packs.even`):
  by the metres none was of levels 81–91.
- The pet: tamed small, grown at 50, huge at 100 (size, tint, a step of health and blow); never stored: `formAt(lvl)`.
- The page: a form is its kind's model tinted (`client/monster-looks.js FORM_LOOK`), the huge one glowing; its name
  («Малый джинн», «Огромный скелет») in Russian and English.
- Checked: `tools/forms-test.js` (15), `tools/forms-bot.js` (the hunt's pay by level before and after), pictures
  `tools/headless/out/forms/`.
- Not built, the owner's to decide: the crater has 55 packs for 40 levels (13–14 a band of ten: thin, as before);
  the huge forms of the kinds that stand nowhere in the crater are pets' only (one line of `WILD.heart` each); a
  pet's numbers are its kind's own with a step at 50 and 100, not the band's (a rare card stays worth its price);
  the dungeons' and the mine's kinds are as they were; pets are not online yet, so a pet's form is not on the wire.

## Loot online (2 Dec; the owner: «online nothing drops: make loot work online now»), PROTOCOL 25

- **The way chosen: the server's.** A creature that falls leaves each player who struck it her own loot, rolled in HER
  game on the server (`room.js afterHerd` → `loot.js drop`, as its experience is shared out): personal loot, nobody
  takes another's. It lies on the ground of her game (`sim.drops.on` in every arena), her keys take it as alone, and
  the page is sent `me.drops`, `me.bag`, `me.cubes` whole when they change, `me.cards`, `me.book` by the kinds that
  changed. Why not the page's way (kept in the browser): `worn` is already the server's word, so a thing kept by the
  page would show its numbers and count for nothing in her fights; and the server's way was no longer (the Sim's own
  loot code runs there as it is), and pillar 6 needs it.
- **Her keys:** what she asks of her bag goes with her keys as a number (`protocol.js BAG_DO`); the page foresees a
  drop taken, a thing put on or thrown down, and is put right by each snapshot. A note of a drop taken is the room's
  (`TAKEN`): a page put right on a slow line would tell it twice or never.
- **Luck by her own key is the room's:** a side task's gift and a try at the anvil are only asked for by her key
  (`Side.late`/`owed`, `Enchant.late`/`ask`), given by the room after her step and told as news; a page never rolls.
  A visit's luck is its own (`loot.fate`, the decks: by who she is and the room's step she came in at).
- **Kept:** her record's words `bag`, `cards`, `cubes`, `pity`, `book` (`server/players.js`, read by `save.js`'
  readers; none of it: no word; an old record loads bare; a spoiled word is read as none and told, her level kept).
- **Chests online** now give as alone (into her bag, cubes, a card): `chests.js give` asks `drops.on`.
- Tests: `online-test.js` («online a kill leaves loot», «her record on the server», «over a network her page
  foresees»), `quests-test.js` (a task's card from the room, the anvil); two real pages: `tools/headless/loot-online.mjs`
  with `loot-online-serve.mjs` (luck made sure).
- **Not done:** taming online (it needs pets online: cards are collected and kept, T does nothing there); the others
  do not see her drops or her things; no guard against a bot of keys beyond the room's own checks (the page cannot
  make a thing: only the server rolls); a thing thrown from her bag lies a hair elsewhere on her page until the next
  snapshot (the drops' places are luck of the server's stream); what lies on the ground is lost when she leaves.

## How they move: the first zone's pilot (3 Dec; the owner: «the animations look raw, as if an AI made them»)

- **Found first:** the creatures were already on bones (29 Nov: the wolf's own skeleton and keyed clips, the
  skeleton on Mixamo's; idle, walk, run, attack, hit, death, played by `client/monster-rig.js` with the blow's clip
  laid over the Sim's wind-up), and the katana's cut already landed on the Sim's step (`cut-curve.js`). What was raw
  was the heroine's legs and arms, and the creatures' feet in a chase. No model was rebuilt (the raw files are not in
  git: `tools/blender/raw/<kind>/` is empty here), no credit spent.
- **Built, the heroine** (the page only; every class's model, the archer's first: she is the one players are):
  - `client/hero-gait.js`: her legs are turned on by the ground she covers, not by the clock. Her model's walk goes
    1.4 m/s of its own and her run 7.8; played by the clock at the Sim's 5.5 and 10 m/s her planted foot slid 6.8 and
    6.4 cm a step. Now the clip's own planted foot is measured as the model is dressed and the clip is turned by it:
    0.5..1.0 cm a step at every speed the Sim gives her (`tools/anim-test.js`). Slower than 2.4 m/s she walks, faster
    she runs (5.5 m/s is a jog: the run's clip, slower). A blend of the two into a jog was tried and dropped: their
    feet stand at different moments of a round (2..4 cm a step whichever way they were laid on each other).
  - `client/hero-split.js`: a clip cut by its bones' names into legs, upper body, arms. A blow struck on the move is
    the blow's upper half over running legs, upright and aimed as in a blow struck standing (her hips' turn in the
    blow given to her spine, her run's lean taken off it: `SPLIT.carry`, `upright`, `Waist`); as she
    runs her arms keep a share of her standing pose (`views.js CARRY`: the bow no longer waves over her head).
  - `client/hero-anim.js`: clips give way by shares that are eased together (three.js's fadeOut begins at one: a
    tapped key jumped). `client/hero-flinch.js`: struck, she rocks back 12 cm and her knees give, upright in 0.32 s.
- **Built, the creatures:** `monster-rig.js RIG.pace` 1.8 → 2.1: after her a creature goes 10.5 m/s (`MON.chase`),
  twice the wolf's and the skeleton's run clips; capped at 1.8 their feet slid 2 cm a step all the chase long, now
  0.2. Their blow's clip is 16.7 ms (one step) past its mark as the Sim's blow lands, by construction.
- **Proof:** `node tools/anim-test.js` (17 tests on the real files; in `test:quick` and `test:fast`); strips of
  frames before and after: `tools/headless/anim-shots.mjs` → `tools/headless/out/v9anim/`.
- **Not done:** real clips made for this game (a jog between her walk and her run; a run with a bow held; a strafe
  and a backpedal: she turns her body to where she goes, never runs sideways); her blow's lower body on the move is
  the run's (no step into the cut); a creature's flinch on the run (it flinches only standing; chasing, it rocks
  whole); the other kinds' chase pace was not measured one by one (the cap is common); not seen on a real video
  card or by the owner: headless Chrome only.

## The first 30 minutes (4 Dec; the owner: «make a new player's first half hour feel like candy»)

`FRICTION.md`: a first-time-user review in pictures (`tools/headless/first30.mjs`), 44 frictions, the ten to fix
first, and §6 «After»: what each became, with a before/after pair (`tools/headless/out/first30-after/ba-*.jpg`).
- **Built:** a new browser's look by its graphics preset; a kill does not white the picture out; the film shows
  МИД's spire; a new heroine and one off the ship go straight into play; the drill line and the test field on a yard
  650 m from the quay; no creature's bar by the camera; a spell line of her own spells; winning is heard (chords of
  the sounds there are: `sound.js WON`) and a level or a rare thing out of a chest is a moment (`loot-fx.js told`);
  Росток's lessons a short run apart (970 m on foot, was 2470), skeletons for the first hunt, Старый Гром a fight of
  twenty seconds with his own bar (`hud.js`: any named one of `W.bossName`); a task of kills says the way.
- **Not built:** the thing's card on the screen for a rare drop worn by itself; 50 orcs (the owner's call); music,
  steps, ambience (files the owner brings); the townspeople's models, the wood's trunks, the sailing, the tent and the
  camera (FRICTION.md §4 «next»).

## Wave 1 of ANALYSIS.md: loot has somewhere to go, and she comes back where she left (5 Dec), PROTOCOL 26

The owner chose «wave 1» of `ANALYSIS.md`; this is its shortcomings 4 and 7, alone and online.
- **Built:** «Разобрать» (`loot.js act`: `salvage`, `salvageUnder`, `lock`; a thing → cubes of its colour,
  `ENCHANT.salvage`), in the bag's window and on the wire; a smith in every town (`config/quests.js SMITHS`, the
  anvil of the nearest: `enchant.js atSmith`); the auto-battle's hand on its bag and at the smith
  (`shared/autobattle-bag.js`: wears what is better, breaks the rest under the colour chosen, tries what she wears);
  the place kept (`shared/waystones.js`: the record's `at` is a KEY of `W.sites`, alone and on the server) and a
  waystone in every town (`found`, the board by F, `{do: 'way'}` in her keys). Numbers before and after:
  `ANALYSIS.md` items 4 and 7, «After».
- **Not built:** a coin and a trader (P6: the owner's decision); a model of the stone and of each smith (stand-ins:
  plain shapes, Демид's look); the stones on the map of the world (M); pets, cards and tasks at the far towns
  (shortcomings 2 and 3 of the analysis); the auto-battle taking a stone to a far land by itself.

## Wave 2 of ANALYSIS.md: the far towns' tasks and her story past the orcs; the balance by the bots (6 Dec)

The owner chose shortcomings 2 and 3 of `ANALYSIS.md` (the world filled, the balance tuned on it), and before them:
Росток shut for now, the auto-battle's button, «MID.NOW OPEN BETA».
- **Built:** `config/town-quests.js`: in each of the seven far towns (Песчаный форпост … лагерь «Рубеж») a commandant
  and a tracker beside its smith, five side tasks a town from its land's data (fell its creatures round it, find a
  door or a place of the land, bring a thing from a pack's home, a bounty that comes back, an order for the smith), and
  her main thread past the orcs: to each town's commandant, then its land's chapter (`QUESTS` `lv`: a chapter waits for
  her level, the page says «Следующая глава — с N уровня»; `near`, `r`: only kills round its town count). Words:
  `client/town-words.js` (drafts for the owner), their English in `i18n-fable.js`. The auto-battle takes a chapter
  when its creatures are of her level or under it (`AUTOBATTLE.chapter`), and tries a main task it gave up again at
  her next level (it had looped: chosen, given up, chosen again, till the stack ran out). The bot runs from three or
  more at 40 % health (`BOT.crowd`). The archer's bot takes a creature behind a brow of earth as behind a wall
  (`archer.js reach`, the land only: she went to it, she never shot the slope). A pack moved out of a glen's trough
  keeps the zone's spacing. Росток shut (`NOOB.open`): a new heroine begins on the big island at level 5 in white
  things (`noob.js outfit`, alone and online).
- **Measured** (`tools/analysis/soak2.mjs --hours 10 --lvl 20 --main 3 --hand`, the archer, the final code): tasks
  handed in 36 in 10 h from level 20 to 56 (3.6 an hour; by hour 4, 7, 3, 2, 2, 2, 3, 2, 4, 7; the analysis had 9, 2, 0
  here); her thread at the chapter of Последний бастион by the end; no fall; minutes under half her health 10, 3, 3,
  8, 2, 8, 8 % at levels 20-52, 0-2 % past it; 58 upgrades.
- **Not built:** danger past level 52 (0-2 % of minutes under half her health there: `MON_GROW.dmg` 0.045 felled a
  dressed heroine at 26 in `hunt-pace-test`, so it stays 0.03; a thing of its creature's level and 10 more, never
  over its tier's, brought none either and cut a new heroine's hunting to 63 % of her hour: taken back); tasks for levels 50-60 (the towns' tasks are used up
  there); the people's models (stand-ins: the heroes'); a landmark a far land (shortcoming 10, 3D); `PROTOCOL` is
  not changed (the lists grew at their ends: an old page skips what it does not know).

## The neon city, step 1: Hope's centre (8 Dec; the owner: «one big cyberpunk city, more houses all over the map»)

VISION.md: the island is a city, the rot grows towards МИД; the big city stands in Город Надежды's place; English in
the world. Step 1 is the start's centre, made of the town that was (no new system).
- **Built:** taller houses (main street 7-12 storeys, cross 5-8, back 4-6; `HOPE_TOWN.house.n`), concrete, glass and
  brick fronts in cold colours, shops with neon on every street (`hope-town-view.js codeOf`), no tree beds on the main
  and back streets; alleys a quarter of a row's gaps. The walls' dress (`client/city-dress.js`, models
  `tools/blender/city-props.py` → `assets/models/city/`): air conditioners, balconies, drainpipes on every open side,
  cables across the streets, one instanced mesh a kind, hidden on «Низкие» (`gfx.js PRESETS dress`). Advertising
  screens (`client/city-screens.js`): flat ones on the tall houses' open fronts and blade signs standing out of them,
  eight English ads in turn, one mesh, one canvas atlas. The street's small things, walls of the Sim: a bin between
  two lamps of the main and back streets, two vending machines and a dumpster in each alley (`hope-town.js alleysOf`,
  `W.hopeTown.alleys`; test: `hope-test` «the neon streets' small things»). Shots: `hope-shots.mjs` alley, mouth, vending.
- **Measured** (headless, high, night, `hope-shots.mjs`): main street 339 → 364 draws, 1.32 → 1.57 M triangles; the
  square 316 → 324, 1.26 → 1.50 M; the way in 288 → 290, 1.39 → 1.63 M. The island's start 5.06 MB (+17 KB tonight).
- **Not built:** the fronts' pictures are still the European ones (the city by day reads as a European town: new
  pictures wait for the owner's image tool); houses over the whole island and the districts of the city plan (step 2);
  creatures between the houses (step 3); the avenue, an overpass, cars (step 4); the dress's cost cut by distance
  (per-block instances); real wet reflections.

## The starting world of Grapelz, stage 1: the first quarter (9 Dec; the owner: the start re-imagined from nine reference pictures, 25 % of it)

- **Built:** the map `grapelz` (`shared/grapelz-map.js`, `config/grapelz.js`; an island as Росток is, played alone,
  night always): the port Тихая Гавань (the waystone, the hall, the ferry's wreck, the QUARANTINE frame), the coastal
  exit, the broken overpass THE TRACT with the true distance to HOPE CITY, the diner with its wrecks, wolves outside
  the wall; as a skeleton at full scale the rest of the Tract (3.8 km in all) and Город Надежды on its hill: the wall
  all round as walls, the main gate a lit arch, shut, 64 towers and the landmark behind it, drawn with no haze so its
  light is seen from the port; a ring in the island's line of portals by Город Надежды and its twin by the start;
  drawn by `client/grapelz-view.js` from code alone (10 000 triangles in 11 draws).
- **Measured:** a driver at the pedals from her car to the gate: 3757 m in 90.8 s, 149 km/h on the mean
  (`tools/grapelz-test.js`, with the beats' times); pictures `tools/headless/out/grapelz/`.
- **Next** (`tools/headless/out/grapelz/PROGRESS.md`): the gate open and the street inside, the tram, the market, the
  wall's overlook; the skeleton stretch dressed (pillar 2 fails between 1.2 and 3.5 km); models and pictures.

## The ruined port where the game begins on the island (9 Dec; the owner: «ночь как на 220, днём просто красиво с теми же ассетами»)

- **Built:** on the big island's quay (`shared/island-harbour.js`, `config/harbour.js`, after the drill line): she
  begins on a cracked quay road looking along the cove's shore towards Город Надежды, the waystone on its platform to
  her right, her car to her left, the port's hall, the QUARANTINE gate, barriers, signs, lamps, the ferry's wreck
  aground, a broken overpass; every wall of it in `W.solids`. Drawn by `client/harbour-view.js` and
  `harbour-ground.js` (fetched after the game's code): models from Blender (`tools/blender/harbour.py`, one `.glb`
  of parts, 6.9 k triangles), photographs from Poly Haven (CC0: `assets/CREDITS-harbour.md`), signs drawn by
  `tools/textures/harbour-tex.py`; all of it welded into one mesh a material (some fourteen draws); wet asphalt with
  puddles that mirror the sky, the rune and the lamps; the port's own light from six places with no three.js light;
  Город Надежды as a lit skyline at the town's own place, with no haze, fading as she comes near.
- **The painting's sea is on the other hand.** On the island the cove lies to the LEFT of the way to Hope, so the
  frame is the reference 220 mirrored; the true hand needs the coast replanned (the owner's word).
- **Measured** (`tools/headless/ref-compare.py`, the log `tools/headless/out/harbour/LOG.md`): numbers guide, an
  outside judge decides. Pictures: `tools/headless/harbour-shots.mjs`, `out/harbour/ba-night.jpg`, `ba-day.jpg`.
- **Not built:** the night's own sky is the island's look (brighter and bluer than the painting's); foam on the
  rocks; the far overpasses round the bay; a red wash under the tail lights; the waystones of the other towns keep
  their stand-in; the town of Hope itself has no towers yet (the skyline is a promise, hidden within 420 m of it).

## Neon City, the greybox (8 Dec; the owner: «давай сделаем город с нуля киберпанка портал к нему рядом с варшавой и минском», «сырой город без онлайна по порталу с вечной ночью»)

Step 1 on Hope dressed a European town and read as one (the owner: «просто пририсовала таблички к домам»); the city is
now a map of its own, made from nothing, its shape first.
- **Built:** the map `neon` (`shared/neon-map.js`, `config/neon.js`; an island's shell as the mine's): 600 m square
  in a wall, two avenues crossing at the middle, streets every 55-80 m, 317 houses (podium and set-back tower, ~34
  storeys on the mean in the middle, ~13 by the wall, the landmark 72), back alleys and cuts, a walkway at 8 m over the
  north-south avenue's east pavement with stairs, the plaza by the south wall with the rings back; a ring beside the island's pair to
  Warsaw and Minsk by Город Надежды (`islandWays`), and one in Warsaw and in Minsk (`neonWay`); night always (`W.hour`); alone only (`island.js ALONE`, `which-game.js shutOnline`);
  the greybox drawn (`client/neon-view.js`: one mesh of ground, one of houses with a windows picture).
- **Measured** (headless, high, `neon-shots.mjs`): 47-116 draws, 0.55-0.62 M triangles; the city's own code 24.7 KB,
  fetched only on its map.
- **Not built:** the building grammar (overhangs, balconies, shutters, roofs' stuff), signs, screens and neon, rain
  and wet streets, the haze's colour, props; traffic; creatures between the houses; more districts; online.

