import { useState } from 'react';
import { useResource, useAction } from '../../../services/api/hooks';
import { post, time } from '../../../services/api/client';
import type { MenuData } from '../../../services/api/types';
import { Feedback } from '../../../components/feedback/Feedback';

interface Limit {
  id: string;
  dish_name: string | null;
  option_name: string | null;
  max_portions: number;
  reserved_portions: number;
  consumed_portions: number;
  expires_at: string;
  effective: boolean;
  shift_label: string;
  reason: string;
}
export function SaleStatusPage() {
  const menu = useResource<MenuData>('/menu'),
    limits = useResource<{ limits: Limit[] }>('/menu/availability/sale-limits'),
    a = useAction();
  const [target, setTarget] = useState(''),
    [remaining, setRemaining] = useState(0),
    [expires, setExpires] = useState(''),
    [reason, setReason] = useState('');
  const selectedDish = menu.data?.dishes.find(
    (d) => target === 'dish:' + d.id || d.options.some((o) => target === 'option:' + o.id),
  );
  const selectedOption = selectedDish?.options.find((o) => target === 'option:' + o.id);
  const stockMaximum = selectedOption?.available_portions ?? selectedDish?.stock_portions;
  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">KHẢ NĂNG PHỤC VỤ TRONG CA</p>
        <h1>Trạng thái bán & giới hạn phần</h1>
      </div>
      <Feedback error={menu.error || limits.error || a.error} message={a.message} />
      <section className="card">
        <h2>Tạm ngừng món hoặc topping</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Món / topping</th>
                <th>Theo kho</th>
                <th>Sau giới hạn</th>
                <th>Trạng thái</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {menu.data?.dishes.flatMap((d) => [
                <tr key={d.id}>
                  <td>
                    <strong>{d.name}</strong>
                  </td>
                  <td>{d.stock_portions ?? 0}</td>
                  <td>{d.available_portions ?? 0}</td>
                  <td>
                    {d.manual_lock
                      ? 'Bếp khóa thủ công'
                      : d.available
                        ? 'Có thể bán'
                        : 'Hết / chưa có công thức'}
                  </td>
                  <td>
                    <button
                      className="button outline"
                      disabled={a.busy}
                      onClick={() =>
                        void a.run(async () => {
                          const reason = window.prompt('Lý do thay đổi trạng thái:');
                          if (!reason) return;
                          await post(`/menu/dishes/${d.id}/sale-status`, {
                            locked: !d.manual_lock,
                            reason,
                          });
                          await menu.reload();
                        })
                      }
                    >
                      {d.manual_lock ? 'Mở bán lại' : 'Tạm hết'}
                    </button>
                  </td>
                </tr>,
                ...d.options.map((o) => (
                  <tr key={o.id}>
                    <td>
                      ＋ {o.name}
                      <small>{d.name}</small>
                    </td>
                    <td colSpan={2}>{o.available_portions ?? 0} phần theo cấu hình</td>
                    <td>
                      {o.manual_lock ? 'Bếp khóa topping' : o.active ? 'Có thể chọn' : 'Tạm hết'}
                    </td>
                    <td>
                      <button
                        className="button ghost"
                        disabled={a.busy}
                        onClick={() =>
                          void a.run(async () => {
                            const reason = window.prompt('Lý do thay đổi topping:');
                            if (!reason) return;
                            await post(`/menu/availability/options/${o.id}/sale-status`, {
                              locked: !o.manual_lock,
                              reason,
                              expectedReturnAt: null,
                            });
                            await menu.reload();
                          })
                        }
                      >
                        {o.manual_lock ? 'Mở topping' : 'Tạm hết topping'}
                      </button>
                    </td>
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
      </section>
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          void a.run(async () => {
            await post('/menu/availability/sale-limits', {
              dishId: target.startsWith('dish:') ? target.slice(5) : null,
              optionId: target.startsWith('option:') ? target.slice(7) : null,
              remaining,
              expiresAt: expires + ':00+07:00',
              reason,
            });
            await menu.reload();
            await limits.reload();
          }, 'Đã cập nhật giới hạn. Các phần đã gửi bếp vẫn được giữ nguyên.');
        }}
      >
        <h2>Đặt số phần còn nhận thêm</h2>
        <p className="muted">
          Giới hạn thuộc ca của bạn và hết hiệu lực khi ca kết thúc hoặc đến thời hạn. Số lượng đã
          giữ và đã nấu được lưu riêng.
        </p>
        <div className="form-grid">
          <label>
            Món hoặc topping
            <select required value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Chọn đối tượng</option>
              {menu.data?.dishes.flatMap((d) => [
                <option key={d.id} value={'dish:' + d.id}>
                  {d.name}
                </option>,
                ...d.options.map((o) => (
                  <option key={o.id} value={'option:' + o.id}>
                    {d.name} · {o.name}
                  </option>
                )),
              ])}
            </select>
          </label>
          <label>
            Số phần nhận thêm
            <input
              type="number"
              required
              min={0}
              max={10000}
              value={remaining}
              onChange={(e) => setRemaining(Number(e.target.value))}
            />
          </label>
          <label>
            Hiệu lực đến (giờ Việt Nam)
            <input
              type="datetime-local"
              required
              value={expires}
              onChange={(e) => setExpires(e.target.value)}
            />
          </label>
        </div>
        {stockMaximum !== undefined && (
          <p className="notice">
            Số phần tham khảo hiện tại: {stockMaximum}. Máy chủ kiểm tra lại kho khi lưu giới hạn.
          </p>
        )}
        <label>
          Lý do
          <input
            required
            minLength={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <button className="button" disabled={a.busy}>
          Lưu giới hạn ca
        </button>
      </form>
      <section className="card">
        <h2>Giới hạn đã ghi nhận</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Món / topping</th>
                <th>Ca</th>
                <th>Đã giữ</th>
                <th>Đã nấu</th>
                <th>Còn nhận</th>
                <th>Đến lúc</th>
                <th>Hiệu lực</th>
              </tr>
            </thead>
            <tbody>
              {limits.data?.limits.map((l) => (
                <tr key={l.id}>
                  <td>
                    {l.dish_name ?? l.option_name}
                    <small>{l.reason}</small>
                  </td>
                  <td>{l.shift_label}</td>
                  <td>{l.reserved_portions}</td>
                  <td>{l.consumed_portions}</td>
                  <td>{l.max_portions - l.reserved_portions - l.consumed_portions}</td>
                  <td>{time(l.expires_at)}</td>
                  <td>{l.effective ? 'Đang áp dụng' : 'Lịch sử'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
