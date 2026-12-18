# VNciv

**Khám phá Việt Nam trên bản đồ lục giác, theo cách bạn khám phá một bản đồ game chiến thuật.**

VNciv là atlas tương tác song ngữ về **34 tỉnh, thành phố**. Phóng to để nhìn địa hình và cách các đô thị kết nối. Đổi lớp bản đồ để so sánh dân số, kinh tế, môi trường và nông nghiệp. Mỗi chỉ tiêu trong hồ sơ có năm và nguồn để bạn đối chiếu hoặc dùng trong một bài học.

[**Mở bản đồ tiếng Việt**](https://vnciv.orangecloud.vn/) · [Explore in English](https://vnciv.orangecloud.vn/en/) · [Nhật ký cập nhật](CHANGELOG.md)

![Bản đồ VNciv khi phóng to vùng Hải Phòng và vịnh Bắc Bộ, với khu dân cư, đồng ruộng, rừng và cảng](docs/screenshots/overview/hai-phong-terrain.webp)

*Địa hình quanh Hải Phòng và vịnh Bắc Bộ trong VNciv.*

VNciv is a bilingual strategy-style atlas for exploring Vietnam’s provinces, landscapes, public statistics, landmarks and transport networks.

## Có thể khám phá gì?

| Chủ đề | Trải nghiệm trên bản đồ |
| --- | --- |
| **Địa lý** | Phóng to để phân biệt kiểu rừng, đồng bằng, ruộng, khu dân cư và cảng. Bật lớp sông xuyên biên giới để lần theo sông Hồng và Mekong từ thượng nguồn tới Việt Nam. |
| **Tỉnh, thành và cả nước** | Xem 35 chỉ tiêu trong hồ sơ từng địa phương, đối chiếu với cả nước theo năm và đọc chuỗi dân số 2020–2025. Mở trang **Cả nước** để xem GDP theo khu vực kinh tế và sản lượng của 10 nhóm cây trồng. |
| **Địa điểm nổi bật** | Khám phá 128 địa điểm có mô hình 3D minh họa ở 34 tỉnh, thành. Chọn một địa điểm trong thẻ tỉnh để mở thông tin và phóng bản đồ tới vị trí đó. |
| **Giao thông** | Bấm vào sân bay để xem các đường bay đến và đi có dữ liệu, phân biệt hãng bằng màu và hướng bằng mũi tên. Khám phá ga, đường ray, lịch tàu lưu trữ và mô phỏng đoàn tàu. |
| **Lớp số liệu và cố vấn** | Đổi lớp để so sánh mật độ dân số, thu nhập, độ che phủ rừng hoặc các chỉ số PCI. Mở **Cố vấn** để đọc biểu đồ theo chủ đề, hoặc **Hoạt ảnh** để theo dõi đường đi của bão theo thời gian. |

## Bắt đầu trong 5 bước

1. **Tìm một nơi.** Gõ tên tỉnh, thành hay địa điểm, hoặc bấm tên trên bản đồ để mở thẻ thông tin.
2. **Kéo và phóng to.** Dùng chuột hoặc hai ngón tay. Trên điện thoại, vuốt ngang thanh công cụ phía dưới để mở thêm mục.
3. **So sánh một chỉ tiêu.** Chọn mật độ dân số hoặc thu nhập, mở hai tỉnh lần lượt và đọc phần đối chiếu theo năm. Thử với [hồ sơ TP.HCM](https://vnciv.orangecloud.vn/#state=79) hoặc [trang Cả nước](https://vnciv.orangecloud.vn/#pedia=Country%20overview).
4. **Đọc nguồn.** Mở **Niên giám** để xem định nghĩa, năm dữ liệu và tài liệu công bố. Mục **Hướng dẫn** có thao tác từng bước và phím tắt.
5. **Chia sẻ kết quả.** Dùng **Chia sẻ** để gửi đúng góc nhìn bản đồ hoặc lưu ảnh cho bài học, thuyết trình và thảo luận.

![Hồ sơ TP.HCM mở bên cạnh bản đồ, hiển thị chỉ tiêu kinh tế và mức đối chiếu cả nước](docs/screenshots/overview/tp-hcm-profile.webp)

*Một câu hỏi cho lớp học. Mật độ dân số và thu nhập kể những câu chuyện khác nhau như thế nào khi so sánh hai tỉnh trong cùng năm?*

## Nguồn dữ liệu và phạm vi

- **Thống kê.** Các bảng của Cục Thống kê và nguồn được dẫn trong Niên giám là cơ sở cho hồ sơ địa phương và cả nước. GDP cả nước công bố và tổng GRDP địa phương được ghi riêng. Với các nhóm cây trồng chỉ công bố số cả nước, bảng ghi rõ phạm vi dữ liệu.
- **Giao thông.** Danh mục có 26 sân bay dân dụng và 200 ga, điểm dừng. Bản lưu đường bay OpenFlights ghi mốc 06/2014 và bản lưu lịch tàu ghi ngày 22/09/2026. Vị trí tàu được ước tính từ lịch và đoạn ray có dữ liệu. Các lớp lịch hiện có dùng dữ liệu lưu trữ và mô phỏng đã gắn nhãn. [Hướng dẫn và nguồn giao thông](docs/TRANSPORT.md)
- **Địa hình và mô hình.** Vị trí được biểu diễn ở độ phân giải của lưới lục giác. Các mô hình địa danh, công trình và kiểu ruộng giúp nhận diện cảnh quan ở mức minh họa. [Danh mục nguồn máy đọc](web/data/sources.json)
- **Bản xem trước đô thị và vành đai.** Bốn kiểu cảnh quan đô thị và phần vành đai Hà Nội, TP.HCM đang được xem trên nhánh riêng. Ảnh và phạm vi của bản mẫu được ghi trong [changelog](CHANGELOG.md#ban-xem-truoc-do-thi-va-duong-vanh-dai).

[Xem hồ sơ cả nước](docs/screenshots/overview/national-profile.webp) · [Xem ảnh đường bay lưu trữ](docs/screenshots/overview/archived-flight-routes.webp) · [Xem thư viện mô hình 3D TP.HCM](docs/screenshots/landmark-atlas/tp-hcm-dia-diem.jpg)

## VNciv Data Platform

**v1.4.0** · [Số liệu theo năm](https://vnciv.orangecloud.vn/developers#annual) · [OpenAPI](web/docs/openapi.json) · [MCP](web/mcp/server-card.json)

Tra cứu 34 tỉnh, thành và 128 địa danh qua REST hoặc 9 công cụ MCP. Dùng `get_annual_series` để xem một địa bàn theo thời gian, hoặc `get_history` để so sánh nhiều địa bàn trong cùng năm.

[Hướng dẫn tích hợp tiếng Việt](https://vnciv.orangecloud.vn/docs/api/vi/) · [English integration guide](https://vnciv.orangecloud.vn/docs/api/) · [JavaScript](web/sdk/vnciv.mjs) · [Python](web/sdk/vnciv.py) · [C# cho .NET và Unity native](web/sdk/VNcivClient.cs)

Kết nối MCP qua Streamable HTTP tại `https://vnciv.orangecloud.vn/mcp`. Game trên trình duyệt có thể gọi trực tiếp API JSON tại `https://vnciv.orangecloud.vn/api/v1`. Cả hai đều chỉ đọc và không cần khóa API.

| Công cụ MCP | Đối số mẫu | Đường dẫn GET |
| --- | --- | --- |
| `find_provinces` | `{"query":"TP.HCM"}` | `/provinces?q=TP.HCM` |
| `get_province` | `{"code":"79"}` | `/provinces/79` |
| `get_province_snapshot` | `{}` | `/provinces/snapshot` |
| `get_province_landmarks` | `{"code":"48"}` | `/provinces/48/landmarks` |
| `get_game_map` | `{}` | `/game-map` |
| `get_province_game` | `{"code":"48"}` | `/provinces/48/game` |
| `get_annual_series` | `{"code":"48","from":2016,"to":2025}` | `/annual?code=48&from=2016&to=2025` |
| `get_history` | `{"at":"2016"}` | `/history?at=2016` |
| `get_national_profile` | `{}` | `/national` |

Dữ liệu MCP và API được dựng riêng theo phiên bản VNciv. Dùng trường `revision` để đối chiếu các bản ghi cùng đợt phát hành. Tải bảng 34 tỉnh, thành một lần khi bắt đầu trò chơi. Giữ mã dưới dạng chuỗi như `"01"`. Để tạo câu hỏi địa lý, chọn một địa danh trong `landmarks` và lấy đáp án từ `province.name`. Khi so sánh số liệu, kiểm tra năm và cờ ước tính GRDP.

Bản đồ game mô phỏng địa hình và quan hệ liền kề theo cạnh ô lục giác. Dữ liệu điện và giao thông chỉ tính các cơ sở và kết nối đã ghi nhận. Đường bay là dữ liệu lưu trữ đến tháng 6/2014.

[Cổng nhà phát triển](https://vnciv.orangecloud.vn/developers) cấp khóa dự án tùy chọn. Gửi `Authorization: Bearer YOUR_API_KEY` trên máy chủ để thống kê lượt gọi REST và MCP trong 30 ngày. Dùng khóa quản trị riêng để xem thống kê, đổi khóa hoặc xóa dự án.

Xem chuỗi số liệu 2006–2026 tại `/developers#annual`. Mã `VN` trả số liệu cả nước. Giá trị `null` nghĩa là chưa có số liệu so sánh được. Xem [phương pháp tổng hợp](atlas/README.md).

Báo cáo quản trị tại `/admin` yêu cầu Cloudflare Access cho cả đường dẫn này và các đường dẫn con. Đặt `ACCESS_ISSUER` và `ACCESS_AUD` theo ứng dụng Access. Worker xác minh chữ ký trước khi đọc D1. Báo cáo chỉ tính lượt gọi có khóa dự án.

Dùng `/api/v1/history` để liệt kê các mốc. Tham số `at` nhận năm hoặc ngày ISO từ 2006-01-01 đến 2026-12-18. `provinces` phản ánh danh mục từng thời kỳ, `annual.regions` theo 34 địa bàn hiện nay. Căn cứ gồm Quyết định 124/2004/QĐ-TTg và các nghị quyết 15/2008/QH12, 175/2024/QH15, 202/2025/QH15, 30/2026/QH16, 36/2026/QH16, 39/2026/QH16.

Khi tự triển khai, tạo cơ sở dữ liệu D1 riêng, thay database_id trong wrangler.jsonc và chạy `npx wrangler d1 migrations apply DEVELOPERS --local` trước khi chạy thử. Áp dụng migration với `--remote` cho bản triển khai của bạn.

## Chạy trên máy

Cần [uv](https://docs.astral.sh/uv/) và Python 3.11 trở lên. Repo chứa sẵn bộ dữ liệu đã dựng.

```bash
git clone https://github.com/sycu8/vnciv.git
cd vnciv
uv run python -m pipeline serve --port 5975
```

Mở [giao diện tiếng Việt](http://127.0.0.1:5975/) hoặc [giao diện tiếng Anh](http://127.0.0.1:5975/en/).

Để chạy API, MCP và các header khám phá agent trên máy, dùng Wrangler theo [hướng dẫn triển khai](docs/DEPLOY.md#agent-discovery). [Tài liệu API công khai](https://vnciv.orangecloud.vn/docs/api/)

### Cấu trúc kỹ thuật

| Thư mục | Vai trò |
| --- | --- |
| [`web/js/`](web/js/) và [`web/css/`](web/css/) | Giao diện hai ngôn ngữ bằng JavaScript ES modules, Canvas 2D và CSS. |
| [`web/data/`](web/data/) và [`web/i18n/`](web/i18n/) | Dữ liệu JSON dựng sẵn và danh mục bản dịch. [Hợp đồng dữ liệu](docs/DATA_CONTRACTS.md) |
| [`pipeline/`](pipeline/) và [`scripts/`](scripts/) | Thu thập, xử lý, dựng và kiểm tra dữ liệu bằng Python. |
| [`assets/`](assets/) và [`docs/`](docs/) | Danh mục mô hình, tài liệu vận hành, ảnh minh họa và [bộ nhận diện](docs/brand/README.md). |

### Kiểm thử

Dùng Node.js 24 và Python 3.11 trở lên. Dựng lại dữ liệu cho Worker trước khi kiểm thử. Lệnh build ghi `dist/atlas.json` bên ngoài thư mục web và in mã `revision` để đối chiếu với API. Kiểm tra liên kết cần truy cập mạng.

```bash
uv lock --check
node scripts/build-atlas.mjs
uv run python -m unittest discover -s tests
node --test tests/*.test.mjs
uv run python -m pipeline check
uv run python scripts/linkcheck.py
```

GitHub Actions kiểm tra dữ liệu, bản dịch VI/EN, quy tắc ngôn ngữ giao diện, giới hạn tệp và liên kết nguồn. Cloudflare Workers phục vụ bản đồ tĩnh, REST API, MCP và trang quản trị. [CI](https://github.com/sycu8/vnciv/actions/workflows/ci.yml) · [Hướng dẫn triển khai](docs/DEPLOY.md)

## Credits

**Fork of [vnm-civ](https://github.com/jarektkaczyk/vnm-civ) (MIT), itself derived from [usaciv](https://karpathy.ai/usaciv/) by Andrej Karpathy (MIT).**

The code stays MIT. See [LICENSE](LICENSE). What this map changes, in Vietnamese and English, is [web/CHANGES-FROM-UPSTREAM.md](web/CHANGES-FROM-UPSTREAM.md).

- [vnm-civ](https://github.com/jarektkaczyk/vnm-civ) by Jarek Tkaczyk (MIT), via pol-civ.
- [usaciv](https://karpathy.ai/usaciv/) by Andrej Karpathy (MIT).

The licence covers the code. The data belong to their publishers. OpenStreetMap data is © OpenStreetMap contributors, ODbL.

## Tác giả dự án

VNciv là dự án của **sycule**. [OrangeCloud](https://orangecloud.vn) · [LinkedIn](https://www.linkedin.com/in/sycule) · [Buy Me a Coffee](https://buymeacoffee.com/sycule)
