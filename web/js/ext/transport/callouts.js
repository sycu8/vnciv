import { t } from "../../i18n.js";

export function createAirCallouts(showDetails, clearRoute) {
  const host = document.createElement("div");
  host.className = "transport-air-callouts";
  host.hidden = true;
  const cards = [true, false].map(origin => {
    const card = document.createElement("div");
    card.className = "transport-air-card";
    card.innerHTML = `<button type="button" class="transport-air-details"><strong></strong><small></small></button>
      <button type="button" class="transport-air-close">×</button>`;
    const details = card.firstElementChild;
    const name = details.firstElementChild;
    const airline = name.nextElementSibling;
    airline.hidden = !origin;
    details.title = t("Show air route details");
    details.onclick = showDetails;
    const close = card.lastElementChild;
    close.setAttribute("aria-label", t("Clear selected air route"));
    close.onclick = clearRoute;
    host.append(card);
    return { card, details, name, airline, origin };
  });
  document.body.append(host);

  let current = null;
  return function layout(route, cam, area) {
    host.hidden = !route;
    if (!route) return;
    if (route !== current) {
      current = route;
      host.style.setProperty("--airline-color", route.style.color);
      for (const { details, name, airline, origin } of cards) {
        const hub = origin ? route.from : route.to;
        name.textContent = `${hub.name} (${hub.id})`;
        airline.textContent = route.style.name;
        details.setAttribute("aria-label", t("Show air route details for {airport}", { airport: name.textContent }));
      }
    }
    const boxes = [...document.querySelectorAll("#motion-bar:not([hidden]), .transport-demo-badge:not([hidden])")]
      .map(control => control.getBoundingClientRect());
    for (const { card, origin } of cards) {
      const [x, y] = cam.toScreen(...(origin ? route.from : route.to).xy);
      const width = card.offsetWidth, height = card.offsetHeight;
      const left = Math.max(area.x0 + 8, Math.min(x - width / 2, area.x1 - width - 8));
      const right = left + width;
      const anchorVisible = x >= area.x0 + 5 && x <= area.x1 - 5 && y >= area.y0 + 5 && y <= area.y1 - 5;
      const box = anchorVisible && [true, false].map(above => {
        const top = above ? y - height - 12 : y + 12;
        return { top, bottom: top + height, left, right, above };
      }).find(b => b.top >= area.y0 + 4 && b.bottom <= area.y1 - 4 && b.right <= area.x1 - 8
        && !boxes.some(other => b.left < other.right + 8 && b.right > other.left - 8
          && b.top < other.bottom + 8 && b.bottom > other.top - 8));
      card.style.visibility = box ? "visible" : "hidden";
      if (!box) continue;
      boxes.push(box);
      card.classList.toggle("is-above", box.above);
      card.style.transform = `translate(${Math.round(box.left)}px, ${Math.round(box.top)}px)`;
      card.style.setProperty("--air-anchor", `${Math.max(10, Math.min(width - 10, x - left))}px`);
    }
  };
}
