# Mô hình dữ liệu logic

Đề xuất PostgreSQL cho một nhà hàng. Đây là thiết kế, chưa phải migration đã thực thi. Tên trường dùng `snake_case`, định danh UUID trừ số thứ tự chứng từ; thời điểm dùng `timestamptz` (UTC), ngày kinh doanh dùng `date` đã xác định theo Việt Nam. Tiền VNĐ dùng số nguyên 64 bit; lượng nguyên liệu dùng `numeric(18,6)`, không dùng số thực nhị phân.

Mặc định bảng có `id`, `created_at`, `updated_at`; dữ liệu cần chống ghi đè có `version`. FK bắt buộc trừ trường được ghi tùy chọn. Chứng từ không xóa dây chuyền; danh mục/tài khoản dùng trạng thái ngừng/khóa. Trường chụp không cập nhật khi danh mục đổi.

## Quan hệ chính

```mermaid
erDiagram
  Area ||--o{ DiningTable : contains
  DiningTable ||--o{ SessionTable : history
  TableSession ||--|{ SessionTable : occupies
  Reservation ||--o{ ReservationTable : holds
  DiningTable ||--o{ ReservationTable : reserved
  Reservation o|--o| TableSession : arrives
  TableSession ||--o{ OrderBatch : submits
  OrderBatch ||--|{ OrderLine : includes
  Dish ||--o{ OrderLine : referenced
  OrderLine ||--o{ OrderLineOption : snapshots
  OrderLine ||--|{ KitchenTask : portions
  OrderBatch ||--|| KitchenTicket : creates
  KitchenTask ||--o{ KitchenEvent : records
  KitchenTask ||--o{ StockHold : reserves
  Ingredient ||--o{ StockHold : held
  Ingredient ||--o{ StockMovement : changes
  RecipeVersion ||--|{ RecipeLine : requires
  Ingredient ||--o{ RecipeLine : used
  OrderLine ||--|{ OrderLineRecipe : freezes
  RecipeVersion ||--o{ OrderLineRecipe : applied
  TableSession ||--o{ PaymentRequest : requests
  PaymentRequest ||--o| Payment : confirms
  TableSession ||--o| Invoice : closes
  Invoice ||--|{ InvoiceLine : snapshots
  Invoice ||--o{ Adjustment : corrected
```

Sơ đồ thể hiện lõi bản đầu. Phiên rỗng/hợp nhất có thể không phát hành hóa đơn. `SessionTable` giữ lịch sử nên có thể không còn liên kết đang hoạt động sau khi đóng.

## Tài khoản, ca và cấu hình

| Bảng | Trường chính ngoài mặc định | Quan hệ/ràng buộc |
|---|---|---|
| User | employee_code, login_name, password_hash, display_name, contact, status, must_change_password | Mã và login duy nhất; không lưu mật khẩu rõ |
| Role, Permission | code, name | Mã duy nhất; ba vai trò mặc định |
| UserRole, RolePermission, UserPermission | user_id/role_id/permission_id, granted_by | Khóa ghép duy nhất; UserPermission là quyền cấp bổ sung, không cho tự cấp |
| UserPreference | user_id, theme, reduced_motion, kitchen_font_scale, sound_settings | user_id duy nhất |
| AuthSession | user_id, token_hash, expires_at, revoked_at | Thu hồi khi khóa; mã phiên lưu băm |
| Shift | code, starts_at, ends_at, status | Ca vận hành; không sửa mốc lịch sử khi đổi mẫu ca |
| ShiftMember | shift_id, user_id, opened_at, closed_at, opening_cash, counted_cash, variance_reason | Một thành viên/ca; tiền mặt theo sổ quỹ được giao |
| ShiftHandover | from_member_id, to_member_id, accepted_at, notes | Liên kết danh sách phiên/tác vụ qua HandoverItem |
| HandoverItem | handover_id, session_id hoặc task_id | Đúng một loại đích |
| CashMovement | shift_member_id, type, amount, payment_id hoặc adjustment_id, reason, approved_by | Không đếm cùng payment hai lần; chỉ tiền thật |
| RestaurantSettingVersion | effective_from, timezone, cutoff_time, reservation_policy, rounding_policy, fee_policy | Phiên bản bất biến sau áp dụng; ngày kinh doanh cũ không tính lại |

