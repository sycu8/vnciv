// Cloudflare Access is enforced at the edge and again before any D1 reads.
const decode = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const parse = (s) => JSON.parse(new TextDecoder().decode(decode(s)));
let keySet;

export async function verifyAccess(request, env, load = fetch) {
  try {
    const issuer = env.ACCESS_ISSUER, audience = env.ACCESS_AUD;
    if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) || !audience) return false;
    const assertion = request.headers.get("Cf-Access-Jwt-Assertion");
    if (!assertion || assertion.length > 16384) return false;
    const parts = assertion.split(".");
    if (parts.length !== 3) return false;
    const header = parse(parts[0]), claims = parse(parts[1]);
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== "RS256" || !header.kid || claims.iss !== issuer ||
        !Array.isArray(claims.aud) || !claims.aud.includes(audience) ||
        !Number.isFinite(claims.exp) || now >= claims.exp ||
        !Number.isFinite(claims.iat) || claims.iat > now + 30 ||
        (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now)) ||
        !claims.email || claims.type !== "app") return false;

    if (!keySet || keySet.issuer !== issuer || keySet.expires <= now) {
      const res = await load(issuer + "/cdn-cgi/access/certs", {
        redirect: "error", signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return false;
      const { keys } = await res.json();
      if (!Array.isArray(keys)) return false;
      keySet = { keys, issuer, expires: now + 300 };
    }
    const jwk = keySet.keys.find((key) => key.kid === header.kid && key.kty === "RSA");
    if (!jwk) return false;
    const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
    const key = await crypto.subtle.importKey("jwk", jwk, algorithm, false, ["verify"]);
    return await crypto.subtle.verify(algorithm, key, decode(parts[2]), new TextEncoder().encode(parts.slice(0, 2).join(".")));
  } catch {
    return false;
  }
}
