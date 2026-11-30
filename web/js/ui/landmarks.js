import { esc } from "../format.js";
import { ROOT, placeName, t } from "../i18n.js";
import { showPanel } from "./infoPanel.js";

export const landmarkArt = (site) => `${ROOT}landmarks/${site.id}.webp`;

export function landmarkSection(sites, matches) {
  const local = (sites || []).filter(matches);
  if (!local.length) return null;
  return {
    title: t("Notable places"),
    html: `<div class="city-list">${local.map((site) => `<button type="button" class="city-row" data-landmark="${esc(site.id)}">
      <span class="cr-name">${esc(t(site.name))}</span>
      <span class="cr-pop">${esc(t(site.category))}</span><span class="cr-go" aria-hidden="true">›</span>
    </button>`).join("")}</div>`,
  };
}

export function wireLandmarks(panel, onLandmark) {
  panel.querySelectorAll("[data-landmark]").forEach((button) => {
    button.onclick = () => onLandmark(button.dataset.landmark);
  });
}

export function openLandmarkPanel(site, province, { onClose, onProvince }) {
  const name = t(site.name);
  const location = placeName(province);
  showPanel({
    kind: "landmark",
    kindLabel: t(site.category),
    stripe: "var(--brand-dark-accent)",
    title: name,
    sub: esc(location),
    sections: [{
      title: t("About this place"),
      html: `<p class="landmark-description">${esc(t(site.description))}</p>
        <a class="landmark-source" href="${esc(site.source)}" target="_blank" rel="noopener">${esc(t("Read the source"))}</a>
        <figure class="landmark-figure">
          <img src="${esc(landmarkArt(site))}" width="512" height="512" alt="${esc(t("Illustration of {name}", { name }))}">
          <figcaption>${esc(t("Illustrative 3D model · approximate map position"))}</figcaption>
        </figure>
        <button type="button" class="city-row landmark-province" data-landmark-province>${esc(t("Open {name}", { name: location }))}</button>`,
    }],
    onClose,
    wire(panel) {
      const figure = panel.querySelector(".landmark-figure");
      const img = figure.querySelector("img");
      const hideFigure = () => { figure.hidden = true; };
      img.addEventListener("error", hideFigure, { once: true });
      if (img.complete && !img.naturalWidth) hideFigure();
      panel.querySelector("[data-landmark-province]").onclick = onProvince;
    },
  });
}
