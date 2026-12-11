Đặc tả yêu cầu hệ thống web nhà hàng mì Nhật và Omakase

Tên làm việc đề xuất: NhatLee Ramen House. Nhà hàng thực tế có thể thay tên, nhận diện và nội dung. Tài liệu dùng để giao đề cho nhóm thiết kế, nhóm phát triển hoặc AI lập trình. Những tên món, con số, địa chỉ IP và giao dịch minh họa chỉ là dữ liệu mẫu.

1. Mục tiêu và phạm vi

Xây dựng một hệ thống có hai không gian liên kết. Không gian dành cho khách giúp họ cảm nhận phong cách quán, hiểu món mình sắp ăn, xem giá, xem chỗ ngồi và đặt bàn. Không gian nội bộ giúp nhân viên phục vụ một bàn từ lúc khách đến đến khi xuất hóa đơn. Bếp, kho, thu ngân và quản trị viên cùng làm việc trên dữ liệu của nhà hàng.

Một lượt phục vụ phải trả lời được các câu hỏi sau: Bàn nào đang có khách? Khách gọi thêm gì ở lượt thứ hai? Một tô mì có yêu cầu riêng nào? Ai đang nấu? Món đã ra quầy hay đã tới bàn? Kho còn đủ cho bao nhiêu phần? Bàn đã thanh toán bao nhiêu, bằng cách nào? Doanh thu đó thuộc ngày kinh doanh nào?

Phạm vi

Nội dung

Bản đầu

Một nhà hàng, nhiều khu vực và nhiều thiết bị. Có trang giới thiệu, trải nghiệm đầu bếp múa mì, video, thực đơn, đánh giá, đặt bàn, quản lý bàn, bán tại bàn, bếp, kho theo công thức, QR thanh toán giả lập, hóa đơn, tài khoản, phân quyền và báo cáo ngày/tháng.

Phát triển tiếp

Chỗ ngồi Omakase theo suất, nhịp lên món, mã QR xem tiến độ tại bàn, cảnh báo chất lượng mì, quản lý ca nâng cao, phân tích giờ cao điểm, đặt món trước và khách thân thiết.

Quy ước giao diện

Tiếng Việt là mặc định. Tên Nhật, chữ Nhật và cách đọc có thể bổ sung cho thương hiệu hoặc tên món. Tiền hiển thị theo VNĐ, thời gian theo giờ Việt Nam.

Mốc bàn giao giai đoạn này

Bản yêu cầu, sơ đồ màn hình dưới dạng danh mục, cấu trúc thư mục đề xuất, mô hình dữ liệu và thứ tự triển khai. Việc lập trình và kiểm thử thuộc giai đoạn sau.

2. Vai trò và quyền thao tác

Ba vai trò nội bộ là quản trị viên, nhân viên phục vụ/thu ngân và nhân viên bếp. Khách truy cập được sử dụng các chức năng công khai. Mỗi người làm việc trong quán cần có tài khoản riêng để truy được người nhận món, người sửa đơn và người chốt tiền.

Nghiệp vụ

Khách

Nhân viên

Bếp

Quản trị viên

Xem nhà hàng, video, thực đơn, khoảng giá

Xem

Xem

Xem

Quản lý và xuất bản

Đặt bàn, theo dõi lịch

Lịch của mình qua mã tra cứu riêng

Xác nhận, xếp bàn, nhận khách

Xem số khách Omakase cần chuẩn bị

Cấu hình, tra cứu, xử lý ngoại lệ

Quản lý khu vực, sơ đồ, sức chứa và thiết bị/IP

—

Xem thông tin phục vụ

—

Thêm, sửa, ngừng sử dụng

Mở bàn, chọn món, sửa món nháp, gửi bếp

—

Thực hiện trong ca

Xem phiếu đã gửi

Thực hiện hoặc giám sát

Nhận và hoàn tất các phần món

—

Theo dõi tiến độ

Nhận, chế biến, báo sẵn sàng

Theo dõi, phân công lại có lý do

Xác nhận giao món tại bàn

—

Xác nhận số phần đã giao

Theo dõi món còn ở quầy

Thực hiện, tra cứu

Công thức, kho và số phần có thể bán

Xem mô tả và thông tin dị ứng được công bố

Xem số phần bán được

Xem định mức, điều chỉnh theo quyền, báo hết, mở bán lại

Quản lý nguyên liệu, phiếu kho, định mức và quyền điều chỉnh

Thu tiền, in hóa đơn

Nhận hóa đơn của bàn

Thu tiền, chốt bàn, in lại theo quyền

—

Tra cứu, duyệt điều chỉnh có lý do

Tổng kết

—

Xem ca của mình

Xem tải bếp và món chờ

Xem doanh thu ngày, tháng, ca, nhóm món và lịch sử

Tài khoản và cài đặt

—

Quản lý hồ sơ cá nhân

Quản lý hồ sơ cá nhân

Cấp, khóa tài khoản, gán vai trò, cấu hình nhà hàng

Góp ý

Gửi đánh giá sau trải nghiệm

Báo sự cố phục vụ

Đề xuất đổi định mức, cách chế biến, lượng chuẩn bị

Tiếp nhận, phản hồi và theo dõi xử lý

Nhân viên đăng nhập bằng tài khoản được cấp và được đưa tới màn hình phù hợp với vai trò. Máy chủ phải kiểm tra quyền cho từng hành động và phạm vi dữ liệu. Khi khóa tài khoản, lịch sử chứng từ vẫn hiển thị đúng người thực hiện. Kênh công khai chỉ cung cấp thông tin cần cho khách. Mật khẩu, chi tiết tài khoản nội bộ, IP thiết bị, giá vốn và định lượng công thức thuộc khu vực được phân quyền.

3. Danh mục màn hình và điều hướng

Khu vực

Các màn hình cần thiết

Việc người dùng phải hoàn thành được

Website nhà hàng

Trang chủ, thực đơn, chi tiết món, Omakase, câu chuyện quán, thư viện video/ảnh, địa chỉ và đánh giá

Tìm được món hợp khẩu vị, xem giá và đi tới đặt bàn ngay từ điện thoại

Đặt bàn

Chọn ngày giờ, số khách, khu vực, thông tin liên hệ, kết quả và tra cứu

Hiểu yêu cầu đã được tiếp nhận hay đã xác nhận giữ chỗ

Quầy phục vụ

Tổng quan ca, sơ đồ bàn, lịch đặt, trang chi tiết bàn, chọn món, theo dõi món sẵn sàng

Mở một bàn, thêm nhiều lượt món, biết phần nào phải bưng

Thu ngân

Tạm tính theo bàn, thanh toán, QR mô phỏng, kết quả, hóa đơn và lịch sử ca

Thu đúng số tiền và mở lại hóa đơn khi khách cần

Bếp

Hàng chờ, món tôi nhận, món đang nấu, quầy ra món, lịch sử, kho, món hết và góp ý

Phân biệt món còn chờ nhận, đang nấu, chờ bưng và đã giao

