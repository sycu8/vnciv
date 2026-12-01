import json
import tempfile
import unittest
from pathlib import Path

from scripts.import_transport_schedules import replace_published, validate

DATA = Path(__file__).resolve().parents[1] / "web/data"


class TestTransportPublish(unittest.TestCase):
    def setUp(self):
        self.hubs = json.loads((DATA / "transport-hubs.json").read_text())
        self.flight = {"carrier": "QH", "flight": "QH101", "from": "SGN", "to": "DAD",
                       "departure": 1325, "arrival": 1445, "fromDate": "2026-12-01",
                       "toDate": "2026-12-07", "source": "https://example.org/schedule"}
        self.feed = {"asOf": "2026-12-01", "carriers": {"QH": "Test airline"}, "air": [self.flight], "rail": []}

    def test_verified_input_preserves_demo_and_archive(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder) / "transport-schedules.json"
            output.write_text(json.dumps({"demo": {"air": []}, "archive": {"rail": []}, "published": {"air": []}}))
            replace_published(validate(self.feed, self.hubs), output)
            data = json.loads(output.read_text())
            self.assertEqual(data["published"], self.feed)
            self.assertIn("archive", data)
            self.assertIn("demo", data)

    def test_rejects_unknown_airport_or_airport_without_service(self):
        for airport in ("ZZZ", "LTH"):
            self.flight["to"] = airport
            with self.assertRaisesRegex(ValueError, "scheduled domestic airports"):
                validate(self.feed, self.hubs)

    def test_rejects_missing_provenance_and_duplicate_services(self):
        self.feed["air"].append(dict(self.flight))
        with self.assertRaisesRegex(ValueError, "overlapping validity"):
            validate(self.feed, self.hubs)
        self.flight["source"] = ""
        with self.assertRaisesRegex(ValueError, "public HTTPS URL"):
            validate(self.feed, self.hubs)

    def test_explicit_terminal_codes_are_preserved_and_validated(self):
        self.flight.update(fromTerminal="T3", toTerminal="T1")
        self.assertEqual(validate(self.feed, self.hubs)["air"][0]["fromTerminal"], "T3")
        self.flight["toTerminal"] = "<invalid>"
        with self.assertRaisesRegex(ValueError, "invalid terminal code for toTerminal"):
            validate(self.feed, self.hubs)

    def test_multiday_train_must_have_ordered_clock_minutes(self):
        train = {"id": "TEST1", "source": "https://example.org/train", "fromDate": "2026-12-01", "toDate": "2026-12-07",
                 "stops": [{"station": "hue", "arrival": 1390, "departure": 1410},
                           {"station": "da-nang", "arrival": 40, "departure": 43}]}
        self.feed["rail"].append(train)
        with self.assertRaisesRegex(ValueError, "1440 across midnight"):
            validate(self.feed, self.hubs)
        train["stops"][1].update(arrival=1480, departure=1483)
        self.assertEqual(validate(self.feed, self.hubs), self.feed)
