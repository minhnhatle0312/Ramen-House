# Test hệ thống NhatLee trên máy này

## Mở hệ thống

- Trang chính: http://localhost:4000
- Đăng nhập nhân viên: http://localhost:4000/dang-nhap
- API health: http://localhost:4000/api/v1/health

Đây là máy chủ chạy cục bộ, chưa có địa chỉ truy cập từ Internet. Dùng đúng `localhost:4000` để khớp kiểm tra Origin khi ghi dữ liệu.

## Tài khoản

Mở `.env` trong thư mục dự án để lấy mật khẩu, không cần sửa file này.

| Tên đăng nhập | Mật khẩu ban đầu trong `.env` | Phạm vi |
|---|---|---|
| `admin` | `SEED_ADMIN_PASSWORD` | Quản trị và mọi nghiệp vụ |
| `service` | `SEED_SERVICE_PASSWORD` | Phục vụ, đặt bàn, thu ngân |
| `kitchen` | `SEED_KITCHEN_PASSWORD` | Bếp và kho |

Lần đầu đăng nhập phải đổi mật khẩu rồi đăng nhập lại bằng mật khẩu mới. Sau đó mật khẩu seed không còn dùng cho tài khoản đã đổi. Có thể dùng ba hồ sơ trình duyệt khác nhau để test cùng lúc nhiều vai trò.

## Luồng test gợi ý

1. Trang chính: thử lọc khẩu vị, điều khiển cảnh đầu bếp, xem thực đơn, mở menu trên điện thoại.
2. Đăng nhập `service`, đổi mật khẩu, mở ca rồi mở một bàn trống.
3. Thêm hai phần mì, sửa ghi chú riêng/topping; chờ báo đã lưu, rời bàn rồi mở lại để xem nháp.
4. Gửi bếp. Dùng `kitchen` mở ca, nhận nấu từng phần, báo sẵn sàng. Dùng `service` ghi nhận đã bưng.
5. Thử một phần khác bằng “Đề nghị hủy”; bếp duyệt hoặc từ chối, kiểm tra lịch sử và nguyên liệu.
6. Mở tạm tính sau khi mọi phần đã bưng hoặc hủy, chọn tiền mặt hoặc QR mô phỏng, xác nhận thu, xem hóa đơn. QR chỉ mô phỏng, không chuyển tiền thật.
7. Kiểm tra bàn chuyển sang chờ dọn, xác nhận dọn để dùng lại. Admin xem kho, báo cáo và nhật ký.

Dữ liệu thao tác trên bản này được lưu thật vào cơ sở dữ liệu cục bộ và còn sau khi tắt máy chủ. Bộ test API tự động dùng cơ sở dữ liệu riêng trong bộ nhớ, không làm bẩn dữ liệu bạn đang test.

## Bật, tắt và cập nhật

Chạy tại `D:\WEB_banhang`:

```powershell
npm.cmd run start:local
npm.cmd run stop:local
```

Khi cập nhật mã, dừng máy chủ trước khi chạy migration/seed:

```powershell
npm.cmd run stop:local
npm.cmd run db:seed
npm.cmd run build
npm.cmd run start:local
```

`db:seed` tự áp dụng migration, không ghi đè tài khoản hoặc thực đơn đã có. Không chạy hai tiến trình API cùng dùng `.data/pglite`. Log tại `.data/runtime/server.log` và `.data/runtime/server-error.log`.

## Kiểm thử đã cung cấp

```powershell
npm.cmd test
npm.cmd run test:ui
```

`test:ui` cần Edge cài trên Windows và máy chủ đang chạy. Có thể đặt `TEST_BASE_URL` nếu dùng địa chỉ khác. Ảnh chụp tại `test-results/home-desktop.png` và `test-results/home-mobile.png`.

Các phần chưa hoàn thiện và phạm vi chưa được kiểm thử nằm trong `docs/progress.md`; bản này chưa phải bản vận hành production.
