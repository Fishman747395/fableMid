# The villas: a place to stand and fight (agent HOLLOWS/VILLAS, 20 Nov)

The owner's ask, as it grew during the day (each line replaced the one before it):
1. Glades with SO many creeps that one need not drive about; a bit stronger, in packs of 4–5; a location of their own.
2. «And in the dungeons the same, only the mobs twice as strong» (phase 5 below).
3. Not a hollow behind a ridge but a big mansion with a heap of mobs round it, stronger ones inside, a boss on the 2nd floor.
4. She WALKS into it (seamless), no portal to a level apart.
5. Final: not a medieval manor: a big multi-storey MODERN luxury villa «like superstars' houses», the land's own
   creatures round it. A free CC0 «Luxury Beach House» (grab3d) may arrive by hand in
   `tools/free-assets/grab3d/luxury-beach-house.glb`; until it does the villa is built by script.

Progress: `tools/headless/out/night/hollows/PROGRESS.md`. Pictures of the villa: `tools/headless/out/mansion/`.
The agent works in a cloud copy (`/home/claude/hollows-agent/{base,game}`) and applies exact files here; originals of
changed files: `backups/hollows-20nov/`; its scratch: `_to_delete/hollows-agent/`.

## Decisions (the owner did not answer on details: these are assumptions, reported)
- One villa design, stood at every spot. Its layout is ONE config (`shared/config/villa.js`): the Sim's walls, floors and
  stairs (`shared/villa-parts.js` → boxes of `W.solids`) and the model (`tools/blender/villa.py` →
  `assets/models/villa/villa.glb`) are both made from it: what is walked is what is seen.
- Seamless interior by the map's own rules, no new system: a box of `W.solids` may now have a foot (`base`) as well as a
  top (`shared/grid.js`): a floor of an upper storey is a box 0.3 m thick, a stair a row of boxes each a step higher, a
  rail a box a metre high. A body walks under, onto or round a box as ever. One ceiling rule for her jump (`hero.js`).
- Where: the generator sets up to 8 spots along the first zone's roads after the stops, by the same walk
  (`VILLA_STOPS`, `worldgen/stops.js`), each with a lane of its own, on level ground, spread along the player's way
  (about one for three levels). The lot is levelled into the land as a place's.
- Outside: 8 packs of 4–5 of the land's kinds, the land's level + 2, back 30 s after the last of a pack fell (the
  land's: 90 s) once nobody is within 45 m; a pack notices as one.
- Inside: packs of 4–5, twice the health and the blow, twice the experience (the same rule as the dungeons'); they live
  only while somebody is within 60 m of the villa (as a dungeon: nobody near, nothing stepped). Top floor: a named boss.
- Creatures take the stairs: `W.wayTo(body, goal)` gives a stair's end when the two are on two storeys; they do not
  notice through a floor (`W.storeyOf`).

## Phases
0. Measure before (pace-bot, a fight bot, bytes a snapshot). DONE.
1. The layout, the model, pictures of it (first thing the owner sees). DONE.
2. The generator's spots and lanes; lots; walls; packs; the rules in monsters.js / herd.js. DONE.
3. The page: the villa's model, its lit panes by night, the map's card, the boss's name. DONE.
4. Proof: tests (she walks in, up, to the boss, out; a creature follows her up; packs back in 30 s, noticing as one),
   the fight bot in each villa vs roaming, pace-bot, online bytes, draw calls, pictures in the game. DONE.
5. The dungeons: the same density (packs of 4–5 that notice as one), creatures ×2 health, ×2 blow, ×2 experience
   against the open world's of their kind and level; the dens' rule kept (made when somebody first comes in, stepped
   only while somebody is in). DONE (`DEN.pack`, `DUNGEON.keep` 0.2, `GRADES[1]`; `tools/dungeon-bot.js`).
6. Kiting (the owner: «she hits and runs so well they never touch her»): a creature after somebody goes no slower than
   she runs (`MON.chase`) and winds its blow up on the run; a pack of three or more of a land that has a kind that
   shoots has one or two of them (`MON.shooters`, `island-packs.js shooterOf`). DONE in the Sim; see PROGRESS for the
   bot's numbers.
7. NOT STARTED: the glens (Amiko Legends' density: a winding stream down a glen, creeps of 1–3 every 20–30 m, the
   land's own level, back in 60 s; 3–4 of them 0.5–2.5 km from Город Надежды where the land is empty today) and the
   quiet nooks (3–5 secluded corners within 2 km of Hope: a ravine's dead end, a pond behind a hill, a shed in a
   copse, a lone oak: one creature or none; good chest spots). Notes for whoever builds them:
   - where the land is empty: `tools/road-fill-bot.js` (places in sight) and `W.packs` by squares round `W.start`;
     keep off `FOREST.view` (knolls.js `offView`), the young packs' ring (`ISLE.packs.first`), every way's bed;
   - a glen is a generator's layer after the knolls, before the cover and the ways (as `worldgen/knolls.js`: its own
     stream, `STREAM`): a trough dug along a winding line down the slope, its banks within `SLOPE.walk` where she is
     to climb out and over it where they are walls; water as the generator's own (`water.js`) or a dry bed's dress;
   - its packs as the villas' are (`W.packs` words: `size`, `respawn`, `far`, `band`), laid last so that no older
     pack's luck shifts; its things as a kit (`island-kits.js`), its trees through `W.trees.plant`;
   - its lane and its name: a stop's rule with its own numbers (`layStops(W, R, T, S)`: `VILLA_STOPS` is the model),
     its card in `client/map-cards.js` as the villas';
   - the chests' agent lays chests by rule: leave free ground in a glen's bed and in a nook.
