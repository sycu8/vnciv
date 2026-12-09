"""Publish VNciv's DNS-AID pointers in its active Cloudflare zone."""

import json
import os
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

HOST = "vnciv.orangecloud.vn"
RECORDS = (f"_index._agents.{HOST}", f"_catalog._agents.{HOST}")
CATALOG = f"https://{HOST}/.well-known/ai-catalog.json"
SVCB = {
    "priority": 1,
    "target": f"{HOST}.",
    "value": f'alpn="h2" port="443" key65400="{CATALOG}" key65409="ai-catalog.json"',
}


def request_json(url, headers, method="GET", payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    with urlopen(Request(url, data, headers, method=method), timeout=20) as response:
        return json.load(response)


def cloudflare(path, method="GET", payload=None):
    headers = {
        "Authorization": "Bearer " + os.environ["CLOUDFLARE_API_TOKEN"],
        "Content-Type": "application/json",
    }
    result = request_json("https://api.cloudflare.com/client/v4" + path, headers, method, payload)
    if not result.get("success"):
        raise RuntimeError("Cloudflare rejected the DNS request.")
    return result["result"]


def zone():
    account = os.environ["CLOUDFLARE_ACCOUNT_ID"]
    for name in (HOST, "orangecloud.vn"):
        query = urlencode({"name": name, "status": "active", "account.id": account})
        records = cloudflare("/zones?" + query)
        exact = [item for item in records if item["name"] == name and item["account"]["id"] == account]
        if len(exact) == 1:
            return exact[0]
    raise RuntimeError("Cloudflare credentials cannot see the active VNciv DNS zone.")


def already_present(record):
    data = record.get("data", {})
    return (data.get("priority") == SVCB["priority"] and
            data.get("target", "").rstrip(".") == HOST and CATALOG in data.get("value", "") and
            "alpn=" in data.get("value", "") and "h2" in data.get("value", ""))


def publish(zone_id):
    path = f"/zones/{zone_id}/dns_records"
    missing = []
    for name in RECORDS:
        existing = [item for item in cloudflare(path + "?" + urlencode({"name": name}))
                    if item["name"].rstrip(".") == name]
        pointers = [item for item in existing if item["type"] == "SVCB"]
        if any(item["type"] == "CNAME" for item in existing) or any(not already_present(item) for item in pointers):
            raise RuntimeError(f"{name} already has a conflicting record. Existing DNS entries were preserved.")
        if not pointers:
            missing.append(name)
    for name in missing:
        cloudflare(path, "POST", {"name": name, "type": "SVCB", "ttl": 300, "data": SVCB})
    print("Cloudflare has both VNciv DNS-AID SVCB pointers.", flush=True)


def verify_public():
    unsigned = []
    for attempt in range(5):
        unsigned.clear()
        missing = []
        for name in RECORDS:
            query = urlencode({"name": name, "type": "64", "do": "true"})
            response = request_json("https://cloudflare-dns.com/dns-query?" + query, {"Accept": "application/dns-json"})
            if not any(row["type"] == 64 and HOST in row["data"] for row in response.get("Answer", [])):
                missing.append(name)
            elif not response.get("AD"):
                unsigned.append(name)
        if not missing:
            break
        if attempt < 4:
            time.sleep(15)
    if missing:
        raise RuntimeError("Public SVCB resolution is still missing for " + ", ".join(missing))
    if unsigned:
        raise RuntimeError("Public SVCB records resolve, but DNSSEC validation did not return AD for " + ", ".join(unsigned))
    print("Public DNS-AID pointers resolve and validate with DNSSEC.", flush=True)


def main():
    try:
        owner = zone()
        print(f"Active DNS zone: {owner['name']}", flush=True)
        publish(owner["id"])
        verify_public()
    except HTTPError as error:
        sys.exit(f"DNS publication or verification returned HTTP {error.code}.")
    except (KeyError, URLError, RuntimeError, ValueError) as error:
        sys.exit(str(error))


if __name__ == "__main__":
    main()
