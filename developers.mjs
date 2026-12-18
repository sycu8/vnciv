// Independent bearer credentials for read-only integrations and owner controls.
const hex = (bytes) => Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join("");
const digest = async (value) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
const token = (prefix) => prefix + hex(crypto.getRandomValues(new Uint8Array(32)));
const secure = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" };
const reply = (body, status = 200) => Response.json(body, { status, headers: secure });
const invalid = () => reply({ error: "Invalid credentials." }, 401);
const day = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

export async function serveDeveloper(request, db, readMessage) {
  const url = new URL(request.url);
  const action = url.pathname.slice("/api/developers/".length);
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return reply({ error: "Origin not allowed." }, 403);
  if (url.search) return reply({ error: "Use request headers." }, 400);
  if (!["register", "usage", "rotate", "delete"].includes(action)) return reply({ error: "Unknown action." }, 404);
  if (request.method !== (action === "usage" ? "GET" : "POST")) return reply({ error: "Method not allowed." }, 405);
  if (action === "register") {
    if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json") return reply({ error: "JSON required." }, 415);
    let input;
    try { input = await readMessage(request); } catch { return reply({ error: "Invalid JSON." }, 400); }
    const field = (key) => typeof input?.[key] === "string" ? input[key].trim() : "";
    const name = field("name"), website = field("website"), email = field("email");
    let site;
    try { site = new URL(website); } catch { return reply({ error: "Invalid website." }, 400); }
    if (name.length < 2 || name.length > 90 || /[\u0000-\u001f]/.test(name) ||
        website.length > 300 || !site.hostname.includes(".") || !["https:", "http:"].includes(site.protocol) ||
        site.username || site.password || email.length > 254 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return reply({ error: "Invalid project details." }, 400);
    }
    const today = day();
    const bucket = await digest(today + "|" + (request.headers.get("CF-Connecting-IP") || "local"));
    const limit = await db.prepare(`INSERT INTO registration_limits VALUES (?, ?, 1)
      ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts`).bind(bucket, today).first();
    if (limit.attempts > 10) return reply({ error: "Registration limit reached." }, 429);
    const apiKey = token("vnk_"), adminKey = token("vna_");
    await db.batch([
      db.prepare("DELETE FROM registration_limits WHERE day < ?").bind(today),
      db.prepare("INSERT INTO projects(id,name,website,contact,api_hash,admin_hash) VALUES (?,?,?,?,?,?)")
        .bind(crypto.randomUUID(), name, site.origin + site.pathname, email, await digest(apiKey), await digest(adminKey)),
    ]);
    return reply({ apiKey, adminKey }, 201);
  }

  const secret = /^Bearer (vna_[a-f0-9]{64})$/i.exec(request.headers.get("Authorization") || "")?.[1];
  if (!secret) return invalid();
  const hash = await digest(secret);
  const project = await db.prepare("SELECT id,name,website FROM projects WHERE admin_hash=?").bind(hash).first();
  if (!project) return invalid();
  if (action === "rotate") {
    const apiKey = token("vnk_");
    const result = await db.prepare("UPDATE projects SET api_hash=? WHERE admin_hash=?").bind(await digest(apiKey), hash).run();
    return result.meta.changes ? reply({ apiKey }) : invalid();
  }
  if (action === "delete") {
    await db.prepare("DELETE FROM projects WHERE admin_hash=?").bind(hash).run();
    return reply({ deleted: true });
  }
  const { results } = await db.prepare(`SELECT day,channel,calls,errors FROM usage_daily
    WHERE project=? AND day >= date(?, '-29 days') ORDER BY day DESC,channel`).bind(project.id, day()).all();
  return reply({ name: project.name, website: project.website, today: day(), usage: results });
}

export async function withProject(request, db, run) {
  const auth = request.headers.get("Authorization");
  if (auth === null || request.method === "OPTIONS") return run();
  const key = /^Bearer (vnk_[a-f0-9]{64})$/i.exec(auth)?.[1];
  const failure = (message, status) => Response.json({ error: message }, {
    status, headers: { ...secure, "Access-Control-Allow-Origin": "*" },
  });
  const hash = key ? await digest(key) : null;
  const project = hash && await db.prepare("SELECT id FROM projects WHERE api_hash=?").bind(hash).first();
  if (!project) return failure("Invalid API key.", 401);
  const meter = { count: request.method === "GET", error: false };
  const response = await run(meter);
  if (meter.count) {
    const today = day();
    await db.batch([
      db.prepare(`INSERT INTO usage_daily(project,day,channel,calls,errors)
        SELECT id,?,?,1,? FROM projects WHERE id=? AND api_hash=?
        ON CONFLICT(project,day,channel) DO UPDATE SET calls=calls+1, errors=errors+excluded.errors`)
        .bind(today, request.method === "POST" ? "MCP" : "REST", Number(!response.ok || meter.error), project.id, hash),
      db.prepare("DELETE FROM usage_daily WHERE project=? AND day < date(?, '-29 days')").bind(project.id, today),
    ]);
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
