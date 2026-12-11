# Danh mục màn hình và điều hướng

Các đường dẫn dưới đây là hợp đồng thiết kế đề xuất. `:id` là định danh ổn định, không dùng IP. Vai trò và phạm vi dữ liệu tuân theo [đặc tả](../requirements/specification.md).

## Website khách

| Mã | Đường dẫn | Nội dung và hành động chính | Đi tới |
|---|---|---|---|
| P01 | `/` | Cảnh chef, món nên thử, tìm vị, Omakase, video, đánh giá, địa chỉ | Thực đơn/đặt bàn ngay đầu trang |
| P02 | `/thuc-don` | Tìm có/không dấu; lọc loại, nước dùng, cay, giá, còn bán; chọn hai món so sánh | Chi tiết món |
| P03 | `/thuc-don/:slug` | Ảnh nhiều góc, giá/tùy chọn, hương vị, dị ứng, công thức công khai | Đặt bàn hoặc quay lại bộ lọc |
| P04 | `/omakase` | Hình thức, ghế, thời lượng, giá/người, khung giờ, dị ứng | Đặt bàn có sẵn loại chỗ |
| P05 | `/dat-ban` | Ngày/giờ/số khách/khu vực → liên hệ/yêu cầu → rà soát → gửi | Kết quả có mã riêng |
| P06 | `/tra-cuu-dat-ban` | Nhập mã riêng; trạng thái, ngày giờ, liên hệ hỗ trợ | Chi tiết lịch của người có mã |
| P07 | `/cau-chuyen`, `/thu-vien` | Nội dung quán, ảnh và video có phụ đề, tóm tắt | Thực đơn/đặt bàn |
| P08 | `/ghe-quan` | Địa chỉ sao chép, giờ từng ngày, nghỉ, gửi xe, liên hệ, chỉ đường, không gian | Đặt bàn |
| P09 | `/danh-gia` | Sao và phân bố chỉ từ bài đã công bố, phản hồi nhà hàng | Mẫu đánh giá bằng mã lượt riêng |
| P10 | `/viet-danh-gia` | Xác thực mã, sao, tiêu chí tùy chọn, nhận xét, xem trước ảnh | Kết quả chờ kiểm duyệt |

Mã bí mật nhập qua biểu mẫu, không đưa vào sự kiện phân tích hoặc nhật ký URL. Kết quả đặt bàn phải ghi rõ “Chờ xác nhận”, không hiển thị như đã giữ chỗ. Khi hết khung giờ, giữ dữ liệu liên hệ và đề xuất chọn lại giờ.

## Tài khoản, phục vụ và thu ngân

| Mã | Đường dẫn | Vai trò | Nội dung và hành động |
|---|---|---|---|
| U01 | `/dang-nhap` | Nội bộ | Đăng nhập; tài khoản khóa/lỗi; chuyển vai trò; đổi mật khẩu lần đầu |
| U02 | `/tai-khoan` | Nội bộ | Hồ sơ, ảnh, liên hệ, mật khẩu, ca hiện tại |
| U03 | `/cai-dat-ca-nhan` | Nội bộ | Sáng/tối/hệ thống, âm báo, cỡ chữ bếp, giảm chuyển động |
| U04 | `/thong-bao` | Nội bộ | Danh sách đúng quyền; mở đối tượng; đánh dấu đã đọc |
| S01 | `/phuc-vu/ca` | Phục vụ | Mở ca, việc đang nhận, bàn giao, tổng kết, tiền cuối ca/chênh lệch |
| S02 | `/phuc-vu/so-do` | Phục vụ | Khu vực, sơ đồ/thẻ, trạng thái bàn và nhãn lịch sắp tới; mở/nhận/dọn bàn |
| S03 | `/phuc-vu/dat-ban` | Phục vụ | Lịch/danh sách hôm nay/ngày mai; xác nhận, đổi, hủy, vắng, nhận khách |
| S04 | `/phuc-vu/phien/:id` | Phục vụ | Khách, bàn, các lượt, nháp, tiến độ từng phần, chuyển/ghép, yêu cầu hủy |
| S05 | `/phuc-vu/phien/:id/goi-mon` | Phục vụ | Danh mục/tìm, lưới món, đơn nháp; tùy chọn/ghế/ghi chú; xác nhận giá rồi gửi |
| S06 | `/phuc-vu/cho-bung` | Phục vụ | Lọc khu vực, bàn; số phần sẵn sàng; chọn đúng phần và ghi đã bưng |
| C01 | `/thu-ngan/phien/:id` | Quyền thu | Lượt gọi, phần chưa xử lý, điều chỉnh, tổng, phương thức và tiền khách đưa |
| C02 | `/thu-ngan/yeu-cau/:id` | Quyền thu | QR mô phỏng, số tiền, hạn, trạng thái; nút xác nhận thu rõ đối tượng |
| C03 | `/thu-ngan/hoa-don/:id` | Quyền xem/in | Kết quả, bản in 80 mm/A4, nhãn mô phỏng, in lại mã gốc |
| C04 | `/thu-ngan/lich-su` | Phục vụ theo ca | Lọc ngày/ca/bàn/giao dịch; mở hóa đơn trong phạm vi được phép |

