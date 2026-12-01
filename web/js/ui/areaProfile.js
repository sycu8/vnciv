import { dong, esc, int, money, pct } from "../format.js";
import { num, placeName, t } from "../i18n.js";
import { cropTable } from "./cropTable.js";
import { formatLensValue } from "./lenses.js";

const YEARBOOK = "vn_nso_yearbook";
const PCI = "vn_vcci_pci";
const PCI_SITE = "https://pcivietnam.vn/";
const countryFields = {
  pop_density: ["density", 1], urban_share: ["urban", 100], life_exp: ["life_expectancy", 1],
  grdp_pc: ["gdp_per_capita", 1e-6], income_pc: ["income", .001], poverty: ["poverty", 100],
  hdi: ["hdi", 1], unemployment: ["unemployment", 100], fdi_capital: ["fdi_musd", 1],
  firms_per_1000: ["enterprises_per_1000", 1],
};
const finite = Number.isFinite;

export function buildAreaProfiles(world, lensFile, nation, published) {
  const cells = new Array(world.states.length).fill(null);
  world.owner.forEach((province, cell) => {
    if (province >= 0 && cells[province] === null) cells[province] = cell;
  });
  const groups = new Map(lensFile.groups.map(group => [group.id, { ...group, metrics: [] }]));
  const geography = world.states.map(state => state.fips);
  const n = nation.nation;
  const yearbook = lensFile.vintage?.match(/Statistical Yearbook (\d{4})/)?.[1];
  const pci = lensFile.vintage?.match(/PCI (\d{4})/)?.[1];
  let total = 0;
  for (const lens of lensFile.lenses) {
    if (lens.level !== "province") continue;
    const year = Number(lens.year ?? (lens.source === YEARBOOK ? yearbook : lens.source === PCI ? pci : null)) || null;
    const values = new Map(geography.map((code, i) => [code, lens.values[cells[i]] ?? null]));
    const known = [...values.values()].filter(finite);
    const numeric = lens.format !== "category";
    const range = known.length && numeric ? [Math.min(...known), Math.max(...known)] : null;
    const categories = numeric ? [] : (lens.categories || []).map((category, i) => ({
      name: category.name, count: known.filter(value => value === i).length,
    })).filter(row => row.count > 0);
    const official = lens.source === YEARBOOK && year && published?.year === year ? published.indicators?.[lens.id] : null;
    let national = finite(official) ? official : null;
    if (national === null && lens.source === YEARBOOK && year === nation.year && Object.hasOwn(countryFields, lens.id)) {
      const [field, scale] = countryFields[lens.id];
      if (finite(n[field])) national = n[field] * scale;
    } else if (national === null && lens.source === YEARBOOK && lens.id === "rice" && year === (nation.years?.rice ?? nation.year)) {
      if (finite(n.yields?.food)) national = n.yields.food / 1000;
    }
    const isGrdp = lens.id === "grdp_pc";
    const benchmark = isGrdp && year === nation.year && finite(n.gdp_per_capita) ? n.gdp_per_capita / 1e6 : national;
    const estimate = isGrdp && n.gdp_estimated && year === nation.year;
    if (!groups.has(lens.group)) groups.set(lens.group, { name: lens.group, metrics: [] });
    groups.get(lens.group).metrics.push({ lens, year, values, count: known.length, range, categories,
      national, benchmark, estimate, nationalGDP: isGrdp && finite(official) });
    total++;
  }
  return { groups: [...groups.values()].filter(group => group.metrics.length), total, provinces: geography.length };
}

function valueText(lens, value) {
  if (!finite(value) || lens.format !== "float") return formatLensValue(lens, value);
  const precision = lens.id === "hdi" ? 3 : 2;
  const result = num(value, precision, { trim: lens.id !== "hdi" });
  return result + (lens.unit === "%" ? "%" : lens.unit ? ` ${t(lens.unit)}` : "");
}

