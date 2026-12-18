// VNciv Data Platform. Browser or Node.js 18+.
function provincePath(code) {
  if (typeof code !== "string" || !/^[0-9]{2}$/.test(code)) {
    throw new TypeError('Use a two-digit code such as "01".');
  }
  return "/provinces/" + code;
}

export function createVNciv(base = "https://vnciv.orangecloud.vn/api/v1", apiKey = "") {
  async function get(path, signal) {
    const headers = apiKey ? { Authorization: "Bearer " + apiKey } : {};
    const response = await fetch(base.replace(/\/$/, "") + path, { signal, headers, redirect: "error" });
    if (!response.ok) throw new Error("VNciv HTTP " + response.status);
    return response.json();
  }
  return {
    findProvinces: (query = "", signal) => get("/provinces?" + new URLSearchParams({ q: query }), signal),
    province: (code, signal) => get(provincePath(code), signal),
    snapshot: (signal) => get("/provinces/snapshot", signal),
    landmarks: (code, signal) => get(provincePath(code) + "/landmarks", signal),
    annual: (code = "VN", from = 2006, to = 2026, signal) =>
      get("/annual?" + new URLSearchParams({ code, from, to }), signal),
    history: (at, signal) => get("/history" + (at == null ? "" : "?" + new URLSearchParams({ at })), signal),
    national: (signal) => get("/national", signal),
    gameMap: (signal) => get("/game-map", signal),
    provinceGame: (code, signal) => get(provincePath(code) + "/game", signal),
  };
}
