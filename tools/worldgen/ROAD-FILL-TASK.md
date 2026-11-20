# The road is full (agent ROAD-FILL, 19 Nov)

The owner drove from Город Надежды towards the mountains on the live server: «nice, but while driving I want to see
much more: to drive along roads — there were paths I couldn't drive into; hills here and there; places with quests;
something else elsewhere. It badly lacks fullness.» Approved: all of it, quests in the new places too (the room).

Scope: the first zone only (Берег Надежды 1–10, Южные луга 10–21). Progress: `tools/headless/out/night/fill-road/PROGRESS.md`.
The agent works in a cloud copy (`/home/claude/fill-road-agent/{base,game}`; a tarball of the folder for it lies in
`_to_delete/fill-road-agent/`, may be deleted) and applies exact hunks here; originals in `backups/fill-road-19nov/`.

## The plan
0. **Measure** (`tools/road-fill-bot.js`, `tools/lib/road-fill.js`): her car driven by its pedals along the Tract; once a
   second: which places (not props) are in sight (≤ 400 m, the land and the forest hide) and which a car's road reaches.
   The gaps of seconds with nothing to look at / to turn to; whether her car drives each path that leaves a road.
1. **Relief** (the generator): knolls beside the roads, a few big hills (`shared/worldgen/knolls.js`, `KNOLLS` in
   `config/worldgen.js`, its own stream), before the ways are laid: the Tract winds between them within its grade.
2. **Side roads** (the generator): «stops» chosen by rule along the zone's roads, alternately left and right, on a
   top / behind a rise / on level ground by its kind; a dirt lane (a way of kind `lane`, 5.5 m, a real road of
   `W.roads`: a bed, the car's physics, the map) from the road to each (`shared/worldgen/stops.js`, `STOPS`).
   Footpaths stay footpaths. A test: her car drives every lane to its stop (`tools/side-roads-test.js`).
3. **Places** at the stops (`shared/island-stops.js`, laid as kits before the wayside's): an inn / hamlet, a bandit
   camp with a chest and a pack, ruins on a hill, a watchtower to climb, a shrine / stone circle, a mill / farmstead.
4. **Quests** in them (`config/quests.js` NPCS / SIDES lines on the side quests' system; the room counts): words in
   `client/side-words.js`.
5. **Proof**: the measure again (before / after), the tests, pace-bot, pictures, draw calls.