Quản trị

Dashboard, danh mục món, công thức, kho, khu vực/bàn/thiết bị, lịch đặt, nhân sự, hóa đơn, báo cáo, nội dung và nhật ký

Quản lý vận hành và truy về giao dịch tạo nên từng chỉ số

Dùng chung

Đăng nhập, đổi mật khẩu, hồ sơ, sáng/tối, thông báo

Thiết lập tài khoản và giao diện phù hợp từng ca

4. Định hướng mỹ thuật và trải nghiệm trang chủ

4.1. Ngôn ngữ thiết kế

Lấy hình ảnh quầy mì gỗ vào buổi tối làm chủ đạo: nền đen than, ánh vàng hổ phách trên nồi nước dùng, đỏ son ở dấu triện của quán, nền giấy gạo cho bài kể chuyện. Chọn ảnh lấy gần sợi mì, lớp dầu trên mặt nước dùng và bàn tay đầu bếp. Duy trì một kiểu ánh sáng và một hệ chữ thống nhất từ trang chủ đến thực đơn. Chữ tiêu đề có cá tính, phông nội dung hỗ trợ đầy đủ dấu tiếng Việt. Cỡ chữ giá, số phần, số bàn và tổng tiền phải dễ đọc trong điều kiện ánh sáng tại quầy.

Trang khách kể chuyện bằng hình ảnh. Trang phục vụ dành nhiều diện tích cho sơ đồ bàn và đơn hiện tại. Bếp có chế độ toàn màn hình với chữ lớn đủ đọc ở khoảng cách làm việc. Mọi trạng thái vận hành đều có chữ hoặc biểu tượng đi kèm màu sắc. Nút “Gửi bếp”, “Đã bưng” và “Xác nhận đã thu tiền” phải khác nhau rõ ràng về vị trí và ngữ nghĩa.

4.2. Cảnh đầu bếp múa mì tương tác

Đây là điểm nhận diện quan trọng nhất. Cụm từ “kiểu 5D” trong yêu cầu được cụ thể hóa bằng nhân vật 3D có chuyển động khớp, sợi mì có độ rủ, không gian nhiều lớp, góc nhìn phản hồi thao tác và âm thanh môi trường có thể bật. Đặt đầu bếp, sợi mì và ánh sáng ở trung tâm bố cục; dành một vùng tương phản ổn định cho tên quán và hai hành động Khám phá thực đơn và Đặt bàn.

Nhịp hoạt cảnh

Chuyển động cần thể hiện

Trải nghiệm của khách

Vào quầy

Rèm noren lay nhẹ, lồng đèn chiếu lên vân gỗ, đầu bếp đứng sau quầy; hơi nước bốc từ nồi phía sau.

Tên quán và hai nút chính dùng được ngay khi phần đồ họa còn tải.

Kéo sợi

Hai tay đầu bếp tách ra, thân người chuyển trọng tâm, dải mì võng xuống theo khoảng cách giữa hai tay.

Khi rê chuột hoặc kéo ngang trên vùng cảnh, góc nhìn lệch nhẹ để lộ các lớp quầy, nhân vật và phông bếp.

Múa mì

Đầu bếp nâng tay, hất sợi mì thành một vòng cong ngang người rồi thu tay. Sợi mì theo sau động tác, có khối, bóng và độ trễ.

Người xem có thể bấm “Xem lại động tác”; trên điện thoại vẫn cuộn dọc tự nhiên.

Ra tô

Chuyển từ động tác kéo mì sang bước hoàn thiện tô đã chế biến, thêm topping và đặt tô lên quầy. Ánh sáng nhấn vào mặt nước dùng.

Bấm vào tô để xem chính món được giới thiệu, gồm ảnh, mô tả, giá và tình trạng bán.

Chế độ nhẹ

Dùng ảnh chủ đạo của cùng cảnh và chuyển động hơi nước nhẹ; có nút tạm dừng.

Thiết bị cấu hình thấp và người chọn giảm chuyển động vẫn dùng đầy đủ thực đơn, đặt bàn và nội dung.

Không tự phát âm thanh. Có nút bật âm riêng cho tiếng nước sôi, tiếng bếp và không gian quán. Mô hình cần chuyển động tay, vai, khuỷu, thân và đầu đồng bộ. Khi người dùng cuộn khỏi cảnh, tạm dừng phần diễn hoạt để dành tài nguyên cho trang. Nguồn gốc và quyền sử dụng của mô hình, nhạc, video, ảnh phải được ghi trong danh mục tài sản trước khi xuất bản.

4.3. Bố cục từ đầu đến cuối trang

Thanh đầu trang. Logo quán, Thực đơn, Omakase, Câu chuyện, Địa chỉ và nút Đặt bàn. Trên điện thoại, giữ đường tới thực đơn và đặt bàn trong một thao tác dễ thấy.

Cảnh mở đầu. Một lời giới thiệu ngắn có ý nghĩa với khách, chẳng hạn “Một chỗ ngồi bên quầy, một tô mì vừa ra bếp.” Chỉ dùng các tuyên bố về nguyên liệu hoặc thời gian nấu khi nhà hàng đã duyệt nội dung.

Món nên thử. Ảnh món chính, tên Việt/Nhật, loại nước dùng, khoảng cay, giá và nút xem món. Quản trị viên được chọn món theo mùa và thời điểm ngừng giới thiệu.

Tìm tô mì hợp vị. Khách chọn nước dùng thanh hoặc đậm, mức cay, nhóm topping. Hệ thống đề xuất món đang bán và nêu lý do phù hợp từ dữ liệu món.

Trải nghiệm Omakase. Giải thích hình thức đầu bếp chọn món, số ghế tại quầy, thời lượng, giá theo người, khung giờ mở đặt và cách báo dị ứng.

Video câu chuyện quán. Ảnh bìa thật, nút phát, thanh điều khiển, phụ đề tiếng Việt, lựa chọn toàn màn hình. Cho phép đăng video về làm mì, nấu nước dùng hoặc không gian quầy.

Đánh giá và thông tin đến quán. Phân bố sao, số lượt đánh giá đã đăng, nhận xét gần đây, địa chỉ, giờ mở cửa, hướng dẫn tìm cửa vào, chỗ gửi xe, liên hệ và nút chỉ đường. Khi chưa có đánh giá, hiển thị trạng thái mời khách đầu tiên chia sẻ cảm nhận.

5. Quản lý sơ đồ, thiết bị, đặt bàn và nhận khách

5.1. Thiết lập mặt bằng

Quản trị viên tạo các khu vực như quầy Omakase, sảnh chính, phòng riêng, tầng lửng. Mỗi bàn có mã ổn định, tên hiển thị, khu vực, số chỗ tối đa, kiểu bàn, kích thước, hướng xoay, vị trí trên sơ đồ, khả năng ghép và ghi chú. Hỗ trợ bàn vuông, bàn chữ nhật, bàn tròn và dãy ghế theo quầy. Với quầy Omakase, có thể quản lý từng ghế hoặc cụm ghế tùy mô hình đã chọn. Phân biệt số chỗ thiết kế của bàn và số khách thực tế của một lượt phục vụ.

