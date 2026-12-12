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

map.createPane("maplibrePane");
map.getPane("maplibrePane").style.zIndex = "350";

const coordinatesDisplay = document.getElementById("coordinates-display");

function updateCoordinates(latlng) {
  if (!coordinatesDisplay) return;

  coordinatesDisplay.textContent = `${latlng.lat.toFixed(5)} | ${latlng.lng.toFixed(5)}`;
}

map.on("mousemove", ({ latlng }) => updateCoordinates(latlng));

let coordinateFrame = null;

map.on("move", () => {
  if (!window.matchMedia("(hover: none)").matches) return;

  if (coordinateFrame !== null) return;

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
      .then((response) => {
        if (!response.ok) {
          throw new Error(
            `Erreur HTTP ${response.status} pour le style vectoriel`,
          );
        }

        return response.json();
      })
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
      })
      .catch((error) => {
        osmVectorStylePromise = null;
        throw error;
      });
  }

  return osmVectorStylePromise;
}

async function addEwiOsmLayer() {
  if (!map.hasLayer(ewiImagery)) {
    ewiImagery.addTo(map);
  }

  try {
    if (!osmVectorLayer) {
      const style = await getOsmVectorStyle();

      osmVectorLayer = L.maplibreGL({
        style,
        interactive: false,
        pane: "maplibrePane",
      });

      osmVectorLayer.on("add", () => {
        const maplibreMap = osmVectorLayer.getMaplibreMap();

        if (!maplibreMap) return;

        maplibreMap.on("error", (event) => {
          console.error("Erreur MapLibre :", event.error || event);
        });

        maplibreMap.once("load", () => {
          map.invalidateSize();
        });
      });
    }

    if (activeBasemapKey === "EWI_OSM" && !map.hasLayer(osmVectorLayer)) {
      osmVectorLayer.addTo(map);
    }
  } catch (error) {
    console.error("Impossible de charger la carte vectorielle :", error);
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
  if (key !== "EWI_OSM" && !layers[key]) return;

  if (activeBasemapKey === "EWI_OSM") {
    map.removeLayer(ewiImagery);

    if (osmVectorLayer && map.hasLayer(osmVectorLayer)) {
      map.removeLayer(osmVectorLayer);
    }
  } else if (activeBasemapKey && layers[activeBasemapKey]) {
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
      <div class="summit-icon"
           style="--marker-color:${config.color}"
           title="${config.label}">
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

const sleepRefugesList = document.getElementById("sleepRefugesList");

function displaySleepRefuges() {
  if (!sleepRefugesList) return;

  const sleepRefuges = refuges.filter((refuge) => refuge.sleephere === true);

  if (sleepRefuges.length === 0) {
    sleepRefugesList.innerHTML = `
      <p class="sleep-refuges-empty">
        Aucun hébergement disponible.
      </p>
    `;
    return;
  }

  sleepRefugesList.innerHTML = sleepRefuges
    .map(
      (refuge) => `
  <article class="sleep-refuge-card">
    <div class="sleep-refuge-content">
      <div class="sleep-refuge-top">
        <div class="sleep-refuge-icon">
          <i class="fa-solid fa-bed"></i>
        </div>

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
          data-lat="${getPointCoordinates(refuge)?.[0] ?? ""}"
          data-lng="${getPointCoordinates(refuge)?.[1] ?? ""}">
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
          alt="Photo de ${escapeHTML(refuge.title)}"
          loading="lazy">
      </div>
    `
        : ""
    }
  </article>
`,
    )
    .join("");

  sleepRefugesList
    .querySelectorAll(".sleep-refuge-locate")
    .forEach((button) => {
      button.addEventListener("click", () => {
        const latValue = button.dataset.lat;
        const lngValue = button.dataset.lng;

        if (!latValue || !lngValue) return;

        const lat = Number(latValue);
        const lng = Number(lngValue);

        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

        const refuge = refuges.find((item) => {
          const coordinates = getPointCoordinates(item);

          return (
            coordinates && coordinates[0] === lat && coordinates[1] === lng
          );
        });

        if (!refuge) return;

        const marker = markersByPoint.get(refuge);

        setToolsOpen(false);

        setTimeout(() => {
          map.invalidateSize({
            animate: false,
            pan: false,
          });

          map.flyTo([lat, lng], 16, {
            duration: 1.2,
          });

          if (marker) {
            map.once("moveend", () => {
              marker.openPopup();
            });
          }
        }, 400);
      });
    });
}

displaySleepRefuges();

function getPointCoordinates(point) {
  const coordinates = Array.isArray(point.coordinates)
    ? point.coordinates
    : [point.latitude, point.longitude];

  if (coordinates.some((value) => value == null || value === "")) {
    return null;
  }

  const [lat, lng] = coordinates.map(Number);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  return [lat, lng];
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

    const [startDay, startName] = [Number(matches[0][1]), matches[0][2]];

    const [endDay, endName] = [Number(matches[1][1]), matches[1][2]];

    const startMonth = MONTH_INDEX[startName];
    const endMonth = MONTH_INDEX[endName];

    if (startMonth === undefined || endMonth === undefined) continue;

    if (
      startDay < 1 ||
      startDay > MONTH_LENGTHS[startMonth] ||
      endDay < 1 ||
      endDay > MONTH_LENGTHS[endMonth]
    ) {
      continue;
    }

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
        <i class="fa-solid fa-phone"></i>
        Appeler
      </a>
    `,

    refuge.mail &&
      `
      <a class="refuge-action" href="mailto:${escapeHTML(refuge.mail)}">
        <i class="fa-solid fa-envelope"></i>
        E-mail
      </a>
    `,

    refuge.website &&
      `
      <a class="refuge-action"
         href="${escapeHTML(refuge.website)}"
         target="_blank"
         rel="noopener noreferrer">
        <i class="fa-solid fa-globe"></i>
        Site
      </a>
    `,
  ].filter(Boolean);

  return `
    <div class="refuge-card">

      <div class="refuge-header">
        <div>
          <h2>${escapeHTML(refuge.title || "Refuge non renseigné")}</h2>
          <p>
            ${escapeHTML(refuge.altitude ?? "—")} m
            &nbsp; ${escapeHTML(refuge.capacity ?? "—")} places
          </p>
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
        <div class="refuge-actions">
          ${contactLinks.join("")}
        </div>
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
                       style="background-color: ${isGuarded ? "#16a36a" : "#d9dee5"}">
                  </div>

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
              <div>
                <span class="refuge-dot"></span>
                ${escapeHTML(period)}
              </div>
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

          <button class="refuge-copy point-copy">
            Copier
          </button>
        </div>
      </section>

    </div>
  `;
}

const markersByPoint = new Map();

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

      element
        .querySelector(".refuge-copy")
        ?.addEventListener("click", async (event) => {
          const button = event.currentTarget;

          try {
            await navigator.clipboard.writeText(coordinates.join(", "));

            button.textContent = "Copié !";

            setTimeout(() => {
              button.textContent = "Copier";
            }, 1500);
          } catch {
            button.textContent = "Erreur";
          }
        });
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

      element
        .querySelector(".point-copy")
        ?.addEventListener("click", async (event) => {
          const button = event.currentTarget;

          try {
            await navigator.clipboard.writeText(coordinates.join(", "));

            button.innerHTML = '<i class="fa-solid fa-check"></i> Copié';
          } catch {
            button.textContent = "Erreur";
          }
        });
    });
  }
});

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

    if (difference > 0) {
      elevationGain += difference;
    } else {
      elevationLoss += Math.abs(difference);
    }
  }

  const totalDistance = validProfile[validProfile.length - 1].distance;

  const estimatedHours = totalDistance / 4 + elevationGain / 600;

  const elevationUp = Math.round(elevationGain);
  const elevationDown = Math.round(elevationLoss);
  const distance = totalDistance.toFixed(2);
  const estimatedTime = formatHikingTime(estimatedHours);

  elevationTitle.innerHTML = `
    <span>${escapeHTML(itinerary.name)}</span>

    <span class="elevation-stats">

      <span class="elevation-distance">
        <i class="fa-solid fa-route"></i>
        ${distance} km
      </span>

      <span class="elevation-time">
        <i class="fa-regular fa-clock"></i>
        ${estimatedTime}
      </span>

      <span class="elevation-up">
        <i class="fa-solid fa-arrow-trend-up"></i>
        +${elevationUp} m
      </span>

      <span class="elevation-down">
        <i class="fa-solid fa-arrow-trend-down"></i>
        -${elevationDown} m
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

function formatHikingTime(hours) {
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;

  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;

  return `${h} h ${m.toString().padStart(2, "0")}`;
}

const itineraryCache = new Map();

async function fetchItinerary(file) {
  if (!itineraryCache.has(file)) {
    const promise = fetch(`MB_Itin%C3%A9raires/${file}`).then((response) => {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} : ${file}`);
      }

      return response.text();
    });

    itineraryCache.set(file, promise);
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

  if (xml.querySelector("parsererror")) {
    throw new Error(`GPX invalide : ${itinerary.file}`);
  }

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

  if (gpsPoints.length < 2) {
    throw new Error(`Tracé GPS inexploitable : ${itinerary.file}`);
  }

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

    opacity: selected ? 1 : hovered ? 1 : 0.75,

    dashArray: null,
  });
}

function clearSelectedItinerary() {
  if (selectedItineraryLine) {
    const previousLine = selectedItineraryLine;
    selectedItineraryLine = null;
    previousLine._hovered = false;
    updateLineStyle(previousLine);
  }
}

Promise.allSettled(itineraryFiles.map(loadItinerary)).then((results) => {
  results
    .filter((result) => result.status === "rejected")
    .forEach((result) => {
      console.error("Error GPX :", result.reason);
    });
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

document
  .getElementById("closeSettings")
  ?.addEventListener("click", () => setSettingsOpen(false));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setSettingsOpen(false);
  }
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

  if (open) {
    setSettingsOpen(false);
  }

  setTimeout(() => {
    refreshMapSize();
  }, 350);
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

    toolsNavItems.forEach((item) => {
      item.classList.remove("active");
    });

    toolsSections.forEach((section) => {
      section.classList.remove("active");
    });

    button.classList.add("active");

    const targetSection = document.getElementById(`section-${target}`);

    if (targetSection) {
      targetSection.classList.add("active");
    }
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
