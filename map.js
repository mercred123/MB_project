import mountains from "./data/mountains.json" with { type: "json" };
import landmarks from "./data/landmarks.json" with { type: "json" };
import refuges from "./data/refuges.json" with { type: "json" };
import transports from "./data/transports.json" with { type: "json" };
import "https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.0/dist/maplibre-gl.js";
await import("https://cdn.jsdelivr.net/npm/@maplibre/maplibre-gl-leaflet@0.1.4/dist/leaflet-maplibre-gl.js");

const MONT_BLANC = [45.8326, 6.8652];
const INITIAL_ZOOM = 12;
const SELECTED_ITINERARY_COLOR = "#16a34a";

const map = L.map("map", {
  zoomControl: false,
  scrollWheelZoom: true,
  minZoom: 2,
  maxZoom: 19,
}).setView(MONT_BLANC, INITIAL_ZOOM);

map.createPane("maplibrePane").style.zIndex = "350";

const coordinatesDisplay = document.getElementById("coordinates-display");

function updateCoordinates(latlng) {
  if (coordinatesDisplay) {
    coordinatesDisplay.textContent = `${latlng.lat.toFixed(5)} | ${latlng.lng.toFixed(5)}`;
  }
}

map.on("mousemove", ({ latlng }) => updateCoordinates(latlng));

let coordinateFrame = null;

map.on("move", () => {
  if (!window.matchMedia("(hover: none)").matches || coordinateFrame !== null)
    return;

  coordinateFrame = requestAnimationFrame(() => {
    updateCoordinates(map.getCenter());
    coordinateFrame = null;
  });
});

updateCoordinates(map.getCenter());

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
      osmVectorLayer.getMaplibreMap()?.once("load", () => map.invalidateSize());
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

const pointIcons = {
  mountain: {
    icon: "fa-solid fa-mountain-sun",
    color: "#f06435",
    label: "Sommet",
  },
  refuge: {
    icon: "fa-solid fa-house",
    color: "#159bd1",
    label: "Refuge",
  },
  interest: {
    icon: "fa-solid fa-location-dot",
    color: "#239b68",
    label: "Point d'intérêt",
  },
  transport: {
    icon: "fa-solid fa-bus-simple",
    color: "#d99b18",
    label: "Transport",
  },
  ville: {
    icon: "fa-solid fa-city",
    color: "#ad69cf",
    label: "Ville",
  },
};

