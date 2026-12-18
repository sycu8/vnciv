import { createVNciv } from "/sdk/vnciv.mjs";

const api = createVNciv("/api/v1");
const picker = document.querySelector("select");
const form = document.querySelector("form");
const output = document.querySelector("#response");
const status = document.querySelector("#status");
const route = document.querySelector("#route");
const switcher = document.querySelector("nav a[hreflang]");
const updateLanguageLink = () => { switcher.hash = location.hash; };
window.addEventListener("hashchange", updateLanguageLink);
updateLanguageLink();

function updatePath() {
  route.pathname = "/api/v1/provinces/" + picker.value + "/game";
  route.textContent = "GET " + route.pathname;
  output.textContent = status.textContent = "";
}

async function preview() {
  form.querySelector("button").disabled = picker.disabled = true;
  status.textContent = form.dataset.loading;
  try {
    if (picker.options.length === 1) {
      const { provinces } = await api.findProvinces();
      const selected = picker.value;
      picker.replaceChildren(...provinces.map(({ code, name }) => new Option(code + " · " + name, code)));
      picker.value = selected;
    }
    const { province, ...metadata } = await api.provinceGame(picker.value);
    output.textContent = JSON.stringify({ province, ...metadata }, null, 2);
    output.scrollTop = 0;
    status.textContent = "200 · JSON";
  } catch {
    output.textContent = form.dataset.error;
    status.textContent = "";
  } finally {
    form.querySelector("button").disabled = picker.disabled = false;
  }
}

picker.addEventListener("change", updatePath);
form.addEventListener("submit", (event) => { event.preventDefault(); preview(); });
preview();
