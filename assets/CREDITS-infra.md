# Credits: the infrastructure's models

The game's file is `assets/models/infra/infra.glb`, made by `tools/infra/build-models.py` from the models below
(every one changed: scaled to metres, turned, its triangles thinned, every face given one flat colour taken from
its material or its picture, the colours worn by one rule; no picture of theirs is in the game) and from pieces
built in that script out of boxes (the station's canopy and pumps, the billboard, sandbags, the road block, the
barrier, the booth, lamps, tents, stalls, graves, the crypt, the pylon, the pumping station, its basin and pipes,
the figures, the crops' rows). The signs (`assets/tex/infra/signs.webp`) are painted by `tools/infra/signs.py`:
nobody's picture.

Where the game shows it: the start screen's credit line (`index.html`, `.credit`) names the authors whose licence
asks for it; this file has the whole list. `README.md`, «Инфраструктура у дорог и вокруг Города Надежды».

## poly.pizza

| the game's part | the model | its author | its page | licence |
|---|---|---|---|---|
| `truck` | Cargo Truck | J-Toastie | https://poly.pizza/m/Fy3WI3uXNQ | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `tanker` | Truck Tank | KolosStudios | https://poly.pizza/m/64ayx6pW3O | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `cab` | Basic Semi-truck with spikes | WilliWam | https://poly.pizza/m/kGA4N3G7Jv | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `tower` | Guard Tower | Quaternius | https://poly.pizza/m/sbaM8I229r | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `bus-stop` | Bus Stop | Zsky | https://poly.pizza/m/OWczicNWhO | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `motel` | Hostel | Poly by Google | https://poly.pizza/m/e0NvYcgQABj | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `wreck-b, stack-2, stack-3, stack-4` | Broken Car | Quaternius | https://poly.pizza/m/Y67erogmR9 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `barn` | Barn | Quaternius | https://poly.pizza/m/vSqQNA7ez6 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `barn-big` | Big Barn | Quaternius | https://poly.pizza/m/q1N3xn2SpC | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `farmhouse` | Farm | Poly by Google | https://poly.pizza/m/5GDbUJV2vQb | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `greenhouse` | Greenhouse | J-Toastie | https://poly.pizza/m/exys3emjr1 | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `windmill` | Windmill | Poly by Google | https://poly.pizza/m/ctIRaIM3zXu | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `tractor` | Tractor | Poly by Google | https://poly.pizza/m/5TGoA5N14c5 | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `scarecrow` | Scarecrow | Poly by Google | https://poly.pizza/m/7qFs_DjjuVp | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `fence` | Fence | Quaternius | https://poly.pizza/m/e02PFKKhbr | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `water-tower` | Water Tower | Quaternius | https://poly.pizza/m/tMK8bhapAK | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `turbine` | Wind turbine | Poly by Google | https://poly.pizza/m/8Tke6WIyZtg | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `crane` | Crane | Max Hancock | https://poly.pizza/m/aZFdGwasy60 | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `garage` | Garage + Workshop | Richard A | https://poly.pizza/m/4IWDBFbcO9E | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `dumpster` | Dumpster | Quaternius | https://poly.pizza/m/PKsbolkZSr | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `debris` | Debris Pile | Quaternius | https://poly.pizza/m/WrIiMMxyEP | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

CC BY 3.0 asks that the author be named and the changes said: the authors are J-Toastie, KolosStudios, Zsky, Poly by Google, Max Hancock, Richard A; the changes are
the ones above. CC0 asks for nothing; its authors are named in thanks.

## Atomic Realm

**Atomic Realm — https://atomicrealm.itch.io/** : «Post-Apocalyptic» (free Starter pack) and «Gas Station» (free
pack). Their licence allows commercial use and changes, asks for this attribution and forbids giving the raw files
on: the raw packs are only in `tools/free-assets/` (not in git, not in the game's deploy), the game ships only
the parts made from them:

| the game's part | from |
|---|---|
| `pole` | Starter: `electric_pole_1` |
| `barrel`, `barrel-red` | Starter: `barrel` |
| `tyre` | Starter: `tire` |
| `crate` | Starter: `box_1` |
| `wreck` | Starter: `car` |
| `shop` (its walls) | Starter: `wall_1`, `wall_1_window_1`, `wall_1_window_2`, `wall_1_door_boarded`, `wall_1_brick` |
| `sheet-a`, `sheet-b`, `sheet-c` | Starter: `wall_metal_1`, `wall_metal_2`, `wall_concrete_metal` |
| `pallets` | Gas Station: `pallet_cluster_1` |
| `trestle` | Gas Station: `road_barrier` |
| `can` | Gas Station: `jerry_can_with_nozzle` |
