# Hợp đồng API và đồng bộ đề xuất

API dự kiến có tiền tố `/api/v1`. Đây là hợp đồng mức thiết kế, chưa phải endpoint đang chạy. Public và nội bộ có DTO riêng. Trả thời điểm ISO 8601 UTC; client định dạng theo giờ Việt Nam. Tiền là số nguyên VNĐ trong giới hạn an toàn đã kiểm tra; định lượng thập phân truyền dạng chuỗi.

## Quy ước

- Đọc danh sách dùng phân trang cursor và bộ lọc có tên rõ; thứ tự ổn định bằng ID phụ.
- Lệnh nhạy cảm dùng `Idempotency-Key`. Khóa duy nhất trong phạm vi người/hành động; lưu hash payload và kết quả cùng giao dịch.
- Cùng khóa/cùng payload trả kết quả cũ; cùng khóa/khác payload trả `409 IDEMPOTENCY_CONFLICT`. Đang xử lý trả trạng thái đang xử lý và cách tra cứu; không khởi động thao tác thứ hai.
- Lệnh sửa gửi `expectedVersion`; bản cũ trả `409 VERSION_CONFLICT` cùng phiên bản mới. Client giữ nội dung nhập để người dùng xử lý khác biệt.
- `401` chưa đăng nhập, `403` thiếu quyền, `404` không tồn tại/không thuộc phạm vi công khai, `409` tranh chấp, `422` dữ liệu không hợp lệ, `429` giới hạn yêu cầu.
- Máy chủ tự xác định actor, quyền, thời gian, số tiền cuối và ngày kinh doanh; không tin giá, người xác nhận hoặc cờ admin do client gửi.

Mẫu lỗi:

```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Chỉ còn 1 phần Shoyu; giảm từ 2 xuống 1 hoặc chọn món khác.",
    "field": "lines[0].quantity",
    "details": { "dishId": "dish-id", "requested": 2, "available": 1 },
    "requestId": "request-id"
  }
}
```

Chi tiết định mức và nguyên liệu thiếu chỉ trả cho vai trò được đọc kho; public không nhận chúng.

## Nhóm endpoint

| Nhóm/lệnh đề xuất | Quyền | Đầu vào và kết quả chính |
|---|---|---|
| `GET /public/content`, `/public/dishes`, `/public/dishes/:slug` | Công khai | Nội dung đã xuất bản, giá, ảnh, tùy chọn, tình trạng bán, dị ứng công bố |
| `GET /public/reservation-slots` | Công khai | Ngày, số khách, khu vực → khung giờ tham khảo |
| `POST /public/reservations` | Công khai, chống lặp | Ngày/giờ/khách/liên hệ/yêu cầu → chờ xác nhận và mã tra riêng |
| `POST /public/reservations/lookup` | Mã riêng | Mã trong body → lịch được phép, không liệt kê lịch khác |
| `POST /public/reviews` | Mã lời mời | Điểm/nội dung/ảnh hợp lệ → chờ kiểm duyệt |
| `POST /auth/login`, `/auth/logout`, `/auth/change-password` | Tương ứng | Phiên đăng nhập, đổi lần đầu, thu hồi phiên |
| `GET/PATCH /me`, `/me/preferences` | Chính mình | Chỉ trường hồ sơ được sửa; không nhận role/permission |
| `GET /areas`, `/tables`, `/reservations` | Nội bộ theo vai trò | Sơ đồ và lịch, phiên bản dữ liệu |
| `POST /reservations/:id/confirm`, `/reschedule`, `/cancel`, `/no-show` | Phục vụ/admin | expectedVersion, bàn/khoảng giờ/lý do → lịch mới đã kiểm tra giữ chỗ |
| `POST /sessions` | Phục vụ trong ca | Bàn, khách, lịch tùy chọn → phiên mới |
| `GET /sessions/:id` | Nhân viên đúng phạm vi | Lượt, nháp, tiến độ, tổng và phiên bản |
| `PUT /sessions/:id/draft` | Phục vụ | expectedVersion, dòng/tùy chọn/ghi chú → nháp lưu |
| `POST /sessions/:id/submit` | Phục vụ, chống lặp | draftId, expectedVersion, acceptedQuoteVersion → lượt + phiếu |
| `POST /sessions/:id/move`, `/merge` | Phục vụ được cấp quyền | Bàn/phiên đích, phiên bản các đối tượng, lý do → lịch sử/đích mới |
| `POST /order-change-requests`, `/:id/approve` | Yêu cầu/duyệt riêng | Phần, lý do, xử lý kho/tính tiền → quyết định và trạng thái |
| `GET /kitchen/tasks` | Bếp/phục vụ | Lọc trạng thái/trạm/bàn/người; FIFO mặc định |
| `POST /kitchen/tasks/claim`, `/ready`, `/serve`, `/reassign` | Theo hành động | taskIds, phiên bản, lý do nếu cần → phần đã chuyển; serve dành phục vụ |
| `GET /stock/availability` | Nội bộ | Món/cấu hình → số phần tối đa và lý do phù hợp quyền |
| `POST /stock/documents`, `/:id/post` | Quyền kho | Loại, dòng, quy đổi, lý do → biến động được ghi một lần |
| `POST /sale-status/lock`, `/reopen` | Bếp được quyền/admin | Món/topping/biến thể, lý do, hạn mức → trạng thái bán |
| `GET /sessions/:id/quote` | Quyền thu | Tổng từ dữ liệu chốt; danh sách phần chưa xử lý; quoteVersion |
| `POST /sessions/:id/payment-requests` | Quyền thu | Phương thức, quoteVersion → tham chiếu/số tiền/hạn và payload QR mô phỏng nếu chọn |
| `POST /payment-requests/:id/confirm` | Quyền thu, chống lặp | expectedVersion, tiền khách đưa nếu cash → paymentId, invoiceId, trạng thái bàn |
| `POST /payment-requests/:id/cancel` | Quyền thu | Hủy pending; không xóa giao dịch đã thu |
| `GET /invoices/:id`, `/:id/print` | Quyền xem/in | Bản chụp hóa đơn gốc, kiểu in 80 mm/A4 |
| `POST /invoices/:id/adjustments`, `/adjustments/:id/post` | Quyền duyệt riêng | Loại/số tiền/lý do → chứng từ điều chỉnh |
| `GET /reports/:kind`, `/reports/:kind/export` | Admin/ca của mình | Ngày kinh doanh, khu, món, thu ngân, phương thức → bảng/CSV cùng bộ lọc |
| `POST /shifts/open`, `/handover`, `/close` | Nội bộ theo ca | Tiền đầu/cuối, việc, người nhận, lý do chênh lệch |
| `/admin/users`, `/roles`, `/tables`, `/devices`, `/catalog`, `/recipes`, `/content`, `/settings` | Admin/quyền riêng | CRUD có phiên bản; ngừng sử dụng thay xóa bản đã tham chiếu |
| `GET /audit`, `/notifications`; `POST /notifications/:id/read` | Theo phạm vi | Nhật ký/thông báo; chỉ sửa trạng thái đọc của mình |

