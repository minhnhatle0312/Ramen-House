# Quy trình nghiệp vụ

Tất cả bước ghi dữ liệu dưới đây là thiết kế cho máy chủ. Giao diện chỉ phản ánh thành công sau xác nhận. Trạng thái phiên, bàn, lịch đặt, phần món và thanh toán là các hệ trạng thái riêng.

## Đặt bàn và phục vụ

| Đối tượng | Chuyển trạng thái | Điều kiện |
|---|---|---|
| Lịch đặt | Chờ xác nhận → Đã xác nhận | Người có quyền; sức chứa đủ; giữ được toàn bộ bàn và khoảng giờ |
| Lịch đặt | Chờ/Đã xác nhận → Đã hủy | Ghi người, thời gian, lý do; nhả giữ nếu đã có |
| Lịch đặt | Đã xác nhận → Đã nhận khách | Tạo/nối phiên đúng một lần; ghi số khách thực tế |
| Lịch đặt | Đã xác nhận → Khách vắng | Theo chính sách giờ đến; nhân viên xác nhận, giải phóng giữ |
| Bàn | Trống → Đang phục vụ | Không có phiên khác; không tạm ngưng; kiểm tra lịch và sức chứa |
| Bàn | Đang phục vụ → Chờ dọn | Phiên được chốt hợp lệ hoặc đóng rỗng có lý do |
| Bàn | Chờ dọn → Trống | Nhân viên xác nhận dọn xong |
| Bàn | Trống ↔ Tạm ngưng | Admin; xử lý lịch tương lai bị ảnh hưởng trước khi ngừng |

Không có trạng thái bàn “Đã đặt”: lịch tương lai là nhãn riêng. Khoảng giữ là `[giờ đến, giờ kết thúc + thời gian dọn)`, nên hai khoảng tiếp giáp không trùng nhau. Chờ xác nhận là nhu cầu, chưa chiếm chỗ. Đổi lịch đã xác nhận phải giữ được chỗ mới và nhả chỗ cũ trong cùng giao dịch; thất bại thì giữ lịch cũ.

Khách vãng lai: chọn bàn → xem giờ đặt tiếp theo → nhập số khách/thời lượng dự kiến → xác nhận. Nếu chồng lịch đã giữ, chọn bàn hoặc thời lượng khác; mọi ngoại lệ phải được quản lý giải quyết bằng thay đổi lịch có dấu vết.

Ghép bàn trống vào phiên: khóa phiên và các bàn đích, kiểm tra sức chứa/lịch, thêm lịch sử SessionTable. Ghép hai phiên đang mở là hành động riêng có xác nhận nguồn/đích; đề xuất bản đầu chỉ cho phép khi chưa phát hành hóa đơn/thu tiền. Khóa cả hai phiên, vô hiệu yêu cầu thanh toán cũ, chuyển các lượt sang phiên đích, giữ `origin_session_id`, tạo bản ghi hợp nhất, đóng phiên nguồn dưới trạng thái hợp nhất. Không đổi mã lượt, giá, công thức hoặc dấu vết bàn ban đầu. Chuyển bàn cũng giữ lịch sử thời gian và cập nhật đích giao trên bếp.

## Gọi món và gửi bếp

1. Mở nháp được lưu máy chủ theo phiên; sửa với `expected_version` để không ghi đè nháp của thiết bị khác.
2. Chọn biến thể, topping, ghế và ghi chú. Tách dòng khi cấu hình chế biến khác nhau.
3. Nhân viên rà soát giá. Nếu danh mục đổi, máy chủ trả giá mới để xác nhận lại; không tự gửi theo giá mới.
4. Khi gửi, khóa phiên, nháp, các nguyên liệu và hạn mức liên quan theo thứ tự ổn định. Kiểm tra quyền/ca, phiên mở, giá đã chấp nhận, giờ bán và khóa thủ công.
5. Cộng nhu cầu nguyên liệu của **toàn lượt**, kể cả topping. Kiểm tra tồn khả dụng và hạn mức ca trong giao dịch.
6. Tạo lượt thứ N, dòng chụp giá/tên/tùy chọn/công thức, từng phần, giữ kho, phiếu bếp, audit và sự kiện. Đánh dấu nháp đã gửi. Tất cả cùng commit hoặc cùng rollback.
7. Lượt bổ sung tạo mã và số thứ tự mới. Gửi lại cùng mã yêu cầu trả lại lượt đã tạo.

