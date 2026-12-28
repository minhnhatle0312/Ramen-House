import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../app/providers/auth';
import type { Shift } from '@nhatlee/contracts';
import { useResource, useAction } from '../../../services/api/hooks';
import { post, money, time } from '../../../services/api/client';
import { Feedback } from '../../../components/feedback/Feedback';
import { HandoverPanel } from '../../../features/shift-handover/HandoverPanel';
import { ShiftSummary } from '../../../features/shift-handover/ShiftSummary';
export function ShiftPage() {
  const { user } = useAuth();
  const r = useResource<{ shifts: Shift[] }>('/shifts'),
    a = useAction(),
    key = useRef(crypto.randomUUID());
  const [label, setLabel] = useState('Ca sáng');
  const [amount, setAmount] = useState(0),
    [reason, setReason] = useState('');
  const current = r.data?.shifts.find((s) => s.status === 'open');
  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">BẮT ĐẦU MỘT NGÀY CHỈN CHU</p>
        <h1>Ca làm việc của bạn</h1>
        {user?.permissions.includes('service.write') && (
          <Link className="button outline" to="/phuc-vu">
            Bàn và yêu cầu của khách
          </Link>
        )}
      </div>
      <Feedback error={r.error || a.error} message={a.message} loading={r.loading} />
      <section className="card">
        <span className={'badge ' + (current ? 'green' : '')}>
          {current ? 'Ca đang mở' : 'Chưa mở ca'}
        </span>
        <h2>{current ? 'Kết thúc ca làm việc' : 'Sẵn sàng đón khách'}</h2>
        {current && (
          <p>
            Mở lúc {time(current.opened_at)} · Tiền mặt đầu ca {money(current.opening_cash)}
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void a.run(async () => {
              await post(
                current ? `/shifts/${current.id}/close` : '/shifts/open',
                current ? { countedCash: amount, reason } : { openingCash: amount, label },
                key.current,
              );
              key.current = crypto.randomUUID();
              setAmount(0);
              setReason('');
              await r.reload();
            });
          }}
        >
          <div className="two-columns">
            {!current && (
              <label>
                Tên ca
                <input
                  required
                  list="shift-labels"
                  value={label}
                  onChange={(e) => {
                    setLabel(e.target.value);
                    key.current = crypto.randomUUID();
                  }}
                />
                <datalist id="shift-labels">
                  <option value="Ca sáng" />
                  <option value="Ca chiều" />
                  <option value="Ca tối" />
                </datalist>
              </label>
            )}
            <label>
              {current ? 'Tiền mặt kiểm đếm cuối ca' : 'Tiền mặt đầu ca'}
              <input
                type="number"
                min={0}
                required
                value={amount}
                onChange={(e) => {
                  key.current = crypto.randomUUID();
                  setAmount(Number(e.target.value));
                }}
              />
            </label>
            {current && (
              <label>
                Lý do chênh lệch (nếu có)
                <input
                  value={reason}
                  onChange={(e) => {
                    key.current = crypto.randomUUID();
                    setReason(e.target.value);
                  }}
                />
              </label>
            )}
          </div>
          <button className="button" disabled={a.busy}>
            {current ? 'Xác nhận đóng ca' : 'Mở ca làm việc'}
          </button>
        </form>
      </section>
      {current && <ShiftSummary shiftId={current.id} />}
      <HandoverPanel />
      <section className="card">
        <h2>Lịch sử gần đây</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mở ca</th>
                <th>Đóng ca</th>
                <th>Đầu ca</th>
                <th>Kiểm đếm</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {r.data?.shifts.map((s) => (
                <tr key={s.id}>
                  <td>{time(s.opened_at)}</td>
                  <td>{s.closed_at ? time(s.closed_at) : '—'}</td>
                  <td>{money(s.opening_cash)}</td>
                  <td>{s.counted_cash === null ? '—' : money(s.counted_cash)}</td>
                  <td>{s.status === 'open' ? 'Đang mở' : 'Đã đóng'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
