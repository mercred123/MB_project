export function initBasemaps(map) {
  const BASEMAPS = {
    EWI_OSM: {
      name: "EWI + OSM Vector",
      description: "Satellite + routes et labels vectoriels",
      maxZoom: 19,
    },
    EWI: {
      name: "Esri World Imagery",
      description: "Vue satellite mondiale",
      maxZoom: 19,
      maxNativeZoom: 19,
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      attribution:
        'Tiles © <a href="https://www.esri.com/">Esri</a> · Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    },
    osm: {
      name: "OpenStreetMap",
      description: "Classique",
      maxZoom: 19,
      maxNativeZoom: 19,
      url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    },
    topo: {
      name: "OpenTopoMap",
      description: "Relief et topographie",
      maxZoom: 19,
      maxNativeZoom: 17,
      url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
      attribution:
        '© <a href="https://opentopomap.org/">OpenTopoMap</a> · © OpenStreetMap contributors (CC-BY-SA)',
    },
    openhiking: {
      name: "OpenHikingMap",
      description: "Carte spécialisée randonnée",
      maxZoom: 19,
      maxNativeZoom: 18,
      url: "https://tile.openmaps.fr/openhikingmap/{z}/{x}/{y}.png",
      attribution:
        '<a href="https://wiki.openstreetmap.org/wiki/OpenHikingMap">© OpenHikingMap</a> · <a href="https://openmaps.fr/donate">Donation</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
    },
    EOX: {
      name: "EOX Sentinel-2 Cloudless",
      description: "Satellite mondial",
      maxZoom: 19,
      maxNativeZoom: 14,
      url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg",
      attribution:
        'EOxCloudless © <a href="https://eox.at/">EOX</a> · Contains modified Copernicus Sentinel data 2016',
    },
  };

  const layers = {};
  const basemapOptions = document.getElementById("basemapOptions");
  const ewiImagery = L.tileLayer(BASEMAPS.EWI.url, {
    maxZoom: BASEMAPS.EWI.maxZoom,
    maxNativeZoom: BASEMAPS.EWI.maxNativeZoom,
    attribution: BASEMAPS.EWI.attribution,
  });

  let osmVectorLayer = null;
  let osmVectorStylePromise = null;
  let activeBasemapKey = null;

  function getOsmVectorStyle() {
    if (!osmVectorStylePromise) {
      osmVectorStylePromise = fetch(
        "https://tiles.openfreemap.org/styles/liberty",
      )
        .then((response) => response.json())
        .then((style) => {
          style.layers = style.layers
            .filter(
              (layer) =>
                layer.type === "line" ||
                (layer.type === "symbol" && layer.layout?.["text-field"]),
            )
            .map((layer) => {
              if (layer.type !== "symbol" || !layer.layout) return layer;

              const layout = { ...layer.layout };

              [
                "icon-image",
                "icon-size",
                "icon-offset",
                "icon-rotate",
                "icon-anchor",
              ].forEach((property) => delete layout[property]);

              return { ...layer, layout };
            });

          return style;
        });
    }

    return osmVectorStylePromise;
  }

  async function addEwiOsmLayer() {
    if (!map.hasLayer(ewiImagery)) ewiImagery.addTo(map);

    if (!osmVectorLayer) {
      const style = await getOsmVectorStyle();

      osmVectorLayer = L.maplibreGL({
        style,
        interactive: false,
        pane: "maplibrePane",
      });

      osmVectorLayer.on("add", () => {
        osmVectorLayer
          .getMaplibreMap()
          ?.once("load", () => map.invalidateSize());
      });
    }

    if (activeBasemapKey === "EWI_OSM" && !map.hasLayer(osmVectorLayer)) {
      osmVectorLayer.addTo(map);
    }
  }

  Object.entries(BASEMAPS).forEach(([key, config], index) => {
    if (key !== "EWI_OSM") {
      layers[key] = L.tileLayer(config.url, {
        maxZoom: config.maxZoom,
        maxNativeZoom: config.maxNativeZoom ?? config.maxZoom,
        attribution: config.attribution,
      });
    }

    const label = document.createElement("label");
    label.className = "layer-choice";

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "basemap";
    radio.value = key;
    radio.checked = index === 0;
    radio.addEventListener("change", () => switchBasemap(key));

    const copy = document.createElement("span");
    copy.className = "choice-copy";

    const name = document.createElement("strong");
    name.textContent = config.name;

    const description = document.createElement("small");
    description.textContent = config.description;

    copy.append(name, description);
    label.append(radio, copy);
    basemapOptions.append(label);
  });

  async function switchBasemap(key) {
    if (key === activeBasemapKey) return;

    if (activeBasemapKey === "EWI_OSM") {
      map.removeLayer(ewiImagery);
      if (osmVectorLayer && map.hasLayer(osmVectorLayer)) {
        map.removeLayer(osmVectorLayer);
      }
    } else if (activeBasemapKey) {
      map.removeLayer(layers[activeBasemapKey]);
    }

    activeBasemapKey = key;

    if (key === "EWI_OSM") {
      await addEwiOsmLayer();
    } else {
      layers[key].addTo(map);
    }
  }

  switchBasemap("EWI_OSM");
}
