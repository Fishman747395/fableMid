# GtaMidFable

GTA MID written again round the Fable core: a browser GTA-like open world (cars, crashes, traffic; then police, heroes
with spells, jobs, races, a story) on the map of GTA MID. The old game (`Downloads\GTAMID`, live at gta.mid.now) stays
as it is until the owner switches. What worked there and has nothing to do with how things move is **copied**; the game
itself is **written again** on the core's Sim. Live-streamed development.

The map of the code and how to run it: `README.md`. The plan, what is built and what is not: `PLAN.md`.
Folder rules load by themselves from `.claude/rules/`.

**When rules conflict:** Security > Players' data > A working game > KISS > DRY > SOLID.

## Stack (what is not obvious from the files)

- Plain JavaScript ES modules, **no build step, no bundler**. Types are JSDoc checked by `tsc` (`checkJs`, `shared/` only). Do not convert to TypeScript.
- Browser: three.js **r160**, vendored in `vendor/` (match r160 docs, not the latest). Node 22 for the tools.
- Git: this folder is its own repository, `fableMid` on GitHub (private; the owner works it with GitHub Desktop). GTA MID's repository is another.
- `serve.js` is the page's own static server (port 8092). No game server yet: single player only (online is milestone 2).
- On the server the game stands **in the place of GTA MID** (gta.mid.now; `PLAN.md` «The deploy»): its service `gtamid` is stopped, never deleted. The owner runs `deploy-gtamidfable.bat` / `restore-gtamid.bat`; an agent prepares and checks (`node tools/deploy-test.js`), never runs them.
- 3D models (`assets/models/*.glb`) are built in GTAMID by Blender scripts and copied here; never edit a `.glb` by hand.
- The creatures' models (`assets/models/mon/<low|fine>/<kind>.glb`) are this game's: made by Higgsfield from a picture, fitted by `tools/hf/build.py` (README, «Модели, картинки и звук от Higgsfield»).

## Copied or written here: know which file you are in

- **Copied from GTAMID, kept the same** (a fix there is a fix here: copy the file again, do not let them drift):
  the map (`shared/world.js`, `shared/world/*`, `grid.js`, `noise.js`, `metro.js`, `mountain.js`, `roadside.js`,
  `shared/gta/decor.js`), its numbers (`shared/config.js`, `shared/config/*` but `core.js`), the map's drawing
  (`client/*` but the files named below), the F8 replay (`client/rec.js`), `tools/world-same-test.js`, `tools/imports-test.js`. `tools/world-same-test.js`
  proves the map is GTA MID's own.
- **This game's own:** `shared/core/` (the engine), `shared/map.js`, `hero.js`, `car.js`, `crash.js`, `roads.js`,
  `traffic.js`, `police.js`, `monsters.js`, `life.js`, `spells.js`, `classes.js`, `archer.js`, `pet.js`, `pet-skills.js`, `raid.js`, `loot.js`, `save.js`, `sim.js`, `shared/config/core.js`,
  `shared/config/bestiary.js`, `shared/config/pets.js`, `shared/config/classes.js`; `client/main.js`, `game.js`, `views.js`, `monster-models.js`, `monster-looks.js`, `monster-views.js`, `fight-fx.js`, `archer-fx.js`, `glow.js`, `sound.js`, `class-pick.js`, `save.js`, `camera.js`,
  `input.js`, `hud.js`, `first-sight.js`; `tools/sim-test.js`, `monsters-test.js`, `pet-test.js`, `fight-test.js`, `archer-test.js`, `save-test.js`, `lib/creatures.js`, `camera-test.js`, `first-sight-test.js`,
  `page-test.js`, `looks-test.js`, `serve-test.js`, `deploy-test.js`, `tools/headless/`, `tools/hf/`; `serve.js`, `deploy/`, `deploy-gtamidfable.bat`, `restore-gtamid.bat`.
- `shared/config/vehicles.js` is copied but its `CARS`, `CORE_CAR`, `CORE_CRASH`, `SLOPE`, `RAMP` are this game's car
  numbers: tune them here. The rest of `shared/config/*` (heroes, items, monsters) is the old game's and waits for its
  system's rewrite; the creatures of THIS game (kinds, tiers, the fight, the pet, invasions, drops) are `config/bestiary.js`.

