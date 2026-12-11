# Đặc tả hệ thống

## Phạm vi bàn giao

Nguồn: [yeucau.md](../../yeucau.md), đủ 19 mục. Tài liệu này chuẩn hóa các yêu cầu để thiết kế và triển khai sau. Không mở rộng mốc hiện tại sang lập trình hay kiểm thử.

Bản đầu phục vụ một nhà hàng, nhiều khu vực, nhiều thiết bị, chung một máy chủ và cơ sở dữ liệu. Bao gồm trang công khai, đặt bàn, phục vụ, bếp, kho theo công thức, thu tiền mặt, QR mô phỏng, hóa đơn nội bộ, tài khoản, ca cơ bản, nội dung và báo cáo. Không giả định tích hợp ngân hàng hay hóa đơn điện tử.

## Danh mục yêu cầu và điều kiện chấp nhận

| Mã | Nguồn | Yêu cầu bản đầu | Điều kiện chấp nhận khi triển khai |
|---|---|---|---|
| R01 | §1, §16–18 | Một nguồn dữ liệu chung | Ba thiết bị phục vụ/bếp/admin thấy cùng phiên, phiếu và kết quả sau tải lại |
| R02 | §2, §11, §14 | Tài khoản riêng, quyền theo hành động | Máy chủ từ chối người thiếu quyền; khóa tài khoản vẫn giữ tên người trên chứng từ cũ |
| R03 | §3 | Điều hướng theo vai trò | Đăng nhập đưa tới khu vực phù hợp; truy cập URL trực tiếp vẫn kiểm tra quyền |
| R04 | §4 | Trang chủ và đầu bếp 3D múa mì | Có đủ bốn nhịp, xem lại, góc nhìn nhẹ, bản nhẹ, giảm chuyển động, bật âm chủ động; CTA dùng được trước khi 3D tải |
| R05 | §5.1–2 | Sơ đồ, bàn và thiết bị | Tạo hàng loạt có xem trước/trùng mã; lưu vị trí; lịch sử đổi thiết bị không làm đổi bàn của đơn cũ |
| R06 | §5.3 | Đặt bàn, tra cứu, nhận khách | Khách thấy chờ/xác nhận rõ ràng; không xác nhận hai lịch giữ cùng chỗ cùng khoảng thời gian |
| R07 | §6 | Thực đơn, ảnh, hương vị, tùy chọn | Tìm tiếng Việt không dấu; lọc/so sánh hai món; tùy chọn đổi giá; ảnh truy cập bằng bàn phím và cảm ứng |
| R08 | §6, §9 | Công thức phiên bản và khả dụng | Lượt đã gửi giữ công thức cũ; topping hết không khóa món cơ bản còn đủ nguyên liệu |
| R09 | §7 | Phiên bàn, nháp và nhiều lượt gọi | Nháp tồn tại sau tải lại; hai tô có tùy chọn khác tách dòng; giá được chụp khi gửi |
| R10 | §7, §16 | Điều chỉnh, chuyển và ghép bàn | Có lý do/người duyệt; bảo toàn phiếu, giá, tiền và lịch sử bàn; bếp nhận đích giao mới |
| R11 | §8 | Bếp FIFO theo từng phần | Hai người tranh nhận chỉ một người thành công; hoàn tất/bưng từng phần; ghi người và giờ |
| R12 | §9 | Giữ, xuất, giải phóng và hao hụt | Tổng nhu cầu cả lượt được kiểm tra; tồn khả dụng không âm; xuất khi bắt đầu nấu không trừ hai lần |
| R13 | §10 | Tạm tính, thu và QR mô phỏng | Ví dụ A03 = 238.000 đ; tạo/quét QR không ghi đã thu; QR cũ vô hiệu khi đơn thay đổi |
| R14 | §10 | Hóa đơn bất biến và chốt bàn | Một lần chốt tạo một hóa đơn; bàn chờ dọn; in lại giữ mã; điều chỉnh tạo chứng từ riêng |
| R15 | §11 | Nhân sự, ca, bàn giao và CMS | Bàn giao việc đang mở; tổng ca tách tiền mặt/mô phỏng; nội dung nháp có xem trước |
| R16 | §12 | Báo cáo và truy vết | Tháng → ngày → hóa đơn → lượt gọi; CSV đúng bộ lọc; hoàn theo ngày ghi nhận; không tính đơn mở vào tiền đã thu |
| R17 | §13 | Đánh giá, địa chỉ, đa phương tiện | Chỉ đánh giá công bố góp vào sao; chưa có dữ liệu hiển thị trạng thái trống; video có phụ đề |
| R18 | §14 | Giao diện và tiếp cận | Sáng/tối/hệ thống; bàn phím, tiêu điểm, nhãn, giảm chuyển động; thao tác thiết yếu dùng được trên điện thoại |
| R19 | §14, §18 | Trạng thái mạng và đồng bộ | Không báo thành công trước phản hồi máy chủ; kết nối lại tải bù; cùng sự kiện không thông báo lặp trên thiết bị |
| R20 | §16 | Ngày kinh doanh và nhật ký | Ghi ngày tại lúc phát sinh; cấu hình ngày mới không sửa chứng từ cũ; thay đổi nhạy cảm truy được người/lý do |

