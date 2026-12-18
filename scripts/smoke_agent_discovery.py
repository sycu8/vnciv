"""Exercise discovery, HTTP headers, and MCP against a running VNciv Worker."""

import argparse
import hashlib
import json
from urllib.error import HTTPError
from urllib.request import Request, urlopen


class CloudflareChallenge(Exception):
    pass


def verify(base):
    def fetch(path, data=None):
        headers = {"Accept": "application/json, text/event-stream", "Content-Type": "application/json"} if data else {}
        body = json.dumps(data).encode() if data else None
        try:
            with urlopen(Request(base + path, body, headers), timeout=20) as response:
                return response.headers, response.read()
        except HTTPError as error:
            if error.code == 403 and error.headers.get("cf-mitigated") == "challenge":
                raise CloudflareChallenge(path) from error
            raise

    def document(path):
        return json.loads(fetch(path)[1])

    for path in ("/", "/en/"):
        headers, body = fetch(path)
        assert all(f'rel="{relation}"' in headers["Link"] for relation in ("api-catalog", "service-doc", "ard"))
        assert b"/agent/webmcp.mjs" in body

    headers, body = fetch("/.well-known/api-catalog")
    assert headers.get_content_type() == "application/linkset+json"
    assert json.loads(body)["linkset"][0]["service-desc"]
    assert b"Content-Signal: ai-train=no, search=yes, ai-input=no" in fetch("/robots.txt")[1]
    assert document("/api/v1/status") == {"status": "ok", "provinces": 34}
    assert document("/api/v1/provinces?q=Da%20Nang")["provinces"][0]["code"] == "48"
    assert document("/docs/openapi.json")["paths"]["/national"]["get"]

    headers, body = fetch("/.well-known/ai-catalog.json")
    assert headers.get_content_type() == "application/json"
    assert headers["Access-Control-Allow-Origin"] == "*"
    assert json.loads(body) == document("/.well-known/ard.json")
    for skill in document("/.well-known/agent-skills/index.json")["skills"]:
        assert skill["digest"] == "sha256:" + hashlib.sha256(fetch(skill["url"])[1]).hexdigest()
    card = document("/.well-known/mcp/server-card.json")

    def rpc(method, params=None):
        request = {"jsonrpc": "2.0", "id": 1, "method": method}
        if params is not None:
            request["params"] = params
        return json.loads(fetch("/mcp", request)[1])["result"]

    initial = rpc("initialize", {"protocolVersion": "2025-11-25"})
    assert initial["serverInfo"] == card["serverInfo"]
    names = {tool["name"] for tool in rpc("tools/list")["tools"]}
    assert {"find_provinces", "get_province", "get_national_profile", "get_province_snapshot", "get_province_landmarks",
            "get_game_map", "get_province_game", "get_history", "get_annual_series"} <= names
    annual = rpc("tools/call", {"name": "get_annual_series", "arguments": {"code": "48"}})["structuredContent"]
    assert annual == document("/api/v1/annual?code=48") and annual["count"] == 21
    history = rpc("tools/call", {"name": "get_history", "arguments": {"at": "2006"}})["structuredContent"]
    assert history == document("/api/v1/history?at=2006") and history["count"] == 64
    game = rpc("tools/call", {"name": "get_game_map", "arguments": {}})["structuredContent"]
    assert game["count"] == 34 and game == document("/api/v1/game-map")
    region = rpc("tools/call", {"name": "get_province_game", "arguments": {"code": "48"}})["structuredContent"]
    assert region == document("/api/v1/provinces/48/game") and region["revision"] == game["revision"]
    snapshot = rpc("tools/call", {"name": "get_province_snapshot", "arguments": {}})["structuredContent"]
    assert snapshot["count"] == 34 and snapshot == document("/api/v1/provinces/snapshot")
    places = rpc("tools/call", {"name": "get_province_landmarks", "arguments": {"code": "48"}})["structuredContent"]
    assert places["count"] > 0 and places == document("/api/v1/provinces/48/landmarks")
    assert rpc("tools/call", {"name": "get_province", "arguments": {"code": "01"}})["structuredContent"]["name"] == "Hà Nội"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base")
    parser.add_argument("--allow-cloudflare-challenge", action="store_true")
    args = parser.parse_args()
    try:
        verify(args.base.rstrip("/"))
    except CloudflareChallenge as error:
        if not args.allow_cloudflare_challenge:
            raise
        print(f"::warning title=Public agent smoke blocked::Cloudflare presented a challenge at {error}.")
    else:
        print("Agent discovery headers, catalogs, API and MCP checked.")
