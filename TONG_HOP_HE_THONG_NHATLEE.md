# NhatLee Ramen House · Tổng hợp công nghệ, chức năng và hiệu ứng

**Cập nhật ngày 28/12/2026** · [Mở bản local](http://localhost:4000/) · [Phần bổ sung theo banmoibosung.md](#bo-sung-2812)

### Bổ sung cho khách hàng ngày 28/12

- Giao diện dùng con trỏ hệ thống cùng nhãn theo chuột. CSS View Timeline tạo chuyển động khi cuộn trên trình duyệt hỗ trợ. Tô mì nội suy góc xoay, mức nâng mì và thu phóng. Nhân viên chuyển dần giữa các tư thế.
- Phim chuyển góc máy bằng nội suy, bỏ lớp phủ đen khi đổi cảnh. Phần Chuyện của NhatLee có truyện ngắn hư cấu **Đường chỉ đỏ dưới tấm rèm**.
- [Omakase](http://localhost:4000/omakase) có bốn mùa, mỗi mùa bốn món, ảnh, gợi ý trà, lưu ý thành phần và liên kết chi tiết. Lịch mở bán vẫn do quán quản lý riêng. Đợt bổ sung thứ hai thêm 16 món theo mùa ngoài 20 món của đợt đầu.
- [Thành viên](http://localhost:4000/thanh-vien) có hình đầu bếp cúi chào bên phải và lời cảm ơn cá nhân hóa khi đăng nhập.

- [Trang chủ](http://localhost:4000/) ưu tiên tô ramen Three.js khi thiết bị cho phép. Mặt nước dùng gợn theo giọt rơi, có váng dầu, phản sáng và vân thịt xá xíu. Ba nhân viên nấu mì, cán bột và bưng món chuyển động lệch nhịp. Cảnh bếp điều chỉnh độ phân giải theo tốc độ dựng hình.
- [Câu chuyện](http://localhost:4000/cau-chuyen) có phim 3D hư cấu **Đến khi cạn tô** dựng trực tiếp trong trình duyệt, gồm 10 chương, 30 cảnh, dài 5 phút ở tốc độ thường. Có phụ đề, lời kể bằng giọng tiếng Việt nếu thiết bị hỗ trợ, tua, chọn chương, đổi tốc độ, toàn màn hình và bản đọc. Phim tự dừng khi ẩn thẻ. Máy thiếu WebGL có ảnh thay thế.
- [Ghé quán](http://localhost:4000/ghe-quan) có ba điểm mẫu tại TP.HCM, ảnh phối cảnh kéo ngang và sơ đồ tương đối. Khi khách cho phép định vị, trình duyệt xếp quán theo khoảng cách đường chim bay. Google Maps tính lộ trình theo phương tiện đã chọn. Cần thay tọa độ, đặc điểm và ảnh mẫu trong [Locations.tsx](apps/web/src/features/visit/Locations.tsx) và thư mục ảnh trước khi dùng cho chi nhánh thật.
- [Thực đơn](http://localhost:4000/thuc-don) bổ sung 16 món ăn và 4 đồ uống với 40 ảnh toàn món và cận cảnh. [Tập lệnh nhập món](apps/api/database/seeds/washoku.ts) bỏ qua mã hoặc đường dẫn trùng. Giá, tồn kho, định lượng và thông tin dị ứng là mẫu, cần đối chiếu với bếp trước khi mở bán.

Phần kiểm thử bên dưới thuộc phiên bản trước ngày 28/12. Bản cập nhật này đã đóng gói, áp dụng migration và khởi chạy tiến trình local. Chưa chạy kiểm thử hoặc kiểm tra kiểu cho bản mới.

Tài liệu mô tả phiên bản trong thư mục dự án hôm nay, kể cả mã đang sửa chưa commit. Phần chức năng dựa trên mã nguồn. Phần [kiểm thử](#kiem-thu) ghi riêng những gì đã chạy thực tế. Các trang nội bộ cần tài khoản và quyền phù hợp. Dữ liệu hiển thị còn phụ thuộc cơ sở, ca làm, cấu hình, lịch mở bán và trạng thái đăng nhập.

| Tra cứu nhanh | Nội dung |
|---|---|
| [1. Công nghệ](#cong-nghe) | Kiến trúc, thư viện, dữ liệu, cách đồng bộ |
| [2. Trang khách](#khach) | Trang chủ, khám phá, thực đơn, tùy chỉnh, đặt bàn, Omakase, câu chuyện, đánh giá |
| [3. Thành viên và QR](#thanh-vien) | Tài khoản khách, ưu đãi, hóa đơn, mang đi, gọi món tại bàn |
| [4. Nhân viên](#nhan-vien) | Đăng nhập, hồ sơ, ca làm, phục vụ, bếp, kho, thu ngân |
| [5. Quản trị](#quan-tri) | Báo cáo, quản lý quán, cấu hình, đường dẫn chuyển hướng |
| [6. Hiệu ứng](#hieu-ung) | Chuyển động CSS, cảnh 3D, điều khiển, âm thanh, ảnh, khả năng tiếp cận |
| [7. Chạy và kiểm thử](#kiem-thu) | Lệnh local, kết quả, giới hạn và các tình huống cần xác nhận |

**Cách đọc đường dẫn.** Các liên kết mở máy chủ local ở cổng 4000. Thay `:slug`, `:id`, `:tableCode` bằng giá trị thật lấy từ màn hình trước. Dấu `#` chỉ vị trí hoặc dữ liệu trong trang. Một số địa chỉ cùng mở một màn hình, tài liệu ghi rõ ở từng mục.

<a id="cong-nghe"></a>

## 1. Công nghệ và cấu trúc hệ thống

| Thành phần | Công nghệ và công dụng |
|---|---|
| Tổ chức mã | Node.js từ 22.12, npm workspaces, TypeScript 5.9. [apps/web](apps/web) và [apps/api](apps/api) dùng chung kiểu, quy ước dữ liệu ở [packages/contracts](packages/contracts) và thành phần ở [packages/ui](packages/ui). |
| Web | React 19, React DOM, React Router 7, Vite 7 và plugin React. Tải màn hình theo nhu cầu bằng lazy và Suspense. Dùng hook để quản lý biểu mẫu, phiên, trạng thái tải, lỗi và thử lại. |
| Giao diện | CSS theo chủ đề, biến màu, Grid, Flexbox, media queries, SVG, Lucide React. Fontsource cung cấp Be Vietnam Pro, Barlow Condensed, Noto Serif, Noto Serif JP, Cormorant Garamond, Inter và JetBrains Mono. |
| Đồ họa | Three.js 0.187 và WebGL dựng cảnh bằng hình học, vật liệu, đèn, camera. Canvas 2D tạo thẻ PNG. CSS keyframes, scroll timelines, Web Animations API, requestAnimationFrame, IntersectionObserver và ResizeObserver điều khiển chuyển động. |
| Đa ngôn ngữ | i18next và react-i18next với tiếng Việt, Anh, Nhật. Phần chưa dịch vẫn dùng tiếng Việt. Tiền VND, giờ nghiệp vụ Việt Nam. |
| Trình duyệt | Fetch, URLSearchParams, Clipboard, Web Audio, HTML audio/video, Notification, QRCode, localStorage và sessionStorage. Manifest và service worker hỗ trợ cài ứng dụng web và xem thực đơn đã lưu. |
| Máy chủ | Express 5 trên Node.js, REST JSON dưới `/api/v1`, kiểm tra dữ liệu bằng Zod 4. tsx chạy mã phát triển, tsup đóng gói API, dotenv đọc cấu hình. |
| Dữ liệu | PGlite lưu cục bộ trong `.data/pglite` cho một tiến trình API. PostgreSQL qua pg cho môi trường triển khai. Có giao dịch, migration SQL, kiểm tra phiên bản khi khởi động, dữ liệu mẫu và công cụ sao lưu/khôi phục PostgreSQL. |
| Cập nhật | Luồng sự kiện SSE đọc bằng Fetch, cập nhật theo nhóm dữ liệu, kết nối lại và tải lại khi quay về tab. Nếu mất luồng, cơ chế dự phòng kiểm tra mỗi 8 giây cho khách QR hoặc 10 giây cho luồng thường khi tab đang hiện. Một số trang có lịch cập nhật riêng. |
| Truy cập | Phiên đăng nhập, cookie-parser, Helmet, giới hạn tần suất, kiểm tra nguồn yêu cầu, quyền theo thao tác, nhật ký và OTPAuth cho xác thực hai lớp. Cơ chế phiên QR, tài khoản khách và nhân viên tách riêng. |
| Kiểm thử và đóng gói | TypeScript, Node test runner, Supertest, Playwright với Edge, Prettier, concurrently, PowerShell. Có cấu hình GitHub Actions, Render và Docker Compose cho PostgreSQL local. |
| Phần mở rộng | [Flutter](apps/mobile) có mã ứng dụng khách xem món, đặt mang đi và theo dõi. [Identity lab](infra/identity-lab) có Keycloak và API báo cáo thử nghiệm riêng. Mỗi cơ sở có thể chạy API và cơ sở dữ liệu riêng. |

**Luồng nghiệp vụ chính.** Khách tìm món hoặc đặt chỗ → nhân viên nhận khách và mở phiên bàn → gọi món trực tiếp hoặc duyệt đơn QR → bếp nhận từng phần, ghi nhận nguyên liệu và báo sẵn sàng → phục vụ xác nhận bưng → thu ngân chốt tiền, in hóa đơn → đối soát, báo cáo và chăm sóc khách. Đơn mang đi có mã nhận riêng và bước nhân viên xác nhận.

<a id="khach"></a>

## 2. Các trang dành cho khách

### 2.1. [Trang chủ](http://localhost:4000/) · `/`

| Khu vực | Thao tác và nội dung | Hiệu ứng |
|---|---|---|
| Mở trang | Logo tô ramen hiện một lần trong mỗi tab khi vào trang chủ trực tiếp, không có phần neo. Có thể bỏ qua bằng chạm, phím hoặc cuộn. | Logo lớn giữa nền tối thu nhỏ, mờ dần rồi lộ trang chính. |
| Tô mì chính | Ưu tiên Shoyu nếu có trong nhóm hiển thị. Đổi ảnh tối đa ba món nền, mở thư viện, chuyển sang tô 3D, bật hoặc dừng chuyển động, bật hoặc tắt tiếng mưa. Đi tới thực đơn, đặt bàn hoặc khu tham quan. | Ảnh viền mềm, đèn lồng, họa tiết sóng, núi Phú Sĩ, hơi nóng, chữ và con dấu xuất hiện. Tô đổi góc theo chuột, đũa nâng mì. Ánh sáng đổi theo giờ. |
| Tình hình quán | Xem giờ, số bàn có thể nhận khách, chỗ ở quầy, thời gian ra món trung bình trong 2 giờ qua, cập nhật khoảng 30 giây, món nổi bật và làm mới dữ liệu. | Các khối hiện theo vị trí cuộn, số liệu thay đổi sau khi tải lại. |
| Ramen đặc trưng | Lọc gợi ý, không cay, có cay hoặc đang phục vụ. Xem giá, mô tả, độ cay, độ đậm, thời gian, thành phần và dị ứng. Lưu yêu thích, chuyển ảnh, mở chi tiết, tô mẫu 3D hoặc chọn topping. | Thẻ nổi, ảnh phóng nhẹ, ghi chú hiện khi rê chuột, tim đổi trạng thái, ảnh mở lớn trong hộp thoại. |
| Tô tùy chọn | Chọn nước dùng, phần thêm, xem tổng dự kiến và chuyển sang trình tạo sáu bước. Bản xem trước chưa gửi món. | Tính lại giá ngay sau mỗi lựa chọn. |
| Nghề làm mì và Omakase | Xem các bước làm mì, ảnh Shoyu, thông tin đầu bếp, thực đơn mùa, mức giá, thời lượng và liên kết đặt chỗ. | Ảnh bám theo khi cuộn ở bố cục phù hợp, khung ảnh mở dần, nội dung trượt lên. |
| Tham quan | Mở hoặc đóng cảnh 3D, xem toàn quán hoặc bên quầy, đổi ngày đêm, chào cả quán, tạm dừng. | Đầu bếp kéo mì, khách dùng bữa và chào, đèn đung đưa, hơi nước bay. |
| Cộng đồng và cuối trang | Xem nhận xét công khai, món được phục vụ nhiều, lối vào câu chuyện và thành viên. Chân trang có thông tin quán, liên kết, câu hỏi thường gặp và tùy chọn cài web khi được hỗ trợ. | Các khối hiện theo cuộn, mục hỏi đáp mở/thu, thẻ thành viên trang trí. |

### 2.2. [Khám phá](http://localhost:4000/kham-pha) · `/kham-pha`

- **Hành trình vị giác.** Ảnh phố đèn lồng có mưa, liên kết cơ sở nếu được cấu hình, đường tắt đến tìm vị, tham quan, mang đi, hộ chiếu, trợ lý và tuyển dụng.
- **Tìm món.** Chọn nhanh Vị nhẹ, Béo đậm hoặc Thử vị cay. Tự chỉnh cay 0–5, đậm 0–3, ngân sách từng món, từ khóa thích và cần tránh. Xếp hạng món đang bán bằng công thức dựa trên các lựa chọn. Thanh điểm trên 100 thể hiện độ phù hợp ước tính. Lọc theo mô tả không đảm bảo loại trừ dị nguyên.
- **Kết quả.** Xem nhóm gợi ý, bốc ngẫu nhiên một món, quay lại danh sách, xem ảnh và đánh giá, xem chi tiết, tải thẻ PNG, gửi Hợp gu hoặc Chưa hợp. Có gợi ý tổ hợp đôi và tiết kiệm khi đủ món. Giá tổ hợp cộng theo giá niêm yết.
- **Hộ chiếu** tại `#ho-chieu`. Theo dõi dấu từ các phần đã phục vụ có liên kết thành viên, huy hiệu và nhiệm vụ như tô đầu tiên, số loại ramen, lượt ghé, công thức, đánh giá, giới thiệu bạn, món mùa, Omakase, thử cay và topping. Xem ngày thử lần đầu, số lượt, lấy liên kết mời bạn, tải thẻ thành tích PNG và bình chọn món trong tháng. Từ ba dấu món có thể mở công thức bí mật nếu quán có topping phù hợp.
- **Trợ lý** tại `#tro-ly`. Tra cứu bằng từ khóa về món, giá, giờ, địa chỉ, đặt bàn, ưu đãi, điểm và hóa đơn của tài khoản hiện tại. Xử lý tại ứng dụng. Câu hỏi dị ứng hướng khách xác nhận với bếp.
- **Hiệu ứng.** Mưa ngang hiên, ảnh từ cận về khung chuẩn, nút đổi màu, thẻ kết quả và dấu hiện theo cuộn. Thư viện mở bằng chạm hoặc bàn phím.

### 2.3. [Tham quan 3D](http://localhost:4000/kham-pha-3d) · `/kham-pha-3d`

Kéo xoay, phóng thu, chọn góc quầy hoặc khu bàn, bấm biển hiệu mở thực đơn, chọn bàn xem tình trạng sơ bộ. Dữ liệu bàn làm mới khoảng 10 giây. Cần kiểm tra lại đúng khung giờ tại trang đặt bàn. Có chế độ nhẹ, tạm dừng, mở hoặc khép cửa trượt, lựa chọn thời tiết, rèm chuyển động, mưa, tuyết hoặc cánh anh đào và điểm sáng trên đối tượng. Mục âm nhạc và góc bếp dùng tệp âm thanh khách tự chọn trên máy và video được quán cho phép nếu đã cấu hình. Không có camera trực tiếp mặc định.

### 2.4. [Thực đơn](http://localhost:4000/thuc-don) · `/thuc-don`

- Khung gợi ý ưu tiên vị thanh nhẹ, đậm đà hoặc cay nồng trong nhóm ramen còn bán có ảnh và khớp bộ lọc. Đổi gợi ý, xem món hoặc mở tùy chỉnh. Ảnh đổi theo món, có hơi nóng và chuyển động phóng nhẹ.
- Tìm tên, chọn danh mục, ngưỡng cay, độ đậm, ngân sách, món còn bán, nhóm nổi bật, giới hạn theo ca hoặc yêu thích. Sắp xếp theo đề xuất, giá hai chiều hoặc thời gian chuẩn bị. Bộ lọc lưu trong địa chỉ trang, có thể xóa.
- Thẻ món có ảnh hoặc hình thay thế, ghi chú, nhãn tình trạng, vị, giá, thông tin thành phần, yêu thích và so sánh tối đa hai món. Có khay và hộp thoại so sánh.
- Làm mới theo chu kỳ khoảng 60 giây, khi tab hiện lại hoặc có mạng. Nếu đã lưu dữ liệu, có thể xem bản thực đơn ngoại tuyến và thử kết nối lại. Giá và tồn cần xác nhận khi đặt.
- Khi cuộn, thẻ hiện dần, khung ảnh mở rộng. Khi rê chuột, thẻ nâng, bóng đổ đổi, ảnh phóng nhẹ. Trên hình tô dự phòng có hơi nước.

### 2.5. Chi tiết món · `/thuc-don/:slug`

Mở từ tên món. Xem ảnh lớn, ảnh thu nhỏ, mô tả, giá, tình trạng, khẩu vị, tùy chọn, thành phần và dị ứng. Chọn phần thêm, xem lại giá và chuyển sang tùy chỉnh nếu phù hợp. Liên kết trở về giữ tham số tìm kiếm khi đi từ danh sách có bộ lọc. Có giao diện đọc dữ liệu đã lưu khi mất mạng.

**Thư viện ảnh dùng chung.** Bấm ảnh ở trang chủ, Khám phá, Thực đơn hoặc chi tiết để mở hộp thoại. Dùng nút trước/sau, ảnh nhỏ, phím trái/phải hoặc vuốt ngang. Đóng bằng nút, Escape hoặc chạm nền ngoài. Hiện số ảnh, tên, giá, mô tả, điểm trung bình có trọng số, tổng đánh giá và tối đa hai nhận xét công khai về **quán**. Có trạng thái đang tải, chưa có nhận xét và lỗi. Chưa có điểm độc lập cho từng món.

### 2.6. [Tự tạo ramen](http://localhost:4000/tu-tao-ramen) · `/tu-tao-ramen`

1. Chọn nền nước dùng đang bán hoặc mở công thức đã lưu, dán liên kết.
2. Chọn kiểu sợi mì.
3. Chọn độ chín mong muốn.
4. Chỉnh cay, mặn, béo, hành, tỏi và lượng nước dùng.
5. Chọn topping và kích thước phần mì tùy cấu hình.
6. Kiểm tra khả dụng, tổng tiền, thành phần, dị ứng, đặt tên, lưu hoặc chia sẻ công thức.

Xem trước 2D hoặc bật tô 3D, xoay, thu phóng, xem từng lớp, chạm nguyên liệu, chụp PNG và giữ một tô để đối chiếu. Đổi nền có thể đặt lại khẩu vị và phần thêm. Chuyển bước đưa tiêu điểm về tiêu đề. Bản công khai cho chia sẻ với nhân viên hoặc đi đặt bàn. Khi mở từ luồng gọi món được hỗ trợ, có thể thêm cấu hình vào giỏ.

### 2.7. Đặt bàn, Omakase và tra cứu

| Trang | Chức năng | Phản hồi và hiệu ứng |
|---|---|---|
| [Đặt bàn](http://localhost:4000/dat-ban) · `/dat-ban` | Chọn ngày, số khách, giờ đến, khu và bàn hoặc nhờ quán xếp. Xem bàn phù hợp, giờ còn chỗ, nhập tên, liên hệ, yêu cầu, xác nhận hoặc đăng ký chờ. Giao diện hiện ghi nhận khách từ 11 giờ đến trước 21 giờ, thời lượng 90 phút. | Cảnh quán nền, sơ đồ bàn ghế, đánh dấu vị trí đang chọn, xem ảnh vị trí nếu có, dùng thanh trượt xoay mô hình từ 0 đến 360 độ, trạng thái giờ và nút gửi thay đổi theo lựa chọn. |
| [Omakase](http://localhost:4000/omakase) · `/omakase` | Ba mục Đầu bếp, Theo mùa, Trước khi đến. Xem nội dung suất, đầu bếp, quầy, giá mỗi người, thời lượng và chính sách cọc. Chọn ngày, lọc tất cả ngày, làm mới, chọn suất, số người, ghế, liên hệ, dị ứng, ghi chú. Tính tổng và xác nhận chính sách hoặc đăng ký chờ. | Đổi ảnh đầu bếp, nước dùng và đèn lồng. Nội dung trượt lên. Ghế chọn nổi bật, ghế bận bị khóa. Khi không có suất, hiển thị thông tin tham khảo nếu đã cấu hình. |
| [Tra cứu](http://localhost:4000/tra-cuu-dat-ban) · `/tra-cuu-dat-ban` | Nhập mã riêng để xem trạng thái, giờ, bàn hoặc ghế. Tùy trạng thái có thể đổi giờ, hủy, rời hàng chờ hoặc nhận lượt. Có ước tính thời gian khi đủ lịch sử. | Trạng thái và hạn xác nhận cập nhật. Có thể xin quyền báo khi đến lượt nếu trình duyệt hỗ trợ. Cần giữ trang mở. |

**Ghế liền nhau.** Khi nhóm trên một người có đủ ghế, hệ thống tìm dãy số ghế liên tiếp còn trống. Nếu chỉ còn ghế rời, khách được báo trước. Nếu tổng số ghế không đủ, chuyển sang đăng ký chờ. Thay số khách hoặc ghế sẽ bỏ dấu xác nhận cũ. Lịch công khai làm mới khoảng 15 giây. Quán có thể giữ lượt tối đa 5 phút cho người được mời xác nhận. Xem chính sách cọc chưa đồng nghĩa đã chuyển tiền.

### 2.8. Nội dung, liên hệ và phản hồi

| Trang | Chức năng | Hiệu ứng |
|---|---|---|
| [Câu chuyện](http://localhost:4000/cau-chuyen) · `/cau-chuyen` | Bốn chương Cửa quán, Sợi mì, Nước dùng, Tô mì. Chuyển thủ công hoặc tự chạy, tạm dừng, mở trang tạo ramen. Đọc câu chuyện do quán nhập, phát video nếu có nguồn, đi tới Omakase. | Ảnh thay theo chương, số thứ tự và chữ Nhật, hơi nóng ở hai chương cuối. Thanh thời gian 7 giây mỗi chương khi bật tự chạy. Dừng ở cuối, có thể phát lại. |
| [Ghé quán](http://localhost:4000/ghe-quan) · `/ghe-quan` | Tên, địa chỉ, giờ, liên hệ, bản đồ nếu có, đặt bàn. Xem điểm trung bình, số lượt, phân bố 1–5 sao, nhận xét, ngày đăng và phản hồi quán. | Ảnh phố đèn lồng, mưa, thanh phân bố sao, thẻ đánh giá hiện theo cuộn. |
| [Viết đánh giá](http://localhost:4000/viet-danh-gia) · `/viet-danh-gia` | Nhập mã mời hợp lệ, tên hiển thị, sao và nội dung. Gửi để quán kiểm duyệt. | Phản hồi gửi, lỗi và kết quả. Chỉ bài công khai mới lên danh sách. |
| [Tuyển dụng](http://localhost:4000/tuyen-dung) · `/tuyen-dung` | Đọc tin còn hạn từ sổ nội bộ và làm theo hướng dẫn ứng tuyển trong bài. | Bố cục bài theo khối, dùng hiệu ứng xuất hiện chung. |

<a id="thanh-vien"></a>

## 3. Thành viên, mang đi và gọi món QR

### 3.1. Các địa chỉ tài khoản khách

| Đường dẫn | Cách hoạt động |
|---|---|
| [Thành viên](http://localhost:4000/thanh-vien) · `/thanh-vien` | Màn hình chính kèm thẻ hạng tương tác. Chọn hạng để xem ngưỡng điểm, giảm giá, quyền lợi và ưu tiên đặt bàn. Khách chưa đăng nhập có lối vào biểu mẫu. Khách đã đăng nhập xem tiến độ, điểm còn thiếu và lời chào. Có lối tắt tới món yêu thích và hộ chiếu. |
| [Đăng ký](http://localhost:4000/dang-ky) · `/dang-ky` | Mở cùng màn hình ở chế độ tạo tài khoản. Hỗ trợ mã mời nếu có trong địa chỉ. |
| [Ưu đãi](http://localhost:4000/uu-dai) · `/uu-dai` | Dùng chung màn hình thành viên có bảng hạng và ưu đãi, điều kiện, thời hạn và mã tùy dữ liệu. |
| `/khach-hang/*` | Các đường dẫn con, ví dụ `/khach-hang/lich-su`, dùng chung màn hình thành viên. Riêng thành tích được chuyển tới hộ chiếu. |
| [Hóa đơn khách](http://localhost:4000/hoa-don) · `/hoa-don` | Dùng mã riêng sau dấu # trên liên kết được cấp. Xem hóa đơn, các khoản thanh toán, quyền lợi và hoàn tiền nếu có. In hoặc lưu PDF qua trình duyệt. |

**Các nhóm chức năng trong màn hình thành viên**

- Đăng nhập email và mật khẩu, đăng ký, lưu mã khôi phục khi được cấp, đặt lại mật khẩu, đăng xuất.
- Xem hạng, điểm khả dụng, tổng điểm đã tích, lượt ghé, số tiền đã chi. Tạo mã dùng một lần cho thu ngân kèm giới hạn điểm cho phép đổi. Mã có hiệu lực 10 phút, mã mới thay mã cũ.
- Lưu hồ sơ, khẩu vị, điều cần tránh, lựa chọn nhận ưu đãi qua email. Quản lý món yêu thích, công thức và lưu danh sách trên thiết bị vào tài khoản.
- Xem hóa đơn, in, gọi lại món khi có phiên QR hợp lệ và gửi khảo sát. Gọi lại kiểm tra giá, tình trạng món và phần thêm hiện tại. Khách cần rà soát khẩu vị và ghi chú.
- Xem sổ điểm, liên kết lịch đặt bàn, quản lý thiết bị, đổi mật khẩu, đăng xuất các thiết bị, xác nhận xóa tài khoản.
- Thẻ thành viên có nền họa tiết, phối màu theo hạng, góc nghiêng phối cảnh, ánh sáng quét, xoay nhẹ khi rê chuột, nội dung và thanh tiến độ thay đổi theo hạng. Các mục hồ sơ mở/thu tại chỗ.

### 3.2. [Mang đi](http://localhost:4000/mang-di) · `/mang-di`

Xem tên, giá và dị nguyên của món. Chọn số lượng, nhập người nhận, liên hệ và giờ nhận từ 15 phút đến 48 giờ tới. Gửi yêu cầu, lưu mã nhận riêng, tra cứu tình trạng, hủy khi còn được phép hoặc quên mã trên máy. Trang phân biệt chờ xác nhận, bếp đang làm, sẵn sàng nhận và hủy. Khách thanh toán khi đến nhận. Nhân viên xử lý ở `/phuc-vu/mang-di`.

### 3.3. Các trang gọi tại bàn

Các đường dẫn sau dùng chung màn hình GuestPage. Cần quét đúng QR và có phiên bàn hợp lệ. Khi chưa tham gia hoặc phiên đã hết, giao diện hướng dẫn quét hoặc nhập lại mã.

| Đường dẫn | Chức năng và phản hồi trực quan |
|---|---|
| `/ban/:tableCode` | Xác định bàn, nhập mã phiên và tham gia. Hiển thị lỗi nếu không vào được bàn. |
| `/tai-ban/thuc-don` | Tìm món theo tên hoặc nhóm, xem món còn bán, tùy chọn, số lượng, ghi chú và thêm vào giỏ. |
| `/tai-ban/gio-hang` | Xem từng dòng, sửa giỏ, kiểm tra tạm tính, gửi yêu cầu cho nhân viên, thử gửi lại khi gián đoạn hoặc chuyển sang giỏ chung. |
| `/tai-ban/nhom` | Tham gia nhóm, mời bằng liên kết, sao chép lời mời, xem thành viên, giỏ chung, gán phần riêng hoặc dùng chung. |
| `/tai-ban/don-hang` | Theo dõi lượt cá nhân hoặc nhóm, trạng thái duyệt và phần món. Khi bếp làm xong có dòng báo số phần chờ bưng. |
| `/tai-ban/ho-tro` | Gọi nhân viên, xin nước, đũa, muỗng, khăn giấy hoặc yêu cầu hỗ trợ món ăn. Nhập ghi chú, gửi và xem yêu cầu đang chờ hoặc đang xử lý. Có kiểm tra yêu cầu trùng. |
| `/tai-ban/chia-tien` | Yêu cầu chia tiền. Trong luồng nhóm có cách tính theo món hoặc chia đều, phần dùng chung được phân bổ cho nhóm. |
| `/tai-ban/thanh-toan` | Gửi yêu cầu tính tiền tới nhân viên và theo dõi xử lý. Thu ngân xác nhận giao dịch ở màn hình nghiệp vụ. |

Thẻ trạng thái, số phần sẵn sàng, tổng tiền và nút đang gửi thay đổi theo dữ liệu phiên. QR vào bàn, QR thành viên và QR mô phỏng thanh toán có ba mục đích riêng.

<a id="nhan-vien"></a>

## 4. Tài khoản nhân viên và vận hành

Các trang bên trong dùng thanh điều hướng theo quyền, trạng thái kết nối, thông báo chưa đọc, đánh dấu đọc từng mục hoặc tất cả và liên kết công việc. Trên màn hình nhỏ, điều hướng và bảng có bố cục thích ứng. Các quyền ghi dưới đây là điều kiện ở cấp tuyến. Máy chủ còn kiểm tra từng thao tác và trạng thái ca.

### 4.1. Truy cập, ca làm và nội bộ

| Đường dẫn | Chức năng và hiệu ứng |
|---|---|
| [Đăng nhập](http://localhost:4000/dang-nhap) · `/dang-nhap` | Đăng nhập nhân viên, nhập mã MFA khi đã bật. Phản hồi lỗi, yêu cầu đổi mật khẩu hoặc chuyển tới khu làm việc được phép. |
| `/doi-mat-khau` | Đổi mật khẩu kể cả khi tài khoản bị yêu cầu đổi ở lần đăng nhập đầu. |
| `/tai-khoan` | Xem hồ sơ, đổi mật khẩu, chỉnh tùy chọn giao diện cá nhân. |
| `/tai-khoan/bao-mat` | Cấu hình xác thực hai lớp, xem và thu hồi thiết bị, đăng xuất máy khác, xem lịch sử đăng nhập. |
| `/phuc-vu/ca` | Mở ca, xem ca hiện tại, việc còn mở, bàn và phần đang chế biến. Gửi, nhận, phản hồi bàn giao. Xem tổng kết, đối soát, đếm tiền, đóng ca và xem lịch sử gần đây. |
| `/lich-lam` · `shift.own` | Xem lịch, chấm công, xin nghỉ hoặc đổi ca. Theo quyền có xếp ca, duyệt yêu cầu, bảng công, thưởng, tạm ứng, bảng lương ca kết thúc, hồ sơ nhân viên và cập nhật quyền kèm thu hồi phiên. |
| `/noi-bo` · `shift.own` | Sổ trao đổi cập nhật định kỳ, đào tạo và xác nhận đã đọc, tuyển dụng, thiết bị, bảo trì, vệ sinh, đồ thất lạc. Đổi nhóm nội dung, xem mục đến hạn hoặc quá hạn, đánh dấu hoàn thành. Quyền quản lý tùy nhóm. |

### 4.2. Phục vụ và điều phối khách

| Đường dẫn | Chức năng | Giao diện và phản hồi |
|---|---|---|
| `/phuc-vu` | Xem ca, lời nhắn, việc đầu/cuối ca, bàn phụ trách, bàn đang phục vụ, yêu cầu hỗ trợ và xử lý đơn QR theo quyền. Công cụ QR hiển thị mã bàn và mã phiên, cho phép xác nhận gửi bếp hoặc từ chối đơn. | Thẻ công việc, số yêu cầu, trạng thái theo ca. |
| `/phuc-vu/so-do` | Tìm bàn, lọc khu và trạng thái, xem chi tiết bàn, chọn số khách, nhận khách, mở phiên, xác nhận dọn xong. | Sơ đồ, màu theo trạng thái, mặt bàn và ghế, ô chọn nổi, chuyển tiêu điểm tới chi tiết. |
| `/phuc-vu/3d` | Dạo sơ đồ quán, xem trạng thái bàn nội bộ và mở phiên liên quan. | Xoay, phóng thu, chọn đối tượng, hiệu ứng thời tiết và đèn. |
| `/phuc-vu/phien/:id` | Xem phiên, chọn món, phần thêm và cấu hình ramen. Sửa số lượng, ghi chú, lưu nháp, xác nhận giá thay đổi, gửi bếp, xem lượt gửi, yêu cầu điều chỉnh/hủy, chuyển hoặc ghép bàn. | Giỏ cập nhật tổng, hộp thoại xác nhận, cảnh báo thay đổi giá và tình trạng từng phần. |
| `/phuc-vu/cho-bung` | Xem các phần bếp đã hoàn thành và xác nhận đã giao. Dùng chung bảng bếp ở chế độ phục vụ. | Danh sách hàng chờ cập nhật theo trạng thái. |
| `/phuc-vu/mang-di` | Mở ca để nhận đơn, xem người nhận, giờ và món. Nhận và gửi bếp hoặc từ chối kèm lý do. Bàn giao qua chờ bưng và thu ngân. | Phiếu theo tình trạng, đồng bộ khi có thay đổi. |
| `/phuc-vu/dat-ban` | Xem lịch và yêu cầu đặt bàn, xếp bàn, xác nhận, hủy hoặc ghi nhận khách không đến theo trạng thái. | Danh sách theo lịch, nút thao tác thay đổi theo tình trạng. |
| `/phuc-vu/omakase` | Tạo suất theo quầy, giờ, gói, đầu bếp, thực đơn, giá và cọc. Xem lịch sử, tìm khách, xem ghế và danh sách, tạm dừng, mở lại, hủy suất hoặc xử lý lịch khách. | Khung giờ, ghế theo số, tình trạng quầy và khách, xác nhận trước thao tác hủy. |

Hai trang lịch đặt cần `reservations.manage`. Các trang tác nghiệp phục vụ khác trong bảng cần `service.write`.

### 4.3. Bếp và kho

| Đường dẫn | Chức năng và phản hồi |
|---|---|
| `/bep` | Điều phối từng phần món, phân trạm, nhận nấu, báo xong, xử lý yêu cầu hủy, báo chậm và sự cố, xem lịch sử chế biến. Thẻ theo trạng thái, thời gian và cảnh báo. Có thể chọn tệp âm báo riêng, bật hoặc tắt âm. |
| `/bep/trang-thai-ban` | Tạm ngừng hoặc mở bán món và topping, đặt số phần nhận thêm, xem giới hạn đang áp dụng. |
| `/bep/gop-y` | Gửi góp ý từ bếp, xem người gửi, nội dung và tiến trình xử lý. |
| `/bep/kho` | Xem nguyên liệu, ghi biến động nhập, hao hụt hoặc điều chỉnh, kiểm tra tồn và lịch sử gần đây. |
| `/bep/lo-hang` | Nhà cung cấp, lập đơn mua, nhập CSV có bước xác nhận, nhận hàng, trả hàng, công nợ và trả nợ. Quản lý lô, hạn dùng, giá gốc, kiểm kê và chênh lệch. Cảnh báo lô quá hạn, sắp hết hạn trong 7 ngày và hao hụt vượt ngưỡng tuần. |

Ba trang đầu cần `kitchen.read`, hai trang kho cần `inventory.manage`.

### 4.4. Thu ngân và hóa đơn

| Đường dẫn | Chức năng và phản hồi |
|---|---|
| `/thu-ngan/phien/:id` | Rà soát lượt gọi, tạm tính, phụ phí, điều chỉnh, quyền lợi thành viên, voucher, điểm hoặc thẻ quà tặng theo điều kiện. Ghi tiền mặt từng phần theo người, trả lại trước khi chốt, tạo yêu cầu thanh toán, hiển thị số còn thu, xác nhận tiền mặt hoặc QR mô phỏng và đi tới hóa đơn. |
| `/thu-ngan/hoa-don/:id` | Xem thông tin quán tại thời điểm chốt, số hóa đơn, món, khoản giảm, thực thu và chứng từ hoàn liên kết. Có chế độ in hoặc lưu PDF, mã QR hóa đơn điện tử khi có liên kết riêng. |
| `/thu-ngan/lich-su` | Tra cứu hóa đơn đã lập, xem kết quả và mở chi tiết. |
| `/thu-ngan/doi-soat` | Bàn đang mở, giao dịch, yêu cầu hoàn, duyệt theo phân quyền và chốt đối soát. Người duyệt hoàn phải khác người gửi. |

Ba đường dẫn phiên, hóa đơn và lịch sử cần `payment.collect`. Trang đối soát nằm trong khu đăng nhập và kiểm tra quyền theo nghiệp vụ. **QR thanh toán là mô phỏng.** Quét mã không chuyển tiền thật và không tự chốt giao dịch.

<a id="quan-tri"></a>

## 5. Quản trị, báo cáo và đường dẫn dùng chung

### 5.1. Màn hình quản trị

| Đường dẫn | Quyền cấp tuyến | Chức năng và cách hiển thị |
|---|---|---|
| `/quan-tri` và `/quan-tri/tong-quan` | `reports.read` | Cùng mở tổng quan. Chọn kỳ, xem nhanh hôm nay hoặc tháng, bàn đang phục vụ, món đang làm, yêu cầu, doanh thu sau hoàn, hóa đơn, số khách, giá trị trung bình, lịch đặt, khách không đến, thời gian phục vụ, cảnh báo kho. Biểu đồ theo ngày, phương thức thu, món bán chạy, danh mục, giá và lượng bán, phễu đặt bàn, nhịp vận hành và giờ cao điểm. Chọn ngày hoặc mở chi tiết, xuất CSV. |
| `/quan-tri/phan-tich` | `reports.read` | So với kỳ liền trước, xem kết quả theo ngày, ghi chi phí, giá vốn công thức, hiệu quả món, khách hàng và ưu đãi, khu vực và khung giờ, nhà cung cấp, mua hàng, hao hụt, sao đánh giá và hiệu suất phục vụ. |
| `/quan-tri/du-bao` | `reports.read` | Dự báo 7 ngày, xem dữ liệu nền, giờ đông, lượng món và nhu cầu mua dự kiến. Phân nhóm cảm xúc theo từ khóa và số sao, mở nhận xét gốc, xem phản hồi đề xuất món. Dự báo dựa trên lịch sử, có thể trống nếu thiếu dữ liệu. |
| `/quan-tri/chi-nhanh` | `branches.read` | So sánh chỉ số theo cơ sở được cấu hình và khoảng ngày, doanh thu thuần, cảnh báo lấy dữ liệu. Doanh thu của báo cáo này loại QR mô phỏng. |
| `/quan-tri/nhan-su` | `users.manage` | Tạo và chỉnh tài khoản nhân viên, gán vai trò, khóa hoặc mở lại, đặt lại mật khẩu. Quản lý lịch và bảng công ở trang Lịch làm. |
| `/quan-tri/thuc-don` | `menu.manage` | Danh mục, tạo và sửa món, giá, tình trạng, mô tả, tùy chọn topping, nâng cỡ, nguyên liệu, tạo và xem phiên bản công thức. |
| `/quan-tri/theo-mua` | `menu.manage` | Chọn món, tên mùa và ngày hết hạn. Xem danh sách mùa, kết thúc bằng ngày đã qua. Huy hiệu dựa trên lúc chốt hóa đơn. |
| `/quan-tri/mat-bang` | `floor.manage` | Quản lý khu vực, tạo hàng loạt bàn, sửa và bố trí bàn, quản lý thiết bị gắn bàn. Dùng sơ đồ trực quan để xem vị trí. |
| `/quan-tri/noi-dung` | `content.manage` | Soạn thông tin quán, nội dung giới thiệu, liên hệ, ảnh/video và Omakase. Cấu hình chủ đề, lịch giao diện, lịch giới thiệu món và cờ dữ liệu mẫu. Xem trước, lưu nháp, lưu và xuất bản. |
| `/quan-tri/danh-gia` | `content.manage` | Xem đánh giá, chọn trạng thái, công khai hoặc ẩn, phản hồi và ghi lý do kiểm duyệt. Trạng thái công khai ảnh hưởng trang Ghé quán và hộp ảnh. |
| `/quan-tri/uu-dai` | `offers.manage` | Chỉnh ngưỡng điểm, phần trăm giảm, quyền lợi và ưu tiên đặt bàn theo hạng. Tạo voucher với đối tượng, điều kiện, lịch và hạn mức. Phát hành thẻ quà tặng, mã bí mật hiện một lần. |
| `/quan-tri/khach-hang` | `crm.manage` | Tìm khách đã đăng ký, xem thông tin thành viên và khảo sát gần đây theo ngày, điểm, góp ý. |
| `/quan-tri/nhat-ky` | `audit.read` | Xem người thực hiện, hành động, đối tượng, mã, lý do và thời gian. Mở chi tiết từng bản ghi và làm mới. |

### 5.2. Các tuyến chỉ chuyển hướng

| Địa chỉ vào | Đích thực tế |
|---|---|
| `/khach-hang/thanh-tich` | `/kham-pha#ho-chieu` |
| `/tro-ly` | `/kham-pha#tro-ly` |
| `/quan-tri/thiet-bi` | `/noi-bo#equipment` |
| `/quan-tri/thanh-vien` | `/quan-tri/uu-dai#hang` |
| `/quan-tri/voucher`, `/quan-tri/khuyen-mai` | `/quan-tri/uu-dai` |
| `/quan-tri/nha-cung-cap` | `/bep/lo-hang#doi-tac` |
| `/quan-tri/nhap-hang` | `/bep/lo-hang#nhap` |
| `/quan-tri/kiem-ke` | `/bep/lo-hang#kiem-ke` |
| `/quan-tri/lich-lam`, `/quan-tri/cham-cong` | `/lich-lam` |
| `/quan-tri/bang-luong` | `/lich-lam#luong` |
| `/quan-tri/chi-phi` | `/quan-tri/phan-tich#chi-phi` |
| `/quan-tri/loi-nhuan` | `/quan-tri/phan-tich` |
| `/quan-tri/bao-mat` | `/tai-khoan/bao-mat` |

**Trạng thái điều hướng.** Trang đang tải có thông báo chờ. Người chưa đăng nhập vào tuyến bảo vệ được dẫn tới đăng nhập. Người thiếu quyền thấy thông báo từ chối truy cập. Đường dẫn không khớp hiển thị trang không tìm thấy và liên kết về trang chủ.

<a id="hieu-ung"></a>

## 6. Danh mục hiệu ứng và tương tác

### 6.1. Chuyển động CSS được dùng

Thời lượng dưới đây lấy từ CSS và thành phần tại thời điểm tổng hợp. Các hiệu ứng gắn với cuộn thay đổi theo vị trí nội dung trong khung nhìn. Chúng không có thời lượng cố định tính bằng giây.

| Tên trong mã | Nơi dùng | Hoạt động |
|---|---|---|
| `seal` | Logo đầu trang | Trong 1,65 giây, logo đi từ tỷ lệ 1,28 về 1 rồi thu còn 0,18 và mờ đi. |
| `curtain` | Lớp phủ mở đầu | Nền tối dạng quầng sáng giữ trong phần đầu rồi mờ và ẩn ở 1,75 giây. Thành phần được gỡ sau khoảng 1,9 giây nếu chưa bỏ qua. |
| `seal-in` | Dấu chữ Nhật ở trang chủ | Dấu xuất hiện trong 0,62 giây. |
| `broth-steam` | Tô chính, gợi ý thực đơn, ảnh nước dùng và tô mì trong Câu chuyện | Làn hơi đi lên, phình rộng, nghiêng, đổi độ trong suốt và tan. Tô chính có năm dải SVG lệch pha, chu kỳ khoảng 3,8–5,7 giây. Khung ảnh phụ dùng ba dải khoảng 4 giây. |
| `ramen-steam` | Hình món thay thế trong thẻ thực đơn | Khi thiết bị có rê chuột, hơi nước bốc trong 2,6 giây trên thẻ có hình tô CSS. |
| `dish-in` | Ảnh chính, ảnh đặc trưng và ảnh lớn trong thư viện | Ảnh từ hơi phóng lớn và mờ về kích thước, độ rõ chuẩn trong 0,6 giây. |
| `scene-in` | Nội dung trang trong, chữ trang chủ và hộp ảnh | Mờ sang rõ và trượt lên 38 px trong 0,55 giây. Các khối hành trình, món, đánh giá, bài và chi tiết có biến thể gắn với 0–85% giai đoạn đi vào màn hình. |
| `drift` | Tô đầu trang và cảnh 3D ở banner | Khi cuộn ra khỏi màn hình, lớp cảnh dịch xuống 12%, phóng tới 1,09 và mờ tới 0,46. |
| `unfold` | Ảnh nghề mì, quầy, thẻ đặc trưng và thực đơn | Khung cắt bo góc mở từ vùng hẹp ra toàn ảnh trong 0–90% giai đoạn đi vào màn hình. |
| `ember-rise` | Banner các trang trong | Chín hạt sáng rải ngang, bay chéo lên khoảng 300 px rồi tan, lệch thời điểm. Chu kỳ 7 giây. |
| `scene-photo` | Ảnh các mục mới và ảnh Ghé quán | Ảnh chuyển từ tỷ lệ 1,12 về 1, tăng độ rõ trong 1,3 giây. |
| `rain-fall` | Khám phá, Ghé quán | Lớp vệt mưa nghiêng trên ảnh, dịch chéo theo nhịp 0,95 giây, lặp 5 lần. Khác với mưa trong mô hình 3D. |
| `page-rise` | Đổi chương, nội dung banner, biểu mẫu, thẻ hạng, ghế Omakase vừa chọn | Trượt lên 20 px và rõ dần trong 0,6 giây. Mục thành viên, ghi chú truyện, suất Omakase, ảnh địa chỉ và dấu hộ chiếu dùng thêm biến thể theo cuộn 0–75%. |
| `pass-flash` | Thẻ hạng | Vệt phản sáng quét ngang, chờ 0,2 giây, chạy 2 lượt mỗi lượt 2 giây khi dựng thẻ. |
| `story-read` | Tự chuyển chương | Vạch tiến độ mở từ trái sang phải trong 7 giây. Chọn thủ công dừng chế độ tự động. |

**Định nghĩa cũ còn trong mã.** `food-arrive` 3,8 giây và `food-steam` 4 giây nhắm vào bố cục `.food-stage`. `hero-arrive` 0,7 giây nhắm vào `.hero-copy`. Trang chủ hiện dùng `.bowl-hero` và `.bowl-copy`. Ba tên này được ghi để đối chiếu mã cũ, không tính là ba hiệu ứng đang chạy thêm trên tô chính.

### 6.2. Tương tác không khai báo bằng keyframes

| Nhóm | Chi tiết |
|---|---|
| Hiện khối khi cuộn | Thành phần Reveal theo dõi bằng IntersectionObserver. Khi khoảng 12% khối lọt vào khung, Web Animations API cho hiện từ độ mờ 0,25, trượt lên 24 px trong 650 ms, có thể trễ theo từng khối. Dừng theo dõi sau lần đầu. |
| Điều hướng | Mục đang chọn có trạng thái riêng. Liên kết, nút, biểu tượng và ô nhập chuyển nền, màu, viền, bóng hoặc vị trí khi rê, chọn và lấy tiêu điểm. Menu nhỏ đóng bằng Escape hoặc bấm ra ngoài. Có liên kết bỏ qua tới nội dung chính. Khi đổi trang, đặt lại vị trí cuộn nếu không có phần neo và đưa tiêu điểm tới nội dung. |
| Thẻ và ảnh | Thẻ thực đơn nâng khoảng 6 px, thêm bóng, ảnh phóng khoảng 1,045–1,055 lần tùy lớp. Ảnh có nút mở rộng. Ghi chú món đặc trưng hiện trong 0,24 giây. Nút trang chủ nâng nhẹ, dấu tim đổi màu khi lưu. |
| Hộp ảnh | Nền ngoài tối và làm mờ, khóa cuộn nền, nội dung hai cột trên màn rộng và xếp dọc trên màn hẹp. Đổi ảnh bằng vuốt ngang trên 48 px, phím, mũi tên hoặc ảnh nhỏ. Chỉ số ảnh cập nhật, ảnh chọn có viền. |
| Thẻ thành viên | Phối cảnh nghiêng, đổi góc khi trỏ trong 0,65 giây, đổi màu nền theo thứ tự hạng. Thanh tiến độ chỉ hiện khi có tài khoản. |
| Bàn, quầy, đặt chỗ | Bàn và ghế đổi màu theo trạng thái. Hiệu ứng dịch chuyển ở các ô mặt bàn có hỗ trợ. Xem mô hình, chọn vị trí, trạng thái trống/bận/chọn, tổng giá và phản hồi xác nhận cập nhật tại chỗ. |
| Trạng thái dữ liệu | Khối chờ tải danh sách món, thông báo trống, lỗi và nút thử lại, thông tin mất kết nối, thanh sao/điểm, huy hiệu chưa đọc, chuyển trạng thái món, ca và yêu cầu. Đây là phản hồi giao diện, không phải mọi thay đổi đều có hoạt ảnh. |
| Hình ảnh nền | Họa tiết sóng seigaiha, núi Phú Sĩ, con dấu, chữ Nhật, đèn, gradient, mặt nạ viền ảnh và bóng. Phối màu riêng cho thực đơn, Omakase, Câu chuyện, thành viên. Hình nền tĩnh có thể kết hợp với lớp chuyển động. |

### 6.3. Hiệu ứng 3D và âm thanh

- **Tô trang chủ.** Tạo thân tô theo mặt cắt xoay, viền kim loại, nước dùng, 17 đường mì uốn trên bề mặt, 110 giọt dầu dạng đối tượng lặp, trứng, thịt, rong biển, hành, đũa và các sợi được nhấc lên. Đũa lên xuống, chiều dài sợi mì thay đổi theo độ nâng. Camera bám chuột có giảm chấn. Có đèn chính, đèn viền, ánh sáng môi trường và ánh xạ tông màu ACES.
- **Cảnh quán ở trang chủ và banner.** Đầu bếp chuyển thân, tay và đũa theo nhịp kéo mì, khách nghiêng người và đưa mì lên miệng. Khi chào, nhân vật đổi tư thế và vẫy tay. Đèn lồng lắc, hơi nước dịch ngang, bay lên và tan. Camera nội suy giữa góc quầy và toàn quán. Chế độ tương tác phản ứng với chuột. Banner nền không nhận thao tác trực tiếp trên mô hình.
- **Dạo quán 3D.** Kéo để đổi góc, cuộn hoặc chụm để phóng thu, chọn bàn và biển hiệu. Hai cánh cửa trượt dần về vị trí mở hoặc đóng. Rèm noren đung đưa. Hệ hạt mô phỏng mưa, tuyết hoặc cánh hoa, có lựa chọn tự động và trời quang. Độ sáng của đối tượng được đánh dấu thay đổi theo nhịp.
- **Tô tùy chỉnh.** Đổi hình sợi, phần thêm và lớp theo cấu hình. Tách hoặc gộp lớp, xoay để xem, chạm để đọc tên nguyên liệu và đối chiếu hai cấu hình. Đây là mô hình hình học, hình dạng và màu sắc có thể khác món khi phục vụ.
- **Âm thanh.** Trang chủ tạo tiếng mưa bằng Web Audio từ nhiễu qua bộ lọc, khách chủ động bật, tắt khi tab bị ẩn. Phòng 3D cho chọn tệp âm thanh tại máy. Bếp có tệp âm báo tùy chọn. Video câu chuyện và góc bếp có điều khiển phát riêng, phụ thuộc nguồn được cung cấp.
- **Thông báo lượt chờ.** Sau khi người dùng cho phép và khi trình duyệt hỗ trợ, trang tra cứu có thể hiện thông báo khi đến lượt. Đây là thông báo gắn với trang đang mở.

### 6.4. Chủ đề, tài nguyên và điều kiện chạy

- **Tám lựa chọn giao diện khách** gồm Theo thiết bị, Kyoto Morning, Midnight Tokyo, Sakura, Summer Matsuri, Autumn Kyoto, Winter Hokkaido và Classic Japan. Quản trị có thể đặt chủ đề theo khoảng ngày. Góc ngày/đêm của mô hình là điều khiển riêng.
- **Khả năng tiếp cận.** Có chữ lớn, tương phản cao, giảm chuyển động và lựa chọn ngôn ngữ. Tôn trọng `prefers-reduced-motion` và cờ `data-reduced-motion`. Có nút tạm dừng ở cảnh nền và tô chính. Ban đầu không tự bật tiếng mưa. Điều khiển tự chạy truyện ẩn khi giảm chuyển động.
- **Hiệu năng và dự phòng.** Dùng tải trễ cho phần 3D, ảnh tải theo nhu cầu, giới hạn tỷ lệ điểm ảnh, tự hạ độ phân giải khi cảnh quán tương tác có nhiều khung hình chậm và dừng vòng vẽ của cảnh có theo dõi khi không nhìn thấy. Nếu WebGL không hoạt động, các cảnh có phương án ảnh hoặc thông báo thay thế. Hiệu ứng theo cuộn chỉ chạy trên trình duyệt hỗ trợ `animation-timeline: view()`. Nội dung vẫn đọc được khi không chạy hiệu ứng.
- **Ảnh món.** [Thư mục ảnh](apps/web/public/images/menu) có Shoyu, Miso, Tantan và Gyoza, mỗi món có ảnh chính và bản cận cảnh `-detail.jpg`. Ưu tiên bộ ảnh do quán cung cấp. Khi chỉ có một ảnh của quán, món đã ánh xạ có thể dùng thêm ảnh cận cảnh. Món chưa có ảnh phù hợp dùng hình thay thế tại những nơi hỗ trợ.
- **Ảnh bổ sung.** [Đèn lồng](apps/web/public/images/lanterns.jpg), [quầy Omakase](apps/web/public/images/counter.jpg), [nước dùng](apps/web/public/images/broth.jpg) và [sợi mì](apps/web/public/images/noodles.jpg). Bốn cảnh và bốn ảnh cận món mới là tài nguyên tạo bằng AI. Nhãn nguồn ảnh đã bỏ khỏi giao diện theo yêu cầu. Các cảnh không phải ảnh xác nhận mặt bằng hoặc thực đơn thực tế của quán.

<a id="kiem-thu"></a>

## 7. Chạy local, kiểm thử và giới hạn

### 7.1. Lệnh thường dùng

Thực hiện trong PowerShell ở thư mục gốc dự án đã thiết lập. Chạy từng lệnh theo mục đích.

| Lệnh | Mục đích |
|---|---|
| `npm.cmd run start:local` | Khởi chạy bản đã dựng ở [localhost cổng 4000](http://localhost:4000/). Web và API cùng máy chủ. |
| `npm.cmd run stop:local` | Dừng tiến trình local do script quản lý. |
| `npm.cmd run build -w @nhatlee/web` | Dựng lại phần web sau khi sửa giao diện. |
| `npm.cmd run build` | Kiểm tra kiểu, dựng API và web. |
| `npm.cmd run dev` | Chạy máy chủ phát triển riêng cho web và API. Cần dừng bản local trước nếu cùng cổng hoặc cùng dùng PGlite. |
| `npm.cmd run typecheck` | Kiểm tra TypeScript toàn dự án web và API. |
| `npm.cmd test` | Chạy bộ kiểm thử API theo cấu hình dự án. |
| `npm.cmd run test:ui` | Chạy Playwright. Khi không đặt TEST_BASE_URL, cấu hình mặc định dùng máy chủ kiểm thử với cơ sở dữ liệu trong bộ nhớ. |

Không mở đồng thời hai tiến trình API trên cùng thư mục PGlite. Không chạy lại seed để cập nhật giao diện. Cấu hình và mật khẩu riêng nằm ngoài tài liệu này. Nhật ký máy chủ local ở `.data/runtime/server.log` và `.data/runtime/server-error.log`.

### 7.2. Kết quả đã ghi nhận trong đợt giao diện ngày 27/12/2026

- Đã dựng web thành công và kiểm tra TypeScript của web. Bản dựng còn cảnh báo kích thước gói Three.js và chú thích tối ưu hóa trong thư viện phụ thuộc.
- Máy chủ local đã trả HTTP 200 cho trang chủ, thực đơn, API sức khỏe, API thực đơn và ảnh chi tiết được kiểm tra. Thực đơn tại lần kiểm tra có bốn món.
- **9/9 kiểm thử trình duyệt đạt** trong lần chạy cuối của đợt giao diện trên Edge với địa chỉ local. Đây là kết quả đã ghi nhận trước khi viết tài liệu.

| Tệp | Số ca | Phạm vi |
|---|---:|---|
| [chapters.spec.ts](apps/web/tests/chapters.spec.ts) | 2 | Khám phá, thực đơn, Omakase, truyện, thành viên, Ghé quán, kiểm tra tràn ngang ở 375 px và chọn ghế bằng dữ liệu giả lập. |
| [gallery.spec.ts](apps/web/tests/gallery.spec.ts) | 2 | Logo một lần, phím điều hướng, đóng và trả tiêu điểm, tô 3D, vuốt đổi ảnh bốn món trên màn hình di động, giảm chuyển động. |
| [navigation.spec.ts](apps/web/tests/navigation.spec.ts) | 1 | Banner, tạm dừng và bật lại cảnh 3D, chuyển trang, menu nhỏ, chọn so sánh, chiều rộng. |
| [public.spec.ts](apps/web/tests/public.spec.ts) | 4 | Trang chủ và đổi món, điều hướng di động, thử lại khi API thực đơn lỗi, chuyển khách chưa xác thực tới đăng nhập. |

**Giới hạn kiểm chứng.** Lịch Omakase local không có suất mở lúc kiểm tra. Ca kiểm thử chặn phản hồi lịch trong trình duyệt, dùng ghế trống 1, 4, 5 để xác nhận chọn cặp 4–5, bỏ xác nhận khi đổi ghế và báo ghế rời cho nhóm ba người. Không tạo đặt chỗ thật. Chưa dùng kết quả trên để kết luận về toàn bộ luồng thu ngân, tồn kho, phân quyền, tải lớn, trình duyệt khác, Flutter hay môi trường sản xuất.

### 7.3. Bản đồ nguồn để cập nhật tài liệu

| Cần đối chiếu | Vị trí trong dự án |
|---|---|
| Trang, quyền và chuyển hướng | [App.tsx](apps/web/src/app/routing/App.tsx), [bố cục trang khách](apps/web/src/app/layouts/PublicLayout.tsx), [bố cục nội bộ](apps/web/src/app/layouts/WorkspaceLayout.tsx) |
| Nghiệp vụ và màn hình | [pages](apps/web/src/pages), [features](apps/web/src/features), [modules API](apps/api/src/modules) |
| Chuyển cảnh và chủ đề | [cinema.css](apps/web/src/styles/public/cinema.css), [chapters.css](apps/web/src/styles/public/chapters.css), [home-journey.css](apps/web/src/styles/public/home-journey.css), [experience.css](apps/web/src/styles/public/experience.css), [themes](apps/web/src/styles/themes) |
| Hoạt cảnh bằng mã | [BowlPortrait](apps/web/src/features/home-experience/BowlPortrait.tsx), [ChefScene](apps/web/src/features/chef-scene/ChefScene.tsx), [restaurantScene](apps/web/src/features/chef-scene/restaurantScene.ts), [stage](apps/web/src/features/expansion/stage.ts), [Reveal](apps/web/src/features/home-experience/Reveal.tsx) |
| Đồng bộ, ngoại tuyến, dữ liệu | [stream.ts](apps/web/src/features/realtime/stream.ts), [pwa-worker.js](apps/web/pwa-worker.js), [migration](apps/api/database/migrations), [khởi tạo API](apps/api/src/app.ts) |
| Công nghệ, vận hành | [package gốc](package.json), [web](apps/web/package.json), [API](apps/api/package.json), [hướng dẫn local](docs/testing-local.md), [triển khai](docs/DEPLOY.md), [bàn giao P3](docs/P3_HANDOVER.md) |

<a id="bo-sung-2812"></a>

## 8. Bản bổ sung ngày 28/12/2026

Phần này cập nhật các mục tương ứng ở trên theo [banmoibosung.md](banmoibosung.md). Các tính năng được mô tả theo mã nguồn. Chưa có kết quả chạy thử của phiên bản này.

### 8.1. Trải nghiệm dùng chung

- [MotionProvider](apps/web/src/experience/MotionProvider.tsx) dùng React Context và lưu lựa chọn trên thiết bị. Trong tùy chọn hiển thị, mở **Chuyển động và đồ họa** để chọn tự động, nhẹ, vừa, cao hoặc điện ảnh. Có cường độ, con trỏ, chuyển động nền, camera, hạt trang trí, âm thanh, hoạt ảnh tự động, tiết kiệm pin và dữ liệu. Cài đặt giảm chuyển động của hệ thống được ưu tiên.
- [PointerLayer](apps/web/src/animations/PointerLayer.tsx) thay đổi biểu tượng theo vùng tương tác, điều khiển ánh sáng và độ lệch phối cảnh bằng chuột. Có vòng bám, vệt theo tốc độ, sóng khi nhấn và hạt khi lưu yêu thích. Hạn chế trên biểu mẫu, màn hình cảm ứng và trang vận hành.
- [TransitionManager](apps/web/src/experience/TransitionManager.tsx) dùng lớp phủ theo đường dẫn, ảnh chuyển từ thẻ món, lưu vị trí cuộn và khôi phục khi quay lại. Hiệu ứng gồm cửa, rèm, giấy, mực, đèn, hơi nước, dấu mộc, lật và gấp. Tự ngừng khôi phục cuộn khi khách điều khiển trang.
- Công nghệ được dùng thêm trong luồng tương tác gồm Pointer Events, Web Animations API, requestAnimationFrame, IntersectionObserver, ResizeObserver, Canvas, WebXR và Three.js. Các cảnh nặng tải theo nhu cầu. Có lựa chọn xem ảnh hoặc dùng danh sách khi không chạy được WebGL.

### 8.2. Các trang và luồng dành cho khách

| Nơi mở | Chức năng, hiệu ứng và dữ liệu |
|---|---|
| [Trang chủ](http://localhost:4000/) | Logo tô mì thu nhỏ ở lần vào đầu trong phiên. Thanh chuyển chín cảnh từ phố đèn, qua cửa, tới quầy bếp, làm mì, tạo tô, thực đơn, Omakase, phòng ăn và lời chào. Có bỏ qua, đổi ảnh nguyên liệu, cán bột, cắt sợi và chuyển loại sợi sang trình tạo tô. |
| Cảnh tạo tô trên trang chủ | Cuộn xuôi hoặc ngược, kéo thanh tiến độ hoặc chọn mốc. Tô, nước dùng, sợi, thịt, trứng, rong biển, hành, mè và dầu lần lượt xuất hiện trước khi nâng mì. Trong chế độ tương tác tự do có xoay, kéo đũa, chuyển động sợi, giọt nước và gợn mặt nước. |
| [Khám phá](http://localhost:4000/kham-pha) | Radar năm trục, tối đa mười hồ sơ trong tab, gộp khẩu vị, tâm trạng, giờ trong ngày, bối cảnh thời tiết đã chọn, ngân sách, thời gian chờ, danh sách muốn thử. Phòng pha nước dùng phối màu hai nền và cho chỉnh cay, béo, mặn. Tô chuyển sang đặt món chỉ dùng một nền đang bán. |
| [Trợ lý](http://localhost:4000/kham-pha#tro-ly) | Phân tích từ khóa tiếng Việt, giá, thời gian và topping để xếp tối đa ba gợi ý. Có xem tô 3D và mở công thức tương ứng. Đề nghị xác nhận trực tiếp với nhân viên khi có dị ứng. |
| [Thực đơn](http://localhost:4000/thuc-don) và ảnh món | Xếp gợi ý theo khẩu vị, mở thư viện nhiều ảnh, điểm trung bình và tối đa năm phản hồi công khai gần nhất của món. Trở về danh sách có khôi phục vị trí cuộn. |
| [Tự tạo ramen](http://localhost:4000/tu-tao-ramen) | Khôi phục bản nháp trong tab, theo dõi giá và tình trạng bán. Kéo topping, thay bố cục, dáng tô, men, viền, đũa, khay, muỗng, phông và ánh sáng. Chuyển góc nhìn, tách lớp, làm nổi nguyên liệu, xem xuyên tô, giữ tô so sánh và tải ảnh. Trang trí chỉ dùng để xem. |
| AR trong phòng ảnh | Khi thiết bị hỗ trợ phiên WebXR immersive-ar, mở tô 3D rồi chọn đặt lên bàn thật. Nhận diện mặt phẳng ngang, hiện vòng chỉ dẫn, chạm để đặt lại. Cần ngữ cảnh trình duyệt an toàn và quyền camera. Kích thước mô hình là ước lệ. |
| [Tham quan 3D](http://localhost:4000/kham-pha-3d) | Xoay, đi bộ bằng WASD hoặc nút, nhìn từ trên, tham quan tự động, chuyển camera, chọn bàn để kiểm tra chỗ theo giờ. Có tương tác cửa, đèn, đầu bếp, nồi, biển hiệu và quầy. Ánh sáng theo giờ Việt Nam, cảnh nắng, mưa, sương, tuyết, lá, hoa, đom đóm và cầu vồng. Trạng thái công khai được rút gọn. |
| [Câu chuyện](http://localhost:4000/cau-chuyen) | Có liên kết theo chương từ quầy bếp 3D. Hoạt cảnh tôn trọng tùy chọn chuyển động. |
| [Phòng hẹn nhóm](http://localhost:4000/hen-nhom) | Lập phòng tối đa 30 phiếu, đề xuất tối đa sáu giờ, bình chọn món và bàn trên sơ đồ 3D, tính ngân sách riêng và chung, tải thiệp QR. Mở đặt bàn theo giờ nhiều phiếu và bàn đủ chỗ. Album tối đa 12 ảnh thu nhỏ, người đăng có thể gỡ ảnh trên thiết bị đã dùng. |
| [Đặt bàn](http://localhost:4000/dat-ban) | Khôi phục ngày, giờ, khu và số khách. Có yêu cầu trang trí, dịp kỷ niệm, ghế trẻ em, không gian, lời nhắn và tùy chọn gửi món dự kiến. Tra cứu có thanh tiến trình, nhóm phía trước và đồng hồ nhận lượt dựa trên phản hồi máy chủ. |
| [Omakase](http://localhost:4000/omakase) | Chọn nhanh ghế từ trang chủ, lọc ngày, loại trải nghiệm và đầu bếp. Có [lớp làm ramen](http://localhost:4000/omakase?kind=workshop) và [hẹn đầu bếp](http://localhost:4000/omakase?kind=chef) khi quán mở suất. Tặng trải nghiệm có tên người nhận và lời chúc. Thanh toán và phát hành thẻ thực hiện ở quầy. |
| Gọi món QR | Kiểm tra báo giá hiện hành trước khi thêm kế hoạch vào giỏ. Có hiệu ứng ảnh bay vào giỏ, nội dung tùy chỉnh từng tô, chia món và tặng dòng món cho người cùng nhóm. Tính cho người tặng khi chia theo món. Chỉ chủ dòng được đổi người nhận. |
| Theo dõi đơn | Tổng hợp đơn cá nhân và nhóm theo mã, hiển thị số phần ở từng trạng thái, phiếu chạy theo giai đoạn, mở bếp 3D, báo chậm và nhờ hỗ trợ. Hoạt cảnh chỉ minh họa trạng thái nhận từ máy chủ. |
| Hóa đơn và [đánh giá](http://localhost:4000/viet-danh-gia) | Mã mời sau thanh toán, chọn dòng đã bưng trong phiên, chấm nước dùng, sợi, topping, khẩu phần, giá trị và tốc độ. Gửi tối đa bốn ảnh JPEG đã thu nhỏ, kiểm duyệt cùng bài chính. |
| [Hộ chiếu thành viên](http://localhost:4000/kham-pha#ho-chieu) | Dấu đại diện, nền cá nhân, huy hiệu chuyển động, nhiệm vụ tuần và quý, tổng kết theo năm. Xem lại tô theo loại món trên hóa đơn đủ điều kiện. Dùng tùy chỉnh lưu trên dòng món khi có và nền nước dùng hiện tại. Ba dấu mở trang trí gốm vàng. |

### 8.3. Các trang nội bộ

| Phân hệ | Bổ sung |
|---|---|
| Phục vụ | Sáng viền bàn mới, chuông, thời gian chờ, cảnh báo từ năm phút, số phần chờ bưng, đường nối bàn ghép. Có mật độ theo khu, gợi ý thứ tự bưng và phát lại tối đa 60 lần cập nhật trong bộ nhớ trang. |
| Bếp | Hiệu ứng phiếu vào cột, thanh thời gian đổi màu, tải từng trạm, cảnh báo nguyên liệu, gợi ý phần sắp tới hạn, nhóm các phần cùng lượt. Trang phản hồi có điểm từng thành phần theo nhóm phiên bản công thức. |
| Lịch Omakase | Quản lý tạo loại suất ăn, lớp học hoặc gặp đầu bếp. Dùng chung kiểm tra sức chứa, trùng lịch đầu bếp và quầy, chọn ghế, chờ lượt và nhận khách. |
| Quản trị nội dung | Xem điểm, ảnh, nhận xét từng món. Bộ lọc theo điểm thấp, từ khóa khen, góp ý và chủ đề. Nhân viên quyết định công bố hoặc ẩn. |
| Tổng quan quản trị | Cảnh báo, tồn khả dụng, số phiên theo bàn, thời gian tiếp nhận, nấu, bưng, 20 sự kiện bếp gần nhất trong kỳ. Tóm tắt ngày theo bộ lọc và in trang. Mô phỏng giá, lượng bán, mở bàn, phân bổ nhân sự bằng giả định do người xem chọn. |

### 8.4. Vận hành và phạm vi còn giới hạn

- Migration 029 thêm đánh giá món, 030 thêm phòng và phiếu, 031 thêm món tặng và ảnh, 032 thêm loại suất tại quầy. Không nạp lại dữ liệu mẫu. Bản local dùng PGlite, cần dừng tiến trình đang dùng thư mục dữ liệu trước khi chạy migration.
- Phòng mở trong 14 ngày. Người có liên kết xem được phiếu và album. Trình duyệt lưu mã người bình chọn. Xóa dữ liệu trang có thể làm mất quyền sửa phiếu hoặc gỡ ảnh. Phòng hết hạn bị từ chối truy cập và được dọn khi tạo phòng mới. Địa chỉ localhost chỉ dùng được trên máy chủ local.
- Phiếu bình chọn và món dự kiến chưa giữ bàn, trừ kho hay gửi bếp. Yêu cầu dịp đặc biệt cần quán xác nhận. Bản này chưa có thanh toán trực tuyến cho quà Omakase, cam kết giờ ra món hay tự động gửi báo cáo cuối ngày.
- Thời tiết là bối cảnh nghệ thuật theo chủ đề hoặc lựa chọn của khách. Xếp hạng và phân tích phản hồi dùng quy tắc, chưa huấn luyện mô hình AI. Chưa có bản đồ vùng ramen và nguồn gốc đầy đủ cho từng nguyên liệu, bộ nhân vật chuyển động toàn thân từ GLB hoặc phát lại lịch sử toàn nhà hàng qua nhiều phiên.
- Bản đóng gói còn cảnh báo dung lượng mô-đun Three.js khoảng 568 kB sau thu gọn. Chưa đo tốc độ khung hình, kiểm thử AR, trình duyệt hay quy trình nghiệp vụ trong lần cập nhật này.
