import { esc } from "../format.js";
import { num, t } from "../i18n.js";

export function cropTable(crops, province = null) {
  const unit = t("Production ({unit})", { unit: t(crops.unit) });
  const period = crops.preliminary ? t("Preliminary figures for {year}", { year: crops.year }) : String(crops.year);
  const rows = crops.items.map((item) => {
    const value = province === null ? item.value : item.provinces?.[province];
    const missing = !Number.isFinite(value);
    return `<tr><th scope="row">${esc(t(item.label))}</th>
      <td${missing ? ' class="crop-missing"' : ""}>${esc(missing ? t("No data") : num(value, 1))}</td></tr>`;
  }).join("");
  return `<table class="crop-table">
    ${province === null ? "" : `<caption>${esc(period)}</caption>`}
    <thead><tr><th scope="col">${esc(t("Crop"))}</th><th scope="col">${esc(unit)}</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}
