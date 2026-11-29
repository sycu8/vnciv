// Terrain tables. world.json v2 ships its own `tables` (water / relief / cover); these are the fallbacks used
// when a field is missing, and the v1 `terrain` codes, which are translated into the v2 arrays.
import { parseHex } from "./color.js";

// v1 terrain codes (pipeline/build/world.py before v2). Only used to derive water/relief from old files.
export const V1_TERRAIN = [
  { id: 0, name: "Ocean", water: 1 }, { id: 1, name: "Coast", water: 2 }, { id: 2, name: "Lake", water: 3 },
  { id: 3, name: "Lowlands" }, { id: 4, name: "Plains" }, { id: 5, name: "High plains" }, { id: 6, name: "Plateau" },
  { id: 7, name: "Hills", relief: 1 }, { id: 8, name: "Mountains", relief: 2 }, { id: 9, name: "Alpine", relief: 3 },
];

export const DEFAULT_TABLES = {
  water: [
    { id: 0, name: "Land" },
    { id: 1, name: "Open sea", color: "#1d3f63", rule: "Sea deeper than 40 m, away from land." },
    { id: 2, name: "Coastal water", color: "#2b6790", rule: "Sea or lagoon next to land or shallower than 40 m." },
    { id: 3, name: "Lake", color: "#3a80b0", rule: "Mostly lake water, above sea level." },
  ],
  relief: [
    { id: 0, name: "Flat", rule: "Gentle terrain." },
    { id: 1, name: "Hills", rule: "Rough terrain inside the hex." },
    { id: 2, name: "Mountains", rule: "Very rough or high terrain." },
    { id: 3, name: "Peaks", rule: "Alpine heights." },
  ],
  cover: [
    { id: 0, key: "none", name: "Unknown" },
    { id: 1, key: "forest_deciduous", name: "Deciduous forest", color: "#4f7a35" },
    { id: 2, key: "forest_evergreen", name: "Evergreen forest", color: "#2f5f3a" },
    { id: 3, key: "forest_mixed", name: "Mixed forest", color: "#436d36" },
    { id: 4, key: "scrub", name: "Scrub", color: "#9fa069" },
    { id: 5, key: "grassland", name: "Mountain meadows", color: "#9fb35a" },
    { id: 6, key: "pasture", name: "Meadows and pastures", color: "#8fb04e" },
    { id: 7, key: "cropland", name: "Farmland", color: "#bdb45c" },
    { id: 8, key: "wetland", name: "Wetland", color: "#4f7f68" },
    { id: 9, key: "urban", name: "Built-up", color: "#8c8780" },
    { id: 10, key: "barren", name: "Bare rock and sand", color: "#b9ab94" },
    { id: 11, key: "ice", name: "Ice & snow", color: "#e8eef2" },
  ],
};

// Cover ids (fixed by the data contract).
export const COVER = {
  NONE: 0, DECIDUOUS: 1, EVERGREEN: 2, MIXED: 3, SCRUB: 4, GRASS: 5, PASTURE: 6, CROP: 7, WETLAND: 8, URBAN: 9,
  BARREN: 10, ICE: 11,
};

export const LOWLAND_STYLES = {
  red: { name: "Red River Delta lowlands", color: "#b5bf7e" },
  mekong: { name: "Mekong Delta lowlands", color: "#8ebca1" },
  coast: { name: "Central coastal lowlands", color: "#c5b58b" },
};
export const FIELD_STYLES = {
  red: { name: "Narrow-strip fields", color: "#a9b956" },
  mekong: { name: "Fields with water channels", color: "#5e9c85" },
  coast: { name: "Coastal field plots", color: "#beab67" },
  slope: { name: "Hillside field rows", color: "#a18b59" },
  fields: { name: "Field patchwork", color: "#b5a258" },
};
export const FOREST_STYLES = {
  [COVER.DECIDUOUS]: { name: "Broadleaf forest", color: "#386444" },
  [COVER.EVERGREEN]: { name: "Pine forest", color: "#315970" },
  [COVER.MIXED]: { name: "Mixed forest or type unknown", color: "#536969" },
  [COVER.WETLAND]: { name: "Wetland and mangroves", color: "#4b937e" },
};

// Former province codes keep the rendering regions from spreading into the uplands added by mergers.
const LOWLAND_COUNTIES = new Map([
  ...["01", "22", "24", "26", "27", "30", "31", "33", "34", "35", "36", "37"].map(code => [code, "red"]),
  ...["80", "82", "83", "84", "86", "87", "89", "91", "92", "93", "94", "95", "96"].map(code => [code, "mekong"]),
  ...["38", "40", "42", "44", "45", "46", "48", "49", "51", "52", "54", "56", "58", "60"].map(code => [code, "coast"]),
]);

export function lowlandStyle(w, i) {
  if (w.water[i] || w.relief[i] !== 0 || !(w.raw.elev[i] <= 55)) return null;
  const former = w.raw.county?.[i];
  return LOWLAND_COUNTIES.get(w.raw.counties?.[former]?.geoid) ?? null;
}

export function fieldStyle(w, i) {
  if (w.water[i] || w.cover[i] !== COVER.CROP || w.relief[i] > 1) return null;
  return w.relief[i] === 1 ? "slope" : lowlandStyle(w, i) ?? "fields";
}

// Merge the file's tables over the defaults (by id), so a missing colour or name never breaks rendering.
export function resolveTables(tables) {
  const out = {};
  for (const key of ["water", "relief", "cover"]) {
    const byId = new Map(DEFAULT_TABLES[key].map((t) => [t.id, { ...t }]));
    for (const t of tables?.[key] || []) byId.set(t.id, { ...(byId.get(t.id) || {}), ...t });
    out[key] = [...byId.values()].sort((a, b) => a.id - b.id);
  }
  return out;
}

// Elevation colour ramp for land without land-cover data: the deltas to the Hoang Lien Son summits.
const ELEV_STOPS = [
  [-10, "#5d8a39"], [150, "#7c9744"], [400, "#93995a"], [800, "#a39064"], [1300, "#9a8068"], [1800, "#8c8078"],
  [2400, "#d8dde0"],
].map(([e, c]) => [e, parseHex(c)]);

export function elevColor(elev) {
  if (elev <= ELEV_STOPS[0][0]) return ELEV_STOPS[0][1];
  for (let k = 1; k < ELEV_STOPS.length; k++) {
    const [e1, c1] = ELEV_STOPS[k];
    if (elev <= e1) {
      const [e0, c0] = ELEV_STOPS[k - 1];
      const t = (elev - e0) / (e1 - e0);
      return [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t];
    }
  }
  return ELEV_STOPS[ELEV_STOPS.length - 1][1];
}

export const OCEAN_DEEP = parseHex("#0d2a47");
export const OCEAN_DEEP_CSS = "#0d2a47";
