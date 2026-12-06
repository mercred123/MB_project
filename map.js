import mountains from "./data/mountains.json" with { type: "json" };
import landmarks from "./data/landmarks.json" with { type: "json" };
import refuges from "./data/refuges.json" with { type: "json" };
import transports from "./data/transports.json" with { type: "json" };

const MONT_BLANC = [45.8326, 6.8652];
const INITIAL_ZOOM = 9;

const map = L.map("map", {
  zoomControl: true,
  scrollWheelZoom: true,
  minZoom: 7,
  maxZoom: 19,
}).setView(MONT_BLANC, INITIAL_ZOOM);

const coordinatesDisplay = document.getElementById("coordinates-display");

function updateCoordinates(latlng) {
  if (!coordinatesDisplay) return;
  coordinatesDisplay.textContent = `${latlng.lat.toFixed(5)} | ${latlng.lng.toFixed(5)}`;
}

map.on("mousemove", (e) => updateCoordinates(e.latlng));

map.on("move", () => {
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
  ville: {
    icon: "fa-solid fa-city",
    color: "#ea00ff",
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
    iconSize: [24, 24],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });
}

const pointsOfInterest = [
  ...mountains,
  ...landmarks,
  ...refuges,
  ...transports,
];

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

function getGuardedMonths(periods = []) {
  const monthLengths = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  const monthStarts = monthLengths.map((_, index) =>
    monthLengths.slice(0, index).reduce((sum, days) => sum + days, 0),
  );

  const guarded = new Set();

  for (const period of periods) {
    const matches = [
      ...String(period)
        .toLocaleLowerCase("fr")
        .matchAll(/(\d{1,2})\s+([a-zéûôîàèùç]+)/gi),
    ];

    if (matches.length < 2) continue;

    const startMonth = MONTH_INDEX[matches[0][2]];
    const endMonth = MONTH_INDEX[matches[1][2]];

    const startDay = Number(matches[0][1]);
    const endDay = Number(matches[1][1]);

    if (startMonth === undefined || endMonth === undefined) continue;
    if (startDay < 1 || startDay > monthLengths[startMonth]) continue;
    if (endDay < 1 || endDay > monthLengths[endMonth]) continue;

    const start = monthStarts[startMonth] + startDay - 1;
    const end = monthStarts[endMonth] + endDay - 1;

    for (let month = 0; month < 12; month++) {
      const monthStart = monthStarts[month];
      const monthEnd = monthStart + monthLengths[month] - 1;

      const overlaps =
        start <= end
          ? monthStart <= end && monthEnd >= start
          : monthEnd >= start || monthStart <= end;

      if (overlaps) guarded.add(month);
    }
  }

  return guarded;
}

