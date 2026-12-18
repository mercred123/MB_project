export function initInterface(map, updateCoordinatesPosition = () => {}) {
  const settingsButton = document.getElementById("settingsButton");
  const settingsPanel = document.getElementById("settingsPanel");

  function setSettingsOpen(open) {
    settingsPanel.hidden = !open;
    settingsButton.setAttribute("aria-expanded", String(open));
  }

  settingsButton.addEventListener("click", () =>
    setSettingsOpen(settingsPanel.hidden),
  );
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
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        map.invalidateSize({ animate: false, pan: false }),
      ),
    );
  }

  function setToolsOpen(open) {
    toolsPanel.hidden = !open;
    document.body.classList.toggle("tools-open", open);
    toolsButton.setAttribute("aria-expanded", String(open));

    if (open) setSettingsOpen(false);

    setTimeout(refreshMapSize, 350);
  }

  toolsButton.addEventListener("click", () => setToolsOpen(toolsPanel.hidden));
  closeToolsButton.addEventListener("click", () => setToolsOpen(false));

  document.querySelectorAll(".tools-nav-item").forEach((button) => {
    button.addEventListener("click", () => {
      const target = button.dataset.section;

      document
        .querySelectorAll(".tools-nav-item")
        .forEach((item) => item.classList.remove("active"));
      document
        .querySelectorAll(".tools-section")
        .forEach((section) => section.classList.remove("active"));

      button.classList.add("active");
      document.getElementById(`section-${target}`)?.classList.add("active");
    });
  });

  map.on("movestart zoomstart", () =>
    map.getContainer().classList.add("map-moving"),
  );
  map.on("moveend zoomend", () =>
    map.getContainer().classList.remove("map-moving"),
  );

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".settings")) setSettingsOpen(false);
  });

  window.addEventListener("resize", updateCoordinatesPosition);

  let materialsData = { categories: [] };
}
