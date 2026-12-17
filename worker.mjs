import { tools, toolPath, toolResult } from "./web/js/agent/tools.mjs";

const SITE = "https://vnciv.orangecloud.vn";
const CARD_ASSET = "/mcp/server-card.json";
const API = "/api/v1";
const MAX_MESSAGE_BYTES = 64 * 1024;
const PUBLIC_HEADERS = { "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff" };
const API_HEADERS = { ...PUBLIC_HEADERS, "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS" };
const TOOLS_CAPABILITY = { tools: { listChanged: false } };

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readAsset(assets, url, path) {
  const response = await assets.fetch(new URL(path, url));
  if (!response.ok) throw new HttpError(503, "VNciv data is temporarily unavailable.");
  return response.json();
}

const readStates = (assets, url) => readAsset(assets, url, "/data/states.json");
const fold = (text) => text.toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/\p{M}/gu, "").trim();
const summary = (province) => ({
  code: province.fips, abbreviation: province.abbr, name: province.name, type: province.type,
  mapUrl: `${SITE}/#state=${province.fips}`,
});

async function provinceSnapshot(assets, url) {
  const [states, nation, counties] = await Promise.all([
    readStates(assets, url),
    readAsset(assets, url, "/data/nation.json"),
    readAsset(assets, url, "/data/counties.json"),
  ]);
  const codeIndex = counties.columns.indexOf("geoid");
  const nameIndex = counties.columns.indexOf("name");
  const formerNames = new Map(counties.rows.map((row) => [row[codeIndex], row[nameIndex]]));
  const provinces = states.map((state) => ({
    ...summary(state),
    population: state.population,
    areaKm2: state.area_km2,
    peoplePerKm2: state.density,
    grdpVnd: state.gdp,
    grdpYear: state.gdp_year,
    grdpEstimated: state.gdp_estimated,
    formerProvinces: state.former.map((code) => ({ code, name: formerNames.get(code) })),
  }));
  return {
    count: provinces.length, populationYear: nation.years.population, vintage: nation.vintage,
    grdpMethod: nation.gdp_vintage, sourcesUrl: `${SITE}/data/sources.json`, provinces,
  };
}

async function provinceLandmarks(assets, url, province) {
  const [catalog, vi] = await Promise.all([
    readAsset(assets, url, "/data/landmarks.json"),
    readAsset(assets, url, "/i18n/vi.json"),
  ]);
  const landmarks = catalog.items.filter((item) => item.province === province.fips).map((item) => ({
    id: item.id, category: item.category,
    name: { vi: vi[item.name] ?? null, en: item.name },
    description: { vi: vi[item.description] ?? null, en: item.description },
    latitude: item.lat, longitude: item.lon, sourceUrl: item.source ?? null,
  }));
  return {
    province: summary(province), count: landmarks.length, landmarks,
    catalogUrl: `${SITE}/data/landmarks.json`,
  };
}

async function atlas(url, assets) {
  const path = url.pathname;
  if (path === API) return {
    name: "VNciv public atlas",
    documentation: `${SITE}/docs/api/`,
    provinces: `${SITE}${API}/provinces`,
    snapshot: `${SITE}${API}/provinces/snapshot`,
    national: `${SITE}${API}/national`,
    status: `${SITE}${API}/status`,
  };
  if (path === API + "/status") {
    const states = await readStates(assets, url);
    return { status: "ok", provinces: states.length };
  }
  if (path === API + "/national") {
    const [nation, indicators] = await Promise.all([
      readAsset(assets, url, "/data/nation.json"), readAsset(assets, url, "/data/national-indicators.json"),
    ]);
    return {
      name: "Việt Nam", year: indicators.year, source: indicators.source, indicators: indicators.indicators,
      gdp: indicators.gdp, populationDate: nation.population_date, vintage: nation.vintage, totals: nation.nation,
      sourcesUrl: `${SITE}/data/sources.json`, mapUrl: `${SITE}/#pedia=Country%20overview`,
    };
  }
  if (path === API + "/provinces/snapshot") return provinceSnapshot(assets, url);
  if (path === API + "/provinces") {
    const q = url.searchParams.get("q") ?? "";
    if (q.length > 100) throw new HttpError(400, "The query must be at most 100 characters.");
    const query = fold(q).replace(/^(?:thanh pho|tinh|tp)[.\s]+(?=\S)/, "");
    const compact = query.replace(/[.\s]/g, "");
    const states = await readStates(assets, url);
    const provinces = states.filter((state) => !query || state.fips === query ||
      fold(state.abbr) === query || fold(state.name).includes(query) ||
      (state.fips === "79" && ["tphcm", "hcmc", "hcm", "saigon"].includes(compact))).map(summary);
    return { count: provinces.length, provinces };
  }
  const match = /^\/api\/v1\/provinces\/([0-9]{2})(\/landmarks)?$/.exec(path);
  if (match) {
    const [, code, landmarks] = match;
    const states = await readStates(assets, url);
    const province = states.find((state) => state.fips === code);
    if (!province) throw new HttpError(404, "Province code not found.");
    if (landmarks) return provinceLandmarks(assets, url, province);
    return {
      ...summary(province), profile: province, sourcesUrl: `${SITE}/data/sources.json`,
    };
  }
  throw new HttpError(404, "VNciv API endpoint not found.");
}

