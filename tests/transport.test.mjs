import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("../web/js/ext/transport/model.js", import.meta.url), "utf8");
const { airLanes, airlineStyle, airportTraffic, compileTransport, compiledAir, compiledRail, flightArrows, pathPoint, trainPosition } =
  await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

const json = async name => JSON.parse(await readFile(new URL(`../web/data/${name}.json`, import.meta.url)));
const hubs = await json("transport-hubs");
const { demo, archive } = await json("transport-schedules");
const map = compileTransport(hubs);

test("all passenger airports and station illustrations are present", async () => {
  const existing = await json("infrastructure");
  assert.deepEqual(map.airports.filter(a => a.status === "scheduled").map(a => a.id).sort(), existing.airports.map(a => a.iata).sort());
  assert.equal(map.byAirport.get("HAN").province, "01");
  assert.equal(map.byAirport.get("VCA").province, "92");
  assert.equal(existing.airports.find(a => a.iata === "HAN").state, "HN");
  assert.equal(existing.airports.find(a => a.iata === "VCA").state, "CT");
  assert.equal(map.byAirport.get("LTH").status, "construction");
  const states = new Set((await json("world")).states.map(item => item.fips));
  for (const hub of map.byHub.values()) {
    if (hub.province) assert.ok(states.has(hub.province), hub.id);
    await readFile(new URL(`../web/transport/${hub.art}.webp`, import.meta.url));
  }
});

test("published service is date and source gated", () => {
  assert.equal(compiledAir(map, demo.air, demo.date, true).length, 0);
  assert.equal(compiledRail(map, demo.rail, demo.date, true).length, 0);
  const entry = { ...demo.air[0], fromDate: "2026-12-01", toDate: "2026-12-03", days: [2], source: "https://example.org/timetable" };
  assert.equal(compiledAir(map, [entry], "2026-12-01", true).length, 1);
  assert.equal(compiledAir(map, [entry], "2026-12-02", true).length, 0);
  assert.equal(compiledAir(map, [entry], "2026-12-08", true).length, 0);
  assert.equal(compiledAir(map, [{ ...entry, source: "" }], "2026-12-01", true).length, 0);
  assert.equal(compiledAir(map, [{ ...entry, to: "LTH" }], "2026-12-01", true).length, 0);
});

test("separate flight numbers on one directional route remain individually visible", () => {
  const row = { ...demo.air[0], fromDate: "2026-12-01", toDate: "2026-12-01", source: "https://example.org/timetable" };
  const arrivals = [{ ...row, flight: "VN123", departure: 1020, arrival: 1100 },
    { ...row, flight: "VN126", departure: 540, arrival: 620 }];
  const [route] = compiledAir(map, arrivals, "2026-12-01", true);
  assert.deepEqual(route.flights.map(flight => flight.flight), ["VN126", "VN123"]);
});

test("selected flights run directly between airports, and shared lanes retain airline and direction", () => {
  const routes = compiledAir(map, demo.air, demo.date, false).filter(route => route.id.endsWith("SGN-DAD") || route.id.endsWith("DAD-SGN"));
  for (const route of routes) assert.deepEqual(route.path.points, [route.from.xy, route.to.xy]);
  const lanes = airLanes(routes, 1);
  assert.equal(lanes.length, 3);
  for (const { path } of lanes) {
    assert.deepEqual(path.points[0], map.byAirport.get("DAD").xy);
    assert.deepEqual(path.points.at(-1), map.byAirport.get("SGN").xy);
  }
  assert.notDeepEqual(lanes[0].path.points[1], lanes[2].path.points[1]);
  const vn = airLanes(routes.filter(route => route.carrier === "VN"), 1)[0];
  assert.deepEqual(vn.path.points, [map.byAirport.get("DAD").xy, map.byAirport.get("SGN").xy]);
  const [out, back] = flightArrows(vn);
  assert.equal(out.route.id, "VN-DAD-SGN");
  assert.equal(back.route.id, "VN-SGN-DAD");
  assert.equal(back.point.angle - out.point.angle, Math.PI);
  assert.notEqual(out.point.y, back.point.y);
});

