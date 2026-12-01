"""Validate a normalized domestic schedule export and publish it atomically."""

from __future__ import annotations

import argparse
import json
import os
import re
import tempfile
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

DATA = Path(__file__).resolve().parents[1] / "web/data"
AIRLINES = {"VN", "VJ", "VU"}
MAX_MINUTE = 4320


def iso_date(value):
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        raise ValueError("expected an ISO date (YYYY-MM-DD)")
    return date.fromisoformat(value)


def minute(value):
    if type(value) is not int or not 0 <= value <= MAX_MINUTE:
        raise ValueError("time must be an integer minute within three service days")
    return value


def validity(row):
    first, last = iso_date(row.get("fromDate")), iso_date(row.get("toDate"))
    if first > last:
        raise ValueError("fromDate is after toDate")
    raw = row.get("source")
    source = urlsplit(raw) if raw else None
    if not source or source.scheme != "https" or not source.hostname or source.username or source.password:
        raise ValueError("source must be a public HTTPS URL")
    days = row.get("days", range(7))
    if not isinstance(days, (list, range)) or not days or any(type(day) is not int or not 0 <= day <= 6 for day in days):
        raise ValueError("days must be a nonempty list of weekdays 0 through 6")
    return first, last, set(days)


def validate(feed, hubs):
    as_of = iso_date(feed.get("asOf"))
    airlines = feed.get("carriers", {})
    if not isinstance(airlines, dict) or any(not re.fullmatch(r"[A-Z0-9]{2}", code) or not isinstance(name, str)
                                            or not name.strip() for code, name in airlines.items()):
        raise ValueError("carriers must map a two-character code to an airline name")
    carrier_codes = AIRLINES | set(airlines)
    airports = {hub["id"] for hub in hubs["airports"] if hub["status"] == "scheduled"}
    stations = {hub["id"] for hub in hubs["stations"]}
    seen = {}
    for kind in ("air", "rail"):
        if not isinstance(feed.get(kind), list):
            raise ValueError(f"{kind} must be a list")
        for index, row in enumerate(feed[kind], 1):
            try:
                first, last, days = validity(row)
                if as_of > last:
                    raise ValueError("record already expired on the collection date")
                if kind == "air":
                    carrier, number = row["carrier"], row["flight"]
                    if carrier not in carrier_codes or not re.fullmatch(re.escape(carrier) + r"\s?\d{1,5}[A-Z]?", number):
                        raise ValueError("invalid carrier or flight number")
                    if row["from"] == row["to"] or any(row[key] not in airports for key in ("from", "to")):
                        raise ValueError("route must connect two known scheduled domestic airports")
                    for endpoint in ("fromTerminal", "toTerminal"):
                        if endpoint in row and not (isinstance(row[endpoint], str)
                                                   and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 .-]{0,11}", row[endpoint])):
                            raise ValueError(f"invalid terminal code for {endpoint}")
                    if not 0 <= minute(row["departure"]) < 1440 or minute(row["arrival"]) <= row["departure"]:
                        raise ValueError("arrival must follow the departure on the service day")
                    key = (carrier, number.replace(" ", ""), row["from"], row["to"])
                else:
                    if not isinstance(row["id"], str) or not re.fullmatch(r"[A-Z0-9][A-Z0-9.-]{0,19}", row["id"]):
                        raise ValueError("invalid train number")
                    stops = row["stops"]
                    if len(stops) < 2 or any(stop["station"] not in stations for stop in stops):
                        raise ValueError("itinerary requires at least two known stations")
                    previous = -1
                    for stop in stops:
                        arrives, leaves = minute(stop["arrival"]), minute(stop["departure"])
                        if arrives < previous or arrives > leaves:
                            raise ValueError("stop times must be ordered, adding 1440 across midnight")
                        previous = leaves
                    if minute(stops[0]["departure"]) >= 1440:
                        raise ValueError("first departure must be on the service day")
                    key = ("rail", row["id"])
                matches = seen.setdefault(key, [])
                if any(first <= end and start <= last and days & weekdays for start, end, weekdays in matches):
                    raise ValueError("duplicate service with overlapping validity")
                matches.append((first, last, days))
            except (KeyError, TypeError, ValueError) as exc:
                raise ValueError(f"{kind} row {index}: {exc}") from exc
    return feed


def replace_published(feed, path):
    dataset = json.loads(path.read_text(encoding="utf-8"))
    dataset["published"] = feed
    temp = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as file:
            temp = Path(file.name)
            file.write(json.dumps(dataset, ensure_ascii=False, separators=(",", ":")) + "\n")
        os.replace(temp, path)
    finally:
        if temp is not None:
            temp.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("feed", type=Path)
    parser.add_argument("--validate-only", action="store_true")
    args = parser.parse_args()
    feed = json.loads(args.feed.read_text(encoding="utf-8"))
    hubs = json.loads((DATA / "transport-hubs.json").read_text(encoding="utf-8"))
    try:
        validate(feed, hubs)
    except ValueError as error:
        parser.exit(2, f"{error}\n")
    if not args.validate_only:
        replace_published(feed, DATA / "transport-schedules.json")
    print(f"{len(feed['air'])} flight rows and {len(feed['rail'])} train rows validated.")


if __name__ == "__main__":
    main()
