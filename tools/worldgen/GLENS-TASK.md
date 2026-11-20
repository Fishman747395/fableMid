# The glens and the quiet nooks by Город Надежды (agent GLENS, 20 Nov)

The owner watched Amiko Legends: running along a stream in a glen, creeps below, bam-bam, kill them, run on. Asked:
1. several such DENSE places not far from Город Надежды (3–4 glens, 0.5–2.5 km from it, where the land is empty today);
2. a few QUIET nooks with few creatures or none (3–5, within 2 km, off the beaten track), worth finding for the view.
Both are good chest spots (the chests' agent lays chests by rule: `shared/chests.js`, not touched here).

Progress: `tools/headless/out/night/glens/PROGRESS.md`. Pictures: `tools/headless/out/glens/sheet.jpg`.
The agent works in a cloud copy (`/home/claude/glens-agent/{base,game}`) and applies exact files here; originals of
changed files: `backups/glens-20nov/`; its scratch: `_to_delete/glens-agent/`.

## Decisions (assumptions, reported to the owner)
- A glen is the ISLAND's layer, not the generator's (VILLAS-TASK phase 7 proposed a generator's layer): the generator's
  heights are a number every 20 m, a glen is 20 m wide; and a new generator's layer before the ways moves every road,
  stop, villa and pack of the zone (the pace was tuned on them). So a glen is dug into the island's land as a place's
  lot is (`W.lotCut`, `shared/glens.js glenLots`, after the villas' lots), found by rule on the land as it is: the
  generator's world, its ways, stops and packs stay as they were, and so does every island of every seed far from Hope.
- Where: by rule, round the start's place (`config/glens.js GLENS.ring`), the emptiest ground first (far from the
  generator's packs, the stops, the places, the villas), off the start's view, the young packs' ring, every way's bed;
  its line runs down the land's own slope and winds; its mouth within reach of a road (a trodden path leads to it).
- Its stream is the page's alone (a shallow ribbon of water on its bed: `client/glens.js`): the Sim knows a dry bed.
- Its creatures: the land's own kinds at the land's own level, 1–3 every 20–30 m of its bed (1–2 near its mouth),
  back in 60 s, a short leash and a short notice (a fight never wakes the next group): `W.packs`, layer 'glen', last.
- Its dress: kits along its line (`shared/glen-kits.js`): mossy boulders, fallen trunks, stumps, a ruin, a wreck, the
  bed's pebbles, tall grass and flowers on its banks, big trees along its rims.
- The nooks: a pond in a hollow, a lone oak on a rise, a ruined hut in a copse, a blind ravine, a spring: by rule,
  the furthest ground from every way; one creature or a pair at most, or none.
- On the map (M): each by its name, a glen with its creatures' levels.

## Phases
0. Measure before (pace-bot; where the land is empty). 1. The rule, the cut, the packs (the Sim). 2. The dress (kits).
3. The page (the stream, the dress's kinds, the map's cards). 4. Proof: glen-bot, pace-bot, draw calls, tests, pictures.