## Language

- **With the owner: Russian.** Every answer, question, plan and report the owner reads.
- **Between agents: English.** Prompts to subagents, their reports, task lists, notes for other agents.
- **In the repo: English** (code, comments, commits, docs). **In the game's UI: Russian.** `README.md` is Russian: it is for the owner and the viewers.
- The owner is learning. Explain the **why** of each decision and the alternatives; explain a new term the first time.

## Your role and workflow

You are a pair programmer on a live-streamed game. You write and fix code, write tests, and explain.

1. **Understand.** Read the code you touch, `grep` where it is used. Unclear task: ask 1–3 short questions with options, wait. Obvious task: just do it.
2. **Plan.** Before a big change: 2–4 lines, what changes in which files.
3. **Small steps.** One change → checks → next. Never mix a refactor and a feature. Big edits: a copy in `backups/` first.
4. **Done** means `npm run lint` (0 errors), `npm run typecheck`, `npm run test:fast` pass, **and** the owner (or you, if you can open it) looked at it in the game. Physics, camera and look do not show in unit tests. Say which checks you ran. A test broken before you: say so, never hide it.
5. **Report** in Russian: what, why, what was checked, what was not.

**Without asking:** read code, run tests and `node serve.js`, edit this game's own code and tests.
**Ask first:** deleting files, changing a copied file (it must stay GTAMID's), a new dependency, anything of online (a server, a snapshot, `PROTOCOL`), `.claude/`, `git push`.
**Never:** deploy, or run anything that signs or sends a Solana transaction; read a secret file. Prepare the step, hand it to the owner.

## Security: we stream live

- **Never show** keys, passwords, tokens, session ids, signatures, wallet addresses, IPs, or any env file's contents: not in an answer, log, test, commit or command output. If one turns up: `***` and say what was hidden. Examples use placeholders (`process.env.RPC_URL`, `<SERVER_IP>`, `<WALLET>`).
- The owner asks to see a secret: first ask whether it is safe on stream.
- **Never read:** `.env`, `*.env`. `*.env.example` is fine. Do not weaken `.claudeignore` or `.claude/settings.json`.

## Rules of the game that shape the code

- **One Sim, fixed steps.** `shared/sim.js` steps by `TICK` (1/60 s), uses no clock and no `Math.random()` (its own seeded `sim.random()`; a system that came later has its own seeded stream, `rng(seed ^ its number)`, so that it does not shift the numbers the older systems get): the same inputs give the same game. The page draws between two steps. A server will run this very file and the browser predict with it.
- **The Sim decides, the page draws.** `client/` reads the Sim's state and shows it; it moves nothing.
- **A driver presses pedals**, it never moves its car: the cars of the street, the police's too, have her physics and her crashes.
- **Heights are the world's.** `y` of the hero and of a car is a height in the world, not over the ground: under a bridge and on it are one place at two heights. Ask the map with the height (`floorAt(W, x, z, y)`, `landAt(x, z, y)`).
- **The map is only read.** It is built the same from a seed (`buildMap`); nothing in the Sim writes to it (the tests share one).
- Units: metres, seconds, m/s, radians. Yaw 0 looks along +z and grows turning left; x is east, z is south.
- Every tuning number lives in `shared/config/*.js` with its unit and is read by name. The Sim's own: `config/core.js` and `config/bestiary.js` (imported by their own names: `config.js` still gathers the old game's `JUMP`, `HERO`, `MON`).
- **What happened is told through `sim.tell(kind, data)`** (`sim.events`, the last forty): the page turns a kind into Russian words (`client/hud.js SAY`). The Sim never holds a text for the screen but a creature's and a thing's name.
- **A body is anything with `x, y, z, r`**: her, a creature, the pet. A creature's blow is wound up (`swing`) before it lands, so that she can step out of it.

## Common tasks

**Add a tuning value:** the topic's object in `shared/config/core.js` (a car's: `config/vehicles.js`), a comment with the unit and the meaning → read it by name (`DRIVERS.gap`, never `3`).

**Fix a bug:** reproduce → a test in `tools/sim-test.js` that fails (`node tools/sim-test.js "a part of its name"` runs only it) → fix → `npm run test:fast`.

