"""Parser tests for the MVP: 34 provinces, national totals, and the published sample values."""

import csv
import json
import re
import unittest
from pathlib import Path

from pipeline.mvp_lenses import ADDITIVE, province_values
from pipeline.sources import vn_admin_units as U
from pipeline.sources import vn_nso_yearbook
from pipeline.sources.yearbook_text import last, load, to_float
from pipeline.sources._xlsx import read_xlsx
from scripts.build_national_indicators import build as build_national_indicators

ROOT = Path(__file__).resolve().parent.parent
FIX = ROOT / "tests" / "fixtures"
TABLES = sorted({spec[4] for spec in __import__("pipeline.mvp_lenses", fromlist=["SPECS"]).SPECS} | {6} | set(ADDITIVE))


class YearbookTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tables = load(FIX / "nso" / "NG2025.txt", TABLES)
        cls.values = province_values(cls.tables)

    def test_every_table_has_34_provinces(self):
        for num, table in self.tables.items():
            self.assertEqual(set(table["provinces"]), set(U.PROVINCE_NAME), f"table {num}")

    def test_samples_match_lens_sources(self):
        want = {}
        with (FIX / "lens_sources.csv").open(encoding="utf-8") as fh:
            for row in csv.DictReader(fh):
                if row["lens_id"] in self.values:
                    want[row["lens_id"]] = (float(row["mau_Ha_Noi"]), float(row["mau_TP_HCM"]), float(row["mau_Lai_Chau"]))
        self.assertEqual(len(want), 25)
        for lid, (hn, hcm, lc) in want.items():
            got = (self.values[lid]["01"], self.values[lid]["79"], self.values[lid]["12"])
            for g, e in zip(got, (hn, hcm, lc)):
                self.assertAlmostEqual(g, e, delta=0.051, msg=lid)

    def test_additive_totals_match_the_national_row(self):
        for num, col in ADDITIVE.items():
            total = sum(last(row, col) or 0 for row in self.tables[num]["provinces"].values())
            national = last(self.tables[num]["national"], col)
            self.assertIsNotNone(national, num)
            # Rounding: each province is already rounded, so the sum may drift by about half a unit per province.
            self.assertAlmostEqual(total, national, delta=max(1.0, abs(national) * 0.001), msg=num)

    def test_country_profile_matches_yearbook_national_rows(self):
        fixture = (FIX / "nso" / "NG2025.txt").read_text(encoding="utf-8")
        expected = build_national_indicators(fixture)
        published = json.loads((ROOT / "web/data/national-indicators.json").read_text(encoding="utf-8"))
        self.assertEqual(published, expected)
        self.assertEqual(len(published["indicators"]), 24)
        self.assertNotIn("net_migration", published["indicators"])
        self.assertEqual(published["indicators"]["health_insurance"], 95.2)
        self.assertEqual(published["indicators"]["tfr"], 1.93)
        self.assertEqual(published["gdp"]["total"], 12_847_571_000_000_000)
        self.assertEqual(sum(sector["value"] for sector in published["gdp"]["sectors"]), published["gdp"]["total"])

    def test_shipped_crop_report_matches_production_tables(self):
        pages = (FIX / "nso" / "NG2025.txt").read_text(encoding="utf-8").split("\f")
        annual = next(p for p in pages if re.search(r"^190 +Production of main annual crops$", p, re.M))
        prelim = re.search(r"^Sơ bộ - Prel\. 2025 +(.+)$", annual, re.M)
        labels = ("Rice", "Maize", "Sugar cane", "Cassava")
        values = prelim.group(1).split()
        self.assertEqual(len(values), 6)
        expected = dict(zip(labels, map(to_float, values[:4]), strict=True))

        perennial = next(p for p in pages if re.search(r"^221 +Production of main perennial crops$", p, re.M))
        production = perennial.split("Index (Previous year = 100)")[0]
        for label, row in {
            "Coffee (beans)": "Cà phê (Nhân) - Coffee (Seed)",
            "Pepper": "Hồ tiêu - Pepper",
            "Cashew nuts": "Điều - Cashew",
            "Rubber (dry latex)": "Cao su (Mủ khô) - Rubber (Dry latex)",
            "Tea (fresh buds)": "Chè (Búp tươi) - Tea (Fresh bud)",
            "Bananas": "Chuối - Banana",
        }.items():
            values = re.search(r"^ +" + re.escape(row) + r" +(.+)$", production, re.M)
            expected[label] = to_float(values.group(1).split()[-1])

        report = json.loads((ROOT / "web" / "data" / "crops.json").read_text(encoding="utf-8"))
        self.assertEqual(len(report["items"]), 10)
        self.assertEqual({item["label"]: item["value"] for item in report["items"]}, expected)
        self.assertEqual(report["year"], 2025)
        self.assertTrue(report["preliminary"])
        self.assertEqual(report["unit"], "thousand tonnes")
        self.assertEqual(report["source"]["url"], vn_nso_yearbook.URL)
        self.assertEqual(expected["Rice"], last(self.tables[79]["national"], -1))

    def test_shipped_province_crops_match_the_appendix(self):
        numbers = {"Rice": 79, "Maize": 91, "Sugar cane": 97, "Cassava": 95, "Tea (fresh buds)": 100}
        appendix = load(FIX / "nso" / "NG2025.txt", list(numbers.values()))
        report = json.loads((ROOT / "web" / "data" / "crops.json").read_text(encoding="utf-8"))
        for item in report["items"]:
            table_no = numbers.get(item["label"])
            self.assertEqual(item.get("provinceTable"), table_no)
            if table_no is None:
                self.assertNotIn("provinces", item)
                continue
            table = appendix[table_no]
            column = table["years"].index(str(report["year"]))
            expected = {code: values[column] for code, values in table["provinces"].items()}
            self.assertEqual(item["provinces"], expected, item["label"])
            self.assertEqual(table["national"][column], item["value"], item["label"])
        self.assertEqual(
            {num: len(table["provinces"]) for num, table in appendix.items()},
            {79: 34, 91: 34, 95: 27, 97: 34, 100: 9},
        )


