# Kiến trúc và cấu trúc thư mục đề xuất

Chọn hướng thiết kế monorepo TypeScript gồm web và một backend chia module; PostgreSQL là nguồn dữ liệu chung. Đây là đề xuất trong yêu cầu gốc, chưa cài dependency hoặc chọn phiên bản framework. Không chia microservice ở bản một nhà hàng.

```mermaid
flowchart TB
  Public[Website khách] --> API[API và kiểm tra quyền]
  Service[Phục vụ / thu ngân] --> API
  Kitchen[Bếp] --> API
  Admin[Quản trị] --> API
  API --> DB[(PostgreSQL)]
  API --> Files[Kho tệp bền vững]
  DB --> Outbox[Bộ phát sự kiện từ outbox]
  Outbox --> SSE[SSE theo quyền]
  SSE --> Service
  SSE --> Kitchen
  SSE --> Admin
```

## Trách nhiệm

| Thành phần | Trách nhiệm |
|---|---|
| `apps/web/src/pages` | Ghép màn hình và quyền điều hướng theo vai trò |
| `apps/web/src/features` | Tương tác gọi món, bếp, sơ đồ, QR, in, tìm vị và cảnh 3D |
| `apps/web/src/services` | Client API, nhận sự kiện, tải lại trạng thái; không quyết định tồn hoặc quyền cuối cùng |
| `apps/api/src/modules` | Nghiệp vụ, quyền đối tượng, truy vấn và giao dịch trong cùng DB |
| `apps/api/src/shared` | Kiểm tra đầu vào, lỗi, transaction, idempotency, outbox và audit dùng chung |
| `packages/contracts` | Kiểu yêu cầu/phản hồi/sự kiện và trạng thái; không đưa dữ liệu nội bộ vào DTO công khai |
| `packages/ui` | Nút, biểu mẫu, trạng thái, hộp thoại và bảng dùng chung |
| `database/migrations` | Lược đồ, ràng buộc, chỉ mục có phiên bản |
| `database/seeds` | Dữ liệu minh họa có nhãn; không chứa tài khoản/mật khẩu thật |
| `public` | Tài sản giao diện đóng gói; 3D tách tải chỉ ở trang chủ |
| Kho tệp vận hành | Ảnh/video tải lên, phân quyền, metadata và quyền sử dụng |
| `infra`, `scripts` | Môi trường, cấu hình, sao lưu/khôi phục và nhập dữ liệu mẫu |

API thực hiện mỗi lệnh kho/tài chính trong một transaction. Sau commit, bộ phát outbox gửi sự kiện; client nhận và lấy snapshot mới theo quyền. Nếu SSE mất kết nối, hiển thị giờ dữ liệu cuối, kết nối lại bằng cursor; nếu không còn sự kiện cũ, tải snapshot đầy đủ. Public chỉ nhận trạng thái bán đã lược bỏ dữ liệu kho/công thức.

Phiên đăng nhập đề xuất dùng cookie bảo mật, xác thực yêu cầu thay đổi chống CSRF; kiểm tra quyền server, giới hạn yêu cầu đăng nhập/tra mã công khai, mã truy cập ngẫu nhiên, băm mật khẩu bằng thuật toán chuyên dụng được chọn khi lập trình. Nhật ký loại bỏ bí mật. Kết nối thiết bị cần ghép/xác thực riêng, không dựa IP.

Sao lưu gồm DB và tệp vận hành; kế hoạch triển khai phải diễn tập khôi phục vào môi trường riêng trước bàn giao vận hành. Môi trường minh họa có nhãn và không cấu hình nhận tiền thật. Các quyết định hosting, lưu lượng, thời gian giữ dữ liệu, mục tiêu phục hồi và giới hạn tải cần chốt theo điều kiện thực tế trước triển khai.

## Cây thư mục

Cây dưới được trích nguyên cấu trúc ở mục 17 của yêu cầu. Theo chỉ đạo tiếp theo, cây này đã được tạo trong thư mục dự án hiện tại; các module đang được viết từng phần. Thư mục chưa triển khai giữ `.gitkeep`. Tiến độ và phần còn thiếu được ghi trong [progress.md](progress.md).

```text
nhatlee-ramen-house/
  README.md
  .gitignore
  .env.example
  apps/
    web/
      public/
        brand/
        fonts/
        images/
          restaurant/
          dishes/
          chef/
        video/
        models/
          chef/
          kitchen/
        textures/
        audio/
      src/
        app/
          routing/
          layouts/
          providers/
        pages/
          public/
            home/
            menu/
            dish-detail/
            omakase/
            reservation/
            reservation-lookup/
            story-and-video/
            visit-and-reviews/
          account/
            login/
            profile/
            settings/
          service/
            shift/
            floor-plan/
            reservations/
            table-order/
            ready-to-serve/
          cashier/
            checkout/
            receipt/
            invoice-history/
          kitchen/
            queue/
            my-tasks/
            pass/
            stock/
            feedback/
          admin/
            overview/
            tables-and-devices/
            catalog-and-recipes/
            stock-management/
            team-and-roles/
            shifts/
            invoices/
            reports/
            media-and-reviews/
            restaurant-settings/
            audit-log/
        features/
          chef-scene/
          flavor-finder/
          floor-editor/
          reservation-calendar/
          order-composer/
          kitchen-board/
          stock-availability/
          simulated-payment/
          receipt-printing/
        components/
          navigation/
          forms/
          tables/
          media-gallery/
          feedback/
        services/
          api/
          realtime/
        styles/
          tokens/
          themes/
          print/
        locales/
          vi/
    api/
      src/
        config/
        modules/
          auth/
          users-and-roles/
          shifts/
          tables-and-devices/
          reservations/
          dining-sessions/
          menu/
          recipes/
          inventory/
          orders/
          kitchen/
          payments/
          invoices/
          reports/
          reviews/
          restaurant-content/
          notifications/
          audit/
        shared/
          authorization/
          validation/
          transactions/
          events/
          errors/
      database/
        migrations/
        seeds/
  packages/
    contracts/
    ui/
  docs/
    requirements/
    workflows/
    data-model/
    api/
    design/
    assets-and-licenses/
  scripts/
    setup/
    import-demo-data/
    backup-restore/
  infra/
    local/
    deployment/
```
