import { verifyAccess } from "./access.mjs";
import { page, client, styles } from "./page.mjs";

const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};
const respond = (body, type = "text/plain", status = 200) =>
  new Response(body, { status, headers: { ...headers, "Content-Type": type + "; charset=utf-8" } });

export async function report(db, params, now = Date.now()) {
  const today = new Date(now + 7 * 3600000).toISOString().slice(0, 10);
  const days = Number(params.get("days") ?? 30);
  const page = Number(params.get("page") ?? 1);
  const search = (params.get("q") ?? "").trim();
  if (![1, 7, 30].includes(days) || !Number.isSafeInteger(page) || page < 1 || page > 100000 || search.length > 100) return null;
  const from = new Date(now + 7 * 3600000 - (days - 1) * 86400000).toISOString().slice(0, 10);
  const size = 25;
  const match = "instr(lower(p.name || ' ' || p.website || ' ' || p.contact),lower(?)) > 0";
  const [summary, trend, rows] = await db.batch([
    db.prepare(`SELECT count(*) AS projects, count(t.project) AS active FROM projects p
      LEFT JOIN (SELECT DISTINCT project FROM usage_daily WHERE day BETWEEN ? AND ?) t ON p.id=t.project
      WHERE ${match}`).bind(from, today, search),
    db.prepare(`SELECT day, channel, sum(calls) AS calls, sum(errors) AS errors
      FROM usage_daily u JOIN projects p ON p.id=u.project
      WHERE day BETWEEN ? AND ? AND ${match} GROUP BY day, channel ORDER BY day`).bind(from, today, search),
    db.prepare(`SELECT p.name, p.website, p.contact, p.created, max(u.day) AS lastDay,
      sum(CASE WHEN channel='REST' THEN calls ELSE 0 END) AS rest,
      sum(CASE WHEN channel='MCP' THEN calls ELSE 0 END) AS mcp, coalesce(sum(errors),0) AS errors
      FROM projects p LEFT JOIN usage_daily u ON p.id=u.project AND day BETWEEN ? AND ?
      WHERE ${match} GROUP BY p.id ORDER BY coalesce(sum(calls),0) DESC,p.created DESC,p.id
      LIMIT ? OFFSET ?`).bind(from, today, search, size, (page - 1) * size),
  ]);
  return { from, today, days, page, size, ...summary.results[0], trend: trend.results, rows: rows.results };
}

export async function serveAdmin(request, env) {
  if (!await verifyAccess(request, env)) return respond("Access denied", "text/plain", 403);
  if (request.method !== "GET") return respond("GET only", "text/plain", 405);
  const { pathname, searchParams } = new URL(request.url);
  if (pathname === "/admin" || pathname === "/admin/") return respond(page, "text/html");
  if (pathname === "/admin/style.css") return respond(styles, "text/css");
  if (pathname === "/admin/dashboard.js") return respond("(" + client.toString() + ")()", "text/javascript");
  if (pathname !== "/admin/data") return respond("Not found", "text/plain", 404);
  try {
    const result = await report(env.DEVELOPERS, searchParams);
    return result ? respond(JSON.stringify(result), "application/json") : respond("Invalid filters", "text/plain", 400);
  } catch {
    return respond("Report unavailable", "text/plain", 503);
  }
}