Máy tính ở S05 dùng ba vùng: danh mục/tìm kiếm → lưới món → đơn bàn. Điện thoại dùng lưới món và thanh mở đơn cố định. Nút “Gửi bếp” nằm trong đơn nháp; “Đã bưng” ở danh sách sẵn sàng; “Xác nhận đã thu …” chỉ ở thu ngân.

## Bếp

| Mã | Đường dẫn | Nội dung và hành động |
|---|---|---|
| K01 | `/bep/hang-cho` | FIFO; giờ gửi/phút chờ; bàn/lượt/ghi chú dị ứng; lọc trạm/khu/món; nhận từng phần |
| K02 | `/bep/viec-cua-toi` | Đang nấu, người nhận/giờ; báo một hoặc nhiều phần sẵn sàng; bàn giao |
| K03 | `/bep/quay-ra-mon` | Các phần sẵn sàng chưa bưng, bàn đích và giờ ra; đã giao biến khỏi hàng |
| K04 | `/bep/lich-su` | Phiếu, phần, trạng thái, thời gian, người nhận/bưng/hủy |
| K05 | `/bep/kho` | Định mức, khả dụng, nguyên liệu giới hạn và món bị ảnh hưởng |
| K06 | `/bep/trang-thai-ban` | Tạm hết món/topping/biến thể, lý do/dự kiến; mở lại có giới hạn |
| K07 | `/bep/gop-y` | Tạo góp ý gắn món/ca/nguyên liệu; theo dõi phản hồi và áp dụng |

K01–K03 có toàn màn hình, cỡ chữ lớn và tùy chọn âm lượng. Chữ/biểu tượng thể hiện trạng thái khi tắt âm. Nhận phần đã bị người khác nhận phải báo ai đang phụ trách và làm mới phần đó.

## Quản trị

