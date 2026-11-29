import { icon } from "../../../ui/icon.js";
import { esc } from "./util.js";

// The topic icon is decorative because the surrounding button or heading names the advisor.
export function emblem(adv, size = 48) {
  return `<span class="adv-emblem" aria-hidden="true" style="--emblem-size:${size}px;--emblem-color:${esc(adv.color)}">
    ${icon(adv.icon, "", { size: Math.round(size * 0.69) })}</span>`;
}
