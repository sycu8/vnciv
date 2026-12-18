import { startYears } from "../annual.mjs";
// Build the public VNciv release outside the static asset directory.
import { buildHistory } from "./history.mjs";
import { buildGameMap } from "./game-map.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";

const read = async (path) => JSON.parse(await readFile(new URL("../web/" + path, import.meta.url)));
const [states, counties, nation, national, catalog, vi] = await Promise.all([
  read("data/states.json"), read("data/counties.json"), read("data/nation.json"),
  read("data/national-indicators.json"), read("data/landmarks.json"), read("i18n/vi.json"),
]);

const [world, infrastructure, resources, hubs, flights] = await Promise.all([
  read("data/world.json"), read("data/infrastructure.json"), read("data/resources.json"),
  read("data/transport-hubs.json"), read("data/transport-air-history.json"),
]);
const game = buildGameMap(world, infrastructure, resources, hubs, flights);
assert.match(flights.through, /^\d{4}-\d{2}$/);

// Only explicitly selected scalar values may enter the release.
function numbers(record, keys) {
  return Object.fromEntries(keys.map((key) => {
    const value = record[key];
    assert.ok(value === null || Number.isFinite(value), `Invalid metric: ${key}`);
    return [key, value];
  }));
}

function text(value) {
  assert.ok(typeof value === "string" && value.trim());
  return value;
}

function bilingual(value) {
  return { vi: text(vi[value]), en: text(value) };
}

function stats(record) {
  const years = Object.keys(record.pop_series).filter((year) => /^\d{4}$/.test(year));
  assert.equal(typeof record.gdp_estimated, "boolean");
  return {
    ...numbers(record, [
      "population", "area_km2", "density", "urban", "growth", "gdp", "gdp_year",
      "gdp_per_capita", "grdp_growth", "unemployment", "income", "poverty", "hdi",
      "life_expectancy", "fdi_musd", "enterprises_per_1000",
    ]),
    gdp_estimated: record.gdp_estimated,
    pop_series: numbers(record.pop_series, years),
    growth_years: years.map(Number).filter((year) => record.growth_years.includes(year)),
    yields: numbers(record.yields, ["food", "gold"]),
  };
}

const oldCode = counties.columns.indexOf("geoid");
const oldName = counties.columns.indexOf("name");
const formerNames = new Map(counties.rows.map((row) => [row[oldCode], row[oldName]]));
const provinces = states.map((state) => {
  assert.ok(game.has(state.fips));
  assert.match(state.fips, /^\d{2}$/);
  assert.ok(["province", "city"].includes(state.type));
  return {
    code: state.fips, abbreviation: text(state.abbr), name: text(state.name), type: state.type,
    game: game.get(state.fips),
    formerProvinces: state.former.map((code) => ({ code, name: text(formerNames.get(code)) })),
    profile: {
      ...stats(state),
      capitals: state.capitals.map(({ name, role }) => ({ name: text(name), role: text(role) })),
      land: numbers(state.land, ["forest", "crop", "pasture", "grass", "shrub", "wetland", "developed"]),
      ranks: numbers(state.ranks, ["population", "gold", "gdp_per_capita", "growth", "food"]),
    },
    landmarks: catalog.items.filter((item) => item.province === state.fips).map((item) => ({
      id: text(item.id), category: text(item.category), name: bilingual(item.name),
      description: bilingual(item.description), latitude: item.lat, longitude: item.lon,
    })),
  };
});
assert.equal(provinces.length, 34);
assert.equal(new Set(provinces.map((p) => p.code)).size, 34);
const former = provinces.flatMap((p) => p.formerProvinces);
assert.equal(former.length, 63);
assert.equal(new Set(former.map((p) => p.code)).size, 63);
const places = provinces.flatMap((p) => p.landmarks);
assert.equal(places.length, catalog.items.length);
assert.equal(new Set(places.map((p) => p.id)).size, places.length);
for (const place of places) {
  assert.ok(Number.isFinite(place.latitude) && Math.abs(place.latitude) <= 90);
  assert.ok(Number.isFinite(place.longitude) && Math.abs(place.longitude) <= 180);
}

const [energy, timelapse] = await Promise.all([read("data/energy.json"), read("data/timelapse.json")]);
const annual = JSON.parse(await readFile(new URL("../atlas/annual.json", import.meta.url)));
assert.deepEqual(Object.keys(annual.regions).sort(), ["VN", ...provinces.map((p) => p.code)].sort());
for (const [code, record] of Object.entries(annual.regions)) {
  assert.equal(Object.keys(record).length, code === "VN" ? 16 : 13);
  for (const [field, values] of Object.entries(record)) {
    assert.ok(Object.hasOwn(startYears, field) && Array.isArray(values));
    assert.equal(values.length, (field === "housingCompletedM2" ? 2025 : 2026) - startYears[field]);
    assert.ok(values.every((v) => v === null || Number.isFinite(v)));
  }
  if (code !== "VN") {
    const p = provinces.find((p) => p.code === code);
    for (const [year, n] of Object.entries(p.profile.pop_series)) assert.equal(record.population[year - 2006], n);
  }
}
for (const row of Object.values(annual.preTransfer)) {
  assert.deepEqual(Object.keys(row).sort(), ["01", "17", "25", "26", "28"]);
  for (const record of Object.values(row)) {
    assert.ok(Object.entries(record).every(([key, value]) => startYears[key] === 2006 && Number.isFinite(value)));
  }
}
const release = {
  annual,
  history: buildHistory(provinces, world, energy, timelapse.nightlights),
  gameMetadata: {
    adjacency: "shared-hex-edge",
    terrainUnit: "hexes",
    powerCoverage: "mapped-sites",
    transportCoverage: "mapped-connections",
    flightsThrough: flights.through,
  },
  populationYear: numbers(nation.years, ["population"]).population,
  provinces,
  national: {
    name: "Việt Nam", year: numbers(national, ["year"]).year,
    populationDate: text(nation.population_date), totals: stats(nation.nation),
    indicators: numbers(national.indicators, [
      "pop_density", "urban_share", "pop_growth", "tfr", "life_exp", "grdp_pc", "income_pc", "poverty",
      "hdi", "unemployment", "trained_labour", "labour_productivity", "fdi_capital", "firms_per_1000",
      "rice", "fishery", "forest_cover", "pupils_per_teacher", "doctors_per_10k", "health_insurance",
      "clean_water", "heritage", "tour_revenue", "internet",
    ]),
    gdp: {
      ...numbers(national.gdp, ["total"]),
      sectors: national.gdp.sectors.map((sector) => ({ id: text(sector.id), ...numbers(sector, ["value", "share"]) })),
    },
  },
};
const payload = JSON.stringify(release);
assert.doesNotMatch(payload, /https?:|www\.|\/data\/|\.pdf\b|\.tif\b|\.json\b|sha256|capitals_ref/i);
const revision = createHash("sha256").update(payload).digest("hex").slice(0, 16);
const directory = new URL("../dist/", import.meta.url);
await mkdir(directory, { recursive: true });
const temporary = new URL(`atlas-${process.pid}.tmp`, directory);
await writeFile(temporary, JSON.stringify({ revision, ...release }));
await rename(temporary, new URL("atlas.json", directory));
console.log(`VNciv ${revision}: ${provinces.length} provinces, ${places.length} landmarks`);
