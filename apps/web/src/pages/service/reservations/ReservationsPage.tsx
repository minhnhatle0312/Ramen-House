import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useResource, useAction } from '../../../services/api/hooks';
import { post, time } from '../../../services/api/client';
import type { FloorData } from '../../../services/api/types';
import { Feedback } from '../../../components/feedback/Feedback';
interface Reservation {
  id: string;
  customer_name: string;
  contact: string;
  guest_count: number;
  start_at: string;
  status: string;
  version: number;
  notes: string;
  tables: { id: string; code: string }[];
}
const labels: Record<string, string> = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  arrived: 'Đã nhận khách',
  cancelled: 'Đã hủy',
  no_show: 'Khách vắng',
};
export function ReservationsPage() {
  const r = useResource<{ reservations: Reservation[] }>('/reservations'),
    floor = useResource<FloorData>('/floor'),
    a = useAction(),
    navigate = useNavigate();
  const [filter, setFilter] = useState(''),
    [selected, setSelected] = useState<Reservation | null>(null),
    [tableIds, setTableIds] = useState<string[]>([]),
    [reason, setReason] = useState('');
  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">LỜI HẸN CỦA KHÁCH</p>
        <h1>Lịch đặt bàn</h1>
      </div>
      <Feedback error={r.error || floor.error || a.error} message={a.message} />
      <div className="filters">
        <label>
          Trạng thái
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Tất cả</option>
            {Object.entries(labels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <button className="button outline" onClick={() => void r.reload()}>
          Làm mới
        </button>
      </div>
      <div className="table-wrap card">
        <table>
          <thead>
            <tr>
              <th>Giờ đến</th>
              <th>Khách</th>
              <th>Liên hệ</th>
              <th>Bàn</th>
              <th>Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {r.data?.reservations
              .filter((v) => !filter || v.status === filter)
              .map((v) => (
                <tr key={v.id}>
                  <td>{time(v.start_at)}</td>
                  <td>
                    {v.customer_name}
                    <small>{v.guest_count} khách</small>
                  </td>
                  <td>{v.contact}</td>
                  <td>{v.tables.map((t) => t.code).join(', ') || 'Chưa xếp'}</td>
                  <td>{labels[v.status]}</td>
                  <td>
                    <button
                      className="button small-button"
                      onClick={() => {
                        setSelected(v);
                        setTableIds(v.tables.map((t) => t.id));
                      }}
                    >
                      Xử lý
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {selected && (
        <section className="card">
          <div className="row between">
            <h2>
              {selected.customer_name} · {selected.guest_count} khách
            </h2>
            <button className="button ghost" onClick={() => setSelected(null)}>
              Đóng
            </button>
          </div>
          <p>{selected.notes || 'Không có yêu cầu đặc biệt.'}</p>
          <div className="pills">
            {floor.data?.tables
              .filter((t) => t.bookable && t.status !== 'inactive')
              .map((t) => (
                <label className="check" key={t.id}>
                  <input
                    type="checkbox"
                    checked={tableIds.includes(t.id)}
                    onChange={(e) =>
                      setTableIds(
                        e.target.checked
                          ? [...tableIds, t.id]
                          : tableIds.filter((id) => id !== t.id),
                      )
                    }
                  />
                  {t.code} ({t.capacity})
                </label>
              ))}
          </div>
          <label>
            Lý do hủy / khách vắng
            <input value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <div className="actions">
            {['pending', 'confirmed'].includes(selected.status) && (
              <>
                <button
                  className="button"
                  disabled={a.busy || !tableIds.length}
                  onClick={() =>
                    void a.run(async () => {
                      await post(`/reservations/${selected.id}/confirm`, {
                        tableIds,
                        expectedVersion: selected.version,
                      });
                      setSelected(null);
                      await r.reload();
                    })
                  }
                >
                  Xác nhận giữ chỗ
                </button>
                {selected.status === 'confirmed' && (
                  <button
                    className="button outline"
                    disabled={a.busy}
                    onClick={() =>
                      void a.run(async () => {
                        const result = await post<{ id: string }>(
                          '/sessions',
                          {
                            tableIds,
                            guestCount: selected.guest_count,
                            reservationId: selected.id,
                            notes: selected.notes,
                          },
                          crypto.randomUUID(),
                        );
                        navigate('/phuc-vu/phien/' + result.id);
                      }, '')
                    }
                  >
                    Khách đã đến
                  </button>
                )}
                <button
                  className="button ghost"
                  disabled={a.busy}
                  onClick={() =>
                    void a.run(async () => {
                      await post(`/reservations/${selected.id}/status`, {
                        status: 'cancelled',
                        reason,
                      });
                      setSelected(null);
                      await r.reload();
                    })
                  }
                >
                  Hủy lịch
                </button>
                <button
                  className="button ghost"
                  disabled={a.busy}
                  onClick={() =>
                    void a.run(async () => {
                      await post(`/reservations/${selected.id}/status`, {
                        status: 'no_show',
                        reason,
                      });
                      setSelected(null);
                      await r.reload();
                    })
                  }
                >
                  Khách vắng
                </button>
              </>
            )}
          </div>
        </section>
      )}
    </>
  );
}