## Mặt bằng và đặt chỗ

| Bảng | Trường chính | Quan hệ/ràng buộc |
|---|---|---|
| Area | code, name, sort_order, active | code duy nhất |
| DiningTable | area_id, code, name, capacity, shape, x, y, width, height, rotation, mergeable, bookable, operational_status | code duy nhất toàn quán; capacity > 0; lịch đặt không là trạng thái bàn |
| TableDevice | code, name, network_id, declared_ip, credential_hash, active, last_seen_at | code duy nhất; IP không cấp quyền; cảnh báo trùng IP trong network |
| DeviceAssignment | device_id, table_id, ip_snapshot, started_at, ended_at | Một gán đang hoạt động/thiết bị; giữ lịch sử |
| Reservation | lookup_token_hash, name, contact, guest_count, requested_area_id, start_at, end_at, cleanup_minutes, notes, status, confirmed_by | guest_count > 0; end > start; không đưa mã bí mật vào log |
| ReservationTable | reservation_id, table_id, occupied_range, active | Chỉ giữ khi confirmed; chặn khoảng giao nhau trên cùng bàn cho active |
| TableSession | reservation_id tùy chọn, guest_count, opened_by, responsible_user_id, opened_at, closed_at, status, merged_into_id tùy chọn, version | Một reservation nhận khách tối đa một phiên; guest_count > 0 |
| SessionTable | session_id, table_id, attached_at, detached_at, changed_by, reason | Chỉ một dòng chưa detached cho mỗi table_id |
| SessionMerge | source_session_id, target_session_id, actor_id, reason, merged_at | Source duy nhất; không tự hợp nhất hoặc tạo chu trình |

Đề xuất chống trùng lịch bằng exclusion constraint trên `table_id` và `tstzrange` cho bản ghi active. Khóa tất cả bàn liên quan khi nhận khách/chuyển/ghép; kiểm tra lịch và sức chứa cùng giao dịch. Sức chứa theo quầy ghế ở bản mở rộng sẽ bổ sung Seat và ReservationSeat, không lấy IP làm mã ghế.

## Thực đơn và công thức

| Bảng | Trường chính | Quan hệ/ràng buộc |
|---|---|---|
| Category | code, name, sort_order, visibility, schedule | Phân nhóm và lịch bán |
| Dish | category_id, code, slug, name_vi, name_ja, summary, story, portion, preparation_minutes, flavor, allergens_public, public_recipe, visibility, seasonal_from/to | flavor là cấu trúc thuộc tính đã định nghĩa; không chứa định mức nội bộ |
| DishMedia | dish_id, asset_id, sort_order, is_cover, alt_text, caption | Tối đa một cover/món |
| OptionGroup | dish_id, name, selection_mode, min_select, max_select, required | min ≤ max; single có max = 1 |
| DishOption | group_id, code, name, price_delta, recipe_component_id tùy chọn, active | Lưu ảnh hưởng nguyên liệu qua công thức thành phần |
| PriceHistory | dish_id, amount, valid_from, valid_to, changed_by | Không chồng khoảng hiệu lực; amount ≥ 0 |
| RecipeComponent | dish_id hoặc option_id, kind | Thành phần cơ bản hoặc tùy chọn; đúng một chủ sở hữu |
| RecipeVersion | component_id, version_no, status, effective_from, steps, presentation_asset_id, approved_by | Duy nhất component/version; đã dùng không sửa |
| RecipeLine | recipe_version_id, ingredient_id, quantity_base | quantity > 0; unique phiên bản/nguyên liệu |
| SaleStatus | dish_id hoặc option_id, manual_lock, reason, expected_return_at, changed_by | Khóa thủ công độc lập với hết theo kho |
| SaleLimit | dish_id hoặc option_id, shift_id, max_portions, reserved_portions, consumed_portions | available = max − reserved − consumed; các lượng không âm |

