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

from pipeline.core.geo import MapProjection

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


def build(rail_file):
    world = json.loads((DATA / "world.json").read_text(encoding="utf-8"))
    projection = world["projection"]
    project = MapProjection(projection["min_x"], projection["max_y"], projection["margin"])
    infrastructure = json.loads((DATA / "infrastructure.json").read_text(encoding="utf-8"))
    by_code = {a["iata"]: a for a in infrastructure["airports"]}
    airports = [{
        "id": row["code"], "name": row["name"], "province": row["province"], "art": row["model"],
        "xy": [by_code[row["code"]]["x"], by_code[row["code"]]["y"]], "icao": by_code[row["code"]]["icao"],
    } for row in source_rows("airports")]
    stations = stations_for(project)
    legs = rail_legs(stations, build_graph(rail_file, project))
    result = {"airports": airports, "stations": stations, "legs": legs}
    (DATA / "transport-hubs.json").write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(airports)} airports, {len(stations)} stations, {len(legs)} connected rail segments")
    print("Connected:", ", ".join(f"{leg['from']}/{leg['to']}" for leg in legs))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("rail_file", type=Path, help="Natural Earth ne_10m_railroads.geojson")
    build(parser.parse_args().rail_file)
