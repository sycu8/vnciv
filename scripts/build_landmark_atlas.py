"""Project the landmark catalog onto the VNciv grid and add its localized text."""

from __future__ import annotations

import csv
import json
from itertools import chain
from math import hypot
from pathlib import Path
from sys import path

ROOT = Path(__file__).resolve().parents[1]
path.insert(0, str(ROOT))

from pipeline.core.geo import MapProjection

DATA = ROOT / "web/data"
SOURCE = ROOT / "assets/landmarks"
CATEGORIES = {
    "bridge": "Bridge",
    "cave": "Cave",
    "church": "Architecture",
    "civic": "Architecture",
    "dam": "Hydropower",
    "dunes": "Natural landmark",
    "falls": "Waterfall",
    "fields": "Cultivated landscape",
    "gate": "Historic site",
    "gorge": "Natural landmark",
    "karst": "Natural landmark",
    "memorial": "Memorial",
    "pavilion": "Architecture",
    "peak": "Mountain",
    "shore": "Coastal landmark",
    "temple": "Religious site",
    "tower": "Architecture",
    "village": "Cultural site",
    "wetland": "Wetland",
    "woodland": "Natural landmark",
}
VI = {
    "Cave": "Hang động",
    "Coastal landmark": "Địa điểm ven biển",
    "Cultivated landscape": "Cảnh quan canh tác",
    "Cultural site": "Địa điểm văn hóa",
    "Historic site": "Di tích",
    "Hydropower": "Thủy điện",
    "Lighthouse": "Hải đăng",
    "Mountain": "Đỉnh núi",
    "Religious site": "Công trình tôn giáo",
    "View on OpenStreetMap": "Xem vị trí trên OpenStreetMap",
    "Waterfall": "Thác nước",
    "Wetland": "Đất ngập nước",
}


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def category(model):
    kind, variant = model.split(":")
    if kind == "shore":
        if "light" in variant:
            return "Lighthouse"
        if variant == "wind":
            return "Wind farm"
    return CATEGORIES[kind]


def build():
    projection = read_json(DATA / "world.json")["projection"]
    project = MapProjection(projection["min_x"], projection["max_y"], projection["margin"])
    towns = read_json(DATA / "cities.json")
    handcrafted = read_json(SOURCE / "handmade.json")["items"]
    translations = VI.copy()

    with (SOURCE / "atlas.psv").open(encoding="utf-8", newline="") as handle:
        rows = list(csv.DictReader(handle, delimiter="|"))

    entries = []
    for row in rows:
        lat, lon = float(row["lat"]), float(row["lon"])
        x, y = project(lon, lat)
        local = (c for c in towns if c["province"] == row["province"])
        town = min(local, key=lambda c: hypot(c["x"] - x, c["y"] - y))
        city_id = town["id"] if hypot(town["x"] - x, town["y"] - y) <= 12 else None
        translations.update({row["en"]: row["vi"], row["description_en"]: row["description_vi"]})
        site = {
            "id": row["id"],
            "province": row["province"],
            "city": city_id,
            "name": row["en"],
            "category": category(row["model"]),
            "lat": lat,
            "lon": lon,
            "x": round(x, 6),
            "y": round(y, 6),
            "aliases": [row["vi"]],
            "description": row["description_en"],
            "art": {"anchorX": 0.5, "anchorY": 0.65, "scale": 1.0},
        }
        if row["unesco"]:
            site["source"] = f"https://whc.unesco.org/en/list/{row['unesco']}/"
        entries.append(site)

    items = sorted(chain(handcrafted, entries), key=lambda site: site["province"])
    (DATA / "landmarks.json").write_text(json.dumps({"items": items}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for locale in ("vi", "en"):
        filename = ROOT / "web/i18n" / f"{locale}.json"
        catalogue = read_json(filename)
        catalogue.update({key: value if locale == "vi" else key for key, value in translations.items()})
        filename.write_text(json.dumps(catalogue, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    build()