Cho phép thêm từng bàn hoặc tạo hàng loạt bằng khu vực, tiền tố, số bắt đầu, số lượng, sức chứa mặc định. Trước khi lưu, hiển thị các mã sẽ tạo và báo mã trùng. Quản trị viên kéo thả bàn trên sơ đồ rồi lưu bố cục. Bàn ngừng sử dụng vẫn xuất hiện trong hóa đơn cũ. Cờ “Cho phép đặt trước” được chỉnh riêng cho từng bàn. Một bàn có thể tiếp khách vãng lai hôm nay và có lịch hẹn tối mai.

5.2. Gắn IP hoặc thiết bị cho từng bàn

Hồ sơ thiết bị gồm tên máy, mã thiết bị, bàn đang gắn, địa chỉ IP được khai báo, trạng thái và thời điểm thiết bị gửi tín hiệu gần nhất nếu tính năng kết nối đang bật. Cho phép thay IP, đổi thiết bị sang bàn khác và xem lịch sử ghép. Cảnh báo khi hai thiết bị đang hoạt động được khai báo cùng IP trong cùng mạng. Với bàn không có máy riêng, nhân viên vẫn mở và gọi món từ máy dùng chung.

Dùng mã bàn ổn định để liên kết đơn, lịch đặt và hóa đơn. IP là thông tin cấu hình mạng có thể thay đổi hoặc được nhiều người dùng chung qua một mạng Wi-Fi. Khi chuyển thiết bị của bàn A sang bàn B, các đơn trước đó vẫn thuộc bàn gốc. Xác thực thiết bị bằng cơ chế ghép thiết bị phù hợp; truy cập từ một IP không tự cấp quyền nhân viên. Mã QR công khai trên bàn, nếu có, chỉ truy cập phạm vi thông tin cho khách.

5.3. Đặt trước và đón khách

Khách chọn ngày, giờ, số người, loại chỗ ngồi, tên, số liên hệ và yêu cầu như ghế trẻ em, vị trí dễ tiếp cận hoặc dị ứng. Chỉ đề xuất khung giờ phù hợp với sức chứa, thời lượng giữ chỗ và khoảng thời gian dọn bàn. Nhân viên có màn hình dạng lịch và danh sách, lọc hôm nay/ngày mai, xác nhận yêu cầu, đổi giờ, đổi bàn, hủy hoặc đánh dấu khách vắng. Trả cho khách mã tra cứu riêng và trạng thái có ý nghĩa rõ ràng.

Trạng thái lịch đặt gồm Chờ xác nhận, Đã xác nhận, Đã nhận khách, Đã hủy, Khách vắng. Trạng thái sử dụng hiện tại của bàn gồm Trống, Đang phục vụ, Chờ dọn, Tạm ngưng. Trên sơ đồ, lịch đặt sắp tới là nhãn có giờ đến. Khi hai người cùng xác nhận một chỗ trùng giờ, chỉ một lượt giữ chỗ được ghi thành công. Trước khi mở bàn cho khách vãng lai, báo rõ giờ của lịch kế tiếp nếu thời lượng dự kiến có thể chồng lấn.

6. Thực đơn, bộ ảnh, hương vị và công thức

Nhóm thông tin

Yêu cầu

Danh mục

Mì nước, mì trộn, mì lạnh, món phụ, topping, tráng miệng, đồ uống và suất Omakase. Quản trị viên thêm, sắp xếp, ẩn hoặc áp dụng lịch bán cho từng nhóm.

Hồ sơ món

Mã món, tên Việt, tên Nhật tùy chọn, mô tả ngắn, câu chuyện món, giá cơ bản, khẩu phần, thời gian chuẩn bị dự kiến, trạng thái bán và món theo mùa.

Hương vị

Loại nước dùng, độ đậm, cay, béo, hương nổi bật, loại sợi, độ dai, topping chính và thành phần cần lưu ý. Dùng từ có ý nghĩa thực tế như “nước dùng thanh, hậu vị gừng” hoặc “béo đậm, thơm mè rang”.

Thư viện hình

Nhiều ảnh cho một món. Chọn ảnh đại diện; kéo sắp xếp; đặt chú thích, mô tả thay thế; xem ảnh lớn, chuyển ảnh bằng bàn phím hoặc vuốt trên di động. Có thể có hình toàn tô, cận sợi mì, thịt, nước dùng và khẩu phần thực tế.

Biến thể

Chọn cỡ tô, độ cứng sợi, độ cay, topping, thêm mì hoặc bỏ hành. Mỗi nhóm có kiểu chọn một/nhiều, giá cộng thêm, giới hạn và ảnh hưởng đến nguyên liệu nếu có. Đổi tùy chọn phải cập nhật ngay giá tạm tính.

Công thức công khai

Quản trị viên chọn phần giới thiệu được hiển thị cho khách, ví dụ nguyên liệu chính, phương pháp nấu và gợi ý thưởng thức.

Công thức nội bộ

Bếp được xem nguyên liệu, định lượng chuẩn theo phần, đơn vị, hướng dẫn từng bước, thứ tự topping, ảnh mẫu trình bày và phiên bản áp dụng. Gắn phiên bản công thức với lượt gửi bếp để việc thay công thức không làm sai lượng đã giữ.

Trạng thái bán

Có thể bán, sắp hết, hết theo kho, bếp tạm ngừng, ngoài giờ bán, đã ẩn. Bếp xem nguyên nhân cụ thể. Trang khách thể hiện món còn hay tạm hết; quầy không thể gửi số phần vượt khả năng phục vụ.

Trang thực đơn cần tìm được theo tên, loại mì, nước dùng, mức cay, khoảng giá và tình trạng bán. Tìm tên tiếng Việt có hoặc không dấu. Khách có thể so sánh hai món theo giá, lượng mì, hương vị và thành phần. Khi có yêu cầu liên quan dị ứng, hiển thị thông tin do nhà hàng công bố và nút trao đổi với nhân viên. Ở lượt gọi món, ghi chú này hiện rõ trên phiếu bếp đến lúc giao.

7. Chọn bàn, gọi món và lưu đơn giá

Mở phiên phục vụ. Nhân viên bấm bàn trên sơ đồ, xem lịch sắp tới, nhập số khách thực tế, chọn khách vãng lai hoặc nối với lịch đặt, ghi chú và xác nhận mở bàn. Hệ thống lưu người mở, thời điểm bắt đầu và mã phiên. Một bàn chỉ có một phiên đang phục vụ; bàn ghép dùng một nhóm phục vụ chung.

