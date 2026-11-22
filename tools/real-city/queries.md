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