Biến thể thay thế công thức cơ bản phải chọn một phiên bản cơ bản phù hợp, không dùng dòng nguyên liệu âm không kiểm soát. Topping là thành phần bổ sung. Bộ công thức áp dụng được đóng băng trong OrderLineRecipe; OrderLineIngredient lưu tổng định mức đã giải quyết cho một phần để giữ/xuất có thể đối chiếu trực tiếp.

## Kho

| Bảng | Trường chính | Quan hệ/ràng buộc |
|---|---|---|
| Ingredient | code, name, base_unit, warning_threshold, active, supplier_id tùy chọn | base_unit ổn định sau khi có biến động |
| Supplier | name, contact, active | Tùy chọn |
| IngredientUnit | ingredient_id, input_unit, factor_to_base | Hệ số > 0; không đổi biến động cũ |
| StockDocument | type, status, reference, reason, actor_id, approved_by, posted_at | Nhập/kiểm kê/hao hụt; post một lần |
| StockDocumentLine | document_id, ingredient_id, input_qty, conversion_snapshot, base_qty | Ghi lượng gốc và quy đổi |
| InventoryBalance | ingredient_id, on_hand, held, version | ingredient_id duy nhất; 0 ≤ held ≤ on_hand |
| StockHold | task_id, ingredient_id, quantity, state, recipe_version_id | unique task/nguyên liệu; state held/consumed/released |
| StockMovement | ingredient_id, kind, on_hand_delta, held_delta, task_id tùy chọn, document_line_id tùy chọn, source_movement_id tùy chọn, actor_id, occurred_at | Sổ bất biến; mỗi nghiệp vụ nguồn chỉ post một lần |

Giữ: delta tồn 0, delta giữ +q. Nhả: 0, −q. Xuất nấu: −q, −q. Nhập: +q, 0. Hao hụt tồn chưa xuất: −q, 0. Phân loại hao hụt lượng đã xuất có delta 0 và tham chiếu lần xuất, tránh trừ hai lần. Balance là tổng vật hóa được cập nhật cùng sổ; có thể đối chiếu từ sổ. Hạn mức ca dùng cùng nguyên tắc giữ → tiêu thụ hoặc giải phóng.

## Đơn và bếp

| Bảng | Trường chính | Quan hệ/ràng buộc |
|---|---|---|
| OrderDraft, DraftLine | session_id, version; dish_id, quantity, options, seat_label, notes, accepted_price_version | Máy chủ lưu; gửi thành công đánh dấu đã chuyển, không ghi đè chứng từ |
| OrderBatch | session_id, origin_session_id, batch_no, submitted_by, submitted_at, idempotency_id | unique origin_session/batch_no; session_id là phiên hiện quản lý; giữ số lượt và phiên gốc khi hợp nhất |
| OrderLine | batch_id, dish_id, name_snapshot, base_price, option_total, quantity, notes, allergy_notes, seat_label, course_order, origin_table_snapshot | quantity nguyên dương; giá chụp; cấu hình khác tách dòng |
| OrderLineOption | line_id, option_id, name_snapshot, price_delta_snapshot, quantity | Lưu tùy chọn đã chọn, không đọc tên mới khi in |
| OrderLineRecipe | line_id, recipe_version_id, component_kind | Toàn bộ phiên bản cơ bản/topping áp dụng |
| OrderLineIngredient | line_id, ingredient_id, quantity_per_portion | Định mức cuối sau tùy chọn; dương |
| KitchenTicket | batch_id, sequence_no, station_hint, priority_reason, prioritized_by | batch_id duy nhất; sequence duy nhất để FIFO |
| KitchenTask | ticket_id, line_id, portion_index, state, assignee_id, claimed_at, ready_at, served_at, served_by | unique line/portion_index; một dòng có đúng quantity phần |
| KitchenEvent | task_id, from_state, to_state, actor_id, occurred_at, reason | Append-only; kể cả phân công lại |
| OrderChangeRequest | line_id, requested_by, reason, status, approved_by, inventory_resolution, charge_resolution | Phần bị ảnh hưởng liên kết qua ChangeRequestTask |
| ChangeRequestTask | request_id, task_id | Không duyệt lặp cùng phần; kiểm tra trạng thái |

