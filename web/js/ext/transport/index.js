import { esc } from "../../format.js";
import { placeName, t } from "../../i18n.js";
import { artUrl, distanceToPath, drawFlights, drawHubs, drawRoute, drawTrain, drawTrip, hubGeometry, inView, TRACK } from "./draw.js";
import { airLayer, CARRIERS, compiledAir, compiledRail, compileTransport, hubKey, scheduleDate, trainPosition } from "./model.js";

const AIRPORTS = "airports-3d";
const STATIONS = "stations-3d";
const TRAINS = "rail-scheduled";
const title = (hub) => hub.kind === "airport"
  ? t("Airport {name}", { name: hub.name })
  : t("{name} station", { name: hub.name });
const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || "") && Number.isFinite(Date.parse(value));

export function install(app) {
  const on = new Set(), images = new Map();
  let data = null, loading = null, loaded = false, revision = 0, hubRevision = 0;
  let schedules = null, routes = [], trips = [];
  let pane = null, demo = false, date = scheduleDate(), direction = "both";
  let hub = null, routeId = null, tripKey = null, follow = false, followFrame = 0;
  let wanted = null;
  const demoBadge = document.createElement("span");
  demoBadge.className = "transport-demo-badge";
  demoBadge.textContent = t("Demo data");
  demoBadge.hidden = true;
  document.body.append(demoBadge);
  const toggles = [
    [AIRPORTS, t("3D airports"), "✈"],
    ...Object.keys(CARRIERS).map(code => [airLayer(code), CARRIERS[code].name, "✈"]),
    [STATIONS, t("3D railway stations"), "▣"],
    [TRAINS, t("Scheduled trains"), "▣"],
  ];

  function load() {
    if (!loading) {
      loading = Promise.all([app.loadData("transport-hubs"), app.loadData("transport-schedules")]).then(([hubs, services]) => {
        loaded = true;
        if (hubs) data = compileTransport(hubs);
        schedules = services;
        compile();
        if (wanted) restore(wanted);
        renderPanel();
        app.requestDraw();
      });
    }
    return loading;
  }

  function compile() {
    const dataset = demo ? schedules?.demo : schedules?.published;
    const displayDate = demo && schedules?.demo?.date ? schedules.demo.date : date;
    routes = data ? compiledAir(data, dataset?.air, displayDate, !demo) : [];
    trips = data ? compiledRail(data, dataset?.rail, displayDate, !demo) : [];
    revision++;
    app.motion.refresh();
    app.requestDraw();
  }

  function visibleRoutes() {
    return routes.filter(route => on.has(airLayer(route.carrier)) && (hub?.kind !== "airport"
      || (direction !== "in" && route.from === hub) || (direction !== "out" && route.to === hub)));
  }

  function visibleHubs() {
    if (!data) return [];
    const airPoints = on.has(AIRPORTS) ? data.airports : [...new Set(visibleRoutes().flatMap(route => [route.from, route.to]))];
    const railPoints = on.has(STATIONS) ? data.stations : [];
    return airPoints.concat(railPoints);
  }

  function imageFor(hub) {
    if (!on.has(hub.kind === "airport" ? AIRPORTS : STATIONS)) return null;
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
    app.requestDraw();
    app.hash.update();
    renderPanel();
  }

  function open() {
    if (!pane) {
      app.clearSelection();
      pane = app.ui.dock("right", { width: 366, label: t("Transport") });
      pane.classList.add("transport-panel");
      pane.onclick = handleClick;
      pane.onchange = handleChange;
      button?.setAttribute("aria-expanded", "true");
    }
    renderPanel();
    return load();
  }

  function close() {
    follow = false;
    if (!pane) return;
    app.ui.undock("right");
    pane = null;
    hub = null;
    routeId = tripKey = null;
    button?.setAttribute("aria-expanded", "false");
    refresh();
  }

  function focusHub(item, move = true) {
    hub = item;
    direction = "both";
    routeId = tripKey = null;
    follow = false;
    app.ui.setMapToggle(item.kind === "airport" ? AIRPORTS : STATIONS, true);
    open();
    if (move) app.flyTo(...item.xy, Math.max(8, app.cam.scale));
    refresh();
  }

  function focusRoute(route) {
    if (hub?.kind !== "airport") hub = route.to;
    routeId = route.id;
    tripKey = null;
    follow = false;
    open();
    const { x0, y0, x1, y1 } = route.path.box;
    app.fitBounds(x0, y0, x1, y1, { maxScale: 8, padTop: 138, padBottom: 100 });
    refresh();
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
  }

  function restore(params) {
    if (!data) return;
    const nextHub = data.byHub.get(params.hub) || null;
    const nextTrip = trips.find(trip => trip.key === params.trip);
    hub = nextHub;
    tripKey = nextTrip?.key || null;
    routeId = routes.find(route => route.id === params.route)?.id || null;
    direction = ["in", "out"].includes(params.direction) ? params.direction : "both";
    follow = false;
    if (hub || tripKey || routeId) open();
    refresh();
  }

  // Read and write these fields together, so the service date and demo state are applied before selecting a trip.
  app.hash.register("transport", {
    get() {
      const options = new URLSearchParams();
      if (demo) options.set("demo", "1");
      else if (date !== scheduleDate()) options.set("date", date);
      if (hub) options.set("hub", hubKey(hub));
      if (routeId) options.set("route", routeId);
      if (tripKey) options.set("trip", tripKey);
      if (direction !== "both") options.set("direction", direction);
      return options.size ? options.toString() : null;
    },
    set(value) {
      const params = Object.fromEntries(new URLSearchParams(value || ""));
      demo = params.demo === "1";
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
    demo = true;
    compile();
    for (const [id] of toggles) app.ui.setMapToggle(id, true);
    focusHub(data.byAirport.get("DAD"));
    if (app.motion.clock.layer === TRAINS) {
      app.motion.clock.pause();
      app.motion.clock.seek(9 * 3600);
    }
  }

  function handleClick(event) {
    const target = event.target.closest("button");
    if (!target) return;
    if (target.dataset.act === "close") close();
    if (target.dataset.act === "demo") startDemo();
    if (target.dataset.act === "published") {
      demo = false;
      tripKey = routeId = null;
      follow = false;
      compile();
      refresh();
    }
    if (target.dataset.act === "follow") {
      follow = !follow;
      app.requestDraw();
      renderPanel();
      pane?.querySelector('[data-act="follow"]')?.focus();
    }
    if (target.dataset.hub) focusHub(data.byHub.get(target.dataset.hub));
    if (target.dataset.route) focusRoute(routes.find(route => route.id === target.dataset.route));
    if (target.dataset.trip) focusTrip(trips.find(trip => trip.key === target.dataset.trip));
  }

  function handleChange(event) {
    const input = event.target;
    if (input.dataset.layer) app.ui.setMapToggle(input.dataset.layer, input.checked);
    if (input.id === "transport-dir") direction = input.value;
    if (input.id === "transport-date" && isDate(input.value)) {
      date = input.value;
      tripKey = routeId = null;
      follow = false;
      compile();
    }
    if (input.id === "transport-hub" && input.value) focusHub(data.byHub.get(input.value));
    if (input.id === "transport-hub" && !input.value) {
      hub = null;
      tripKey = routeId = null;
      follow = false;
    }
    refresh();
  }

  function renderPanel() {
    demoBadge.hidden = !demo || !!pane || !(visibleRoutes().length || (on.has(TRAINS) && trips.length));
    if (!pane) return;
    const oldTop = pane.scrollTop;
    const active = pane.contains(document.activeElement) ? document.activeElement : null;
    const focusId = active?.id || "";
    const current = trips.find(trip => trip.key === tripKey);
    const relevantTrips = hub?.kind === "station" ? trips.filter(trip => trip.stops.some(stop => stop.hub === hub)) : trips;
    const airport = hub?.kind === "airport";
    const displayDate = demo && schedules?.demo?.date ? schedules.demo.date : date;
    const place = placeName(app.w.raw.states.find(state => state.fips === hub?.province));
    const stamp = demo ? t("Demo data · illustrative routes and times") : t("Published schedule");
    const clockTime = (minute) => {
      if (minute == null) return "—";
      const offset = Math.floor(minute / 1440);
      return app.motion.hhmm(minute * 60) + (offset ? ` (${offset > 0 ? "+" : ""}${offset})` : "");
    };
    const available = routes.length || trips.length;
    const selector = (kind, list) => `<optgroup label="${esc(kind)}">${list.map(item => `<option value="${esc(hubKey(item))}" ${item === hub ? "selected" : ""}>${esc(title(item))}</option>`).join("")}</optgroup>`;
    const routeList = visibleRoutes();
    pane.innerHTML = `<header class="transport-head"><div><h2>${esc(t("Transport"))}</h2>
      <p class="transport-status" role="status">${esc(!loaded ? t("Loading transport map") : !schedules || !data ? t("Transport data unavailable") : stamp)}</p></div>
      <button type="button" data-act="close" aria-label="${esc(t("Close"))}">×</button></header>
      ${data ? `<div class="transport-actions">
        <button type="button" data-act="${demo ? "published" : "demo"}">${esc(demo ? t("Return to published schedules") : t("Open the Đà Nẵng demo"))}</button>
        <label>${esc(t("Service date"))}${demo ? `<time datetime="${esc(displayDate)}">${esc(displayDate)}</time>`
          : `<input type="date" id="transport-date" value="${esc(displayDate)}">`}</label>
      </div>
      ${schedules && !available ? `<p>${esc(t("No verified schedules for this date"))}</p>` : ""}
      <fieldset class="transport-layers"><legend>${esc(t("Map layers"))}</legend><div>${toggles.map(([id,label]) => {
        const carrier = Object.keys(CARRIERS).find(code => id === airLayer(code));
        return `<label for="toggle-${id}"><input type="checkbox" id="toggle-${id}" data-layer="${id}" ${on.has(id) ? "checked" : ""}>
          ${carrier ? `<i class="transport-swatch swatch-${carrier}" aria-hidden="true"></i>` : ""}${esc(label)}</label>`;
      }).join("")}</div></fieldset>
      <label for="transport-hub">${esc(t("Choose an airport or station"))}</label>
      <select id="transport-hub"><option value="">${esc(t("All hubs"))}</option>
        ${selector(t("Airports"), data.airports)}${selector(t("Railway stations"), data.stations)}</select>
      ${hub ? `<section class="transport-hub"><h3>${esc(title(hub))}</h3>
        <p>${[airport ? hub.id : null, place].filter(Boolean).map(esc).join(" · ")}</p>
        <img src="${esc(artUrl(hub))}" alt="${esc(t("Illustration of {name}", { name: title(hub) }))}" width="155" height="155">
        <small>${esc(t("Illustrative 3D model"))}</small></section>` : ""}
      ${hub?.kind !== "station" ? `<section><h3>${esc(t("Domestic air routes"))}</h3>
        ${airport ? `<label for="transport-dir">${esc(t("Flight direction"))}</label><select id="transport-dir">
          ${[["both",t("Both directions")],["in",t("Arrivals")],["out",t("Departures")]].map(([key,label]) =>
            `<option value="${key}" ${direction === key ? "selected" : ""}>${esc(label)}</option>`).join("")}</select>` : ""}
        <p>${esc(t("Schematic airport connections"))}</p>
        ${routeList.map(route => `<button type="button" class="transport-row" data-route="${esc(route.id)}" aria-pressed="${routeId === route.id}">
          <strong>${esc(route.from.id)} → ${esc(route.to.id)}</strong><span>${esc(CARRIERS[route.carrier].name)}</span></button>
          ${route.source ? `<p><a href="${esc(route.source)}" target="_blank" rel="noopener">${esc(t("Read the source"))}</a></p>` : ""}
        `).join("")}</section>` : ""}
      ${hub?.kind !== "airport" ? `<section><h3>${esc(t("Train connections"))}</h3><p>${esc(t("Estimated from the timetable"))} · GMT+7</p>
        ${on.has(TRAINS) ? relevantTrips.map(trip => `<button type="button"
          class="transport-row" data-trip="${esc(trip.key)}" aria-pressed="${trip.key === tripKey}">
          <strong>${esc(trip.id)} · ${esc(trip.stops[0].hub.name)} → ${esc(trip.stops.at(-1).hub.name)}</strong>
          <span>${esc(clockTime(trip.stops[0].departure))} → ${esc(clockTime(trip.stops.at(-1).arrival))}</span></button>`).join("") : ""}
        ${current ? `<button type="button" data-act="follow" aria-pressed="${follow}">${esc(t("Follow train"))}</button>
          <ol>${current.stops.map(stop => `<li>${esc(title(stop.hub))} · ${esc(clockTime(stop.arrival))}${stop.departure !== stop.arrival
            ? `–${esc(clockTime(stop.departure))}` : ""}</li>`).join("")}</ol>
          ${current.source ? `<a href="${esc(current.source)}" target="_blank" rel="noopener">${esc(t("Read the source"))}</a>` : ""}` : ""}
        </section>` : ""}` : ""}
    `;
    pane.scrollTop = oldTop;
    if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
  }

  const button = app.ui.addTopButton({ id: "btn-transport", icon: "✈", label: t("Transport"), onClick: () => pane ? close() : open() });
  button?.setAttribute("aria-expanded", "false");

  for (const [id, label, icon] of toggles) {
    app.ui.addMapToggle({
      id, label, icon, default: false, get: () => on.has(id),
      set(enabled) {
        if (enabled) {
          on.add(id);
          load();
        } else on.delete(id);
        if (!enabled && id === TRAINS) follow = false;
        app.motion.refresh();
        refresh();
      },
    });
  }

  app.on("escape", () => {
    if (!pane) return false;
    close();
    button?.focus();
    return true;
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
      drawFlights(ctx, visibleRoutes(), vp, routeId);
      const trip = on.has(TRAINS) && trips.find(item => item.key === tripKey);
      if (on.has(TRAINS)) for (const path of data?.legs ?? []) drawRoute(ctx, path, { color: TRACK }, vp);
      if (trip) drawTrip(ctx, trip, vp);
    },
    hit(x, y, radius) {
      const limit = 12 * app.w.grid.R / radius;
      return visibleRoutes().map(route => [route, distanceToPath(x, y, route.path, limit)])
        .filter(([, distance]) => distance <= limit).sort((a, b) => a[1] - b[1])[0]?.[0];
    },
    tooltip(route) {
      return `<b>${esc(route.from.id)} → ${esc(route.to.id)}</b> · ${esc(CARRIERS[route.carrier].name)}${demo ? ` · ${esc(t("Demo data"))}` : ""}`;
    },
    click(route) { focusRoute(route); return true; },
  });

  app.registerStaticLayer({
    id: "transport-hubs", z: 89,
    visible: () => Boolean(data && (on.has(AIRPORTS) || on.has(STATIONS) || visibleRoutes().length)),
    sig: () => `${revision}|${hubRevision}`,
    draw(ctx, vp, _world, options) { drawHubs(ctx, visibleHubs(), vp, options.Rpx, hub, imageFor); },
    hit(x, y, radius) {
      const scale = radius / app.w.grid.R;
      const hits = visibleHubs().filter(item => inView(hubGeometry(item, radius, scale), { x0: x, x1: x, y0: y, y1: y }));
      return hits.sort((a, b) => Math.hypot(x - a.xy[0], y - a.xy[1]) - Math.hypot(x - b.xy[0], y - b.xy[1]))[0];
    },
    tooltip(item) { return `<b>${esc(title(item))}</b>`; },
    click(item) { focusHub(item); return true; },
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
    active: () => on.has(TRAINS) && trips.length > 0,
    status(time) {
      const count = trips.filter(trip => trainPosition(trip, time / 60)).length;
      return `${count} · ${t(demo ? "Demo positions from timetable" : "Estimated from the timetable")}`;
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
