# Credits: the ruined port of Тихая Гавань (assets/tex/harbour, assets/models/harbour)

Every photograph below is from **Poly Haven** (https://polyhaven.com), licence **CC0 1.0** (public domain: no credit
is owed; it is given). They are fetched and regraded by `tools/textures/harbour-tex.py` (the address of each file
comes from `https://api.polyhaven.com/files/<id>`, the file itself from `dl.polyhaven.org`); the raw downloads are
never kept in the game.

| Game file | Source asset | Page | Maps used | Licence |
|---|---|---|---|---|
| `tex/harbour/asphalt.jpg`, `asphalt-n.jpg` | `asphalt_02` | https://polyhaven.com/a/asphalt_02 | Diffuse 2K, nor_gl 1K | CC0 |
| `tex/harbour/concrete.jpg`, `concrete-n.jpg` | `dirty_concrete` | https://polyhaven.com/a/dirty_concrete | Diffuse 1K, nor_gl 1K | CC0 |
| `tex/harbour/rock.jpg`, `rock-n.jpg` | `rock_face_03` | https://polyhaven.com/a/rock_face_03 | Diffuse 1K, nor_gl 1K | CC0 |
| `tex/harbour/rust.jpg` | `rust_coarse_01` | https://polyhaven.com/a/rust_coarse_01 | Diffuse 1K | CC0 |
| `tex/harbour/hull.jpg` | `rusty_metal_02` | https://polyhaven.com/a/rusty_metal_02 | Diffuse 1K | CC0 |
| `tex/harbour/signs.webp` (the shutter's cell, the grime of every sign) | `rusted_shutter`, `dirty_concrete`, `rust_coarse_01` | https://polyhaven.com/a/rusted_shutter | Diffuse 1K | CC0 |

Made here, no outside source:
- `tex/harbour/signs.webp`, `signs.json`: the signs, the mural, ivy, grass, litter, drawn by `tools/textures/harbour-tex.py`
  (letters in the font Anton, SIL Open Font Licence: only the drawn picture is in the game, not the font).
- `tex/harbour/skyline.webp`: Город Надежды far off, drawn by the same script.
- `models/harbour/harbour.glb`: every model of the port, built from numbers by `tools/blender/harbour.py` (Blender
  as a Python module, `bpy`; SciPy for the rocks' shapes).

Looked at and not used (downloaded to a scratch folder only): `road_damaged`, `asphalt_04`, `aerial_asphalt_01`,
`cracked_concrete`, `cracked_concrete_wall`, `concrete_wall_008`, `precast_concrete_wall`, `concrete_slab_wall`,
`concrete_debris`, `rusty_painted_metal`, `rock_boulder_cracked`, `rock_wall_08`, `rock_wall_10`, `dark_rock`,
`rock_face`, `gray_rocks`, `seaside_rock`, `lichen_rock`, `rock_06`, `rock_surface`, `concrete_moss`, `mossy_rock`,
`slate_floor_02`, `corrugated_iron_02` (all Poly Haven, CC0). Nothing from ambientCG or Quaternius was needed.
