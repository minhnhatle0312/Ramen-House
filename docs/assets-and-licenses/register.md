# Danh mục tài sản cần chuẩn bị

Danh mục ban đầu bên dưới ghi những tài sản nhà hàng cần cung cấp. Bản giao diện thử nghiệm hiện dùng ảnh AI và font tự lưu trữ được ghi riêng ở cuối tài liệu.

| Mã | Tài sản | Yêu cầu | Trạng thái |
|---|---|---|---|
| AS01 | Logo, dấu triện, noren | Nhận diện NhatLee có thể thay thế; bản sáng/tối | Chưa cung cấp |
| AS02 | Chef 3D có rig | Tay/vai/khuỷu/thân/đầu; bốn nhịp, chuyển động mì đồng bộ | Chưa cung cấp |
| AS03 | Quầy/bếp/mì/tô/texture | Gỗ, hơi nước, ánh hổ phách; tài sản tối ưu và bản nhẹ | Chưa cung cấp |
| AS04 | Ảnh fallback hero | Cùng cảnh/nhận diện; vùng chữ đủ tương phản | Chưa cung cấp |
| AS05 | Ảnh món nhiều góc | Toàn tô, sợi, topping, nước dùng, khẩu phần; alt và chú thích | Chưa cung cấp |
| AS06 | Video quán/chef | Poster, thời lượng, phụ đề Việt, tóm tắt; phát chủ động | Chưa cung cấp |
| AS07 | Ảnh mặt tiền/khu vực | Phản ánh địa chỉ và chỗ ngồi thật | Chưa cung cấp |
| AS08 | Âm thanh môi trường | Nước sôi/bếp/không gian; mặc định tắt | Chưa cung cấp |
| AS09 | Phông chữ | Đủ dấu Việt, chữ số rõ; quyền dùng web và đóng gói | Chưa chọn |

Mỗi tài sản khi có phải ghi: tên tệp hoặc storage key, nguồn/URL, tác giả/chủ quyền, loại giấy phép, bằng chứng cho phép, phạm vi sử dụng/sửa đổi, yêu cầu ghi công, ngày nhận, ngày hết hạn nếu có, người duyệt, mô tả thay thế/phụ đề và các trang sử dụng. Asset chưa rõ quyền giữ ở trạng thái nháp; chỉ xuất bản khi có thông tin cho phép phù hợp.

Ảnh/video vận hành có metadata trong MediaAsset và tệp ở kho bền vững. Mô hình và texture đóng gói ở public/models và public/textures theo cấu trúc đề xuất. Không dùng lời chứng thực, địa chỉ hoặc ảnh minh họa như bằng chứng về quán thật; dữ liệu mẫu cần ghi nhãn.

## Tài sản giao diện thử nghiệm — 08/12/2026

- `apps/web/public/images/menu/{shoyu,miso,tantan,gyoza}.jpg`: bốn ảnh minh họa được tạo bằng công cụ OpenAI Image Generation trong phiên làm việc theo yêu cầu thiết kế của người dùng; chuyển PNG sang JPEG để giảm dung lượng. Đây là ảnh AI dùng thử, không phải ảnh món của nhà hàng. Trang chủ ghi nhãn AI, mô tả ảnh cũng ghi nguồn minh họa. Dùng tại trang chủ, thực đơn, chi tiết món và màn gọi món; ảnh do quản trị viên cung cấp được ưu tiên hơn ảnh mẫu. Mỗi món hiện có một ảnh mẫu, chưa có bộ ảnh nhiều góc.
- Be Vietnam Pro (nội dung), Barlow Condensed (tiêu đề), Noto Serif Italic (điểm nhấn): đóng gói từ các gói `@fontsource/*`, tự phục vụ từ ứng dụng, không gọi Google Fonts khi mở trang. Giấy phép SIL Open Font License 1.1; bản giấy phép đi kèm lưu tại `apps/web/public/fonts/licenses/`.
- Sơ đồ bàn và ghế là hình vẽ CSS trong `TableGraphic.tsx`, không dùng ảnh bên thứ ba. Giữ trạng thái và số chỗ bằng chữ để không phụ thuộc riêng vào màu sắc.
- Cảnh chef 3D cũ đã được thay khỏi trang chủ bằng ảnh món và chuyển động nhẹ theo lựa chọn. Những yêu cầu tài sản chef/video trong danh mục ban đầu chưa được cung cấp.

### Hoạt cảnh nền mới

Cảnh 3D đã được khôi phục theo yêu cầu mới: toàn bộ mô hình quán, đầu bếp, khách, vật dụng và chuyển động do mã nguồn dự án dựng trong `features/chef-scene/restaurantScene.ts`. Không sử dụng mô hình người hay texture tải từ bên thứ ba. Ảnh món AI tiếp tục dùng ở thẻ chọn món và nhánh dự phòng WebGL. Đây là không gian minh họa, không phải mô phỏng mặt bằng quán thật.
