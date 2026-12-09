const noArguments = { type: "object", properties: {}, additionalProperties: false };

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
    inputSchema: {
      type: "object",
      properties: { code: { type: "string", pattern: "^[0-9]{2}$", description: "Two-digit province code, e.g. 01 for Hà Nội." } },
      required: ["code"],
      additionalProperties: false,
    },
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
  if (name === "get_province") {
    return keys.length === 1 && typeof args.code === "string" && /^[0-9]{2}$/.test(args.code)
      ? `/api/v1/provinces/${args.code}` : null;
  }
  return name === "get_national_profile" && keys.length === 0 ? "/api/v1/national" : null;
}

export function toolResult(data, isError = false) {
  return { content: [{ type: "text", text: JSON.stringify(data) }], ...(isError ? { isError: true } : { structuredContent: data }) };
}
