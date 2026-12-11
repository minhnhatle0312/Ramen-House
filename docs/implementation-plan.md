# Thứ tự triển khai và điều kiện bàn giao

Kế hoạch ban đầu đã chuyển sang giai đoạn viết mã theo chỉ đạo tiếp theo của người dùng. Bảng bên dưới giữ các mốc mục tiêu; trạng thái mã nguồn thực tế và phần còn thiếu nằm trong [progress.md](progress.md). Chưa chạy kiểm thử trong giai đoạn viết code này. Thứ tự bám mục 19 của yêu cầu.

| Mốc | Phụ thuộc | Sản phẩm cần có | Điều kiện chuyển mốc |
|---|---|---|---|
| 0. Thiết kế | Yêu cầu gốc | Đặc tả, màn hình, luồng, dữ liệu, cấu trúc, API và danh mục tài sản | Các giả định được ghi rõ; đủ đường truy vết 19 mục |
| 1. Nền tảng | 0 | Monorepo, DB/migration/seed, auth/quyền, ca cơ bản, tokens UI, lỗi, audit, idempotency/outbox | Khóa tài khoản có hiệu lực; kiểm tra quyền server; giao dịch và chống lặp có nền tảng |
| 2. Khách | 1; nội dung/tài sản | Trang chủ chef và bản nhẹ, thực đơn/ảnh/tìm vị/so sánh, Omakase, đặt/tra bàn, video/địa chỉ/đánh giá | CTA dùng trước 3D; đặt tranh chấp không vượt chỗ; public không lộ dữ liệu nội bộ |
| 3. Phục vụ | 1–2 | Quản trị mặt bằng/thiết bị, mở phiên, nháp bền vững, nhiều lượt, giá chụp, chuyển/ghép | A03 có hai dòng Shoyu khác tùy chọn; thay giá không sửa lượt cũ |
| 4. Bếp/kho | 3 | Recipe phiên bản, giữ/xuất/nhả, FIFO, nhận phần, hoàn tất/bưng, khóa/mở bán | Tranh tô cuối và tranh nhận đều chỉ một người thành công; tổng phần luôn đúng |
| 5. Thu ngân | 4 | Quote, tiền mặt/QR mô phỏng, xác nhận, hóa đơn/in, điều chỉnh, chờ dọn | A03 238.000 đ; lỗi mạng/gửi lặp không nhân đôi thu/hóa đơn |
| 6. Quản trị/báo cáo | 2–5 | CMS hoàn chỉnh, nhân sự, bàn giao/tổng ca, ngày/tháng/drill-down/CSV, nhật ký, hồ sơ/theme | Báo cáo đối chiếu được chứng từ, tách mô phỏng; khôi phục DB và tệp thử thành công |
| 7. Bản sắc mở rộng | Bản đầu ổn định | Bản đồ vị, Omakase theo ghế/lượt, đồng hồ chất lượng mì | Mỗi tiện ích có luồng riêng, không phá đơn/kho/tài chính hiện tại |
| 8. Các mở rộng tiếp | Nhu cầu thực tế | Mẻ nước dùng, chờ bàn, dự báo, QR khách, chia hóa đơn, loyalty | Có đặc tả bổ sung và mô hình phân bổ trước khi phát triển |

Các màn quản trị tối thiểu cho dữ liệu được làm ngay trong mốc cần chúng: danh mục ở mốc 2, bàn ở mốc 3, công thức/kho ở mốc 4. Mốc 6 hoàn thiện quản trị tổng thể, không trì hoãn các chức năng nền tảng đến cuối.

## Kịch bản kiểm chứng dự kiến cho giai đoạn sau

