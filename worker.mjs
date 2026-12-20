import { indicators } from "./annual.mjs";
import { serveAdmin } from "./admin/index.mjs";
import { serveDeveloper, withProject } from "./developers.mjs";
import dataset from "./dist/atlas.json" with { type: "json" };
import { tools, toolPath, toolResult } from "./web/js/agent/tools.mjs";

const SITE = "https://vnciv.orangecloud.vn";
const CARD_ASSET = "/mcp/server-card.json";
const API = "/api/v1";
const MAX_MESSAGE_BYTES = 64 * 1024;
const PUBLIC_HEADERS = { "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff" };
const API_HEADERS = { ...PUBLIC_HEADERS, Vary: "Authorization", "Access-Control-Allow-Headers": "Authorization", "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS" };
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

const publication = {
  dataset: "VNciv", revision: dataset.revision,
  sourcesUrl: `${SITE}/docs/api/#dataset`,
};
const fold = (text) => text.toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/\p{M}/gu, "").trim();
const summary = (province) => ({
  code: province.code, abbreviation: province.abbreviation, name: province.name, type: province.type,
  mapUrl: `${SITE}/#state=${province.code}`,
});

function provinceSnapshot() {
  const provinces = dataset.provinces.map((province) => {
    const { profile } = province;
    return {
      ...summary(province), population: profile.population, areaKm2: profile.area_km2,
      peoplePerKm2: profile.density, grdpVnd: profile.gdp, grdpYear: profile.gdp_year,
      grdpEstimated: profile.gdp_estimated, formerProvinces: province.formerProvinces,
    };
  });
  return { ...publication, populationYear: dataset.populationYear, count: provinces.length, provinces };
}

function gameRecord(province) {
  return { code: province.code, name: province.name, ...province.game };
}

function annualPoint(code, year) {
  const { metrics, generationTWh } = dataset.history.series[year];
  const data = indicators(dataset.annual, code, year);
  if (code === "VN") return {
    ...data, generationTWh,
    mappedPowerSites: Object.values(metrics).reduce((n, m) => n + m.mappedPowerSites, 0),
  };
  return { ...metrics[code], ...data };
}

function annualSeries(params) {
  const code = params.get("code") ?? "VN";
  if (!/^(?:VN|[0-9]{2})$/.test(code) || !Object.hasOwn(dataset.annual.regions, code)) {
    throw new HttpError(404, "Unknown region. Use VN or a current two-digit code.");
  }
  const from = params.get("from") ?? "2006", to = params.get("to") ?? "2026";
  if (![from, to].every((v) => /^[0-9]{4}$/.test(v) && v >= "2006" && v <= "2026") || from > to) {
    throw new HttpError(400, "Use an inclusive range within 2006–2026.");
  }
  const series = [];
  for (let year = Number(from); year <= Number(to); year++) {
    series.push({ year, ...annualPoint(code, year) });
  }
  const name = code === "VN" ? "Việt Nam" : dataset.provinces.find((p) => p.code === code).name;
  return { ...publication, code, name, geography: code === "VN" ? "national" : "VNciv-34",
    through: dataset.history.through, count: series.length, series };
}

function history(date) {
  const { through, milestones, timeline, rosters, series } = dataset.history;
  if (date === null) {
    return { ...publication, through, milestones, timeline: timeline.map(({ roster, ...entry }) => entry) };
  }
  const asOf = /^\d{4}$/.test(date) ? (date === through.slice(0, 4) ? through : date + "-12-31") : date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || asOf < timeline[0].date || asOf > through ||
      !Number.isFinite(Date.parse(asOf)) || new Date(asOf).toISOString().slice(0, 10) !== asOf) {
    throw new HttpError(400, "Use a year or ISO date between 2006-01-01 and " + through + ".");
  }
  const event = timeline.findLast((item) => item.date <= asOf);
  const year = Number(asOf.slice(0, 4));
  const { generationTWh } = series[year];
  const provinces = rosters[event.roster];
  return {
    ...publication, asOf, count: provinces.length, provinces,
    annual: {
      year, geography: "VNciv-34", generationTWh,
      national: annualPoint("VN", year),
      regions: dataset.provinces.map(({ code, name }) => ({ code, name, ...annualPoint(code, year) })),
      preTransfer: Object.entries(dataset.annual.preTransfer[year] ?? {}).map(([code, data]) =>
        ({ code, name: provinces.find((p) => p.code === code).name, ...data })),
    },
  };
}