## Phân quyền

Quyền được kiểm tra ở máy chủ theo tài khoản, hành động, đối tượng, ca và trạng thái hiện tại. Ẩn nút không thay thế kiểm tra quyền. Bảng dưới là mặc định thiết kế; quyền thu tiền và duyệt điều chỉnh có thể cấp riêng.

| Hành động | Khách | Phục vụ/thu ngân | Bếp | Admin |
|---|---|---|---|---|
| Nội dung/thực đơn công khai | Đọc | Đọc | Đọc | Quản lý/xuất bản |
| Đặt/tra lịch | Tạo; đọc lịch bằng mã riêng | Xác nhận, xếp bàn, nhận khách | Đọc lượng khách Omakase cần chuẩn bị | Quản lý/ngoại lệ |
| Bàn và thiết bị/IP | Không | Đọc thông tin phục vụ cần thiết | Đích giao trên phiếu | Tạo/sửa/ngừng dùng |
| Phiên, nháp, gửi bếp, bưng | Không | Trong ca được giao | Đọc phiếu đã gửi | Thực hiện/giám sát |
| Nhận/nấu/sẵn sàng | Không | Theo dõi | Nhận phần chờ; cập nhật phần mình phụ trách | Phân công lại có lý do |
| Công thức/kho | Chỉ nội dung công khai | Số phần bán được | Định mức; tạm hết/mở lại; sửa khi được cấp quyền | Quản lý và duyệt |
| Hủy sau gửi/đổi công thức | Không | Gửi yêu cầu | Duyệt khi có quyền | Duyệt có lý do |
| Thu tiền/in lại | Hóa đơn qua quyền truy cập riêng | Khi có quyền thu/in | Không | Theo quyền; duyệt điều chỉnh |
| Báo cáo | Không | Ca của mình | Tải bếp, món chờ | Toàn nhà hàng |
| Tài khoản và quyền | Không | Hồ sơ mình | Hồ sơ mình | Cấp/khóa/gán quyền |
| Góp ý/đánh giá | Đánh giá lượt của mình | Báo sự cố | Góp ý nội bộ | Xử lý/kiểm duyệt |

IP không là cơ chế đăng nhập. Kênh khách không trả mật khẩu/băm mật khẩu, thông tin tài khoản nội bộ, IP thiết bị, giá vốn hoặc định lượng công thức. Mã tra cứu/đánh giá là mã riêng khó đoán, lưu dạng băm; không sử dụng mã bàn công khai như quyền truy cập.

## Bất biến nghiệp vụ

