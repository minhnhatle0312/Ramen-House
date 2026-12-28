# Phát hành NhatLee lên môi trường test

> Với nhánh update_1 và Render miễn phí, dùng [hướng dẫn Render](RENDER.md). Các bước cấu hình PostgreSQL thủ công và CI dưới đây dành cho môi trường riêng.

Đây là cấu hình chuẩn bị tại máy. Chưa có bản phát hành từ đợt rà soát này. `test` là tên gợi ý cho môi trường, chưa xác định kho đích, nhánh triển khai, quyền hiển thị hay dự án cloud.

## R2-02 và R2-03 · Chọn mã nguồn

- Đối chiếu `git status --short` và `git ls-files --cached --others --exclude-standard`. Chọn mã trong apps, packages, infra, scripts, tài liệu đã duyệt, cấu hình ở gốc, lockfile và workflow. Xem riêng tài liệu nội bộ, dữ liệu trình diễn và quyền sử dụng ảnh trước khi công khai.
- Giữ .env, tệp chi nhánh, URL PostgreSQL, mật khẩu, khóa MFA, tệp tải lên, dữ liệu và dump ngoài Git. .gitignore không loại bỏ tệp đã được theo dõi. Nếu từng lộ khóa, thu hồi và thay mới.
- Xác nhận chủ kho, quyền hiển thị, nhánh, phạm vi commit. Chỉ stage các tệp đã chọn, đọc `git diff --cached`, ghi commit và push đúng nhánh đã duyệt. Ghi lại SHA cho mỗi bản phát hành. Không force push.

## R2-04 và R2-05 · PostgreSQL và cấu hình