Số phần theo trạng thái lấy từ KitchenTask, không duy trì nhiều bộ đếm độc lập có thể lệch. `served` và `cancelled` là terminal. Hoàn tất phần khác người phụ trách chỉ khi có quyền quản lý và lý do. `quantity` dòng đã gửi không bị sửa; giảm/hủy qua quyết định liên kết.

## Tài chính

| Bảng | Trường chính | Quan hệ/ràng buộc |
|---|---|---|
| BillAdjustment | session_id, type, amount hoặc rate, basis_snapshot, reason, status, approved_by | Giảm/phụ thu trước chốt, lưu cách tính và giá trị cuối |
| PaymentRequest | session_id, session_version, method, amount, status, reference, expires_at, quote_hash | method cash/simulated_qr; reference duy nhất; đơn đổi thì invalidated |
| Payment | request_id, session_id, amount, method, is_simulated, confirmed_by, confirmed_at, business_date, setting_version_id, cash_tendered, change_amount | request duy nhất; bản đầu một thanh toán thành công/phiên; amount khớp yêu cầu |
| Invoice | session_id, payment_id, invoice_number, restaurant_snapshot, table_snapshot, cashier_snapshot, opened_at, issued_at, business_date, subtotal, discount, surcharge, tax, total, currency, is_simulated, calculation_policy_snapshot | unique session/payment/number; currency VND; bất biến |
| InvoiceLine | invoice_id, order_line_id, dish_name, options_snapshot, billed_quantity, base_price, option_price, adjustment_amount, line_total | Sao chụp; không lấy giá hiện tại; tính tiền theo quyết định hủy đã duyệt |
| Adjustment | invoice_id, type, amount, method, is_simulated, reason, approved_by, posted_by, posted_at, business_date, setting_version_id, status | Chứng từ riêng; chỉ posted ảnh hưởng báo cáo; mã chống lặp khi post |
| AdjustmentLine | adjustment_id, invoice_line_id tùy chọn, quantity tùy chọn, amount | Truy về dòng gốc nếu điều chỉnh theo món |

Khóa hóa đơn khi kiểm tra hoàn lũy kế không vượt khoản được phép hoàn. Giao dịch mô phỏng chỉ điều chỉnh trong sổ mô phỏng. Dữ liệu tài chính lưu người/tên lúc phát hành, kể cả khi nhân sự đổi tên hoặc nghỉ. Bản đầu không mô hình hóa chia nhỏ thanh toán; khi mở rộng phải thay ràng buộc một Payment/phiên bằng phân bổ khoản phải thu và quy tắc đóng phiên.

## Nội dung, sự kiện và nhật ký

