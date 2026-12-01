# Nhật ký cập nhật VNciv

## 01/12/2026 · Hồ sơ thống kê và bản đồ giao thông

### Hồ sơ tỉnh, thành và cả nước

- Cả **34 tỉnh, thành** có hồ sơ hiển thị 35 chỉ tiêu, kèm năm và nguồn. Bổ sung diện tích, mật độ, tỷ lệ dân thành thị, thông tin trước sắp xếp và dân số từng năm từ 2020 đến 2025. [Xem hồ sơ TP.HCM](https://vnciv.orangecloud.vn/#state=79)
- Trang **Cả nước** có thêm 24 chỉ tiêu từ Niên giám 2025, GDP theo khu vực kinh tế, 10 nhóm cây trồng và danh sách mở nhanh hồ sơ từng tỉnh, thành. Ghi riêng GDP công bố và tổng GRDP của các địa phương. [Mở trang Cả nước](https://vnciv.orangecloud.vn/#pedia=Country%20overview)
- Sửa bảng xếp hạng Tổng GRDP để hiển thị đúng chỉ tiêu và đơn vị đồng Việt Nam. Bảng cây trồng ghi rõ trường hợp địa phương không có trong bảng hoặc chỉ có số cả nước. Năm nhóm hiện chỉ có số cả nước trong bộ nguồn đã đối chiếu gồm cà phê, hồ tiêu, điều, cao su và chuối.

### Hàng không và đường sắt

- Thêm mô hình 3D cho **26 sân bay dân dụng** trong danh mục đã đối chiếu. Sửa cách gán địa phương để Nội Bài thuộc Hà Nội và sân bay Cần Thơ thuộc TP Cần Thơ.
- **Bấm ghim sân bay một lần** để xem các tuyến đến và đi. Màu đường phân biệt hãng, mũi tên thể hiện một hoặc hai chiều. Khi chọn một tuyến, bản đồ vẽ đường nối thẳng và hiện tên, mã sân bay ở hai đầu. Danh sách và bộ lọc nằm trong thẻ chi tiết. [Xem ví dụ sân bay Vinh](https://vnciv.orangecloud.vn/#transport=historical%3D1%26hub%3Dairport-VII%26map%3D1%26quick%3D1%26auto%3D1)
- Bổ sung bản lưu OpenFlights tháng 06/2014 với **118 tuyến một chiều qua 19 sân bay**. Chế độ một chạm có tuyến lưu trữ của Vietnam Airlines và Vietjet. Giao diện hỗ trợ Vietravel Airlines.
- Mở danh mục **200 ga và điểm dừng**, với 138 vị trí hiển thị trên bản đồ. Bản lưu ngày 22/09/2026 có 52 hành trình và vị trí đoàn tàu ước tính theo lịch trên các đoạn ray có dữ liệu. [Nguồn và phạm vi dữ liệu](docs/TRANSPORT.md)
- Bộ nhập lịch kiểm tra nguồn và ngày hiệu lực. Lịch khai thác hiện hành của ba hãng còn thiếu nguồn đã xác minh. Kịch bản mô phỏng Đà Nẵng có nhãn riêng.

### Kiểm thử và phát hành

- CI đã xanh, gồm kiểm thử tự động, kiểm tra dữ liệu, bản dịch và liên kết nguồn. Khi GitHub giới hạn trang xem trước, CI kiểm tra trực tiếp tệp nguồn ở cùng mã commit. Hồ sơ và bản đồ đã được kiểm thử trên điện thoại và máy tính, bằng tiếng Việt và tiếng Anh. [Kết quả CI](https://github.com/sycu8/vnciv/actions/runs/46577856855)
- Cloudflare xác nhận bản production `52e8167` nhận 100% lưu lượng. Kiểm tra HTTP công khai từ GitHub Actions gặp thử thách xác minh của Cloudflare. [Kết quả triển khai](https://github.com/sycu8/vnciv/actions/runs/46577873133/job/142405092134)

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
