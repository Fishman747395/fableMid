# The things' style (VISION.md pillar 1: every kill is a loot moment)

The one look every thing of the six slots shares, so that a sword, a ring and boots on the ground read as one game.
The owner chose it on 20 Nov from references. **The pictures in `refs/` are other people's (some made by AI): they
show the direction only, never go into the game, never are copied shape for shape.** Our models are made here, by
scripts in Blender (`tools/blender/`), so that every thing is ours (pillar 6: things may become NFTs).

## References
- `refs/swords.png`: Elemental Swords (Sketchfab, by Discover after @kyrin21's concept): flowing, asymmetric
  silhouettes, saturated colour, parts that glow; each blade one element.
- `refs/rings.png`: nine rings (the owner: «неплохо»): a band of deeply carved, swirling metal (copper, silver, gold)
  and a domed orb set in it that glows from inside, a nebula swirling in it.

## The shared language
- **Carved metal + a glowing heart.** Every thing is ornate carved metal (swirls, flames, waves) holding a crystal or
  an orb that glows from inside (emissive, a swirl in it). The heart is what tells the rarity.
- **One element a rarity** (our five tiers keep their colours, `config/bestiary.js TIER`):

| Rarity | Metal | Heart and element |
|---|---|---|
| white | plain dull steel, light carving | no heart, no glow |
| green | bronze | nature: emerald, leaves, vines in the carving |
| blue | silver | ice and crystal: a blue orb, frost on the edges, cold glow |
| red | copper | fire and lava: an orange core, glowing cracks |
| gold | gold | sun and cosmos: a violet-blue orb with stars, a halo, sparks |

- **Readable from afar.** On the ground a thing is drawn bigger than in the hand (a ring the size of a fist, a helmet
  of a head), turning, with its rarity's beam; its silhouette alone says what it is (a sword, a ring, a boot).

## The six slots (`config/bestiary.js SLOTS`)
| Slot | Thing | How the language falls on it |
|---|---|---|
| dmg | the class's weapon (the archer's bow, the assassin's daggers, the healer's sceptre) | the swords' silhouettes; the heart in the guard, the grip or the bow's middle |
| hp | helmet | a carved crown or visor; the heart on the brow |
| armor | breastplate | carved plates; the heart in the middle of the chest |
| speed | boots | carved greaves, wings or flames at the ankle; small hearts at the buckles |
| crit | ring | as `refs/rings.png` |
| regen | amulet | a carved frame on a chain; the biggest heart of all |

## Technical (settled: `ITEMS-PROGRESS.md`; all thirty are built, `tools/things-test.js` holds the budget)
- A `.glb` a thing and a rarity, made by one Blender script from one table (slot × rarity), the glowing heart a mesh
  of its own (so the page can make it glow: `client/glow.js`) and its colour from `TIER`.
- Budget, first guess: ≤ 3 k triangles a thing, one 512 px picture; measured by `gl-probe.mjs` with 30 things on the
  ground.
- First step: one sample a slot at gold, pictured (`tools/hf/preview.py`-like sheet), shown to the owner before the
  rest are made.
