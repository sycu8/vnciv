// First year of each normalized VNciv vector. Never carry a value into a missing year.
export const startYears = {
  population: 2006, retailBillionVnd: 2006, riceTonnes: 2006, fisheryTonnes: 2006, passengerTrips: 2006,
  urbanPopulation: 2020, grdpGrowthPct: 2020, grdpPerCapitaMillionVnd: 2020, housingCompletedM2: 2020,
  supermarkets: 2020, woodM3: 2020, freightTonnes: 2020, safeWaterPct: 2020,
  gdpBillionVnd: 2006, gdpGrowthPct: 2006, forestKm2: 2006, fixedBroadbandPer100: 2006,
};

export function indicators(archive, code, year) {
  const row = archive.regions[code];
  const result = {};
  for (const [name, start] of Object.entries(startYears)) {
    if (row[name]) result[name] = row[name][year - start] ?? null;
  }
  if (code === "VN") {
    result.gdpPerCapitaMillionVnd = result.grdpPerCapitaMillionVnd;
    delete result.grdpPerCapitaMillionVnd;
    delete result.grdpGrowthPct;
  }
  return result;
}
