import { escapeHTML } from "./utils.js";

export function initTransports() {
  async function loadTransports() {
    const list = document.getElementById("transportsList");
    const count = document.getElementById("transportCount");
    const response = await fetch("./data/trajet.json");
    const transports = await response.json();

    count.textContent = `${transports.length} trajet${transports.length > 1 ? "s" : ""}`;

    list.innerHTML = transports
      .map(
        (transport) => `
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
              <a href="${escapeHTML(transport.url)}" target="_blank" rel="noopener noreferrer">
                Voir le trajet
                <i class="fa-solid fa-arrow-up-right-from-square"></i>
              </a>
            </div>
          </article>
        `,
      )
      .join("");
  }

  loadTransports();
}
