# Giao thông trên VNciv

Mở **Giao thông** trên thanh công cụ. Chọn đầu mối để xem thông tin, mô hình 3D minh họa và các kết nối có dữ liệu. **Xem lịch tàu lưu trữ** mở bản lưu 22/09/2026. **Xem mô phỏng Đà Nẵng** hiển thị kịch bản học tập qua Huế, Lăng Cô và Đà Nẵng.

Chọn một đường bay trên bản đồ hoặc trong danh sách để xem đường nối thẳng, hướng bay và mã sân bay ở hai đầu. Chạm vào thẻ sân bay để mở chi tiết tuyến. Mỗi hãng có màu riêng. Khi nhiều hãng nối cùng một cặp sân bay, bản đồ tổng quan tách các đường sát nhau để vẫn phân biệt được từng hãng.

Bấm ghim sân bay để mở các kết nối nội địa của Vietnam Airlines, Vietjet và Vietravel Airlines ngay trên bản đồ. Mỗi chiều có mũi tên theo màu hãng. Bản đồ dùng lịch đã xác minh của ngày được chọn nếu có. Khi chưa có lịch hiện hành, sân bay có dữ liệu OpenFlights sẽ hiện bản lưu với mốc tháng 06/2014 ghi ngay trên bản đồ. Chọn tên sân bay trong thẻ để mở chi tiết **Đến** và **Đi từ** cùng bộ lọc hãng. **Xem các tuyến trên bản đồ** thu bảng thông tin và giữ bộ lọc khi chia sẻ.

## Kết quả đối chiếu

