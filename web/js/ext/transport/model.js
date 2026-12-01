export const CARRIERS = {
  VN: { name: "Vietnam Airlines", color: "#086e9a", dash: [] },
  VJ: { name: "Vietjet", color: "#b13720", dash: [8, 4] },
  VU: { name: "Vietravel Airlines", color: "#783bb0", dash: [2, 5] },
};
const EXTRA_COLORS = ["#087a60", "#88451c", "#3d55ad", "#a52274", "#4d6247", "#5a4e90"];

export function airlineStyle(code, name = code, order = 0) {
  return CARRIERS[code] ?? { name, color: EXTRA_COLORS[order % EXTRA_COLORS.length], dash: [10, 3, 2, 3] };
}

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

export function airLanes(routes, scale) {
  const pairs = new Map();
  for (const route of routes) {
    const forward = route.from.id < route.to.id;
    const [from, to] = forward ? [route.from, route.to] : [route.to, route.from];
    const key = `${from.id}/${to.id}`;
    if (!pairs.has(key)) pairs.set(key, { from, to, airlines: new Map() });
    const { airlines } = pairs.get(key);
    if (!airlines.has(route.carrier)) airlines.set(route.carrier, { style: route.style });
    airlines.get(route.carrier)[forward ? "forward" : "reverse"] = route;
  }
  return [...pairs.values()].flatMap(({ from, to, airlines }) => {
    const [x, y] = from.xy, [u, v] = to.xy;
    const dx = u - x, dy = v - y, length = Math.hypot(dx, dy);
    const last = airlines.size - 1;
    const separation = Math.min(5, 20 / Math.max(1, last)) / scale;
    const join = Math.min(.18, 16 / (length * scale));
    return [...airlines.keys()].sort().map((code, i) => {
      const offset = length ? (i - last / 2) * separation / length : 0;
      const path = offset ? makePath([
        from.xy, [x + dx * join - dy * offset, y + dy * join + dx * offset],
        [u - dx * join - dy * offset, v - dy * join + dx * offset], to.xy,
      ]) : makePath([from.xy, to.xy]);
      return { path, ...airlines.get(code) };
    });
  });
}

export function flightArrows({ path, forward, reverse }) {
  const arrows = [];
  if (forward) arrows.push({ route: forward, point: pathPoint(path, reverse ? .62 : .5) });
  if (reverse) {
    const point = pathPoint(path, forward ? .38 : .5);
    arrows.push({ route: reverse, point: { ...point, angle: point.angle + Math.PI } });
  }
  return arrows;
}

export function compileTransport(hubs) {
  const airports = hubs.airports.map(hub => ({ ...hub, kind: "airport" }));
  const stations = hubs.stations.map(hub => ({ ...hub, kind: "station" }));
  const byAirport = new Map(airports.map(hub => [hub.id, hub]));
  const byStation = new Map(stations.map(hub => [hub.id, hub]));
  const byHub = new Map([...airports, ...stations].map(hub => [hubKey(hub), hub]));
  const neighbours = new Map(stations.map(hub => [hub.id, []]));
  for (const leg of hubs.legs) {
    neighbours.get(leg.from).push([leg.to, leg.points]);
    neighbours.get(leg.to).push([leg.from, [...leg.points].reverse()]);
  }
  const paths = new Map();

  function railPath(from, to) {
    const key = `${from}/${to}`;
    if (paths.has(key)) return paths.get(key);
    if (!neighbours.has(from) || !neighbours.has(to) || from === to) return null;
    const queue = [from], seen = new Map([[from, null]]);
    for (const station of queue) {
      if (station === to) break;
      for (const [next, points] of neighbours.get(station)) {
        if (seen.has(next)) continue;
        seen.set(next, [station, points]);
        queue.push(next);
      }
    }
    const chain = [];
    for (let station = to; seen.get(station);) {
      const [before, points] = seen.get(station);
      chain.push(points);
      station = before;
    }
    const points = chain.reverse().flatMap((part, index) => index ? part.slice(1) : part);
    const path = points.length >= 2 ? makePath(points) : null;
    paths.set(key, path);
    return path;
  }

  return { airports, stations, byAirport, byStation, byHub, railPath, sources: hubs.sources,
           legs: hubs.legs.map(leg => makePath(leg.points)) };
}

function scheduleEntry(row, date, dateRequired) {
  return !dateRequired || (row.source?.startsWith("https://") && row.fromDate <= date && date <= row.toDate
    && (!row.days || row.days.includes(new Date(`${date}T00:00:00Z`).getUTCDay())));
}

export function compiledAir(transport, entries, date, published, carriers = CARRIERS) {
  const routes = new Map();
  for (const row of entries ?? []) {
    if (!Object.hasOwn(carriers, row.carrier) || !scheduleEntry(row, date, published)) continue;
    const from = transport.byAirport.get(row.from), to = transport.byAirport.get(row.to);
    if (!from || !to || from === to || (published && [from, to].some(hub => hub.status !== "scheduled"))) continue;
    const id = `${row.carrier}-${row.from}-${row.to}`;
    if (!routes.has(id)) routes.set(id, { ...row, id, from, to, path: makePath([from.xy, to.xy]),
                                        style: carriers[row.carrier], flights: [] });
    if (row.flight && Number.isInteger(row.departure) && Number.isInteger(row.arrival)) {
      routes.get(id).flights.push(row);
    }
  }
  for (const route of routes.values()) route.flights.sort((a, b) => a.departure - b.departure);
  return [...routes.values()];
}

export function airportTraffic(routes, airport) {
  return {
    arrivals: routes.filter(route => route.to === airport),
    departures: routes.filter(route => route.from === airport),
  };
}

export function compiledRail(transport, entries, date, published) {
  const trips = [];
  // Long trains can still be running two calendar days after departure.
  const longest = Math.max(0, ...(entries ?? []).map(row => row.stops?.at(-1)?.departure ?? 0));
  for (let dayOffset = -Math.floor(longest / 1440); dayOffset <= 0; dayOffset++) {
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
      if (stops[0].departure >= 1440 || (dayOffset < 0 && !stops.some(stop => stop.departure != null && stop.departure >= 0))) continue;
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
    if (stop.hub.xy && stop.arrival != null && stop.departure != null && stop.arrival <= minute && minute <= stop.departure) {
      return { x: stop.hub.xy[0], y: stop.hub.xy[1], angle: 0, stopped: true, hub: stop.hub };
    }
  }
  const segment = trip.segments.find(({ from, to }) =>
    from.departure != null && to.arrival != null && from.departure < minute && minute < to.arrival);
  if (!segment?.path) return null;
  return { ...pathPoint(segment.path, (minute - segment.from.departure) / (segment.to.arrival - segment.from.departure)), stopped: false };
}
