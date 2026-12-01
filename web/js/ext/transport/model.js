export const CARRIERS = {
  VN: { name: "Vietnam Airlines", color: "#086e9a", dash: [] },
  VJ: { name: "Vietjet", color: "#b13720", dash: [8, 4] },
  VU: { name: "Vietravel Airlines", color: "#783bb0", dash: [2, 5] },
};

export const airLayer = (code) => `air-${code.toLowerCase()}`;
export const hubKey = (hub) => `${hub.kind}-${hub.id}`;
const DAY = 86400000;

export function scheduleDate(offset = 0, date = null) {
  const clock = date ? Date.parse(`${date}T00:00:00Z`) : Date.now() + 7 * 3600000;
  return new Date(clock + offset * DAY).toISOString().slice(0, 10);
}

export function makePath(points) {
  const distance = [0];
  for (let i = 1; i < points.length; i++) {
    distance.push(distance[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const length = distance.at(-1);
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  return { points, distance, length, box: { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) } };
}

export function pathPoint(path, fraction) {
  const target = Math.max(0, Math.min(1, fraction)) * path.length;
  let low = 1, high = path.points.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (path.distance[mid] < target) low = mid + 1;
    else high = mid;
  }
  const [x, y] = path.points[low - 1], [u, v] = path.points[low];
  const span = path.distance[low] - path.distance[low - 1];
  const part = span ? (target - path.distance[low - 1]) / span : 0;
  return { x: x + (u - x) * part, y: y + (v - y) * part, angle: Math.atan2(v - y, u - x) };
}

export function airPath(from, to, carrier) {
  const [x, y] = from.xy, [u, v] = to.xy;
  const dx = u - x, dy = v - y;
  // The sign flips with direction, so reciprocal routes draw on opposite sides.
  const bend = .10 + .075 * Object.keys(CARRIERS).indexOf(carrier);
  return makePath(Array.from({ length: 33 }, (_, i) => {
    const t = i / 32, bulge = 4 * t * (1 - t) * bend;
    return [x + dx * t - dy * bulge, y + dy * t + dx * bulge];
  }));
}

export function compileTransport(hubs) {
  const airports = hubs.airports.map(hub => ({ ...hub, kind: "airport" }));
  const stations = hubs.stations.map(hub => ({ ...hub, kind: "station" }));
  const byAirport = new Map(airports.map(hub => [hub.id, hub]));
  const byStation = new Map(stations.map(hub => [hub.id, hub]));
  const byHub = new Map([...airports, ...stations].map(hub => [hubKey(hub), hub]));
  const order = new Map(stations.map((hub, index) => [hub.id, index]));
  const byLeg = new Map(hubs.legs.map(leg => [leg.from, leg]));
  const paths = new Map();

  function railPath(from, to) {
    const key = `${from}/${to}`;
    if (paths.has(key)) return paths.get(key);
    const a = order.get(from), b = order.get(to);
    if (a == null || b == null || a === b) return null;
    const start = Math.min(a, b), end = Math.max(a, b);
    const points = [];
    for (let i = start; i < end; i++) {
      const leg = byLeg.get(stations[i].id);
      if (leg?.to !== stations[i + 1].id) {
        paths.set(key, null);
        return null;
      }
      points.push(...(i > start ? leg.points.slice(1) : leg.points));
    }
    const path = makePath(a < b ? points : points.reverse());
    paths.set(key, path);
    return path;
  }

  return { airports, stations, byAirport, byStation, byHub, railPath, legs: hubs.legs.map(leg => makePath(leg.points)) };
}

function scheduleEntry(row, date, dateRequired) {
  return !dateRequired || (row.source?.startsWith("https://") && row.fromDate <= date && date <= row.toDate
    && (!row.days || row.days.includes(new Date(`${date}T00:00:00Z`).getUTCDay())));
}

export function compiledAir(transport, entries, date, published) {
  const routes = new Map();
  for (const row of entries ?? []) {
    if (!Object.hasOwn(CARRIERS, row.carrier) || !scheduleEntry(row, date, published)) continue;
    const from = transport.byAirport.get(row.from), to = transport.byAirport.get(row.to);
    if (!from || !to || from === to) continue;
    const id = `${row.carrier}-${row.from}-${row.to}`;
    if (!routes.has(id)) routes.set(id, { ...row, id, from, to, path: airPath(from, to, row.carrier) });
  }
  return [...routes.values()];
}

export function compiledRail(transport, entries, date, published) {
  const trips = [];
  // A train after midnight may still belong to the previous service day.
  for (const dayOffset of [-1, 0]) {
    const serviceDate = scheduleDate(dayOffset, date);
    const time = (minute) => Number.isInteger(minute) && minute >= 0 ? minute + dayOffset * 1440 : null;
    for (const row of entries ?? []) {
      if (!scheduleEntry(row, serviceDate, published) || !Array.isArray(row.stops)) continue;
      const stops = row.stops.map(stop => ({
        hub: transport.byStation.get(stop.station),
        arrival: time(stop.arrival),
        departure: time(stop.departure),
      }));
      if (stops.length < 2 || stops.some(stop => !stop.hub)) continue;
      if (stops[0].departure >= 1440 || (dayOffset === -1 && !stops.some(stop => stop.departure != null && stop.departure >= 0))) continue;
      const segments = stops.slice(1).map((to, i) => {
        const from = stops[i];
        return { from, to, path: transport.railPath(from.hub.id, to.hub.id) };
      });
      trips.push({ ...row, key: `${row.id}@${serviceDate}`, serviceDate, stops, segments });
    }
  }
  return trips;
}

export function trainPosition(trip, minute) {
  const end = trip.stops.at(-1);
  if ((trip.stops[0].arrival != null && minute < trip.stops[0].arrival)
      || (end.departure != null && minute > end.departure)) return null;
  for (const stop of trip.stops) {
    if (stop.arrival != null && stop.departure != null && stop.arrival <= minute && minute <= stop.departure) {
      return { x: stop.hub.xy[0], y: stop.hub.xy[1], angle: 0, stopped: true, hub: stop.hub };
    }
  }
  const segment = trip.segments.find(({ from, to }) =>
    from.departure != null && to.arrival != null && from.departure < minute && minute < to.arrival);
  if (!segment?.path) return null;
  return { ...pathPoint(segment.path, (minute - segment.from.departure) / (segment.to.arrival - segment.from.departure)), stopped: false };
}
