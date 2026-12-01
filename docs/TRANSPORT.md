# Giao thông trên VNciv

Mở **Giao thông** trên thanh công cụ rồi chọn **Xem mô phỏng Đà Nẵng**. Bảng điều khiển có sáu công tắc riêng cho sân bay, ba hãng bay, nhà ga và tàu. Chọn DAD để lọc chiều đến hoặc đi. Chọn ga Đà Nẵng và chuyến DEMO-01 để chạy từ Huế qua Lăng Cô. Kéo đồng hồ tới 09:02 để xem thời gian dừng ở Lăng Cô. DEMO-02 minh họa cách hiển thị chuyến qua nửa đêm.

## Dữ liệu địa điểm

- 22 sân bay sử dụng điểm chiếu của danh mục hành khách OurAirports đã có trong VNciv. Mã tỉnh, thành trong lớp mới dùng danh mục đã đối chiếu theo mã IATA. Nội Bài thuộc Hà Nội và sân bay Cần Thơ thuộc thành phố Cần Thơ. Mô hình minh họa khu hành khách. [OurAirports](https://github.com/davidmegginson/ourairports-data)
- 19 ga đại diện trên trục Bắc–Nam dùng tọa độ sơ đồ. Các đoạn nối được trích từ Natural Earth và lưu dưới dạng đường gấp khúc. Danh mục hiện có 15 đoạn nối. Các khoảng đứt không được nối bằng đường thẳng. [Natural Earth · Railroads](https://github.com/nvkelso/natural-earth-vector/blob/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_10m_railroads.geojson)

## Lịch công bố và dữ liệu minh họa

`web/data/transport-schedules.json` giữ hai tập riêng biệt. Tập `demo` chỉ mở qua nút mô phỏng hoặc một liên kết chia sẻ của bản mô phỏng. Tập `published` hiện rỗng vì môi trường triển khai thử chưa truy cập được các trang công bố để đối chiếu tuyến và lịch. Nguồn dự kiến gồm [Vietnam Airlines](https://www.vietnamairlines.com/), [Vietjet](https://www.vietjetair.com/), [Vietravel Airlines](https://www.vietravelairlines.com/) và [Đường sắt Việt Nam](https://dsvn.vn/).

Mỗi mục lịch công bố cần `fromDate`, `toDate` theo dạng YYYY-MM-DD và `source` là URL HTTPS đến lịch đã đối chiếu. `days` có thể liệt kê các ngày khai thác từ 0 (Chủ nhật) tới 6 (Thứ bảy). Giá trị thời gian dùng giờ Việt Nam. Nhà cung cấp cần cho phép sử dụng dữ liệu lịch trên bản đồ.

- `published.air` nhận `carrier` (VN, VJ hoặc VU), `from` và `to` theo IATA. Mỗi mục là một chiều. Cung bay minh họa kết nối giữa các sân bay.
- `published.rail` nhận `id` và các `stops` theo thứ tự. Mỗi điểm dừng có `station` là ID ga, `arrival` và `departure` theo số phút từ đầu ngày chạy. Sau nửa đêm dùng giá trị từ 1440. Chuyến vẫn hiện trong danh sách khi chưa có đường ray cho một đoạn. Biểu tượng tàu đang chạy chỉ xuất hiện tại những đoạn nối có hình học.

## Tạo lại và kiểm tra

```sh
python scripts/build_transport_map.py /path/to/ne_10m_railroads.geojson
blender -b --factory-startup --python-exit-code 1 --python scripts/render_transport_models.py
node --test tests/transport.test.mjs
```
