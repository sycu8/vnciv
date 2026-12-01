# Nhật ký cập nhật VNciv

## 01/12/2026 · Hồ sơ tỉnh, thành và cả nước

- Thêm trang **Cả nước** với các chỉ tiêu chính, dân số 2020–2025, 10 nhóm cây trồng và danh sách 34 tỉnh, thành có liên kết mở bản đồ.
- Hồ sơ từng tỉnh, thành bổ sung diện tích, mật độ, tỷ lệ dân thành thị và 35 chỉ tiêu về dân số, kinh tế, đời sống, văn hóa, môi trường và PCI.
- Bổ sung 24 chỉ tiêu toàn quốc và cơ cấu GDP theo khu vực kinh tế từ Niên giám 2025. Các bảng ghi rõ khoảng giá trị cấp tỉnh, trường hợp chỉ có số cả nước và trường hợp địa phương không có trong bảng.
- Báo cáo Tổng GRDP hiển thị đúng bảng xếp hạng và đơn vị đồng Việt Nam.

## 01/12/2026 · Bản đồ giao thông

- Thêm lớp 3D cho 26 sân bay dân dụng trong danh mục đã đối chiếu. Sửa địa giới của Nội Bài và sân bay Cần Thơ.
- Mở danh mục 200 ga và điểm dừng. Có 138 vị trí trên bản đồ và 52 hành trình trong bản lưu lịch tàu 22/09/2026.
- Bổ sung bộ kiểm tra lịch công bố theo nguồn và ngày hiệu lực. Bản mô phỏng Đà Nẵng giữ nhãn riêng. [Nguồn và phạm vi dữ liệu](docs/TRANSPORT.md)
- Đường bay được chọn hiện thành đường nối thẳng theo màu hãng, có mũi tên và thẻ tên, mã sân bay ở hai đầu. Bảng giao thông thu lại khi chọn tuyến trên điện thoại.
- Bấm ghim sân bay để thấy mạng bay trong nước với mũi tên từng chiều. Danh sách đến, đi và bộ lọc nằm trong phần chi tiết. Bản lưu OpenFlights bổ sung 118 tuyến một chiều qua 19 sân bay đến tháng 06/2014.

## 30/11/2026 · Mô hình 3D cho các địa điểm nổi bật

VNciv mở rộng từ 6 lên **128 địa điểm tiêu biểu trên cả 34 tỉnh, thành phố**. Mỗi tỉnh, thành có từ 3 đến 6 địa điểm, từ công trình kiến trúc và di tích đến cảnh quan tự nhiên.

- **Thư viện 3D trong thẻ tỉnh, thành.** Mục **Địa điểm nổi bật** cho xem trước từng mô hình. Bấm vào ảnh để mở thẻ tiếng Việt hoặc tiếng Anh và phóng bản đồ tới địa điểm.
- **Tìm và chia sẻ.** Có thể tìm tên địa điểm bằng tiếng Việt có dấu hoặc không dấu và chia sẻ liên kết mở thẳng thẻ địa điểm.
- **Hiển thị trên bản đồ.** Lớp địa điểm dùng ghim ở mức thu phóng vùng và hiện mô hình 3D góc nhìn cố định khi đến gần trong chế độ **Địa hình**. Khi đang xem một lớp số liệu, địa điểm được chọn vẫn hiện mô hình ở mức thu phóng cận cảnh.
- **Chùa Hang Châu Đốc.** Mô hình riêng minh họa mái chùa, các bậc đá và sườn Núi Sam. [Mở Chùa Hang trên bản đồ](https://vnciv.orangecloud.vn/#landmark=chua-hang-chau-doc)

Các mô hình mang tính minh họa và vị trí ghim là gần đúng.

### Ảnh kiểm chứng trong VNciv

Ảnh chụp từ giao diện tiếng Việt ở 1440 × 1050 px trên bản mã nguồn đã triển khai. Với từng thành phố, ảnh thư viện cho thấy toàn bộ địa điểm trong thẻ. Ảnh chi tiết ghi lại bản đồ sau khi chọn và phóng to địa điểm. [Mã nguồn đã triển khai](https://github.com/sycu8/vnciv/commit/ae0ac6758991dd2853876bdaa56ba4486f6d8bd4)

#### TP.HCM

Thẻ thành phố có 6 địa điểm, gồm Nhà thờ Đức Bà Sài Gòn, Landmark 81, Bưu điện Trung tâm Sài Gòn, tháp Bitexco, hải đăng Vũng Tàu và bãi Đầm Trầu ở Côn Đảo. [Mở thẻ TP.HCM](https://vnciv.orangecloud.vn/#state=79)

![Bản đồ VNciv và thư viện sáu mô hình 3D của TP.HCM](docs/screenshots/landmark-atlas/tp-hcm-dia-diem.jpg)

[Ảnh khi chọn Landmark 81](docs/screenshots/landmark-atlas/landmark-81.jpg) · [Mở Landmark 81 trên bản đồ](https://vnciv.orangecloud.vn/#landmark=landmark-81)

#### Hà Nội

Thẻ thành phố có 5 địa điểm, gồm Lăng Chủ tịch Hồ Chí Minh, Tháp Rùa, Khuê Văn Các, cầu Long Biên và Nhà hát Lớn Hà Nội. [Mở thẻ Hà Nội](https://vnciv.orangecloud.vn/#state=01)

![Bản đồ VNciv và thư viện năm mô hình 3D của Hà Nội](docs/screenshots/landmark-atlas/ha-noi-dia-diem.jpg)

[Ảnh khi chọn Tháp Rùa](docs/screenshots/landmark-atlas/thap-rua.jpg) · [Mở Tháp Rùa trên bản đồ](https://vnciv.orangecloud.vn/#landmark=thap-rua)

#### Đà Nẵng

Thẻ thành phố có 5 địa điểm, gồm cầu Rồng, Chùa Cầu Hội An, Thánh địa Mỹ Sơn, cầu Vàng Bà Nà và Ngũ Hành Sơn. [Mở thẻ Đà Nẵng](https://vnciv.orangecloud.vn/#state=48)

![Bản đồ VNciv và thư viện năm mô hình 3D của Đà Nẵng](docs/screenshots/landmark-atlas/da-nang-dia-diem.jpg)

[Ảnh khi chọn cầu Rồng](docs/screenshots/landmark-atlas/cau-rong.jpg) · [Mở cầu Rồng trên bản đồ](https://vnciv.orangecloud.vn/#landmark=cau-rong)

### Kiểm thử

Đã xác nhận toàn bộ 16 ảnh trong ba thẻ thành phố tải được. Khi chọn Landmark 81, Tháp Rùa hoặc cầu Rồng, trình duyệt mở đúng thẻ chi tiết và vẽ mô hình trên bản đồ. [CI của bản cập nhật](https://github.com/sycu8/vnciv/actions/runs/46377323042) · [Triển khai Cloudflare](https://github.com/sycu8/vnciv/actions/runs/46377347457)