Lập đơn nháp. Màn hình máy tính gồm danh mục/tìm kiếm, lưới món và đơn của bàn; trên điện thoại có thanh mở đơn ở cạnh dưới. Mỗi lựa chọn thấy tên món, số lượng, biến thể, phụ thu và thành tiền. Nhân viên thêm, bớt, đổi hoặc xóa dòng còn ở trạng thái nháp. Rời màn hình rồi mở lại bàn phải thấy bản nháp đã lưu.

Ghi rõ từng tô. Hai tô cùng tên nhưng một tô không hành, tô còn lại thêm trứng phải thành hai nhóm chế biến phân biệt. Có thể gắn chỗ ngồi, thứ tự lên món và ghi chú riêng để phục vụ đúng khách.

Xác nhận gửi bếp. Kiểm tra lại giá đã được xác nhận, trạng thái món và số nguyên liệu khả dụng. Nếu giá vừa thay đổi khi còn nháp, hiện mức cũ/mới để nhân viên xác nhận. Khi gửi thành công, lưu bản chụp tên món, tên tùy chọn, đơn giá, phụ thu, số lượng, ghi chú và phiên bản công thức. Việc giữ nguyên liệu và tạo phiếu bếp là cùng một lần ghi nhận.

Gọi bổ sung. Thêm món vào phiên đang mở và tạo lượt gửi mới. Lượt 1 và lượt 2 có mã, người gửi và thời gian riêng. Màn hình bàn cộng cả hai lượt để tạm tính. Thao tác gửi lại do mạng chậm chỉ tạo một phiếu cho cùng lần xác nhận.

Sửa sau khi gửi. Tạo yêu cầu điều chỉnh kèm lý do đối với món đã gửi. Nếu bếp chưa chế biến, bếp/quản lý xác nhận hủy và giải phóng lượng giữ. Khi đã dùng nguyên liệu, ghi nhận tiêu hao hoặc hao hụt theo quyết định xử lý. Giữ vết món gốc, người duyệt và giá trị điều chỉnh.

Chuyển hoặc ghép bàn. Kiểm tra sức chứa và lịch của bàn đích, chuyển quyền phục vụ và báo bếp đích giao mới. Giữ nguyên lịch sử bàn, phiếu đã gửi, giá đã chốt và số tiền. Nếu bàn đích đang phục vụ, yêu cầu chọn rõ nghiệp vụ ghép thay vì tự nhập hai đơn.

Theo dõi món ra. Nhân viên có danh sách món đã sẵn sàng, lọc theo khu vực, ghi nhận đã bưng bao nhiêu phần. Bàn hiển thị riêng “2/3 phần đã bưng” và “1 phần đang nấu” để tránh hiểu sai.

8. Màn hình bếp và luồng phối hợp

Hàng chờ chung mặc định xếp phần món chưa được nhận theo thời điểm gửi bếp từ cũ đến mới. Hiển thị cả giờ gửi và số phút đã chờ. Khi nhiều phiếu cùng thời điểm, dùng số thứ tự phiếu làm tiêu chí phụ. Có bộ lọc theo khu vực, bàn, trạm nấu, món, người phụ trách và trạng thái. Nếu quản lý đánh dấu ưu tiên, phải có lý do hiển thị và vẫn giữ giờ gốc.

Trạng thái phần món

Ai thao tác

Hành vi bắt buộc

Chờ nhận

Nhân viên gửi món

Bếp nhìn thấy bàn, lượt gọi, số phần, ghi chú và thành phần cần lưu ý.

Đang chế biến

Nhân viên bếp nhận

Hiển thị người nhận và giờ bắt đầu. Nếu hai người bấm nhận cùng lúc, phần món chỉ thuộc một người.

Sẵn sàng bưng

Người đang phụ trách

Cho phép báo hoàn thành một phần trong nhiều phần. Thông báo đến quầy, chỉ ra số phần và đích giao.

Đã phục vụ

Nhân viên bưng

Ghi người giao, giờ giao, số lượng. Phần món biến khỏi danh sách cần bưng.

Đã hủy

Người có quyền duyệt

Ghi số lượng, lý do, người duyệt và cách xử lý nguyên liệu.

Phiếu bếp cần nút lớn, thao tác cảm ứng dễ dùng, có tùy chọn chuông và điều chỉnh âm lượng. Khi mất kết nối, hiển thị lúc cập nhật gần nhất, đánh dấu yêu cầu chưa được xác nhận và đồng bộ lại khi mạng trở về. Trang “Món tôi nhận” giúp đầu bếp bàn giao ca. Quản lý có thể phân công lại có lý do. Phiếu đóng khi từng phần đã được phục vụ hoặc hủy hợp lệ.

Bếp có khu vực góp ý nội bộ. Ví dụ: “Sợi mì bản lớn hút nước nhanh, đề nghị phục vụ trong ba phút sau khi ra quầy.” Góp ý gắn với món, ca hoặc nguyên liệu; được theo dõi qua Mới gửi, Đang xem xét, Đã phản hồi và Đã áp dụng. Thay đổi công thức cần người được phân quyền duyệt.

9. Kho theo định mức và số phần thực sự bán được

Quản lý nguyên liệu theo mã, tên, đơn vị gốc, đơn vị nhập, hệ số quy đổi, ngưỡng cảnh báo, trạng thái và nhà cung cấp nếu có. Ví dụ nhập mì theo kg nhưng định lượng tô bằng g; nhập nước dùng theo lít nhưng công thức dùng ml. Phân biệt tồn thực tế, đã giữ cho đơn chưa chế biến, khả dụng và hao hụt. Lịch sử kho ghi nhập, giữ, giải phóng, xuất chế biến, hao hụt và kiểm kê.

Nguyên tắc tính. Khả dụng bằng tồn thực tế trừ lượng đang giữ. Số phần tối đa của một biến thể là giá trị nhỏ nhất của số phần nguyên mà từng nguyên liệu đủ làm. Nếu bếp đặt giới hạn theo ca, áp dụng thêm giới hạn số phần còn lại của ca. Ví dụ, 3.000 g mì và 4.000 ml nước dùng đáp ứng một công thức cần 150 g mì và 250 ml nước dùng mỗi tô. Mì đủ 20 tô, nước dùng đủ 16 tô, nên hiện bán tối đa 16 tô khi các nguyên liệu khác còn đủ. Nếu bếp chỉ chuẩn bị phục vụ thêm 10 tô trong ca thì quầy thấy 10.

Khi gửi bếp, giữ đúng lượng cho món và topping đã chọn. Khi bắt đầu chế biến, chuyển lượng giữ tương ứng sang xuất chế biến, tránh trừ hai lần. Nếu nhiều dòng cùng dùng nước dùng, kiểm tra tổng nhu cầu của cả lượt gửi.

Khi hai bàn gọi đồng thời, xử lý trên số lượng còn thực tế tại lúc xác nhận. Nếu chỉ còn một tô, chỉ một bàn được xác nhận; bàn còn lại nhận thông báo và có thể chọn món thay thế.

Bếp được bấm “Tạm hết” cho một món, một topping hoặc một biến thể, nhập lý do và thời điểm dự kiến có lại. Phiếu đã xác nhận được giữ nguyên; đơn bị ảnh hưởng có cảnh báo để nhân viên trao đổi với khách.

