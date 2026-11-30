import csv
import json
import unittest
from collections import Counter, defaultdict
from hashlib import sha256
from math import dist
from pathlib import Path
from urllib.parse import urlsplit

from pipeline.core.geo import MapProjection, Shape, geojson_rings
from pipeline.core.hexgrid import HexGrid
from pipeline.sources import vn_admin_units
from pipeline.sources.vn_geo_admin import CON_DAO


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "web" / "data"
ASSETS = ROOT / "assets" / "landmarks"


def load(name):
    return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))


def boundary_distance(shape, x, y):
    if shape.contains(x, y):
        return 0
    best = float("inf")
    for ring in shape.rings:
        for a, b in zip(ring, ring[1:] + ring[:1]):
            dx, dy = b[0] - a[0], b[1] - a[1]
            length = dx * dx + dy * dy
            t = min(1, max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / length)) if length else 0
            best = min(best, dist((x, y), (a[0] + t * dx, a[1] + t * dy)))
    return best


class LandmarkTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sites = load("landmarks")["items"]
        world = load("world")
        cls.grid = HexGrid(**world["grid"])
        projection = world["projection"]
        cls.project = MapProjection(projection["min_x"], projection["max_y"], projection["margin"])
        cls.owners = [world["states"][i]["fips"] if i >= 0 else None for i in world["owner"]]
        cls.provinces = {state["fips"] for state in world["states"]}
        cls.cities = {city["id"]: city for city in load("cities")}
        cls.boundaries = defaultdict(list)
        geo = json.loads((ROOT / "tests/fixtures/gb_adm1.geojson").read_text(encoding="utf-8"))
        for feature in geo["features"]:
            name = feature["properties"]["shapeName"].strip()
            former = CON_DAO if vn_admin_units.fold(name) == "condao" else vn_admin_units.former_code(name)
            rings = [[cls.project(*point) for point in ring] for ring in geojson_rings(feature["geometry"])]
            cls.boundaries[vn_admin_units.NEW_OF[former]].append(Shape(rings))

    def test_every_province_has_three_to_ten_places(self):
        counts = Counter(site["province"] for site in self.sites)
        self.assertEqual(set(counts), self.provinces)
        for province, count in counts.items():
            with self.subTest(province=province):
                self.assertTrue(3 <= count <= 10)

    def test_sites_link_to_their_provinces_and_cities(self):
        self.assertEqual(len({site["id"] for site in self.sites}), len(self.sites))
        for site in self.sites:
            with self.subTest(site=site["id"]):
                self.assertRegex(site["id"], r"^[a-z0-9]+(-[a-z0-9]+)*$")
                if site["city"]:
                    self.assertEqual(self.cities[site["city"]]["province"], site["province"])
                self.assertTrue(site["aliases"])
                if site.get("source"):
                    self.assertEqual(urlsplit(site["source"]).scheme, "https")
                x, y = self.project(site["lon"], site["lat"])
                self.assertAlmostEqual(site["x"], x, places=5)
                self.assertAlmostEqual(site["y"], y, places=5)
                cell = self.grid.cell_at(x, y)
                self.assertGreaterEqual(cell, 0)
                if self.owners[cell] != site["province"]:
                    # Bridges, bays, and small islands can sit outside the province's coarse hexes.
                    distance = min(boundary_distance(shape, x, y) for shape in self.boundaries[site["province"]])
                    self.assertLess(distance, 6)

    def test_sprites_have_transparency_and_editable_sources(self):
        with (ASSETS / "atlas.psv").open(encoding="utf-8", newline="") as file:
            recipes = {row["id"]: row["model"] for row in csv.DictReader(file, delimiter="|")}
        renderer = (ROOT / "scripts" / "render_landmark_atlas.py").read_text(encoding="utf-8")
        render_ids = {}
        for site in self.sites:
            with self.subTest(site=site["id"]):
                self.assertTrue(all(0 <= site["art"][key] <= 1 for key in ("anchorX", "anchorY")))
                self.assertGreater(site["art"]["scale"], 0)
                sprite = (ROOT / "web" / "landmarks" / f"{site['id']}.webp").read_bytes()
                self.assertEqual(sprite[:4], b"RIFF")
                self.assertEqual(sprite[8:16], b"WEBPVP8X")
                self.assertTrue(sprite[20] & 0x10)  # VP8X alpha flag
                self.assertEqual(int.from_bytes(sprite[24:27], "little") + 1, 512)
                self.assertEqual(int.from_bytes(sprite[27:30], "little") + 1, 512)
                self.assertLess(len(sprite), 100_000)
                fingerprint = sha256(sprite).digest()
                self.assertIsNone(render_ids.get(fingerprint), "Each landmark needs its own illustration")
                render_ids[fingerprint] = site["id"]
                if site["id"] in recipes:
                    model = recipes[site["id"]].split(":")[0]
                    self.assertIn(f"def build_{model}(", renderer)
                else:
                    self.assertTrue((ASSETS / f"{site['id']}.blend").is_file())