| Mã | Đường dẫn | Nội dung và hành động |
|---|---|---|
| A01 | `/quan-tri` | Tiền đã thu, giá trị bàn mở, khách, bàn cần phục vụ, bếp chậm, chờ bưng, kho thấp; bấm số mở chi tiết |
| A02 | `/quan-tri/mat-bang` | Khu, bàn, sức chứa, hình/vị trí/xoay, ghép, đặt trước, tạo hàng loạt và xem trước mã |
| A03 | `/quan-tri/thiet-bi` | Mã máy/IP/mạng, trạng thái, ghép bàn và lịch sử, cảnh báo IP trùng |
| A04 | `/quan-tri/thuc-don` | Nhóm, món, giá theo thời điểm, ảnh, tùy chọn, lịch bán, món nổi bật/mùa |
| A05 | `/quan-tri/cong-thuc` | Phiên bản, dòng nguyên liệu, định mức, bước nấu, ảnh mẫu, duyệt áp dụng |
| A06 | `/quan-tri/kho` | Nguyên liệu/đơn vị/nhà cung cấp, nhập, kiểm kê, hao hụt, biến động, truy nguồn |
| A07 | `/quan-tri/dat-ban` | Toàn bộ lịch và xử lý ngoại lệ theo quyền |
| A08 | `/quan-tri/nhan-su` | Tìm mã/tên/vai trò; cấp/khóa, đặt lại đăng nhập, quyền hành động |
| A09 | `/quan-tri/ca` | Mẫu ca, người trong ca, bàn giao, tiền/chênh lệch |
| A10 | `/quan-tri/hoa-don` | Tra cứu, bản gốc, yêu cầu/duyệt điều chỉnh liên kết |
| A11 | `/quan-tri/bao-cao` | Ngày/tháng/món/topping/phương thức/bàn/giờ/bếp/kho/ca; bảng, biểu đồ, CSV |
| A12 | `/quan-tri/noi-dung` | Logo, hero, video, địa chỉ/giờ/nghỉ, Omakase; nháp, xem trước di động, xuất bản |
| A13 | `/quan-tri/danh-gia` | Duyệt/ẩn có lý do, trả lời công khai, thống kê bài đã công bố |
| A14 | `/quan-tri/cai-dat` | Mốc ngày, giữ/dọn bàn, phí, mẫu in, ngưỡng kho, quyền duyệt |
| A15 | `/quan-tri/nhat-ky` | Lọc người/giờ/đối tượng/hành động; xem thay đổi và lý do |
| A16 | `/quan-tri/gop-y` | Tiếp nhận, phản hồi, theo dõi đề xuất bếp và sự cố phục vụ |

## Luồng điều hướng chính

```mermaid
flowchart LR
  Home[Trang chủ] --> Menu[Thực đơn / chi tiết]
  Home --> Booking[Đặt bàn]
  Menu --> Booking
  Booking --> Lookup[Kết quả / tra cứu]
  Schedule[Lịch nội bộ] --> Floor[Sơ đồ / nhận khách]
  Floor --> Session[Phiên bàn / gọi món]
  Session --> Queue[Bếp chờ nhận]
  Queue --> Cooking[Đang nấu]
  Cooking --> Pass[Quầy ra món]
  Pass --> Served[Phục vụ xác nhận bưng]
  Served --> Checkout[Thu ngân]
  Checkout --> Invoice[Hóa đơn / chờ dọn]
  Invoice --> Floor
  Report[Báo cáo tháng] --> Day[Ngày kinh doanh]
  Day --> Invoice
  Invoice --> Session
```

## Hướng mỹ thuật và trạng thái dùng chung

Đề xuất bảng màu: than `#171614`, giấy gạo `#F5EFE3`, hổ phách `#D8A24A`, đỏ son `#A93226`. Màu là định hướng, cần đo tương phản khi triển khai; chữ nhỏ không dùng vàng trên nền trắng. Tiêu đề serif có dấu Việt, nội dung sans-serif rõ số; chọn phông và ghi giấy phép trước đóng gói.

Hero có bốn nhịp: vào quầy → kéo sợi → múa mì → ra tô. Bố trí CTA ngoài vùng canvas để luôn tương tác được. Tay/vai/khuỷu/thân/đầu phối hợp; sợi mì có độ rủ, khối và độ trễ. Rê chuột/kéo ngang đổi góc nhẹ, không chặn cuộn dọc. Có xem lại, tạm dừng, bật âm; chạm tô mở đúng món. Dừng khi ngoài vùng nhìn; thiết bị yếu/WebGL lỗi/giảm chuyển động dùng ảnh cùng cảnh, không mất nội dung.

Mỗi màn hình dữ liệu có: đang tải, rỗng, không có kết quả lọc, lỗi đọc, lỗi lưu giữ dữ liệu đã nhập, mất mạng và giờ cập nhật cuối. Hành động chưa có xác nhận hiển thị đang xử lý; gửi lại giữ mã yêu cầu cũ. Hộp thoại có tiêu điểm, nhãn, đóng bằng bàn phím và trả tiêu điểm về nút mở. Các bộ lọc được giữ khi quay lại từ trang chi tiết.

Báo cáo có bảng số đi cùng biểu đồ có nhãn; không cộng chỉ số số khách bằng cách đếm dòng món. Màn hình dữ liệu minh họa gắn nhãn; không tự tạo nhận xét khách, địa chỉ hoặc tuyên bố nguyên liệu như thông tin thật.
