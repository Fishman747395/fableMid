# Step B5: the first zone dressed — «чтобы было заполнено всё, красиво и недёшево»

The owner (17 Nov): the island looks empty; she wants the first zone (Берег Надежды 1–10, Южные луга 10–21) to look
like the concept art, «много красивых деталей: поля, тропинки, монстры, причалы, деревья». The target pictures are in
`tools/hf/raw/concept/world/` (`5-shore-of-hope.png`, `6-southern-meadows.png`, `7-southern-gates.png`,
`2-village-hope.png`): match their DENSITY and their kind of things, not their exact layout. Starts when step A (the
island by plan v7) has landed; first 1–10, then 10–20 with the same kits.

## What makes a place look rich and not cheap (the rules to dress by)

1. **Three scales, every view has all three.** Far: one landmark on every horizon that pulls her on (a windmill on a
   hill, a watchtower, ruins on a crest, МИД's spire behind it all). Middle: a kit every 150–300 m along the way (a
   farm, a camp, a pier, a ruin, a shrine, a wreck). Near: the ground is never bare (flowers, tall grass at edges,
   stones, logs, bushes, tracks).
2. **Things belong to something.** Fences follow field edges and paths; a cart stands at a barn; tents ring a fire;
   a pier leaves a beach into the water; a path leads from the road to each farm and each camp's door. Nothing is
   sprinkled at random: a kit is laid as a little story.
3. **No two copies look the same.** Turn, scale (±15 %), tint (±8 %), a vine on one, a crate by another; kits built
   from several pieces in several arrangements; never a straight row of identical things.
4. **Edges are soft.** Where a field meets a meadow, a path meets grass, a house meets the ground: a band of a third
   thing (tall grass, a ditch, stones, a foundation's dark dirt). Hard straight seams look cheap.
5. **Colour and light hold it together.** Warm roofs (red tile), green fields, golden crops, grey stone; the zone's
   time of day and haze such that the far landmarks read as silhouettes. One palette for the kits (the MegaKit's).
6. **Life.** Monsters at their camps and dens doing something (round a fire, guarding a ruin), smoke from chimneys and
   camp fires, birds, a few other would-be heroes walking the road (LORE.md), animals in fields.
7. **It runs at 360 Hz.** Instanced and merged, LODs, culled by distance and fog; count it (`gl-probe.mjs`) and keep
   the frame under 2.8 ms on the owner's card where the zone is thickest.

## The kits (what exists; what is still to make)

- Houses and props assembled from the CC0 Quaternius MegaKit: `assets/models/house/*.glb` + `houses.json`,
  fences, the wagon, crates (`tools/blender/`).
- Island props already in the game (`shared/island-props.js`): boulders, the boat wreck.
- To make with Higgsfield (pictures ready in `tools/hf/raw/concept/` once fetched): windmill, orc tent, pier with a
  boat, stone arch; the elder (rigged).
- To draw by code (no credits): crop fields (rows, two or three crops, golden and green), haystacks, paths (dirt
  tracks into the ground's picture), flower patches, campfires with smoke, a well, signposts.
- Kits: farm (house + barn + fields + fences + haystacks + cart + path), orc camp (tents + fire + palisade + orcs),
  wolf den (rocks + bones + wolves), ruin (arch + stones + skeletons), pier (pier + boats + nets + a hut), shrine
  (stone + flowers), wayside (signpost + well + bench). The generator's POIs (`W.pois`: farm, quest, mark, boss, race,
  ghost, spring…) and the packs (`W.packs`) say where; a kit is chosen by the place's kind and its land.

## Proof

- The Sim knows every solid thing (walls in `W.solids`, added once at build), deterministic from the seed; tests:
  none on a road or in water, a car stops at a house, she walks round a fence, the island's tests pass.
- Pictures from the same camera as the concept art, side by side, for each of the four concept pictures; looked at,
  fixed, looked at again.
- `gl-probe.mjs` at the thickest place: draw calls, triangles, 0 shaders after the first frame.
- The owner plays it.