Tạo database test độc lập trong dự án Neon đã chọn, cùng vùng với dịch vụ nếu có thể. Chọn kết nối trực tiếp cho migration và PostgreSQL client. Dùng kết nối pooled cho API. Cả hai phải trỏ tới cùng nhánh và database. Xem [hướng dẫn kết nối Neon](https://neon.com/docs/connect/connect-from-any-app).

| Biến | Thiết lập trên dịch vụ |
|---|---|
| NODE_ENV, HOST | `production`, `0.0.0.0` |
| PORT | Giữ giá trị do máy chủ cấp |
| APP_ORIGIN | HTTPS chính xác của giao diện và API, không có đường dẫn hoặc dấu / cuối |
| DATABASE_DRIVER, DATABASE_URL | `postgres` và URL bí mật có tên database, dùng `sslmode=verify-full` hoặc `sslmode=require` |
| MFA_KEY | Khóa ngẫu nhiên 32 byte dạng base64, lưu ổn định trong kho bí mật và sao lưu riêng |
| TRUST_PROXY_HOPS | 1 khi có một proxy tin cậy trước Express, 0 nếu truy cập trực tiếp |
| SESSION_HOURS | 8 cho dịch vụ test |
| BRANCH_NAME, BRANCH_REPORTS, BRANCH_LINKS | Tên cơ sở và hai danh sách JSON. Mặc định hai danh sách trống |
| KITCHEN_PUBLIC_CONSENT | Giữ `no` nếu chưa cho phép xuất bản video |

Có thể tạo khóa bằng `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"` trên máy riêng. Không ghi giá trị vào log CI. Không thay khóa mỗi lần deploy vì tài khoản MFA đang dùng phụ thuộc khóa cũ.

Chạy từ gốc kho trên Node 22.12 trở lên, dùng phiên riêng đã nạp biến production từ kho bí mật. Không dùng .env phát triển cho bản phát hành. Dùng DATABASE_URL trực tiếp trong phiên này. Không đặt NHATLEE_BRANCH nếu không dùng tệp riêng của chi nhánh.

```powershell
npm.cmd ci --include=dev
npm.cmd run build
```

Chỉ khi đã duyệt đích, có bản sao lưu cho dữ liệu hiện hữu và đã hoàn tất bước tiền triển khai mới chạy `npm.cmd run db:migrate:release`. Lệnh áp dụng migration theo thứ tự, giữ checksum, không nạp seed. Trên database mới chưa có tài khoản, cấp tạm BOOTSTRAP_ADMIN_PASSWORD dài 12–128 ký tự trong phiên riêng rồi chạy `npm.cmd run db:bootstrap` một lần. Gỡ biến khỏi phiên, đăng nhập admin, đổi mật khẩu, cấu hình thông tin quán, nhân viên, khu vực, bàn, kho, thực đơn và công thức. Không đặt mật khẩu bootstrap hoặc seed trên web service.

Dữ liệu PGlite không tự chuyển sang Neon. Mặc định không nhập dữ liệu khách, không tạo tài khoản mẫu. Nội dung quán khởi tạo từ migration 002 có cờ demo, cần thay và xuất bản trước khi vận hành. Nếu chuyển dữ liệu cũ, lập kế hoạch xuất nhập riêng, bảo toàn khóa MFA và đối chiếu số bản ghi, tồn, hóa đơn, tổng tiền, điểm và quan hệ khóa ngoại trước khi mở bán.

## R2-06 · Sao lưu và phục hồi, chờ cho phép kiểm thử

Dùng PostgreSQL client tương thích với máy chủ. Cấu hình riêng PGHOST, PGDATABASE, PGUSER, PGPORT, PGSSLMODE và tệp mật khẩu PostgreSQL qua PGPASSFILE. Lệnh PG không đọc DATABASE_URL hoặc .env. Dùng máy riêng và giới hạn quyền truy cập bản sao.

1. Trên database PostgreSQL thử biệt lập, áp dụng migration bằng bản build đã chọn. Chạy `npm.cmd run db:backup` để tạo bản dump trong .data/backups. Lưu thêm một bản mã hóa ngoài máy và giữ khóa riêng.
2. Tạo database mới trống có tiền tố `restore_`. Đổi các biến PG sang đích đó. Nhập RESTORE_TARGET theo dạng `host/restore_ten` sau khi đối chiếu độc lập. Chỉ dùng dump tin cậy.
3. Chạy `npm.cmd run db:restore -- "duong-dan/database.dump"`. Phục hồi trong một giao dịch, bỏ owner và grant. Cấp lại quyền ứng dụng và báo cáo. So sánh migration, số hàng, tổng tiền và tồn kho trước khi ghi nhận kết quả.
4. Nếu cần quay lui, dừng ghi, giữ nguyên nguồn, chọn SHA tương thích schema. Nếu schema không tương thích, phục hồi vào database riêng, đối chiếu giao dịch phát sinh rồi mới chuyển kết nối sau phê duyệt. Không sửa SQL đã áp dụng.

## R2-07 đến R2-09 · Render và GitHub Actions

- Tạo Web Service từ [Blueprint](../render.yaml) ở gốc kho. Blueprint không cố định nhánh. Xác nhận đúng nhánh được liên kết trước khi đồng bộ. Chỉ dùng gói free cho bản thử. Nhập ba giá trị bí mật hoặc theo môi trường được đánh dấu sync false. Cập nhật APP_ORIGIN theo URL thực tế.
- Build dùng `npm ci --include=dev && npm run build`. Khởi động bằng `npm start`. Express phục vụ React và API cùng origin, cookie phiên production có Secure. Máy chủ từ chối khởi động khi thiếu migration hoặc checksum không khớp. Health check tại `/api/v1/health` cần truy vấn database thành công.
- [CI](../.github/workflows/ci.yml) chạy trên push và pull request cho main, master, dev, test hoặc chạy thủ công. Chỉ cấp quyền đọc. Mặc định build bao gồm kiểm tra kiểu. Khi cho phép kiểm thử, đặt biến kho ENABLE_API_TESTS=true để thêm kiểm tra cấu trúc và kiểm thử API độc lập. Không cấp bí mật cloud cho job.
- [Render Blueprint](https://render.com/docs/blueprint-spec) dùng `autoDeployTrigger: checksPass`. Chỉ kết nối tự động sau khi xác nhận CI chạy đúng nhánh. Nếu có migration mới, tạm tắt auto deploy và áp dụng migration đã duyệt trước khi phát hành mã phụ thuộc. Không dùng trạng thái build xanh thay kết quả nghiệm thu.
- Khi được phép nghiệm thu, ghi URL, SHA, thời điểm, kết quả health check, tải lại /thuc-don, đăng nhập, cookie, CSRF và quyền. Theo dõi luồng đặt bàn, mở ca, nhận bàn, gọi món, KDS thiết bị thứ hai, thanh toán mô phỏng, hóa đơn, đóng ca và dữ liệu sau khi khởi động lại. Tiếp tục với [bảng nghiệm thu](P3_HANDOVER.md). Chưa đưa vào kinh doanh khi chưa có kết quả.