function atlas(url) {
  const path = url.pathname;
  if (path === API) return {
    name: "VNciv Data Platform",
    developers: SITE + "/developers",
    history: SITE + API + "/history",
    annual: SITE + API + "/annual",
    gameMap: `${SITE}${API}/game-map`,
    documentation: `${SITE}/docs/api/`,
    documentationVi: `${SITE}/docs/api/vi/`,
    provinces: `${SITE}${API}/provinces`,
    snapshot: `${SITE}${API}/provinces/snapshot`,
    national: `${SITE}${API}/national`,
    status: `${SITE}${API}/status`,
  };
  if (path === API + "/annual") return annualSeries(url.searchParams);
  if (path === API + "/history") return history(url.searchParams.get("at"));
  if (path === API + "/status") return { status: "ok", provinces: dataset.provinces.length };
  if (path === API + "/national") {
    return {
      ...publication, ...dataset.national, source: "VNciv",
      vintage: `VNciv ${dataset.national.year}`, mapUrl: `${SITE}/#pedia=Country%20overview`,
    };
  }
  if (path === API + "/game-map") {
    return { ...publication, ...dataset.gameMetadata, count: dataset.provinces.length, provinces: dataset.provinces.map(gameRecord) };
  }
  if (path === API + "/provinces/snapshot") return provinceSnapshot();
  if (path === API + "/provinces") {
    const q = url.searchParams.get("q") ?? "";
    if (q.length > 100) throw new HttpError(400, "The query must be at most 100 characters.");
    const query = fold(q).replace(/^(?:thanh pho|tinh|tp)[.\s]+(?=\S)/, "");
    const compact = query.replace(/[.\s]/g, "");
    const provinces = dataset.provinces.filter((state) => !query || state.code === query ||
      fold(state.abbreviation) === query || fold(state.name).includes(query) ||
      (state.code === "79" && ["tphcm", "hcmc", "hcm", "saigon"].includes(compact))).map(summary);
    return { ...publication, count: provinces.length, provinces };
  }
  const match = /^\/api\/v1\/provinces\/([0-9]{2})(\/landmarks|\/game)?$/.exec(path);
  if (match) {
    const [, code, section] = match;
    const province = dataset.provinces.find((state) => state.code === code);
    if (!province) throw new HttpError(404, "Province code not found.");
    if (section === "/game") return { ...publication, ...dataset.gameMetadata, province: gameRecord(province) };
    if (section === "/landmarks") {
      return {
        ...publication, province: summary(province), count: province.landmarks.length, landmarks: province.landmarks,
      };
    }
    return { ...publication, ...summary(province), profile: province.profile };
  }
  throw new HttpError(404, "VNciv API endpoint not found.");
}

function json(data, status = 200, headers = PUBLIC_HEADERS) {
  return Response.json(data, { status, headers });
}

function getOrHead(request, response) {
  return request.method === "HEAD" ? new Response(null, response) : response;
}

async function serveApi(request, url) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: API_HEADERS });
  if (request.method !== "GET" && request.method !== "HEAD") {
    return json({ error: "Method not allowed." }, 405, { ...API_HEADERS, Allow: "GET, HEAD, OPTIONS" });
  }
  let response;
  try {
    response = json(atlas(url), 200, {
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

async function serveMcp(request, url, assets, meter = {}) {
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
      meter.count = true;
      meter.error = true;
      const path = toolPath(message.params?.name, message.params?.arguments);
      if (!path) return rpcError(id, -32602, "Unknown tool or invalid arguments.");
      try {
        const data = atlas(new URL(path, url));
        meter.error = false;
        return rpc(id, toolResult(data));
      } catch (error) {
        return rpc(id, toolResult({ error: error instanceof HttpError ? error.message : "Data unavailable." }, true));
      }
    }
    default: return rpcError(id, -32601, "Method not found.");
  }
}

const publicPages = new Set(["/", "/en/", "/docs/api/", "/docs/api/vi/"]);

async function publicPage(response) {
  if (response.status !== 200 || !response.headers.get("content-type")?.toLowerCase().startsWith("text/html")) return response;
  const nonce = crypto.randomUUID().replaceAll("-", "");
  const ad = `<script nonce="${nonce}" async fetchpriority="low" src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6538893349343636" crossorigin="anonymous"></script>`;
  const headers = new Headers(response.headers);
  // Validators from the immutable source must not outlive this response's nonce.
  for (const key of ["etag", "last-modified", "content-length"]) headers.delete(key);
  headers.set("cache-control", "private, no-store");
  const adOrigins = "https://*.googlesyndication.com https://*.doubleclick.net https://*.googleadservices.com https://www.google.com https://*.googleusercontent.com https://*.googleapis.com";
  // Only trusted, packaged HTML assets pass through this transform.
  const html = (await response.text())
    .replace(/<script\b/g, `<script nonce="${nonce}"`)
    .replace("script-src 'self';", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://pagead2.googlesyndication.com;`)
    .replace("connect-src 'self';", `connect-src 'self' ${adOrigins}; frame-src 'self' ${adOrigins};`)
    .replace("img-src 'self'", `img-src 'self' ${adOrigins}`)
    .replace("</head>", ad + "</head>");
  return new Response(html, { headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return serveAdmin(request, env);
    const { ASSETS } = env;
    try {
      if (url.pathname.startsWith("/api/developers/")) return await serveDeveloper(request, env.DEVELOPERS, readMessage);
      if (url.pathname.startsWith(API + "/") || url.pathname === API) {
        return await withProject(request, env.DEVELOPERS, () => serveApi(request, url));
      }
      if (url.pathname === "/mcp") {
        return await withProject(request, env.DEVELOPERS, (meter) => serveMcp(request, url, ASSETS, meter));
      }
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
      if (url.origin === SITE && request.method === "GET" && publicPages.has(url.pathname)) {
        return await publicPage(await ASSETS.fetch(request));
      }
      return ASSETS.fetch(request);
    } catch (error) {
      if (url.pathname.startsWith("/api/")) return json({ error: "Service temporarily unavailable." }, 503,
        { "Cache-Control": "no-store" });
      return url.pathname === "/mcp" ? rpcError(null, -32603, "MCP temporarily unavailable.", 503)
        : json({ error: error instanceof HttpError ? error.message : "Discovery temporarily unavailable." }, 503);
    }
  },
};
