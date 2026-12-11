# Tiến độ triển khai mã nguồn

## Quy ước

Ngày 08/12/2026, người dùng đã cho phép kiểm thử và yêu cầu triển khai bản dùng thử. Các ghi chú “chưa chạy” bên dưới là trạng thái lịch sử lúc viết từng phần. Phạm vi đã xác minh mới nhất được ghi riêng dưới đây; không suy rộng thành nghiệm thu toàn bộ `yeucau.md`.

## Bản dùng thử ngày 08/12/2026

- Địa chỉ cục bộ: http://localhost:4000; giao diện build và API cùng máy chủ, PGlite lưu tại `.data/pglite`.
- Đã sửa lỗi tham số build tsup, lỗi thiếu thư mục cha PGlite; bổ sung script bật/dừng chạy nền và kiểm tra health.
- Bổ sung admin đặt lại mật khẩu có lý do, thu hồi phiên, bắt buộc đổi lần sau; không ghi mật khẩu vào nhật ký.
- TypeScript và build thành công. Vite còn cảnh báo chunk cảnh Three.js khoảng 538 kB (136 kB gzip), đang tải tách riêng.
- 9 kịch bản API qua trên cơ sở dữ liệu trong bộ nhớ: migration, auth/CSRF, mở bàn, nháp/giá, gửi bếp/giữ kho, yêu cầu hủy, cạnh tranh nhận món, hóa đơn/thu tiền, đặt lại mật khẩu. Runner báo 10 test gồm test cha.
- 4 kiểm thử Edge qua: desktop/hoạt cảnh/lọc món, mobile/giảm chuyển động/không tràn ngang, phục hồi lỗi tải thực đơn, bảo vệ trang nội bộ. Đã xem ảnh desktop và mobile; chỉnh phông tiêu đề để hiển thị dấu tiếng Việt tốt hơn.
- Migration 001–004 và seed đã chạy trên dữ liệu cục bộ. Không thay mật khẩu của người dùng đã tồn tại.
- Chưa kiểm thử PostgreSQL server thực, tải lớn, tất cả màn hình quản trị và toàn bộ luồng bàn giao/chuyển ghép. Đây là bản để người dùng test, chưa phải triển khai production.

## Cấu trúc và nền tảng đã viết

- Tạo cây thư mục theo mục 17, giữ dự án ngay tại thư mục hiện có.
- npm workspaces: `apps/web`, `apps/api`, `packages/contracts`, `packages/ui`.
- React/Vite/TypeScript, Express/TypeScript; adapter PostgreSQL và PGlite cục bộ có dữ liệu lưu trên đĩa.
- Migration có checksum và transaction; seed tài khoản, khu vực, bàn, món, topping, công thức, nguyên liệu minh họa.
- Đăng nhập cookie HttpOnly; kiểm tra Origin/CSRF cho lệnh ghi; băm mật khẩu scrypt; thu hồi phiên khi khóa/đổi quyền; buộc đổi mật khẩu lần đầu.
- Middleware quyền máy chủ, kiểm tra đầu vào, lỗi API, nhật ký, giao dịch, mã chống lặp, bảng outbox. Bảng outbox đã có nhưng chưa có bộ phát SSE/WebSocket.

## Những màn hình và luồng đã có code

