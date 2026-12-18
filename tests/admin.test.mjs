import test from "node:test";
import assert from "node:assert/strict";
import { serveAdmin, report } from "../admin/index.mjs";
import { verifyAccess } from "../admin/access.mjs";
import { fixture } from "./d1-fixture.mjs";

test("all admin routes require a correctly signed assertion scoped to this Access application", async () => {
  const env = { ACCESS_ISSUER: "https://demo.cloudflareaccess.com", ACCESS_AUD: "admin-aud" };
  const host = "https://vnciv.orangecloud.vn/admin";
  const req = (token, path = "") => new Request(host + path, {
    headers: { "Cf-Access-Jwt-Assertion": token, "Cf-Access-Authenticated-User-Email": "fake@example.org" },
  });
  for (const p of ["", "/", "/data", "/style.css", "/dashboard.js"]) {
    assert.equal((await serveAdmin(req("fake", p), env)).status, 403);
  }
  const key = await crypto.subtle.generateKey({
    name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256",
  }, true, ["sign", "verify"]);
  const jwk = { ...await crypto.subtle.exportKey("jwk", key.publicKey), kid: "demo" };
  const now = Math.floor(Date.now() / 1000);
  const encode = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  async function sign(overrides = {}) {
    const body = { iss: env.ACCESS_ISSUER, aud: [env.ACCESS_AUD], type: "app", email: "user@example.com",
      exp: now + 120, iat: now, nbf: now, ...overrides };
    const prefix = encode({ alg: "RS256", kid: "demo" }) + "." + encode(body);
    const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key.privateKey, Buffer.from(prefix));
    return prefix + "." + Buffer.from(signature).toString("base64url");
  }
  const token = await sign();
  assert.equal(await verifyAccess(req(token), env, async () => Response.json({ keys: [jwk] })), true);
  for (const bad of [{ exp: now - 1 }, { nbf: now + 300 }, { iss: "https://another.example.org" },
    { aud: ["other-site"] }, { type: "org" }, { email: null }]) {
    assert.equal(await verifyAccess(req(await sign(bad)), env), false);
  }
  assert.equal(await verifyAccess(req(token.slice(0, -8) + "xxxxxxxx"), env), false);
  const response = await serveAdmin(req(token), env);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Cache-Control"), /no-store/);
  assert.match(await response.text(), /Dự án tích hợp/);
  const { db, sqlite } = fixture();
  const data = await serveAdmin(req(token, "/data"), { ...env, DEVELOPERS: db });
  assert.equal((await data.json()).projects, 0);
  sqlite.close();
});

test("admin report uses Vietnam days, includes inactive projects and never projects credentials", async () => {
  const { db, sqlite } = fixture();
  const add = sqlite.prepare("INSERT INTO projects(id,name,website,contact,api_hash,admin_hash) VALUES(?,?,?,?,?,?)");
  for (let n = 0; n < 26; n++) add.run(String(n), "Project " + n, "https://example.org", "mail" + n + "@example.org", "secret" + n, "private" + n);
  sqlite.exec(`INSERT INTO usage_daily VALUES ('1','2026-12-18','MCP',10,1), ('1','2026-12-17','REST',2,0),
    ('2','2026-11-18','REST',9,2), ('2','2026-12-12','MCP',5,2)`);
  const read = (q) => report(db, new URLSearchParams(q), Date.parse("2026-12-17T18:30:00Z"));
  const result = await read("days=7");
  assert.equal(result.projects, 26);
  assert.equal(result.active, 2);
  assert.equal(result.rows[0].mcp, 10);
  assert.equal(result.rows[0].rest, 2);
  assert.equal(result.trend.length, 3);
  assert.doesNotMatch(JSON.stringify(result), /secret|private|_hash/);
  assert.equal((await read("days=1")).active, 1);
  assert.equal((await read("page=2")).rows.length, 1);
  assert.equal((await read("q=mail2@")).active, 1);
  assert.equal((await read("q=' OR 1=1")).projects, 0);
  assert.equal(await read("days=365"), null);
  assert.equal(await read("page=-1"), null);
  sqlite.close();
});