Khi hàng về, ghi phiếu nhập hoặc ghi nhận lượng thực nhận, tính lại tất cả món dùng chung nguyên liệu. Món hết theo kho có thể khả dụng trở lại theo quy tắc nhà hàng. Món bị bếp khóa thủ công cần người có quyền chủ động mở lại. Khi bấm “Mở bán lại”, hiển thị mức tối đa theo kho và cho nhập giới hạn thấp hơn.

Cho phép xem “nguyên liệu đang giới hạn món này” và “những món bị ảnh hưởng khi hết nguyên liệu này”. Trường hợp chỉ hết trứng thêm, ẩn tùy chọn trứng thêm; món cơ bản vẫn bán được nếu công thức của món không bắt buộc có trứng.

10. Tạm tính, QR giả lập, hóa đơn và kết thúc bàn

Thu ngân mở phiên bàn, kiểm tra từng lượt gọi, từng phần đã bưng, giảm giá/phụ thu được duyệt và số tiền phải thu. Các món nháp không tự đi vào hóa đơn. Nếu còn món đang xử lý, hiển thị danh sách và cho quay lại chờ hoặc giải quyết phần hủy theo quy trình trước khi chốt. Mô hình cơ sở chốt tiền sau khi các phần đã phục vụ hoặc đã xử lý hủy.

Công thức đề xuất. Thành tiền một dòng bằng số lượng tính tiền nhân với tổng đơn giá đã chốt và phụ thu tùy chọn. Tổng phải thu bằng tổng các dòng sau điều chỉnh, trừ giảm giá được duyệt, cộng phụ thu cấp hóa đơn đã công bố. Nếu bật thuế hoặc phí dịch vụ, cấu hình rõ giá đã bao gồm hay tính thêm, thứ tự và quy tắc làm tròn đến đồng. In cùng một con số ở màn hình, QR mô phỏng và hóa đơn.

Ví dụ đối chiếu. Bàn A03 có hai tô Shoyu giá 89.000 đ/tô; chỉ một tô thêm trứng 15.000 đ. Khách gọi thêm một phần Gyoza 45.000 đ ở lượt hai. Tổng thu là 238.000 đ khi chưa áp dụng ưu đãi, thuế bổ sung hoặc phụ phí. Nếu quản trị viên sửa Shoyu thành 95.000 đ sau lượt gửi đầu tiên, hai tô đã chốt vẫn giữ giá 89.000 đ/tô.

Bước thanh toán

Yêu cầu

1. Chọn phương thức

Hỗ trợ tiền mặt và QR giả lập. Với tiền mặt, nhập tiền khách đưa và tính tiền trả.

2. Tạo yêu cầu

QR mã hóa mã tham chiếu và số tiền mô phỏng, có nhãn “Mô phỏng – không chuyển tiền thật”. Không chứa thông tin tài khoản nhận tiền thật.

3. Chờ xác nhận

Hiển thị Chờ xác nhận/Đã xác nhận/Đã hủy hoặc hết hiệu lực. Hiển thị QR, quét QR hoặc đóng hộp thoại chưa đủ để đánh dấu đã thu. Nếu thay đổi đơn, yêu cầu QR trước mất hiệu lực.

4. Ghi nhận

Nhân viên được cấp quyền bấm xác nhận mô phỏng hoặc xác nhận đã nhận tiền mặt. Lưu số tiền, phương thức, người xác nhận, thời điểm và mã giao dịch. Bấm hai lần hoặc tải lại dùng cùng kết quả.

5. Chốt phiên

Ghi nhận thanh toán thành công, lưu một hóa đơn, đóng phiên, đưa bàn sang “Chờ dọn” và cập nhật báo cáo từ giao dịch thành công. Các bước tài chính nhất quán cả khi mất mạng giữa chừng.

6. Xuất và tra cứu

Có bản in khổ nhiệt đề xuất 80 mm và bố cục A4/PDF qua chức năng in. In lại sử dụng mã hóa đơn gốc. Lưu hóa đơn theo ngày, tháng, mã bàn, mã giao dịch và thu ngân.

7. Dọn và mở lại bàn

Nhân viên xác nhận dọn xong để trả bàn về “Trống”. Nếu có lịch sắp tới, giữ nhãn giờ đặt trên sơ đồ.

Hóa đơn gồm tên nhà hàng, thông tin liên hệ được cấu hình, mã hóa đơn, bàn/khu vực, giờ mở và chốt, thu ngân, món, biến thể, số lượng, đơn giá, thành tiền, khoản giảm/phụ thu, tổng và phương thức thanh toán. Hóa đơn sử dụng QR mô phỏng mang nhãn tương ứng. Điều chỉnh sau thanh toán tạo chứng từ liên kết hóa đơn gốc, ghi lý do và người duyệt. Hóa đơn đã phát hành giữ nguyên nội dung tại thời điểm chốt.

11. Quản trị, nhân sự và ca làm

Bảng điều hành. Phần đầu tách ba câu hỏi: Hôm nay quán đã thu bao nhiêu? Bàn nào đang cần người phục vụ? Khâu nào đang ùn? Hiển thị tiền đã thu, giá trị bàn đang mở, số bàn phục vụ, số khách, phiếu bếp quá thời gian dự kiến, món chờ bưng và nguyên liệu dưới ngưỡng. Bấm một con số phải đi đến danh sách chi tiết đã áp dụng đúng bộ lọc. Các chỉ số mẫu cần gắn nhãn khi sử dụng dữ liệu minh họa.

Quản lý nhân sự. Admin cấp tài khoản, gán vai trò, đặt tên hiển thị, thông tin liên hệ, trạng thái làm việc và tạo cơ chế đổi mật khẩu lần đầu. Tìm theo tên, mã nhân viên hoặc vai trò. Cho phép đặt lại thông tin đăng nhập, khóa tài khoản, xem ca và nhật ký thao tác trong phạm vi quản trị. Bản ghi của người đã nghỉ vẫn gắn với hóa đơn và phiếu bếp cũ.

Quản lý ca. Đề xuất ca sáng, chiều và ca tùy chỉnh. Nhân viên mở ca, xem bàn và các phần việc đang nhận, bàn giao đơn chưa hoàn tất, nhập tiền mặt cuối ca và ghi lý do chênh lệch. Bản tổng kết tách riêng tiền mặt, giao dịch mô phỏng và khoản điều chỉnh. Ghi rõ người giao, người nhận và thời điểm bàn giao.

Quản lý nội dung công khai. Admin cấu hình logo, ảnh chủ đạo, món nổi bật, video, địa chỉ, số liên hệ, liên kết bản đồ, giờ mở cửa theo ngày, ngày nghỉ và nội dung Omakase. Nội dung có trạng thái nháp/xuất bản. Trước khi xuất bản cho phép xem trước trên di động. Nếu chưa nhập địa chỉ thật hoặc lịch hoạt động, hiển thị thông báo phù hợp; trang minh họa cần ghi rõ thông tin mẫu.

