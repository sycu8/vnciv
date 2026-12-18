const $ = (selector) => document.querySelector(selector);
const buttons = (selector) => document.querySelectorAll(selector);
const show = (selector, value) => { $(selector).textContent = value; };

for (const button of buttons("[data-copy]")) {
  button.onclick = async () => {
    const parent = button.parentElement;
    const label = button.textContent;
    try {
      await navigator.clipboard.writeText(parent.querySelector("input")?.value ?? parent.querySelector("code").textContent);
      button.textContent = "Đã chép";
    } catch {
      button.textContent = "Hãy chép thủ công";
    }
    setTimeout(() => { button.textContent = label; }, 1800);
  };
}

let selection = 0;
async function history(at) {
  const sequence = ++selection;
  for (const b of buttons("[data-at]")) b.setAttribute("aria-pressed", String(b.dataset.at === at));
  $("#event").value = at.length === 4 ? "" : at;
  const path = "/api/v1/history?at=" + encodeURIComponent(at);
  $("#json").href = path;
  $("#places").replaceChildren();
  show("#summary", "Đang tải…");
  show("#equivalent", "");
  try {
    const { asOf, count, provinces, annual } = await (await fetch(path)).json();
    if (sequence !== selection) return;
    const cities = provinces.filter((p) => p.type === "city").length;
    show("#summary", asOf + " · " + (count - cities) + " tỉnh và " + cities + " thành phố");
    const names = new Map(annual.regions.map((p) => [p.code, p.name]));
    for (const p of provinces) {
      const b = document.createElement("button");
      b.textContent = p.name;
      b.onclick = () => {
        for (const other of buttons("#places button")) other.setAttribute("aria-pressed", String(b === other));
        show("#equivalent", p.name + " → " + p.currentCodes.map((code) => names.get(code)).join(", ") +
          (p.partialTransfer ? " (một phần chuyển về Hà Nội)" : ""));
      };
      $("#places").append(b);
    }
    $("#places button").click();
  } catch {
    if (sequence === selection) show("#summary", "Không tải được dữ liệu. Chọn lại một mốc để thử lại.");
  }
}
for (const b of buttons("[data-at]")) b.onclick = () => history(b.dataset.at);
$("#event").onchange = () => history($("#event").value || "2026");
fetch("/api/v1/history").then((r) => r.json()).then(({ timeline }) => {
  for (const e of timeline) $("#event").add(new Option(e.date + " · " + e.title.vi, e.date));
}).catch(() => { $("#event").disabled = true; });
history("2026");