function metricRow(metric, province) {
  const { lens, year, values, count, range, categories, national, benchmark, estimate, nationalGDP } = metric;
  const local = province !== null;
  const value = local ? values.get(province) : national;
  const table = lens.description?.match(/\bPL \d+(?: and PL \d+)?/i)?.[0];
  const source = [year, table, lens.source === PCI ? "VCCI" : ""].filter(Boolean).join(" · ");
  let text = valueText(lens, value), note = "";
  if (local && finite(value) && finite(benchmark) && year) {
    note = t("Compared with {year}: {value}", { year, value: valueText(lens, benchmark) });
    if (estimate) note += ` · ${t("Sum of provincial GRDP divided by national population")}`;
  } else if (!local && !finite(national) && range) {
    text = range[0] === range[1] ? valueText(lens, range[0]) : range.map(value => valueText(lens, value)).join(" – ");
    note = t("Provincial range ({n} provinces and cities)", { n: count });
  } else if (!local && categories.length) {
    text = categories.map(row => `${t(row.name)} ${int(row.count)}`).join(" · ");
    note = t("Number of provinces and cities in each group");
  }
  const label = !local && nationalGDP ? t("GDP per capita") : t(lens.name);
  const description = !local && nationalGDP ? t("GDP per capita at current prices, appendix table 43.") : t(lens.description || "");
  return `<div data-metric="${esc(lens.id)}"><dt title="${esc(description)}">${esc(label)}
    ${source ? `<small>${esc(source)}</small>` : ""}</dt><dd><b>${esc(text)}</b>${note ? `<small>${esc(note)}</small>` : ""}</dd></div>`;
}

