# NhatLee Ramen House

Mã nguồn và tài liệu hệ thống nhà hàng mì Nhật và Omakase, dựa trên [yêu cầu gốc](yeucau.md). Ngôn ngữ mặc định: tiếng Việt; tiền tệ: VNĐ; múi giờ nghiệp vụ: `Asia/Ho_Chi_Minh`.

Ngày 08/12/2026, dự án đã chuyển sang **chạy kiểm thử và bàn giao bản dùng thử cục bộ**. Đã chạy TypeScript/build, migration/seed, 9 kịch bản API và 4 kiểm thử trình duyệt. Bản hiện tại chưa hoàn tất toàn bộ đặc tả; xem các phần còn thiếu trong [tiến độ](docs/progress.md).

Mở **http://localhost:4000** để test. Khởi động lại bằng `npm.cmd run start:local`, dừng bằng `npm.cmd run stop:local`. Tài khoản `admin`, `service`, `kitchen` dùng mật khẩu tương ứng trong `.env`; lần đầu phải đổi mật khẩu. Xem [hướng dẫn test](docs/testing-local.md).

## Xem và sửa mã nguồn

| Vị trí | Nội dung |
|---|---|
| [apps/web/src/pages](apps/web/src/pages) | Màn hình theo nhóm khách, tài khoản, phục vụ, thu ngân, bếp, quản trị |
| [apps/web/src/features](apps/web/src/features) | Cảnh đầu bếp 3D, chuyển/ghép bàn, bàn giao ca và đối soát |
| [apps/web/src/app/routing/App.tsx](apps/web/src/app/routing/App.tsx) | Đường dẫn màn hình và bảo vệ theo quyền |
| [apps/web/src/styles](apps/web/src/styles) | Giao diện, theme sáng/tối và bản in |
| [apps/api/src/modules](apps/api/src/modules) | API và quy tắc nghiệp vụ, mỗi nhóm một thư mục |
| [apps/api/database/migrations](apps/api/database/migrations) | Lược đồ SQL theo thứ tự 001, 002, 003; không sửa migration đã áp dụng |
| [apps/api/database/seeds](apps/api/database/seeds) | Tài khoản và dữ liệu quán minh họa |
| [packages/contracts/src/index.ts](packages/contracts/src/index.ts) | Vai trò, quyền, kiểu dữ liệu và trạng thái dùng chung |
| [packages/ui/src/index.tsx](packages/ui/src/index.tsx) | Thành phần giao diện chung |
| [infra/local/compose.yaml](infra/local/compose.yaml) | PostgreSQL cho môi trường Docker cục bộ |
| [docs/progress.md](docs/progress.md) | Phần đã viết, giới hạn hiện tại và thứ tự tiếp tục |

Thư mục dự án hiện tại `D:\WEB_banhang` chính là gốc `nhatlee-ramen-house/` trong tài liệu, không lồng thêm một bản dự án khác. Các thư mục chưa có tính năng chứa `.gitkeep` để giữ đúng cây thư mục.

## Hướng dẫn chạy môi trường phát triển

Các lệnh dưới dùng cho chế độ phát triển với Vite. Bản dùng thử đã build sử dụng một địa chỉ `http://localhost:4000` cho cả giao diện và API qua `npm.cmd run start:local`.

Yêu cầu Node.js từ 22.12. Dự án dùng npm workspaces, React/Vite, Express, TypeScript. Khi Docker chưa chạy, chế độ PGlite lưu dữ liệu trên máy chủ ở `.data/pglite`; không lưu cơ sở dữ liệu trong trình duyệt. PGlite chỉ dành cho phát triển một tiến trình API. Môi trường vận hành dùng PostgreSQL.

```powershell
npm.cmd install
npm.cmd run setup
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
```

- Giao diện dự kiến: `http://localhost:5173`; API: `http://127.0.0.1:4000/api/v1`.
- Mở đúng tên miền `localhost` cho giao diện để khớp `APP_ORIGIN` và cơ chế chống giả mạo yêu cầu.
- Tài khoản mẫu: `admin`, `service`, `kitchen`. Mật khẩu riêng được tạo ngẫu nhiên trong `.env` tại `SEED_ADMIN_PASSWORD`, `SEED_SERVICE_PASSWORD`, `SEED_KITCHEN_PASSWORD`; không đưa vào mã nguồn hoặc tài liệu.
- Đăng nhập lần đầu phải đổi mật khẩu rồi đăng nhập lại. Seed không đặt lại mật khẩu hoặc ghi đè tài khoản đã có.
- Nhân viên mở ca trước các thao tác nghiệp vụ. Tiền mặt và QR mô phỏng được phân biệt.
- Chỉ một tiến trình được sử dụng thư mục PGlite cùng lúc. Dừng API trước khi chạy migration/seed hoặc sao chép thư mục dữ liệu.
- Khi chuyển sang PostgreSQL: chạy `docker compose -f infra/local/compose.yaml up -d`, sửa `DATABASE_DRIVER=postgres` và `DATABASE_URL` trong `.env`, rồi áp dụng migration/seed trên cơ sở dữ liệu mới. Hai chế độ không tự sao chép dữ liệu cho nhau.
- Khi đổi cổng API, sửa cả `PORT` và proxy trong `apps/web/vite.config.ts`. Nếu chạy bản build bằng `npm start`, cấu hình `APP_ORIGIN` đúng địa chỉ truy cập của bản đó.

Kiểm tra: `npm.cmd run build`, `npm.cmd test`, `npm.cmd run test:ui`. Kiểm thử API dùng PGlite riêng trong bộ nhớ; kiểm thử giao diện dùng Edge đã cài và cần máy chủ cục bộ đang chạy.

## Tài liệu bàn giao

| Tài liệu | Nội dung |
|---|---|
| [Đặc tả và phạm vi](docs/requirements/specification.md) | Mã yêu cầu, phân quyền, bất biến, tiêu chí nghiệm thu và giả định |
| [Danh mục màn hình](docs/design/screens.md) | Đường dẫn dự kiến, điều hướng, thao tác, trạng thái và hướng mỹ thuật |
| [Quy trình nghiệp vụ](docs/workflows/operations.md) | Đặt bàn, gửi bếp, chế biến, kho, thanh toán, ca và kịch bản A03 |
| [Mô hình dữ liệu](docs/data-model/model.md) | Thực thể, quan hệ, trường chính, ràng buộc và giao dịch đồng thời |
| [Kiến trúc và cấu trúc thư mục](docs/architecture.md) | Kiến trúc dùng chung dữ liệu và cây thư mục dự kiến |
| [Hợp đồng API và sự kiện](docs/api/contracts.md) | Quy ước giao tiếp, quyền, chống gửi lặp, lỗi và đồng bộ |
| [Thứ tự triển khai](docs/implementation-plan.md) | Các mốc phụ thuộc, đầu ra, kịch bản kiểm chứng cho giai đoạn sau |
| [Danh mục tài sản](docs/assets-and-licenses/register.md) | Tài sản cần chuẩn bị, quyền sử dụng và điều kiện xuất bản |

Đọc đặc tả → màn hình → quy trình → dữ liệu → API → kế hoạch triển khai. Các quyết định bổ sung được đánh dấu là đề xuất, không phải tính năng đã hoàn thành. Tên quán, giá và dữ liệu giao dịch là minh họa; địa chỉ, hình ảnh, video và thông tin vận hành thật cần được nhà hàng cung cấp trước khi xuất bản.
