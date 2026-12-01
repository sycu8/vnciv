"""Extract direct domestic route records from the June 2014 OpenFlights archive."""

import argparse
import csv
import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "web/data"
REVISION = "ca55d419b8897f9e12891a9cc0ab4bc45c8b7346"
SOURCE = f"https://github.com/jpatokal/openflights/blob/{REVISION}"
ROUTES = f"https://raw.githubusercontent.com/jpatokal/openflights/{REVISION}/data/routes.dat"
CARRIERS = {"VN": "Vietnam Airlines", "VJ": "Vietjet", "BL": "Jetstar Pacific"}


def extract(path, airports):
    routes = set()
    with path.open(encoding="utf-8", newline="") as file:
        for airline, _, origin, _, destination, _, codeshare, stops, _ in csv.reader(file):
            if (airline in CARRIERS and origin in airports and destination in airports
                    and origin != destination and codeshare != "Y" and stops == "0"):
                routes.add((airline, origin, destination))
    return [{"carrier": airline, "from": origin, "to": destination} for airline, origin, destination in sorted(routes)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("routes", type=Path, help=f"data/routes.dat at commit {REVISION}")
    args = parser.parse_args()
    hubs = json.loads((DATA / "transport-hubs.json").read_text(encoding="utf-8"))
    routes = extract(args.routes, {hub["iata"] for hub in hubs["airports"] if hub["iata"]})
    snapshot = {"through": "2014-06", "source": ROUTES, "license": f"{SOURCE}/data/LICENSE",
                "carriers": CARRIERS, "air": routes}
    (DATA / "transport-air-history.json").write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(routes)} historical directional routes")


if __name__ == "__main__":
    main()
