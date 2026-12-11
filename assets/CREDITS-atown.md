# Credits: the abandoned town by the Tract, Old Brod (assets/tex/atown, assets/models/atown)

Every photograph below is from **Poly Haven** (https://polyhaven.com), licence **CC0 1.0** (public domain: no credit
is owed; it is given). They are fetched and regraded by `tools/textures/atown-tex.py` (the address of each file
comes from `https://api.polyhaven.com/files/<id>`, the file itself from `dl.polyhaven.org`); the raw downloads are
never kept in the game.

| Game file | Source asset | Author | Page | Map used | Licence |
|---|---|---|---|---|---|
| `tex/atown/plaster.jpg` | `rough_plaster_broken` | Rob Tuytel | https://polyhaven.com/a/rough_plaster_broken | Diffuse 1K | CC0 |
| `tex/atown/rubble.jpg` | `rubble` | Amal Kumar | https://polyhaven.com/a/rubble | Diffuse 1K | CC0 |
| `tex/atown/tiles.jpg` | `clay_roof_tiles_02` | Amal Kumar | https://polyhaven.com/a/clay_roof_tiles_02 | Diffuse 1K | CC0 |
| `tex/atown/planks.jpg` | `weathered_brown_planks` | Dimitrios Savva, Rico Cilliers | https://polyhaven.com/a/weathered_brown_planks | Diffuse 1K | CC0 |
| `tex/atown/asphalt.jpg` | `asphalt_02` | (as the port's: `CREDITS-harbour.md`) | https://polyhaven.com/a/asphalt_02 | Diffuse 1K | CC0 |
| `tex/atown/signs.webp` (the boards under the letters) | `weathered_brown_planks`, `rusty_metal_02` | Dimitrios Savva, Rico Cilliers; Rob Tuytel | https://polyhaven.com/a/rusty_metal_02 | Diffuse 1K | CC0 |

The town also wears two pictures of the ruined port (`tex/harbour/concrete.jpg`, `tex/harbour/rust.jpg`:
`CREDITS-harbour.md`).

Made here, no outside source:
- `tex/atown/signs.webp`, `signs.json`: «BROD», «KEEP OUT», the ivy, the weeds, a road's worn dash, drawn by
  `tools/textures/atown-tex.py` (letters in the font Anton, SIL Open Font Licence: only the drawn picture is in the
  game, not the font).
- `models/atown/atown.glb`: the fountain, the fallen water tower, the burnt-out car, the heaps of rubble, a roof's
  rafters, the signs, the road block, the dead lamp, built from numbers by `tools/blender/atown.py` (Blender as a
  Python module, `bpy`; SciPy for the broken blocks' shapes).

Nothing from ambientCG, Quaternius or Higgsfield was used.