| Bảng | Trường chính | Ràng buộc |
|---|---|---|
| MediaAsset | storage_key, media_type, alt_text, caption, source, author, license, proof_reference, publication_status | Tệp tải lên lưu bền vững, kiểm tra loại/kích thước, quyền đọc; không coi public folder là kho upload |
| RestaurantContent | kind, draft_content, published_revision_id | Hồ sơ quán/giờ/nghỉ/Omakase/video/món nổi bật |
| ContentRevision | content_id, payload, status, author_id, approved_by, published_at | Phiên bản xuất bản để phục hồi/đối chiếu |
| ReviewInvite | session_id, token_hash, expires_at, used_at | Một lời mời/phiên, dùng một lần |
| Review | invite_id, overall_rating, optional_ratings, body, status, moderated_by, hide_reason | invite duy nhất; sao 1–5; liên kết ảnh qua ReviewMedia |
| ReviewReply, ReviewMedia | review_id, author_id/body hoặc asset_id | Reply công khai bởi tài khoản được cấp quyền |
| KitchenFeedback | author_id, dish_id/ingredient_id/shift_id tùy chọn, body, status, response, handled_by | Giữ lịch sử trạng thái qua FeedbackEvent |
| FeedbackEvent | feedback_id, state, actor_id, note | Append-only |
| Notification | event_id, recipient_id, payload, read_at | unique event/recipient |
| DeviceEventReceipt | device_id, event_id, notified_at | Chống phát âm/thông báo lặp cùng thiết bị |
| AuditLog | actor_id, action, entity_type, entity_id, before_redacted, after_redacted, reason, request_id, occurred_at | Không ghi token/mật khẩu; không cho sửa qua API thông thường |
| IdempotencyRecord | actor_id, operation, key, request_hash, status, result_reference, response_snapshot | unique actor/operation/key; lưu cùng giao dịch nghiệp vụ |
| OutboxEvent | event_id, event_type, aggregate_id, aggregate_version, payload, committed_at, published_at | Ghi cùng transaction; phát lại an toàn theo event_id |

## Ranh giới giao dịch và chỉ mục

| Lệnh | Khóa/kiểm tra cùng giao dịch | Kết quả nguyên tử |
|---|---|---|
| Xác nhận/đổi lịch | Lịch, toàn bộ bàn/khoảng giờ | Giữ đủ chỗ hoặc không thay đổi |
| Mở/chuyển/ghép | Phiên và bàn theo thứ tự ID; lịch kế tiếp | Không có hai phiên chiếm một bàn |
| Gửi bếp | Nháp, phiên, công thức/giá áp dụng, balance/hạn mức theo ID | Lượt + phần + giữ + phiếu + audit/outbox + chống lặp |
| Nhận phần | Task chờ, hold, balance | Một người nhận; xuất đúng một lần |
| Hủy | Phần, hold, quyết định duyệt | Trạng thái + nhả/hao hụt + cách tính tiền |
| Thu tiền | Phiên, yêu cầu, mọi phần/điều chỉnh cần chốt | Payment + Invoice + đóng phiên + chờ dọn + audit/outbox |
| Hoàn/điều chỉnh | Hóa đơn, điều chỉnh trước đó | Không hoàn quá mức, không post lặp |

Mọi lệnh thay đổi đơn phải khóa cùng bản ghi phiên để không vượt qua thanh toán đang chốt. Khóa tài nguyên nhiều dòng theo thứ tự ID để giảm deadlock; retry lỗi tranh chấp với cùng mã chống lặp. Không gọi dịch vụ mạng trong giao dịch kho/tài chính.

Chỉ mục dự kiến: `Reservation(status,start_at)`, `SessionTable(table_id)` partial đang gắn, `OrderBatch(session_id,submitted_at)`, `KitchenTask(state,claimed_at)`, `KitchenTicket(sequence_no)`, `StockMovement(ingredient_id,occurred_at)`, `Invoice(business_date,issued_at)`, `Payment(business_date,method)`, `Adjustment(business_date,status)`, `AuditLog(entity_type,entity_id,occurred_at)`, các FK phục vụ truy vấn. Chỉ mục tìm tên chuẩn hóa tiếng Việt được bổ sung khi chọn cách tìm kiếm.

## Điểm mở rộng

Omakase: Seat, OmakaseSlot, SeatBooking, CoursePlan, SeatCourseProgress. Chất lượng mì: ngưỡng món/phiên bản, thời gian từ `ready_at`. Mẻ nước dùng: BrothBatch và liên kết xuất kho. QR khách: GuestSessionToken chỉ đọc phiên và hết hiệu lực khi đóng. Tách hóa đơn: InvoiceAllocation và PaymentAllocation theo phần, không nhân đôi OrderLine. Các bảng này chưa thuộc schema bản đầu.