async function request(action, data) {
  const headers = data ? { "Content-Type": "application/json" } : { Authorization: "Bearer " + $("#secret").value.trim() };
  const response = await fetch("/api/developers/" + action, {
    method: action === "usage" ? "GET" : "POST", headers, body: data && JSON.stringify(data), cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(({ 400: "Kiểm tra lại tên, URL và email.", 401: "Khóa quản trị không hợp lệ.",
      429: "Đã đạt giới hạn đăng ký hôm nay." })[response.status] || "Dịch vụ đang bận. Vui lòng thử lại.");
  }
  return response.json();
}

function clearKeys() {
  $("#keys").hidden = true;
  $("#apiKey").value = $("#adminKey").value = "";
  $("#apiKey").type = $("#adminKey").type = "password";
  show("#reveal", "Hiện khóa");
}
function reveal({ apiKey, adminKey }) {
  clearKeys();
  $("#apiKey").value = apiKey;
  $("#owner").hidden = !adminKey;
  $("#adminKey").value = adminKey || "";
  $("#keys").hidden = false;
  $("#keys").scrollIntoView({ block: "center" });
}
$("#clear").onclick = clearKeys;
$("#reveal").onclick = () => {
  const hidden = $("#apiKey").type === "password";
  $("#apiKey").type = $("#adminKey").type = hidden ? "text" : "password";
  show("#reveal", hidden ? "Ẩn khóa" : "Hiện khóa");
};

function resetPanel() {
  $("#panel").hidden = true;
  $("tbody").replaceChildren();
  for (const id of ["#message", "#project", "#totals"]) show(id, "");
}
function logout() {
  resetPanel();
  clearKeys();
  $("#secret").value = "";
}
$("#logout").onclick = logout;
$("#secret").oninput = resetPanel;
window.addEventListener("pagehide", logout);

async function perform(status, action) {
  const controls = buttons("form button, #panel button, #secret");
  controls.forEach((b) => { b.disabled = true; });
  show(status, "Đang xử lý…");
  try {
    await action();
    show(status, "");
  } catch (e) {
    show(status, e instanceof TypeError ? "Không thể kết nối. Hãy thử lại." : e.message);
  } finally {
    controls.forEach((b) => { b.disabled = false; });
  }
}
$("#create").onsubmit = (e) => {
  e.preventDefault();
  if (!$("#keys").hidden && !confirm("Bạn đã lưu các khóa đang hiển thị chưa?")) return;
  perform("#createStatus", async () => {
    const result = await request("register", Object.fromEntries(new FormData($("#create"))));
    logout();
    $("#create").reset();
    reveal(result);
  });
};
$("#login").onsubmit = (e) => {
  e.preventDefault();
  resetPanel();
  perform("#message", async () => {
    const data = await request("usage");
    show("#project", data.name + " · " + data.website);
    const totals = { REST: 0, MCP: 0 };
    let errors = 0;
    for (const record of data.usage) {
      const row = $("tbody").insertRow();
      for (const field of ["day", "channel", "calls", "errors"]) row.insertCell().textContent = record[field];
      totals[record.channel] += record.calls;
      errors += record.errors;
    }
    show("#totals", "REST " + totals.REST + " · MCP " + totals.MCP + " · Lỗi " + errors);
    $("#panel").hidden = false;
  });
};
$("#rotate").onclick = () => {
  if (confirm("API key cũ sẽ ngừng hoạt động ngay. Bạn đã lưu khóa quản trị và muốn tiếp tục?")) {
    perform("#message", async () => reveal(await request("rotate")));
  }
};
$("#remove").onclick = () => {
  if (confirm("Xóa vĩnh viễn dự án, khóa và thống kê?")) {
    perform("#createStatus", async () => {
      await request("delete");
      logout();
      show("#message", "Đã xóa dự án.");
    });
  }
};

const labels = {
  population: "Dân số (người)", urbanPopulation: "Dân số đô thị (người)", retailBillionVnd: "Bán lẻ và dịch vụ (tỷ đồng)",
  grdpPerCapitaMillionVnd: "GRDP bình quân (triệu đồng)", grdpGrowthPct: "Tăng trưởng GRDP (%)",
  gdpBillionVnd: "GDP (tỷ đồng)", gdpGrowthPct: "Tăng trưởng GDP (%)", gdpPerCapitaMillionVnd: "GDP bình quân (triệu đồng)",
  riceTonnes: "Lúa (tấn)", fisheryTonnes: "Thủy sản (tấn)", woodM3: "Gỗ khai thác (m³)", forestKm2: "Diện tích rừng (km²)",
  passengerTrips: "Vận tải hành khách (lượt)", freightTonnes: "Hàng hóa vận chuyển (tấn)",
  housingCompletedM2: "Sàn nhà ở hoàn thành (m²)", supermarkets: "Siêu thị", safeWaterPct: "Nước hợp vệ sinh (%)",
  fixedBroadbandPer100: "Băng rộng cố định (thuê bao/100 dân)", generationTWh: "Sản lượng điện (TWh)",
  mappedPowerSites: "Cơ sở điện đã ghi nhận", meanNightLight: "Ánh sáng đêm trung bình theo ô",
};
let annual, requestNumber = 0;
function renderAnnual() {
  const metric = $("#metric").value;
  const values = annual.series.map((row) => row[metric]).filter(Number.isFinite);
  const min = Math.min(0, ...values), max = Math.max(1, ...values);
  show("#measure", annual.name + " · " + labels[metric]);
  $("#bars").replaceChildren(...annual.series.map((row) => {
    const line = document.createElement("div"), bar = document.createElement("meter"), label = document.createElement("span");
    line.textContent = row.year;
    bar.min = min;
    bar.max = max;
    if (Number.isFinite(row[metric])) {
      bar.value = row[metric];
      label.textContent = row[metric].toLocaleString("vi-VN");
      bar.setAttribute("aria-label", String(row.year));
    } else {
      bar.hidden = true;
      label.textContent = "—";
    }
    line.append(bar.hidden ? document.createElement("span") : bar, label);
    return line;
  }));
}
async function loadAnnual() {
  const n = ++requestNumber;
  const path = "/api/v1/annual?code=" + encodeURIComponent($("#region").value);
  $("#annualJson").href = path;
  $("#metric").disabled = true;
  $("#bars").replaceChildren();
  show("#measure", "Đang tải…");
  try {
    const data = await (await fetch(path)).json();
    if (requestNumber !== n) return;
    annual = data;
    const previous = $("#metric").value;
    $("#metric").replaceChildren(...Object.keys(labels).filter((key) => key in data.series[0])
      .map((key) => new Option(labels[key], key, false, key === previous)));
    $("#metric").disabled = false;
    renderAnnual();
  } catch {
    if (requestNumber === n) show("#measure", "Chưa tải được số liệu. Vui lòng chọn lại địa bàn.");
  }
}
$("#region").onchange = loadAnnual;
$("#metric").onchange = renderAnnual;
fetch("/api/v1/provinces").then((r) => r.json()).then(({ provinces }) => {
  for (const { code, name } of provinces) $("#region").add(new Option(name, code));
}).catch(() => { $("#region").disabled = true; });
loadAnnual();
