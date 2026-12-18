import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

execFileSync(process.execPath, [fileURLToPath(new URL("../scripts/build-atlas.mjs", import.meta.url))]);
const { default: worker } = await import("../worker.mjs");

const site = "https://vnciv.orangecloud.vn";
const web = new URL("../web/", import.meta.url);
const read = (path) => readFile(new URL(path.replace(/^\//, ""), web));
const parse = async (path) => JSON.parse(await read(path));
const env = {
  ASSETS: {
    async fetch(request) {
      try {
        return new Response(await read(new URL(request.url ?? request).pathname));
      } catch (error) {
        if (error.code === "ENOENT") return new Response(null, { status: 404 });
        throw error;
      }
    },
  },
};
const get = (path, options) => worker.fetch(new Request(site + path, options), env);
const send = (message, headers = {}) => get("/mcp", {
  method: "POST",
  headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...headers },
  body: JSON.stringify(message),
});

test("catalogs advertise implemented services and the shipped skill digest", async () => {
  const { linkset: [api] } = await parse("/.well-known/api-catalog");
  const [description, docs, status] = ["service-desc", "service-doc", "status"].map((relation) => new URL(api[relation][0].href));
  assert.equal((await get(new URL(api.anchor).pathname)).status, 200);
  assert.equal((await get(status.pathname)).status, 200);
  assert.ok((await read(docs.pathname + "index.html")).includes("VNciv Data Platform"));
  const spec = await parse(description.pathname);
  assert.equal(spec.openapi, "3.1.0");
  for (const path of ["/provinces", "/provinces/{code}", "/provinces/snapshot", "/provinces/{code}/landmarks", "/national", "/game-map", "/provinces/{code}/game", "/status"]) assert.ok(spec.paths[path].get);

  const index = await parse("/.well-known/agent-skills/index.json");
  assert.equal(index.$schema, "https://schemas.agentskills.io/discovery/0.2.0/schema.json");
  for (const skill of index.skills) {
    assert.equal(skill.digest, "sha256:" + createHash("sha256").update(await read(skill.url)).digest("hex"));
  }
  const ard = await get("/.well-known/ard.json");
  assert.equal(ard.headers.get("Access-Control-Allow-Origin"), "*");
  const catalog = await ard.json();
  assert.deepEqual(catalog, await parse("/.well-known/ai-catalog.json"));
  for (const entry of catalog.entries) {
    assert.match(entry.identifier, /^urn:air:vnciv\.orangecloud\.vn:[^:]+:[^:]+$/);
    assert.equal(Object.hasOwn(entry, "url"), true);
    assert.equal(Object.hasOwn(entry, "data"), false);
    assert.ok(entry.representativeQueries.length >= 2 && entry.representativeQueries.length <= 5);
    assert.equal((await get(new URL(entry.url).pathname)).status, 200);
  }
});

test("public API searches the same province snapshot as the map", async () => {
  assert.equal((await (await get("/api/v1/provinces")).json()).count, 34);
  for (const q of ["Da Nang", "Đà Nẵng", "48", "DNG"]) {
    const results = await (await get("/api/v1/provinces?" + new URLSearchParams({ q }))).json();
    assert.deepEqual(results.provinces.map(({ code }) => code), ["48"]);
  }
  const detail = await (await get("/api/v1/provinces/01")).json();
  assert.equal(detail.name, "Hà Nội");
  assert.ok(detail.profile.population > 0);
  assert.equal((await get("/api/v1/provinces/99")).status, 404);
  assert.equal((await get("/api/v1/provinces?q=" + "a".repeat(101))).status, 400);
  assert.equal((await get("/api/v1/national", { method: "POST" })).status, 405);
  const head = await get("/api/v1/national", { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  const national = await (await get("/api/v1/national")).json();
  assert.ok(national.year && national.source && national.indicators && national.gdp);
});

test("MCP card and runtime agree and execute real read-only tools", async () => {
  const card = await (await get("/.well-known/mcp/server-card.json")).json();
  const init = await send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-11-25" } });
  const { result } = await init.json();
  assert.deepEqual(result.serverInfo, card.serverInfo);
  assert.deepEqual(result.capabilities, card.capabilities);
  assert.ok(card.transport.supportedProtocolVersions.includes(result.protocolVersion));
  const headers = { "MCP-Protocol-Version": result.protocolVersion };
  const notification = await send({ jsonrpc: "2.0", method: "notifications/initialized" }, headers);
  assert.equal(notification.status, 202);
  const list = await send({ jsonrpc: "2.0", id: 2, method: "tools/list" }, headers);
  const names = (await list.json()).result.tools.map((tool) => tool.name);
  assert.deepEqual(names.sort(), [
    "find_provinces", "get_game_map", "get_national_profile", "get_province",
    "get_province_game", "get_province_landmarks", "get_province_snapshot",
  ]);
  const call = await send({
    jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "get_province", arguments: { code: "01" } },
  }, headers);
  assert.equal((await call.json()).result.structuredContent.name, "Hà Nội");
  const rejected = await send({ jsonrpc: "2.0", id: 4, method: "ping" }, { Origin: "https://example.org" });
  assert.equal(rejected.status, 403);
  assert.equal((await get("/mcp")).status, 405);
  const oversized = await send({ jsonrpc: "2.0", id: 5, method: "ping", params: { value: "a".repeat(65536) } });
  assert.equal(oversized.status, 413);
});

test("MCP and cross-origin game clients share one province and landmark catalog", async () => {
  async function call(name, args) {
    const response = await send({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });
    return response.json();
  }
  for (const query of ["TP.HCM", "Thành phố Hồ Chí Minh", "HCMC", "Sài Gòn"]) {
    const { result } = await call("find_provinces", { query });
    assert.deepEqual(result.structuredContent.provinces.map((p) => p.code), ["79"]);
  }
  const response = await get("/api/v1/provinces/snapshot");
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
  const snapshot = await response.json();
  assert.deepEqual((await call("get_province_snapshot", {})).result.structuredContent, snapshot);
  assert.equal(snapshot.count, 34);
  assert.equal(snapshot.populationYear, (await parse("/data/nation.json")).years.population);
  const former = snapshot.provinces.flatMap((p) => p.formerProvinces);
  assert.equal(new Set(former.map((p) => p.code)).size, 63);
  assert.ok(former.every((p) => p.name));
  const catalog = await parse("/data/landmarks.json");
  const ids = new Set();
  for (const province of snapshot.provinces) {
    const { code } = province;
    const places = await (await get(`/api/v1/provinces/${code}/landmarks`)).json();
    assert.equal(places.province.code, code);
    assert.ok(places.count > 0);
    assert.equal(places.count, places.landmarks.length);
    for (const place of places.landmarks) {
      assert.equal(catalog.items.find((item) => item.id === place.id).province, code);
      assert.ok(place.name.vi && place.name.en && place.description.vi && place.description.en);
      assert.ok(Number.isFinite(place.latitude) && Number.isFinite(place.longitude));
      ids.add(place.id);
    }
  }
  assert.equal(ids.size, catalog.items.length);
  const daNang = (await call("get_province_landmarks", { code: "48" })).result.structuredContent;
  assert.ok(daNang.landmarks.some((p) => p.name.vi === "Cầu Rồng"));
  assert.equal((await call("get_province_snapshot", { code: "01" })).error.code, -32602);
  assert.equal((await call("get_province_landmarks", { code: 1 })).error.code, -32602);
  assert.equal((await call("get_province_landmarks", { code: "99" })).result.isError, true);
  assert.equal((await get("/api/v1/provinces/99/landmarks")).status, 404);
});

test("public tools and REST use only the built VNciv release, including their text output", async () => {
  const isolated = { ASSETS: { fetch: () => { throw new Error("Unexpected map asset access"); } } };
  const cases = [
    ["find_provinces", {}, "/provinces"],
    ["get_province_snapshot", {}, "/provinces/snapshot"],
    ["get_province", { code: "01" }, "/provinces/01"],
    ["get_province_landmarks", { code: "01" }, "/provinces/01/landmarks"],
    ["get_national_profile", {}, "/national"],
    ["get_game_map", {}, "/game-map"],
    ["get_province_game", { code: "48" }, "/provinces/48/game"],
  ];
  const release = JSON.parse(await readFile(new URL("../dist/atlas.json", import.meta.url)));
  assert.doesNotMatch(JSON.stringify(release), /https?:|\/data\/|sourceUrl|capitals_ref|sha256|\.pdf/i);
  for (const [name, args, path] of cases) {
    const api = await worker.fetch(new Request(site + "/api/v1" + path), isolated);
    assert.equal(api.status, 200);
    const data = await api.json();
    assert.equal(data.dataset, "VNciv");
    assert.equal(data.revision, release.revision);
    const request = new Request(site + "/mcp", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    });
    const { result } = await (await worker.fetch(request, isolated)).json();
    assert.deepEqual(result.structuredContent, data);
    assert.deepEqual(JSON.parse(result.content[0].text), data);
    for (const url of JSON.stringify(data).match(/https?:[^"]+/g) ?? []) {
      assert.equal(new URL(url).origin, site);
      assert.ok(["/", "/docs/api/"].includes(new URL(url).pathname));
    }
  }
});

test("game regions preserve terrain totals, shared edges and mapped coverage", async () => {
  const game = await (await get("/api/v1/game-map")).json();
  const world = await parse("/data/world.json");
  const byCode = new Map(game.provinces.map((p) => [p.code, p]));
  assert.equal(game.count, 34);
  assert.equal(byCode.size, game.count);
  assert.equal(game.flightsThrough, "2014-06");
  assert.equal(game.adjacency, "shared-hex-edge");
  let sites = 0;
  for (const [i, state] of world.states.entries()) {
    const code = state.fips;
    const region = byCode.get(code);
    const one = await (await get(`/api/v1/provinces/${code}/game`)).json();
    assert.equal(one.revision, game.revision);
    assert.deepEqual(one.province, region);
    assert.equal(Object.values(region.terrain).reduce((a, b) => a + b), world.owner.filter((v) => v === i).length);
    for (const other of region.neighbors) {
      assert.notEqual(code, other);
      assert.ok(byCode.get(other).neighbors.includes(code));
    }
    for (const mode of ["roads", "rail"]) {
      for (const other of region.transport[mode]) {
        assert.ok(region.neighbors.includes(other));
        assert.ok(byCode.get(other).transport[mode].includes(code));
      }
    }
    assert.ok(region.transport.historicalFlightsTo.every((other) => other !== code && byCode.has(other)));
    for (const group of region.power) {
      assert.ok(group.capacityMW >= 0 && group.sites > 0);
      sites += group.sites;
    }
  }
  assert.equal(sites, (await parse("/data/resources.json")).items.length);
  assert.ok(byCode.get("48").transport.airports.includes("DAD"));
  assert.equal((await get("/api/v1/provinces/99/game")).status, 404);
  assert.equal((await get("/api/v1/provinces/1/game")).status, 404);
});

test("both integration guides link every tool and client", async () => {
  const list = await send({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  const { tools } = (await list.json()).result;
  for (const [lang, dir] of [["vi", "vi/"], ["en", ""]]) {
    const guide = (await read("/docs/api/" + dir + "index.html")).toString();
    assert.ok(guide.includes(`<html lang="${lang}">`));
    for (const { name } of tools) assert.ok(guide.includes(name));
    for (const file of ["vnciv.mjs", "vnciv.py", "VNcivClient.cs"]) {
      assert.ok(guide.includes(`href="/sdk/${file}"`));
      assert.ok((await read("/sdk/" + file)).length);
    }
  }
});
