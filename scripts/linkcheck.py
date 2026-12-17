#!/usr/bin/env python3
"""Check every source URL and every external link on the site.

A URL fails only when every method fails. Methods, in order: plain, browser
User-Agent, User-Agent plus a cookie jar, then (only for hosts listed in
linkcheck_js_allowlist.txt) a short headless Chrome load. Standard library only,
apart from that optional browser.

Restricted automated access to the three project-owner links is reported separately.

    uv run python scripts/linkcheck.py
"""

from __future__ import annotations

import json
import os
import re
import ssl
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from http.cookiejar import CookieJar
from pathlib import Path
from threading import Lock
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
WIKIPEDIA_UA = "VNciv-LinkCheck/1.0 (https://github.com/sycu8/vnciv)"
WIKIPEDIA_LOCK = Lock()
HREF = re.compile(r"""https?://[^\s"'<>)\\]+""")
SCHEMA_ID = re.compile(r'"\$schema"\s*:\s*"[^"]*"')
GITHUB_BLOB = re.compile(r"https://github\.com/([^/?#]+/[^/?#]+)/blob/([0-9a-fA-F]{40}/[^?#]+)(?:[?#].*)?$")
SKIP_SUFFIX = (".css", ".js", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".woff", ".woff2", ".ico")
PROJECT_OWNER_LINKS = {
    "https://orangecloud.vn",
    "https://www.linkedin.com/in/sycule",
    "https://buymeacoffee.com/sycule",
}
ACCESS_RESTRICTIONS = {403, 429, 999}


def collect() -> list[str]:
    urls: list[str] = []
    sources = json.loads((ROOT / "web" / "data" / "sources.json").read_text(encoding="utf-8"))
    for src in sources:
        if src.get("homepage"):
            urls.append(src["homepage"])
        for f in src.get("files") or []:
            if f.get("url"):
                urls.append(f["url"])
    web = ROOT / "web"
    for path in web.rglob("*"):
        if not path.is_file() or path.suffix.lower() not in {".html", ".js", ".css", ".md", ".json", ".txt"}:
            continue
        if path.name in {"sources.json", "lenses.json", "world.json"}:
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        if path.suffix.lower() == ".json":
            # A schema identifier can be opaque, including the Agent Skills discovery schema URI.
            text = SCHEMA_ID.sub("", text)
        urls.extend(HREF.findall(text))
    clean = []
    seen = set()
    for raw in urls:
        url = raw.strip().rstrip(".,);]`'\"")
        host = url.split("/")[2] if "://" in url else ""
        # The custom domain is not attached until the owner deploys. It is recorded, not failed.
        if url in seen or url.startswith("http://127.") or "localhost" in url or host == "vnciv.orangecloud.vn":
            continue
        # XML namespace URIs in inline SVG are not documents we fetch.
        if url.rstrip("/") in {"http://www.w3.org/2000/svg", "http://www.w3.org/1999/xlink"}:
            continue
        seen.add(url)
        clean.append(url)
    return clean


def allowlist() -> list[str]:
    path = ROOT / "linkcheck_js_allowlist.txt"
    if not path.exists():
        return []
    return [ln.strip() for ln in path.read_text(encoding="utf-8").splitlines() if ln.strip() and not ln.startswith("#")]


def _request(url: str, ua: str | None, jar: bool) -> tuple[object, str]:
    headers = {"Accept": "*/*"}
    if ua:
        headers["User-Agent"] = ua
        headers["Accept-Language"] = "vi,en;q=0.8"
    handlers = [urllib.request.HTTPSHandler(context=ssl.create_default_context())]
    if jar:
        handlers.append(urllib.request.HTTPCookieProcessor(CookieJar()))
    opener = urllib.request.build_opener(*handlers)
    req = urllib.request.Request(url, headers=headers, method="GET")
    req.add_header("Range", "bytes=0-2048")
    try:
        with opener.open(req, timeout=25) as res:
            return res.status, (res.headers.get("Content-Type") or "").split(";")[0]
    except urllib.error.HTTPError as exc:
        return exc.code, ""
    except Exception as exc:
        return "ERR:" + type(exc).__name__, ""


def _ok(status) -> bool:
    return isinstance(status, int) and 200 <= status < 400


