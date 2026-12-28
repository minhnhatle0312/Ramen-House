# Đưa NhatLee lên điện thoại

1. [Mở Render với nhánh update_1](https://render.com/deploy?repo=https://github.com/minhnhatle0312/Ramen-House/tree/update_1) và đăng nhập bằng GitHub. Nếu kho riêng hoặc nút mở sai nhánh, trong [Render Dashboard](https://dashboard.render.com/) chọn **New → Blueprint**, kết nối kho **minhnhatle0312/Ramen-House**, chọn **update_1** và tệp **render.yaml**.
2. Đặt tên Blueprint. Kiểm tra cả Web Service và PostgreSQL đều là **Free** ở Singapore. Nếu tài khoản đã dùng hết hạn mức, dừng trước khi chọn gói tính phí.
3. Nhập mật khẩu quản trị ban đầu vào **BOOTSTRAP_ADMIN_PASSWORD** trong Render, dài 12–128 ký tự. Dùng mật khẩu riêng và lưu trong trình quản lý mật khẩu. Chọn triển khai và chờ dịch vụ báo **Live**.
4. Mở URL HTTPS mà Render cấp cho dịch vụ web. Vào đường dẫn `/dang-nhap`, đăng nhập bằng `admin` và đổi mật khẩu. Xóa giá trị BOOTSTRAP_ADMIN_PASSWORD trong Environment sau khi khởi tạo. Giữ nguyên MFA_SECRET để giải mã thông tin xác thực hai lớp.
5. Trên Android, mở URL bằng Chrome, chọn menu rồi **Cài đặt ứng dụng** hoặc **Thêm vào màn hình chính**. Trên iPhone, mở bằng Safari, chọn **Chia sẻ → Thêm vào Màn hình chính**. Ứng dụng cần Internet để đồng bộ đơn hàng và dữ liệu.

## Dữ liệu và vận hành

- Express phục vụ giao diện và API trên cùng tên miền. Nếu chuyển sang tên miền riêng, đặt APP_ORIGIN bằng origin HTTPS chính xác, không thêm dấu gạch chéo cuối.
- Khi khởi động, release.js áp dụng migration rồi chỉ tạo admin, 8 bàn và 40 món mẫu khi bảng người dùng trống. Không nhập tài khoản, đơn hàng hoặc dữ liệu riêng từ máy cá nhân. Không dùng giá, tồn kho, thông tin dị ứng hay địa điểm mẫu để kinh doanh trước khi xác nhận.
- Mỗi lần đẩy mã lên update_1 sẽ kích hoạt triển khai. Không lưu tệp cần giữ lâu dài trên ổ đĩa tạm của Web Service.
- [Giới hạn gói miễn phí](https://render.com/docs/free) gồm thời gian chờ khi dịch vụ thức dậy và hạn 30 ngày của PostgreSQL. Trước hạn, xuất dữ liệu hoặc chuyển sang cơ sở dữ liệu dài hạn. Mặc định Blueprint chỉ cho kết nối nội bộ. Nếu xuất bằng pg_dump từ máy riêng, chỉ cho phép IP của máy đó trong phần Networking của PostgreSQL trong thời gian sao lưu, dùng URL ngoài và bỏ quyền ngay sau đó.
- [Tài liệu Blueprint](https://render.com/docs/blueprint-spec) và [liên kết triển khai theo nhánh](https://render.com/docs/deploy-to-render).
