# NhatLee · Bàn giao P3

## Phạm vi

Mã web, API và cấu trúc dữ liệu đã được cập nhật. PGlite của cơ sở mặc định đã nhận hai migration 027 và 028. Trên mỗi cơ sở khác, chạy `npm.cmd run db:migrate` trong đúng môi trường trước khi chạy API. Không chạy seed lại trên dữ liệu đang dùng. Ngày 26/12/2026 đã build và kiểm tra kiểu TypeScript cho API và web. Chưa kiểm thử, chưa build Flutter. Xem [quy trình phát hành](DEPLOY.md). Chưa xác nhận các chỉ tiêu hiệu năng và an toàn trong mục 31–32 của tài liệu thiết kế.

## Bản đồ tính năng

| Mục | Nơi sử dụng | Cách vận hành |
|---|---|---|
| R2-39 | /kham-pha-3d, /phuc-vu/3d | Kéo xoay, thu phóng, chọn quầy bếp hoặc khu bàn. Bấm biển hiệu để mở thực đơn. Bàn được lấy lại sau 10 giây. Khách chỉ thấy khả dụng sơ bộ trong 90 phút, cần xác nhận giờ cụ thể ở trang đặt bàn. Nhân viên có service.write mới thấy trạng thái chi tiết và đường dẫn phiên. |
| R2-40 | /tu-tao-ramen | Chọn nước dùng rồi bật Xoay tô 3D. Đổi mì và topping, chạm lớp nguyên liệu, chụp PNG hoặc giữ một tô để so sánh. Mô hình minh họa dùng hình học Three.js. Đơn giá và tồn vẫn do máy chủ xác nhận. Mặc định hiện ảnh 2D. |
| R2-41 | /kham-pha | Nhập khẩu vị và giá tối đa cho một món. Chọn ngẫu nhiên trong tập phù hợp. Combo đôi và tiết kiệm cộng giá niêm yết. Thích hoặc Chưa hợp tạo phản hồi cho quản trị. |
| R2-42–43 | /quan-tri/du-bao | Cần reports.read. Xem nhận xét theo chủ đề, dữ liệu gốc, phản hồi gợi ý và dự báo. |
| R2-44 | /tro-ly | Tra cứu bằng từ khóa tiếng Việt trên thông tin quán, món còn bán, ưu đãi và hóa đơn của tài khoản hiện tại. Không gửi dữ liệu tới dịch vụ AI ngoài. Dị ứng cần xác nhận với bếp. |
| R2-45 | /khach-hang/thanh-tich, /quan-tri/theo-mua | Hộ chiếu tính từ hóa đơn thật có thành viên và phần đã phục vụ, loại hóa đơn hoàn toàn bộ. Ba dấu mở tổ hợp bí mật nếu quán có topping. Chia sẻ PNG, mời bạn qua liên kết, bình chọn một món mỗi tháng, chọn lại sẽ thay phiếu. Quyền menu.manage cho phép đánh dấu món theo mùa. |
| R2-46 | /mang-di, /phuc-vu/mang-di | Chọn giờ Việt Nam từ 15 phút đến 48 giờ, tối đa 25 dòng và 50 phần. Lưu mã riêng để xem trạng thái. Khách chỉ tự hủy khi chờ xác nhận. Nhân viên đang mở ca nhận hoặc từ chối. Nhận đơn sẽ kiểm tra lại tồn và giá, gửi bếp ngay, tạo phiên riêng không chiếm bàn. Giao món qua mục chờ bưng. Chốt ở Thu ngân và đối soát. |
| R2-47–48 | /noi-bo, /quan-tri/thiet-bi, /tuyen-dung | facilities.manage cho thiết bị, lịch bảo trì, mục vệ sinh và đồ thất lạc. training.manage cho bài học và tin tuyển. Bài học có xác nhận đọc. Tin tuyển còn hạn hiện công khai, nội dung cần có hướng dẫn ứng tuyển. Trao đổi nội bộ cập nhật định kỳ. |
| R2-49 | /kham-pha-3d | Mở Âm nhạc và góc bếp. Chọn tệp âm thanh được phép sử dụng từ máy. Không tự phát hoặc tải tệp lên máy chủ. |
| R2-50 | infra/identity-lab | Keycloak và API báo cáo mẫu độc lập. |
| R2-51 | /quan-tri/chi-nhanh | Người có branches.read xem số liệu theo kỳ. |
| R2-52 | apps/mobile | Mã Flutter cho khách xem thực đơn, thêm món, chọn giờ nhận và theo dõi đơn. |
| R2-53 | Bảng nghiệm thu cuối tài liệu | Chưa thực hiện, giữ trạng thái hoãn. |

## Dự báo và diễn giải

Hệ thống tổng hợp tối đa 56 ngày hoàn chỉnh, bỏ QR mô phỏng. Mỗi ngày dự báo dùng trung bình tối đa bốn ngày cùng thứ, nếu chưa có dùng tối đa bảy ngày gần nhất. Ngày không có giao dịch sau ngày bắt đầu được tính là 0. Chưa có lịch sử thì không có số dự báo. Dự báo lượng món, hàng cần nhập và khách theo giờ dựa trên tối đa 28 ngày gần đây. Quy ước nhân sự là một người trên tám khách mỗi giờ. Đây là giả định lập kế hoạch, không tự tạo lịch hoặc đơn mua.

Cảm xúc dựa trên từ khóa theo từng vế và số sao. Một nhận xét có thể thuộc nhiều chủ đề. Các trường hợp phủ định, tiếng lóng và mỉa mai có thể phân loại sai. Không tự ẩn bài hoặc chấm kỷ luật.

## Nguồn video