| Mục yêu cầu | Mã đã viết | Giới hạn hiện tại |
|---|---|---|
| §3–4 Khách/trang chủ | Hero mới, điều hướng di động đầy đủ, chọn món theo khẩu vị, xuất hiện khi cuộn; cảnh Three.js bốn nhịp có chọn nhịp/tạm dừng/xem lại, hơi nóng/topping và nhánh tĩnh | Hoạt cảnh vẫn là hình học minh họa; còn mô hình nghệ thuật và âm thanh theo đặc tả cuối; chưa chạy xem giao diện |
| §5 Mặt bằng/thiết bị | Khu vực, tạo bàn hàng loạt, cấu hình vị trí/sức chứa, khai báo thiết bị/IP và lịch sử gán ở API | Cần trình sửa sơ đồ kéo thả, UI đổi thiết bị và cơ chế ghép thiết bị xác thực |
| §5 Đặt bàn | Form khách, mã tra riêng, danh sách nội bộ, xác nhận nhiều bàn, nhận khách/hủy/vắng, khóa tranh chấp bàn | Khung giờ đang cố định 11:00–21:00, thời lượng 90 phút; còn lịch khả dụng cấu hình, đổi giờ và lịch trực quan |
| §6 Thực đơn | Danh mục/món/topping, tìm không dấu, cay/danh mục/còn bán, so sánh, giá/tùy chọn, ảnh URL, công thức nội bộ phiên bản | Cần nhóm biến thể single/multi, lịch bán, lọc đủ thuộc tính/giá, thư viện nhiều ảnh và upload có metadata quyền |
| §7 Phiên/gọi món | Mở bàn, tự lưu nháp sau thay đổi, sửa từng dòng, xác nhận giá cũ/mới, nhiều lượt, snapshot, giữ kho nguyên tử | Đã bổ sung mã chống lặp khi lưu nháp, giữ bản đang sửa khi lỗi/xung đột; chưa chạy kiểm thử, chưa có thứ tự lên món riêng |
| §7 Chuyển/ghép | Ba thao tác chuyển bàn, thêm bàn, ghép hai phiên; lịch sử, sức chứa/lịch, giữ lượt/giá, vô hiệu yêu cầu thu cũ | Mã bổ sung trong bước này; chưa chạy. Khi ghép, người phụ trách phiên đích tiếp tục nhận trách nhiệm |
| §8 Bếp | Từng phần, FIFO, nhận nấu, sẵn sàng, bưng, phục vụ yêu cầu hủy/bếp duyệt hoặc từ chối, chọn tiêu hao/hao hụt, lịch sử điều chỉnh, chống lặp thao tác, thời điểm cập nhật | Cần phân công lại bằng UI quản trị, trạm/lọc đầy đủ, âm báo và realtime; hiện tự làm mới mỗi 15 giây |
| §9 Kho | Nguyên liệu, nhập/hao hụt/kiểm kê, khả dụng, giữ/xuất/nhả, công thức/topping | Cần đơn vị nhập/quy đổi/nhà cung cấp, tìm nguyên liệu giới hạn và các món bị ảnh hưởng |
| §9 Giới hạn ca | Giới hạn món/topping gắn ca, thời hạn, giữ/tiêu thụ hạn mức theo từng phần; khóa topping độc lập | Không làm thay đổi phiếu đã gửi; giao diện đã bổ sung, chưa chạy |
| §10 Thu ngân | Tạm tính, tiền mặt/tiền trả, QR chứa dữ liệu mô phỏng, xác nhận theo quyền, một hóa đơn, chờ dọn, in lại | Cần giảm giá/phụ phí/thuế và làm tròn cấu hình, UI hoàn/điều chỉnh, tra cứu đủ bộ lọc, in A4 riêng |
| §11 Ca/nhân sự | Cấp tài khoản, đổi vai trò/khóa, đặt lại mật khẩu bởi admin, ca có tên, đối soát mặt/mô phỏng/hoàn, đóng ca có lý do lệch | Cần quyền duyệt chi tiết, lịch ca cấu hình |
| §11 Bàn giao | Chọn bàn/phần đang nấu, người nhận trong ca, yêu cầu/chấp nhận/từ chối/hủy, thời điểm và dấu vết | Người nhận xác nhận trước khi đổi trách nhiệm; không xuất kho lại; chưa chạy |
| §11–13 Nội dung/đánh giá | Nháp/xuất bản nội dung, xem trước, video URL, địa chỉ, Omakase giới thiệu, đánh giá bằng mã riêng, duyệt/phản hồi | Cần thư viện asset, giấy phép, phụ đề video, lịch giờ/nghỉ chi tiết, đánh giá kèm ảnh |
| §12 Báo cáo | Ngày/khoảng ngày, mặt/mô phỏng/hoàn tách cột, CSV, một số chỉ số vận hành | Cần đủ bộ lọc, drill-down đúng bộ lọc, so kỳ, báo cáo món/bếp/kho/bàn/nhân viên và biểu đồ |
| §14 Cá nhân/tiếp cận | Hồ sơ, mật khẩu, sáng/tối/hệ thống, giảm chuyển động, responsive, thông báo lỗi/tải/rỗng | Cần hoàn thiện quản lý focus hộp thoại, thông báo tập trung, cỡ chữ và âm báo lưu theo tài khoản |
| §15 Mở rộng | Đã chừa vị trí trong kiến trúc | Omakase theo ghế/lượt, bản đồ vị nâng cao, đồng hồ chất lượng theo ngưỡng, các mở rộng khác chưa hoàn thiện |
| §16–18 Dữ liệu/giao tiếp | API dùng chung nguồn dữ liệu, FK/constraint, snapshot, audit, transaction, chống lặp ở các lệnh chính | Cần cấu hình ngày kinh doanh có phiên bản, DTO/contracts đầy đủ, phát outbox/SSE và phục hồi kết nối |

