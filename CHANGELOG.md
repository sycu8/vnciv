# Nhật ký cập nhật VNciv

Ghi lại các thay đổi của bản đồ, các mốc dữ liệu và ảnh chụp từ giao diện. [Giới thiệu VNciv](README.md) · [Mở bản đồ công khai](https://vnciv.orangecloud.vn/)

## 18/12/2026 · VNciv Data Platform v1.4.0

- **Số liệu theo năm.** [Cổng nhà phát triển](https://vnciv.orangecloud.vn/developers#annual) cho phép so sánh các năm từ 2006 đến 2026. Truy vấn cả nước hoặc một trong 34 địa bàn hiện nay qua `GET /api/v1/annual` và `get_annual_series`.
- **Phạm vi dữ liệu.** Mỗi chỉ tiêu có khoảng năm riêng. Số liệu năm 2025 còn sơ bộ, năm 2026 mới có một phần. Giá trị thiếu được giữ là `null`. Với Hà Nội và Phú Thọ năm 2006–2007, xem các địa bàn cũ trong `annual.preTransfer` của API lịch sử. [Phương pháp tổng hợp](atlas/README.md)
- **Quản trị.** Cloudflare Access bảo vệ `/admin` và các đường dẫn con. Báo cáo chỉ đọc thống kê lượt gọi REST, MCP và lỗi theo dự án trong 1, 7 hoặc 30 ngày. Các truy vấn công khai vẫn dùng được khi không có khóa.
- **Tích hợp.** Cập nhật [SDK JavaScript, Python và C#](web/sdk/), [OpenAPI](web/docs/openapi.json), [hướng dẫn tiếng Việt](https://vnciv.orangecloud.vn/docs/api/vi/) và [hướng dẫn tiếng Anh](https://vnciv.orangecloud.vn/docs/api/).

<a name="ban-xem-truoc-do-thi-va-duong-vanh-dai"></a>

## 01/12/2026 · Bản xem trước đô thị và đường vành đai

Bản mẫu dành cho Hà Nội, TP.HCM, Hải Phòng và Đà Nẵng nằm trên nhánh `chatgpt/vnciv-city-ring-roads`. [Nhánh xem trước](https://github.com/sycu8/vnciv/tree/chatgpt/vnciv-city-ring-roads) · [Commit kiểm thử](https://github.com/sycu8/vnciv/commit/c7479746e86cc60d4014d77c898381b057ba9bdf)

- **Mỗi đô thị có một dáng riêng.** Hà Nội có dãy nhà ống mái ngói và cụm cao tầng gọn. TP.HCM có các cụm tháp kính cao hơn. Hải Phòng có mái xưởng thấp, còn Đà Nẵng có nhà sáng màu và tháp ven biển. Các ô cao tầng tập trung ở lõi đô thị và vùng xây dựng dày liền kề.
- **Vành đai 3 trong lớp Đường bộ.** Bản mẫu hiển thị 5 đoạn tại Hà Nội và 9 đoạn tại TP.HCM được ghi nhận là đã thông xe trong bản trích OpenStreetMap ngày 27/11/2026. Bấm vào đoạn để xem tình trạng, mốc dữ liệu và nguồn. Hình tuyến gần đúng theo lưới lục giác. [Bản trích dùng để dựng bản mẫu](https://github.com/sycu8/vnciv/blob/332ceefee05af159185afabe8d0d21a533ac6d5b/web/data/infrastructure.json)
- **Đoạn đang xây dựng có kiểu nét đứt.** Kiểu hiển thị đã được thử bằng dữ liệu minh họa. Các đoạn đang xây dựng và các tuyến còn lại cần nguồn xác minh trước khi bổ sung vào bản đồ.
- **Đã kiểm thử ở 390 px và 1440 px.** Thẻ tuyến trên điện thoại lấy chiều cao theo nội dung để chừa chỗ cho bản đồ. [Kết quả CI của bản xem trước](https://github.com/sycu8/vnciv/actions/runs/46584859888)

![Bốn ảnh bản xem trước cho Hà Nội, TP.HCM, Hải Phòng và Đà Nẵng, xếp theo thứ tự từ trái sang phải, từ trên xuống dưới](docs/screenshots/city-ring-roads/four-city-preview.webp)

*Ảnh chụp từ nhánh xem trước. Các nét vàng ở Hà Nội và TP.HCM là những đoạn Vành đai 3 có trong bản trích.* [Xem thẻ Vành đai 3 Hà Nội trên điện thoại](docs/screenshots/city-ring-roads/hanoi-ring-road-mobile.webp)

## 01/12/2026 · Hồ sơ thống kê và bản đồ giao thông

### Hồ sơ tỉnh, thành và cả nước

- **35 chỉ tiêu cho 34 tỉnh, thành.** Hồ sơ hiển thị năm và nguồn, bổ sung diện tích, mật độ, tỷ lệ dân thành thị, thông tin trước sắp xếp và chuỗi dân số 2020–2025. [Mở hồ sơ TP.HCM](https://vnciv.orangecloud.vn/#state=79)
- **Trang Cả nước.** Bổ sung 24 chỉ tiêu từ Niên giám 2025, GDP theo khu vực kinh tế, sản lượng của 10 nhóm cây trồng và danh sách mở nhanh từng địa phương. GDP cả nước công bố và tổng GRDP địa phương được ghi riêng. [Mở trang Cả nước](https://vnciv.orangecloud.vn/#pedia=Country%20overview)
- **Bảng xếp hạng và nông sản.** Bảng Tổng GRDP hiển thị đúng chỉ tiêu và đơn vị đồng Việt Nam. Cà phê, hồ tiêu, điều, cao su và chuối có số cả nước trong nguồn đã đối chiếu. Bảng ghi rõ những ô địa phương thiếu số liệu công bố.

![Trang Cả nước trong Niên giám với các thẻ chỉ tiêu và chuỗi dân số từ 2020 đến 2025](docs/screenshots/overview/national-profile.webp)

### Hàng không và đường sắt

- **Một chạm để xem kết nối sân bay.** Màu phân biệt hãng và mũi tên chỉ hướng. Khi chọn một tuyến, bản đồ vẽ đường nối thẳng và hiện tên, mã sân bay ở hai đầu. Bộ lọc và danh sách nằm trong thẻ chi tiết. [Thử với sân bay Vinh](https://vnciv.orangecloud.vn/#transport=historical%3D1%26hub%3Dairport-VII%26map%3D1%26quick%3D1%26auto%3D1)
- **26 sân bay dân dụng có mô hình 3D.** Gán Nội Bài vào Hà Nội và sân bay Cần Thơ vào TP Cần Thơ.
- **Bản lưu đường bay.** Bản OpenFlights tháng 06/2014 có 118 tuyến một chiều qua 19 sân bay. Chế độ một chạm hiện các tuyến lưu trữ của Vietnam Airlines và Vietjet. Giao diện cũng hỗ trợ lịch Vietravel Airlines khi có dữ liệu được xác minh.
- **Danh mục 200 ga và điểm dừng.** Có 138 vị trí hiển thị trên bản đồ. Bản lưu ngày 22/09/2026 gồm 52 hành trình. Vị trí tàu được ước tính theo lịch trên các đoạn ray có dữ liệu.
- **Nguồn và hiệu lực lịch.** Bộ nhập kiểm tra nguồn cùng ngày hiệu lực. Kịch bản mô phỏng Đà Nẵng có nhãn riêng và lịch khai thác hiện hành của ba hãng còn thiếu nguồn đã xác minh. [Phạm vi và nguồn giao thông](docs/TRANSPORT.md)

![Bản đồ các tuyến đến và đi từ Vinh trong bản lưu OpenFlights tháng 6 năm 2014, kèm danh sách theo hãng và chiều bay](docs/screenshots/overview/archived-flight-routes.webp)

### Kiểm thử và triển khai

Đã kiểm tra hồ sơ và giao thông trên điện thoại và máy tính bằng cả tiếng Việt và tiếng Anh. CI đạt các bước kiểm thử, dữ liệu, bản dịch và liên kết nguồn. Khi xem trước tệp GitHub bị giới hạn, trình kiểm tra đọc tệp nguồn ở cùng mã commit. [Kết quả CI](https://github.com/sycu8/vnciv/actions/runs/46577856855)

Cloudflare ghi nhận bản production `52e8167` nhận 100% lưu lượng tại thời điểm triển khai. Yêu cầu kiểm tra HTTP công khai từ GitHub Actions gặp thử thách xác minh của Cloudflare. [Kết quả triển khai](https://github.com/sycu8/vnciv/actions/runs/46577873133/job/142405092134)

## 30/11/2026 · Thư viện 3D cho các địa điểm nổi bật

Mở rộng từ 6 lên **128 địa điểm** ở cả 34 tỉnh, thành. Mỗi địa phương có từ 3 đến 6 địa điểm, từ công trình kiến trúc và di tích đến cảnh quan tự nhiên.

- **Thư viện trong thẻ tỉnh, thành.** Bấm ảnh xem trước để mở thẻ song ngữ và phóng tới địa điểm. Có thể tìm tên tiếng Việt có dấu hoặc không dấu và chia sẻ liên kết mở thẳng thẻ.
- **Hiển thị theo mức thu phóng.** Ở tầm vùng, bản đồ dùng ghim. Khi phóng gần trong chế độ Địa hình, ghim chuyển thành mô hình 3D góc nhìn cố định. Địa điểm đã chọn vẫn hiện mô hình ở cận cảnh trên lớp số liệu.
- **Chùa Hang Châu Đốc.** Thêm mô hình riêng minh họa mái chùa, bậc đá và sườn Núi Sam. [Mở Chùa Hang trên bản đồ](https://vnciv.orangecloud.vn/#landmark=chua-hang-chau-doc)

![Thẻ TP.HCM hiển thị sáu mô hình địa điểm, gồm Nhà thờ Đức Bà Sài Gòn và Landmark 81](docs/screenshots/landmark-atlas/tp-hcm-dia-diem.jpg)

| Địa phương | Ảnh thư viện | Ảnh chi tiết | Mở trên bản đồ |
| --- | --- | --- | --- |
| TP.HCM | [6 địa điểm](docs/screenshots/landmark-atlas/tp-hcm-dia-diem.jpg) | [Landmark 81](docs/screenshots/landmark-atlas/landmark-81.jpg) | [Landmark 81](https://vnciv.orangecloud.vn/#landmark=landmark-81) |
| Hà Nội | [5 địa điểm](docs/screenshots/landmark-atlas/ha-noi-dia-diem.jpg) | [Tháp Rùa](docs/screenshots/landmark-atlas/thap-rua.jpg) | [Tháp Rùa](https://vnciv.orangecloud.vn/#landmark=thap-rua) |
| Đà Nẵng | [5 địa điểm](docs/screenshots/landmark-atlas/da-nang-dia-diem.jpg) | [Cầu Rồng](docs/screenshots/landmark-atlas/cau-rong.jpg) | [Cầu Rồng](https://vnciv.orangecloud.vn/#landmark=cau-rong) |

Ảnh chụp ở 1440 × 1050 px. Đã xác nhận 16 ảnh xem trước tải được và ba mô hình ví dụ xuất hiện khi chọn. Các mô hình và vị trí ghim mang tính minh họa. [Mã nguồn đã triển khai](https://github.com/sycu8/vnciv/commit/ae0ac6758991dd2853876bdaa56ba4486f6d8bd4) · [CI](https://github.com/sycu8/vnciv/actions/runs/46377323042) · [Triển khai Cloudflare](https://github.com/sycu8/vnciv/actions/runs/46377347457)
