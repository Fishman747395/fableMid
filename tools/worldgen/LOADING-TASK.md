# LOADING-TASK: in the game within seconds (20 Nov, the loading agent)

The owner's goal: a player is IN the game seconds after opening the link. Her decision («variant A»): the look
(shaders, the painted style) stays as chosen at load and is built once at the start, as now; what is HEAVY to download
(detailed models, the creatures' models, the kits, villas, landmarks, chests, the effects' pictures, sounds) comes AFTER
the game started, in the background, with a small line top right («Догружаю детали… 63%»), each thing swapped in when
it has come, with no hitch (uploads a few a frame: first-sight.js; no shader built in play: the material kinds are
warmed at the start).

Phases
0. MEASURE before any change: headless Chrome, cable / fast 4G (9 Mbit, 20 ms) / slow 4G (1.6 Mbit, 150 ms), cold and
   warm cache: first frame, «can play», MB before play, every request before play, CPU of the map, shaders, uploads;
   what serve.js sends (compression, Cache-Control, ETag). Only reported, the deploy is not touched.
1. PLAN from the numbers: what the first frame needs, what may come later. Target: «can play» <= 5 s, fast 4G, cold.
2. BUILD: client/stream-loader.js (a queue by priority, few at a time, progress, the indicator), the heavy loaders
   put through it; compression and caching in serve.js (node's own zlib, no dependency).
3. PROOF: the same table after; gl-probe while the details arrive (0 shaders built in play, uploads spread); «Низкие»
   identical; the tests.

Rules: do not touch shared/worldgen/*, island-packs, island-stops, monsters (the glens agent's). Backups in
backups/loading-20nov/. No git writes, no deletes, no deploy. Progress: tools/headless/out/night/loading/PROGRESS.md.