## Bước vừa bổ sung: phục vụ và bàn giao

Migration [003_service_handover_limits.sql](../apps/api/database/migrations/003_service_handover_limits.sql) bổ sung lịch sử chuyển/ghép, yêu cầu bàn giao, giới hạn bán và giữ hạn mức.

- [dining-sessions/transfers.ts](../apps/api/src/modules/dining-sessions/transfers.ts): khóa phiên/bàn theo thứ tự, kiểm tra phiên bản, phân biệt chuyển/thêm/ghép, giữ nguyên phiếu và chụp giá.
- [shifts/handover.ts](../apps/api/src/modules/shifts/handover.ts): bàn giao có xác nhận người nhận, ràng buộc ca/quyền/chủ sở hữu, lịch sử và đối soát ca.
- [menu/sale-limits.ts](../apps/api/src/modules/menu/sale-limits.ts): hạn mức món/topping, thời hạn, giữ/tiêu thụ/giải phóng theo từng phần.
- [TransferPanel.tsx](../apps/web/src/features/order-composer/TransferPanel.tsx), [HandoverPanel.tsx](../apps/web/src/features/shift-handover/HandoverPanel.tsx), [SaleStatusPage.tsx](../apps/web/src/pages/kitchen/stock/SaleStatusPage.tsx): các màn thao tác tương ứng.

## Bước vừa bổ sung: nháp và yêu cầu hủy

- [useDraft.ts](../apps/web/src/features/order-composer/useDraft.ts): tự lưu sau 800 ms, tuần tự hóa ghi nháp, thử lại cùng mã/nội dung khi mất xác nhận; cảnh báo trước khi rời trang có thay đổi chưa lưu. Khi xung đột phiên bản, giữ nội dung trên màn hình, không tự ghi đè nháp máy chủ.
- [OrderPage.tsx](../apps/web/src/pages/service/table-order/OrderPage.tsx): sửa số phần/topping/ghế/ghi chú, hiện giá thay đổi để đồng ý, quản lý focus hộp thoại; khóa sửa khi chưa biết kết quả gửi bếp và cho thử lại cùng lần gửi.
- [004_order_cancellation_requests.sql](../apps/api/database/migrations/004_order_cancellation_requests.sql): lịch sử yêu cầu hủy, một yêu cầu chờ duyệt mỗi phần, người/lý do duyệt, chính sách nguyên liệu, giá trị giảm tạm tính theo giá chốt.
- [CancellationRequests.tsx](../apps/web/src/features/order-composer/CancellationRequests.tsx): phục vụ gửi yêu cầu và xem lịch sử; bảng bếp hiển thị lý do, duyệt/từ chối. Phần chờ duyệt hủy tạm dừng chuyển bước; khi duyệt, nhả giữ nếu chưa nấu hoặc ghi tiêu hao/hao hụt nếu đã nấu, không trừ kho lần hai.
- Chính sách hiện có: phần được duyệt hủy không tính tiền. Chưa hỗ trợ tính một phần tiền cho món hủy hoặc thay món tự động; món thay thế được gọi ở lượt mới.
- Chưa chạy migration, ứng dụng, build hoặc kiểm thử cho các thay đổi này.

