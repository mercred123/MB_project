import mountains from "./data/mountains.json" with { type: "json" };
import landmarks from "./data/landmarks.json" with { type: "json" };
import refuges from "./data/refuges.json" with { type: "json" };
import transportPoints from "./data/transports.json" with { type: "json" };

import "https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.0/dist/maplibre-gl.js";
await import("https://cdn.jsdelivr.net/npm/@maplibre/maplibre-gl-leaflet@0.1.4/dist/leaflet-maplibre-gl.js");

import { initMap } from "./scripts/map.js";
import { initBasemaps } from "./scripts/basemap.js";
import { initPoints } from "./scripts/points.js";
import { initItineraries } from "./scripts/itineraries.js";
import { initInterface } from "./scripts/interface.js";
import { initMaterials } from "./scripts/materials.js";
import { initTransports } from "./scripts/transports.js";

const { map, coordinatesDisplay } = initMap();
initBasemaps(map);

const toolsPanel = document.getElementById("toolsPanel");
const refreshMapSize = () => map.invalidateSize({ animate: false, pan: false });

initPoints({
  map,
  mountains,
  landmarks,
  refuges,
  transports: transportPoints,
  toolsPanel,
  refreshMapSize,
});

initItineraries(map, coordinatesDisplay);
initInterface(map);
initMaterials();
initTransports();