Các thao tác thay giá, duyệt công thức, xuất bản nội dung, kiểm duyệt đánh giá và gán quyền là lệnh có audit riêng. Tài sản upload dùng quy trình kiểm tra loại/kích thước/quyền trước khi liên kết nội dung. Endpoint quản trị phải được chi tiết hóa thành schema OpenAPI trong mốc nền tảng, bao gồm các trường bắt buộc và giới hạn.

## Sự kiện

Envelope chung: `eventId`, `type`, `aggregateId`, `aggregateVersion`, `occurredAt`, `payload`. Ghi outbox cùng transaction nghiệp vụ. Đề xuất SSE `/events` cho nội bộ đã xác thực; kênh công khai chỉ có thay đổi nội dung/trạng thái bán đã lọc.

| Sự kiện | Nơi nhận và hành động |
|---|---|
| `reservation.confirmed/changed/arrived` | Lịch, sơ đồ, màn đón khách cập nhật |
| `session.opened/moved/merged/closed` | Phục vụ, bếp và thu ngân làm mới phiên/đích giao |
| `order.submitted` | Hàng chờ, bàn, khả dụng kho |
| `kitchen.claimed/ready/served/cancelled/reassigned` | Bếp, người phụ trách bàn, quầy ra món |
| `inventory.changed`, `sale-status.changed` | Khả dụng nội bộ và tình trạng bán công khai theo DTO riêng |
| `payment.confirmed`, `invoice.adjusted` | Thu ngân, sơ đồ, tổng kết ca và báo cáo |
| `table.cleaned` | Sơ đồ hiện trống, giữ nhãn lịch tiếp theo |
| `content.published`, `review.published/hidden` | Nội dung và số sao công khai làm mới |

Sự kiện chỉ gợi ý trạng thái mới, không thay thế kiểm tra quyền của API đọc. Client bỏ qua eventId đã xử lý, không áp dụng version thấp hơn trạng thái hiện tại. Reconnect dùng cursor; nếu cursor hết khả năng phục hồi thì server yêu cầu tải snapshot. Sau khi đăng nhập lại phải nạp dữ liệu đúng quyền hiện hành. Đổi/khóa tài khoản chấm dứt luồng tương ứng. Âm báo bật theo tùy chọn và chống lặp theo eventId/thiết bị.
