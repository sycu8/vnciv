import json
import unittest
from pathlib import Path
from urllib.parse import urlsplit

from pipeline.core.geo import MapProjection, Shape
from pipeline.core.hexgrid import HexGrid


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "web" / "data"


def load(name):
    return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))


class LandmarkTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sites = load("landmarks")["items"]
        world = load("world")
        cls.grid = HexGrid(**world["grid"])
        projection = world["projection"]
        cls.project = MapProjection(projection["min_x"], projection["max_y"], projection["margin"])
        cls.owners = [world["states"][i]["fips"] if i >= 0 else None for i in world["owner"]]
        cls.cities = {city["id"]: city for city in load("cities")}
        cls.coast = Shape(list(zip(ring[::2], ring[1::2])) for ring in load("coast")["rings"])

    def test_sites_link_to_their_provinces_and_cities(self):
        self.assertEqual(len({site["id"] for site in self.sites}), len(self.sites))
        for site in self.sites:
            with self.subTest(site=site["id"]):
                self.assertRegex(site["id"], r"^[a-z0-9]+(-[a-z0-9]+)*$")
                self.assertEqual(self.cities[site["city"]]["province"], site["province"])
                self.assertTrue(site["aliases"])
                self.assertEqual(urlsplit(site["source"]).scheme, "https")
                x, y = self.project(site["lon"], site["lat"])
                self.assertAlmostEqual(site["x"], x, places=5)
                self.assertAlmostEqual(site["y"], y, places=5)
                cell = self.grid.cell_at(x, y)
                self.assertGreaterEqual(cell, 0)
                if self.owners[cell] is None:
                    # The detailed coastline resolves some land inside a hex coded as sea.
                    self.assertTrue(self.coast.contains(x, y))
                    self.assertIn(site["province"], [self.owners[i] for i in self.grid.neighbours(cell)])
                else:
                    self.assertEqual(self.owners[cell], site["province"])

    def test_sprites_have_transparency_and_editable_sources(self):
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
                self.assertTrue((ROOT / "assets" / "landmarks" / f"{site['id']}.blend").is_file())
