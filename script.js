const MONT_BLANC = [45.8326, 6.8652];
const INITIAL_ZOOM = 9;

const map = L.map("map", {
  zoomControl: true,
  scrollWheelZoom: true,
  minZoom: 7,
  maxZoom: 19,
}).setView(MONT_BLANC, INITIAL_ZOOM);

const coordinatesDisplay = document.getElementById("coordinates");

function updateCoordinates(latlng) {
  if (!coordinatesDisplay) return;

  coordinatesDisplay.textContent = `${latlng.lat.toFixed(5)} | ${latlng.lng.toFixed(5)}`;
}

map.on("mousemove", function (e) {
  updateCoordinates(e.latlng);
});

map.on("move", function () {
  if (window.matchMedia("(hover: none)").matches) {
    updateCoordinates(map.getCenter());
  }
});

updateCoordinates(map.getCenter());

const BASEMAPS = {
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
    description: "Carte classique",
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
    description: "Satellite mondial · Résolution moyenne",
    maxZoom: 19,
    maxNativeZoom: 14,
    url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg",
    attribution:
      'EOxCloudless © <a href="https://eox.at/">EOX</a> · Contains modified Copernicus Sentinel data 2016',
  },

  OSM_ORTHO: {
    name: "OSM France Ortho HR",
    description: "Photographies aériennes · France uniquement",
    maxZoom: 21,
    maxNativeZoom: 21,
    url: "https://wms.openstreetmap.fr/tms/1.0.0/tous_fr/{z}/{x}/{y}",
    attribution:
      'Orthophotos © <a href="https://wms.openstreetmap.fr/">OpenStreetMap France</a>',
  },
};

const layers = {};
const basemapOptions = document.getElementById("basemapOptions");