export function indicatorsProfile(profiles, province, { yearbook } = {}) {
  if (!profiles?.total) return `<p class="muted">${esc(t("No data."))}</p>`;
  const local = province !== null;
  const summary = local
    ? t("{known}/{total} provincial indicators available", { known: profiles.groups.reduce((sum, group) =>
      sum + group.metrics.filter(metric => finite(metric.values.get(province))).length, 0), total: profiles.total })
    : t("{total} indicators covering {n} provinces and cities", { total: profiles.total, n: profiles.provinces });
  const hasPCI = profiles.groups.some(group => group.metrics.some(metric => metric.lens.source === PCI));
  const sourceLinks = [yearbook && [yearbook, t("Statistical Yearbook")], hasPCI && [PCI_SITE, t("Provincial Competitiveness Index")]]
    .filter(Boolean).map(([url, label]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`);
  return `<div class="area-profile-indicators"><p class="muted">${esc(summary)}</p>
    ${local ? "" : `<p class="muted">${esc(t("Where no national figure is available, the profile shows the range reported by provinces and cities."))}</p>`}
    ${profiles.groups.map(group => `<details class="profile-group">
      <summary>${esc(t(group.name))}</summary><dl class="profile-list">${group.metrics.map(metric => metricRow(metric, province)).join("")}</dl></details>`).join("")}
    ${sourceLinks.length ? `<p class="profile-sources">${sourceLinks.join(" · ")}</p>` : ""}</div>`;
}

export function areaFacts(area, { national = false, gdp } = {}) {
  const macroMoney = value => value >= 1e15 ? t("{value} quadrillion VND", { value: num(value / 1e15, 2) }) : money(value);
  const rows = [
    ...(national ? [[t("Population"), area.population, int], ...(finite(gdp) ? [[t("GDP at current prices"), gdp, macroMoney]] : []),
      [t("Total GRDP"), area.gdp, macroMoney],
      [t("Unemployment rate"), area.unemployment, pct], [t("Monthly income per person"), area.income, money]] : []),
    [t("Area"), area.area_km2, value => `${num(value, 1)} km²`],
    [t("Population density"), area.density, value => `${num(value, 1, { trim: true })} ${t("persons/km²")}`],
    [t("Urban population share"), area.urban, value => pct(value, 1)],
    [national ? t("Economic growth") : t("GRDP growth"), area.grdp_growth, value => pct(value, 2)],
  ];
  return `<dl class="profile-facts">${rows.map(([label, value, format]) => `<div><dt>${esc(label)}</dt>
    <dd>${esc(finite(value) ? format(value) : t("No data"))}</dd></div>`).join("")}</dl>`;
}

export function populationHistory(area) {
  const rows = Object.entries(area.pop_series || {}).filter(([, value]) => finite(value));
  if (!rows.length) return "";
  return `<details class="profile-group"><summary>${esc(t("Population by year"))}</summary>
    <dl class="profile-list">${rows.map(([year, value]) => `<div><dt>${esc(year)}</dt><dd><b>${esc(int(value))}</b></dd></div>`).join("")}</dl></details>`;
}

function gdpSectors(gdp, year) {
  const labels = {
    agriculture: t("Agriculture, forestry and fishing"), industry: t("Industry and construction"),
    services: t("Services"), taxes: t("Product taxes less subsidies"),
  };
  return `<details class="profile-group"><summary>${esc(t("GDP by economic sector ({year})", { year }))}</summary>
    <dl class="profile-list">${gdp.sectors.map(sector => `<div data-gdp-sector="${esc(sector.id)}"><dt>${esc(labels[sector.id])}</dt>
      <dd title="${esc(dong(sector.value))}"><b>${esc(money(sector.value))}</b><small>${esc(pct(sector.share, 2))}</small></dd></div>`).join("")}</dl>
    <p class="profile-sources profile-gdp-source">${esc(t("Estimate at current prices · Statistical Yearbook, table {table}", { table: gdp.table }))}</p></details>`;
}

export function countryProfile({ nation, states: provinceData, crops, profiles, nationalIndicators }) {
  const n = nation.nation;
  const states = provinceData || [];
  const cities = states.filter(state => state.type === "city").length;
  const gdp = nationalIndicators?.year === nation.year ? nationalIndicators.gdp : null;
  const links = { yearbook: nationalIndicators?.source || crops?.source?.url };
  const sourceText = t(nation.vintage || "");
  return `<div class="country-profile">
    <p>${esc(t("{provinces} provinces and {cities} centrally run cities", { provinces: states.length - cities, cities }))}${nation.year ? ` · ${esc(t("Statistics for {year}", { year: nation.year }))}` : ""}</p>
    ${areaFacts(n, { national: true, gdp: gdp?.total })}
    ${sourceText ? `<details class="profile-group"><summary>${esc(t("Sources and methodology"))}</summary><div class="profile-methods">
      <p class="muted">${esc(sourceText)}</p>
      ${nation.year === 2025 ? `<p class="muted">${esc(t("Area refers to 31 December 2024 (appendix table 5)."))}</p>` : ""}
      ${n.gdp_estimated ? `<p class="muted">${esc(t(nation.gdp_vintage || ""))}</p>` : ""}
      ${links.yearbook ? `<p class="profile-sources"><a href="${esc(links.yearbook)}" target="_blank" rel="noopener">${esc(t("Statistical Yearbook"))}</a></p>` : ""}
    </div></details>` : ""}
    ${populationHistory(n)}
    ${gdp?.sectors?.length ? gdpSectors(gdp, nationalIndicators.year) : ""}
    <h3 class="grp">${esc(t("Statistical indicators"))}</h3>
    ${indicatorsProfile(profiles, null, links)}
    ${crops?.items?.length ? `<h3 class="grp">${esc(t("Crop production"))}</h3>${cropTable(crops, null, true)}
      <p class="profile-sources"><a href="${esc(crops.source.url)}" target="_blank" rel="noopener">${esc(t(crops.source.label))}</a></p>` : ""}
    <details class="profile-group"><summary>${esc(t("Provinces"))} · ${int(states.length)}</summary><div class="profile-provinces">
      ${states.map(state => `<button type="button" data-profile-province="${esc(state.fips)}"><b>${esc(placeName(state))}</b>
        <span>${esc(finite(state.population) ? int(state.population) : t("No data"))}</span></button>`).join("")}
    </div></details></div>`;
}
