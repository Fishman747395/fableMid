# Grapelz: the vision (design pillars)

GtaMidFable is meant to end as **Grapelz**: Rappelz + GTA + Cyberpunk + Legend of YMIR, **as a crypto game**.
- **Rappelz:** as many of its mechanics as we can take (the hunt in the fields, pets that fight, taming by cards,
  enchanting that glows, dungeons, mounts), made ours: our world, our art, expressed in crypto. Its mechanics, not
  its names, assets or look: Grapelz must not be a copy of Rappelz.
- **GTA:** cars (call, drive, crash, collect), freedom, the scene-like talks. **No police** (the owner, 20 Nov).
- **Cyberpunk:** the island is a city (the owner, 8 Dec). The game begins in one big neon city, Город Надежды (its
  centre's alleys, an avenue with an overpass, a market, a port), and houses stand over the whole map: suburbs,
  works, ruins. The look is anime cyberpunk at night: tall walls close to the street, layers of signs and screens,
  shop windows lit from inside, wet streets mirroring them (the target frames and the plan: the canvas «Grapelz —
  киберпанк-город: целевые кадры»). Every text in the world (signs, screens, shop names) is English; the game's
  interface keeps its own languages. Cars, not flying ones, everywhere.
- **Legend of YMIR:** how a crypto MMORPG pays: an in-game currency with value, big fights of players as the end game.
- **Fortnite:** only how a thing drops (pillar 1): its colour, its beam, its model seen on the ground.

**Every agent reads this before work.** Every new feature is checked against the pillars: a feature that serves none
is not built; a feature that breaks one is changed or dropped. When a pillar and a task clash, ask the owner.

## The seven pillars, in the owner's order

### 1. Every kill is a loot moment (the first priority)
The dopamine of the game. A creature dies and things burst out of it, as in Fortnite: each lies on the ground as
**its own model** (a sword is a sword), turning, with a beam and a glow of its rarity's colour seen from afar, its
sound by rarity, its name and rarity over it when near; picked with no fuss. Then the card of the thing (its model,
its numbers, better or worse than what she wears) and **the thing on the hero** (the weapon in her hand, wings or a
cloak, an aura, the glow of enchanting). A thing with no look of its own is not finished. Our five rarities stay
(white, green, blue, red, gold): readable at a glance.

### 2. Hunt, don't commute
The world is big (~340 km² of land), but riding from camp to camp is not play. The fields are the city's empty
places: waste lots, yards, works and ruins between the houses, full of creatures to cut through (tamed as before),
on every way between places; the centre where she begins has none; something worth stopping for is ≤ 15 s away on foot and ≤ 30 s by car or
mount, on 90 % of the land she can reach (proved by a density map, not by a count of things). The car and the mount
carry her between hunts, through the hunt, never past an empty field.

### 3. The closer to МИД, the darker the world
We came into a zone that rots towards МИД: at the shore the city is lit and alive (the neon centre, the port);
every land nearer to МИД is a city more broken, darker, more horrible (worn suburbs, a dead city in the rot, broken
neon flickering red), its creatures stronger, its sky heavier; МИД itself is the heart of the
nightmare (Bane, the Night Terror, and his six riders of fire: `LORE.md`). The colour, the plants, the ruins, the
weather and the creatures all follow this one gradient. It replaces the police: the threat is the zone.

### 4. Rappelz's mechanics, our skin
Take its systems as fully as we can: pets that fight and grow, taming by cards (`README` «Приручение и карты»),
enchanting with a glow (`shared/enchant.js`), dungeons, field bosses, mounts, the hunt as the core loop. Each one is
written here on our Sim, with our names and our art, and says what of it is a crypto thing (pillar 6).

### 5. Cars are a pillar, not a taxi
Cars stay central: called by C, driven with real crashes, collected as cards, upgraded, looking Cyberpunk. The city
drives: avenues, overpasses, streams of cars. A car can
fight its way through a field (run creatures over, carry her into the hunt), not only drive her past it.

### 6. Value comes from what a bot cannot farm
Crypto's rule. Common creatures give XP and common things; **what has value** (the currency, rare things, rare
cards, rare cars) comes from what is hard to bot: dungeons, field bosses, events, personal chests, play together,
fights between players. The server is the only source of truth for everything of value (`server/room.js`); a thing
of value lives in the player's record on the server, never only in the browser. No agent ever signs or sends a
transaction, nor touches a wallet's keys: the owner does.

### 7. Together is faster
Online first: one world shared by all (`shared/herd.js`); friends level faster and more fun together; big fights of
players as the end game (as YMIR's server battles); the goal of the world: level 100 and, with comrades, the fall of
Bane in МИД.

## The check for a new feature
1. Which pillar does it serve? (none: do not build it)
2. Does it break one? (an empty stretch, a thing with no look, value a bot can farm, a rule only in the browser,
   a district near МИД as lit and alive as at the shore)
3. How is it proved by something other than us: a test, a bot's number, a density map, the owner's play?
4. Does it work online, or is the online part named as the next step?

## Where the game stands against the pillars (20 Nov)
| Pillar | Built | Gap |
|---|---|---|
| 1 Loot moment | five tiers, drops and chests drawn by rarity (a gem or a card), weapon glow by enchanting | no model of the thing on the ground, no beam, no card with its model, nothing seen on the hero but the glow |
| 2 Hunt, don't commute | the island, roads, 40 stops, villas, glens, chests; the car by C | thin fields: ~1–2 min of running between things in lands 1–20; play is riding camp to camp; no mounts; no density map |
| 3 Darker towards МИД | lands by level in bands towards МИД, tiers by land | the look does not darken by land; no gradient of plants, ruin, sky |
| 4 Rappelz mechanics | taming by cards, pets with skills, enchanting, dungeons | pets and taming not online; no mounts; no field bosses |
| 5 Cars | cars, crashes, the car by C, online too | no collection, no upgrades, no fighting from a car in the hunt, no Cyberpunk look |
| 6 Value bots cannot farm | the server decides; personal chest loot | things are not kept on the server yet (decided 20 Nov: they will be); no currency rules for this game |
| 7 Together | shared creatures, players' cars, tasks counted for all | no parties; no fights of players as an end game |

Police: built on the old map (`shared/police.js`), not part of Grapelz: it is not carried to the island.

## Open decisions (the owner's)
- What is on-chain: only the wallet's login; the currency as a reward; things, pets and cars as NFTs to sell; all.
- The start as a small dense «trainee's» zone (levels 1–10) before the big lands: yes or no.
- Transport besides the car: mounts (pets one rides) or teleports between villages, which first.
- The townsfolk as races of their own (cyborgs, droids, aliens: the canvas's frame 5): later, the owner's word.
