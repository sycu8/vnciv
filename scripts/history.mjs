import assert from "node:assert/strict";

// Publish crosswalks separately from indicators on a constant 34-region grid.
export function buildHistory(provinces, world, energy, lights) {
  const current = provinces.map(({ code, name, type }) => ({ code, name, type, currentCodes: [code] }));
  const former = provinces.flatMap(({ code, formerProvinces }) =>
    formerProvinces.map((p) => ({
      code: p.code, name: p.name, currentCodes: [code],
      type: ["01", "31", "48", "79", "92"].includes(p.code) ? "city" : "province",
    }))).sort((a, b) => a.code.localeCompare(b.code));
  const original = former.map((p) => ["26", "17"].includes(p.code)
    ? { ...p, currentCodes: [...p.currentCodes, "01"], partialTransfer: true } : p);
  original.push({ code: "28", name: "Hà Tây", type: "province", currentCodes: ["01"] });
  original.sort((a, b) => a.code.localeCompare(b.code));
  const hue = former.map((p) => p.code === "46" ? { ...p, name: "Huế", type: "city" } : p);
  // 15/2008/QH12, 175/2024/QH15, 202/2025/QH15, 30, 36 and 39/2026/QH16.
  const before = (...codes) => current.map((p) => codes.includes(p.code) ? { ...p, type: "province" } : p);
  const rosters = { original, former, hue, merged: before("75", "22", "24"),
    dongNai: before("22", "24"), quangNinh: before("24"), current };
  for (const roster of Object.values(rosters)) {
    assert.equal(new Set(roster.map((p) => p.code)).size, roster.length);
  }
  const timeline = [
    ["2006-01-01", "original", "64 tỉnh, thành", "64 provinces and cities"],
    ["2008-08-01", "former", "Hà Nội tiếp nhận Hà Tây, huyện Mê Linh và bốn xã của huyện Lương Sơn",
      "Hà Nội absorbs Hà Tây, Mê Linh district and four communes of Lương Sơn district"],
    ["2025-01-01", "hue", "Thừa Thiên Huế trở thành thành phố Huế trực thuộc Trung ương",
      "Thừa Thiên Huế becomes the centrally governed city of Huế"],
    ["2025-06-12", "merged", "Nghị quyết sắp xếp 34 tỉnh, thành có hiệu lực",
      "The resolution reorganizing the country into 34 regions takes effect"],
    ["2025-07-01", "merged", "Chính quyền các tỉnh, thành mới đi vào hoạt động",
      "The new provincial administrations begin operations"],
    ["2026-04-30", "dongNai", "Thành lập thành phố Đồng Nai", "Đồng Nai becomes a city"],
    ["2026-09-01", "quangNinh", "Thành lập thành phố Quảng Ninh", "Quảng Ninh becomes a city"],
    ["2026-09-20", "current", "Thành lập thành phố Bắc Ninh", "Bắc Ninh becomes a city"],
  ].map(([date, roster, vi, en]) => ({ date, roster, count: rosters[roster].length, title: { vi, en } }));

  const codeAt = (cell) => world.states[world.owner[cell]]?.fips;
  const { rows, columns } = energy.plants;
  const [cell, start, end] = ["cell", "start", "end"].map((name) => columns.indexOf(name));
  assert.ok(Math.min(cell, start, end) >= 0);
  const series = {};
  for (let year = 2006; year <= 2026; year++) {
    const lightIndex = lights.years.indexOf(year);
    const values = lights.values[lightIndex];
    const metrics = Object.fromEntries(provinces.map(({ code, profile }) => [code, {
      population: profile.pop_series[year] ?? null, mappedPowerSites: 0, meanNightLight: null,
    }]));
    for (const plant of rows) {
      const code = codeAt(plant[cell]);
      if (code && plant[start] && plant[start] <= year && (!plant[end] || year < plant[end])) {
        metrics[code].mappedPowerSites++;
      }
    }
    if (values) {
      const sums = new Map();
      assert.equal(values.length, lights.cells.length);
      lights.cells.forEach((index, i) => {
        const code = codeAt(index);
        assert.ok(metrics[code] && Number.isFinite(values[i]));
        const point = sums.get(code) ?? { sum: 0, count: 0 };
        point.sum += values[i];
        point.count++;
        sums.set(code, point);
      });
      for (const [code, point] of sums) metrics[code].meanNightLight = Number((point.sum / point.count).toFixed(3));
    }
    const at = energy.national.years.indexOf(year);
    series[year] = { generationTWh: energy.national.gen_twh.total[at] ?? null, metrics };
  }
  return { rosters, timeline, series, milestones: [2006, 2016, 2026], through: "2026-12-18" };
}
