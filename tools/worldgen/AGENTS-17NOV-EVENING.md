# Four agents at once (17 Nov, evening): how to work beside each other

The owner is away from her computer (on a laptop, no access to the game's folder). We work in the cloud workspace on
a rebuilt copy of the repository's state of 17 Nov (commit `ce4026c` on GitHub, rebuilt from the day's syncs: all
44 `test:fast` commands, lint and tsc pass on it). Tomorrow the lead brings the result to her computer as patches.

The base: `/home/claude/merged/game` (a git repository, branch `master`, one commit "base"). Each agent works in its own
clone: `/home/claude/w-<name>/game` (made by the lead: `git clone`, with `node_modules` and `tools/free-assets` linked
in), on a branch of its own name, and commits there (`git add -A && git commit`: this is the cloud's own git, not the
owner's; commit often, small and named). Never push anywhere. The lead merges the branches into the base at the end.

| agent  | the owner's items | owns (writes) |
|--------|-------------------|---------------|
| LOOK   | 5 the meadow is not a lawn (grass, colour, unevenness of the ground); 6 the trees' look (pale birches, crowns too tall); 9 birds, the zone by night, a soft evening light | the page's look of the land and the sky: `client/island-ground.js`, `client/island-flora.js`, `client/grass.js`, `client/trees.js`, `client/tree-shapes.js`, `client/forest*.js`, `client/look.js`, `client/atmosphere.js`, `client/daynight.js`, `client/paint.js`, new `client/birds.js`; tree kinds' numbers in `shared/config/core.js TREES` |
| WORLD  | 3 the zone's pictures again on the hills and the sheet beside the concept; 4 the mountains and МИД's spire seen from the start; 7 fences along roads by farms, animals in the fields (a CC0 pack comes from the owner later: fences and pens first); 8 the Southern Gates' gate and wall; 10 the hills 30% steeper | the land and what stands on it: `shared/worldgen/*`, `shared/config/worldgen.js`, `shared/island-kit*.js`, `shared/island-props.js`, `shared/island-flora.js` (placement only), `shared/config/kits.js`, `shared/config/island.js` (props, flora, places), `client/zone-shapes.js`, `client/zone-kit.js`, `client/island-dress.js`, `client/island-props.js`, `assets/models/zone/`, `tools/zone-test.js`, `tools/worldgen-test.js`, `tools/headless/zone-shots.mjs`, `zone-sheet.py` |
| PACE   | 11 weak creatures of levels 1–3 by the start, the packs nearer, a bot that plays the route and measures the time to levels 10 and 20; 12 the village of Hope alive: other would-be heroes about, signs | `shared/island-packs.js`, the packs' part of `shared/config/island.js`, `shared/config/bestiary.js` (kinds and levels), new modules for the village's people (`shared/` + `client/`), `tools/pace-*` / a bot in `tools/`, `tools/zone-test.js` only for its own new test (append) |
| ONLINE | 13 the tasks online: the room counts her kills for her task, keeps her task with her level | `server/*`, `shared/protocol.js` (PROTOCOL + 1), `shared/quests.js`, `shared/config/quests.js`, `client/link.js`, `client/online.js`, `client/quest-view.js`, `tools/online-test.js`, `tools/quests-test.js`, `tools/serve-test.js` |

Rules between you:
- Stay in your files. A change you need in another's file: make it small, say it in your report (the lead merges).
  Shared files everyone may touch: `README.md`, `ROADMAP.md`, `CLAUDE.md` (≤ 200 lines!), `client/game.js` (one or
  two lines to wire a new module), `client/i18n-fable.js` (append your words), `tools/page-test.js` (append your part).
  Add your own paragraph/lines; never rewrite others'.
- `node tools/world-same-test.js --save` changes the map's print: only WORLD and PACE may need it; say so.
- Each of you has a port for the page's server: LOOK 8211, WORLD 8212, PACE 8213, ONLINE 8214
  (`cd /home/claude/w-<name>/game && (PORT=<port> node serve.js > /tmp/<name>-serve.log 2>&1 &)`, wait ~6 s, curl).
  Stop yours by its own pid, never `pkill node` (the others' servers run too).
- Headless pictures: `PLAYWRIGHT=/opt/npm-tools/node_modules/playwright/index.mjs`; the recipe is in the head of each
  `tools/headless/*.mjs` (zone-shots: `URL='http://127.0.0.1:<port>/?look=high&time=12' node tools/headless/zone-shots.mjs <out> high camp,farm`).
  Software rendering: 40–160 s a shot; a few per command. Their counts are true, their timings are not.
- Python with Blender's `bpy` 5.3 is installed (`python3 -c "import bpy"`): the zone's kit and models are built by
  `tools/blender/*.py` (`zone-kit.py`, `megakit.py`); the free CC0 packs in `tools/free-assets/` here are `nature` and
  `props-kit` (the Medieval Village MegaKit is only on the owner's computer; its pieces already fitted are in
  `assets/models/zone/kit.glb` and `assets/models/house/`).
- Done means: `npx eslint .` 0 errors, `npx tsc -p .`, every command of `npm run test:fast` passes (run it whole: no
  180 s limit here), your pictures looked at and judged honestly against the concept
  (`/home/claude/zone1/view/owner-concept-17nov.png`, `/home/claude/zone1/view/*.jpg`).
- The owner streams: never print secrets (env files, tokens, addresses). Never deploy. Never touch the owner's computer.

## Three more (added at 19:00)

| agent   | the owner's items | owns (writes) |
|---------|-------------------|---------------|
| MAPDRAW | 14 the map on M: the island's houses, fields, kits and paths painted on it, sharp near | `client/world-map.js`, `client/map-cards.js`, its part of `tools/page-test.js`, `tools/headless/map-shots.mjs` |
| LOAD    | 16 the island's page loads 7.6 MB of Warsaw's and Minsk's data it never uses: load them only when needed; the page's start measured and made faster | the imports' graph: `shared/world.js`, `shared/home.js`, `shared/world/*-data.js` users, `client/island.js`, `client/city-chunks.js`, `serve.js` (caching headers only), `tools/imports-test.js`, a new `tools/load-test.js` |
| TAME    | 18 the new taming (LORE.md): cards drop from any creature, any tier (a weak creature mostly a weak card); a card is a card of a kind; taming = a 3 s cast on a creature (it may be at full health), then she must kill it, and luck decides by the card's rarity (a dragon's card tames a dragon very rarely); one card, one try | `shared/pet.js`, `shared/loot.js`, `shared/config/pets.js`, `shared/config/bestiary.js` (drops only: `LOOT`/cards), `client/hud.js` (the taming's lines), `client/bag*.js`, `tools/pet-test.js`, `tools/save-test.js` (append) |
Ports: MAPDRAW 8215, LOAD 8216, TAME 8217.

## One more (added at 20:20)

| agent | the owner's item | owns (writes) |
|-------|------------------|---------------|
| FILL2 | fill the zone 1–20 more, where WORLD does not: the forest's inside (glades, a woodcutter's camp, a hunter's hut, fallen trunks, mushrooms, a hidden shrine), the lake's and the bay's shores (a fishing hamlet, reeds, jetties, a lighthouse on the bay's cape), the meadows' small stories (a broken cart with a dead horse's bones, a shepherd's hut, beehives, a scarecrow field, a lone grave with flowers, a bandits' lookout), landmarks seen from afar | NEW files only, hooked by one line each: `shared/island-kit-more.js` (its plans), `shared/config/kits-more.js` (its numbers), `client/zone-shapes-more.js` (its code shapes), its own test `tools/zone-more-test.js` (add to `test:fast` in package.json); one hook line in `shared/island-kit-plans.js` / `client/zone-kit.js` (WORLD owns them: keep the hook tiny) |
Port: FILL2 8218. WORLD is changing the hills, fences, gates and the zone's pictures at the same time: never edit its files beyond the hook lines.