| Dữ liệu | Phạm vi hiện có | Nguồn |
| --- | --- | --- |
| Sân bay dân dụng | 22 sân bay có đánh dấu lịch hành khách và 4 sân bay dân dụng khác trong danh mục. Long Thành hiện trạng ghi theo bản nguồn. | [OurAirports, bản ghim](https://github.com/davidmegginson/ourairports-data/tree/a72143c0bce3040286c5fef33d944bb083277d21) |
| Đường bay lịch sử | 118 tuyến một chiều bay thẳng qua 19 sân bay, loại các bản ghi liên danh. Bản lưu tháng 06/2014 gồm Vietnam Airlines, Vietjet và Jetstar Pacific. | [OpenFlights / Airline Route Mapper](https://raw.githubusercontent.com/jpatokal/openflights/ca55d419b8897f9e12891a9cc0ab4bc45c8b7346/data/routes.dat) · [Giấy phép ODbL](https://raw.githubusercontent.com/jpatokal/openflights/ca55d419b8897f9e12891a9cc0ab4bc45c8b7346/data/LICENSE) |
| Danh mục ga | 174 ga và điểm dừng trên trục Bắc–Nam, cộng 26 điểm từ lịch các tuyến khác. | [VNrails, dữ liệu Tết 2026](https://github.com/micti/VR/blob/12da365cc258e4f7406a679bce276592867b2845/public/data/tet_2026_min.json) · [VietnamRailwayData](https://github.com/elpwc/VietnamRailwayData/tree/343f7d970732a8793694cac54d090655dc4eb43f/VNR/timetables) |
| Vị trí ga | 19 điểm neo, 119 vị trí ước tính theo lý trình và 62 mục chỉ có tên. Có 134 đoạn ray nối được. | [Natural Earth · Railroads](https://github.com/nvkelso/natural-earth-vector/blob/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_10m_railroads.geojson) |
| Lịch tàu | 52 hành trình lưu vào 22/09/2026. Chỉ giữ các điểm dừng trong nước khi đọc lịch liên vận. | [VietnamRailwayData · CC BY 4.0](https://github.com/elpwc/VietnamRailwayData/tree/343f7d970732a8793694cac54d090655dc4eb43f/VNR/timetables) |

Nội Bài thuộc Hà Nội và sân bay Cần Thơ thuộc thành phố Cần Thơ. Hai mã tỉnh bị gán qua ô lưới sát ranh đã được sửa trong cả danh mục giao thông và lớp hạ tầng. Bộ ảnh 3D mang tính minh họa. Danh mục nguồn có thể cập nhật sau thời điểm bản đồ được dựng.

Danh mục ga bao gồm các điểm giữ vai trò trung gian trong dữ liệu lý trình. Việc một ga có mặt trong danh mục không xác nhận có tàu khách dừng tại đó trong ngày. Bản đồ xấp xỉ vị trí trên các đoạn ray có dữ liệu. Không vẽ vị trí tàu đang chạy ở đoạn thiếu hình học.

## Lịch hiện hành

`web/data/transport-schedules.json` chứa lịch hiện hành, lịch lưu trữ và dữ liệu minh họa. Bản lưu tháng 9 và kịch bản Đà Nẵng có nhãn riêng. Bộ lọc lịch hiện hành chỉ hiện mục có nguồn và nằm trong thời hạn được cung cấp.

**Xem đường bay lịch sử** đọc tệp [transport-air-history.json](../web/data/transport-air-history.json) riêng. Bản lưu OpenFlights ghi các kết nối cấp sân bay đến tháng 06/2014 và không có giờ bay hoặc thông tin nhà ga. Để tạo lại tệp, chạy `python scripts/prepare_air_route_history.py routes.dat` từ bản nguồn đã ghim.

Bản kèm dự án chưa có lịch hiện hành. Môi trường Cloud đã trả HTTP 403 khi truy cập các trang để kiểm tra ngày hiệu lực. Nguồn dùng để đối chiếu gồm [Vietnam Airlines](https://www.vietnamairlines.com/), [Vietjet](https://www.vietjetair.com/), [Vietravel Airlines](https://www.vietravelairlines.com/) và [Đường sắt Việt Nam](https://dsvn.vn/).

### Nhập một bản lịch có nguồn

```sh
python scripts/import_transport_schedules.py snapshot.json --validate-only
python scripts/import_transport_schedules.py snapshot.json
```

Tệp JSON có `asOf` theo ISO, `carriers` là bảng mã hãng và tên cho các hãng ngoài VN, VJ, VU, cùng hai mảng `air` và `rail`. Mỗi bản ghi cần `fromDate`, `toDate`, URL HTTPS `source`, và tùy chọn `days` từ 0 cho Chủ nhật đến 6 cho Thứ bảy.

- Mỗi mục `air` là một chuyến có `carrier`, `flight`, IATA `from` và `to`, cùng giờ `departure` và `arrival`. Giao diện nhóm tuyến theo hãng và chiều bay, rồi liệt kê từng chuyến khi mở chi tiết tuyến.
- Các trường tùy chọn `fromTerminal` và `toTerminal` dùng mã nhà ga theo bản lịch, ví dụ `T1`. Chi tiết chuyến chỉ hiển thị nhà ga mà nguồn cung cấp.
- Mỗi mục `rail` có `id` và danh sách `stops` theo thứ tự. Mỗi điểm dừng có `station`, `arrival`, `departure`. Giờ là số phút theo múi giờ Việt Nam kể từ đầu ngày khai thác, cộng 1440 mỗi khi qua nửa đêm.

Nguồn cần cho phép sử dụng lịch trên bản đồ. Lệnh kiểm tra mã sân bay, ga, hãng, nguồn, ngày và thời gian trước khi thay bản đang dùng. Bản cập nhật giữ lại tập lưu trữ và minh họa.

## Tạo lại và kiểm thử

```sh
python scripts/prepare_transport_catalog.py airports.csv tet_2026_min.json VNR/timetables
python scripts/build_transport_map.py ne_10m_railroads.geojson
blender -b --factory-startup --python-exit-code 1 --python scripts/render_transport_models.py
node --test tests/transport.test.mjs
uv run python -m unittest discover -s tests
uv run python -m pipeline check
```