def _chrome(url: str) -> tuple[object, str]:
    import shutil
    import subprocess
    binary = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")
    if not binary:
        return "ERR:no-browser", ""
    try:
        proc = subprocess.run(
            [binary, "--headless", "--disable-gpu", "--no-sandbox", "--virtual-time-budget=8000",
             "--timeout=15000", "--dump-dom", url],
            capture_output=True, timeout=20, check=False,
        )
    except subprocess.TimeoutExpired:
        return "ERR:timeout", ""
    text = proc.stdout.decode("utf-8", "replace")
    if proc.returncode == 0 and len(text) > 800 and "challenge-container" not in text:
        return 200, "text/html"
    return "ERR:chrome", ""


def check(url: str, js_hosts: list[str]) -> dict:
    result = {"url": url}
    access_restricted = True
    for name, ua, jar in (("A_plain", None, False), ("B_ua", UA, False), ("C_ua_cookie", UA, True)):
        status, ctype = _request(url, ua, jar)
        access_restricted &= status in ACCESS_RESTRICTIONS
        result[name] = f"{status} {ctype}".strip()
        if _ok(status):
            result["ok"] = True
            result["method"] = name
            return result
    # GitHub can throttle its preview page independently of the pinned source file.
    match = GITHUB_BLOB.fullmatch(url)
    if match and status in (429, 502, 503):
        repo, file = match.groups()
        status, ctype = _request(f"https://raw.githubusercontent.com/{repo}/{file}", UA, False)
        result["E_raw"] = f"{status} {ctype}".strip()
        if _ok(status):
            result["ok"] = True
            result["method"] = "E_raw"
            return result
    if any(host in url for host in js_hosts):
        status, ctype = _chrome(url)
        result["D_browser"] = f"{status} {ctype}".strip()
        if _ok(status):
            result["ok"] = True
            result["method"] = "D_browser"
            return result
    result["ok"] = False
    if url in PROJECT_OWNER_LINKS and access_restricted:
        result["restricted"] = True
    return result


def check_wikipedia(url: str) -> dict:
    # Wikimedia shares request limits across language editions. Identify the checker
    # and pace this group while the other sources are checked in parallel.
    with WIKIPEDIA_LOCK:
        status, ctype = _request(url, WIKIPEDIA_UA, False)
        if status == 429:
            time.sleep(15)
            status, ctype = _request(url, WIKIPEDIA_UA, False)
        time.sleep(3)
    row = {"url": url, "A_wikimedia": f"{status} {ctype}".strip(), "ok": _ok(status)}
    if row["ok"]:
        row["method"] = "A_wikimedia"
    return row


def main() -> int:
    urls = collect()
    hosts = allowlist()
    print(f"{len(urls)} urls", flush=True)
    rows = []
    bad = 0
    restricted = 0
    with ThreadPoolExecutor(max_workers=8) as pool:
        futs = [
            pool.submit(check_wikipedia, url)
            if (urlsplit(url).hostname or "").endswith((".wikipedia.org", ".wikimedia.org"))
            else pool.submit(check, url, hosts)
            for url in urls
        ]
        for fut in as_completed(futs):
            row = fut.result()
            rows.append(row)
            if row["ok"]:
                outcome = "PASS"
            elif row.get("restricted"):
                restricted += 1
                outcome = "WARN"
            else:
                bad += 1
                outcome = "FAIL"
            print(f"{outcome} {row['url']}  {row.get('method', '')}", flush=True)
    rows.sort(key=lambda r: r["url"])
    (ROOT / "linkcheck_report.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    if os.environ.get("GITHUB_ACTIONS") == "true":
        for row in rows:
            if not row["ok"]:
                attempts = ", ".join(value for method, value in row.items() if method[:2] in ("A_", "B_", "C_", "D_", "E_"))
                message = f"{row['url']} ({attempts})".replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
                if row.get("restricted"):
                    print(f"::warning title=Project owner link restricts automated access::{message}", flush=True)
                else:
                    print(f"::error title=Unreachable public link::{message}", flush=True)
    print(f"{len(rows) - bad - restricted} pass, {restricted} restricted, {bad} fail", flush=True)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