function createPointIcon(type) {
  const config = pointIcons[type] || pointIcons.interest;

  return L.divIcon({
    className: "summit-icon-wrap",
    html: `
      <div class="summit-icon" style="--marker-color:${config.color}" title="${config.label}">
        <i class="${config.icon}"></i>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -15],
  });
}

const pointsOfInterest = [
  ...mountains,
  ...landmarks,
  ...refuges,
  ...transports,
];

function escapeHTML(value = "") {
  return String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[char],
  );
}

function getPointCoordinates(point) {
  const coordinates = Array.isArray(point.coordinates)
    ? point.coordinates
    : [point.latitude, point.longitude];

  if (coordinates.some((value) => value == null || value === "")) return null;

  const [lat, lng] = coordinates.map(Number);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  )
    return null;

  return [lat, lng];
}

const markersByPoint = new Map();

function displaySleepRefuges() {
  const list = document.getElementById("sleepRefugesList");
  if (!list) return;

  const sleepRefuges = refuges.filter((refuge) => refuge.sleephere === true);

  list.innerHTML = sleepRefuges.length
    ? sleepRefuges
        .map((refuge) => {
          const coordinates = getPointCoordinates(refuge);

          return `
          <article class="sleep-refuge-card">
            <div class="sleep-refuge-content">
              <div class="sleep-refuge-top">
                <div class="sleep-refuge-icon"><i class="fa-solid fa-bed"></i></div>
                <div class="sleep-refuge-title">
                  <h3>${escapeHTML(refuge.title)}</h3>
                  <span>${escapeHTML(refuge.description || "Hébergement de montagne")}</span>
                </div>
              </div>

              <div class="sleep-refuge-infos">
                <div class="sleep-refuge-info">
                  <i class="fa-solid fa-users"></i>
                  <span>${escapeHTML(refuge.capacity ?? "—")} places</span>
                </div>
              </div>

              <div class="sleep-refuge-actions">
                <button class="sleep-refuge-locate" type="button"
                  data-lat="${coordinates?.[0] ?? ""}"
                  data-lng="${coordinates?.[1] ?? ""}">
                  <i class="fa-solid fa-location-dot"></i>
                  Voir sur la carte
                </button>

                ${
                  refuge.website
                    ? `
                  <a href="${escapeHTML(refuge.website)}" target="_blank"
                    rel="noopener noreferrer" class="sleep-refuge-website">
                    <i class="fa-solid fa-arrow-up-right-from-square"></i>
                  </a>`
                    : ""
                }
              </div>
            </div>

            ${
              refuge.image
                ? `
              <div class="sleep-refuge-image">
                <img src="${escapeHTML(refuge.image)}"
                  alt="Photo de ${escapeHTML(refuge.title)}" loading="lazy">
              </div>`
                : ""
            }
          </article>
        `;
        })
        .join("")
    : '<p class="sleep-refuges-empty">Aucun hébergement disponible.</p>';

  list.querySelectorAll(".sleep-refuge-locate").forEach((button) => {
    button.addEventListener("click", () => {
      const lat = Number(button.dataset.lat);
      const lng = Number(button.dataset.lng);

      const refuge = refuges.find((item) => {
        const coordinates = getPointCoordinates(item);
        return coordinates?.[0] === lat && coordinates?.[1] === lng;
      });

      if (!refuge) return;

      const marker = markersByPoint.get(refuge);

      refreshMapSize();

      setTimeout(() => {
        const isMobile = window.matchMedia("(max-width: 768px)").matches;

        const panelWidth = toolsPanel.hidden
          ? 0
          : toolsPanel.getBoundingClientRect().width;

        const offsetX = isMobile ? 0 : panelWidth / 2;

        map.flyTo([lat, lng], 16, {
          duration: 1.2,
          animate: true,
        });

        map.once("moveend", () => {
          if (offsetX) {
            map.panBy([-offsetX, 0], {
              animate: true,
              duration: 0.4,
            });
          }

          if (marker) {
            marker.openPopup();
          }
        });
      }, 100);
    });
  });
}

const MONTH_INDEX = {
  janvier: 0,
  janv: 0,
  février: 1,
  fevrier: 1,
  févr: 1,
  fevr: 1,
  mars: 2,
  avril: 3,
  avr: 3,
  mai: 4,
  juin: 5,
  juillet: 6,
  juil: 6,
  août: 7,
  aout: 7,
  septembre: 8,
  sept: 8,
  octobre: 9,
  oct: 9,
  novembre: 10,
  nov: 10,
  décembre: 11,
  decembre: 11,
  déc: 11,
  dec: 11,
};

const MONTH_LENGTHS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const MONTH_STARTS = MONTH_LENGTHS.map((_, index) =>
  MONTH_LENGTHS.slice(0, index).reduce((sum, days) => sum + days, 0),
);

function getGuardedMonths(periods = []) {
  const guarded = new Set();

  for (const period of periods) {
    const matches = [
      ...String(period)
        .toLocaleLowerCase("fr")
        .matchAll(/(\d{1,2})\s+([a-zéûôîàèùç]+)/gi),
    ];

    if (matches.length < 2) continue;

    const startDay = Number(matches[0][1]);
    const startMonth = MONTH_INDEX[matches[0][2]];
    const endDay = Number(matches[1][1]);
    const endMonth = MONTH_INDEX[matches[1][2]];

    if (startMonth === undefined || endMonth === undefined) continue;

    if (
      startDay < 1 ||
      startDay > MONTH_LENGTHS[startMonth] ||
      endDay < 1 ||
      endDay > MONTH_LENGTHS[endMonth]
    )
      continue;

    const start = MONTH_STARTS[startMonth] + startDay - 1;
    const end = MONTH_STARTS[endMonth] + endDay - 1;

    MONTH_LENGTHS.forEach((length, month) => {
      const monthStart = MONTH_STARTS[month];
      const monthEnd = monthStart + length - 1;

      const overlaps =
        start <= end
          ? monthStart <= end && monthEnd >= start
          : monthEnd >= start || monthStart <= end;

      if (overlaps) guarded.add(month);
    });
  }

  return guarded;
}

function createRefugePopup(refuge) {
  const months = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  const guarding = refuge.guarding || [];
  const guardedMonths = getGuardedMonths(guarding);
  const coordinates = getPointCoordinates(refuge);

  const coordinatesText = coordinates
    ? `${coordinates[0]}, ${coordinates[1]}`
    : "Coordonnées indisponibles";

  const contactLinks = [
    refuge.phone &&
      `
      <a class="refuge-action" href="tel:${escapeHTML(refuge.phone)}">
        <i class="fa-solid fa-phone"></i> Appeler
      </a>`,
    refuge.mail &&
      `
      <a class="refuge-action" href="mailto:${escapeHTML(refuge.mail)}">
        <i class="fa-solid fa-envelope"></i> E-mail
      </a>`,
    refuge.website &&
      `
      <a class="refuge-action" href="${escapeHTML(refuge.website)}"
        target="_blank" rel="noopener noreferrer">
        <i class="fa-solid fa-globe"></i> Site
      </a>`,
  ].filter(Boolean);

  return `
    <div class="refuge-card">
      <div class="refuge-header">
        <div>
          <h2>${escapeHTML(refuge.title || "Refuge non renseigné")}</h2>
          <p>${escapeHTML(refuge.altitude ?? "—")} m
            &nbsp; ${escapeHTML(refuge.capacity ?? "—")} places</p>
        </div>
        <div class="refuge-header-actions">
          <button class="refuge-close" aria-label="Fermer">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      </div>

      ${
        contactLinks.length
          ? `
        <div class="refuge-actions">${contactLinks.join("")}</div>
      `
          : ""
      }

      ${
        guarding.length
          ? `
        <section class="refuge-section">
          <h3>Gardiennage</h3>
          <div class="refuge-calendar">
            ${months
              .map((month, index) => {
                const isGuarded = guardedMonths.has(index);

                return `
                <div class="refuge-month${isGuarded ? " is-guarded" : ""}"
                  title="${isGuarded ? "Gardé" : "Non gardé"}"
                  aria-label="${month} : ${isGuarded ? "gardé" : "non gardé"}">
                  <div class="refuge-month-bar"
                    style="background-color:${isGuarded ? "#16a36a" : "#d9dee5"}"></div>
                  <span>${month}</span>
                </div>
              `;
              })
              .join("")}
          </div>

          <div class="refuge-legend">
            ${guarding
              .map(
                (period) => `
              <div><span class="refuge-dot"></span>${escapeHTML(period)}</div>
            `,
              )
              .join("")}
          </div>
        </section>
      `
          : ""
      }

      <section class="refuge-section">
        <h3>Infos</h3>
        <div class="refuge-info-grid">
          <div class="refuge-info">
            <span>Capacité</span>
            <strong>${escapeHTML(refuge.capacity ?? "—")} places</strong>
          </div>
          <div class="refuge-info">
            <span>Altitude</span>
            <strong>${escapeHTML(refuge.altitude ?? "—")} m</strong>
          </div>
        </div>

        <div class="refuge-coordinates">
          <span>
            <i class="fa-solid fa-location-dot"></i>
            ${escapeHTML(coordinatesText)}
          </span>
          <button class="refuge-copy">Copier</button>
        </div>
      </section>
    </div>
  `;
}

function createPointPopup(point) {
  const config = pointIcons[point.icon] || pointIcons.interest;
  const coordinates = getPointCoordinates(point);

  const coordinatesText = coordinates
    ? `${coordinates[0].toFixed(5)}, ${coordinates[1].toFixed(5)}`
    : "Coordonnées indisponibles";

  return `
    <div class="point-card">
      <div class="refuge-header point-header">
        <div class="point-title-group">
          <div>
            <h2>${escapeHTML(point.title || "Sans titre")}</h2>
            <p>${escapeHTML(config.label)}</p>
          </div>
        </div>
        <button class="point-close" aria-label="Fermer">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      ${
        point.description
          ? `
        <section class="refuge-section point-description">
          <h3>Description</h3>
          <p>${escapeHTML(point.description)}</p>
        </section>
      `
          : ""
      }

      <section class="refuge-section">
        <h3>Localisation</h3>
        <div class="refuge-coordinates">
          <span>
            <i class="fa-solid fa-location-dot"></i>
            ${escapeHTML(coordinatesText)}
          </span>
          <button class="refuge-copy point-copy">Copier</button>
        </div>
      </section>
    </div>
  `;
}

function bindCopyButton(element, coordinates, pointStyle = false) {
  element
    .querySelector(pointStyle ? ".point-copy" : ".refuge-copy")
    ?.addEventListener("click", async (event) => {
      const button = event.currentTarget;

      await navigator.clipboard.writeText(coordinates.join(", "));

      if (pointStyle) {
        button.innerHTML = '<i class="fa-solid fa-check"></i> Copié';
      } else {
        button.textContent = "Copié !";
        setTimeout(() => {
          button.textContent = "Copier";
        }, 1500);
      }
    });
}

pointsOfInterest.forEach((point) => {
  const coordinates = getPointCoordinates(point);
  if (!coordinates) return;

  const marker = L.marker(coordinates, {
    icon: createPointIcon(point.icon),
    title: point.title || point.description || "Point d'intérêt",
  }).addTo(map);

  markersByPoint.set(point, marker);

  if (point.icon === "refuge") {
    marker.bindPopup(createRefugePopup(point), {
      className: "refuge-popup-container",
      maxWidth: 620,
      minWidth: 320,
      closeButton: false,
      autoPan: true,
      autoPanPadding: [25, 25],
    });

    marker.on("popupopen", ({ popup }) => {
      const element = popup.getElement();

      element
        .querySelector(".refuge-close")
        ?.addEventListener("click", () => map.closePopup());

      bindCopyButton(element, coordinates);
    });
  } else {
    marker.bindPopup(createPointPopup(point), {
      className: "point-popup-container",
      maxWidth: 340,
      minWidth: 280,
      closeButton: false,
      autoPan: true,
      autoPanPadding: [30, 30],
    });

    marker.on("popupopen", ({ popup }) => {
      const element = popup.getElement();

      element
        .querySelector(".point-close")
        ?.addEventListener("click", () => map.closePopup());

      bindCopyButton(element, coordinates, true);
    });
  }
});

displaySleepRefuges();

const itineraryFiles = [
  { file: "p1p2.gpx", name: "Étape 1 · P1 → P2" },
  { file: "p2p3.gpx", name: "Étape 2 · P2 → P3" },
  { file: "p3p4.gpx", name: "Étape 3 · P3 → P4" },
  { file: "p4p5.gpx", name: "Étape 4 · P4 → P5" },
  { file: "p5p6.gpx", name: "Étape 5 · P5 → P6" },
  { file: "p6p7.gpx", name: "Étape 6 · P6 → P7" },
].map((itinerary) => ({
  ...itinerary,
  color: "#FF2900",
}));

const itineraryBounds = L.latLngBounds([MONT_BLANC]);
const itineraryGroup = L.featureGroup().addTo(map);

const elevationPanel = document.getElementById("elevationPanel");
const elevationTitle = document.getElementById("elevationTitle");
const elevationCanvas = document.getElementById("elevationChart");

let elevationChart = null;
let selectedItineraryLine = null;

function updateCoordinatesPosition() {
  if (!coordinatesDisplay || !elevationPanel) return;

  coordinatesDisplay.classList.toggle(
    "elevation-open",
    !elevationPanel.hidden && window.matchMedia("(max-width: 600px)").matches,
  );
}

function closeElevationPanel() {
  elevationPanel.hidden = true;
  updateCoordinatesPosition();
  clearSelectedItinerary();
}

document.getElementById("closeElevation")?.addEventListener("click", () => {
  closeElevationPanel();
  map.closePopup();
});

function formatHikingTime(hours) {
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;

  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;

  return `${h} h ${m.toString().padStart(2, "0")}`;
}

const HIKING_MODEL = {
  segmentLength: 100, // Découpage en mètres
  flatMinutesPerKm: 15, // Temps sur terrain plat
  ascentMinutesPerMeter: 0.15, // Coût du D+
  descentMinutesPerMeter: 0.05, // Coût du D-

  fatigueGrowth: 0.08, // Accumulation de fatigue
  recoveryHours: 2, // Constante de récupération
  fatigueImpact: 1, // Influence de la fatigue sur le temps

  smoothingRadius: 2, // Lissage altimétrique
};

function getElevationAtDistance(profile, distance) {
  if (distance <= profile[0].distance) {
    return profile[0].elevation;
  }

  const last = profile[profile.length - 1];

  if (distance >= last.distance) {
    return last.elevation;
  }

  let low = 0;
  let high = profile.length - 1;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);

    if (profile[middle].distance < distance) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  const next = profile[low];
  const previous = profile[low - 1];

  const ratio =
    (distance - previous.distance) / (next.distance - previous.distance);

  return previous.elevation + ratio * (next.elevation - previous.elevation);
}

function estimateHikingTime(profile) {
  if (!profile || profile.length < 2) return null;

  const totalDistance = profile[profile.length - 1].distance;

  if (totalDistance <= 0) return null;

  const config = HIKING_MODEL;
  const stepKm = config.segmentLength / 1000;

  const samples = [];

  for (let distance = 0; distance < totalDistance; distance += stepKm) {
    samples.push({
      distance,
      elevation: getElevationAtDistance(profile, distance),
    });
  }

  samples.push({
    distance: totalDistance,
    elevation: getElevationAtDistance(profile, totalDistance),
  });

  const smoothed = samples.map((point, index) => {
    const start = Math.max(0, index - config.smoothingRadius);

    const end = Math.min(samples.length - 1, index + config.smoothingRadius);

    const window = samples.slice(start, end + 1);

    const averageElevation =
      window.reduce((sum, item) => sum + item.elevation, 0) / window.length;

    return {
      distance: point.distance,
      elevation: averageElevation,
    };
  });

  let fatigue = 0;
  let totalMinutes = 0;

  let totalGain = 0;
  let totalLoss = 0;

  for (let i = 1; i < smoothed.length; i++) {
    const previous = smoothed[i - 1];
    const current = smoothed[i];

    const distanceKm = current.distance - previous.distance;
    const elevationDifference = current.elevation - previous.elevation;

    const ascent = Math.max(0, elevationDifference);
    const descent = Math.max(0, -elevationDifference);

    totalGain += ascent;
    totalLoss += descent;

    const baseMinutes =
      config.flatMinutesPerKm * distanceKm +
      config.ascentMinutesPerMeter * ascent +
      config.descentMinutesPerMeter * descent;

    const baseHours = baseMinutes / 60;

    const previousFatigue = fatigue;

    const recoveryFactor = Math.exp(-baseHours / config.recoveryHours);

    fatigue =
      previousFatigue * recoveryFactor + config.fatigueGrowth * baseHours;

    const averageFatigue = (previousFatigue + fatigue) / 2;

    const segmentMinutes =
      baseMinutes * (1 + config.fatigueImpact * averageFatigue);

    totalMinutes += segmentMinutes;
  }

  return {
    minutes: totalMinutes,
    hours: totalMinutes / 60,
    distance: totalDistance,
    elevationGain: totalGain,
    elevationLoss: totalLoss,
    finalFatigue: fatigue,
  };
}

function showElevationProfile(itinerary, profile) {
  elevationPanel.hidden = false;
  updateCoordinatesPosition();

  const validProfile = profile.filter(
    (point) =>
      Number.isFinite(point.distance) && Number.isFinite(point.elevation),
  );

  elevationChart?.destroy();
  elevationChart = null;

  if (!validProfile.length) {
    elevationTitle.textContent = `${itinerary.name} · Altitudes indisponibles`;
    return;
  }

  let elevationGain = 0;
  let elevationLoss = 0;

  for (let i = 1; i < validProfile.length; i++) {
    const difference =
      validProfile[i].elevation - validProfile[i - 1].elevation;

    if (difference > 0) elevationGain += difference;
    else elevationLoss += Math.abs(difference);
  }

  const hikingEstimate = estimateHikingTime(validProfile);
  const totalDistance = validProfile[validProfile.length - 1].distance;
  const estimatedHours = hikingEstimate ? hikingEstimate.hours : 0;

  elevationTitle.innerHTML = `
    <span>${escapeHTML(itinerary.name)}</span>
    <span class="elevation-stats">
      <span class="elevation-distance">
        <i class="fa-solid fa-route"></i>
        ${totalDistance.toFixed(2)} km
      </span>
      <span class="elevation-time">
        <i class="fa-regular fa-clock"></i>
        ${formatHikingTime(estimatedHours)}
      </span>
      <span class="elevation-up">
        <i class="fa-solid fa-arrow-trend-up"></i>
        +${Math.round(elevationGain)} m
      </span>
      <span class="elevation-down">
        <i class="fa-solid fa-arrow-trend-down"></i>
        -${Math.round(elevationLoss)} m
      </span>
    </span>
  `;

  elevationChart = new Chart(elevationCanvas, {
    type: "line",
    data: {
      labels: validProfile.map((point) => point.distance.toFixed(2)),
      datasets: [
        {
          label: "Altitude",
          data: validProfile.map((point) => point.elevation),
          borderColor: SELECTED_ITINERARY_COLOR,
          backgroundColor: "rgba(22, 163, 74, 0.14)",
          borderWidth: 2.5,
          pointRadius: 0,
          pointHitRadius: 10,
          tension: 0.2,
          fill: true,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        intersect: false,
        mode: "index",
      },
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          callbacks: {
            title: (items) => `${items[0].label} km`,
            label: (context) => ` ${Math.round(context.parsed.y)} m`,
          },
        },
      },
      scales: {
        x: {
          title: {
            display: true,
            text: "Distance (km)",
          },
          ticks: {
            maxTicksLimit: 8,
            maxRotation: 0,
          },
          grid: {
            display: false,
          },
        },
        y: {
          title: {
            display: true,
            text: "Altitude (m)",
          },
          ticks: {
            callback: (value) => `${value} m`,
          },
        },
      },
    },
  });
}

const itineraryCache = new Map();

function fetchItinerary(file) {
  if (!itineraryCache.has(file)) {
    itineraryCache.set(
      file,
      fetch(`MB_Itin%C3%A9raires/${file}`).then((response) => response.text()),
    );
  }

  return itineraryCache.get(file);
}

let isMapDragging = false;

map.on("dragstart", () => {
  isMapDragging = true;
});

map.on("dragend", () => {
  isMapDragging = false;
});

async function loadItinerary(itinerary) {
  const gpxText = await fetchItinerary(itinerary.file);
  const xml = new DOMParser().parseFromString(gpxText, "application/xml");

  const trackPoints = Array.from(xml.getElementsByTagNameNS("*", "trkpt"));
  const routePoints = Array.from(xml.getElementsByTagNameNS("*", "rtept"));
  const sourcePoints = trackPoints.length ? trackPoints : routePoints;

  const gpsPoints = sourcePoints
    .map((point) => ({
      lat: Number(point.getAttribute("lat")),
      lon: Number(point.getAttribute("lon")),
      elevation: Number(
        Array.from(point.children).find((child) => child.localName === "ele")
          ?.textContent,
      ),
    }))
    .filter(
      (point) =>
        Number.isFinite(point.lat) &&
        Number.isFinite(point.lon) &&
        point.lat >= -90 &&
        point.lat <= 90 &&
        point.lon >= -180 &&
        point.lon <= 180,
    );

  if (gpsPoints.length < 2) return;

  let totalDistance = 0;

  const elevationProfile = gpsPoints.map((point, index) => {
    if (index > 0) {
      const previous = gpsPoints[index - 1];

      totalDistance += L.latLng(previous.lat, previous.lon).distanceTo(
        L.latLng(point.lat, point.lon),
      );
    }

    return {
      distance: totalDistance / 1000,
      elevation: point.elevation,
    };
  });

  const line = L.polyline(
    gpsPoints.map(({ lat, lon }) => [lat, lon]),
    {
      color: itinerary.color,
      weight: 5,
      opacity: 0.92,
      lineCap: "round",
      lineJoin: "round",
    },
  ).addTo(itineraryGroup);

  line.itineraryData = itinerary;
  line._hovered = false;

  line.on("mouseover", () => {
    if (isMapDragging) return;

    line._hovered = true;
    updateLineStyle(line);
  });

  line.on("mouseout", () => {
    line._hovered = false;
    updateLineStyle(line);
  });

  line.on("click", (event) => {
    if (event.originalEvent) {
      L.DomEvent.stopPropagation(event.originalEvent);
    }

    clearSelectedItinerary();

    selectedItineraryLine = line;
    updateLineStyle(line);
    showElevationProfile(itinerary, elevationProfile);
  });

  updateLineStyle(line);

  line.bindPopup(
    `
    <div class="track-card">
      <div class="track-header">
        <div class="track-title-group">
          <span class="track-label">
            <i class="fa-solid fa-route"></i>
            ITINÉRAIRE
          </span>
          <h2>${escapeHTML(itinerary.name)}</h2>
        </div>
        <button class="track-close" aria-label="Fermer">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
    </div>
  `,
    {
      className: "track-popup-container",
      maxWidth: 380,
      minWidth: 280,
      closeButton: false,
      autoPan: true,
      autoPanPadding: [25, 25],
    },
  );

  line.on("popupopen", ({ popup }) => {
    popup
      .getElement()
      ?.querySelector(".track-close")
      ?.addEventListener("click", () => {
        map.closePopup();
        closeElevationPanel();
      });
  });

  itineraryBounds.extend(line.getBounds());
}

function updateLineStyle(line) {
  const selected = line === selectedItineraryLine;
  const hovered = line._hovered === true;

  line.setStyle({
    color: selected ? SELECTED_ITINERARY_COLOR : line.itineraryData.color,
    weight: selected ? 7 : hovered ? 6 : 5,
    opacity: selected || hovered ? 1 : 0.75,
    dashArray: null,
  });
}

function clearSelectedItinerary() {
  if (!selectedItineraryLine) return;

  const previousLine = selectedItineraryLine;
  selectedItineraryLine = null;
  previousLine._hovered = false;
  updateLineStyle(previousLine);
}

Promise.all(itineraryFiles.map(loadItinerary));

const settingsButton = document.getElementById("settingsButton");
const settingsPanel = document.getElementById("settingsPanel");

function setSettingsOpen(open) {
  settingsPanel.hidden = !open;
  settingsButton.setAttribute("aria-expanded", String(open));
}

settingsButton.addEventListener("click", () => {
  setSettingsOpen(settingsPanel.hidden);
});

document
  .getElementById("closeSettings")
  ?.addEventListener("click", () => setSettingsOpen(false));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setSettingsOpen(false);
});

const toolsButton = document.getElementById("toolsButton");
const toolsPanel = document.getElementById("toolsPanel");
const closeToolsButton = document.getElementById("closeTools");

function refreshMapSize() {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      map.invalidateSize({
        animate: false,
        pan: false,
      });
    });
  });
}

function setToolsOpen(open) {
  toolsPanel.hidden = !open;
  document.body.classList.toggle("tools-open", open);
  toolsButton.setAttribute("aria-expanded", String(open));

  if (open) setSettingsOpen(false);

  setTimeout(refreshMapSize, 350);
}

toolsButton.addEventListener("click", () => {
  setToolsOpen(toolsPanel.hidden);
});

closeToolsButton.addEventListener("click", () => {
  setToolsOpen(false);
});

const toolsNavItems = document.querySelectorAll(".tools-nav-item");
const toolsSections = document.querySelectorAll(".tools-section");

toolsNavItems.forEach((button) => {
  button.addEventListener("click", () => {
    const target = button.dataset.section;

    toolsNavItems.forEach((item) => item.classList.remove("active"));
    toolsSections.forEach((section) => section.classList.remove("active"));

    button.classList.add("active");
    document.getElementById(`section-${target}`)?.classList.add("active");
  });
});

map.on("movestart zoomstart", () => {
  map.getContainer().classList.add("map-moving");
});

map.on("moveend zoomend", () => {
  map.getContainer().classList.remove("map-moving");
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".settings")) {
    setSettingsOpen(false);
  }
});

window.addEventListener("resize", updateCoordinatesPosition);

let materialsData = { categories: [] };

async function loadMaterials() {
  const materialsList = document.getElementById("materialsList");
  const materialsCount = document.getElementById("materialsCount");

  try {
    const response = await fetch("./data/MATERIALS_DATA.json");

    materialsData = await response.json();
    const categories = materialsData.categories || [];

    const totalProducts = categories.reduce(
      (total, category) => total + (category.products || []).length,
      0,
    );

    if (materialsCount) {
      materialsCount.textContent = `${totalProducts} produit${totalProducts > 1 ? "s" : ""}`;
    }

    materialsList.innerHTML = categories
      .map(
        (category, categoryIndex) => `
  <section class="material-category">

    <div class="material-category-heading">
      <div>
        <h3>${escapeHTML(category.name)}</h3>
        <span>${(category.products || []).length} article(s)</span>
      </div>
    </div>

    <div class="material-products">
      ${(category.products || [])
        .map((product, productIndex) => {
          let hostname = "";
          try {
            hostname = new URL(product.url).hostname.replace(/^www\./, "");
          } catch {}

          return `
          <article
            class="material-product"
            data-category-index="${categoryIndex}"
            data-product-index="${productIndex}"
            tabindex="0"
            role="button"
            aria-label="Voir ${escapeHTML(product.title)}"
          >
            <div class="material-product-image">
              ${
                product.image
                  ? `<img src="${escapeHTML(product.image)}"
                         alt="${escapeHTML(product.title)}"
                         loading="lazy">`
                  : `<span class="material-image-fallback">
                       <i class="fa-solid fa-mountain"></i>
                     </span>`
              }
            </div>

            <div class="material-product-copy">
              <span class="material-product-brand">
                ${escapeHTML(product.brand || hostname)}
              </span>

              <h4>${escapeHTML(product.title)}</h4>

              <div class="material-product-meta">
                ${
                  product.weight
                    ? `<span><i class="fa-solid fa-weight-hanging"></i> ${escapeHTML(product.weight)}</span>`
                    : ""
                }
              </div>

              <p>${escapeHTML(product.description || "")}</p>

              <div class="material-product-bottom">
                ${
                  product.price
                    ? `<strong>${escapeHTML(product.price)}</strong>`
                    : `<span></span>`
                }

                <span class="material-product-more">
                  Détails <i class="fa-solid fa-arrow-up-right-from-square"></i>
                </span>
              </div>
            </div>
          </article>
        `;
        })
        .join("")}
    </div>
  </section>
`,
      )
      .join("");
  } catch (error) {
    console.error("Erreur matériel :", error);
    materialsList.innerHTML =
      '<p class="material-category-empty">Impossible de charger le matériel.</p>';
  }
}

loadMaterials();

function openMaterialDetail(product) {
  document.querySelector(".material-detail-overlay")?.remove();

  const overlay = document.createElement("div");
  overlay.className = "material-detail-overlay";

  overlay.innerHTML = `
    <div class="material-detail-modal" role="dialog" aria-modal="true">

      <button class="material-detail-close" type="button" aria-label="Fermer">
        <i class="fa-solid fa-xmark"></i>
      </button>

      <div class="material-detail-image">
        ${
          product.image
            ? `<img src="${escapeHTML(product.image)}"
                    alt="${escapeHTML(product.title)}">`
            : `<i class="fa-solid fa-mountain"></i>`
        }
      </div>

      <div class="material-detail-content">

        <span class="material-product-brand">
          ${escapeHTML(product.brand || "")}
        </span>

        <h2>${escapeHTML(product.title || "Produit")}</h2>

        ${
          product.weight
            ? `<div class="material-detail-weight">
                 <i class="fa-solid fa-weight-hanging"></i>
                 Poids : <strong>${escapeHTML(product.weight)}</strong>
               </div>`
            : ""
        }

        ${
          product.description ? `<p>${escapeHTML(product.description)}</p>` : ""
        }

        <div class="material-detail-bottom">
          ${
            product.price ? `<strong>${escapeHTML(product.price)}</strong>` : ""
          }

          ${
            product.url
              ? `<a href="${escapeHTML(product.url)}"
                    target="_blank"
                    rel="noopener noreferrer">
                   Voir le produit
                   <i class="fa-solid fa-arrow-up-right-from-square"></i>
                 </a>`
              : ""
          }
        </div>

      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  document.body.classList.add("material-detail-open");

  const close = () => {
    overlay.remove();
    document.body.classList.remove("material-detail-open");
    document.removeEventListener("keydown", handleEscape);
  };

  const handleEscape = (event) => {
    if (event.key === "Escape") close();
  };

  overlay
    .querySelector(".material-detail-close")
    .addEventListener("click", close);

  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });

  document.addEventListener("keydown", handleEscape);
}