**Test something on the map:** find the place by what it is (a bridge: a road with `deck`; a hill: `W.slopeAt`), give it a name at the top of `tools/sim-test.js` as `BRIDGE`, `HILL`, `ROCK` are, and check in the first test that it is what it is taken for.

**Change the driving feel:** `CORE_CAR` (`grip`, `handbrake`, `springs`) in `config/vehicles.js` → `node tools/sim-test.js` → drive it.

**Add a kind of creature:** its line in `SPECIES` (`config/bestiary.js`: tier, size, health, blow, `shot` if it shoots, `float` if it hovers) → its look in `client/monster-models.js BUILD` under the same key (feet at 0, looking along +z; limbs named `leg0..`, `arm0..`, `wing0..` are moved by the view) → `node tools/monsters-test.js` (it counts the kinds: 18) → look at it: `tools/headless/monster-shots.mjs`. Its plain shapes are the look every kind must have; its two models are the next task.

**Make or change a creature's model** (Higgsfield; `tools/hf/`): a picture of it on white, whole, from the front (a four-legged one: front-left), one for each look → `generate_3d`: `tripo_p2_image_to_3d` with `face_limit` 6000 for `low`, `meshy_v7_image_to_3d` with `target_polycount` 12000 for `fine` → `node tools/hf/want.mjs model/<look>/<kind>.glb <url>`, the owner's `hf-fetch.bat` brings it → in your workspace `python3 tools/hf/build.py`, then `tools/hf/preview.py` with `YAW=0`: every model must show its front (askew: its angle in `TURN`) → copy `assets/models/mon/` back → `node tools/looks-test.js`.

**Keep a new thing between visits** (`shared/save.js`; the browser keeps it: `client/save.js`): its word in `saveOf`, its check in `readSave` (every word checked, only known ones copied: a broken record must never break the game), its return in `loadSave` → a test in `tools/save-test.js` (it comes back; spoiled, the whole record is refused). A record written before the change must still load: if it cannot, `SAVE_V` grows and `readSave` learns the way from the old form. Players' records are players' data: never drop a field that is kept.

**Add or change a pet's skill, an event of the game:** a skill is a line of its kind's kit in `config/pets.js KITS` (its level, its own Russian name, one of the eight types and its numbers; the page words it from the numbers: `hud.js skillText`); a new TYPE is a branch in `pet-skills.js` (`cast`, and `tick` or `attackOf` for when it is used) and its words in `skillText`; a thing laid on a creature is a key of `AIL` and its rule in `monsters.js` (`afflict`, `stepOne`) → `node tools/pet-test.js` (it uses every skill of every kind in a fight). An event: `sim.tell('kind', {...})` where it happens, its words in `hud.js SAY`.

**Add a thing to see at a blow** (sparks, a flash, a shake): `client/fight-fx.js`, its numbers in `FX` there (they are the picture's, not the game's); what it needs to know of a blow goes into the blow's note (`monsters.js damage()` → `sim.monsters.hits`), never the other way round: the Sim knows nothing of the picture and never waits for it.

