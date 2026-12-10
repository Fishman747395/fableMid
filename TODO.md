# TODO — the owner's open requests, by stage

What the owner has asked for and is not built yet, laid out by the stages of the road map (the owner's order of
26 Nov; the stages' pillars and proofs: `ROADMAP.md`, `VISION.md`). The finished work and its reasons go in `PLAN.md`.
Within a stage, newest first.

## Across every stage: what a strong game designer would add (26 Nov)
- **A vertical slice first**: the first 30 minutes (levels 1–10 by Город Надежды) brought to final quality in every
  part at once — play, look, sound, the screen's words — before the world grows wider (Warsaw, villas, dungeons). A
  new player sees only the start; if it is dull, she never reaches the rest.
- **Numbers from live players, not feelings**: the server logs, with nothing personal, the seconds from coming in to
  the first loot, the kills a minute, where players leave the game. (A change of the server: the owner's yes first.)
- **The guard against bots before the economy**: a currency only once things live on the server and farming by a
  bot is seen not to pay.

## The stream's bot (30 Nov, night: `PLAN.md` «The stream's bot»)
- ~~The game plays itself on the public server (`?bot`), PvP with a cap of 3 falls an hour, its id in `BOT_IDS`~~ —
  built. Left: the owner registers it (README «Автострим») and watches an hour of it; `BOT_IDS=` into
  `deploy/gtamidfable.env.example`; long drives past level 24 (a cap, or a teleport between villages: an open
  decision of VISION.md); the blade online (`NET.classes`, `Rivals.cut`); the bot's chat with viewers, if wanted.

## Stage 1. Every kill is a loot moment (pillar 1, first)
1. ~~A thing bursts out of the creature in an arc, lies as its own shape turning, the beam of its rarity, a sound by
   rarity, its name near~~ — built 26 Nov (`PLAN.md`); online since PROTOCOL 25 (each her own, the room decides whose:
   `me.drops`). Left of it: the owner's landing sounds `drop1..5`.
2. ~~A thing's card: its 3D model, its numbers, better or worse than what she wears~~ — built 29 Nov (`PLAN.md`
   «Stage 1, items 2–4»): by a thing on the ground and in her bag.
3. ~~Things seen on her: the glow of her armour, her weapon's rarity on what she holds~~ — built 29 Nov. Left: wings
   or a cloak (a mesh on her bones), the other slots on her. ~~The others' things seen online~~ — built 6 Dec
   (PROTOCOL 28: her armour's glow and her weapon's colour on another, `wr`).
4. ~~The models: 6 slots × 5 rarities by `tools/blender/items.py`~~ — built 29 Nov, in the place of the stand-in
   shapes. Left: the owner's look at them; a weapon's model a class (now every class's is a blade).
5. ~~Things kept on the server, in her record~~ — what she wears, built 27 Nov (`PLAN.md`); her bag, cards, cubes and
   bestiary online since PROTOCOL 25, salvage and locks since 26.

## Stage 2. Hunt, don't commute (pillar 2)
1. A density map: a bot measures from every point she can reach the seconds to the nearest thing worth stopping for:
   the «before».
2. ~~Fields of creatures along the roads, camps of creatures round a chest, elites~~ — built 27 Nov (`PLAN.md`);
   ~~small events on the road~~ — built 29 Nov, night, the game alone (`PLAN.md`). Left: their sound and dress; online.
3. A half-abandoned town by the start: ~~grey boxes first~~ (built 29 Nov, night: `PLAN.md`), the owner runs through
   them (and says: its place, its size, creatures up the stairs or not), then its dress.
Proof: on 90 % of the land she can reach something is within 15 s on foot; the owner's run from level 1 to 10.

## Stage 3. Parkour (Fable)
**Built 27 Nov, night, by Fable, then switched off by the owner** (the poses: `PARKOUR.on` in `config/core.js`;
`PLAN.md` «Parkour»). To bring it back: real clips of the moves, then `on: true`. The open question decided for the
night: any wall or box within the reach (`PARKOUR` in `config/core.js`); a house is out of reach by its height. Left:
real clips, sounds, a hint on screen, the `PROTOCOL` question (`hero.park` already rides in snapshots).
Put here, not earlier: it is good for freedom of movement but closes no pillar directly; the loot and the hunt's
density do.
- **Parkour, and an obstacle course by Город Надежды — FOR FABLE** (23 Nov, the owner: «эту задачу надо отдать FABLE»).
  The owner's video (a 28 s clip of a third-person parkour demo; one frame a second: `tools/parkour/parkour-video-1.jpg`,
  `-2.jpg`): she vaults a knee-to-waist box at a run without stopping; mantles a chest-high ledge (hands on the edge, up,
  stands on it); jumps at a wall and hangs from a ledge; shimmies sideways along it; jumps from the hang to a ledge above
  or beside; drops and rolls on landing from a height (our `ROLL` exists). The course in the video: boxes of many
  heights, walls with planks for ledges, gaps to jump, a tower to drop from.
  What to build:
  1. The rules in the Sim (a new `shared/parkour.js`, called from `hero.js`; its numbers in `config/core.js`): vault,
     mantle, hang, shimmy, climb up / jump up / drop from a hang, the landing roll. A ledge is found by asking the map
     what is ahead at the hands' height (`W.col` boxes' tops, `floorAt`, `footWall`: heights are the world's). Input
     driven, deterministic, so online works by itself (the room steps the same keys); new hero state goes into the
     snapshot only if the page must draw another player in it (`protocol.js`, `PROTOCOL` + 1: ask the owner first).
  2. The course by Город Надежды on the island (a builder like `island-drill.js` / `map-ways.js islandWays`: a free
     spot near `W.start`, clear of the road, the portals, the dummies): boxes of every height, a wall with ledges, gaps,
     a tower; their walls in `W.solids` (`top` for what is stood on, `base` for a ledge that hangs); drawn by the page
     in the video's «prototype» look (grey, a checker) or the zone's, the owner's choice.
  3. A bot that runs the whole course (the proof, not the agent's word), and tests: «a 1 m box is vaulted, a 2 m wall
     is mantled, a 4 m wall is not, a ledge at 2.6 m is hung from, a gap of N m is jumped»; `map-asks-test` (a new
     `W.something` on both maps or listed), `load-test` (the island's start budget).
  4. Her poses: hands on the edge, the hang, the shimmy, the mantle. Code first (bones turned in `client/hero-life.js`'s
     way, taken off before the mixer runs again); real clips from Meshy (`animation_actions`, a clip a call) when the
     owner has Higgsfield credits (1.41 left on 23 Nov).
  5. Look at it in the game (camera at a wall and in a hang is where it breaks), and with F8.
  Open for the owner: may she climb any house's wall (Warsaw's roofs become a parkour city, as in Assassin's Creed), or
  only low ledges and the course? Asked on 23 Nov, not answered yet.

## Stage 4. The closer to МИД, the darker the world (pillar 3)
The ground's colour, the plants, the ruins and the sky change land by land.

- **Towns and districts in a cyberpunk style (the owner, 6 Dec: «нужны города, районы в стиле киберпанка»; the game is
  night only since that night: `DAYTIME.loop`).** Neon signs, wet streets, wires, screens, tall blocks over the old
  houses. Before building: a depth review with the owner (which towns, a whole district or a dress over the towns
  there are, how it sits with VISION's pillar 3 «the closer to МИД, the darker»), the pictures from Higgsfield first.

## Stage 5. Rappelz's mechanics (pillar 4)
Pets and taming online, mounts (pets she rides), field bosses, teleports.
- ~~**The daily boss challenge**~~ — steps 1 and 2 built 28 Nov (`PLAN.md` «The daily boss»); step 3 (the pool) waits for the tokenomics. (26 Nov, the owner: «боссов разных по силе и на выбор 1 раз в день игроку, чтобы деньги
  (с объёмов) мог с боссов получать и сам выбирал рисковать или нет»). Pillars 4 (field bosses), 6 (value from what a
  bot cannot farm), 7 (a hard boss with friends). The owner's answers:
  - no money is put in to fight a boss (no stake: a stake of money on an outcome is gambling in law);
  - a boss is entered by her **level and her gear** (what she wears);
  - the reward will be a **share** of a pool (of the token's trading volume), never a fixed sum; **no tokenomics now**:
    lay the foundation only.
  - The risk is the choice: one attempt a day, a harder boss gives more points, a lost fight burns the day's attempt.
  What to build:
  1. Rules and the record, no fight: `shared/config/daily.js` (4 bosses: name, kind, min level, min gear, × health and
     blow, points); `shared/daily.js`, pure: her gear's strength as one number (by `loot.js itemWorth`, the rule that
     already tells the better of two things), admission (level, gear, not tried today), the result (a win adds points,
     a loss burns the attempt); the day comes from outside (the server's clock; the Sim has none). A word `daily` in
     her record: `server/players.js` (players' data: the owner's yes needed before it is written) and `shared/save.js`;
     a record kept before it still loads. `tools/daily-test.js`.
  2. The fight: a board of the challenge in Город Надежды, the choice, an arena where the boss stands (`monsters.add`
     with `boss`: the leaders' guard, slam and stages already exist), a win or her death settles it; online the room
     decides.
  3. Later, with the tokenomics (stage 7): points into a share of the day's pool; guards against many wallets
     (the level and gear gates, payouts claimed by hand, late).
  Its stage 1.5 is built (what she wears is kept on the server, 27 Nov): her gear online is known between sessions.

## Stage 6. Cars (pillar 5)
A collection of cars as cards, upgrades, fighting from a car, flying cars.

## Stage 7. Crypto (pillar 6)
Waits for the owner's word on what lives on-chain. The agent prepares a transaction, only the owner signs it. The
daily bosses' share of the pool (stage 5, step 3) lands here.

## Stage 8. Together (pillar 7)
Parties; big fights of players as the end game.

- **Many players at once: rooms by place, a queue to come in (the owner, 6 Dec: «каналы запиши в todo, мы их
  сделаем потом»).** His aim: ~300 on the server, in different places; a full place keeps a player waiting in a queue while
  she plays in another. What stands in the way today, measured on 6 Dec (one 2.3 GHz core, `/tmp/load/roomz2.mjs`):
  - every room runs in ONE Node process (`server/net.js`: one clock steps them all), and `NET.players` (16) counts
    every room: more rooms add no core. A room a process (or `worker_threads`), a gateway that routes a page to its
    room and holds the queue, a player's record handed between them (MID does this: `server.js` + `line.js`, ≤250 a line);
  - a room's step grows as N² (each player's game has every other as a body, each snapshot carries every other): 48
    players in one town 11 ms of the 16.7, 64 at 15.8 ms; 120 Mbit/s for the room at 64 (with compression ~32);
  - the first step (the owner's yes of 6 Dec): the others only within `NET.peers` (150 m, kept 30 m more), the room's
    count as its own word `n`, PROTOCOL 27 (`PLAN.md`). It helps a room spread over the island, not a crowd in one
    town: for a crowd, a cap of the nearest K as well (asymmetric: a player may be struck by one she is not sent:
    decide first);
  - the server's cores and memory decide how many rooms: 4 cores, 3.9 GB, the game ~0.5 GB (`server-log.command`, 6 Dec).
- **A player's own AI agent in the game (the owner, 6 Dec: «дать возможность подключаться к игре клодом или чатом
  жпт, аля запусти своего агента»).** An MCP server of the game: her agent (Claude, ChatGPT) is given big commands —
  look round, go to a pack, take a task, hand it in — and the auto-battle presses the keys (an agent cannot press 60 a
  second). After the server's auto-battle (her hero plays up to 24 h with no page, the owner's yes of 6 Dec: the base for everyone, with no AI of her own). To decide
  first: it sees no more than her page sees (fairness), its cost to the room, and its key (never her wallet's).
- **Pets online, and the auto-battle tames (the owner, 6 Dec: «пусть герой пытается приручить питомцев на автобое»).**
  Online there are no pets yet: the creatures are the room's and taming says so (`pet.js` `tameOnline`); the arena's
  game has no pet. First pets online (a room's creature tamed into her game: the card's luck the room's), then the
  auto-battle's try (a card of a kind of her level in her bag: T by such a creature at full health, then fell it).

## The new map: six cities and the wastes between them (9 Dec, no stage yet)
- The world as six living cities and the wastes of an apocalypse between them (`VISION.md` «Cities and the wastes
  between them»; the reference pictures' brief: the doc «Бриф мира для ChatGPT: континент Grapelz»): the map's plan
  anew, the six cities as real cities (Город Надежды, Песчаный форпост, Лесная заводь, Степной лагерь, Болотный
  приют, Зимовье), the wastes round them, the start on the abandoned shore by Тихая Гавань's ruins, outside a city.
- **The western isle: not now** (the owner, 9 Dec). Later, maybe the game's second part for levels 50+. In plan v8
  it is only seen across the strait (about 1 × 1.7 km): it would have to grow, and its levels be shared with the ice
  land (40–55), the sky crags (45–60) and МИД's crater (60–100).

## Every creature on bones, as the yeti (no stage yet)
29 Nov, the owner: «надо чтобы все крипы были проработаны на уровне босса». The yeti is done (28 Nov: Mixamo's
skeleton and 10 clips, `tools/blender/mixamo-rig.py yeti`, played by `client/monster-rig.js` from the Sim's state); the orc
and the wolf are being done by another tab (`tools/blender/mixamo-mon.py`, `mon-rig.py`, `assets/models/mon/rig/`).
The way, agreed with the owner:
- **Each kind its own movement, one kind at a time.** A kind is known from afar by how it moves before its name is
  read: the wolf leaps, the dragon beats its wings and breathes, the kraken lashes a tentacle, the unicorn rears and
  gores. Her dodge depends on reading the wind-up. One kind at a time: each is seen and fixed in the game as it comes,
  and a spent budget leaves finished kinds, not fifteen half-made.
- **One skeleton per kind of body, not per creature** (DRY): one script makes the bones and weights for a body
  group, fitted to each creature's proportions; only the clips are written anew.
  - Humanoids, by Mixamo (as the yeti; one script, `tools/blender/mixamo-rig.py <kind>`): ~~orc~~, ~~skeleton (and its
    sort `pirate`)~~, ~~deathTyrant~~, ~~angel (wings: own bones on
    Mixamo's)~~ — built 29 Nov (`PLAN.md`): every humanoid is done. A weapon grown into the mesh is cut off and bound
    to the hand bone (`KINDS[kind].weapon`), or it bends with the wrist.
  - Four-legged, own skeleton in Blender (Mixamo and Meshy rig only humanoids; Fable 5.2, the owner's rule for 3D):
    ~~wolf~~, ~~cerberus~~ (29 Nov, night: `PLAN.md` «The four-legged on bones»; `tools/blender/mon-rig.py <kind>`,
    a kind is `mon_kind_<kind>.py`), ~~predator~~, ~~nightmare~~, ~~unicorn~~, ~~dragon (+ wings)~~, ~~salamander~~: every four-legged kind is done.
  - A torso on a tail or a horse, own skeleton: ~~centaur~~ (29 Nov, night: four legs, so the four-legged skeleton
    with a trunk and arms), naga, djinn (a smoke tail), kraken (tentacles: a wave down a chain of bones).
  - ~~The wisps: no bones (a flame); the flicker and tongues of fire in their shader~~ — built 29 Nov (`PLAN.md`).
- **One player for all**, `client/monster-rig.js`: it reads a model's marks («the blow at 0.6 s») and lays the clip
  over the Sim's wind-up; a new kind is a new file with marks, no new page code. Clips: idle, walk, run, attack, hit,
  death, and one for the kind's trick (`feat`: leap, charge, slam, blink, howl). The clip is cut to the Sim's
  numbers, never the Sim to the clip.
- **Order:** the first zone first (skeleton, the wisps; check the other tab's wolf and orc), then the rest by level.
- **Proof for each kind** (not the agent's own eye): `tools/looks-test.js` (the blow's mark on the Sim's frame, the
  striking limb in front of the body), `tools/page-test.js` (stands, walks, strikes, dies), no new shader in a fight
  (`blow-gl.mjs`: noughts), triangles and draw calls in an invasion's crowd before and after (30 creatures on bones
  must not cost the frame), a before/after sheet of the blow, then the owner's eye and F8.
- **Open for the owner:** which tab does it (one only: two would undo each other's files); four-legged clips made
  by keyframes will be simpler than Mixamo's motion capture.

## Classes the owner wants (no stage yet)
- **Лерони: built, step 1 (28 Nov, evening; not yet played by the owner).** The developer's class `kinetic`
  (`shared/kinetic.js`, `KINETIC` in `config/classes.js`, `client/kinetic-fx.js`, `client/saber.js`, `tools/kinetic-test.js`):
  the blade's chain on LMB, the surge (RMB), the push (E); the blade of light, its light on the ground, the push's wave;
  the blade's colour chosen on her card (green unless chosen). She wears a copy of the blade's model, its katana
  hidden (`views.js BORROWED`). Left: her own model (a youth of 16, 1.8 m, middling build, a hilt: Higgsfield, for
  Fable), her own sounds, online (`NET.classes`; her colour on the wire: `PROTOCOL` + 1), the name «Падаван» the owner
  asked for (a word of «Star Wars»: «Лерони» stands), more spells. The first wish, as written:
- **The telekinetic with an energy blade** (28 Nov, the owner: a hero with a sword of light and telekinesis). An
  original hero: her own look, hilt and name, never a film's character or a copy of a film's sword (the owner asked
  for a «laser sword»; the glowing blade is a genre's idea, a known character's design is not ours to take).
  - The blade: the hilt is a model (Higgsfield, «Make or change a hero's model», as `w-<thing>.glb`); the blade of
    light is drawn by code (a narrow bright shape in `glow.root`, `client/glow.js`, a ribbon at her swing from
    `heroView.held()`), so it shines by night and on sand.
  - Telekinesis, the spells to choose from (ПКМ, E, R, 1–4): lift a creature and hold it in the air; throw what she
    holds (`shared/knock.js`, `KNOCK.launch`); pull a creature to her; a push wave round her; later, perhaps, lift a
    parked car and hurl it (heavy: the owner's call, it touches the crashes and online).
  - Open for the owner: a new class (the developer's only, `DEV_CLASSES`, until it is put in `OPEN`) or the blade's
    look and spells; the blade's colour; her character (dark or bright). Check against `VISION.md` first.
  - Note: what a spell lays on a creature (`afflict`) lays nothing on a player online yet («Make a class fight players
    online»): a lift that holds a player needs its own rule.

## Last
The look polished by Fable (`FABLE-LATER.md`), and, before the game opens to everybody:
- **The test field off**: `TEST_PACKS.on: false` in `shared/config/test-packs.js` (on since 29 Nov, the owner: «все пачки
  крипов рядом с надеждой как тест»): a live pack of every kind and sort past the drill line, seen and weak at every
  level. On, a level-1 player meets dragons by the start, against the rule that a tier she has not opened does not exist for her.
- **The daily boss's test mode off**: `DAILY.test: false` in `shared/config/daily.js` (on since 28 Nov, the owner: any boss
  from any level, as often as she likes, nothing counted). On, a player's attempts and points mean nothing.
- **Players must not read my code; obfuscate it** (15 Nov, the owner saw a viewer open the debugger on stream).
  Note before doing it: client-side JavaScript in the browser can always be read — obfuscation only makes it slower
  and uglier to read, it never hides the code. The real protection is already in place for the part that matters:
  **the server is the only source of truth** (`server/room.js`), so reading the client cannot let a player cheat
  (give herself health, hit from afar, drive through walls). So this task is about keeping casual lookers out and
  hiding how the page works, not about security of the game. When built: a build step that minifies and obfuscates
  `client/` and `shared/` into what the page serves, while the source the agents work on stays readable (no build
  step today is a stated feature: this adds one only for what is shipped, `deploy/`); keep the F8 replay and source
  maps for the developer only, never on the public server; never obfuscate `dev-gate.js`'s check in a way that can be
  turned off from the page. Decide with the owner: a tool (e.g. a bundler + javascript-obfuscator) is a new
  dependency and a real change to how the game is served.

## The old world's (Warsaw, `MAP=world`): not the island's, kept for the record

### In flight on 15 Nov
- Doors on every house + the landmark models (palace, castle, mermaid, tram) placed in Warsaw.
- Warsaw map fixes: the floating towers' missing lower floors (InterContinental), the bridge to the far bank, kerbs a
  car can drive over.
- English for this game's own on-screen text (done, ships with the above).
- Sound down to 10% with a limiter (done, shipped).

### Known, waiting on the owner's word
- ~~Warsaw's trees: the big-tree system~~ done 26 Nov (`shared/world/real-city-trees.js`). Open: should a city tree's
  trunk be a wall (a car crashes into it)? It changes the street's traffic and the parked cars: the owner's call.
- The show row is 187 m long (the runway's 11 m gap): shorten it so all 18 creatures are near?
- ~~Pedestrians, trams~~ built 24 Nov (README «Живой город»); a police station in Warsaw: not Grapelz (no police).