12. Báo cáo doanh thu và hiệu suất

Báo cáo

Cách tổng hợp và phân tích

Ngày kinh doanh

Tổng hóa đơn đã thu, tiền trước giảm, giảm giá, phụ thu, điều chỉnh/hoàn, số thu sau điều chỉnh, số khách và giá trị hóa đơn trung bình. Tách đơn đang phục vụ khỏi doanh thu đã chốt.

Tháng

Tổng theo từng ngày kinh doanh; chọn tháng và năm, so với kỳ trước theo phạm vi tương đương. Bấm vào ngày để xem chi tiết. Nếu có ca qua nửa đêm, dùng cùng mốc chốt ngày đã cấu hình.

Món và topping

Số phần bán được, số phần hủy, giá trị bán và tỷ trọng theo danh mục. Lấy các đơn giá đã lưu trên dòng bán. Khi đổi tên hay đổi giá, số tiền của kỳ cũ giữ nguyên.

Hình thức thanh toán

Thống kê tiền mặt và QR mô phỏng ở các cột riêng. Giao dịch QR mô phỏng chỉ đi vào doanh thu mô phỏng. Giá trị vận hành minh họa có thể hiển thị tổng riêng, với nhãn rõ ràng để đối soát.

Bàn và khung giờ

Số lượt phục vụ, số khách, tổng thời gian sử dụng, tỷ lệ lấp đầy theo khung giờ và khu vực khi đủ dữ liệu. Phân biệt một lượt khách với số dòng món của lượt đó.

Bếp

Thời gian từ gửi đến nhận, từ nhận đến sẵn sàng và từ sẵn sàng đến bưng. Cho lọc theo món, trạm và ca để nhận diện chỗ chậm cụ thể.

Kho

Tồn đầu, nhập, xuất chế biến, hao hụt, tồn cuối, lượng giữ và thời điểm hết món. Truy từ một biến động về phiếu kho hoặc lượt gọi đã tạo ra nó.

Ca/nhân viên

Hóa đơn đã chốt trong ca, doanh thu ghi nhận theo thu ngân, tiền mặt đầu/cuối, chênh lệch và khoản điều chỉnh được duyệt.

Bộ lọc gồm ngày, tháng, khoảng tùy chọn, khu vực, món, thu ngân và phương thức. Biểu đồ cần có nhãn giá trị và bảng số tương ứng; với ngày chưa phát sinh thì hiển thị 0 hoặc “Chưa có giao dịch” đúng theo ngữ cảnh. Hỗ trợ xuất CSV theo đúng bộ lọc, có tiêu đề tiếng Việt và thời điểm xuất. Quản trị viên có thể truy từ tổng tháng đến ngày, đến hóa đơn, rồi đến từng lượt gọi. Nếu có chứng từ hoàn, thể hiện khoản hoàn theo ngày ghi nhận, đồng thời cho truy về hóa đơn gốc.

13. Đánh giá, địa chỉ và nội dung đa phương tiện

Trang Ghé quán gồm ảnh mặt tiền, địa chỉ dạng văn bản có thể sao chép, hướng dẫn đến quán, giờ mở cửa từng ngày, thông báo nghỉ đột xuất, bản đồ, nút chỉ đường và liên hệ. Hiện hình ảnh khu vực ngồi và quầy Omakase để khách hình dung chỗ đã chọn. Video cần có ảnh xem trước, tiêu đề, thời lượng, phụ đề, quyền chủ động phát/tạm dừng và bản tóm tắt cho người dùng không tiện bật tiếng.

Sau khi thanh toán, mỗi lượt phục vụ có thể phát một liên kết đánh giá với mã riêng. Khách chấm điểm tổng thể, có thể chấm riêng nước dùng, sợi mì, phục vụ hoặc không gian và viết nhận xét. Ảnh đính kèm cần cho xem trước trước khi gửi. Admin kiểm duyệt nội dung và trả lời công khai bằng tài khoản nhà hàng; lưu lý do ẩn nội dung. Sao trung bình và phân bố sao được tính từ tập đánh giá đã công bố. Khi chưa có dữ liệu thật, khu vực đánh giá cần thể hiện đúng tình trạng đó.

14. Cài đặt, thông báo và khả năng tiếp cận

Cá nhân. Sửa tên hiển thị, ảnh đại diện, thông tin liên hệ được phép sửa và mật khẩu. Vai trò, mã nhân viên và quyền thu tiền do người có thẩm quyền quản lý. Hồ sơ hiển thị ca hiện tại và lựa chọn giao diện.

Giao diện. Có Sáng, Tối và Theo hệ thống. Ghi nhớ tùy chọn theo tài khoản nếu đã đăng nhập; khách có thể lưu lựa chọn trên thiết bị. Cho chỉnh cỡ chữ màn hình bếp và chọn giảm chuyển động cho trang chủ.

Thông báo. Tùy chọn âm báo đơn mới cho bếp, thông báo món sẵn sàng cho phục vụ, cảnh báo gần giờ đặt và cảnh báo kho cho vai trò phù hợp. Một sự kiện chỉ được thông báo một lần trên cùng thiết bị khi kết nối lại. Có danh sách thông báo để đọc lại.

Nhà hàng. Admin cấu hình thông tin quán, giờ kinh doanh, mốc chốt ngày, khoảng giữ bàn, thời gian dọn dự kiến, ngưỡng sắp hết, mẫu in, phụ phí, ca làm và quyền duyệt điều chỉnh.

Trạng thái giao diện. Mỗi màn hình dữ liệu có thiết kế cho lúc đang tải, danh sách trống, tìm kiếm không có kết quả, lỗi lưu và mất kết nối. Ví dụ khi gửi bếp chưa xong, hiện “Đang xác nhận phiếu cho bàn A03”; chỉ chuyển sang “Đã gửi” khi máy chủ xác nhận.

Điều hướng. Hỗ trợ bàn phím, tiêu điểm rõ, nhãn đọc được cho biểu tượng, phóng to chữ, ảnh có mô tả và hộp thoại đóng được. Hành động quan trọng nói rõ đối tượng, ví dụ “Xác nhận đã thu 238.000 đ · Bàn A03”.

Thiết bị. Trang khách ưu tiên điện thoại. Sơ đồ bàn có cả dạng thẻ/danh sách cho màn hình hẹp. Tablet dùng được ở quầy. Màn hình bếp có chữ lớn và thông tin chính vẫn hiện khi tắt âm. Chức năng thiết yếu không phụ thuộc thao tác rê chuột.

Hiệu năng. Nội dung chính, giá, thực đơn và nút đặt bàn tải trước cảnh 3D. Ảnh món có kích thước phù hợp, video tải khi cần, mô hình có bản nhẹ và ảnh dự phòng. Các màn hình nội bộ không tải tài sản 3D của trang giới thiệu.

15. Chức năng mở rộng có nét riêng