test("historical air routes keep their two directions separate and cannot become published flights", async () => {
  const history = await json("transport-air-history");
  const carriers = Object.fromEntries(Object.entries(history.carriers).map(([code, name]) => [code, airlineStyle(code, name)]));
  const routes = compiledAir(map, history.air, history.through, false, carriers);
  assert.equal(routes.length, 118);
  assert.equal(new Set(routes.flatMap(route => [route.from, route.to])).size, 19);
  assert.equal(compiledAir(map, history.air, "2026-12-01", true, carriers).length, 0);
  const vinh = map.byAirport.get("VII");
  const { arrivals, departures } = airportTraffic(routes, vinh);
  assert.equal(arrivals.length, 6);
  assert.equal(departures.length, 6);
  assert.ok(arrivals.every(route => route.to === vinh && !route.flights.length));
  assert.ok(departures.every(route => route.from === vinh && !route.flights.length));
  assert.ok(arrivals.some(route => route.id === "VJ-SGN-VII"));
  assert.ok(departures.some(route => route.id === "VJ-VII-SGN"));
});

test("train position follows cumulative rail distance and holds at stops", () => {
  const trip = compiledRail(map, demo.rail, demo.date, false).find(trip => trip.id === "DEMO-01");
  assert.equal(trainPosition(trip, 479), null);
  const moving = trainPosition(trip, 510);
  assert.equal(moving.stopped, false);
  assert.equal(moving.x, pathPoint(trip.segments[0].path, .5).x);
  const stopped = trainPosition(trip, 542);
  assert.equal(stopped.stopped, true);
  assert.equal(stopped.hub.id, "lang-co");
  assert.ok(trainPosition(trip, 550));
  assert.equal(trainPosition(trip, 601), null);
});

test("after midnight counts the preceding service day, and gaps suppress a moving marker", () => {
  const previous = compiledRail(map, demo.rail, demo.date, false).find(trip => trip.key === "DEMO-02@2026-11-30");
  assert.equal(trainPosition(previous, 32).stopped, false);
  assert.equal(trainPosition(previous, 71), null);
  const gaps = compileTransport({ ...hubs, legs: hubs.legs.filter(leg => leg.from !== "hue") });
  const [trip] = compiledRail(gaps, [demo.rail[0]], demo.date, false);
  assert.equal(trip.segments[0].path, null);
  assert.equal(trainPosition(trip, 510), null);
  assert.equal(trainPosition(trip, 540).hub.id, "lang-co");
});

test("a missing timetable value does not manufacture a position", () => {
  const row = demo.rail[0];
  const stops = row.stops.map((stop, i) => i === 0 ? { ...stop, departure: null } : stop);
  const [trip] = compiledRail(map, [{ ...row, stops }], demo.date, false);
  assert.equal(trainPosition(trip, 510), null);
  assert.equal(trainPosition(trip, 542).hub.id, "lang-co");
});

test("the rail archive covers domestic stops and supports trips crossing two midnights", () => {
  assert.ok(archive.rail.length >= 50);
  const trip = archive.rail.find(row => row.stops.at(-1).departure > 2880);
  const scheduled = compiledRail(map, [trip], archive.date, false);
  assert.ok(scheduled.find(row => row.serviceDate === "2026-09-20"));
  for (const archiveTrip of archive.rail) {
    for (const stop of archiveTrip.stops) assert.ok(map.byStation.has(stop.station));
  }
  const dalat = map.byStation.get("archive-dalat");
  assert.equal(dalat.xy, null);
  const day = compiledRail(map, archive.rail, archive.date, false).find(row => row.id === "DL1");
  assert.equal(trainPosition(day, day.stops[0].arrival), null);
});
