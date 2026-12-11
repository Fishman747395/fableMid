# Город Надежды walled: progress (11 Dec)

The owner's request: the town 1.5 times bigger, a wall all round with one gate on the Tract, the portals inside,
the other roads round the wall, no creature inside, defenders before the gate. All of it is built; see `PLAN.md`,
«Город Надежды walled», for the rules and what online still needs.

## What stands where (the island's seed; m from the town's middle, x east, z south)

- The town: round 180 m (was 120), 204 houses (was 65), cross streets at 40 and 110 m, back streets at 52 and 118 m;
  the main street's houses 9 to 15 storeys (were 7 to 12: they stand over the wall, seen from the Tract).
- The wall: 16 stretches, corners 202 m out, 5 m thick, 16 m high, a tower at each corner; some 4 900 boxes of the Sim
  within 230 m (askew stretches are cut 0.12 m fine: a body slides along them; cut coarser, or with flat ends, a
  walker wedged at the gate's pylons).
- The gate: at (187, +64), where the Tract crosses the ring, square to it (the Tract comes in 31° south of east,
  as it always did: its line is unchanged, 1791 m, so the cameras of the paint-overs are the same).
- The ring road `hope-ring` («Объездная», 671 m): from the Tract 38 m before the gate, round the east and north of
  the wall 236 m out; the east way leaves it in the north-east (a T), it bends into the west way in the north-west.
- The portals: four rings in a line in their court, between the gate's road and the main street, 9 m apart, in the
  builder's own order (Minsk, Warsaw, Neon City, Grapelz), looking at the main street. The park is across the street.
- The daily boss's stone: where it was (760 m west, outside).
- The defenders: warlock and healer 7 m out, assassin 14.5 m, blade 28 m, two archers on the pylons' ledges 9 m up.
- The nearest packs: 287, 293, 298 m from the middle (some 90 m from the wall).

## What moved on the island, and what did not

Compared with the copy before (`tmp` scripts: every pack, kit set, prop, site, stop, road):

- Not moved: the generator's world (ways' plan, places, hamlets, stops, lanes, its 221 packs), all 5 436 zone packs
  and 436 fields (homes, kinds, levels, sizes, elites), every site, stop, villa, Тихий Брод, the abandoned town, the
  field bosses' kinds, 922 of 925 kit sets, 7 284 of 7 302 props.
- Moved: the twelve young packs round the town (the town grew); by the town three kit sets gone (a wayside rest and a
  crossing's signpost on the cut stretch of the west way, an orc camp's count) and five new (signposts at the new
  meetings, a cart, a shepherd's hut on the hill east of the gate: the goat task's hut is that one now); roads
  `west`, `east` (cut at the round), `lane-4` (ends on the ring road), `hope-ring` (new, last in the list).
- How it was kept: the first try changed the plan's ways (`config/worldgen.js`): it re-rolled some 5 000 pack homes
  and three field bosses' kinds (the zone's packs share one stream of luck; a trail's luck is its place in a list).
  So the generator is untouched, the island cuts the roads itself, a cut way's points keep how far along it they
  were, the old village's lot keeps its side of the road (`ISLE.sites.side`), and the keep-out round the town is
  the wall's own 212 m, no wider (at 226 m a farm's fields by the gate went, and every trail after it changed).

## Checks

`npm run lint` 0 errors, `npm run typecheck` clean. Tests: see the final report (run test by test; the list and
what was broken before are there). `world-same-test` did not change (it guards the old world's print; the island
is not in it): nothing re-saved.

## Draw calls and triangles (look `high`, every pass of the frame, software Chrome: counts are true)

| the same moment | before | after |
|---|---|---|
| the Tract, 1400 m (day) | 510 draws, 2.23 M | 540 draws, 2.92 M |
| her car 70 m before the gate (day) | 546, 2.32 M | 581, 3.02 M |
| on foot 34 m before the gate (day) | 522, 2.34 M | 554, 2.93 M |
| by the wall on the ring road (day) | 496, 2.38 M | 582, 3.01 M |

The wall itself is five draws (one mesh a material) and some 17 000 triangles, the defenders six skinned figures;
most of the growth is the town (204 houses for 65) and its shadows.

## Pictures (this folder)

`after/` and `before/`: `wall-<name>.jpg` (day) and `-night.jpg`; `ba-*.jpg`: the pairs for the owner;
`ref-vs-game-1400.jpg`, `ref-vs-game-1700.jpg`: the paint-overs beside the game; `plan-before-after.jpg`: from above
(`tools/headless/hope-wall-plan.mjs` + `.py`, no browser).

## Not done, not verified

- Not seen in the owner's browser, on a real video card (timings, hitches as the wall first comes into the picture).
- The defenders online only stand (`PLAN.md` says what the step needs).
- The world map (M) does not draw the wall; the Tract outside the gate is the island's dirt road, not the
  paint-over's asphalt; no sound of the defenders' blows (a sound is the owner's to bring).
- 1700 m along the Tract is 90 m inside the gate (the paint-over put its gate there): the picture shows the main
  street; the gate near is `wall-gate-car`, `wall-gate-foot`.