| Mã | Yêu cầu | Tình huống | Kết quả cần chứng minh |
|---|---|---|---|
| T01 | R01–03 | Ba thiết bị đăng nhập khác vai trò; truy URL/API trái quyền; khóa người dùng | Cùng dữ liệu; từ chối đúng quyền; lịch sử người cũ còn |
| T02 | R04, R18 | Không WebGL, giảm chuyển động, mạng chậm, âm tắt | Vẫn xem giá/đặt bàn, fallback đồng nhất; không tự phát âm |
| T03 | R05–06 | Hai người xác nhận cùng bàn cùng giờ; đổi lịch thất bại | Một thành công; lịch cũ không mất khi đổi thất bại |
| T04 | R07–09 | Tìm không dấu, biến thể thêm trứng, đổi giá lúc nháp/sau gửi | Giá nháp cần xác nhận; giá đã chốt không đổi |
| T05 | R09, R19 | Gửi phiếu hai lần, mất phản hồi sau commit, tải lại | Một lượt/một phiếu/một bộ giữ; lấy lại đúng kết quả |
| T06 | R08, R12 | Hai bàn tranh một tô; hai món cùng dùng nước dùng | Không vượt kho; kiểm tra tổng toàn lượt |
| T07 | R11–12 | Hai bếp nhận cùng phần; hoàn tất một trong ba phần | Một người nhận; xuất một lần; số trạng thái cộng đủ ba |
| T08 | R10–12 | Hủy trước/sau nấu, phân công lại, chuyển/ghép bàn | Nhả hoặc hao hụt đúng; không xuất lại; giữ dấu vết và giá |
| T09 | R12 | Hết topping, nhập kho khi món khóa thủ công, kiểm kê dưới lượng giữ | Món cơ bản còn bán; khóa không tự mở; xung đột kiểm kê được xử lý |
| T10 | R13–14 | A03 đủ hai lượt; tạo/quét QR; bấm xác nhận lặp | 238.000 đ; chỉ xác nhận có quyền mới thu; một hóa đơn |
| T11 | R13 | Tạo QR rồi thêm/điều chỉnh đơn hoặc hết hạn | QR cũ không được xác nhận |
| T12 | R14 | Chốt còn món chưa giao; in lại; hoàn sau thanh toán | Chặn chốt chưa giải quyết; giữ hóa đơn gốc; chứng từ hoàn riêng |
| T13 | R15–16, R20 | Ca qua mốc ngày, đổi mốc, hoàn ở tháng sau | Ngày cũ bất biến; hoàn đúng ngày; mặt/mô phỏng tách |
| T14 | R16 | Lọc báo cáo, drill-down, CSV, ngày không giao dịch | Các tổng khớp, số khách không nhân theo dòng món, rỗng đúng nghĩa |
| T15 | R17–18 | Bài chờ duyệt/ẩn, chưa có đánh giá, thao tác bàn phím/di động | Sao chỉ từ bài công bố; trạng thái trống trung thực; thao tác đủ |
| T16 | R19 | SSE ngắt, phát lặp, cursor cũ, quyền bị thu hồi | Đồng bộ snapshot; không âm báo lặp; không nhận dữ liệu trái quyền |
| T17 | R01, R20 | Sao lưu rồi khôi phục môi trường riêng | Chứng từ, tệp, liên kết, số tồn và tổng báo cáo được đối chiếu |

Ưu tiên kiểm thử tích hợp cho transaction/tranh chấp và end-to-end cho A03. Kiểm thử đơn vị tập trung công thức tiền, tồn, ngày kinh doanh và chuyển trạng thái. Kiểm tra trực quan trên điện thoại/tablet/màn bếp và bản in. Đây là tiêu chí dự kiến, chưa có kết quả chạy.

## Truy vết tài liệu gốc

| Mục nguồn | Tài liệu triển khai nội dung |
|---|---|
| 1–2 | requirements/specification.md: phạm vi, quyền, giả định |
| 3–4 | design/screens.md: danh mục và hero; assets-and-licenses/register.md |
| 5–10 | workflows/operations.md; data-model/model.md; api/contracts.md |
| 11–14 | screens.md, specification.md, operations.md: ca, báo cáo, nội dung, tiếp cận |
| 15 | specification.md và model.md: phạm vi/điểm mở rộng; mốc 7–8 |
| 16 | data-model/model.md: quan hệ, trường, bất biến và giao dịch |
| 17 | architecture.md: cây thư mục và trách nhiệm |
| 18 | api/contracts.md: lệnh, lỗi, sự kiện và kết nối lại |
| 19 | Tài liệu này; operations.md: kịch bản A03 |

## Đầu vào cần chốt trước xuất bản/vận hành

Nhà hàng cần cung cấp tên/nhận diện thật, địa chỉ/liên hệ/giờ, ảnh/video/mô hình có quyền, giá/công thức/dị ứng đã duyệt, sơ đồ/sức chứa, chính sách giữ/dọn/hủy bàn, quyền duyệt/thu tiền, phụ phí/thuế/làm tròn, mốc ngày và ca. Đội phát triển chọn framework, hosting, cấu hình bảo mật, lịch sao lưu, mục tiêu hiệu năng và thiết bị đại diện trước triển khai. Những dữ liệu này không cản trở bàn giao thiết kế hiện tại.
