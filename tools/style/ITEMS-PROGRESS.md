# Items (gold samples): progress note

Workspace: /home/claude/items-agent (venv: `uv venv -p 3.11 .venv; uv pip install bpy numpy pillow` -> bpy 5.0.1).
Script: tools/blender/items.py (copy here: items.py). Run: `.venv/bin/python tools/blender/items.py [slot ...] [--shots]`.

## Technique (decided, being written)
No sculpt / no Cycles bake. Every part is a PARAMETRIC PATCH f(u,v)->point (a swept tube, a dome, an orb), built at
low resolution as real geometry (<= 3k tris an item). The carving is PAINTED AS A HEIGHT MAP in the patch's own
rectangle of one 512 px atlas (swirls = tapered spirals stamped with PIL, blurred into round ridges, numpy only), and
from that height the script computes analytically: the tangent-space normal map (height gradient / true metres per
texel of the patch), the base colour (gold ramp groove->ridge by height + cavity, enamel fields), and
metal/roughness. So relief costs no triangles and no baking rays. Silhouette ornament (curls, prongs, spikes, rims)
is real low-poly swept tubes. The heart is a separate object "heart": an orb with a painted nebula (emissive).
Body material is double-sided (thin shells need no inner wall).

## State
- [x] core (atlas, canvas, patch, sweep, orb, export, render)
- [x] ring (gold/crit.glb, 1812 tris, ~150 KB)  - [x] helmet (gold/hp.glb, 1996 tris, 146 KB)  - [ ] amulet - [ ] breastplate - [ ] boots - [ ] bow
- [ ] sheet-gold.png  - [ ] ground-gold.png

## Round 1 seen (sheet-gold.png): the technique works; ring+helmet build+render in ~60 s for both (2 CPUs).
Weak: heart blown white (glow/bloom too strong: lowered glow 3->1.5), things small in frame (camera nearer),
carving on the ring's band too fine to read (raise `relief`, make vine curls bigger: `c.vine(... r, w ...)`).
Next: amulet (regen), breastplate (armor), boots (speed), bow (dmg) as new functions + rows in SLOTS, built from the
same helpers: sweep() tubes, B.patch() domes/sheets, collar(), curl(), orb(), spark(); then ground shot.

## Round 2 seen (sheet-gold.png, shot-gold-crit.png, shot-gold-hp.png) - STOPPED HERE (budget)
Added `Canvas.filigree()` (a dense ground of small touching curls): the ring's band and the helmet's lower half now
read as carved all over. gold/crit.glb 1812 tris 124 KB; gold/hp.glb 1996 tris 155 KB (3 JPEG 512 px: colour,
normal, metal/rough + a 256 px heart). Both build + render (640 px, 48 samples, denoised) in ~60 s together.

Still weak (honest):
- ring: the two big flame tongues read as tentacles/horns; shorten, flatten (`curl(..., flat=)`), hug the orb.
  The inside of the band takes the mid-gold flat colour; fine.
- helmet: the dome's flame tongues are soft blobs (narrow them, raise amp); upper dome above the band has no
  filigree; crown points are plain blades (give each a carved vein + curl tip); no crest.
- heart: nebula swirl reads only as a blue-violet-white marble; the core is too white (lower the `0.9*exp` core
  term in nebula(), raise star count), sparks are plain crosses.
- Silhouette of carving is flat at grazing edges (normal map only), expected with this technique.
- NOT checked in three.js. The game has no environment map (kit.py: "metal looks black"): metalness 1 will look
  dark there. Either give the scene a small PMREM environment, or bake with metal < 1 (make `metal` a RARITY
  number multiplied into `metal` in Canvas.done). Tangents are exported (export_tangents) for the normal map.

Left to do: amulet (regen), breastplate (armor), boots (speed), bow (dmg): a function each + a row in SLOTS;
the 3x2 sheet then comes by itself (`sheet()`); the ground shot (six on green ground, camera 6 m away, a 1.8 m
dummy for scale) is not written. Sketches:
- amulet: collar()+orb() big heart, a carved flat ring frame (sweep closed circle, ra small rb wide), 12 sun rays
  (curl, flat<1), bail + chain = small closed sweeps (links) along an arc.
- breastplate: closed sweep-like torso patch f(U,V) (ellipse section, top edge height by azimuth, like helmet's
  edge()), pauldrons = dome patches, heart mid-chest with collar, big mirrored vines from the heart.
- boots: sweep along an L-shaped path (shaft -> toe) with ra/rb arrays, rim rope at top, curl() wings at the ankle,
  small orb at the instep; mirror for the second boot.
- bow: two limbs = sweep along bez() with tapering flat section, tips as spiral curls, collar+orb in the riser,
  string = thin 3-sided sweep.

## 29 Nov, night: all six slots, all five rarities
`items.py` builds 30 models into `assets/models/item/<rarity>/<slot>.glb` (bpy 5.3, about a second each; the atlases
go through a temp folder, nothing but the `.glb` is left in assets). New: `blade`, `breastplate`, `boots`, `amulet`;
`RARITY` rows white, green, blue, red, gold with `rich` (how much stands out of the silhouette) and `shine` (the
metal's share, under 1: the lowest graphics mirror no sky); `orb()` gives a white thing a boss of its metal in the
heart's place. Triangles 792..2292, files 70..191 KB. The sheet (a row a rarity): `SHOTS=<folder> PX=320 SAMPLES=16
python3 tools/blender/items.py --shots` (two minutes). In the game: `client/item-models.js` (PLAN.md «Stage 1, items 2–4»).
Still weak: the ring's and helmet's notes above but the tongues (shortened, by `rich`); the blade's face is plain
between its fuller and its edges; the pauldrons read as discs from the front; the boots' toes are round.