## Thứ tự tiếp tục

### Bổ sung giao diện trang chính

- `apps/web/src/features/home-experience/`: hiệu ứng xuất hiện khi cuộn và theo dõi thiết lập giảm chuyển động của hệ thống/tài khoản; nội dung không bị ẩn nếu thiếu API hoạt họa.
- `apps/web/src/styles/public/experience.css`: lớp giao diện công khai riêng, hero dạng vòm, màu theo theme, thẻ món, minh họa tô mì, bố cục điện thoại và các trạng thái tương tác.
- Trang chủ: lọc gợi ý/không cay/cay/còn phục vụ từ dữ liệu API, trạng thái đang tải/rỗng/lỗi và tải lại, ảnh lỗi chuyển sang minh họa, liên kết đặt bàn/tra cứu/địa chỉ.
- Menu di động hiển thị đầy đủ liên kết; hỗ trợ Escape, liên kết bỏ qua điều hướng và focus nội dung sau chuyển trang.
- Cảnh chef: bốn nhịp minh họa, chọn nhịp/tạm dừng/xem lại, hơi nóng/topping, phối cảnh theo chuột; tái sử dụng bộ đệm sợi mì, giới hạn khoảng 30 fps, bỏ qua render khi khuất/tab ẩn hoặc tạm dừng. Có nhánh tĩnh khi giảm chuyển động, lỗi WebGL hoặc lỗi tải module.
- Mới rà soát và định dạng mã nguồn; **chưa chạy ứng dụng, xem trình duyệt, build hay kiểm thử**. Cần xem trên thiết bị thực trước khi kết luận chất lượng hình ảnh/hiệu năng.

1. Hoàn thiện §7–8: thứ tự lên món, phân công lại có lý do, ưu tiên và bộ lọc theo khu vực/trạm/người phụ trách; phục hồi thao tác sau khi đóng hẳn trình duyệt.
2. Hoàn thiện §5–6: lịch đặt cấu hình/đổi giờ, sơ đồ kéo thả, nhóm biến thể, lịch bán và thư viện ảnh.
3. Hoàn thiện §9–12: đơn vị nhập, chính sách tính tiền và ngày kinh doanh có phiên bản, báo cáo và truy vết đầy đủ.
4. Hoàn thiện §4, §13–14, §18: tài sản chef/video, quản lý upload/giấy phép, thông báo và SSE, khả năng tiếp cận.
5. Sau khi người dùng chuyển sang giai đoạn kiểm tra mới chạy migration/seed, build và kiểm thử; hiện chưa thực hiện.

## Lưu ý dữ liệu mẫu

Không có ảnh/video nhà hàng thật trong dự án. Hình tô mì là minh họa CSS; cảnh chef là hình học do mã nguồn dựng. Nguồn âm, mô hình và ảnh thật phải được bổ sung với quyền sử dụng phù hợp. Thông tin ngân hàng thật không được đưa vào QR mô phỏng. Tài khoản mẫu có mật khẩu ở `.env`, không công khai trong tài liệu.

## Cập nhật giao diện — 08/12/2026

Phần này cập nhật trạng thái mới nhất, thay cho các ghi chú chưa chạy kiểm thử ở những bước cũ.

