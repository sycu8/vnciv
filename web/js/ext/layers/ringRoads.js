import { esc } from "../../format.js";
import { LANG, t } from "../../i18n.js";
import { showPanel } from "../../ui/infoPanel.js";

const MIN_RPX = 11;
const STYLES = {
  open: { color: "#ffcb63", dashed: false },
  construction: { color: "#ff986f", dashed: true },
};
const statusName = (segment) => {
  if (segment.approximate) return t("Open in the OpenStreetMap extract");
  return segment.status === "open" ? t("Open to traffic") : t("Under construction");
};
const dateFormat = new Intl.DateTimeFormat(LANG, { dateStyle: "medium", timeZone: "UTC" });
function statusDate(segment) {
  const date = dateFormat.format(new Date(segment.checked));
  return segment.approximate ? t("OpenStreetMap extract dated {date}", { date }) : t("Status checked on {date}", { date });
}

function https(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function projectSegments(data) {
  if (data?.version !== 1 || !Array.isArray(data.segments)) return [];
  return data.segments.flatMap((segment) => {
    const { id, name, status, checked, source, geometrySource, xy, approximate } = segment ?? {};
    if (!id || !name?.vi || !name?.en || !Object.hasOwn(STYLES, status) || !Number.isFinite(Date.parse(checked)) ||
        !https(source) || !https(geometrySource) || !Array.isArray(xy) || xy.length < 2 ||
        xy.some((p) => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite))) return [];
    const bbox = [Infinity, Infinity, -Infinity, -Infinity];
    const path = new Path2D();
    xy.forEach(([x, y], i) => {
      bbox[0] = Math.min(bbox[0], x);
      bbox[1] = Math.min(bbox[1], y);
      bbox[2] = Math.max(bbox[2], x);
      bbox[3] = Math.max(bbox[3], y);
      if (i === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    });
    return [{ id, name: name[LANG], status, checked, source, geometrySource, approximate, xy, bbox, path }];
  });
}

function nearestSegment(segments, x, y, radius) {
  let best = radius * radius, result = null;
  for (const segment of segments) {
    const [x0, y0, x1, y1] = segment.bbox;
    if (x < x0 - radius || x > x1 + radius || y < y0 - radius || y > y1 + radius) continue;
    const pts = segment.xy;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      const dx = bx - ax, dy = by - ay, lengthSquared = dx * dx + dy * dy;
      if (!lengthSquared) continue;
      const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lengthSquared));
      const distance = (x - ax - u * dx) ** 2 + (y - ay - u * dy) ** 2;
      if (distance >= best) continue;
      best = distance;
      result = segment;
    }
  }
  return result;
}

function drawSegments(ctx, vp, lens, segments) {
  const { s } = vp;
  ctx.globalAlpha = lens ? 0.65 : 1;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const segment of segments) {
    const [x0, y0, x1, y1] = segment.bbox;
    const margin = 6 / s;
    if (x1 + margin < vp.x0 || x0 - margin > vp.x1 || y1 + margin < vp.y0 || y0 - margin > vp.y1) continue;
    const style = STYLES[segment.status];
    ctx.setLineDash(style.dashed ? [9 / s, 9 / s] : []);
    ctx.strokeStyle = "#29313b";
    ctx.lineWidth = 6 / s;
    ctx.stroke(segment.path);
    ctx.strokeStyle = style.color;
    ctx.lineWidth = 3.5 / s;
    ctx.stroke(segment.path);
  }
}

export async function installRingRoads(app, roadsOn) {
  const segments = projectSegments(await app.loadData("ring-roads"));
  if (!segments.length) return;
  const isOpen = () => app.panels.element.dataset.kind === "ring-road";
  const close = () => {
    if (!isOpen()) return false;
    app.panels.close();
    return true;
  };
  app.on("escape", close);
  app.on("mapclick", ({ layer }) => { if (layer !== "ring-roads") close(); });
  app.on("maptoggle", () => { if (!roadsOn()) close(); });
  app.registerStaticLayer({
    id: "ring-roads", z: app.layerZ.CITIES + 2, minRpx: MIN_RPX,
    visible: roadsOn,
    draw: (ctx, vp, _w, o) => drawSegments(ctx, vp, o.lens, segments),
    hit: (x, y, Rpx) => nearestSegment(segments, x, y, (app.isMobile() ? 17 : 7) * app.w.grid.R / Rpx),
    tooltip: (segment) => `<b>${esc(segment.name)}</b><br>${esc(statusName(segment))} · ${esc(statusDate(segment))}`,
    click(segment) {
      app.clearSelection();
      const source = (href, label) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>`;
      showPanel({
        kind: "ring-road", kindLabel: t("Ring road"), stripe: STYLES[segment.status].color,
        title: segment.name,
        sub: esc(statusName(segment)),
        headExtra: `<div class="cp-pop">${esc(statusDate(segment))}</div>`,
        sections: segment.approximate ? [{
          title: t("Geometry source"),
          html: `<p>${esc(t("Approximate alignment, snapped to the map’s hex grid."))}</p>`,
        }] : [],
        foot: segment.source === segment.geometrySource
          ? source(segment.source, t("OpenStreetMap extract"))
          : `${source(segment.source, t("Status source"))} · ${source(segment.geometrySource, t("Geometry source"))}`,
        onClose: close,
        wire: (panel) => panel.querySelector(".cp-close").focus({ preventScroll: true }),
      });
      return true;
    },
  });
}
