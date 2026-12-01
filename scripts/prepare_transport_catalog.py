"""Normalize the pinned OurAirports, VNrails and VietnamRailwayData snapshots.

Input files are downloaded separately. Nothing from the source repositories is executed.
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets" / "transport"
SCHEDULES = ROOT / "web/data/transport-schedules.json"

AIR_SOURCE = "https://github.com/davidmegginson/ourairports-data/tree/a72143c0bce3040286c5fef33d944bb083277d21"
STATIONS_SOURCE = "https://github.com/micti/VR/blob/12da365cc258e4f7406a679bce276592867b2845/public/data/tet_2026_min.json"
ARCHIVE_SOURCE = "https://github.com/elpwc/VietnamRailwayData/tree/343f7d970732a8793694cac54d090655dc4eb43f/VNR/timetables"
ARCHIVE_DATE = "2026-09-22"
ADDITIONAL_AIRPORTS = {
    "VN-0018": ("Long Thành", "75", "airport-longthanh", "construction"),
    "VVNS": ("Nà Sản", "14", "airport-regional", "no-schedule"),
    "VVVT": ("Vũng Tàu", "79", "airport-regional", "no-schedule"),
    "VN-0085": ("Phan Thiết", "68", "airport-regional", "no-schedule"),
}
FOREIGN_STATIONS = {"bactkinhtay", "backinhtay", "bangtuong", "hoanhduong", "namninh",
                    "quelambac", "sungta", "truongsa", "trinhchau"}


def fold(name):
    name = unicodedata.normalize("NFD", name.lower().replace("đ", "d"))
    return re.sub(r"[^a-z0-9]+", "", name)


def read_rows(filename):
    with (ASSETS / filename).open(encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file, delimiter="|"))


def write_rows(filename, rows):
    with (ASSETS / filename).open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, list(rows[0]), delimiter="|", lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def airports(filename):
    installed = {row["code"]: row for row in read_rows("airports.psv")}
    with filename.open(encoding="utf-8", newline="") as file:
        vietnam = [row for row in csv.DictReader(file) if row["iso_country"] == "VN"]
    rows = []
    for row in vietnam:
        code, ident = row["iata_code"], row["ident"]
        if row["scheduled_service"] == "yes" and row["type"] in {"small_airport", "medium_airport", "large_airport"}:
            meta = installed.get(code)
            if not meta:
                raise ValueError(f"Assign a province and illustration to the new passenger airport {code} ({row['name']})")
            name, province, model, status = meta["name"], meta["province"], meta["model"], "scheduled"
        elif ident in ADDITIONAL_AIRPORTS:
            name, province, model, status = ADDITIONAL_AIRPORTS[ident]
        else:
            continue
        rows.append({"code": code or ident, "name": name, "province": province, "model": model,
                     "status": status, "iata": code, "ident": ident,
                     "lat": row["latitude_deg"], "lon": row["longitude_deg"]})
    return sorted(rows, key=lambda row: row["code"])


def trunk_stations(filename):
    source = json.loads(filename.read_text(encoding="utf-8"))
    named = {fold(row["name"]): row["id"] for row in read_rows("stations.psv")}
    old_ids = set(named.values())
    entries = source["routes"]["hn-sg"]["stations"]
    rows = []
    for item in sorted(entries.values(), key=lambda row: row["pos"]):
        name = item["name"].strip()
        identifier = named.get(fold(name), f"vnr-{item['code'].lower()}")
        rows.append({"id": identifier, "code": item["code"], "name": name, "meters": item["km"] * 1000 + item["m"]})
    assert old_ids <= {row["id"] for row in rows}, sorted(old_ids - {row["id"] for row in rows})
    return rows


def archive(folder, stations):
    by_name = defaultdict(list)
    for row in stations:
        by_name[fold(row["name"])].append(row["id"])
    extras, trips = {}, []
    for filename in sorted(folder.glob("*.csv")):
        with filename.open(encoding="utf-8-sig", newline="") as file:
            rows = list(csv.DictReader(file))
        stops, previous = [], -1
        for row in rows:
            name = row["station"].strip()
            key = fold(name)
            times = []
            for field in ("arrive", "depart"):
                hour, minute = map(int, row[field].split(":"))
                planned = hour * 60 + minute
                while planned < previous:
                    planned += 1440
                times.append(planned)
                previous = planned
            if key in FOREIGN_STATIONS:
                continue
            matches = by_name[key]
            identifier = matches[0] if len(matches) == 1 else f"archive-{key}"
            if len(matches) != 1:
                extras[identifier] = name
            stops.append({"station": identifier, "arrival": times[0], "departure": times[1]})
        if len(stops) >= 2:
            # Anchor cross-border records at the local operating day of their first domestic stop.
            offset = stops[0]["arrival"] // 1440 * 1440
            for stop in stops:
                stop["arrival"] -= offset
                stop["departure"] -= offset
            trips.append({"id": filename.stem, "stops": stops})
    return {"date": ARCHIVE_DATE, "source": ARCHIVE_SOURCE, "stations": extras, "rail": trips}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("airports", type=Path)
    parser.add_argument("vnrails", type=Path)
    parser.add_argument("archive", type=Path)
    args = parser.parse_args()
    rows = trunk_stations(args.vnrails)
    air = airports(args.airports)
    stored = archive(args.archive, rows)
    write_rows("airports.psv", air)
    write_rows("north-south.psv", rows)
    previous = json.loads(SCHEDULES.read_text(encoding="utf-8"))
    previous["archive"] = stored
    SCHEDULES.write_text(json.dumps(previous, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(air)} civil airports, {len(rows)} trunk stations, {len(stored['stations'])} additional stops, {len(stored['rail'])} archived trains")
