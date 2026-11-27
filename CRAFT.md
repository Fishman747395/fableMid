# The craft: how this game is made well

`VISION.md` says WHAT the game is; this file says HOW it is made well with agents. The rules come from a field guide,
«How to make games with AI», by a team that ships browser games built with agents, read against this game on 27 Nov
2026. Each rule is followed by where we stand: ✅ done, ⚠️ partly, ❌ missing, ⛔ not for us (and why).
**An agent reads this before a new system, a new asset, or anything called «ready for players».**

## 1. A target, not a vibe
- Find the look first (a real game, or a picture), then build to it: agents match pictures far better than words.
- «Like Rappelz» is not a spec; run speed, jump height, dash length, a blow's wind-up in seconds are.
  ✅ every tuning number is in `shared/config/*` with its unit.
- One frame of the look first, then every build checked beside it. ⚠️ No reference frame per land: pillar 3's
  gradient (shore → МИД) has no picture to be checked against.

## 2. Never let the agent fake an asset
- When a search finds nothing, an agent draws a box. A missing model is a task, never a cube that ships.
  ✅ «Higgsfield first» (`CLAUDE.md`).
- Image-to-3D beats text-to-3D: a clean front picture first, then the model.
  ✅ `nano_banana_pro` → `meshy_v7_image_to_3d` (heroes, creatures).
- People are rigged and given clips. ✅ Meshy's rigging. The guide's other source is Mixamo (free, thousands of
  clips): worth a try when Meshy has no clip we need (a new source: the owner decides).
- Hero props with moving parts are modelled in Blender. ✅ the cars, the villa, the palace (`tools/blender/`).

## 3. Where the good assets are
- More than one library; the licence checked per asset; one artist's packs for one look.
- Quixel Megascans: free for commercial use on Fab since Nov 2026 (Fab Standard Licence). Photoreal: fits the `fine`
  look's ground, rocks and ruins of the rotting lands, not the low look.
- Music: Kevin MacLeod (incompetech, CC BY: credit him on the start screen beside OpenStreetMap). Sound effects:
  Sonniss's GDC bundles (royalty free). Both keep the rule «never Higgsfield for sound».

## 4. One game, one look
- Two good assets in two styles make one unfinished game: match their detail, shading and outline.
  ⚠️ Our risk: Quaternius's low-poly packs, Higgsfield's models, the OSM city and the painted look side by side.
  Rule: a new asset is shot beside its neighbours (`hero-shots`, `monster-shots`, `city-shots`) before it is taken.
- The UI fits the world; pictures before words: icons, tiles, keycaps.
- Colours come from the subject (the zone: green shore → grey rot → the fire of МИД), not from a brand.
- **Never make it dark.** Night is a colour shift; a player who cannot see is annoyed, not scared.
  ⚠️ Pillar 3 says «darker towards МИД». Proposed reading (the owner to confirm): darker is colour, ruin, sky and
  creatures, never less to see; a creature's wind-up and a trick's warning stay readable in every land and at night.

## 5. Effects need acting
- Effects from AI video: each alone on black, cut into a flipbook, layered in code. ⚠️ We use still pictures of
  light (`tools/hf/light-pic.py`); a flipbook from a video on black is the next step for a spell that looks stuck.
- A spell's most convincing cue is its light sliding over the floor under it. ⚠️ We lay rings and circles on the
  ground (`archer-fx.js`, `healer-fx.js`, `juice-fx.js`), not a light that moves with the spell.
- Wind-up, freeze on hit, recovery; without them effects are stickers on a mannequin.
  ✅ `swing`, the held picture of `juice-fx.js`, a trick's `wind`.

## 6. The boring 10% makes it a game
- Before players: a loading screen ✅ (the splash's steps), a title card ✅ (FABLE), title music ❌ (no music at
  all: `PLAN.md` «Not done»), menu sounds ✅ (`menu.js`), full gamepad support ❌ (no `getGamepads` in `client/`).
- Controls shown for the gamepad and the keyboard. ⚠️ keyboard only (`index.html`).
- The same UI and sounds in every mode: alone, online, the old world.
- Warm the video card up a piece at a time. ✅ `first-sight.js`, `prewarm.js`, `fx-parts.js heat()`.
- In menus a held direction repeats: after 0.42 s, then every 0.12 s (with the gamepad).

## 7. Online
- The guide: deterministic, send only inputs, every page predicts, rolls back and replays (peer to peer).
  ⛔ Not ours as a whole: in an open world of packs, traffic and many players every page would simulate the whole
  world, and one desync breaks it for good. The server stays the only truth; her page foresees only her own game and
  replays her keys over each snapshot (`client/link.js`). What we share with it: a deterministic Sim, keys on the wire.
- Tick the match from a Worker, because a host's hidden tab drops to one tick a second.
  ⛔ Our host is a Node server, not a tab; a hidden player's tab is handled (`online-test.js` «a hidden tab»).
- Test with many tabs and fake lag: somebody leaves, reloads, joins late.
  ✅ a seeded bad network, a hidden tab, back with the same key. ⚠️ Not tested: a reload in the middle of a fight,
  the server restarting with players in.

## 8. Your agent can't play your game
- It cannot hold a controller or hear a sound: every number it picks is a guess until a person plays.
  Rule: an agent says «guessed» of a number nobody has felt yet.
- So the game tests itself: bots, an autopilot, a self-test that plays it through.
  ✅ `pace-bot.js` plays the first zone from the elder on; `glen-bot`, `villa-bot`, `density-bot` measure places.
  Next: its report (minutes to each level, deaths) compared with the last run before a release.
- Never trust an AI judge of motion (three passed a walk done backwards). ✅ physics, camera, look: a person looks.
- Measure what feels off. ✅ the F8 log's camera jerks and `долгий кадр`, `gl-probe.mjs`.

## 9. AI is cheap, taste isn't
- Budget in rounds, not tokens: a model or an effect takes 3–5 rounds of «more detail»; plan for them.
- Play the best game of the genre first (Rappelz's hunt, GTA's cars): one session before a system is designed
  changes more than ten rounds of tuning after it.

## 10. Show it, then open it
- Rebuild one mechanic everybody is watching: a short clip of it is the cheapest reach (our crashes are a candidate).
- No «AI-generated» label on real gameplay: people take the game for fake. Disclose AI assets where it is due
  (the credits, a store page), not over a gameplay video.
- Open what can be opened; for licensed assets a note tells agents where to get them. Never let a CC0-only rule
  make the game worse.

## Next, by value (proposed; the owner chooses)
1. Gamepad: walking, camera, blows, spells, the car; key hints for both; the menus' repeat (0.42 s, 0.12 s).
2. Music: the title, the field, a fight (Kevin MacLeod with credit, or the owner's choice).
3. Pillar 3's readability rule confirmed, and one reference frame per land.
4. A spell's light sliding over the ground (one class first); flipbook effects from video.
5. Online tests: a reload in the middle of a fight, a server restart with players in.