- Thay hero chef bằng bố cục biên tập Nhật hiện đại: ảnh món lớn, lựa chọn Shoyu/Miso/Tantan, hiệu ứng nhẹ có nút tắt và tôn trọng giảm chuyển động.
- Ba họ font tự lưu trữ, bảng màu và lớp giao diện dùng chung trong `styles/themes/modern-japan.css`; bố cục điện thoại cho trang khách và không gian vận hành.
- Thêm bốn ảnh AI món ăn dùng xuyên suốt trang chủ, menu, chi tiết và gọi món. Ảnh thật được nhập qua dữ liệu món vẫn được ưu tiên.
- Menu có bộ lọc danh mục, ngân sách và sắp xếp giá. Gọi món có ảnh, lọc danh mục, tăng/giảm số lượng nháp và trạng thái lựa chọn rõ hơn.
- Sơ đồ bàn dạng lưới hình bàn/ghế, tìm kiếm, lọc trạng thái/khu vực, bảng chi tiết nhận khách và tăng/giảm số khách. Chưa bổ sung kéo thả vị trí bàn.
- Typecheck và build production đã thành công. Sáu bài Playwright kiểm tra trang chủ desktop/mobile, giảm chuyển động, điều hướng, lỗi tải menu, bảo vệ đăng nhập, chọn bàn và lọc giá đã chạy đạt. Bài bàn dùng API giả lập, không thay dữ liệu vận hành. Server thử tại `http://localhost:4000` phục vụ bản build mới.

## Khôi phục và phát triển hoạt cảnh nền quán ramen — 08/12/2026

- `features/chef-scene/restaurantScene.ts`: không gian 3D dựng bằng mã, quầy gỗ, cửa shoji, đèn lồng, cây, tô mì có topping; đầu bếp kéo mì và hai khách đưa đũa ăn mì. Nhân vật theo phong cách mô hình thu nhỏ, không phải người thật.
- Khớp tay dùng IK hai đoạn có độ dài cố định; đầu, thân, chân, đũa và sợi mì chuyển động liên tục theo thời gian, bỏ cơ chế nhảy tư thế theo chương của cảnh cũ. Chân giữ vị trí đứng/ngồi, không có hoạt cảnh đi bộ.
- `ChefScene.tsx`: render theo requestAnimationFrame, không khóa 30 fps; giới hạn mật độ điểm ảnh và tự giảm khi chậm kéo dài. Gộp vật thể tĩnh theo vật liệu, dùng lại bộ đệm sợi mì. Dừng render khi ẩn tab hoặc cuộn khỏi cảnh; giải phóng GPU khi rời trang.
- `styles/public/restaurant-hero.css`: hoạt cảnh là nền hero, lớp phủ giữ độ tương phản chữ, bố cục riêng điện thoại. Giữ nút đặt món/đặt bàn và ảnh chọn hương vị.
- Tạm dừng và giảm chuyển động hiển thị mô hình tĩnh; không có WebGL hoặc mất context sẽ hiện ảnh món dự phòng. Không có âm thanh tự phát.
- Bản cuối đã build/typecheck thành công và vượt qua 8 bài kiểm tra trình duyệt, gồm chuyển động/tạm dừng, chế độ tĩnh, WebGL dự phòng và bố cục điện thoại. Chưa đo FPS trên điện thoại thật; hiệu năng phụ thuộc GPU thiết bị.

## Trau chuốt mỹ thuật và khám phá không gian

- Nội thất bo cạnh, mái gỗ, biển hiệu NhatLee, rèm chữ Nhật, tranh chữ, chai gốm và ánh sáng điểm từ đèn lồng. Nhãn trang trí được vẽ bằng canvas trong mã, không tải tài sản ngoài.
- Nhân vật có cổ áo, khuy, tóc, chân mày, ánh mắt, má và khớp khuỷu được nối mềm hơn; chớp mắt lệch nhịp giữa các nhân vật.
- Bổ sung lựa chọn góc nhìn Toàn quán / Bên quầy. Camera chuyển dần khi đang phát; đổi trực tiếp nếu tạm dừng/giảm chuyển động để giữ đúng thiết lập người dùng. Kiểm tra bao gồm đổi góc và giữ ảnh đứng yên sau khi đổi.
- Build/typecheck thành công. Module Three.js được tải riêng khi vào trang chủ; vẫn còn cảnh báo kích thước chunk trên 500 kB trước gzip.

- Xác nhận bản cuối: 8/8 bài Playwright đạt; đã xem ảnh chụp toàn quán, cận quầy và điện thoại. Chưa đánh giá FPS trên thiết bị di động thật.
