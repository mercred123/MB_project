import { escapeHTML, getPointCoordinates, getGuardedMonths } from "./utils.js";

export function initPoints({
  map,
  mountains,
  landmarks,
  refuges,
  transports,
  toolsPanel,
  refreshMapSize,
}) {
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
                    <button class="sleep-refuge-locate" type="button" data-lat="${coordinates?.[0] ?? ""}" data-lng="${coordinates?.[1] ?? ""}">
                      <i class="fa-solid fa-location-dot"></i>
                      Voir sur la carte
                    </button>
                    ${
                      refuge.website
                        ? `
                          <a href="${escapeHTML(refuge.website)}" target="_blank" rel="noopener noreferrer" class="sleep-refuge-website">
                            <i class="fa-solid fa-arrow-up-right-from-square"></i>
                          </a>
                        `
                        : ""
                    }
                  </div>
                </div>
                ${
                  refuge.image
                    ? `
                      <div class="sleep-refuge-image">
                        <img src="${escapeHTML(refuge.image)}" alt="Photo de ${escapeHTML(refuge.title)}" loading="lazy">
                      </div>
                    `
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

            if (marker) marker.openPopup();
          });
        }, 100);
      });
    });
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
          </a>
        `,
      refuge.mail &&
        `
          <a class="refuge-action" href="mailto:${escapeHTML(refuge.mail)}">
            <i class="fa-solid fa-envelope"></i> E-mail
          </a>
        `,
      refuge.website &&
        `
          <a class="refuge-action" href="${escapeHTML(refuge.website)}" target="_blank" rel="noopener noreferrer">
            <i class="fa-solid fa-globe"></i> Site
          </a>
        `,
    ].filter(Boolean);

    return `
      <div class="refuge-card">
        <div class="refuge-header">
          <div>
            <h2>${escapeHTML(refuge.title || "Refuge non renseigné")}</h2>
            <p>${escapeHTML(refuge.altitude ?? "—")} m &nbsp; ${escapeHTML(refuge.capacity ?? "—")} places</p>
          </div>
          <div class="refuge-header-actions">
            <button class="refuge-close" aria-label="Fermer">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        ${
          contactLinks.length
            ? `<div class="refuge-actions">${contactLinks.join("")}</div>`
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
                        <div class="refuge-month${isGuarded ? " is-guarded" : ""}" title="${isGuarded ? "Gardé" : "Non gardé"}" aria-label="${month} : ${isGuarded ? "gardé" : "non gardé"}">
                          <div class="refuge-month-bar" style="background-color:${isGuarded ? "#16a36a" : "#d9dee5"}"></div>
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
}