Chỉ dùng video đã được phép công khai. Đặt tệp trong `.data/approved-media/default/` hoặc `.data/approved-media/<mã-cơ-sở>/` khi chọn cơ sở riêng. Không đặt tệp riêng tư trong thư mục web công khai. Đặt `KITCHEN_VIDEO_PATH=kitchen.mp4` và `KITCHEN_PUBLIC_CONSENT=yes` rồi khởi động lại API. Tên tệp chỉ gồm chữ ASCII, số, dấu gạch nối, gạch dưới và chấm. Hỗ trợ MP4 và WebM. Tắt cờ và khởi động lại sẽ chặn yêu cầu phát mới. Không có camera trực tiếp hay tệp nhạc đi kèm.

## Đa chi nhánh

Mỗi cơ sở chạy một tiến trình API, tên miền, cơ sở dữ liệu, khóa MFA và tài khoản riêng. Không chọn cơ sở bằng tham số khách gửi. Nếu thiếu NHATLEE_BRANCH, dùng cấu hình mặc định hiện có. Với mã `hanoi`, dùng tệp riêng `.env.branch-hanoi` dựa trên `.env.example`. Cấu hình tối thiểu gồm BRANCH_NAME, APP_ORIGIN, PORT, DATABASE_DRIVER và MFA_KEY riêng 32 byte base64. PGlite dùng `.data/branches/hanoi`. Khi dùng PostgreSQL, phải cấp DATABASE_URL tới database riêng và không dùng chung tài khoản ghi. Dùng hostname khác nhau để cookie không trùng. Đổi cổng trên cùng hostname không tách cookie.

Trong PowerShell của cơ sở, đặt `$env:NHATLEE_BRANCH = 'hanoi'` trước khi chạy lệnh migration hoặc mở API. Môi trường production cần HTTPS và PostgreSQL. BRANCH_LINKS là danh sách đường dẫn HTTPS công khai, ví dụ `[{"name":"Hà Nội","url":"https://hanoi.example.org/"}]`. Không đặt bí mật vào danh sách này.

Chỉ cấu hình nguồn tổng hợp tại cơ sở được ủy quyền. Đặt `BRANCH_REPORTS=[{"name":"Huế","connection":"BRANCH_DB_HUE"}]`. Biến BRANCH_DB_HUE giữ chuỗi kết nối PostgreSQL có TLS và tài khoản chỉ đọc. Cấp quyền kết nối database báo cáo, USAGE trên schema public và SELECT trên public.branch_daily. Không cấp quyền đọc bảng khách hàng hoặc quyền ghi. Mỗi nguồn phải trỏ đến một cơ sở khác nhau. Kết nối hỏng được hiển thị riêng. Chưa thiết lập cơ sở thật thứ hai.

## Môi trường nghiên cứu danh tính

Dùng thư mục `infra/identity-lab`. Chạy `node setup.mjs` một lần để tạo khóa riêng trong .env, sau đó `docker compose up -d` khi cần mở lab. Cấu hình chỉ xuất cổng trên loopback. Realm nhatlee được nhập khi khởi tạo. Trang quản trị dùng http://localhost:8180 và tài khoản lab-admin. Không đưa bí mật hoặc người dùng thật vào lab.

Client lab-report dùng client credentials. Endpoint phát token là http://localhost:8180/realms/nhatlee/protocol/openid-connect/token. API mẫu chỉ nhận GET http://localhost:8181/report có Bearer token. Mỗi yêu cầu đều được đối chiếu trạng thái token với Keycloak, thời hạn, issuer, audience, client và vai trò report-viewer. API từ chối khi dịch vụ danh tính không phản hồi. API chỉ trả số liệu minh họa. Đây là mô hình dịch vụ với dịch vụ dùng HTTP cục bộ, không thay cơ chế đăng nhập nhân viên và không dùng trên Internet. Dừng bằng `docker compose down`. Chưa khởi chạy lab.

## Flutter

Cần Flutter SDK có Dart từ 3.4 và bộ công cụ cho nền tảng đích. Trong `apps/mobile`, chạy `node prepare.mjs` để tạo thư mục nền tảng còn thiếu, sau đó `flutter pub get`. Chạy ứng dụng với `flutter run --dart-define=RESTAURANT=https://hanoi.example.org` sau khi thay hostname bằng APP_ORIGIN thực tế phục vụ API cùng nguồn. Không đưa khóa máy chủ vào ứng dụng. Mã đơn chỉ giữ trong bộ nhớ ứng dụng. Lưu mã trước khi đóng. Chưa tạo và ký APK/IPA.

## Nghiệm thu R2-53 · hoãn

| Hạng mục | Bằng chứng cần có khi nghiệm thu | Hiện trạng |
|---|---|---|
| Đóng gói | API, migration, bootstrap và web, kiểm tra kiểu TypeScript | Đạt ngày 26/12/2026 |
| Chức năng | Đơn tại bàn và mang đi từ đầu đến chốt, tồn và hoàn tiền | Chưa chạy |
| Hiệu năng | Thời gian tải và tốc độ khung hình trên máy yếu, chế độ nhẹ, tài nguyên sau đổi màn hình | Chưa đo |
| Quyền riêng tư | Đối chiếu phân quyền từng vai trò, phạm vi cơ sở, phiên khách và thiết bị, video khi tắt | Chưa xác minh |
| Vận hành | Sao lưu, khôi phục, đối soát, phục hồi kết nối, thu hồi quyền lab | Chưa chạy |
| Nền tảng | Web di động, Android, iOS và cấu hình nhiều cơ sở | Chưa chạy |
| Bàn giao | Đối chiếu mục tiêu ở mục 31–32 với số đo và bằng chứng triển khai | Chưa nghiệm thu |