const materialsContainer = document.getElementById("materialsList");

materialsContainer?.addEventListener("click", (event) => {
  const card = event.target.closest(".material-product");
  if (!card) return;

  const category = materialsData.categories[Number(card.dataset.categoryIndex)];

  const product = category?.products?.[Number(card.dataset.productIndex)];

  if (product) openMaterialDetail(product);
});

materialsContainer?.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;

  const card = event.target.closest(".material-product");
  if (!card) return;

  event.preventDefault();

  const category = materialsData.categories[Number(card.dataset.categoryIndex)];

  const product = category?.products?.[Number(card.dataset.productIndex)];

  if (product) openMaterialDetail(product);
});

async function loadTransports() {
  const list = document.getElementById("transportsList");
  const count = document.getElementById("transportCount");

  const response = await fetch("./data/trajet.json");
  const transports = await response.json();

  count.textContent = `${transports.length} trajet${transports.length > 1 ? "s" : ""}`;

  list.innerHTML = transports.map((transport) => `
    <article class="transport-card">

      <div class="transport-card-header">
        <div class="transport-route">
          <span>${escapeHTML(transport.from)}</span>
          <i class="fa-solid fa-arrow-right"></i>
          <span>${escapeHTML(transport.to)}</span>
        </div>

        <div class="transport-icon">
          <i class="fa-solid ${escapeHTML(transport.icon)}"></i>
        </div>
      </div>

      <div class="transport-infos">

        <div class="transport-info">
          <i class="fa-regular fa-clock"></i>
          <div>
            <span>Durée estimée</span>
            <strong>${escapeHTML(transport.duration)}</strong>
          </div>
        </div>

        <div class="transport-info">
          <i class="fa-solid fa-euro-sign"></i>
          <div>
            <span>Prix estimé</span>
            <strong>${escapeHTML(transport.price)}</strong>
          </div>
        </div>

      </div>

      <div class="transport-footer">
        <span>
          <i class="fa-solid ${escapeHTML(transport.icon)}"></i>
          ${escapeHTML(transport.type)}
          <span class="transport-separator">·</span>
          ${escapeHTML(transport.company)}
        </span>

        <a href="${escapeHTML(transport.url)}"
          target="_blank"
          rel="noopener noreferrer">
          Voir le trajet
          <i class="fa-solid fa-arrow-up-right-from-square"></i>
        </a>
      </div>

    </article>
  `).join("");
}

loadTransports();