## The night's batch (added at 23:10; the owner's answers: dirt roads in the zone with cobbles by the towns; Fable on the trees)

| agent | the task | owns (writes) |
|-------|----------|---------------|
| ROADS | the zone's (lands hope, meadows, bay) roads drawn as country roads: a packed dirt/gravel track with wheel ruts and worn, grassy edges, no lane markings; cobblestone (setts) within the towns and villages and for ~150 m before them; the rest of the island as it is. Cars drive the same (the Sim's grip unchanged). The map (M) colours them so. Bridges stay. | the roads' drawing: `client/island-roads.js` (and the ground's textures it uses: new pictures in `assets/tex/` if needed, made by code or from the free packs, never Higgsfield without asking), the road style's table in a config (`shared/config/island.js` `ROADS`?), the map's road colours in `client/world-map.js` (one line: MAPDRAW owns that file — keep it tiny) |
| PEAKS | the half-ring of mountains round МИД seen from the zone as in the concept: higher, sharper crests, snow on the tops, layered foothills nearer the zone so the horizon has blue silhouettes one behind the other; МИД's spire standing out; the pass and its road unchanged in grade | `shared/worldgen/terrain.js` (RIM, PEAK, the foothills), `shared/config/worldgen.js` (RIM, PEAK, FOOT and new numbers), the far land's drawing (`client/island.js` far mesh, `client/island-haze.js`, `client/island-spire.js`), `tools/worldgen-test.js` |
| TREES (Fable) | the trees near and far: crowns of many clumps with light and shade (not lollipops), trunks with roots and branches, the zone's forest summer-green (the forest by Hope reads as autumn rows), oaks, birches, limes, pines as in the concept | `client/trees.js`, `client/tree-shapes.js`, `client/forest*.js`, tree pictures in `assets/tex/tree-*`, `shared/config/core.js TREES` (looks only: never the trunks' walls) |
Ports: ROADS 8219, PEAKS 8220, TREES 8221.

