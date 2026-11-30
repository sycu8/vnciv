import { esc } from "../format.js";
import { ROOT, placeName, t } from "../i18n.js";
import { showPanel } from "./infoPanel.js";

export const landmarkArt = (site) => `${ROOT}landmarks/${site.id}.webp`;
const mapLink = (site) => {
  const url = new URL("https://www.openstreetmap.org/");
  url.search = new URLSearchParams({ mlat: site.lat, mlon: site.lon });
  url.hash = `map=15/${site.lat}/${site.lon}`;
  return url.href;
};

function hideBrokenImage(img, container) {
  const hide = () => { container.hidden = true; };
  img.addEventListener("error", hide, { once: true });
  if (img.complete && !img.naturalWidth) hide();
}

export function landmarkSection(sites, matches) {
  const local = (sites || []).filter(matches);
  if (!local.length) return null;
  return {
    title: t("Notable places"),
    html: `<div class="landmark-gallery">${local.map((site) => `<button type="button" class="landmark-card" data-landmark="${esc(site.id)}">
      <span class="landmark-card-art"><img src="${esc(landmarkArt(site))}" alt="" loading="lazy" decoding="async" width="512" height="512"></span>
      <span class="landmark-card-name">${esc(t(site.name))}</span>
      <span class="landmark-card-kind">${esc(t(site.category))}</span>
    </button>`).join("")}</div>`,
  };
}

export function wireLandmarks(panel, onLandmark) {
  panel.querySelectorAll("[data-landmark]").forEach((button) => {
    button.onclick = () => onLandmark(button.dataset.landmark);
    hideBrokenImage(button.querySelector("img"), button.querySelector(".landmark-card-art"));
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
        <div class="landmark-links">
          ${site.source ? `<a class="landmark-source" href="${esc(site.source)}" target="_blank" rel="noopener">${esc(t("Read the source"))}</a>` : ""}
          <a class="landmark-source" href="${esc(mapLink(site))}" target="_blank" rel="noopener">${esc(t("View on OpenStreetMap"))}</a>
        </div>
        <figure class="landmark-figure">
          <img src="${esc(landmarkArt(site))}" width="512" height="512" alt="${esc(t("Illustration of {name}", { name }))}">
          <figcaption>${esc(t("Illustrative 3D model · approximate map position"))}</figcaption>
        </figure>
        <button type="button" class="city-row landmark-province" data-landmark-province>${esc(t("Open {name}", { name: location }))}</button>`,
    }],
    onClose,
    wire(panel) {
      const figure = panel.querySelector(".landmark-figure");
      hideBrokenImage(figure.querySelector("img"), figure);
      panel.querySelector("[data-landmark-province]").onclick = onProvince;
    },
  });
}