Nháp có thể được giữ trên thiết bị để phục hồi nhập liệu, nhưng bản lưu máy chủ là nguồn chính. Khi mất mạng không tự tạo phiếu bếp “đã gửi”.

Sau hợp nhất hai phiên, số lượt có thể trùng nhưng mã lượt vẫn duy nhất. Hiển thị thêm phiên/bàn gốc và sắp theo giờ gửi; không đánh lại số lượt cũ. Lượt mới thuộc phiên đích và lấy số kế tiếp trong chuỗi lượt gốc của phiên đích.

## Bếp, giao món và hủy

```mermaid
stateDiagram-v2
  [*] --> ChoNhan
  ChoNhan --> DangNau: Bếp nhận và xuất phần giữ
  DangNau --> SanSang: Người phụ trách hoàn tất
  SanSang --> DaGiao: Phục vụ xác nhận bưng
  ChoNhan --> DaHuy: Duyệt hủy và nhả giữ
  DangNau --> DaHuy: Duyệt và xử lý tiêu hao
  SanSang --> DaHuy: Duyệt và xử lý hao hụt
  DaGiao --> [*]
  DaHuy --> [*]
```

Mỗi phần là một tác vụ. Chọn ba phần để nhận/hoàn tất là cập nhật ba tác vụ trong một giao dịch. Hàng chờ sắp `submitted_at`, `ticket_sequence`, `portion_index`; ưu tiên quản lý có lý do, không sửa giờ gửi gốc. Nhận bằng cập nhật có điều kiện trạng thái chờ; người thua tranh chấp nhận lỗi xung đột, không xuất kho.

Khi nhận nấu, tồn thực tế giảm bằng định mức phần và lượng giữ giảm tương ứng. Nếu hoàn tất một trong hai tô, màn hình hiển thị một sẵn sàng và một đang nấu. Chỉ phục vụ ghi nhận đã giao. Phiếu đóng khi mọi phần đã giao hoặc hủy hợp lệ.

Yêu cầu hủy lưu phần gốc, lý do, người yêu cầu/duyệt và cách tính tiền. Chưa nấu: nhả giữ và hạn mức giữ. Đã nấu: không hoàn lại nguyên liệu tự động; ghi phân loại hao hụt liên kết lượng đã xuất, không trừ thêm cùng lượng lần nữa. Món đã giao không đổi ngược trạng thái; khiếu nại được xử lý bằng điều chỉnh tài chính riêng. Phân công lại đổi người phụ trách có lịch sử, không xuất kho lần hai.

## Kho và khả dụng

Với mỗi nguyên liệu i, `available_i = on_hand_i - held_i`. Số phần của cấu hình món là `min(floor(available_i / requirement_i))` trên các nguyên liệu bắt buộc có định mức dương, rồi giới hạn thêm bởi hạn mức ca còn lại. Món dùng chung nguyên liệu có số khả dụng tham khảo riêng; gửi nhiều món phải tính tổng, không cộng các số tối đa độc lập.

Ví dụ: 3.000 g mì / 150 g = 20 phần; 4.000 ml nước dùng / 250 ml = 16 phần; tối đa 16 nếu các thành phần khác đủ. Giới hạn bếp còn 10 thì hiển thị 10. Đơn vị nhập được đổi sang đơn vị gốc theo hệ số lưu tại lúc ghi phiếu. Không quy đổi khối lượng sang thể tích bằng hệ số chung.

Nhập kho/kiểm kê là chứng từ và biến động, không sửa số tồn không dấu vết. Kiểm kê nhỏ hơn lượng đang giữ phải báo xung đột và xử lý các đơn liên quan trước. Nhập thêm có thể mở món hết theo kho; không tự mở món bị khóa thủ công. Hết topping tùy chọn chỉ chặn lựa chọn đó.

## Thu tiền, hóa đơn và kết thúc