**Add a sound, make a thing glow:** a sound is a file `assets/sound/<name>.mp3` (Higgsfield `mirelo_text_to_audio` → `want.mjs sound/<name>.mp3` → the owner's `hf-fetch.bat` → copy it from `tools/hf/raw/sound/`) and its line in `client/sound.js` (`TOLD`: an event's kind; `BLOW`: a blow's kind; a change of her state: `state()`); the Sim plays nothing, it tells. A thing glows if it is added to `glow.root` and not to the scene (`client/glow.js`; additive, bright colours) → `node tools/page-test.js`, then look: `archer-shots.mjs`.

**Add a spell, change a blow:** its numbers in `SPELLS` (`config/core.js`: mana, s to wait, × her blade's blow) → its start in `spells.js cast()`, its steps in `STEP` there; every blow of hers goes through `sim.monsters.damage(m, dmg, 'hero', crit, kind)` (the cards, the pet's learning, a leader's guard and the page's sparks follow by themselves), with its `kind` in `RAID.guard.wear` → its place in `CLASSES.blade.spells` (`config/classes.js`: its place there is its key), its name in `hud.js SPELL_NAMES` → a test in `tools/fight-test.js`. A creature is found in `sim.monsters.near`, which is counted once a step: in a test, `sim.step(NO_INPUT)` after putting creatures.

**Add a class, or a spell to a class** (model: the archer): the class's line in `CLASSES` (`config/classes.js`: its Russian name, its spells in the order of the keys ПКМ, E, R, 1–4) and its numbers beside `ARCHER` there → its fight in its own module of `shared/` (`archer.js`: what a key begins in `START`, a spell that lasts in `ARCHER_STEP`, what it leaves in the world as state the page draws), reached from `spells.js stepSpells` and, for its blow on the left button, from `hero.js stepSwing` and `Sim.step`; every blow through `sim.monsters.damage(m, dmg, 'hero', crit, kind)` with the `kind` in `RAID.guard.wear` → its model in `client/views.js HERO_MODELS` (a rigged `.glb` with clips; one missing is taken from `SPARE`), its picture in a `client/` module of its own (`archer-fx.js`), its card's line in `class-pick.js ROLE`, the spells' names in `hud.js SPELL_NAMES`, the keys' line in `index.html` → tests in a file of its own (`tools/archer-test.js`, in `test:fast`) and in `page-test.js` → look at it: `tools/headless/archer-shots.mjs`.

**Test a creature:** the monsters are tried in `tools/monsters-test.js`, her fight (the chain, the dash, the spells, a leader's guard) in `tools/fight-test.js`, the pet, the invasions and the drops in `tools/pet-test.js`; their helpers are `tools/lib/creatures.js`: `alone()` is a game with no packs and no invasions; put a creature on the runway with `beast(sim, 'orc', X0 + 5, Z0)`; make luck sure with `sim.pet.random = () => 0` (never `Math.random`).

**Bring a fix of the map from GTAMID:** copy the file as it is → `node tools/world-same-test.js` (the map changed on purpose: `--save`, and say so) → `npm run test:fast`.

**"Нажал F8" / "смотри последнее видео":** the newest `gtamidfable-rec-*` folder, in `videos10secforcloud\` of this folder (where the owner's browser was pointed for this game) or in `C:\Users\fishm\Downloads\Videos10secForCloud\videos10secforcloud` (no access: ask for it, do not guess; a `gtamid-rec-*` folder is the OLD game's). Read the `.txt` log first (keys, FPS, long frames, the state line a second, `мышь` and `камера` notes), find the moment, then look at those seconds in the `.webm`. A game moment worth seeing goes into the log with `window.REC?.note(kind, text)`; never typed text or secrets.

**Look at the game yourself, with no browser of the owner's** (`tools/headless/`, the recipe is in each script's head): copy the folder to your workspace, `node serve.js`, then `shots.mjs` (pictures of eight places and the page's errors), `monster-shots.mjs` (the creatures: every kind, a fight, the pet, an invasion) or `gl-probe.mjs` (what the page sends to the video card frame by frame while the camera turns). A headless Chrome draws by software at a frame a second: its counts are true, its timings are not. Use it before saying «not seen in a browser».

**A hitch (the picture hangs, then jumps):** first tell which it is. The Sim or the page's code: a `долгий кадр` line in the F8 log. The video card: no long frame in the log, the picture still hangs (frames keep coming, the card is behind): count what goes up with `gl-probe.mjs`. A thing first seen is a thing first sent: `client/first-sight.js` draws everything once when it is made; new kinds of things must go through the scene so that it finds them.

**Add a system of the game** (spells, shop...: `PLAN.md`; model: `shared/police.js`): a new file in `shared/` that takes the `sim` and is called from `Sim.step()`; what the page tells her about it is read from the system's state (`police.news`), never called by it; its numbers in `config/core.js`; its tests; its picture in a new `client/` module called from `game.js`. Read how the old game did it in GTAMID (`shared/sim/*.js`, `shared/gta/*.js`) for the rules, not for the code.

## Do NOT (and why)

- **Copy game logic into the client.** Two copies drift apart; with online the player sees a snap back. Call the `shared/` function.
- **Use `Math.random()`, `Date.now()` or `performance.now()` in `shared/`.** The same game must come out of the same inputs (tests, a server, prediction). Random comes from `sim.random()`.
- **Edit a copied file to make it «cleaner».** It stops being GTAMID's file, and the next fix of the map there cannot be copied over it.
- **Import the old game's physics** (`drive.js`, `carhit.js`, `hero-move.js`, `sim/*`, `gta/traffic.js`) from GTAMID. This game exists to replace them; the map and its drawing are what is shared.
- **Let the Sim write to the map** (`W.x = ...`). The tests, and later every player's game on the server, share one map.
- **Step every car every step.** Hundreds stand about the map: a car at rest with nobody in it is not stepped (`Sim.moveCars`), and only what moved is tried against the others (`crash.js`).
- **Grow `sim.js` or `game.js`.** A new feature is a new module; files over ~600 lines get split.
- **Take the creatures' luck from `sim.random()`.** Every number taken there shifts the ones the street's drivers get: the same inputs would give another traffic, and the drivers' tests were tuned on this one. Each system has its own stream.
- **Make a post or a trunk a wall to a creature.** A crowd wedges itself between a lamp and a house's corner and stands there for good (seen in the first invasion); creatures go through what is small (`monsters.js outOfWalls`).
- **Keep a link back from a creature to its pack (or any loop in the Sim's state).** The state must go into JSON as it is: a test compares two games by it, and a server will send it.
- **Draw the whole picture through a buffer** (`EffectComposer`, a pass over all the scene). Every material of the world then needs another shader than the ones built ahead (`prewarm.js`, `first-sight.js`), built in the frame the camera first turns to its thing: the picture hangs at every turn (the owner felt it at once). An effect of the picture draws only its own few things into a buffer and lays it over (`glow.js`).
- **Add a framework or a library "to make it cleaner".** No build step is a feature; every dependency is a risk.
- **Write history in comments** ("on 12 Nov the owner said..."). That is what git and `PLAN.md` are for; comments say why the code is the way it is now.
- **Test with luck.** No random places or timing in a test: seeded numbers only.
- **Run a git command that writes from the agent's sandbox** (`init`, `add`, `commit`, `stash`). It cannot delete git's lock files there and blocks the owner's git. Say what to commit.
- **Print the server's address, or touch `/opt/gtamid`, in the deploy.** We stream: every answer of ssh and scp goes through `Hide` (`deploy/deploy.ps1`); the old game's saves are players' data: its service is stopped, its folder is never written to or removed.
- **Fetch a Higgsfield file from an agent's sandbox, or print `tools/hf/manifest.json` or a file's address.** The sandbox's network refuses that server on purpose: the owner's computer brings the files (`hf-fetch.bat`). The address holds the account's id, and we stream.
- **Give a model limbs' names, or move its parts in the view.** A model is one piece: it rocks as a whole (`monster-views.js LOOK.rock`). Real clips need bones: that is a decision for the owner (it costs credits a clip).
- **Set `sim.pet.it` and leave it at that.** What the pet gives her is summed with what she wears (`loot.sum()`): a pet put, changed or taken away by hand needs `sim.pet.grow(p)` or `sim.loot.sum()` after it, or she keeps the old pet's gifts.
- **Lay a thing on the ground at the floor's height plus a few centimetres, or keep a pool of things in the scene with their culling on.** The airfield's tarmac is drawn 0.12 m over the land: a ring 0.07 m over the floor is under it (`archer-fx.js LOOK.up`). And `far-cull.js` hides a thing by where it stood when it was last measured: one of a pool that jumps to a new place is not seen for some frames (`frustumCulled = false` leaves it alone).
- **Turn on online or deploy** before the owner says. Milestone 2 needs a new snapshot and a new `PROTOCOL`: ask first.

## Principles

- **KISS:** the simplest code that works; no "just in case" options. **DRY:** one rule in one place, extract on the third repeat.
- **SOLID, practically:** one module, one job; pure functions in `shared/`, state in the `Sim` and the page.
- Names say what a thing is. Comments say **why**, in plain English.
- Before using a library's API, check its current docs with Context7, not memory.

## Keep this file alive

After every mistake an agent makes, ask: could one line here have prevented it? If yes, add it, here or in `.claude/rules/`.
When the architecture changes, change this file and `README.md` in the same commit; when a milestone is built, `PLAN.md`.
Stay under 200 lines.
