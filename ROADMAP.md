# The road map (the owner's order, 20 Nov 2026)

The way to Grapelz (`VISION.md`: its seven pillars; every stage serves one). English for the agents; the owner's
summary is in Russian in the chat. Each stage is done, proved by something other than us and seen by the owner
before the next. The road map before this one (16 Nov: the island v7, the first 20 levels) is in git's history; what
it built is in `PLAN.md`.

**Means now:** Fable's budget is about spent and Higgsfield has no credits. Things seen are made by Blender scripts on
Opus (`tools/blender/`, the technique of `tools/style/ITEMS-PROGRESS.md`) or taken from free models whose licence
allows a paid game (CC0 first; CC BY with a line in `CREDITS.md`; never fan art of other games: pillar 6). What Fable
should look at again goes into `FABLE-LATER.md`.

## 0. The house in order (one short session)
Commit what hangs (the weather, `VISION.md`, `tools/blender/items.py`, `tools/style/`); `CLAUDE.md`, `README.md`,
`TODO.md` told the truth (the game begins at Hope on the island, the police is not Grapelz); `test:fast` split into a
quick set (≤ 2 min) and the full one.
**Done 26 Nov** (but the commit, the owner's): `npm run test:quick` (~100 s) beside the full `test:fast`; the game's
English whole again (`i18n-test`); the Mac's `.command` launchers; `NEXT-SESSION.md` told the truth.

## S. The stream with the viewers (21 Nov; `tools/stream/TASK-STREAM.md`)
From Wednesday the development is streamed: viewers write ideas (`!идея`), vote (`!за`), the owner approves each on
stream, an agent builds it, its author gets prompter points (tokens at the launch). The studio (`tools/stream/`,
`start-stream.bat`) is built; part B of its task file (F8 for every player, the idea button, «что нового», `?watch`,
error reports, a beta address) waits for the owner's yes line by line.

## 1. Every kill is a loot moment (pillar 1, first)
1. Things drop as in Fortnite: they burst out of the creature in an arc, lie as their own model turning, the beam of
   their rarity (`client/drops-view.js` has the beam), a sound by rarity, the name near. First with the two samples
   and stand-in shapes, so the owner feels it early.
   **Built 26 Nov, alone only** (online a kill's things are still hers at once): the arc (`DROPS.fly`), a stand-in shape
   a slot, the beam that shoots up as it lands, a landing sound a tier (stand-ins), the names near. Not seen live yet.
   **3 Dec:** the rarity read from afar (rings, wider and pulsing beams, a gold column seen from 100 m, names with their
   rarity) and the pickup a moment (it flies to her; a pop, a line, a wave, her glow; gold's fanfare): `PLAN.md`.
2. A thing's card: its 3D model, its numbers, better or worse than what she wears.
3. Things on the hero: the weapon in her hand by rarity, wings or a cloak, a glow of her armour's rarity.
4. All the models: 6 slots × 5 rarities by `tools/blender/items.py` (`tools/style/ITEM-STYLE.md`).
5. Things kept on the server (**the owner's yes, 20 Nov**): what she wears and carries is a word of her record in
   `DATA` (`server/players.js`), read by the rule of the records before it; nothing of value only in the browser.
   **Built 27 Nov, night** (what she wears: online she carries nothing else, there is no bag there yet): kept with her
   level, back on her as she comes in and counting at once, sent to her page in her first snapshot; a record of before,
   or a forged thing, wears nothing and keeps her level (`online-test.js`). The daily boss (stage 5) is unblocked.
Proof: the owner kills 20 creatures on stream and says whether it gives dopamine; `gl-probe` with 30 things on the
ground; a save test that an old record still loads.

## 2. Hunt, don't commute (pillar 2)
1. A density map: a bot measures from every reachable point the seconds to the nearest thing worth stopping for;
   the «before».
   **Measured 27 Nov** (`node tools/density-bot.js`, its test `tools/density-test.js`; pictures in
   `tools/headless/out/density/`): of the 310 km² she reaches, 76.9 % is within 15 s of something, but the chests
   (one in every 256 m square) carry it: **without them 25.4 %**. By land without chests: Берег Надежды 65.7 %, Южные
   луга 64.7 %, Рассветная бухта 34.9 %, every land past them 7–10 %. The first zone is near the aim; the rest is empty.
   **The first zone made denser 27 Nov** (the owner: «крипы не стали плотнее»): its own packs a square of 190 m in
   Берег Надежды and 220 m in Южные луга (were 420, 480; `ISLE.packs.zone.lands`): 884 and 598 packs (were 359, 197);
   without the chests 91.2 % and 90.2 % of their land is within 15 s of a pack. The Sim's step is as dear (0.046 →
   0.054 ms: the creatures live only round her). The pace bot: level 10 in 23.5 min (was 36.2), waiting for a pack to
   come back 6 % of the time (was 34 %). Not yet: the fields along the ways, the camps round a chest, the elites.
2. Fields of creatures as in Rappelz along the ways, camps of creatures round a chest, elites, small road events.
   **Built 27 Nov, night** (not seen by the owner yet; `PLAN.md`): the fields along the first zone's ways (395 packs
   of 1–3, `ISLE.packs.fields`): a pack within 60 m of 64 % of Hope's roads (was 18 %) and 74 % of the meadows' (was
   17 %); elites (`ISLE.packs.elite`: 20 % of the packs led by a seasoned one, a thing surely, its colour a tier up);
   camps (`ISLE.packs.camp`: the 105 packs at a kit of their own always led, their square's chest always by their fire).
   The pace bot to level 15: a peak (an elite felled) every 2.8 min, the longest wait 8.5 min.
   **Small road events built 29 Nov, night** (the game alone; `PLAN.md`): every 500–900 m of the zone's roads a wreck,
   an ambush on a cart or a wounded man waits ahead by the road, a fight of a minute and a chest's loot.
3. A half-abandoned town at the start (the owner, 20 Nov): many people lived here, few are left. **Its era lies
   between 2020 and Cyberpunk** (concrete, glass, signs and screens, some of them broken neon; some cars of 2026
   already fly). Taken until the owner says otherwise: it is the start's own town (Hope grows into it), its outer
   blocks are a hunt (creatures in the empty streets and houses, chests inside), its core alive (survivors, the
   elder, a trader, fires). First a grey box of blocks the owner runs through, then its dress.
   **The grey box built 29 Nov, night** (not run through by the owner yet; `PLAN.md`): «Старый город» 364 m west of
   Hope's middle, 21 blocks round a plaza, 30 shells of 2–5 storeys with doors, windows and stairs to the roofs, frames
   and ruins; 24 packs in its outer blocks' streets and houses, its chests on their upper floors, none on the plaza
   (`W.town.core`: where the living will stand). Next: the owner's run, its place and size; then its dress.
Proof: on 90 % of the reachable land something is ≤ 15 s away on foot; the owner's run from level 1 to 10.

## 3. Darker towards МИД (pillar 3)
The ground's colour, the plants, the ruins, the sky by land: Южные луга plainly bleaker than Берег Надежды.
**First pass 27 Nov** (not seen by the owner yet): the meadows' ground is a dried khaki, not Hope's lush green
(`client/island-ground.js LOOK.grounds.meadow`: the blades take it at their roots), their woods oaks, birches and bare
dead trees, no limes (`TREES.wear.meadows`). Hope is as it was. Before/after: `zone-shots.mjs meadows`, `camp-path`.
Next: the sky and the haze by land — new code in the island's start, which is 1 KB under `load-test`'s budget.

## 4. Rappelz's mechanics (pillar 4)
Pets and taming online; mounts (pets one rides: the transport question too); field bosses; teleports between places.
**The daily boss built 28 Nov** (`PLAN.md` «The daily boss»; alone and online, PROTOCOL 19): the challenge stone by
the portals to Minsk and Warsaw, four bosses by level and gear, an arena of her own over the sea, one attempt a day,
points kept on the server. Not yet: the points into a share of a pool (stage 6, with the tokenomics).

## 5. Cars (pillar 5)
A collection of cars as cards, upgrades, fighting from a car in the field, the near-future look; flying cars (2026:
some cars fly) — their rules first read from GTA MID's aircraft (archive), written here on the Sim.

## 6. Crypto (pillar 6)
Waits for the owner's word on what is on-chain. Then the currency's rules and the guard against bots. Whatever signs
or sends a transaction is prepared by an agent and done by the owner.

## 7. Together (pillar 7)
Parties; big fights of players as the end game.

## Last
The code obfuscated before the game opens to people (`TODO.md`); the look polished by Fable (`FABLE-LATER.md`).