class PciTest(unittest.TestCase):
    def test_samples_and_no_total_score(self):
        rows = read_xlsx(FIX / "pci" / "PCI-2025.xlsx", "PCI")
        self.assertNotIn("PCI", " ".join(str(c) for c in rows[0][1:11]))
        by = {}
        for r in rows[1:]:
            if r and isinstance(r[0], str) and U.province_code(r[0]):
                by[U.province_code(r[0])] = r
        self.assertEqual(len(by), 34)
        self.assertAlmostEqual(by["01"][1], 6.96, delta=0.02)
        self.assertAlmostEqual(by["79"][1], 7.29, delta=0.02)
        self.assertAlmostEqual(by["12"][1], 6.93, delta=0.02)
        self.assertEqual(U.fold(str(by["01"][10])), U.fold("Trung bình"))
        self.assertEqual(U.fold(str(by["79"][10])), U.fold("Khá"))


class ProvinceMapTest(unittest.TestCase):
    def test_csv_and_current_names(self):
        rows = list(csv.DictReader((FIX / "province_map_63_34.csv").open(encoding="utf-8")))
        self.assertEqual(len(rows), 63)
        current = {}
        for r in rows:
            current[r["ma_tinh_moi"]] = r["ten_hien_hanh_nso"]
        self.assertEqual(len(current), 34)
        self.assertEqual(current["75"], "Thành phố Đồng Nai")
        self.assertEqual(current["22"], "Thành phố Quảng Ninh")
        self.assertEqual(current["24"], "Thành phố Bắc Ninh")
        self.assertEqual(sum(1 for n in current.values() if n.startswith("Thành phố")), 9)

    def test_geoboundaries_feature_count(self):
        doc = json.loads((FIX / "gb_adm1.geojson").read_text(encoding="utf-8"))
        self.assertEqual(len(doc["features"]), 64)

    def test_shipped_map_keeps_the_archipelagos(self):
        world = json.loads((ROOT / "web" / "data" / "world.json").read_text(encoding="utf-8"))
        by = {a["id"]: world["states"][a["state"]]["fips"] for a in world["archipelagos"]}
        self.assertEqual(by["hoang_sa"], "48")
        self.assertEqual(by["truong_sa"], "56")
        self.assertEqual(len(world["states"]), 34)
        cities = {s["fips"] for s in world["states"] if s["type"] == "city"}
        self.assertTrue({"22", "24", "75", "01", "79"} <= cities)


class ShippedLensTest(unittest.TestCase):
    def test_shipped_values_match_the_parser(self):
        lenses = json.loads((ROOT / "web" / "data" / "lenses.json").read_text(encoding="utf-8"))
        world = json.loads((ROOT / "web" / "data" / "world.json").read_text(encoding="utf-8"))
        by_id = {l["id"]: l for l in lenses["lenses"]}
        self.assertFalse(any(l.get("level") == "former" for l in lenses["lenses"]))
        owner, states, cells = world["owner"], world["states"], lenses["cells"]

        def at(lid, fips):
            lens = by_id[lid]
            for c in cells:
                if owner[c] >= 0 and states[owner[c]]["fips"] == fips:
                    return lens["values"][cells.index(c)]
            raise AssertionError(fips)

        for lid, per in self.values.items() if False else province_values(load(FIX / "nso" / "NG2025.txt", TABLES)).items():
            for fips in ("01", "79", "12"):
                self.assertAlmostEqual(at(lid, fips), per[fips], delta=0.051, msg=f"{lid} {fips}")


if __name__ == "__main__":
    unittest.main()
