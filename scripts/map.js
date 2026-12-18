export const MONT_BLANC = [45.8326, 6.8652];
export const SELECTED_ITINERARY_COLOR = "#16a34a";

export function initMap() {
  const INITIAL_ZOOM = 12;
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

  return { map, coordinatesDisplay };
}