function createRefugePopup(refuge) {
  const months = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

  const escapeHTML = (value = "") =>
    String(value).replace(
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

  const guarding = refuge.guarding || [];
  const guardedMonths = getGuardedMonths(guarding);

  const coordinates = `${refuge.latitude || ""} ${refuge.longitude || ""}`;

  const contactButtons = `
    ${
      refuge.phone
        ? `
      <a class="refuge-action" href="tel:${escapeHTML(refuge.phone)}">
        <i class="fa-solid fa-phone"></i>
        Appeler
      </a>
    `
        : ""
    }

    ${
      refuge.mail
        ? `
      <a class="refuge-action" href="mailto:${escapeHTML(refuge.mail)}">
        <i class="fa-solid fa-envelope"></i>
        E-mail
      </a>
    `
        : ""
    }

    ${
      refuge.website
        ? `
      <a class="refuge-action"
         href="${escapeHTML(refuge.website)}"
         target="_blank"
         rel="noopener noreferrer">
        <i class="fa-solid fa-globe"></i>
        Site
      </a>
    `
        : ""
    }
  `;

  return `
    <div class="refuge-card">

      <div class="refuge-header">
        <div>
          <h2>${escapeHTML(refuge.title || "Refuge non renseigné")}</h2>
          <p>
            ${refuge.altitude || "—"} m
            &nbsp; ${refuge.capacity || "—"} places
          </p>
        </div>

        <div class="refuge-header-actions">
          <button class="refuge-close" aria-label="Fermer">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      </div>

      ${
        contactButtons
          ? `
        <div class="refuge-actions">
          ${contactButtons}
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
                       style="background-color: ${
                         isGuarded ? "#16a36a" : "#d9dee5"
                       }">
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
            <strong>${refuge.capacity || "—"} places</strong>
          </div>

          <div class="refuge-info">
            <span>Altitude</span>
            <strong>${refuge.altitude || "—"} m</strong>
          </div>
        </div>

        <div class="refuge-coordinates">
          <span>
            <i class="fa-solid fa-location-dot"></i>
            ${escapeHTML(coordinates)}
          </span>

          <button class="refuge-copy">
            Copier
          </button>
        </div>
      </section>

    </div>
  `;
}

pointsOfInterest.forEach((point) => {
  const marker = L.marker(point.coordinates, {
    icon: createPointIcon(point.icon),
    title: point.title || point.description || "Point de refuge",
  }).addTo(map);

  if (point.icon === "refuge") {
    marker.bindPopup(createRefugePopup(point), {
      className: "refuge-popup-container",
      maxWidth: 620,
      minWidth: 320,
      closeButton: false,
      autoPan: true,
      autoPanPadding: [25, 25],
    });

    marker.on("popupopen", (event) => {
      const popup = event.popup.getElement();

      popup
        .querySelector(".refuge-close")
        ?.addEventListener("click", () => map.closePopup());

      popup
        .querySelector(".refuge-favorite")
        ?.addEventListener("click", (e) => {
          e.currentTarget.classList.toggle("active");

          e.currentTarget.innerHTML = e.currentTarget.classList.contains(
            "active",
          )
            ? '<i class="fa-solid fa-heart"></i>'
            : '<i class="fa-regular fa-heart"></i>';
        });

      popup
        .querySelector(".refuge-copy")
        ?.addEventListener("click", async (e) => {
          const button = e.currentTarget;

          try {
            await navigator.clipboard.writeText(coordinatesForCopy(point));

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
    marker.bindPopup(`
      <div class="summit-popup">
        <strong>${point.title}</strong><br>
        <span>${point.description}</span>
      </div>
    `);
  }
});

function coordinatesForCopy(point) {
  return `${point.coordinates[0]}, ${point.coordinates[1]}`;
}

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

const elevationPanel = document.getElementById("elevationPanel");
const elevationTitle = document.getElementById("elevationTitle");
const elevationCanvas = document.getElementById("elevationChart");

let elevationChart = null;

let selectedItineraryLine = null;
const SELECTED_ITINERARY_COLOR = "#16a34a";

function updateCoordinatesPosition() {
  if (!coordinatesDisplay) return;

  coordinatesDisplay.classList.toggle(
    "elevation-open",
    !elevationPanel.hidden && window.matchMedia("(max-width: 600px)").matches
  );
}

function closeElevationPanel() {
  elevationPanel.hidden = true;
  updateCoordinatesPosition();
}

document
  .getElementById("closeElevation")
  ?.addEventListener("click", closeElevationPanel);

function showElevationProfile(itinerary, profile) {
  elevationPanel.hidden = false;
  updateCoordinatesPosition();

  elevationTitle.textContent = `Profil altimétrique · ${itinerary.name}`;

  const validProfile = profile.filter(
    (point) =>
      Number.isFinite(point.distance) && Number.isFinite(point.elevation),
  );

  if (elevationChart) {
    elevationChart.destroy();
    elevationChart = null;
  }

  if (!validProfile.length) {
    elevationTitle.textContent = `${itinerary.name} · Altitudes indisponibles`;
    return;
  }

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

  const sourcePoints = trackPoints.length ? trackPoints : routePoints;

  const gpsPoints = sourcePoints
    .map((point) => {
      const elevationElement = Array.from(point.children).find(
        (child) => child.localName === "ele",
      );

      return {
        lat: Number(point.getAttribute("lat")),
        lon: Number(point.getAttribute("lon")),
        elevation: elevationElement
          ? Number(elevationElement.textContent)
          : null,
      };
    })
    .filter(
      (point) => Number.isFinite(point.lat) && Number.isFinite(point.lon),
    );

  const points = gpsPoints.map((point) => [point.lat, point.lon]);

  if (gpsPoints.length < 2) {
    throw new Error(`Aucun tracé GPS exploitable dans ${itinerary.file}`);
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

  const line = L.polyline(points, {
    color: itinerary.color,
    weight: 5,
    opacity: 0.92,
    lineCap: "round",
    lineJoin: "round",
  }).addTo(itineraryGroup);

  line.on("mouseover", () => {
    line.setStyle({
      color: SELECTED_ITINERARY_COLOR,
      weight: 7,
      opacity: 1,
    });
  });

  line.on("mouseout", () => {
    if (line === selectedItineraryLine) {
      line.setStyle({
        color: SELECTED_ITINERARY_COLOR,
        weight: 7,
        opacity: 1,
      });
    } else {
      line.setStyle({
        color: itinerary.color,
        weight: 5,
        opacity: 0.92,
      });
    }
  });

  line.bindPopup(
    '<div class="track-popup"><strong>' +
      itinerary.name +
      "</strong><br><span>" +
      points.length +
      " points GPS</span></div>",
  );

  line.on("click", (event) => {
    if (event.originalEvent) {
      L.DomEvent.stopPropagation(event.originalEvent);
    }

    if (selectedItineraryLine && selectedItineraryLine !== line) {
      const previousItinerary = selectedItineraryLine.itineraryData;

      selectedItineraryLine.setStyle({
        color: previousItinerary.color,
        weight: 5,
        opacity: 0.92,
      });
    }

    selectedItineraryLine = line;
    line.itineraryData = itinerary;

    line.setStyle({
      color: SELECTED_ITINERARY_COLOR,
      weight: 7,
      opacity: 1,
    });

    showElevationProfile(itinerary, elevationProfile);
  });

  itineraryBounds.extend(line.getBounds());
}

map.on("click", () => {
  closeElevationPanel();
});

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
  if (event.key === "Escape") {
    setSettingsOpen(false);
  }
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".settings")) {
    setSettingsOpen(false);
  }
});

window.addEventListener("resize", updateCoordinatesPosition);