Chức năng

Hành vi cụ thể

Giá trị sử dụng

Bản đồ vị ramen

Biểu diễn độ thanh–đậm, cay và béo của từng món kèm mô tả chữ; khách lưu khẩu vị để lọc thực đơn.

Hỗ trợ người lần đầu gọi mì, nhất là khi tên món bằng tiếng Nhật.

Omakase theo ghế và từng lượt món

Đầu bếp lập thứ tự các món của suất; phục vụ theo dõi ghế nào đã ăn xong, ghế nào cần đổi thành phần.

Giữ nhịp ra món cho cả quầy, vẫn xử lý được yêu cầu riêng từng khách.

Đồng hồ chất lượng sợi mì

Tính từ lúc bếp báo sẵn sàng; ngưỡng nhắc do bếp đặt riêng cho từng món. Nhân viên thấy bàn, đích giao và thời gian đã chờ.

Giảm tình trạng tô mì nằm ở quầy quá lâu.

Phối hợp “ra món cùng bàn”

Với một bàn có món chiên, mì và món nguội, nhân viên chọn mục tiêu lên cùng lúc hoặc theo thứ tự. Bếp xem mục tiêu cùng giờ gửi gốc.

Các thành viên nhận món theo trải nghiệm họ muốn.

Bảng mẻ nước dùng

Ghi loại nước dùng, giờ bắt đầu, giờ sẵn sàng, sản lượng và lượng còn; liên kết với món dùng mẻ đó.

Quầy thấy vì sao món đang tạm hết và khi nào có thể bán lại.

Gợi ý món thay thế có giải thích

Khi một món hết, đề xuất món còn bán gần nhất về hương vị, chỉ ra khác biệt về giá, độ cay hoặc thành phần.

Phục vụ có câu trả lời ngay khi khách cần đổi món.

Mã QR trải nghiệm tại bàn

Mở thực đơn và xem tiến độ đơn hiện tại bằng mã phiên có giới hạn; mã hết hiệu lực sau khi kết thúc lượt khách.

Khách biết món đang nấu hay đã sẵn sàng, dữ liệu lượt trước được tách riêng.

Danh sách chờ vào quán

Ghi tên gọi, cỡ nhóm và khu vực mong muốn; đề xuất nhóm phù hợp khi bàn vừa dọn xong, có người xác nhận xếp bàn.

Tổ chức đón khách giờ cao điểm.

Dự báo chuẩn bị đầu ca

Từ lịch đặt Omakase và lịch sử món theo thứ/giờ, đề xuất lượng nước dùng, mì, topping; bếp duyệt hoặc chỉnh. Với dữ liệu ít, hiển thị cơ sở tính và mức tin cậy.

Kế hoạch chuẩn bị có thể đối chiếu lại sau ca.

Sổ tay cuối ca

Tổng hợp món hết sớm, thời gian chờ bưng, phản hồi khách và ghi chú của bếp theo ca.

Ca sau biết điều gì thực sự cần theo dõi.

Bộ sưu tập món theo mùa

Mỗi món giới hạn có ảnh, câu chuyện, lịch mở bán và số phần của ngày. Hết thời gian thì chuyển thành mục lưu trữ.

Khách có lý do quay lại, bếp kiểm soát số lượng.

Tách hóa đơn theo ghế hoặc dòng món

Phân bổ chính xác số lượng từng phần và khoản giảm/phí; chỉ đóng phiên khi các khoản phải thu đều đã giải quyết.

Hỗ trợ nhóm bạn thanh toán riêng mà vẫn đối chiếu đủ tổng bàn.

Ưu tiên ba tiện ích thể hiện rõ bản sắc của quán: bản đồ vị, theo dõi suất Omakase theo ghế và đồng hồ chất lượng mì. Yêu cầu “khác biệt” được đánh giá qua trải nghiệm cụ thể, nhận diện và nội dung riêng của quán. Đề tài không cần đưa ra tuyên bố rằng mọi tính năng đều chưa từng xuất hiện trên thị trường.

16. Dữ liệu và quy tắc lưu trữ

Nhóm

Thực thể gợi ý

Quan hệ và dữ liệu cần giữ

Tài khoản

User, Role, Permission, UserPreference, Shift

Một người có vai trò, tùy chọn và các ca phụ trách; thao tác quan trọng gắn người và thời gian.

Mặt bằng

Area, DiningTable, TableDevice, DeviceAssignment

Một khu có nhiều bàn. Một lần ghép thiết bị ghi bàn, IP, thời gian bắt đầu/kết thúc.

Giữ chỗ

Reservation, ReservationTable

Một lịch có thể giữ một hoặc nhiều bàn/ghế trong khoảng giờ; lưu số khách và trạng thái xác nhận.

Phục vụ

TableSession, SessionTable

Một phiên chứa các bàn ghép, số khách, lịch đặt liên quan và nhân viên chịu trách nhiệm. Lưu lịch sử khi đổi bàn.

Thực đơn

Category, Dish, DishMedia, OptionGroup, DishOption, PriceHistory

Một món có nhiều ảnh, tùy chọn và các mức giá theo thời điểm. Món đã bán có thể ngừng bán mà vẫn truy được hóa đơn cũ.

Công thức/kho

Ingredient, RecipeVersion, RecipeLine, StockMovement, StockHold, SaleLimit

Công thức định mức theo phiên bản. Một nguyên liệu được dùng cho nhiều món/topping. Phiếu giữ nối với dòng gọi món.

Gọi món

OrderBatch, OrderLine, OrderLineOption

Một phiên có nhiều lượt gửi. Một lượt có nhiều dòng. Lưu tên, giá, tùy chọn và ghi chú tại thời điểm xác nhận.

Bếp/giao món

KitchenTicket, KitchenTask, KitchenEvent

Liên kết dòng gọi với số phần cần nấu, người nhận, số phần hoàn tất, số phần đã giao và thời gian từng lần chuyển trạng thái.

Thu tiền

PaymentRequest, Payment, Invoice, InvoiceLine, Adjustment

Yêu cầu thanh toán nối với phiên và số tiền cần thu; kết quả thành công tạo chứng từ. Dòng hóa đơn lưu dữ liệu độc lập với giá thực đơn hiện tại.

Nội dung và phản hồi

MediaAsset, RestaurantProfile, Review, ReviewReply, KitchenFeedback, Notification, AuditLog

Quản lý người tạo/duyệt, nội dung đã công bố, liên kết đến lượt phục vụ và lịch sử xử lý.

Quy tắc bất biến cần thống nhất trước khi viết mã:

Mỗi phần của một dòng món có một trạng thái hiện tại. Tổng số lượng chờ, đang nấu, sẵn sàng, đã giao và đã hủy bằng số lượng của dòng đó. Lịch sử sự kiện được giữ riêng.

Thực đơn và công thức hiện tại phục vụ lần bán mới. Dữ liệu chứng từ dựa trên giá, tùy chọn và công thức đã ghi nhận cho lượt gửi tương ứng.

