import assert from "node:assert/strict";
import { makeGrid } from "../web/js/hex.js";

// Publish province-level aggregates only. Cell ownership and import identifiers stay in the builder.
export function buildGameMap(world, infrastructure, resources, hubs, flights) {
  const grid = makeGrid(world.grid);
  const codes = world.states.map((state) => state.fips);
  const codeAt = (cell) => codes[world.owner[cell]];
  const cells = new Map(codes.map((code) => [code, {
    terrain: { flat: 0, hills: 0, mountains: 0, peaks: 0 },
    neighbors: new Set(), roads: new Set(), rail: new Set(), flights: new Set(),
  }]));
  const relief = ["flat", "hills", "mountains", "peaks"];
  assert.equal(grid.size, world.owner.length);
  for (let i = 0; i < grid.size; i++) {
    const code = codeAt(i);
    if (!code) continue;
    const province = cells.get(code);
    const terrain = relief[world.relief[i]];
    assert.ok(terrain);
    province.terrain[terrain]++;
    for (let d = 0; d < 6; d++) {
      const other = codeAt(grid.neighbour(i, d));
      if (other && other !== code) province.neighbors.add(other);
    }
  }

  for (const mode of ["roads", "rail"]) {
    for (const [a, b] of infrastructure[mode]) {
      const from = codeAt(a), to = codeAt(b);
      if (!from || !to || from === to) continue;
      cells.get(from)[mode].add(to);
      cells.get(to)[mode].add(from);
    }
  }
  const airports = new Map(hubs.airports.map((airport) => [airport.iata, airport.province]));
  for (const leg of flights.air) {
    const from = airports.get(leg.from), to = airports.get(leg.to);
    assert.ok(cells.has(from) && cells.has(to));
    if (from !== to) cells.get(from).flights.add(to);
  }

  const types = ["hydro", "solar", "wind", "biomass", "coal_plant", "gas_plant"];
  const records = new Map();
  for (const state of world.states) {
    const code = state.fips;
    const row = cells.get(code);
    const supply = resources.summary.states[state.abbr] ?? {};
    const power = [];
    for (const type of types) {
      const plant = supply[type];
      if (!plant) continue;
      assert.ok(plant.unit === "MW" && Number.isInteger(plant.count) && Number.isFinite(plant.value));
      power.push({ type, sites: plant.count, capacityMW: plant.value });
    }
    records.set(code, {
      terrain: row.terrain,
      neighbors: [...row.neighbors].sort(),
      power,
      transport: {
        roads: [...row.roads].sort(), rail: [...row.rail].sort(),
        airports: hubs.airports.filter((a) => a.province === code).map((a) => a.iata).sort(),
        stations: hubs.stations.filter((station) => station.province === code).length,
        historicalFlightsTo: [...row.flights].sort(),
      },
    });
  }
  const sites = [...records.values()].flatMap((r) => r.power).reduce((sum, group) => sum + group.sites, 0);
  assert.equal(sites, resources.items.length);
  return records;
}