## 18 Nov evening batch (the base = this master, the owner's deployed state)

| agent | task | owns |
|-------|------|------|
| NET2 | the ping told honestly (not counting a hidden tab's sleep); a hidden tab never gets her dropped; snapshots 2–3× lighter; under a slow link the server skips snapshots instead of shutting her out (PROTOCOL + 1) | `client/link.js`, `client/online.js`, `server/*`, `shared/protocol.js`, `tools/online*-test.js`, `tools/serve-test.js` |
| SETTLE | 8–12 settlements of the zone 1–20, each with a face (an inn at a crossroads, woodcutters' village, a monastery on a hill, a miners' hamlet, a rangers' outpost, a herbwife's farmstead, a village taken by orcs, a ferryman's landing) + 15–20 «quest places» outside them (a cave, a cache in a well, a hero's grave, a bandit chief's lair, a mage's tower, a wrecked convoy), all as data the quests can name | the generator's places and the island's places/kits for them: `shared/worldgen/places.js`, `shared/config/worldgen.js` (places), `shared/island-places.js`, `shared/island-kit-places.js`, a new `shared/config/settlements.js`, `client/island-places.js`, `tools/island-places-test.js`, `tools/zone-test.js` (append) |
| QUESTS | side quests: people who give them (a «!» over the head, a mark on M), the system (kill N, bring a thing from a place, deliver, find), 10–15 quests by the lore with talk scenes like the elder's; alone, and online through the room as the main tasks | `shared/quests.js`, `shared/config/quests.js`, new `shared/side-quests.js`, `client/quest-view.js`, `client/talk-scene.js`, `client/npc-view.js`, `client/map-cards.js` (marks), `server/room.js` only for quests (coordinate with NET2: append, never rewrite), `tools/quests-test.js` |
| ROADS, PEAKS2 (Fable), TREES3 (Fable) | finish the night's work | as before |

## 19 Nov batch: everything round Город Надежды (the owner: «only what is near Hope, visually and not only»)

| agent | task | owns |
|-------|------|------|
| LOOT | creatures drop things on the ground (rarity glow + a light beam in the tier's colour), cards and coins picked up by walking over, things with F («F — подобрать: …»), gone after ~2–3 min; the bag opens on **I** (not Tab): a grid of cells, rarity colours, compare with what she wears, wear/take off/drop; tabs «Карты питомцев» (cards as tiles with chance) and «Бестиарий» (seen / felled / tamed per kind); alone only (online later) | `shared/loot.js`, new `shared/drops.js`, `shared/config/bestiary.js` (drops), the bag UI (`client/bag*.js` or new `client/inventory.js`), `client/input.js` (I), `client/hud.js` (pick-up hint), new `client/drops-view.js`, `tools/pet-test.js`, `tools/save-test.js`, a new `tools/loot-test.js` |
| LORE | the first meeting with the world: an opening scene at the first start (the talk-scene's engine: who she is, what happened to the cities, the Nightmare-Bane in МИД, why Hope), skippable; a journal (J): her tasks and the world's notes opened by places and talks | `client/talk-scene.js` (reuse), new `client/intro.js`, new `client/journal.js`, `shared/config/lore.js`, `shared/save.js` (the journal's opened notes: append), `client/i18n-fable.js` (append) |
| HOPE | Город Надежды and round it as on the concept `2-village-hope`: the square, the market, people, light, small things; 2–3 side quests inside the village for the first 10 minutes | `shared/island-kit-places.js` (Hope only), `shared/hope-village.js`, `shared/config/village.js`, `shared/config/quests.js` (append SIDES), `client/hope-village.js`, `client/side-words.js` (append) |
Ports: LOOT 8225, LORE 8226, HOPE 8227. Save tokens: pictures only at the end (and once at the start), no xhigh.

## 19 Nov night: three things from Rappelz (the owner's favourite game; «Rappelz + GTA»)

| agent | task | owns |
|-------|------|------|
| ENCHANT | enchanting things with a visible glow: a thing's level +1..+10 by «кубы заточки» (dropped by creatures as cards are) at the blacksmith Демид in Hope (F at him: a window), a chance to fail rising with the level, the stat bonus per level; the worn weapon glows by its level (colour by tier, brighter by level) on her model; bag shows +N | `shared/loot.js` (enchant), new `shared/enchant.js`, `shared/config/items.js` or a new `shared/config/enchant.js`, `client/inventory.js` (+N, the smith's window), new `client/enchant-fx.js`, `tools/loot-test.js` (append) |
| SPEC | the first change of class at level 10 (Rappelz: jobs at 10, 50, 148): for the archer two specialisations, e.g. «Следопыт» (the pet's path: pet stronger, taming chance up, a pet spell) and «Снайпер» (damage, range); chosen at the elder (a talk) when she reaches 10; spells/passives in config; saved; online through the room | `shared/config/classes.js` (specs), new `shared/spec.js`, `shared/archer.js` (hooks only), `client/hud.js` (lines), `shared/save.js` (append), `server/players.js` (append), `tools/archer-test.js` (append) |
| PVP | a PvP switch online (Rappelz has PvP on/off): off by default — players cannot hurt each other; on — they can, and both must have it on; a key (P) and a mark over her head and on the map; the room's word | `shared/rivals.js`, `server/room.js` (pvp only), `shared/protocol.js` (PROTOCOL + 1), `client/link.js`, `client/hud.js` (one line), `tools/online-test.js` (append) |
Ports: ENCHANT 8228, SPEC 8229, PVP 8230. Economy: pictures only at the end.