Object.entries(BASEMAPS).forEach(([key, config], index) => {
  layers[key] = L.tileLayer(config.url, {
    maxZoom: config.maxZoom,
    maxNativeZoom: config.maxNativeZoom || config.maxZoom,
    attribution: config.attribution,
  });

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

const defaultBasemapKey = Object.keys(BASEMAPS)[0];
let activeBasemapKey = defaultBasemapKey;
layers[defaultBasemapKey].addTo(map);

function switchBasemap(key) {
  if (!layers[key] || key === activeBasemapKey) return;

  map.removeLayer(layers[activeBasemapKey]);
  layers[key].addTo(map);
  activeBasemapKey = key;
}

const pointIcons = {
  mountain: {
    icon: "fa-solid fa-mountain",
    color: "#FF2900",
  },

  refuge: {
    icon: "fa-solid fa-house",
    color: "#00BFFF",
  },

  interest: {
    icon: "fa-solid fa-flag",
    color: "#167e3e",
  },

  transport: {
    icon: "fa-solid fa-bus-simple",
    color: "#FFC107",
  },
};

function createPointIcon(type) {
  const config = pointIcons[type] || pointIcons.interest;

  return L.divIcon({
    className: "summit-icon-wrap",
    html: `
      <div class="summit-icon" style="
        border-color: ${config.color};
        color: ${config.color};
      ">
        <i class="${config.icon}" style="
          color: ${config.color};
        "></i>
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });
}

const pointsOfInterest = [
  {
    title: "Mont-Blanc",
    description: "Sommet des Alpes - 4 805 m",
    coordinates: [45.8326, 6.8652],
    icon: "mountain",
  },
  {
    title: "P1",
    description: "P1",
    coordinates: [45.89399, 6.79795],
    icon: "interest",
  },
  {
    title: "P2",
    description: "P2",
    coordinates: [45.92792, 6.82773],
    icon: "interest",
  },
  {
    title: "P3",
    description: "P3",
    coordinates: [45.96136, 6.88778],
    icon: "interest",
  },
  {
    title: "P4",
    description: "P4",
    coordinates: [46.01815, 6.9403],
    icon: "interest",
  },
  {
    title: "P5",
    description: "P5",
    coordinates: [46.023, 7.00481],
    icon: "interest",
  },
  {
    title: "P6",
    description: "P6",
    coordinates: [46.02991, 7.09311],
    icon: "interest",
  },
  {
    title: "Transport",
    description: "Transport",
    coordinates: [46.02817, 7.1436],
    icon: "transport",
  },
  {
    title: "Refuge",
    description: "Refuge 1",
    coordinates: [45.900556, 6.799444],
    icon: "refuge",
  },
  {
    title: "Refuge",
    description: "Refuge 2",
    coordinates: [45.938611, 6.800556],
    icon: "refuge",
  },
  {
    title: "Refuge",
    description: "Refuge 3",
    coordinates: [45.941111, 6.806389],
    icon: "refuge",
  },
  {
    title: "Refuge",
    description: "Refuge 4",
    coordinates: [45.922222, 6.829444],
    icon: "refuge",
  },
  {
    title: "Refuge",
    description: "Refuge 5",
    coordinates: [45.981667, 6.891944],
    icon: "refuge",
  },
  {
    title: "Refuge",
    description: "Refuge 6",
    coordinates: [45.995000, 6.927778],
    icon: "refuge",
  },
  {
    title: "Refuge",
    description: "Refuge 7",
    coordinates: [46.001667, 6.947500],
    icon: "refuge",
  },
  {
    title: "Refuge",
    description: "Refuge 8",
    coordinates: [46.026667, 6.970000],
    icon: "refuge",
  },
  {
    title: "Refuge",
    description: "Refuge 9",
    coordinates: [46.030000, 6.976667],
    icon: "refuge",
  },
  {
    title: "Refuge",
    description: "Refuge 10",
    coordinates: [46.022778, 7.004722],
    icon: "refuge",
  },
  {
    title: "Refuge",
    description: "Refuge 11",
    coordinates: [46.020000, 7.011111],
    icon: "refuge",
  },
  {
    title: "Refuge",
    description: "Refuge 12",
    coordinates: [46.029722, 7.093056],
    icon: "refuge",
  },
  {
    title: "Refuge",
    description: "Refuge 13",
    coordinates: [46.035000, 7.099722],
    icon: "refuge",
  },
];

pointsOfInterest.forEach((point) => {
  L.marker(point.coordinates, {
    icon: createPointIcon(point.icon),
    title: point.title,
  }).addTo(map).bindPopup(`
        <div class="summit-popup">
            <strong>${point.title}</strong><br>
            <span>${point.description}</span>
        </div>
    `);
});

const itineraryFiles = [
  { file: "p1p2.gpx", name: "Étape 1 · P1 → P2", color: "#FF2900" },
  { file: "p2p3.gpx", name: "Étape 2 · P2 → P3", color: "#FF2900" },
  { file: "p3p4.gpx", name: "Étape 3 · P3 → P4", color: "#FF2900" },
  { file: "p4p5.gpx", name: "Étape 4 · P4 → P5", color: "#FF2900" },
  { file: "p5p6.gpx", name: "Étape 5 · P5 → P6", color: "#FF2900" },
  { file: "p6p7.gpx", name: "Étape 6 · P6 → P7", color: "#FF2900" },
];

const itineraryBounds = L.latLngBounds([MONT_BLANC]);
const itineraryGroup = L.featureGroup().addTo(map);

async function loadItinerary(itinerary) {
  const url = "MB_Itin%C3%A9raires/" + itinerary.file;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} pour ${itinerary.file}`);
  }

  const gpxText = await response.text();
  const xml = new DOMParser().parseFromString(gpxText, "application/xml");

  if (xml.querySelector("parsererror")) {
    throw new Error(`GPX invalide : ${itinerary.file}`);
  }

  const trackPoints = Array.from(xml.getElementsByTagNameNS("*", "trkpt"));
  const routePoints = Array.from(xml.getElementsByTagNameNS("*", "rtept"));
  const points = (trackPoints.length ? trackPoints : routePoints)
    .map((point) => [
      Number(point.getAttribute("lat")),
      Number(point.getAttribute("lon")),
    ])
    .filter(([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon));

  if (points.length < 2) {
    throw new Error(`Aucun tracé GPS exploitable dans ${itinerary.file}`);
  }

  const line = L.polyline(points, {
    color: itinerary.color,
    weight: 5,
    opacity: 0.92,
    lineCap: "round",
    lineJoin: "round",
  }).addTo(itineraryGroup);

  line.bindPopup(
    '<div class="track-popup"><strong>' +
      itinerary.name +
      "</strong><br><span>" +
      points.length +
      " points GPS</span></div>",
  );

  itineraryBounds.extend(line.getBounds());
}

Promise.allSettled(itineraryFiles.map(loadItinerary)).then((results) => {
  const failures = results.filter((result) => result.status === "rejected");

  failures.forEach((failure) => {
    console.error("Erreur de chargement GPX :", failure.reason);
  });

  if (itineraryBounds.isValid()) {
    map.fitBounds(itineraryBounds, {
      padding: [34, 34],
      maxZoom: 9,
    });
  }
});

const settingsButton = document.getElementById("settingsButton");
const settingsPanel = document.getElementById("settingsPanel");

function setSettingsOpen(open) {
  settingsPanel.hidden = !open;
  settingsButton.setAttribute("aria-expanded", String(open));
}

settingsButton.addEventListener("click", () => {
  setSettingsOpen(settingsPanel.hidden);
});

document.getElementById("closeSettings").addEventListener("click", () => {
  setSettingsOpen(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setSettingsOpen(false);
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".settings")) {
    setSettingsOpen(false);
  }
});
