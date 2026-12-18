import { escapeHTML } from "./utils.js";

export function initMaterials() {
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
                  hostname = new URL(product.url).hostname.replace(
                    /^www\./,
                    "",
                  );
                } catch {}

                return `
                <article class="material-product" data-category-index="${categoryIndex}" data-product-index="${productIndex}" tabindex="0" role="button" aria-label="Voir ${escapeHTML(product.title)}">
                  <div class="material-product-image">
                    ${
                      product.image
                        ? `<img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.title)}" loading="lazy">`
                        : `<span class="material-image-fallback"><i class="fa-solid fa-mountain"></i></span>`
                    }
                  </div>
                  <div class="material-product-copy">
                    <span class="material-product-brand">${escapeHTML(product.brand || hostname)}</span>
                    <h4>${escapeHTML(product.title)}</h4>
                    <div class="material-product-meta">
                      ${product.weight ? `<span><i class="fa-solid fa-weight-hanging"></i> ${escapeHTML(product.weight)}</span>` : ""}
                    </div>
                    <p>${escapeHTML(product.description || "")}</p>
                    <div class="material-product-bottom">
                      ${product.price ? `<strong>${escapeHTML(product.price)}</strong>` : `<span></span>`}
                      <span class="material-product-more">Détails <i class="fa-solid fa-arrow-up-right-from-square"></i></span>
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
              ? `<img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.title)}">`
              : `<i class="fa-solid fa-mountain"></i>`
          }
        </div>
        <div class="material-detail-content">
          <span class="material-product-brand">${escapeHTML(product.brand || "")}</span>
          <h2>${escapeHTML(product.title || "Produit")}</h2>
          ${
            product.weight
              ? `
            <div class="material-detail-weight">
              <i class="fa-solid fa-weight-hanging"></i>
              Poids : <strong>${escapeHTML(product.weight)}</strong>
            </div>
          `
              : ""
          }
          ${product.description ? `<p>${escapeHTML(product.description)}</p>` : ""}
          <div class="material-detail-bottom">
            ${product.price ? `<strong>${escapeHTML(product.price)}</strong>` : ""}
            ${
              product.url
                ? `
              <a href="${escapeHTML(product.url)}" target="_blank" rel="noopener noreferrer">
                Voir le produit
                <i class="fa-solid fa-arrow-up-right-from-square"></i>
              </a>
            `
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

  function handleMaterialSelection(card) {
    const category =
      materialsData.categories[Number(card.dataset.categoryIndex)];
    const product = category?.products?.[Number(card.dataset.productIndex)];

    if (product) openMaterialDetail(product);
  }

  materialsContainer?.addEventListener("click", (event) => {
    const card = event.target.closest(".material-product");
    if (card) handleMaterialSelection(card);
  });

  materialsContainer?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;

    const card = event.target.closest(".material-product");
    if (!card) return;

    event.preventDefault();
    handleMaterialSelection(card);
  });
}
