export const page = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Quản trị dự án · VNciv</title>
<link rel="icon" href="/brand/favicon.png">
<link rel="stylesheet" href="/admin/style.css">
<script defer src="/admin/dashboard.js"></script>
</head>
<body>
<header><div><a href="/"><img width="32" height="32" src="/brand/mark.png" alt=""> VNciv Data Platform</a>
<a href="/cdn-cgi/access/logout">Đăng xuất ↗</a></div></header>
<main>
<div class="top"><div><small>QUẢN TRỊ &nbsp; / &nbsp; CLOUDFLARE ACCESS</small><h1>Dự án tích hợp</h1></div>
<div class="controls"><select id="period" aria-label="Khoảng thời gian"><option value="1">Hôm nay</option><option value="7">7 ngày</option><option value="30" selected>30 ngày</option></select>
<button id="refresh">Làm mới</button></div></div>
<div class="filter"><input id="search" type="search" placeholder="Tìm theo dự án, website hoặc email" aria-label="Tìm dự án" maxlength="100" autocomplete="off">
<span id="status" role="status"></span></div>
<section hidden id="report">
<div class="metrics">
<div>Dự án đã đăng ký<strong id="projects"></strong></div>
<div>Có lượt gọi<strong id="active"></strong></div>
<div>Lượt gọi REST<strong id="rest"></strong></div>
<div>Lượt gọi MCP<strong id="mcp"></strong></div>
<div>Lượt lỗi<strong id="errors"></strong></div>
</div>
<div class="plot">
<div class="controls"><h2>Lượt gọi theo ngày</h2><span class="key">REST</span><span class="key mcp">MCP</span></div>
<canvas id="chart" role="img" aria-label="Lượt gọi theo ngày"></canvas>
<details><summary>Xem số liệu từng ngày</summary><table><thead><tr><th>Ngày</th><th>REST</th><th>MCP</th><th>Lỗi</th></tr></thead><tbody id="daily"></tbody></table></details>
</div>
<h2>Danh sách dự án</h2>
<p>Chỉ tính lượt gọi có API key. Lượt lỗi đã nằm trong tổng. Thời gian theo giờ Việt Nam.</p>
<div class="table"><table><thead><tr><th>Dự án và website</th><th>Email liên hệ</th><th>Ngày đăng ký</th><th>Hoạt động gần nhất trong kỳ</th><th>REST</th><th>MCP</th><th>Lỗi</th></tr></thead><tbody id="list"></tbody></table>
<p hidden id="empty">Chưa có dự án phù hợp.</p></div>
<div class="controls pages"><button id="prev">Trước</button><span id="current"></span><button id="next">Sau</button></div>
</section>
</main></body></html>`;

export const styles = `@import url("/css/typography.css");
*{box-sizing:border-box}
body{margin:0;background:#f5f8f5;color:#122235;font:16px/1.5 "SVN-Product Sans",sans-serif}
header{background:#102032;color:white}
header div,main{width:min(1180px,92%);margin:auto}
header div,header a,.top,.controls,.filter{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
header div,.top,.filter{justify-content:space-between}
header div{min-height:70px;padding:12px 0}
header a{color:inherit;text-decoration:none}
header a:first-child{font-size:19px;font-weight:bold}
header a:last-child{color:#d8f76c}
main{padding:36px 0}
h1,h2,p{margin:0}
h1{font-size:clamp(32px,4vw,48px);letter-spacing:-.035em}
h2{font-size:21px}
small{color:#166456;font-size:12px;font-weight:bold;letter-spacing:.09em}
button,input,select{padding:10px 16px;border:1px solid #cfdbd9;border-radius:9px;background:white;font:inherit;color:inherit}
button,summary,select{cursor:pointer}
button{font-weight:bold}
button:disabled{opacity:.5;cursor:default}
#refresh{background:#d8f76c;border-color:#cce65d}
input{width:min(100%,405px)}
.filter{margin:18px 0}
#status,p,summary{font-size:14px;color:#506374}
.metrics{display:grid;grid-template-columns:repeat(5,1fr);gap:12px}
.metrics div,.plot,.table{padding:18px;border:1px solid #dae3df;border-radius:14px;background:white}
.metrics div{color:#506374;font-size:15px}
strong{display:block;color:#122235;font-size:30px}
.plot{margin:18px 0 26px}
.key:before{content:"";display:inline-block;width:11px;height:11px;background:#18786b;border-radius:3px;margin-right:6px}
.mcp:before{background:#bbdf53}
canvas{display:block;width:100%;height:207px;margin:14px 0}
.table{overflow-x:auto;padding:0;margin:14px 0}
table{width:100%;border-collapse:collapse;font-size:14px;text-align:left}
th{background:#eaf0ed;font-weight:bold}
th,td{padding:12px;border-bottom:1px solid #e0e8e5}
td{overflow-wrap:anywhere;max-width:285px}
.table td:nth-child(n+3){white-space:nowrap}
td small{display:block;letter-spacing:0;font-weight:400;font-size:13px}
#empty{padding:24px;text-align:center}
.pages{justify-content:flex-end}
@media(max-width:800px){.metrics{grid-template-columns:1fr 1fr}.metrics div:first-child{grid-column:1/-1}
main{padding-top:22px}.metrics div{padding:12px}.plot{padding:12px}.plot h2{width:100%}
header a:first-child{font-size:16px}.table table{min-width:820px}th,td{padding:9px}.filter{gap:6px}}`;

export function client() {
  const $ = (id) => document.getElementById(id);
  const number = (n) => n.toLocaleString("vi-VN");
  let page = 1, timer, sequence = 0, daily = [];
  function row(id, values) {
    const tr = $(id).insertRow();
    for (const v of values) tr.insertCell().textContent = typeof v === "number" ? number(v) : v;
    return tr;
  }
  function graph() {
    const canvas = $("chart");
    const w = canvas.clientWidth, h = canvas.clientHeight, scale = devicePixelRatio || 1;
    if (!w || !daily.length) return;
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    ctx.font = "12px sans-serif";
    const max = Math.max(1, ...daily.map((r) => r.REST + r.MCP));
    const left = ctx.measureText(number(max)).width + 12;
    const dx = (w - left - 8) / daily.length, bar = Math.min(dx * .68, 62);
    for (let i = 0; i <= Math.min(4, max); i++) {
      const n = Math.round(max * i / Math.min(4, max));
      const y = h - 30 - (h - 43) * n / max;
      ctx.fillStyle = "#dfebe8";
      ctx.fillRect(left, y, w - left, 1);
      ctx.fillStyle = "#445568";
      ctx.fillText(number(n), 0, y + 4);
    }
    daily.forEach((r, i) => {
      const x = left + (i + .5) * dx;
      let y = h - 30;
      for (const kind of ["REST", "MCP"]) {
        const height = r[kind] * (h - 43) / max;
        ctx.fillStyle = kind === "REST" ? "#18786b" : "#bbdf53";
        y -= height;
        ctx.fillRect(x - bar / 2, y, bar, height);
      }
      if (!(i % Math.ceil(54 / dx))) {
        ctx.fillStyle = "#415665";
        ctx.fillText(r.day.slice(5).split("-").reverse().join("/"), Math.max(left, x - 16), h - 8);
      }
    });
  }
  async function refresh() {
    const request = ++sequence;
    $("status").textContent = "Đang tải…";
    const params = new URLSearchParams({ days: $("period").value, page, q: $("search").value });
    try {
      const res = await fetch("/admin/data?" + params, { cache: "no-store", redirect: "error" });
      if (!res.ok) throw new Error();
      const d = await res.json();
      if (sequence !== request) return;
      const counts = { rest: 0, mcp: 0, errors: 0, active: d.active, projects: d.projects };
      daily = Array.from({ length: d.days }, (_, i) => ({
        day: new Date(Date.parse(d.from) + i * 86400000).toISOString().slice(0, 10), REST: 0, MCP: 0, errors: 0,
      }));
      for (const t of d.trend) {
        const item = daily.find((r) => r.day === t.day);
        item[t.channel] = t.calls;
        item.errors += t.errors;
        counts[t.channel.toLowerCase()] += t.calls;
        counts.errors += t.errors;
      }
      for (const [id, n] of Object.entries(counts)) $(id).textContent = number(n);
      $("daily").replaceChildren();
      for (const day of daily) row("daily", [day.day, day.REST, day.MCP, day.errors]);
      $("list").replaceChildren();
      for (const p of d.rows) {
        const created = new Date(p.created.replace(" ", "T") + "Z").toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
        const tr = row("list", [p.name, p.contact || "—", created, p.lastDay || "—", p.rest, p.mcp, p.errors]);
        const site = document.createElement("small");
        site.textContent = p.website;
        tr.cells[0].append(site);
      }
      $("empty").hidden = !!d.rows.length;
      $("prev").disabled = page === 1;
      $("next").disabled = page * d.size >= d.projects;
      $("current").textContent = "Trang " + page + " / " + Math.max(1, Math.ceil(d.projects / d.size));
      $("status").textContent = d.from + " → " + d.today;
      $("report").hidden = false;
      graph();
    } catch {
      if (request !== sequence) return;
      $("report").hidden = true;
      $("status").textContent = "Không thể đọc báo cáo. Tải lại trang để kiểm tra phiên đăng nhập.";
    }
  }
  $("prev").onclick = () => { page--; refresh(); };
  $("next").onclick = () => { page++; refresh(); };
  $("period").onchange = () => { page = 1; refresh(); };
  $("refresh").onclick = refresh;
  $("search").oninput = () => { clearTimeout(timer); page = 1; timer = setTimeout(refresh, 300); };
  window.addEventListener("resize", graph);
  window.addEventListener("pagehide", () => { $("report").hidden = true; });
  window.addEventListener("pageshow", (e) => { if (e.persisted) refresh(); });
  refresh();
}
