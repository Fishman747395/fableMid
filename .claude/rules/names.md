---
paths:
  - "client/**"
  - "shared/**"
---
# Names the tests read

- **Never name a local variable `W`.** In this project `W` is the map: `tools/map-asks-test.js` reads every `W.x` in
  `client/` and `shared/` as a question to the map and fails when neither map answers it (a local `W` for «what it
  was» in `boss-act.js` and for the walk clip in `monster-rig.js` broke it on 29 Nov). Name it for what it is.
