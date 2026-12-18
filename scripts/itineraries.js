import { escapeHTML } from "./utils.js";
import { MONT_BLANC, SELECTED_ITINERARY_COLOR } from "./map.js";

export function initItineraries(map, coordinatesElement) {
  const coordinatesDisplay = coordinatesElement;
  const itineraryFiles = [
    { file: "p1p2.gpx", name: "Étape 1 · P1 → P2" },
    { file: "p2p3.gpx", name: "Étape 2 · P2 → P3" },
    { file: "p3p4.gpx", name: "Étape 3 · P3 → P4" },
    { file: "p4p5.gpx", name: "Étape 4 · P4 → P5" },
    { file: "p5p6.gpx", name: "Étape 5 · P5 → P6" },
    { file: "p6p7.gpx", name: "Étape 6 · P6 → P7" },
  ].map((itinerary) => ({ ...itinerary, color: "#FF2900" }));

  const itineraryBounds = L.latLngBounds([MONT_BLANC]);
  const itineraryGroup = L.featureGroup().addTo(map);
  const elevationPanel = document.getElementById("elevationPanel");
  const elevationTitle = document.getElementById("elevationTitle");
  const elevationCanvas = document.getElementById("elevationChart");

  let elevationChart = null;
  let selectedItineraryLine = null;

  function updateCoordinatesPosition() {
    coordinatesDisplay?.classList.toggle(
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

    if (!h) return `${m} min`;
    if (!m) return `${h} h`;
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
    if (distance <= profile[0].distance) return profile[0].elevation;

    const last = profile[profile.length - 1];
    if (distance >= last.distance) return last.elevation;

    let low = 0;
    let high = profile.length - 1;

    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (profile[middle].distance < distance) low = middle + 1;
      else high = middle;
    }

    const next = profile[low];
    const previous = profile[low - 1];
    const ratio =
      (distance - previous.distance) / (next.distance - previous.distance);

    return previous.elevation + ratio * (next.elevation - previous.elevation);
  }

  function estimateHikingTime(profile) {
    if (profile.length < 2) return null;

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

      return { distance: point.distance, elevation: averageElevation };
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
      totalMinutes += baseMinutes * (1 + config.fatigueImpact * averageFatigue);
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
    const estimatedHours = hikingEstimate?.hours ?? 0;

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
          legend: { display: false },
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
            grid: { display: false },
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
        fetch(`MB_Itin%C3%A9raires/${file}`).then((response) =>
          response.text(),
        ),
      );
    }

    return itineraryCache.get(file);
  }

  let isMapDragging = false;

  map.on("dragstart", () => (isMapDragging = true));
  map.on("dragend", () => (isMapDragging = false));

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
      if (event.originalEvent) L.DomEvent.stopPropagation(event.originalEvent);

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
}
