const MONT_BLANC = [45.8326, 6.8652];
const INITIAL_ZOOM = 9;

const map = L.map("map", {
  zoomControl: true,
  scrollWheelZoom: true,
  minZoom: 7,
  maxZoom: 19,
}).setView(MONT_BLANC, INITIAL_ZOOM);

const BASEMAPS = {
  osm: {
    name: "OpenStreetMap",
    description: "Carte classique",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    maxZoom: 19,
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },

  topo: {
    name: "OpenTopoMap",
    description: "Relief et topographie",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    maxZoom: 17,
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · style <a href="https://opentopomap.org/">OpenTopoMap</a> (CC-BY-SA)',
  },

  openhiking: {
    name: "OpenHikingMap",
    description: "Carte spécialisée randonnée",
    url: "https://tile.openmaps.fr/openhikingmap/{z}/{x}/{y}.png",
    maxZoom: 18,
    attribution:
      '<a href="https://wiki.openstreetmap.org/wiki/OpenHikingMap">© OpenHikingMap</a> · <a href="https://openmaps.fr/donate">❤️ Donation</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
  },
};

const layers = {};
const basemapOptions = document.getElementById("basemapOptions");

Object.entries(BASEMAPS).forEach(([key, config], index) => {
  layers[key] = L.tileLayer(config.url, {
    maxZoom: config.maxZoom,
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

const summitIcon = L.divIcon({
  className: "summit-icon-wrap",
  html: '<div class="summit-icon"><i class="fa-solid fa-mountain" aria-hidden="true"></i></div>',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
  popupAnchor: [0, -18],
});

L.marker(MONT_BLANC, {
  icon: summitIcon,
  title: "Mont-Blanc",
})
  .addTo(map)
  .bindPopup(
    '<div class="summit-popup"><strong>Mont-Blanc</strong><br><span>Sommet des Alpes · 4 805 m</span></div>',
  );

const itineraryFiles = [
  { file: "p1p2.gpx", name: "Étape 1 · P1 → P2", color: "#FF2900" },
  { file: "p2p3.gpx", name: "Étape 2 · P2 → P3", color: "#0008FF" },
  { file: "p3p4.gpx", name: "Étape 3 · P3 → P4", color: "#0AD100" },
  { file: "p4p5.gpx", name: "Étape 4 · P4 → P5", color: "#00E6FF" },
  { file: "p5p6.gpx", name: "Étape 5 · P5 → P6", color: "#FFB700" },
  { file: "p6p7.gpx", name: "Étape 6 · P6 → P7", color: "#FB00FF" },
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
