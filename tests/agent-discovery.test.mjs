import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import worker from "../worker.mjs";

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
  assert.ok((await read(docs.pathname + "index.html")).includes("VNciv public atlas API"));
  const spec = await parse(description.pathname);
  assert.equal(spec.openapi, "3.1.0");
  for (const path of ["/provinces", "/provinces/{code}", "/national", "/status"]) assert.ok(spec.paths[path].get);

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
  assert.equal((await list.json()).result.tools.length, 3);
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
