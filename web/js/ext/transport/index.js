import { esc } from "../../format.js";
import { placeName, ROOT, t } from "../../i18n.js";
import { createAirCallouts } from "./callouts.js";
import { artUrl, distanceToPath, drawFlights, drawHubs, drawRoute, drawSelectedFlight, drawTrain, drawTrip, hubGeometry, inView, TRACK } from "./draw.js";
import { airLanes, airLayer, airlineStyle, airportTraffic, CARRIERS, compiledAir, compiledRail, compileTransport, flightArrows, hubKey, scheduleDate, trainPosition } from "./model.js";

const AIRPORTS = "airports-3d";
const STATIONS = "stations-3d";
const TRAINS = "rail-scheduled";
const AIRPORT_STATUS = {
  scheduled: () => t("Scheduled passenger airport in the source"),
  "no-schedule": () => t("No scheduled passenger service in the source"),
  construction: () => t("Listed as under construction in the source"),
};
const title = (hub) => hub.kind === "airport"
  ? t("Airport {name}", { name: hub.name })
  : t("{name} station", { name: hub.name });
const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || "") && Number.isFinite(Date.parse(value));
const isAirlineLayer = (id) => /^air-[a-z0-9]{2}$/.test(id);

export function install(app) {
  const on = new Set(), images = new Map();
  const carriers = { ...CARRIERS };
  let data = null, loading = null, loaded = false, revision = 0, hubRevision = 0;
  let schedules = null, airHistory = null, routes = [], trips = [];
  let pane = null, mode = "published", date = scheduleDate(), direction = "both";
  let hub = null, routeId = null, tripKey = null, follow = false, followFrame = 0;
  let airportMapOnly = false, quickAirport = false, airlineFiltersSet = false, automaticHistory = false, airportClick = 0;
  let overviewAirports = [];
  let wanted = null;
  const layoutAirCallouts = createAirCallouts(openRouteDetails, clearRoute);
  const demoBadge = document.createElement("span");
  demoBadge.className = "transport-demo-badge";
  demoBadge.textContent = t("Demo data");
  demoBadge.hidden = true;
  document.body.append(demoBadge);
  const airportSummary = document.createElement("aside");
  airportSummary.className = "transport-airport-summary";
  airportSummary.setAttribute("aria-label", t("Airport connections"));
  airportSummary.hidden = true;
  airportSummary.onclick = (event) => {
    const action = event.target.closest("button")?.dataset.act;
    if (action === "details") {
      open();
      pane?.querySelector(".transport-airport-routes")?.scrollIntoView({ block: "start" });
      pane?.querySelector("#transport-dir")?.focus({ preventScroll: true });
    }
    if (action === "close") {
      close();
      button?.focus({ preventScroll: true });
    }
  };
  document.body.append(airportSummary);
  app.loadData("infrastructure").then(infrastructure => {
    overviewAirports = (infrastructure?.airports ?? []).filter(airport => airport.iata && Number.isFinite(airport.x) && Number.isFinite(airport.y))
      .map(airport => ({ id: airport.iata, iata: airport.iata, name: airport.name, kind: "airport", status: "scheduled", xy: [airport.x, airport.y] }));
    hubRevision++;
    app.requestDraw();
  });
  app.transport = { selectAirport: focusAirportOnMap };
  const toggles = [
    [AIRPORTS, t("3D airports"), "✈"],
    ...Object.keys(CARRIERS).map(code => [airLayer(code), CARRIERS[code].name, "✈"]),
    [STATIONS, t("3D railway stations"), "▣"],
    [TRAINS, t("Scheduled trains"), "▣"],
  ];

  function load() {
    if (!loading) {
      loading = Promise.all([app.loadData("transport-hubs"), app.loadData("transport-schedules"),
        app.loadData("transport-air-history")]).then(([hubs, services, history]) => {
        loaded = true;
        if (hubs) data = compileTransport(hubs);
        schedules = services;
        airHistory = history;
        for (const [code, name] of Object.entries({ ...history?.carriers, ...schedules?.published?.carriers })) {
          if (!/^[A-Z0-9]{2}$/.test(code) || Object.hasOwn(carriers, code)) continue;
          carriers[code] = airlineStyle(code, name, Object.keys(carriers).length);
          const control = [airLayer(code), name, "✈"];
          toggles.push(control);
          addToggle(control);
        }
        compile();
        if (wanted) restore(wanted);
        renderPanel();
        app.requestDraw();
      });
    }
    return loading;
  }

  function compile() {
    const dataset = mode === "historical" ? airHistory : schedules?.[mode];
    const displayDate = dataset?.date ?? date;
    const styles = mode === "historical" ? Object.fromEntries(Object.entries(airHistory?.carriers ?? {})
      .map(([code, name]) => [code, { ...carriers[code], name }])) : carriers;
    routes = data ? compiledAir(data, dataset?.air, displayDate, mode === "published", styles) : [];
    trips = data ? compiledRail(data, dataset?.rail, displayDate, mode === "published") : [];
    revision++;
    app.motion.refresh();
    app.requestDraw();
  }

  function visibleRoutes() {
    return routes.filter(route => (quickAirport ? Object.hasOwn(CARRIERS, route.carrier) : on.has(airLayer(route.carrier))) && (hub?.kind !== "airport"
      || (direction !== "in" && route.from === hub) || (direction !== "out" && route.to === hub)));
  }

  function selectedFlight(visible) {
    return routeId ? (visible ?? visibleRoutes()).find(route => route.id === routeId) : null;
  }

  const flightEndpoints = (visible) => new Set(visible.flatMap(route => [route.from, route.to]));

  function visibleHubs(radius, endpoints = flightEndpoints(visibleRoutes())) {
    const airports = data?.airports ?? overviewAirports;
    const airlines = new Set(endpoints);
    if (hub?.kind === "airport") airlines.add(hub);
    if (on.has(AIRPORTS)) airports.forEach(airport => airlines.add(airport));
    else if (app.mapArt?.on.hubs !== false) {
      const legacy = radius >= 10 ? app.mapArt?.layers.find(layer => layer.id === "hubs")?.list(radius) ?? [] : [];
      const rendered = new Set(legacy.filter(item => item.kind === "airport").map(item => item.data.iata));
      for (const airport of airports) {
        if (airport.status === "scheduled" && !rendered.has(airport.id)) airlines.add(airport);
      }
    }
    const railPoints = on.has(STATIONS) && data ? data.stations.filter(station => station.xy
      && (radius >= 6 || station.art !== "station-local" || station === hub)) : [];
    return [...airlines, ...railPoints];
  }

  function imageFor(hub) {
    if (!hub.art || !on.has(hub.kind === "airport" ? AIRPORTS : STATIONS)) return null;
    if (!images.has(hub.art)) {
      const image = new Image();
      images.set(hub.art, null);
      image.src = artUrl(hub);
      image.decode().then(() => {
        images.set(hub.art, image);
        hubRevision++;
        app.requestDraw();
      }, () => {});
    }
    return images.get(hub.art);
  }

  function refresh() {
    revision++;
    app.motion.refresh();
    app.requestDraw();
    app.hash.update();
    renderPanel();
  }

  function open() {
    const wasMapOnly = airportMapOnly;
    if (quickAirport) {
      quickAirport = false;
      for (const [layer] of toggles) {
        if (isAirlineLayer(layer)) app.ui.setMapToggle(layer, Object.hasOwn(CARRIERS, layer.slice(4).toUpperCase()));
      }
    }
    if (wasMapOnly) {
      airportMapOnly = false;
      app.hash.update();
    }
    if (!pane) {
      app.clearSelection();
      pane = app.ui.dock("right", { width: 366, label: t("Transport") });
      pane.classList.add("transport-panel");
      pane.onclick = handleClick;
      pane.onchange = handleChange;
      button?.setAttribute("aria-expanded", "true");
    }
    renderPanel();
    if (wasMapOnly) frameAirport();
    return load();
  }

  function hidePane() {
    if (!pane) return;
    app.ui.undock("right");
    pane = null;
    button?.setAttribute("aria-expanded", "false");
  }

  function close() {
    airportClick++;
    follow = false;
    hidePane();
    airportMapOnly = quickAirport = false;
    hub = null;
    routeId = tripKey = null;
    if (automaticHistory) {
      automaticHistory = false;
      mode = "published";
      compile();
    }
    refresh();
  }

  async function focusAirportOnMap(id) {
    const action = ++airportClick;
    await load();
    const airport = data?.byAirport.get(id);
    if (action !== airportClick || !airport) return;
    hub = airport;
    direction = "both";
    routeId = tripKey = null;
    follow = false;
    hidePane();
    app.clearSelection();
    airportMapOnly = true;
    quickAirport = true;

    if (mode === "published" || automaticHistory || mode === "archive") {
      mode = "published";
      compile();
      const hasPublished = routes.some(route => Object.hasOwn(CARRIERS, route.carrier) && (route.from === airport || route.to === airport));
      automaticHistory = !hasPublished && (airHistory?.air ?? []).some(route =>
        Object.hasOwn(CARRIERS, route.carrier) && (route.from === id || route.to === id));
      if (automaticHistory) {
        mode = "historical";
        compile();
      }
    }
    if (!frameAirport()) app.flyTo(...airport.xy, app.cam.scale);
    refresh();
  }

  function dismissPane() {
    const route = selectedFlight();
    const overview = !route && hub?.kind === "airport" && visibleRoutes().length > 0;
    if (!route && !overview) return close();
    hidePane();
    if (route && app.isMobile()) frameRoute(route);
    if (overview) {
      airportMapOnly = true;
      frameAirport();
    }
    refresh();
  }

  function focusHub(item, move = true) {
    airportClick++;
    quickAirport = false;
    hub = item;
    direction = "both";
    routeId = tripKey = null;
    follow = false;
    app.ui.setMapToggle(item.kind === "airport" ? AIRPORTS : STATIONS, true);
    if (item.kind === "airport" && !airlineFiltersSet) enableSourceAirlines();
    open();
    if (move && item.xy && !frameAirport()) app.flyTo(...item.xy, Math.max(8, app.cam.scale));
    refresh();
    if (item.kind === "airport" && visibleRoutes().length) pane?.querySelector(".transport-airport-routes")?.scrollIntoView({ block: "start" });
  }

  function enableAirlines(list) {
    for (const code of new Set(list.map(route => route.carrier))) app.ui.setMapToggle(airLayer(code), true);
  }

  function enableSourceAirlines() {
    enableAirlines(mode === "published" ? schedules?.published?.air ?? [] : routes);
  }

  function frameAirport() {
    if (hub?.kind !== "airport") return false;
    const endpoints = [...flightEndpoints(visibleRoutes())];
    if (!endpoints.length) return false;
    const xs = endpoints.map(item => item.xy[0]), ys = endpoints.map(item => item.xy[1]);
    app.motion.refresh();
    app.fitBounds(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), {
      maxScale: 4, padLeft: 44, padRight: 44,
      padTop: airportMapOnly ? 112 : app.isMobile() && app.motion.clock.layer ? 152 : 52, padBottom: 44,
    });
    return true;
  }

  function frameRoute(route) {
    const { x0, y0, x1, y1 } = route.path.box;
    app.motion.refresh();
    app.fitBounds(x0, y0, x1, y1, { maxScale: 8, padLeft: 55, padRight: 55,
      padTop: app.isMobile() && app.motion.clock.layer ? 208 : 112, padBottom: 78 });
  }

  function focusRoute(route) {
    if (!route) return;
    if (hub?.kind !== "airport") hub = route.to;
    routeId = route.id;
    airportMapOnly = false;
    tripKey = null;
    follow = false;
    if (app.isMobile() || quickAirport) {
      app.clearSelection();
      hidePane();
    } else open();
    frameRoute(route);
    refresh();
  }

  function openRouteDetails() {
    open();
    const details = pane?.querySelector(".transport-flight-details")
      || pane?.querySelector('[data-route][aria-pressed="true"]');
    details?.scrollIntoView({ block: "start" });
    details?.focus({ preventScroll: true });
  }

  function clearRoute() {
    routeId = null;
    airportMapOnly = !pane && hub?.kind === "airport";
    frameAirport();
    refresh();
    button?.focus();
  }

  function focusTrip(trip, move = true) {
    tripKey = trip.key;
    routeId = null;
    follow = move;
    app.ui.setMapToggle(TRAINS, true);
    app.motion.refresh();
    const start = trip.stops[0].departure;
    if (move && start != null && app.motion.clock.layer === TRAINS) {
      app.motion.clock.pause();
      app.motion.clock.seek(Math.max(0, start) * 60);
    }
    open();
    const position = start != null && trainPosition(trip, Math.max(0, start));
    if (move && position) app.flyTo(position.x, position.y, Math.max(8, app.cam.scale));
    refresh();
    pane?.querySelector(".transport-active-trip")?.scrollIntoView({ block: "start" });
  }

  function restore(params) {
    if (!data) return;
    const nextHub = data.byHub.get(params.hub) || null;
    const nextTrip = trips.find(trip => trip.key === params.trip);
    hub = nextHub;
    quickAirport = hub?.kind === "airport" && params.quick === "1";
    tripKey = nextTrip?.key || null;
    routeId = routes.find(route => route.id === params.route)?.id || null;
    direction = ["in", "out"].includes(params.direction) ? params.direction : "both";
    follow = false;
    if (params.airFilter === "1") airlineFiltersSet = true;
    if ((hub?.kind === "airport" || routeId) && !airlineFiltersSet && !quickAirport) enableSourceAirlines();
    const route = selectedFlight();
    airportMapOnly = hub?.kind === "airport" && !route && params.map === "1";
    if (airportMapOnly || (route && (app.isMobile() || quickAirport))) hidePane();
    else if (hub || tripKey || routeId) open();
    if (route) frameRoute(route);
    else if (hub?.kind === "airport") frameAirport();
    refresh();
  }

  // Read and write these fields together, so the service date and demo state are applied before selecting a trip.
  app.hash.register("transport", {
    get() {
      const options = new URLSearchParams();
      if (mode !== "published") options.set(mode, "1");
      else if (date !== scheduleDate()) options.set("date", date);
      if (hub) options.set("hub", hubKey(hub));
      if (routeId) options.set("route", routeId);
      if (tripKey) options.set("trip", tripKey);
      if (direction !== "both") options.set("direction", direction);
      if (airportMapOnly) options.set("map", "1");
      if (quickAirport) options.set("quick", "1");
      if (automaticHistory && mode === "historical") options.set("auto", "1");
      if (hub?.kind === "airport" && !quickAirport && airlineFiltersSet && ![...on].some(isAirlineLayer)) options.set("airFilter", "1");
      return options.size ? options.toString() : null;
    },
    set(value) {
      const params = Object.fromEntries(new URLSearchParams(value || ""));
      mode = ["demo", "archive", "historical"].find(key => params[key] === "1") ?? "published";
      automaticHistory = mode === "historical" && params.auto === "1";
      date = isDate(params.date) ? params.date : scheduleDate();
      wanted = value ? params : null;
      if (!value) close();
      if (data) {
        compile();
        if (wanted) restore(wanted);
      } else if (value) load();
    },
  });

  function startDemo() {
    mode = "demo";
    automaticHistory = false;
    compile();
    for (const [id] of toggles) {
      if (!isAirlineLayer(id) || routes.some(route => id === airLayer(route.carrier))) app.ui.setMapToggle(id, true);
    }
    focusHub(data.byAirport.get("DAD"));
    if (app.motion.clock.layer === TRAINS) {
      app.motion.clock.pause();
      app.motion.clock.seek(9 * 3600);
    }
  }

  function handleClick(event) {
    const target = event.target.closest("button");
    if (!target) return;
    if (target.dataset.act === "close") dismissPane();
    if (target.dataset.act === "demo") startDemo();
    if (target.dataset.act === "airport-map") {
      dismissPane();
      button?.focus({ preventScroll: true });
    }
    if (target.dataset.act === "all-airlines") {
      enableAirlines(routes);
      frameAirport();
      pane?.querySelector("#transport-dir")?.focus({ preventScroll: true });
    }
    if (target.dataset.act === "historical") {
      mode = "historical";
      automaticHistory = false;
      compile();
      enableAirlines(routes);
      focusHub(hub?.kind === "airport" ? hub : data.byAirport.get("DAD"));
    }
    if (target.dataset.act === "archive") {
      mode = "archive";
      automaticHistory = false;
      compile();
      app.ui.setMapToggle(TRAINS, true);
      app.motion.clock.pause();
      focusHub(data.byStation.get("da-nang"));
    }
    if (target.dataset.act === "published") {
      mode = "published";
      automaticHistory = false;
      tripKey = routeId = null;
      follow = false;
      compile();
      enableSourceAirlines();
      frameAirport();
      refresh();
    }
    if (target.dataset.act === "follow") {
      follow = !follow;
      app.requestDraw();
      renderPanel();
      pane?.querySelector('[data-act="follow"]')?.focus();
    }
    if (target.dataset.hub) focusHub(data.byHub.get(target.dataset.hub));
    if (target.dataset.route) {
      focusRoute(routes.find(route => route.id === target.dataset.route));
      (pane?.querySelector('[data-route][aria-pressed="true"]') ?? button)?.focus({ preventScroll: true });
    }
    if (target.dataset.trip) focusTrip(trips.find(trip => trip.key === target.dataset.trip));
  }

  function handleChange(event) {
    const input = event.target;
    if (input.dataset.layer) {
      app.ui.setMapToggle(input.dataset.layer, input.checked);
      if (isAirlineLayer(input.dataset.layer) && !selectedFlight()) frameAirport();
    }
    if (input.id === "transport-dir") {
      direction = input.value;
      if (!selectedFlight()) {
        routeId = null;
        frameAirport();
      }
    }
    if (input.id === "transport-date" && isDate(input.value)) {
      date = input.value;
      tripKey = routeId = null;
      follow = false;
      compile();
      if (!airlineFiltersSet && hub?.kind === "airport") enableSourceAirlines();
      frameAirport();
    }
    if (input.id === "transport-hub" && input.value) focusHub(data.byHub.get(input.value));
    if (input.id === "transport-hub" && !input.value) {
      hub = null;
      direction = "both";
      tripKey = routeId = null;
      follow = false;
    }
    refresh();
  }

  function renderPanel() {
    const demo = mode === "demo", archived = mode === "archive", historical = mode === "historical";
    const routeList = visibleRoutes();
    const historyStamp = t("Historical air routes · OpenFlights {date}", { date: airHistory?.through });
    const showSummary = airportMapOnly && !pane && hub?.kind === "airport";
    airportSummary.hidden = !showSummary;
    if (showSummary) {
      const airlines = new Map(routeList.map(route => [route.carrier, route.style]));
      const source = !routeList.length ? t("No route data for this airport")
        : historical ? historyStamp : demo ? t("Demo data") : t("Published schedule");
      airportSummary.innerHTML = `<div class="transport-airport-summary-top"><button type="button" data-act="details"
        aria-label="${esc(t("Show airport connection details"))}"><strong>${esc(`${hub.name} (${hub.id})`)}</strong>
        <small>${esc(source)}</small></button><button type="button" data-act="close" aria-label="${esc(t("Close"))}">×</button></div>
        ${airlines.size ? `<ul>${[...airlines].map(([code, style]) => `<li><i class="transport-swatch swatch-${esc(code)}"
          style="border-color:${esc(style.color)}" aria-hidden="true"></i>${esc(style.name)}</li>`).join("")}</ul>` : ""}`;
    }
    demoBadge.textContent = historical ? historyStamp : t(demo ? "Demo data" : "Archived timetable");
    demoBadge.hidden = showSummary || mode === "published" || !!pane || !(routeList.length || (on.has(TRAINS) && trips.length));
    if (!pane) return;
    const oldTop = pane.scrollTop;
    const active = pane.contains(document.activeElement) ? document.activeElement : null;
    const focusId = active?.id || "";
    const current = trips.find(trip => trip.key === tripKey);
    const relevantTrips = trips.filter(trip => (!archived || trip.serviceDate === schedules.archive.date || trip === current)
      && (hub?.kind !== "station" || trip.stops.some(stop => stop.hub === hub)));
    const airport = hub?.kind === "airport";
    const displayDate = schedules?.[mode]?.date ?? date;
    const place = placeName(app.w.raw.states.find(state => state.fips === hub?.province));
    const stamp = demo ? t("Demo data · illustrative routes and times")
      : archived ? t("Archived timetable") : historical ? historyStamp : t("Published schedule");
    const clockTime = (minute) => {
      if (minute == null) return "—";
      const offset = Math.floor(minute / 1440);
      return app.motion.hhmm(minute * 60) + (offset ? ` (${offset > 0 ? "+" : ""}${offset})` : "");
    };
    const tripName = (trip) => `${trip.id} · ${trip.stops[0].hub.name} → ${trip.stops.at(-1).hub.name}`;
    const available = routes.length || trips.length;
    const selector = (kind, list) => `<optgroup label="${esc(kind)}">${list.map(item => `<option value="${esc(hubKey(item))}" ${item === hub ? "selected" : ""}>${esc(title(item))}</option>`).join("")}</optgroup>`;
    const currentRoute = selectedFlight(routeList);
    const terminal = (code, value) => value ? `${code} · ${t("Terminal {code}", { code: value })}` : code;
    const routeRow = (route) => {
      const other = route.to === hub ? route.from : route.to;
      const name = airport ? `${other.name} (${other.id})` : `${route.from.name} → ${route.to.name}`;
      return `<button type="button" class="transport-row" data-route="${esc(route.id)}" aria-pressed="${routeId === route.id}">
        <strong>${esc(name)}</strong><span class="transport-route-carrier"><i class="transport-swatch swatch-${esc(route.carrier)}"
        style="border-color:${esc(route.style.color)}" aria-hidden="true"></i>${esc(route.style.name)} · ${esc(route.from.id)} → ${esc(route.to.id)}</span></button>
        ${route.source ? `<p><a href="${esc(route.source)}" target="_blank" rel="noopener">${esc(t("Read the source"))}</a></p>` : ""}`;
    };
    const traffic = airport && airportTraffic(routeList, hub);
    const groups = airport ? [
      ["in", t("Arrivals at {airport}", { airport: hub.name }), traffic.arrivals],
      ["out", t("Departures from {airport}", { airport: hub.name }), traffic.departures],
    ] : [];
    const otherAirlines = airport && routes.some(route => (route.from === hub || route.to === hub) && !on.has(airLayer(route.carrier)));
    const hubDetails = hub ? `<section class="transport-hub"><h3>${esc(title(hub))}</h3>
      <p>${[airport ? hub.iata : hub.code, place].filter(Boolean).map(esc).join(" · ")}</p>
      ${airport && AIRPORT_STATUS[hub.status] ? `<p>${esc(AIRPORT_STATUS[hub.status]())}</p>` : ""}
      ${airport && data.sources?.airports ? `<a href="${esc(data.sources.airports)}" target="_blank" rel="noopener">${esc(t("Read the source"))}</a>` : ""}
      ${hub.location === "estimated" ? `<p>${esc(t("Station position estimated from track distance"))}</p>` : ""}
      ${hub.xy ? `<img src="${esc(artUrl(hub))}" alt="${esc(t("Illustration of {name}", { name: title(hub) }))}" width="155" height="155">
        <small>${esc(t("Illustrative 3D model"))}</small>` : `<p>${esc(t("A verified map position is unavailable"))}</p>`}</section>` : "";
    pane.innerHTML = `<header class="transport-head"><div><h2>${esc(t("Transport"))}</h2>
      <p class="transport-status" role="status">${esc(!loaded ? t("Loading transport map") : !data || !(historical ? airHistory : schedules) ? t("Transport data unavailable") : stamp)}</p></div>
      <button type="button" data-act="close" aria-label="${esc(t("Close"))}">×</button></header>
      ${data ? `<div class="transport-actions">
        <button type="button" data-act="${mode === "published" ? "demo" : "published"}">${esc(mode === "published" ? t("Open the Đà Nẵng demo") : t("Return to published schedules"))}</button>
        ${!historical && airHistory?.air.length ? `<button type="button" data-act="historical">${esc(t("View historical air routes"))}</button>` : ""}
        ${!archived && schedules?.archive?.rail.length ? `<button type="button" data-act="archive">${esc(t("View archived trains"))}</button>` : ""}
        ${historical ? "" : `<label>${esc(t(archived ? "Archive date" : "Service date"))}${demo || archived ? `<time datetime="${esc(displayDate)}">${esc(displayDate)}</time>`
          : `<input type="date" id="transport-date" value="${esc(displayDate)}">`}</label>`}
      </div>
      ${historical && airHistory ? `<p>${esc(t("Historical routes show connections without flight times"))}
        <a href="${esc(airHistory.source)}" target="_blank" rel="noopener">OpenFlights</a> ·
        <a href="${ROOT}data/transport-air-history.json" download>${esc(t("Download route data"))}</a> ·
        <a href="${esc(airHistory.license)}" target="_blank" rel="noopener">ODbL</a></p>` : ""}
      ${archived && schedules?.archive?.source ? `<p>${esc(t("Archived times illustrate a past timetable"))}
        <a href="${esc(schedules.archive.source)}" target="_blank" rel="noopener">${esc(t("Read the source"))}</a></p>` : ""}
      ${mode === "published" && schedules?.published?.asOf ? `<p>${esc(t("Schedule collected on {date}", { date: schedules.published.asOf }))}</p>` : ""}
      ${mode === "published" && schedules && !available ? `<p>${esc(t("No verified schedules for this date"))}</p>` : ""}
      <fieldset class="transport-layers"><legend>${esc(t("Map layers"))}</legend><div>${toggles.map(([id,label]) => {
        const carrier = Object.keys(carriers).find(code => id === airLayer(code));
        if (historical && carrier && !airHistory?.carriers[carrier]) return "";
        if (!historical && carrier && !CARRIERS[carrier] && !schedules?.published?.carriers?.[carrier]) return "";
        return `<label for="toggle-${id}"><input type="checkbox" id="toggle-${id}" data-layer="${id}" ${on.has(id) ? "checked" : ""}>
          ${carrier ? `<i class="transport-swatch swatch-${carrier}" style="border-color:${esc(carriers[carrier].color)}" aria-hidden="true"></i>` : ""}${esc(historical ? airHistory?.carriers[carrier] ?? label : label)}</label>`;
      }).join("")}</div></fieldset>
      <label for="transport-hub">${esc(t("Choose an airport or station"))}</label>
      <select id="transport-hub"><option value="">${esc(t("All hubs"))}</option>
        ${selector(t("Airports"), data.airports)}${selector(t("Railway stations"), data.stations)}</select>
      ${airport ? "" : hubDetails}
      ${hub?.kind !== "station" ? `<section class="transport-airport-routes"><h3>${esc(airport ? `${hub.name} (${hub.id})` : t("Domestic air routes"))}</h3>
        ${airport ? `<label for="transport-dir">${esc(t("Flight direction"))}</label><select id="transport-dir">
          ${[["both",t("Both directions")],["in",t("Arrivals")],["out",t("Departures")]].map(([key,label]) =>
            `<option value="${key}" ${direction === key ? "selected" : ""}>${esc(label)}</option>`).join("")}</select>` : ""}
        ${airport && routeList.length && !currentRoute ? `<button type="button" data-act="airport-map">${esc(t("Show airport connections on the map"))}</button>` : ""}
        ${otherAirlines ? `<button type="button" data-act="all-airlines">${esc(t("Show all airlines"))}</button>` : ""}
        ${airport ? groups.filter(([dir]) => direction === "both" || direction === dir).map(([dir, title, list]) =>
          `<div class="transport-direction" data-direction="${dir}"><h4>${esc(title)} · ${list.length}</h4>
          ${list.length ? list.map(routeRow).join("") : `<p>${esc(t("No routes in this direction with the current filters"))}</p>`}</div>`).join("")
          : `<p>${esc(t("Schematic airport connections"))}</p>${routeList.map(routeRow).join("")}`}
        ${currentRoute?.flights.length ? `<h3 class="transport-flight-details" tabindex="-1">${esc(t("Flights on this route"))}</h3><ul>
          ${currentRoute.flights.map(flight => `<li>${esc(flight.flight)} · ${esc(clockTime(flight.departure))} → ${esc(clockTime(flight.arrival))}
          ${flight.fromTerminal || flight.toTerminal ? `<span class="transport-route-terminals">${esc(terminal(flight.from, flight.fromTerminal))} → ${esc(terminal(flight.to, flight.toTerminal))}</span>` : ""}
          <a href="${esc(flight.source)}" target="_blank" rel="noopener">${esc(t("Read the source"))}</a></li>`).join("")}
          </ul>` : ""}</section>` : ""}
      ${airport ? hubDetails : ""}
      ${hub?.kind !== "airport" ? `<section><h3>${esc(t("Train connections"))}</h3><p>${esc(t("Estimated from the timetable"))} · GMT+7</p>
        ${current ? `<div class="transport-active-trip"><h4>${esc(tripName(current))}</h4>
          <button type="button" data-act="follow" aria-pressed="${follow}">${esc(t("Follow train"))}</button>
          <details><summary>${esc(t("Stops and times"))}</summary><ol>
          ${current.stops.map(stop => `<li>${esc(title(stop.hub))} · ${esc(clockTime(stop.arrival))}${stop.departure !== stop.arrival
            ? `–${esc(clockTime(stop.departure))}` : ""}</li>`).join("")}</ol></details>
          ${current.source ? `<a href="${esc(current.source)}" target="_blank" rel="noopener">${esc(t("Read the source"))}</a>` : ""}
        </div>` : ""}
        ${on.has(TRAINS) ? relevantTrips.map(trip => `<button type="button"
          class="transport-row" data-trip="${esc(trip.key)}" aria-pressed="${trip.key === tripKey}">
          <strong>${esc(tripName(trip))}</strong>
          <span>${esc(clockTime(trip.stops[0].departure))} → ${esc(clockTime(trip.stops.at(-1).arrival))}</span></button>`).join("") : ""}
        </section>` : ""}` : ""}
    `;
    pane.style.setProperty("--transport-head-clearance", `${pane.firstElementChild.offsetHeight + 8}px`);
    pane.scrollTop = oldTop;
    if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
  }

  const button = app.ui.addTopButton({ id: "btn-transport", icon: "✈", label: t("Transport"), onClick: () => pane ? dismissPane() : open() });
  button?.setAttribute("aria-expanded", "false");

  function addToggle([id, label, icon]) {
    app.ui.addMapToggle({
      id, label, icon, default: false, get: () => on.has(id),
      set(enabled) {
        if (isAirlineLayer(id)) airlineFiltersSet = true;
        if (enabled) {
          on.add(id);
          load();
        } else {
          on.delete(id);
          if (routes.some(route => route.id === routeId && airLayer(route.carrier) === id)) routeId = null;
        }
        if (!enabled && id === TRAINS) follow = false;
        refresh();
      },
    });
  }
  for (const toggle of toggles) addToggle(toggle);

  function loadLinkedAirlines() {
    const layers = new URLSearchParams(location.hash.slice(1)).get("layers") ?? "";
    if (layers.split(",").some(isAirlineLayer)) load();
  }
  window.addEventListener("hashchange", loadLinkedAirlines);
  loadLinkedAirlines();

  app.on("escape", () => {
    if (pane) {
      dismissPane();
      button?.focus();
    } else if (selectedFlight()) clearRoute();
    else if (airportMapOnly) close();
    else return false;
    return true;
  });

  app.on("resize", ({ docks }) => {
    if (docks) return;
    const route = selectedFlight();
    if (route) frameRoute(route);
    else if (hub?.kind === "airport") frameAirport();
  });

  function stopFollowing() {
    if (!follow) return;
    follow = false;
    pane?.querySelector('[data-act="follow"]')?.setAttribute("aria-pressed", "false");
  }
  document.getElementById("map")?.addEventListener("pointerdown", stopFollowing, { passive: true });
  document.getElementById("map")?.addEventListener("wheel", stopFollowing, { passive: true });

  app.registerStaticLayer({
    id: "transport-routes", z: 77,
    visible: () => visibleRoutes().length > 0 || (on.has(TRAINS) && Boolean(data?.legs.length)),
    sig: () => revision,
    draw(ctx, vp) {
      const visible = visibleRoutes();
      if (!selectedFlight(visible)) drawFlights(ctx, visible, vp);
      const trip = on.has(TRAINS) && trips.find(item => item.key === tripKey);
      if (on.has(TRAINS)) for (const path of data?.legs ?? []) drawRoute(ctx, path, { color: TRACK }, vp);
      if (trip) drawTrip(ctx, trip, vp);
    },
    hit(x, y, radius) {
      const scale = radius / app.w.grid.R, limit = 12 / scale;
      const visible = visibleRoutes(), selected = selectedFlight(visible);
      if (selected) return distanceToPath(x, y, selected.path, limit) <= limit ? selected : null;
      const closest = airLanes(visible, scale)
        .map(lane => ({ lane, distance: distanceToPath(x, y, lane.path, limit) }))
        .filter(({ distance }) => distance <= limit).sort((a, b) => a.distance - b.distance)[0];
      if (!closest) return;
      return flightArrows(closest.lane).sort((a, b) => Math.hypot(a.point.x - x, a.point.y - y)
        - Math.hypot(b.point.x - x, b.point.y - y))[0]?.route;
    },
    tooltip(route) {
      return `<b>${esc(route.from.id)} → ${esc(route.to.id)}</b> · ${esc(route.style.name)}${mode === "demo" ? ` · ${esc(t("Demo data"))}` : ""}`;
    },
    click(route) { focusRoute(route); return true; },
  });

  app.registerStaticLayer({
    id: "transport-hubs", z: 89,
    visible: () => Boolean((overviewAirports.length && app.mapArt?.on.hubs !== false) || hub?.kind === "airport"
      || (data && (on.has(AIRPORTS) || on.has(STATIONS) || visibleRoutes().length))),
    sig: () => `${revision}|${hubRevision}|${app.mapArt?.on.hubs !== false}`,
    draw(ctx, vp, _world, { Rpx }) {
      const visible = visibleRoutes(), endpoints = flightEndpoints(visible);
      drawHubs(ctx, visibleHubs(Rpx, endpoints), vp, Rpx, hub, imageFor, endpoints, selectedFlight(visible));
    },
    hit(x, y, radius) {
      const scale = radius / app.w.grid.R;
      const hits = visibleHubs(radius).filter(item => inView(hubGeometry(item, radius, scale), { x0: x, x1: x, y0: y, y1: y }));
      return hits.sort((a, b) => Math.hypot(x - a.xy[0], y - a.xy[1]) - Math.hypot(x - b.xy[0], y - b.xy[1]))[0];
    },
    bannerRects(cam) {
      const radius = app.w.grid.R * cam.scale;
      return visibleHubs(radius).filter(item => item.kind === "airport").map(item => {
        const [x, y] = cam.toScreen(...item.xy);
        return [x - 10, y - 10, x + 11, y + 11];
      });
    },
    tooltip(item) { return `<b>${esc(title(item))}</b>`; },
    click(item) {
      if (item.kind === "airport") focusAirportOnMap(item.id);
      else focusHub(item);
      return true;
    },
  });

  app.registerOverlay({
    id: "selected-air-route", z: 112, space: "world",
    draw(ctx, cam) {
      const route = selectedFlight();
      if (route) drawSelectedFlight(ctx, route, cam.scale);
      layoutAirCallouts(route, cam, route && app.visibleArea());
    },
  });

  function followTrain(position) {
    if (followFrame) return;
    followFrame = requestAnimationFrame(() => {
      followFrame = 0;
      if (!follow || app.cam.flight) return;
      const box = app.visibleArea();
      const [sx, sy] = app.cam.toScreen(position.x, position.y);
      const dx = sx - (box.x0 + box.x1) / 2, dy = sy - (box.y0 + box.y1) / 2;
      if (Math.abs(dx) + Math.abs(dy) > 3) {
        app.cam.panBy(-dx, -dy);
        app.requestDraw();
      }
    });
  }

  app.motion.register({
    id: TRAINS, name: t("Scheduled trains"), axis: "day", range: [0, 86400], start: 9 * 3600, step: 60, speed: 600,
    label: app.motion.hhmm,
    active: () => on.has(TRAINS) && trips.length > 0 && !airportMapOnly && !selectedFlight(),
    status(time) {
      const count = trips.filter(trip => trainPosition(trip, time / 60)).length;
      return `${count} · ${mode === "demo" ? t("Demo positions from timetable")
        : mode === "archive" ? t("Archived timetable") : t("Estimated from the timetable")}`;
    },
    draw(ctx, vp, time) {
      let count = 0;
      for (const trip of trips) {
        const position = trainPosition(trip, time / 60);
        if (!position) continue;
        if (trip.key === tripKey && follow) followTrain(position);
        if (!inView({ x0: position.x, x1: position.x, y0: position.y, y1: position.y }, vp, 20 / vp.s)) continue;
        drawTrain(ctx, position, 1 / vp.s, trip.key === tripKey);
        count++;
      }
      return count;
    },
  });
}
