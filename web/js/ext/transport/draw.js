import { BRAND } from "../../brand.js";
import { ROOT } from "../../i18n.js";
import { airLanes, flightArrows, pathPoint } from "./model.js";

const R_DETAIL = 18;
export const artUrl = (hub) => `${ROOT}transport/${hub.art}.webp`;
const HUB_COLOR = { airport: "#155b8b", station: "#83451f" };
export const TRACK = "#87532d";
export const inView = (box, vp, pad = 0) =>
  box.x0 <= vp.x1 + pad && box.x1 >= vp.x0 - pad && box.y0 <= vp.y1 + pad && box.y1 >= vp.y0 - pad;

function line(ctx, path) {
  ctx.beginPath();
  ctx.moveTo(...path.points[0]);
  for (const point of path.points.slice(1)) ctx.lineTo(...point);
  ctx.stroke();
}

function arrow(ctx, point, size) {
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(point.angle);
  ctx.beginPath();
  ctx.moveTo(size * .72, 0);
  ctx.lineTo(-size * .40, size * .43);
  ctx.lineTo(-size * .30, 0);
  ctx.lineTo(-size * .40, -size * .43);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

export function drawRoute(ctx, path, style, vp, { strong = false } = {}) {
  const px = 1 / vp.s;
  if (!inView(path.box, vp, 12 * px)) return;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.setLineDash([]);
  ctx.strokeStyle = BRAND.paper;
  ctx.lineWidth = (strong ? 5.5 : 4.3) * px;
  line(ctx, path);
  ctx.setLineDash((style.dash ?? []).map(value => value * px));
  ctx.strokeStyle = style.color;
  ctx.lineWidth = (strong ? 3.2 : 2.1) * px;
  line(ctx, path);
  ctx.setLineDash([]);
}

function flightArrow(ctx, point, color, px, size) {
  ctx.fillStyle = color;
  ctx.strokeStyle = BRAND.paper;
  ctx.lineWidth = px;
  arrow(ctx, point, size * px);
}

export function drawFlights(ctx, routes, vp) {
  for (const lane of airLanes(routes, vp.s)) {
    const { path, style } = lane;
    if (!inView(path.box, vp, 12 / vp.s)) continue;
    drawRoute(ctx, path, style, vp);
    const length = path.length * vp.s;
    if (length > 24) {
      for (const { point } of flightArrows(lane)) flightArrow(ctx, point, style.color, 1 / vp.s, Math.min(10, length / 4));
    }
  }
}

function airportDot(ctx, hub, color, px, radius) {
  ctx.beginPath();
  ctx.arc(...hub.xy, radius * px, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = BRAND.paper;
  ctx.lineWidth = 2 * px;
  ctx.stroke();
}

export function drawSelectedFlight(ctx, route, scale) {
  const { path, style } = route;
  drawRoute(ctx, path, { color: style.color }, { ...path.box, s: scale }, { strong: true });
  const px = 1 / scale;
  if (path.length * scale > 42) flightArrow(ctx, pathPoint(path, .51), style.color, px, 13);
  for (const hub of [route.from, route.to]) airportDot(ctx, hub, style.color, px, 6);
}

export function drawTrip(ctx, trip, vp) {
  for (const { path } of trip.segments) {
    if (path) drawRoute(ctx, path, { color: TRACK }, vp, { strong: true });
  }
}

export function drawTrain(ctx, position, px, selected) {
  const size = (selected ? 13 : 10) * px;
  ctx.save();
  ctx.translate(position.x, position.y);
  if (!position.stopped) ctx.rotate(position.angle);
  ctx.fillStyle = TRACK;
  ctx.strokeStyle = BRAND.paper;
  ctx.lineWidth = 1.3 * px;
  ctx.beginPath();
  ctx.roundRect(-size * .77, -size * .45, size * 1.54, size * .90, size * .21);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = BRAND.paper;
  if (position.stopped) ctx.fillRect(-size * .19, -size * .18, size * .38, size * .36);
  else {
    ctx.beginPath();
    ctx.moveTo(size * .47, 0);
    ctx.lineTo(-size * .07, -size * .22);
    ctx.lineTo(-size * .07, size * .22);
    ctx.fill();
  }
  ctx.restore();
}

function pill(ctx, hub, px, selected, hasImage, label) {
  const [x, y] = hub.xy;
  const cy = y + (hasImage ? 19 * px : 0);
  const r = 8 * px;
  ctx.beginPath();
  ctx.roundRect(x - r, cy - r, 2 * r, 2 * r, 4 * px);
  ctx.fillStyle = HUB_COLOR[hub.kind];
  ctx.fill();
  ctx.strokeStyle = selected ? BRAND.signal : BRAND.paper;
  ctx.lineWidth = (selected ? 2.4 : 1.35) * px;
  ctx.stroke();
  ctx.fillStyle = BRAND.paper;
  ctx.font = `700 ${10 * px}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(hub.kind === "airport" ? "✈" : "▣", x, cy);
  if (label) {
    ctx.textAlign = "left";
    ctx.strokeStyle = BRAND.midnight;
    ctx.lineWidth = 2.6 * px;
    ctx.strokeText(label, x + 11 * px, cy);
    ctx.fillText(label, x + 11 * px, cy);
  }
}

export function hubGeometry(hub, radius, scale) {
  const [x, y] = hub.xy;
  const size = radius >= R_DETAIL ? Math.min(124, Math.max(62, radius * 2.45)) / scale : 0;
  const reach = Math.max(22 / scale, size * .42);
  return { x0: x - reach, x1: x + reach, y0: y - Math.max(22 / scale, size * .57), y1: y + 29 / scale, size };
}

export function drawHubs(ctx, hubs, vp, radius, selected, imageFor, flightHubs, flight) {
  const px = 1 / vp.s;
  const occupied = [];
  const artBoxes = [];
  const ordered = hubs.includes(selected) ? [selected, ...hubs.filter(hub => hub !== selected)] : hubs;
  for (const hub of ordered) {
    const [x, y] = hub.xy;
    const geo = hubGeometry(hub, radius, vp.s);
    if (!inView(geo, vp, 25 * px)) continue;
    const image = geo.size && !artBoxes.some(box => inView(box, geo)) && imageFor(hub);
    if (image) {
      artBoxes.push(geo);
      ctx.drawImage(image, x - geo.size * .50, y - geo.size * .65, geo.size, geo.size);
    }
    if (flight?.from === hub || flight?.to === hub) continue;
    if (hub.kind === "airport" && (flight || flightHubs.has(hub)) && !image) {
      airportDot(ctx, hub, hub === selected ? BRAND.midnight : HUB_COLOR.airport, px, hub === selected ? 6 : 4.5);
      ctx.textAlign = "center";
      const text = hub.iata ? `${hub.name} (${hub.iata})` : hub.name;
      ctx.font = `700 ${11 * px}px "Myriad Pro", system-ui, sans-serif`;
      const width = ctx.measureText(text).width;
      const box = { x0: x - width / 2, x1: x + width / 2, y0: y + 7 * px, y1: y + 20 * px };
      if (!occupied.some(other => inView(other, box, 2 * px))) {
        occupied.push(box);
        ctx.textBaseline = "top";
        ctx.strokeStyle = BRAND.paper;
        ctx.lineWidth = 3 * px;
        ctx.strokeText(text, x, box.y0);
        ctx.fillStyle = BRAND.midnight;
        ctx.fillText(text, x, box.y0);
      }
      continue;
    }
    const text = hub.kind === "airport" ? hub.iata || hub.name : hub.name;
    const label = radius >= 6 || hub.kind === "airport" || hub.art !== "station-local" || hub === selected;
    const cy = y + (image ? 19 * px : 0);
    const box = { x0: x, x1: x + (18 + text.length * 6.5) * px, y0: cy - 9 * px, y1: cy + 9 * px };
    const fits = label && !occupied.some(other => inView(other, box));
    if (fits) occupied.push(box);
    pill(ctx, hub, px, hub === selected, image, fits ? text : "");
  }
}

export function distanceToPath(x, y, path, limit) {
  if (!inView(path.box, { x0: x, x1: x, y0: y, y1: y }, limit)) return Infinity;
  let nearest = Infinity;
  for (let i = 1; i < path.points.length; i++) {
    const [ax, ay] = path.points[i - 1], [bx, by] = path.points[i];
    const dx = bx - ax, dy = by - ay;
    const denominator = dx * dx + dy * dy;
    const t = denominator ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / denominator)) : 0;
    nearest = Math.min(nearest, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return nearest;
}
