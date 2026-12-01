"""Build transport hubs and a simplified passenger rail geometry from a Natural Earth extract."""

from __future__ import annotations

import argparse
import csv
import heapq
import json
import math
from collections import defaultdict
from itertools import pairwise
from pathlib import Path
from sys import path

ROOT = Path(__file__).resolve().parents[1]
path.insert(0, str(ROOT))

from pipeline.core.geo import MapProjection, Shape, geojson_rings
from pipeline.sources import vn_admin_units
from pipeline.sources.vn_geo_admin import CON_DAO
from scripts.prepare_transport_catalog import AIR_SOURCE, STATIONS_SOURCE

DATA = ROOT / "web" / "data"
ASSETS = ROOT / "assets" / "transport"


def source_rows(name):
    with (ASSETS / f"{name}.psv").open(encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file, delimiter="|"))


def stations_for(project):
    stations = []
    for row in source_rows("stations"):
        x, y = project(float(row["lon"]), float(row["lat"]))
        stations.append({"id": row["id"], "name": row["name"], "province": row["province"],
                         "art": row["model"], "xy": [round(x, 4), round(y, 4)]})
    return stations


def build_graph(rail_file, project):
    network = defaultdict(dict)
    for feature in json.loads(rail_file.read_text(encoding="utf-8"))["features"]:
        geometry = feature["geometry"]
        lines = geometry["coordinates"]
        if geometry["type"] == "LineString":
            lines = [lines]
        for line in lines:
            for a, b in pairwise(line):
                if all(101.8 < p[0] < 110 and 8 < p[1] < 23.6 for p in (a, b)):
                    u, v = (tuple(round(n, 4) for n in project(*p[:2])) for p in (a, b))
                    if u != v:
                        network[u][v] = network[v][u] = math.dist(u, v)
    return network


def shortest_path(graph, start, end):
    distances, predecessors = {start: 0.0}, {}
    heap = [(0.0, start)]
    while heap:
        distance, stop = heapq.heappop(heap)
        if stop == end:
            route = [end]
            while route[-1] != start:
                route.append(predecessors[route[-1]])
            return list(reversed(route))
        if distance != distances[stop]:
            continue
        for next_stop, length in graph[stop].items():
            cost = distance + length
            if cost < distances.get(next_stop, float("inf")):
                distances[next_stop] = cost
                predecessors[next_stop] = stop
                heapq.heappush(heap, (cost, next_stop))
    return []


def rail_legs(stations, graph):
    matches = {}
    for station in stations:
        point = min(graph, key=lambda node: math.dist(node, station["xy"]))
        if math.dist(point, station["xy"]) <= 4:
            matches[station["id"]] = point
            station["xy"] = point
    legs = []
    for a, b in pairwise(stations):
        start, end = matches.get(a["id"]), matches.get(b["id"])
        if start is None or end is None:
            continue
        route = shortest_path(graph, start, end)
        # Reject accidental joins via unrelated branches.
        length = sum(math.dist(u, v) for u, v in pairwise(route))
        if len(route) > 1 and length <= 2.5 * math.dist(start, end):
            legs.append({"from": a["id"], "to": b["id"], "points": route})
    return legs


def province_boundaries(project):
    grouped = defaultdict(list)
    data = json.loads((ROOT / "tests/fixtures/gb_adm1.geojson").read_text(encoding="utf-8"))
    for feature in data["features"]:
        name = feature["properties"]["shapeName"].strip()
        old = CON_DAO if vn_admin_units.fold(name) == "condao" else vn_admin_units.former_code(name)
        grouped[vn_admin_units.NEW_OF[old]].extend(
            [project(*point) for point in ring] for ring in geojson_rings(feature["geometry"])
        )
    return [(code, Shape(rings)) for code, rings in grouped.items()]


def split_leg(points, rows):
    distance = [0]
    for a, b in pairwise(points):
        distance.append(distance[-1] + math.dist(a, b))
    lo, hi = (int(rows[index]["meters"]) for index in (0, -1))
    ends = []
    for row in rows:
        target = distance[-1] * (int(row["meters"]) - lo) / (hi - lo)
        for i in range(1, len(points)):
            if distance[i] >= target or i == len(points) - 1:
                start, end = points[i - 1], points[i]
                span = distance[i] - distance[i - 1]
                frac = (target - distance[i - 1]) / span if span else 0
                xy = tuple(round(a + (b - a) * frac, 4) for a, b in zip(start, end))
                ends.append((row, i, xy))
                break
    for (a, i, start), (b, j, end) in pairwise(ends):
        between = list(dict.fromkeys([start, *points[i:j], end]))
        if len(between) > 1:
            yield {"from": a["id"], "to": b["id"], "points": between}


def expand_stations(anchors, base_legs, boundaries):
    catalog = source_rows("north-south")
    order = {row["id"]: i for i, row in enumerate(catalog)}
    by_id = {row["id"]: {**row, "meters": int(row["meters"]), "art": "station-local", "province": None,
                        "xy": None, "location": "unmapped"} for row in catalog}
    for station in anchors:
        by_id[station["id"]].update(station, location="anchor")
    legs = []
    for base in base_legs:
        start, end = order[base["from"]], order[base["to"]]
        for leg in split_leg(base["points"], catalog[start:end + 1]):
            legs.append(leg)
            for name, point in (("from", leg["points"][0]), ("to", leg["points"][-1])):
                station = by_id[leg[name]]
                if station["location"] == "anchor":
                    continue
                province = next((code for code, shape in boundaries if shape.contains(*point)), None)
                station.update(xy=point, province=province, location="estimated")
    return list(by_id.values()), legs


def build(rail_file):
    world = json.loads((DATA / "world.json").read_text(encoding="utf-8"))
    projection = world["projection"]
    project = MapProjection(projection["min_x"], projection["max_y"], projection["margin"])
    airports = [{
        "id": row["code"], "name": row["name"], "province": row["province"], "art": row["model"],
        "xy": [round(value, 4) for value in project(float(row["lon"]), float(row["lat"]))],
        "iata": row["iata"] or None, "ident": row["ident"], "status": row["status"],
    } for row in source_rows("airports")]
    anchors = stations_for(project)
    base_legs = rail_legs(anchors, build_graph(rail_file, project))
    stations, legs = expand_stations(anchors, base_legs, province_boundaries(project))
    schedules = json.loads((DATA / "transport-schedules.json").read_text(encoding="utf-8"))
    stations.extend({"id": ident, "name": name, "xy": None, "province": None, "art": "station-local",
                     "location": "unmapped"} for ident, name in schedules["archive"]["stations"].items())
    result = {"airports": airports, "stations": stations, "legs": legs,
              "sources": {"airports": AIR_SOURCE, "stations": STATIONS_SOURCE}}
    (DATA / "transport-hubs.json").write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(airports)} airports, {len(stations)} stations, {sum(s['xy'] is not None for s in stations)} on the map, {len(legs)} connected rail segments")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("rail_file", type=Path, help="Natural Earth ne_10m_railroads.geojson")
    build(parser.parse_args().rail_file)