function json(data, status = 200, headers = PUBLIC_HEADERS) {
  return Response.json(data, { status, headers });
}

function getOrHead(request, response) {
  return request.method === "HEAD" ? new Response(null, response) : response;
}

async function serveApi(request, url, assets) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: API_HEADERS });
  if (request.method !== "GET" && request.method !== "HEAD") {
    return json({ error: "Method not allowed." }, 405, { ...API_HEADERS, Allow: "GET, HEAD, OPTIONS" });
  }
  let response;
  try {
    response = json(await atlas(url, assets), 200, {
      ...API_HEADERS, "Cache-Control": "public, max-age=300",
    });
  } catch (error) {
    response = json({ error: error instanceof HttpError ? error.message : "Data unavailable." },
      error instanceof HttpError ? error.status : 503, API_HEADERS);
  }
  return getOrHead(request, response);
}

async function readMessage(request) {
  if (Number(request.headers.get("Content-Length")) > MAX_MESSAGE_BYTES) throw new HttpError(413, "Message too large.");
  if (!request.body) throw new SyntaxError("Missing message");
  const reader = request.body.getReader(), decoder = new TextDecoder();
  let size = 0, text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_MESSAGE_BYTES) {
      await reader.cancel();
      throw new HttpError(413, "Message too large.");
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

const rpc = (id, result) => json({ jsonrpc: "2.0", id, result });
const rpcError = (id, code, message, status = 200) => json({ jsonrpc: "2.0", id, error: { code, message } }, status);
const remoteInfo = (card) => ({ name: card.name, version: card.version, title: card.title });

async function serveMcp(request, url, assets) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return rpcError(null, -32600, "Origin not allowed.", 403);
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return rpcError(null, -32600, "Content-Type must be application/json.", 415);
  }
  const accept = request.headers.get("Accept");
  if (accept && !accept.split(",").some((value) => ["application/json", "application/*", "*/*"].includes(value.split(";")[0].trim()))) {
    return rpcError(null, -32600, "The client must accept application/json.", 406);
  }
  let message;
  try {
    message = await readMessage(request);
  } catch (error) {
    return error instanceof HttpError ? rpcError(null, -32600, error.message, error.status)
      : rpcError(null, -32700, "Parse error.", 400);
  }
  const id = message?.id;
  if (message?.jsonrpc !== "2.0" || typeof message.method !== "string" ||
      (id !== undefined && typeof id !== "string" && !Number.isFinite(id))) {
    return rpcError(null, -32600, "Invalid request.", 400);
  }
  const versions = ["2025-11-25", "2025-06-18", "2025-03-26"];
  const version = request.headers.get("MCP-Protocol-Version");
  if (version && !versions.includes(version)) return rpcError(id ?? null, -32600, "Unsupported MCP protocol version.", 400);
  if (id === undefined) return new Response(null, { status: 202 });
  switch (message.method) {
    case "initialize": {
      const card = await readAsset(assets, url, CARD_ASSET);
      const requested = message.params?.protocolVersion;
      return rpc(id, {
        protocolVersion: versions.includes(requested) ? requested : versions[0],
        capabilities: TOOLS_CAPABILITY, serverInfo: remoteInfo(card),
      });
    }
    case "ping": return rpc(id, {});
    case "tools/list": return rpc(id, { tools });
    case "tools/call": {
      const path = toolPath(message.params?.name, message.params?.arguments);
      if (!path) return rpcError(id, -32602, "Unknown tool or invalid arguments.");
      try {
        return rpc(id, toolResult(await atlas(new URL(path, url), assets)));
      } catch (error) {
        return rpc(id, toolResult({ error: error instanceof HttpError ? error.message : "Data unavailable." }, true));
      }
    }
    default: return rpcError(id, -32601, "Method not found.");
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { ASSETS } = env;
    if (url.pathname.startsWith(API + "/") || url.pathname === API) return serveApi(request, url, ASSETS);
    try {
      if (url.pathname === "/mcp") return await serveMcp(request, url, ASSETS);
      if (["/mcp/server-card", "/.well-known/mcp/server-card.json", "/.well-known/ard.json"].includes(url.pathname)) {
        if (!["GET", "HEAD"].includes(request.method)) {
          return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
        }
        const isArd = url.pathname === "/.well-known/ard.json";
        let document = await readAsset(ASSETS, url, isArd ? "/.well-known/ai-catalog.json" : CARD_ASSET);
        if (url.pathname === "/.well-known/mcp/server-card.json") {
          const { $schema, ...fields } = document;
          document = {
            ...fields, serverInfo: remoteInfo(fields), transport: fields.remotes[0], capabilities: TOOLS_CAPABILITY,
          };
        }
        return getOrHead(request, json(document, 200, { ...PUBLIC_HEADERS, "Cache-Control": "public, max-age=300" }));
      }
      return ASSETS.fetch(request);
    } catch (error) {
      return url.pathname === "/mcp" ? rpcError(null, -32603, "MCP temporarily unavailable.", 503)
        : json({ error: error instanceof HttpError ? error.message : "Discovery temporarily unavailable." }, 503);
    }
  },
};
