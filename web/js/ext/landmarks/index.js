import { BRAND } from "../../brand.js";
import { esc } from "../../format.js";
import { t } from "../../i18n.js";
import { landmarkArt } from "../../ui/landmarks.js";

const PIN_MIN = 8;
const ART_MIN = 16;
const PIN_OFFSETS = [[0, 0], [0, 48], [48, 0], [-48, 0], [0, -48], [64, 48], [-64, 48]];
const PIN_AT_ORIGIN = [[0, 0]];
const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const contains = (box, x, y) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;

function cardGeometry(site, radius, scale) {
  const size = Math.min(112, Math.max(58, radius * 2)) * site.art.scale / scale;
  const x = site.x, y = site.y;
  const reach = Math.max(22 / scale, size * 0.42);
  return {
    site, x, y, size,
    imageX: x - size * site.art.anchorX, imageY: y - size * site.art.anchorY,
    box: { left: x - reach, right: x + reach, top: y - Math.max(22 / scale, size * 0.69), bottom: y + 22 / scale },
  };
}

function pinGeometry(site, scale, placed, pinOffsets) {
  for (const [dx, dy] of pinOffsets) {
    const x = site.x + dx / scale, y = site.y + dy / scale;
    const r = 22 / scale;
    const pin = { site, x, y, box: { left: x - r, top: y - r, right: x + r, bottom: y + r } };
    if (!placed.some((entry) => overlap(entry.box, pin.box))) return pin;
  }
  return null;
}

function drawPin(ctx, { site, x, y }, px, selected) {
  if (x !== site.x || y !== site.y) {
    ctx.beginPath();
    ctx.moveTo(site.x, site.y);
    ctx.lineTo(x, y);
    ctx.strokeStyle = BRAND.midnight;
    ctx.lineWidth = 1.5 * px;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x, y, (selected ? 10 : 8) * px, 0, Math.PI * 2);
  ctx.fillStyle = BRAND.midnight;
  ctx.fill();
  ctx.strokeStyle = BRAND.paper;
  ctx.lineWidth = 1.5 * px;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 4 * px);
  ctx.lineTo(x + 4 * px, y);
  ctx.lineTo(x, y + 4 * px);
  ctx.lineTo(x - 4 * px, y);
  ctx.closePath();
  ctx.fillStyle = BRAND.signal;
  ctx.fill();
}

export function install(app) {
  const sites = app.data.landmarks;
  if (!sites.length) return;
  let on = true;
  let imagesReady = 0;
  const images = new Map();
  let layoutKey = "", placed = [];

  function layout(radius, lens) {
    const selected = app.state.selectedLandmark;
    const key = `${radius}|${!!lens}|${selected?.id ?? ""}`;
    if (key === layoutKey) return placed;
    layoutKey = key;
    placed = [];
    const ordered = selected ? [selected, ...sites.filter((site) => site !== selected)] : sites;
    const scale = radius / app.w.grid.R;
    const pinOffsets = radius >= ART_MIN ? PIN_OFFSETS : PIN_AT_ORIGIN;
    for (const site of ordered) {
      const art = radius >= ART_MIN && (!lens || site === selected) ? cardGeometry(site, radius, scale) : null;
      const entry = art && !placed.some((other) => overlap(art.box, other.box)) ? art : pinGeometry(site, scale, placed, pinOffsets);
      if (entry) placed.push(entry);
    }
    return placed;
  }

  function imageFor(site) {
    if (!images.has(site.id)) {
      const entry = { image: null };
      images.set(site.id, entry);
      const image = new Image();
      image.src = landmarkArt(site);
      image.decode().then(() => {
        entry.image = image;
        imagesReady++;
        app.requestDraw();
      }, () => {});
    }
    return images.get(site.id).image;
  }

  app.registerStaticLayer({
    id: "landmarks",
    z: 67,
    minRpx: PIN_MIN,
    visible: () => on,
    sig: () => `${imagesReady}|${app.state.selectedLandmark?.id ?? ""}`,
    bannerRects(cam) {
      return layout(app.w.grid.R * cam.scale, app.state.lens).flatMap(({ box }) => {
        const [x, y] = cam.toScreen(box.left, box.top);
        const w = (box.right - box.left) * cam.scale, h = (box.bottom - box.top) * cam.scale;
        return x < cam.w && y < cam.h && x + w > 0 && y + h > 0 ? [{ x, y, w, h }] : [];
      });
    },
    draw(ctx, vp, _w, o) {
      for (const entry of layout(o.Rpx, o.lens)) {
        const { box, site } = entry;
        if (box.right < vp.x0 || box.left > vp.x1 || box.bottom < vp.y0 || box.top > vp.y1) continue;
        const image = entry.size ? imageFor(site) : null;
        if (image) ctx.drawImage(image, entry.imageX, entry.imageY, entry.size, entry.size);
        else drawPin(ctx, entry, 1 / vp.s, site === app.state.selectedLandmark);
      }
    },
    hit(x, y, radius) {
      return layout(radius, app.state.lens).find((entry) => contains(entry.box, x, y))?.site;
    },
    tooltip(site) {
      return `<b>${esc(t(site.name))}</b> <span class="muted"> · ${esc(t(site.category))}</span>`;
    },
    click(site) {
      app.selectLandmark(site.id);
      return true;
    },
  });

  app.ui.addMapToggle({
    id: "landmarks",
    label: t("Notable places"),
    title: t("Show landmark pins and zoom in to see the models"),
    icon: "w-landmark",
    default: true,
    keepDefault: true,
    get: () => on,
    set(value) { on = value; app.requestDraw(); },
  });
}
