# The plan of GtaMidFable

The decision and its reasons: GTAMID `PLAN-CODE.md`, «A new game round the Fable core: GtaMidFable» (12 Nov).
Each milestone: write, tests, the owner looks at it in the game, then the next.

| # | What | State |
|---|---|---|
| 0 | The folder: the core as it stood, `CLAUDE.md`, lint, typecheck, the tests green | built 12 Nov (its code is kept in `backups/milestone-0/`: the core's own 5×5 city, 40 tests) |
| 1 | The core on the real map, single player: she walks its hills, decks and kerbs; cars by type, crashes by weight, the camera; the drivers on the road graph | built 12 Nov; the owner drove it the same night (the camera hitched on turning: fixed, see below; **the fix is not yet seen by the owner**) |
| 2 | Online: the copied server, a new snapshot, a new `PROTOCOL`; the browser predicts with the same Sim | not started (ask first) |
| 3 | The game's systems, in the order the owner names (**next, the owner on 13 Nov: the shop and progress**): the police, spells and monsters, the shop and progress, jobs, races, aircraft and the dragons, the dungeons' play, the MID duels. **The story is not built at all until the rest of the game is ready** (the owner, 13 Nov): do not propose it, do not prepare for it | the police: built 13 Nov (first cut, below), **not yet driven by the owner**; the monsters (with the fight, the cards, the taming, the pet, the invasions, the things that drop): built 13 Nov at night with the owner asleep (below), **not yet played by the owner**; the classes: the frame and the archer built 13 Nov (below), **not yet played by the owner**; the rest not started |

## The classes, and the archer (13 Nov, late evening): the owner's wish

The owner asked for five classes (the assassin, the archer, the healer, the summoner, the warlock), about eight
spells each, and chose: the archer first, all of its spells at once (the keys 1 to 4 added), a model of its own.
The design of all five (talked through with the owner; nothing of it but the archer is in the code):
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
- **The agent's decisions**: her model is the old game's archer (`assets/models/archer.glb`: it has bones and clips
  to stand, walk and shoot; no run and no jump of its own: it walks the faster and stands in the air), not one of
  Higgsfield's, which is one piece and could only rock; «sees the unseen» of the eagle's eye is left out (nobody
  is unseen in this game yet); the rain needs no aiming at the ground (it falls on the creature in her aim); the
  dash (Q) is every class's.
- Checked: 13 tests in `tools/archer-test.js`, one more in `save-test.js` and in `page-test.js`; seen by the agent
  in a headless Chrome (`tools/headless/archer-shots.mjs`: her model from the front and walking, an arrow in
  flight, the aimed shot's line, a trap, a rain, the piercing arrow). **Not played by a hand: every number is a
  first guess** (her bow against a pack that runs at her, the eagle's eye's reach, the rain's and the trap's size).
- **Not done**: the four other classes; her spells' own clips (she holds the bow's pose); the English words of the
  new lines (`client/i18n-en.js` is a copied file).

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
- **Built: the sounds of the fight** (`client/sound.js`; M: off and on): 21 of the sounds brought before are
  heard now (the blade's swing and blows, a critical blow, the three spells, the dash, her hurt and her fall, a
  creature's fall, a card, a thing, taming, the pet's level, an invasion, a leader's guard broken, a car's door,
  the stars). The Sim plays nothing: the page reads its events, the blows' notes and her state.
- **Made, not brought yet** (in `tools/hf/manifest.json`; the owner's `hf-fetch.bat`): ten sounds of the archer
  (`bow`, `arrowHit`, `aim`, `aimed`, `rain`, `trapSnap`, `trapSet`, `pierce`, `quiver`, `leap`) and three
  pictures (`fx/circle-trap`, `fx/circle-rain`, `fx/flare`). Until they are in `assets/sound/` and `assets/fx/`
  her bow is silent and the circles are plain rings.
- **Not done**: music, the cars' sounds (the engine, a skid, a crash, the siren need sounds that last and a note
  of a crash from the Sim), a creature's growl and blow. Not heard by the agent: a headless Chrome loads and plays
  the sounds, nobody listens. The glow's cost on the owner's video card is not measured.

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
  detailed models, plain shapes (what there was). 16 kinds have both models (`assets/models/mon/`, 5.8 MB low,
  18 MB fine, loaded a look at a time); the two spirits stay shining shapes in every look. The choice is kept in the
  browser. Until a model has come the creature is drawn from plain shapes.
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
- **Cards**: a creature's card drops at 20% (D) down to 1% (S); a leader's always.
- **Taming** (T): a creature beaten down to 35% of its health, from 4.5 m, one try a creature; the chance 50% (D) down
  to 2% (S). A leader cannot be tamed.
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
2. **T tames** (E is the storm's); one try a creature; a new pet takes the old one's place** (with its levels: a rare creature at level 1
   or the old friend at level 40 is her choice). **A card makes taming its kind likelier** (+10% a card, twice at
   most): the cards were asked for with no use named.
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
