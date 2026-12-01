import unittest

from pipeline.core.geo import MapProjection
from scripts.build_ring_roads import DATA, build, from_osm_grid, read_json


class RingRoadImportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.world = read_json(DATA / "world.json")

    def section(self, status, coordinates):
        return {
            "type": "Feature",
            "properties": {
                "id": f"sample-{status}", "city": "uc1999", "vi": "Đoạn mẫu", "en": "Sample section",
                "status": status, "checked": "2026-12-01", "source": "https://example.com/status",
                "geometrySource": "https://example.com/geometry",
            },
            "geometry": {"type": "LineString", "coordinates": coordinates},
        }

    def test_preserves_the_gap_between_different_statuses(self):
        opened = self.section("open", [[105.7, 21.0], [105.7, 21.0], [105.8, 21.0]])
        building = self.section("construction", [[105.9, 21.0], [106, 21.0]])
        result = build({"type": "FeatureCollection", "features": [opened, building]}, self.world)
        self.assertEqual(result["version"], 1)
        self.assertEqual(len(result["segments"]), 2)
        projection = self.world["projection"]
        project = MapProjection(projection["min_x"], projection["max_y"], projection["margin"])
        for segment, feature in zip(result["segments"], [building, opened]):
            points = [[round(v, 4) for v in project(*p)] for p in feature["geometry"]["coordinates"][-2:]]
            self.assertEqual(segment["xy"], points)
            self.assertEqual(segment["status"], feature["properties"]["status"])

    def test_rejects_an_unsourced_or_duplicate_section(self):
        feature = self.section("open", [[105.7, 21.0], [105.8, 21.0]])
        with self.assertRaisesRegex(ValueError, "duplicate id"):
            build({"type": "FeatureCollection", "features": [feature, feature]}, self.world)
        del feature["properties"]["geometrySource"]
        with self.assertRaisesRegex(ValueError, "geometrySource"):
            build({"type": "FeatureCollection", "features": [feature]}, self.world)

    def test_grid_catalog_only_carries_explicit_ring_road_links(self):
        archived = read_json(DATA / "infrastructure.json")
        derived = from_osm_grid(archived, self.world, "https://example.com/archived")
        links = [(a, b) for a, b, cls, ref in archived["roads"] if cls == 0 and ref in {"CT37", "CT40"}]
        self.assertGreater(len(links), 0)
        self.assertEqual(len(derived["segments"]), len(links))
        for segment, (a, b) in zip(derived["segments"], links):
            self.assertTrue(segment["id"].endswith(f"-{a}-{b}"))
            self.assertEqual((segment["status"], segment["approximate"], len(segment["xy"])), ("open", True, 2))
