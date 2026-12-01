"""Build the country-profile figures from the checked-in NSO yearbook text."""

import re

from pipeline.core.paths import ROOT
from pipeline.core.store import write_web
from pipeline.mvp_lenses import SPECS, national_value
from pipeline.sources.vn_nso_yearbook import URL
from pipeline.sources.yearbook_text import parse_tables, to_float

YEAR = 2025
YEARBOOK = ROOT / "tests/fixtures/nso/NG2025.txt"
SECTORS = ("agriculture", "industry", "services", "taxes")


def sector_gdp(text):
    page = next(page for page in text.split("\f") if re.search(r"^76 +phân theo khu vực kinh tế$", page, re.M))
    rows = re.findall(r"^ *Ước tính - Est\. 2025 +(.+)$", page, re.M)
    amounts, shares = ([to_float(token) for token in row.split()] for row in rows)
    total, *sector_values = [round(amount * 1e9) for amount in amounts]
    if sum(sector_values) != total or shares[0] != 100 or abs(sum(shares[1:]) - 100) > .05:
        raise ValueError("GDP rows do not add up to the whole-country figure in table 76")
    return {"table": 76, "total": total, "sectors": [
        {"id": key, "value": value, "share": round(share / 100, 4)}
        for key, value, share in zip(SECTORS, sector_values, shares[1:], strict=True)
    ]}


def build(text):
    tables = parse_tables(text, sorted({spec[4] for spec in SPECS} | {6}))
    population_thousands = national_value(tables, 6, -1)
    if not population_thousands:
        raise ValueError("The population denominator is missing in table PL 6")
    indicators = {}
    for key, _, _, _, table, column, *_ in SPECS:
        value = national_value(tables, table, column)
        if value is None:
            continue
        if key == "urban_share":
            value = value / population_thousands * 100
        elif key == "firms_per_1000":
            value /= population_thousands
        elif key == "doctors_per_10k":
            value = value / population_thousands * 10
        indicators[key] = round(value, 4)
    return {"year": YEAR, "source": URL, "indicators": indicators, "gdp": sector_gdp(text)}


if __name__ == "__main__":
    write_web("national-indicators.json", build(YEARBOOK.read_text(encoding="utf-8")))
