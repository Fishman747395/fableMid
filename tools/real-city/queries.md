# OpenStreetMap exports of the real cities

The raw exports lie in `tools/real-city/osm/` (not in git: fetch them again with these). Fetch with overpass-turbo
(the API's own address refuses so long a query from the address bar, and its mirrors' gateways time out): open the
link, let it run, «Экспорт» → «Данные» → «необработанные данные OSM» → «загрузить».

The square is the map's: 5 km a side round 52.239998 N, 21.002299 E (`osm-places.mjs` ORIGIN).

## warsaw-places.json: shops, cafés, banks, hotels, sights, offices

```
[out:json][timeout:900][maxsize:1073741824];
(
  nwr["shop"](52.2175,20.9654,52.2625,21.0388);
  nwr["amenity"](52.2175,20.9654,52.2625,21.0388);
  nwr["tourism"](52.2175,20.9654,52.2625,21.0388);
  nwr["historic"](52.2175,20.9654,52.2625,21.0388);
  nwr["leisure"](52.2175,20.9654,52.2625,21.0388);
  nwr["office"](52.2175,20.9654,52.2625,21.0388);
  nwr["craft"](52.2175,20.9654,52.2625,21.0388);
);
out center tags;
```

Then `node tools/real-city/osm-places.mjs` → `shared/world/warsaw-places.js` (the signs; chains named by `brands.mjs`).

## warsaw-street.json: stops, trams, the metro, lamps, signals, advertising columns

```
[out:json][timeout:900][maxsize:1073741824];
(
  node["highway"~"^(bus_stop|street_lamp|traffic_signals|crossing)$"](52.2175,20.9654,52.2625,21.0388);
  nwr["railway"~"^(tram_stop|subway_entrance|station|platform)$"](52.2175,20.9654,52.2625,21.0388);
  nwr["public_transport"](52.2175,20.9654,52.2625,21.0388);
  nwr["advertising"](52.2175,20.9654,52.2625,21.0388);
  nwr["man_made"](52.2175,20.9654,52.2625,21.0388);
  node["barrier"~"^(bollard|fence|gate)$"](52.2175,20.9654,52.2625,21.0388);
);
out center tags;
```

Not used yet: the street's things are the next step.

## The metro and the Central station (warsaw-metro.json)

The lines M1 and M2 (their stations in order: the route relations' members), the tunnels, the entrances, the platforms,
the stations' buildings and what is mapped underground (level below 0) inside the map's square. In overpass-turbo:
Export → raw OSM data (JSON) → save as `tools/real-city/osm/warsaw-metro.json`.

```
[out:json][timeout:180];
relation["route"="subway"](52.15,20.85,52.35,21.15)->.lines;
.lines out body;
(
  way["railway"="subway"](52.2175,20.9656,52.2625,21.0390);
  node["railway"="subway_entrance"](52.2175,20.9656,52.2625,21.0390);
  nwr["station"="subway"](52.2175,20.9656,52.2625,21.0390);
  nwr["railway"="platform"](52.2175,20.9656,52.2625,21.0390);
  nwr["public_transport"="platform"]["subway"="yes"](52.2175,20.9656,52.2625,21.0390);
  nwr["railway"="station"](52.2175,20.9656,52.2625,21.0390);
  way["building"="train_station"](52.2175,20.9656,52.2625,21.0390);
  way["building"="transportation"](52.2175,20.9656,52.2625,21.0390);
  way["highway"~"steps|footway|corridor"]["level"~"^-"](52.2175,20.9656,52.2625,21.0390);
  way["indoor"](52.2175,20.9656,52.2625,21.0390);
);
out geom;
```

## The look of the houses (warsaw-look.json)

Their colours, roofs, materials, parts; and every address (its point and its number). In overpass-turbo: Export → raw OSM data (JSON) → `tools/real-city/osm/warsaw-look.json`.

```
[out:json][timeout:240];
(
  nwr["building"]["building:colour"](52.2175,20.9656,52.2625,21.0390);
  nwr["building"]["roof:colour"](52.2175,20.9656,52.2625,21.0390);
  nwr["building"]["roof:shape"](52.2175,20.9656,52.2625,21.0390);
  nwr["building"]["building:material"](52.2175,20.9656,52.2625,21.0390);
  nwr["building:part"](52.2175,20.9656,52.2625,21.0390);
);
out geom;
nwr["addr:housenumber"]["addr:street"](52.2175,20.9656,52.2625,21.0390);
out center tags;

```

## The streets' own things (warsaw-streets2.json)

Tram lines, the streets with their names, cobbles, cycleways, crossings, monuments, artworks, fountains, benches, kiosks, parks. In overpass-turbo: Export → raw OSM data (JSON) → `tools/real-city/osm/warsaw-streets2.json`.

```
[out:json][timeout:240];
(
  way["railway"="tram"](52.2175,20.9656,52.2625,21.0390);
  way["highway"]["name"](52.2175,20.9656,52.2625,21.0390);
  way["highway"]["surface"~"sett|cobblestone|paving_stones|unhewn_cobblestone"](52.2175,20.9656,52.2625,21.0390);
  way["highway"="cycleway"](52.2175,20.9656,52.2625,21.0390);
  way["cycleway"~"lane|track"](52.2175,20.9656,52.2625,21.0390);
  way["cycleway:right"~"lane|track"](52.2175,20.9656,52.2625,21.0390);
  way["cycleway:left"~"lane|track"](52.2175,20.9656,52.2625,21.0390);
  way["footway"="crossing"](52.2175,20.9656,52.2625,21.0390);
  node["highway"="crossing"](52.2175,20.9656,52.2625,21.0390);
  nwr["historic"~"memorial|monument"](52.2175,20.9656,52.2625,21.0390);
  nwr["tourism"="artwork"](52.2175,20.9656,52.2625,21.0390);
  nwr["amenity"~"fountain|bicycle_rental|bench|waste_basket|telephone|post_box|clock"](52.2175,20.9656,52.2625,21.0390);
  nwr["shop"="kiosk"](52.2175,20.9656,52.2625,21.0390);
  nwr["man_made"~"flagpole|street_cabinet"](52.2175,20.9656,52.2625,21.0390);
  nwr["leisure"~"playground|park"](52.2175,20.9656,52.2625,21.0390);
);
out geom;
```

## The tram routes (warsaw-trams.json)

Every tram line through the map's square, each way of it a relation: its tracks in order and its stops (role `stop`) and
platforms. In overpass-turbo: Export → raw OSM data (JSON) → `tools/real-city/osm/warsaw-trams.json`.

```
[out:json][timeout:300];
rel["route"="tram"](52.2175,20.9656,52.2625,21.0390);
out geom;
```
