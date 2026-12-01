"""Project sourced WGS84 ring-road segments while preserving the gaps between them."""

from __future__ import annotations

import argparse
import json
import math
import re
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

from pipeline.core.geo import MapProjection
from pipeline.core.hexgrid import HexGrid

DATA = Path(__file__).resolve().parents[1] / "web/data"
PILOT_CITIES = {"uc1999", "uc5239", "uc3874", "uc5294"}
# These route references are dedicated to Ring Road 3 in their respective cities.
SNAPSHOT_ROUTES = {
    "CT37": ("hanoi-ring-3", "uc1999", "Vành đai 3 Hà Nội", "Hà Nội Ring Road 3"),
    "CT40": ("hcmc-ring-3", "uc5239", "Vành đai 3 TP.HCM", "Hồ Chí Minh City Ring Road 3"),
}


def read_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def text_at(doc: dict, key: str) -> str:
    value = doc.get(key)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{key} must be a non-empty string")
    return value.strip()


def link_at(doc: dict, key: str) -> str:
    value = text_at(doc, key)
    url = urlsplit(value)
    if url.scheme != "https" or not url.hostname or url.username or url.password:
        raise ValueError(f"{key} must be a public HTTPS source URL")
    return value


def build_segment(feature: dict, project: MapProjection, width: float, height: float) -> dict:
    if not isinstance(feature, dict) or feature.get("type") != "Feature":
        raise ValueError("expected a GeoJSON Feature")
    props, geom = feature.get("properties"), feature.get("geometry")
    if not isinstance(props, dict) or not isinstance(geom, dict) or geom.get("type") != "LineString":
        raise ValueError("expected properties and one LineString per status segment")
    segment_id, city, status = (text_at(props, k) for k in ("id", "city", "status"))
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", segment_id) or city not in PILOT_CITIES:
        raise ValueError("expected a hyphenated identifier and one of the four pilot city IDs")
    if status not in {"open", "construction"}:
        raise ValueError("status must be open or construction")
    checked = text_at(props, "checked")
    if date.fromisoformat(checked).isoformat() != checked:
        raise ValueError("checked must use YYYY-MM-DD")
    points = geom.get("coordinates")
    if not isinstance(points, list) or len(points) < 2:
        raise ValueError("a segment needs at least two positions")
    xy = []
    for point in points:
        if not isinstance(point, list) or len(point) != 2 or any(type(p) not in (float, int) or not math.isfinite(p) for p in point):
            raise ValueError("expected a finite WGS84 [longitude, latitude] pair")
        lon, lat = point
        if not (-180 <= lon <= 180 and -90 <= lat <= 90):
            raise ValueError("position outside WGS84")
        x, y = project(lon, lat)
        if not (0 <= x <= width and 0 <= y <= height):
            raise ValueError("segment lies outside the map")
        pos = [round(x, 4), round(y, 4)]
        if not xy or pos != xy[-1]:
            xy.append(pos)
    if len(xy) < 2:
        raise ValueError("segment collapses to one position")
    return {
        "id": segment_id, "city": city, "name": {"vi": text_at(props, "vi"), "en": text_at(props, "en")},
        "status": status, "checked": checked, "source": link_at(props, "source"),
        "geometrySource": link_at(props, "geometrySource"), "xy": xy,
    }


def build(document: dict, world: dict) -> dict:
    features = document.get("features")
    if document.get("type") != "FeatureCollection" or not isinstance(features, list):
        raise ValueError("expected a GeoJSON FeatureCollection")
    projection = world["projection"]
    project = MapProjection(projection["min_x"], projection["max_y"], projection["margin"])
    segments = []
    ids = set()
    for index, feature in enumerate(features, start=1):
        try:
            segment = build_segment(feature, project, world["width"], world["height"])
            if segment["id"] in ids:
                raise ValueError(f"duplicate id {segment['id']}")
        except ValueError as exc:
            raise ValueError(f"feature {index}: {exc}") from exc
        ids.add(segment["id"])
        segments.append(segment)
    return {"version": 1, "segments": sorted(segments, key=lambda s: s["id"])}


def from_osm_grid(infrastructure: dict, world: dict, source: str) -> dict:
    source = link_at({"source": source}, "source")
    vintage = infrastructure.get("vintage", {}).get("roads", "")
    dated = re.fullmatch(r"OpenStreetMap extract (\d{4}-\d{2}-\d{2})", vintage)
    if not dated or "open to traffic" not in infrastructure.get("rules", {}).get("roads", ""):
        raise ValueError("expected an archive of roads tagged as open to traffic with an OpenStreetMap extract date")
    checked = date.fromisoformat(dated[1]).isoformat()
    grid = HexGrid(**world["grid"])
    segments = []
    for a, b, road_class, ref in infrastructure["roads"]:
        if road_class != 0 or ref not in SNAPSHOT_ROUTES:
            continue
        route, city, vi, en = SNAPSHOT_ROUTES[ref]
        xy = [[round(v, 4) for v in grid.center(*grid.col_row(cell))] for cell in (a, b)]
        segments.append({
            "id": f"{route}-{a}-{b}", "city": city, "name": {"vi": vi, "en": en},
            "status": "open", "checked": checked, "source": source, "geometrySource": source,
            "approximate": True, "xy": xy,
        })
    return {"version": 1, "segments": segments}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("--osm-grid-source", help="derive open sections from a dated infrastructure.json, cite this archive URL")
    parser.add_argument("--output", type=Path, default=DATA / "ring-roads.json")
    args = parser.parse_args()
    try:
        document, world = read_json(args.input), read_json(DATA / "world.json")
        if args.osm_grid_source:
            result = from_osm_grid(document, world, args.osm_grid_source)
        else:
            result = build(document, world)
        args.output.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    except (OSError, ValueError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
