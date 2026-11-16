---
paths:
  - "client/**"
  - "index.html"
---
# client/: draws what the Sim has worked out

- **Decides nothing.** A view reads the Sim's state; the frame loop (`game.js`) steps the Sim in fixed steps and draws between two of them.
- **Every file here is this game's own.** The map's drawing (the city, the land, the roads, `rec.js`...) came from GTA MID, and it is fixed and improved here like the rest; never copy a file from GTAMID over one here (GTAMID is a read-only archive).
- **three.js is r160** (`vendor/three.module.js`). Check docs for r160, not the latest: APIs moved since.
- **UI text is Russian** in the code.
- **What leaves the picture is given back** to the video card (`CarView.drop()`): three.js frees nothing by itself.
- **Performance is felt, not tested.** A thing sent to the video card when the camera first turns to it is a hitch: everything in the scene is drawn once when it is made (`first-sight.js`); do not draw outside the scene's one `renderer.render()`.
- **The mouse is taken with `captureMouse()`** (`input.js`: raw moves), never with a bare `requestPointerLock()`: Chrome's own handling of the hidden cursor makes a steady turn stall and jump.
- **`node tools/page-test.js` runs the page's code in Node** (no video card): after a client change it must pass. It cannot see how the game LOOKS: look with `tools/headless/shots.mjs`, or ask the owner to open it, and say which you did.
