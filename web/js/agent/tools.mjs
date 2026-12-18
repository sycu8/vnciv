const noArguments = { type: "object", properties: {}, additionalProperties: false };

const provinceCode = {
  type: "object",
  properties: { code: { type: "string", pattern: "^[0-9]{2}$", description: "Two-digit province code, e.g. 01 for Hà Nội." } },
  required: ["code"],
  additionalProperties: false,
};

export const tools = [
  {
    name: "find_provinces",
    description: "Find Vietnamese provinces and centrally governed cities by name or code. Omit the query to list all 34.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string", maxLength: 100, description: "Province or city name, abbreviation, or code." } },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_province",
    description: "Read a province or city profile with population and GRDP. Use find_provinces to get its code.",
    inputSchema: provinceCode,
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_province_snapshot",
    description: "Read all 34 provinces and cities in one call, with population, area, density, GRDP estimates, years and former provinces.",
    inputSchema: noArguments,
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_province_landmarks",
    description: "List VNciv landmarks in a province or city, with Vietnamese and English names, descriptions and coordinates. Use find_provinces for the code.",
    inputSchema: provinceCode,
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_annual_series",
    description: "Annual economy, population, resources, energy and transport from 2006 through 2026. Omit code for Vietnam or use a current two-digit region code. Missing values are null. The latest year is partial.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        code: { type: "string", pattern: "^(VN|[0-9]{2})$" },
        from: { type: "integer", minimum: 2006, maximum: 2026 },
        to: { type: "integer", minimum: 2006, maximum: 2026 },
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_history",
    description: "VNciv timeline since 2006. Supply at as YYYY or YYYY-MM-DD for the administrative roster and separate annual indicators on today’s 34-region grid. Missing metrics are null.",
    inputSchema: {
      type: "object", properties: { at: { type: "string", pattern: "^[0-9]{4}(-[0-9]{2}-[0-9]{2})?$" } },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_game_map",
    description: "Get all 34 VNciv game regions with terrain hex counts, shared-edge neighbors, mapped power capacity and transport. Edges are approximate. Flights are historical.",
    inputSchema: noArguments,
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_province_game",
    description: "Get game terrain, hex adjacency, mapped power sites and transport for one province. Use find_provinces for its code. Flights are historical.",
    inputSchema: provinceCode,
    annotations: { readOnlyHint: true },
  },
  {
    name: "get_national_profile",
    description: "Read Vietnam's national indicators, GDP breakdown and the published data vintage.",
    inputSchema: noArguments,
    annotations: { readOnlyHint: true },
  },
];

export function toolPath(name, args = {}) {
  if (!args || typeof args !== "object" || Array.isArray(args)) return null;
  const keys = Object.keys(args);
  if (name === "find_provinces") {
    if (keys.some((key) => key !== "query") || (args.query !== undefined &&
        (typeof args.query !== "string" || args.query.length > 100))) return null;
    return "/api/v1/provinces" + (args.query ? "?" + new URLSearchParams({ q: args.query }) : "");
  }
  if (name === "get_province_snapshot" && keys.length === 0) return "/api/v1/provinces/snapshot";
  if (name === "get_annual_series") {
    if (keys.some((key) => key === "code"
      ? typeof args.code !== "string" || !/^(VN|[0-9]{2})$/.test(args.code)
      : !["from", "to"].includes(key) || !Number.isInteger(args[key]) || args[key] < 2006 || args[key] > 2026)
      || args.from > args.to) return null;
    return "/api/v1/annual" + (keys.length ? "?" + new URLSearchParams(args) : "");
  }
  if (name === "get_history") {
    if (!keys.length) return "/api/v1/history";
    if (keys.length === 1 && typeof args.at === "string" && /^[0-9]{4}(-[0-9]{2}-[0-9]{2})?$/.test(args.at)) {
      return "/api/v1/history?at=" + args.at;
    }
    return null;
  }
  if (name === "get_game_map" && keys.length === 0) return "/api/v1/game-map";
  if (["get_province", "get_province_landmarks", "get_province_game"].includes(name)) {
    if (keys.length !== 1 || typeof args.code !== "string" || !/^[0-9]{2}$/.test(args.code)) return null;
    const path = `/api/v1/provinces/${args.code}`;
    if (name === "get_province_game") return path + "/game";
    return name === "get_province" ? path : path + "/landmarks";
  }
  return name === "get_national_profile" && keys.length === 0 ? "/api/v1/national" : null;
}

export function toolResult(data, isError = false) {
  return { content: [{ type: "text", text: JSON.stringify(data) }], ...(isError ? { isError: true } : { structuredContent: data }) };
}
