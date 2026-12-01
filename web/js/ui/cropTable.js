import { esc } from "../format.js";
import { num, t } from "../i18n.js";

export function cropTable(crops, province = null, caption = province !== null) {
  const unit = t("Production ({unit})", { unit: t(crops.unit) });
  const period = crops.preliminary ? t("Preliminary figures for {year}", { year: crops.year }) : String(crops.year);
  const rows = crops.items.map((item) => {
    const value = province === null ? item.value : item.provinces?.[province];
    const missing = !Number.isFinite(value);
    const text = !missing ? num(value, 1) : province !== null && !item.provinces && Number.isFinite(item.value)
      ? t("National figure only") : province !== null && item.provinceTable
      ? t("Not listed for this province") : t("No data");
    return `<tr><th scope="row">${esc(t(item.label))}</th>
      <td${missing ? ' class="crop-missing"' : ""}>${esc(text)}</td></tr>`;
  }).join("");
  return `<table class="crop-table">
    ${caption ? `<caption>${esc(period)}</caption>` : ""}
    <thead><tr><th scope="col">${esc(t("Crop"))}</th><th scope="col">${esc(unit)}</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}