1. Một bàn chỉ thuộc một phiên hoạt động; phiên ghép có nhiều bàn nhưng dùng một đơn tổng và lịch sử riêng.
2. Tổng phần chờ + đang nấu + sẵn sàng + đã giao + đã hủy luôn bằng số phần đã gửi.
3. Nháp không giữ kho và không vào hóa đơn. Gửi bếp ghi đồng thời lượt, dòng chụp, giữ kho, phiếu và sự kiện.
4. Giá, tên món/tùy chọn và công thức đã chốt không phụ thuộc dữ liệu danh mục hiện tại.
5. Khả dụng = tồn thực tế − đang giữ. Nhận nấu chuyển giữ sang xuất cùng giao dịch. Không cho bán vượt kho hoặc hạn mức ca.
6. Hủy trước nấu giải phóng giữ; sau nấu ghi quyết định tiêu hao/hao hụt, không tự cộng lại tồn.
7. Gửi bếp và thu tiền dùng mã chống lặp; gửi lại cùng nội dung trả kết quả cũ, đổi nội dung với mã cũ bị từ chối.
8. Chốt khi từng phần đã phục vụ/hủy hợp lệ và các điều chỉnh đã duyệt; bản đầu thanh toán toàn bộ còn phải thu trong một lần.
9. Thu thành công, phát hóa đơn, đóng phiên, chuyển bàn chờ dọn và ghi sự kiện là một giao dịch.
10. QR mô phỏng không chứa tài khoản ngân hàng thật. Tiền mô phỏng và tiền mặt thật tách ở chứng từ và báo cáo.
11. Chứng từ phát hành bất biến; hoàn/điều chỉnh liên kết bản gốc và có ngày kinh doanh riêng.
12. Mọi dữ liệu lâu dài lưu tại máy chủ. Thay đổi nhạy cảm có nhật ký; ngừng dùng thay cho xóa danh mục đã được tham chiếu.

## Các quyết định đề xuất để thiết kế nhất quán

| Chủ đề | Đề xuất mặc định | Điều cần cấu hình trước vận hành |
|---|---|---|
| Công nghệ | TypeScript hai phía, PostgreSQL, backend chia module, REST + SSE | Chọn framework/hosting khi bước vào lập trình |
| Đặt bàn | Chờ xác nhận chưa giữ tài nguyên; xác nhận mới giữ khoảng thời gian gồm dọn bàn | Thời lượng, giờ hoạt động, thời gian giữ và chính sách khách vắng |
| Thanh toán | Bản đầu thu toàn bộ bằng tiền mặt hoặc QR mô phỏng; tách hóa đơn để mở rộng | Quyền duyệt, giảm giá, phí/thuế và làm tròn |
| Ngày kinh doanh | Múi giờ Việt Nam; mốc mặc định thiết kế 00:00, có phiên bản cấu hình | Nhà hàng chọn giờ chốt; thay đổi chỉ hiệu lực kỳ kế tiếp |
| Hủy có tính tiền | Chỉ tính khi quyết định được duyệt ghi rõ số phần/giá trị phải thu | Chính sách hủy, hoàn và hao hụt |
| Ca | Nhân viên phải có ca hoạt động; bàn giao chuyển trách nhiệm, không đổi giá/phiếu | Mẫu ca, người nhận, tiền đầu ca |
| Tài sản và thông tin quán | Chưa có tài sản, địa chỉ hoặc đánh giá thật | Cung cấp nội dung và xác nhận quyền sử dụng |

## Phạm vi mở rộng

Ưu tiên sau bản đầu: bản đồ vị tương tác, suất Omakase theo từng ghế/lượt món, đồng hồ chất lượng mì. Bộ tìm món hợp vị cơ bản và trang giới thiệu Omakase vẫn thuộc bản đầu. Tiếp theo: phối hợp lên món cùng bàn, mẻ nước dùng, gợi ý thay thế có giải thích, QR tiến độ theo phiên, danh sách chờ, dự báo chuẩn bị, sổ tay cuối ca, bộ sưu tập mùa nâng cao, tách hóa đơn, đặt món trước và khách thân thiết. Chỉ thiết kế điểm mở rộng; không coi các mục này là đã triển khai.