1. Khóa phiên để tính tạm tính theo các dòng đã chốt và quyết định tính tiền. Hiển thị nháp và phần chưa xong để nhân viên xử lý; nháp chưa được gửi không vào tiền.
2. Đề xuất tổng: tổng dòng sau điều chỉnh − giảm giá duyệt + phụ thu công bố + thuế/phí nếu bật theo chính sách phiên bản. Làm tròn đến đồng theo chính sách đã lưu. Không cộng phí chưa cấu hình.
3. Tạo PaymentRequest có phiên, phiên bản đơn/tổng, phương thức, thời hạn và số tiền. Tiền mặt ghi tiền khách đưa và trả lại; QR mã hóa tham chiếu và số tiền với nhãn “Mô phỏng – không chuyển tiền thật”.
4. Tạo/quét/đóng QR không đổi thành đã thu. Người có quyền xác nhận bằng hành động riêng. Yêu cầu hết hạn, bị hủy hoặc lệch phiên bản đơn không được xác nhận.
5. Trong một giao dịch: khóa phiên/yêu cầu, kiểm tra quyền và tổng, ghi Payment thành công, Invoice và dòng chụp, đóng phiên, chuyển mọi bàn đang gắn sang chờ dọn, ghi audit/outbox và kết quả chống lặp.
6. Mất mạng sau commit: truy vấn kết quả hoặc gửi lại mã cũ; không tạo hóa đơn khác. In lại lấy bản chụp hóa đơn gốc.
7. Nhân viên dọn xong trả bàn trống. Nếu đóng phiên rỗng, phải không có lượt tính tiền/thanh toán, xử lý nháp rõ ràng và ghi lý do.

PaymentRequest: `pending → confirmed | cancelled | expired | invalidated`. Terminal không quay lại pending. Phiên: `open → closed` hoặc `open → merged` khi hợp nhất. Điều chỉnh sau phát hành là chứng từ riêng, ghi giảm/hoàn hoặc bổ sung, người duyệt, phương thức thật/mô phỏng và ngày ghi nhận. Không ghi đè hóa đơn.

## Ca, báo cáo và nội dung

Mở ca lưu người, giờ, tiền đầu ca. Bàn giao lưu phiên/tác vụ chưa hoàn tất, người giao/nhận và xác nhận nhận; không mất người mở hoặc người thu trên lịch sử. Tiền mặt kỳ vọng = tiền đầu + tiền mặt thực thu − tiền hoàn mặt +/− khoản quỹ được duyệt. Giao dịch mô phỏng không góp vào tiền mặt kỳ vọng.

Ngày kinh doanh được tính theo giờ địa phương và cấu hình mốc có hiệu lực, rồi lưu cùng giao dịch. Qua nửa đêm trước mốc chốt vẫn thuộc ngày trước. Hoàn tiền tháng sau được báo ở ngày hoàn, đồng thời truy về hóa đơn tháng trước. Báo cáo không nhân số khách khi join các dòng món; đếm theo phiên/đối tượng gốc. Bộ lọc bảng, biểu đồ, chi tiết và CSV phải cùng nghĩa.

Nội dung: nháp → xem trước → xuất bản; kiểm tra tài sản có quyền sử dụng. Đánh giá sau phiên dùng mã riêng một lượt; chờ duyệt → công bố hoặc ẩn có lý do. Chỉ tập công bố góp vào sao. Góp ý bếp: mới gửi → đang xem xét → đã phản hồi → đã áp dụng; áp dụng công thức phải qua người có quyền.

## Kịch bản mẫu A03

| Bước | Dữ liệu và kết quả kỳ vọng |
|---|---|
| Đặt | Ba khách, buổi tối, lịch chờ; nhân viên xác nhận A03 |
| Nhận | Tạo một phiên, ba khách; A03 đang phục vụ |
| Lượt 1 | Dòng 1 Shoyu 89.000; dòng 2 Shoyu 89.000 + trứng 15.000; hai tác vụ và giữ đúng topping |
| Bếp | Nhận từng phần, xuất tương ứng; hoàn tất một phần trước; bưng đúng phần |
| Đổi giá | Danh mục Shoyu đổi 95.000; hai dòng cũ vẫn 89.000 |
| Lượt 2 | Gyoza 45.000; một lượt mới, một tác vụ mới |
| Tạm tính | 89.000 + 104.000 + 45.000 = 238.000 đ |
| QR | Mã mô phỏng 238.000; tạo mã chưa làm tăng doanh thu |
| Xác nhận | Khi mọi phần đã xử lý: một thanh toán mô phỏng và một hóa đơn; A03 chờ dọn |
| Gửi lặp | Cùng mã xác nhận trả cùng thanh toán/hóa đơn |
| Dọn | A03 trở lại trống; nhãn lịch tiếp theo vẫn hiện |
| Báo cáo | Doanh thu mô phỏng +238.000; tiền mặt +0; truy đến hai lượt và người thu |