Khi đặt trước hoặc bán tranh chấp tài nguyên, quyết định cuối cùng dựa trên giao dịch ở máy chủ. Số bàn trống và số tô hiển thị trên màn hình chỉ có giá trị tại lúc cập nhật.

Một lần gửi bếp hoặc xác nhận thu tiền có mã yêu cầu duy nhất. Nhấn lặp hoặc gửi lại sau gián đoạn trả lại kết quả đã tạo nếu thao tác trước đã hoàn thành.

Dữ liệu phải tồn tại sau khi tải lại trang, đăng xuất hoặc chuyển thiết bị. Một máy phục vụ mở bàn, một máy bếp nhận và một máy quản trị phải cùng tham chiếu một mã bàn, cùng một phiếu và nguồn dữ liệu dùng chung.

Tất cả thay đổi nhạy cảm như giá, kho, chuyển bàn, hủy món, cấp quyền, điều chỉnh hóa đơn phải truy được người thực hiện, thời điểm, lý do khi cần và đối tượng bị thay đổi.

Báo cáo tài chính tuân theo loại giao dịch, trạng thái thu và ngày kinh doanh. Cấu hình mới về giờ chốt ngày áp dụng cho kỳ tiếp theo; chứng từ cũ giữ ngày kinh doanh đã ghi.

17. Cấu trúc thư mục dự án đề xuất

Tên dưới đây mô tả cấu trúc cần tạo khi bắt đầu lập trình. Gợi ý dùng TypeScript cho frontend và backend, PostgreSQL cho cơ sở dữ liệu quan hệ và Three.js hoặc công cụ 3D tương đương cho cảnh trang chủ. Có thể thay công nghệ theo yêu cầu môn học. Một ứng dụng backend chia module là đủ cho bản một nhà hàng; phục vụ, bếp và quản trị dùng chung cơ sở dữ liệu và quy tắc nghiệp vụ.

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

Cách dùng cấu trúc. pages/ ghép các màn hình theo vai trò; features/ chứa tương tác được dùng lại như chọn món, làm QR giả lập và in hóa đơn. api/src/modules/ sở hữu các luật nghiệp vụ tương ứng. packages/contracts/ thống nhất nội dung yêu cầu, phản hồi, sự kiện và trạng thái giữa hai phía. packages/ui/ chứa thành phần giao diện dùng chung giữa các khu vực. migrations/ theo dõi thay đổi lược đồ; seeds/ chứa dữ liệu quán minh họa. public/ chứa tài sản giao diện được đóng gói cùng dự án; ảnh/video nhà hàng tải lên khi vận hành cần nơi lưu tệp bền vững và bản ghi quyền truy cập tương ứng.

18. Hợp đồng giao tiếp và phản hồi giữa các màn hình

Sự kiện nghiệp vụ

Nơi ghi nhận

Nơi cần phản ánh

Xác nhận đặt bàn hoặc nhận khách

Dịch vụ đặt chỗ và phiên bàn

Lịch đặt, sơ đồ bàn, màn hình đón khách

Gửi lượt món thành công

Đơn hàng, giữ kho và phiếu bếp

Hàng chờ bếp, chi tiết bàn, số phần khả dụng

Bếp nhận hoặc báo sẵn sàng

Tác vụ bếp và sự kiện của từng phần

Bếp, người phụ trách bàn, quầy ra món

Nhân viên bưng món

Bản ghi phục vụ

Chi tiết bàn, quầy ra món và điều kiện chốt bàn

Kho thay đổi hoặc bếp khóa món

Biến động kho hoặc trạng thái bán

Thực đơn công khai, màn gọi món và bảng theo dõi của bếp

Thu tiền thành công

Thanh toán, hóa đơn và đóng phiên

Thu ngân, sơ đồ bàn, báo cáo và tổng kết ca

Có thể truyền sự kiện bằng WebSocket hoặc SSE kết hợp API đọc/ghi; cần có cách làm mới dữ liệu khi kết nối lại. Màn hình phải hiển thị kết quả do máy chủ xác nhận. Các lỗi thao tác phải cho người dùng biết cách tiếp tục, ví dụ “Chỉ còn 1 phần Shoyu; giảm từ 2 xuống 1 hoặc chọn món khác”. Với biểu mẫu dài, giữ dữ liệu người dùng đã nhập khi gặp lỗi có thể sửa.

19. Trình tự triển khai và sản phẩm mong đợi

Thứ tự

Hạng mục

Kết quả cần thấy khi triển khai

1

Nền tảng thiết kế và dữ liệu

Cấu trúc thư mục, nhận diện quán, bộ thành phần, cấu trúc dữ liệu, quy ước trạng thái, tài khoản và phân quyền.

2

Trải nghiệm dành cho khách

Trang chủ có đầu bếp múa mì và bản nhẹ, thực đơn có ảnh chi tiết, Omakase, đặt bàn, video, địa chỉ và đánh giá.

3

Phục vụ tại bàn

Tạo sơ đồ, thêm nhiều bàn, gắn thiết bị/IP, nhận khách, gọi nhiều lượt, lưu tùy chọn và đơn giá cho từng dòng.

4

Bếp và kho

Nhận FIFO, giao việc, đánh dấu hoàn thành một phần, bưng món, giữ/trừ theo công thức, tạm hết và mở bán có giới hạn.

5

Thu ngân và hóa đơn

Tạm tính, tiền mặt, QR giả lập, xác nhận thanh toán, xuất/in hóa đơn, đóng phiên và trả bàn sau khi dọn.

6

Quản trị và tổng kết

Cấp tài khoản, phân quyền, hồ sơ cá nhân, sáng/tối, báo cáo ngày/tháng, truy chi tiết, xuất CSV và nhật ký.

7

Điểm khác biệt

Bản đồ vị, Omakase theo ghế, đồng hồ chất lượng mì; tiếp theo là mẻ nước dùng, danh sách chờ, gợi ý chuẩn bị ca và tách hóa đơn nếu cần.

Kịch bản xuyên suốt làm chuẩn cho thiết kế: Khách xem video, chọn buổi tối và đặt ba chỗ. Nhân viên xác nhận bàn A03, nhận khách và mở phiên. Hai tô Shoyu được gửi tới bếp, chỉ một tô có thêm trứng. Bếp nhận, hoàn tất từng tô; phục vụ ghi đúng số phần đã bưng. Khách gọi Gyoza ở lượt hai. Quầy tạm tính 238.000 đ, tạo QR mô phỏng và xác nhận theo đúng quyền. Hệ thống lưu một hóa đơn, hiển thị bàn cần dọn và ghi khoản QR vào cột doanh thu mô phỏng của ngày. Admin cuối tháng truy ngược từ báo cáo đến hóa đơn, hai lượt gọi và người đã thu tiền. Đây là cùng một câu chuyện nghiệp vụ trên các màn hình và là căn cứ để nhóm thống nhất thiết kế trước khi bắt đầu lập trình.