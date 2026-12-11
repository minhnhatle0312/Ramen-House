import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../../app/providers/auth';
import { useResource, useAction } from '../../../services/api/hooks';
import { ApiError, post, time } from '../../../services/api/client';
import type { KitchenTask } from '../../../services/api/types';
import { Feedback } from '../../../components/feedback/Feedback';

const columns = [
  { state: 'waiting', title: 'Chờ nhận' },
  { state: 'cooking', title: 'Đang chế biến' },
  { state: 'ready', title: 'Sẵn sàng bưng' },
];
export function KitchenPage({ service = false }: { service?: boolean }) {
  const r = useResource<{ tasks: KitchenTask[] }>('/kitchen'),
    a = useAction(),
    { user } = useAuth();
  const [mine, setMine] = useState(false),
    [filter, setFilter] = useState(''),
    [large, setLarge] = useState(false),
    [clock, setClock] = useState(Date.now());
  const pending = useRef<{
    id: string;
    key: string;
    body: { action: string; reason: string; ingredientPolicy: string };
  } | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  useEffect(() => {
    if (r.data) setLastUpdated(new Date().toISOString());
  }, [r.data]);
  useEffect(() => {
    const refresh = () => void r.reload();
    window.addEventListener('online', refresh);
    return () => window.removeEventListener('online', refresh);
  }, [r.reload]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setClock(Date.now());
      if (!document.hidden && !a.busy) void r.reload();
    }, 15_000);
    return () => clearInterval(timer);
  }, [r.reload, a.busy]);
  async function action(id: string, kind: string) {
    if (!pending.current) {
      let reason = '',
        ingredientPolicy = 'waste';
      if (kind === 'cancel' || kind === 'reject-cancel') {
        reason =
          window
            .prompt(kind === 'cancel' ? 'Lý do duyệt hủy:' : 'Lý do từ chối yêu cầu hủy:')
            ?.trim() ?? '';
        if (!reason) return;
        if (reason.length < 3) throw new Error('Lý do cần ít nhất 3 ký tự.');
      }
      if (kind === 'cancel' && r.data?.tasks.find((task) => task.id === id)?.state !== 'waiting') {
        const choice = window.prompt(
          'Nguyên liệu đã sử dụng: nhập 1 để ghi hao hụt; nhập 2 để giữ ghi nhận tiêu hao chế biến.',
          '1',
        );
        if (choice === null) return;
        if (!['1', '2'].includes(choice))
          throw new Error('Chọn 1 hoặc 2 cho cách xử lý nguyên liệu.');
        ingredientPolicy = choice === '1' ? 'waste' : 'consumption';
      }
      pending.current = {
        id,
        key: crypto.randomUUID(),
        body: { action: kind, reason, ingredientPolicy },
      };
    }
    const command = pending.current;
    try {
      await post(`/kitchen/${command.id}/action`, command.body, command.key);
    } catch (error) {
      if (error instanceof ApiError && error.status >= 400 && error.status < 500)
        pending.current = null;
      throw error;
    }
    pending.current = null;
    await r.reload();
  }
  return (
    <div className={large ? 'kitchen-large' : ''}>
      <div className="page-heading row between">
        <div>
          <p className="eyebrow">MỖI PHẦN MÓN, ĐÚNG NHỊP PHỤC VỤ</p>
          <h1>{service ? 'Món chờ bưng' : 'Bảng điều phối bếp'}</h1>
        </div>
        <div className="actions">
          <button className="button outline" onClick={() => setLarge(!large)}>
            {large ? 'Cỡ chữ thường' : 'Chữ lớn'}
          </button>
          <button
            className="button outline"
            onClick={() => void document.documentElement.requestFullscreen?.()}
          >
            Toàn màn hình
          </button>
          <button className="button" onClick={() => void r.reload()}>
            Làm mới
          </button>
        </div>
      </div>
      <Feedback error={a.error || r.error} message={a.message} />
      <p role="status">
        {lastUpdated ? `Cập nhật gần nhất: ${time(lastUpdated)}` : 'Chưa nhận dữ liệu từ máy chủ.'}{' '}
        {r.error && 'Dữ liệu đang hiển thị có thể đã cũ.'}
      </p>
      {pending.current && (
        <button
          className="button"
          disabled={a.busy}
          onClick={() =>
            void a.run(
              () => action(pending.current!.id, pending.current!.body.action),
              'Đã nhận xác nhận thao tác.',
            )
          }
        >
          Thử lại thao tác chưa xác nhận
        </button>
      )}
      <div className="filters">
        <label>
          Lọc bàn hoặc món
          <input value={filter} onChange={(e) => setFilter(e.target.value)} />
        </label>
        {!service && (
          <label className="check">
            <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />
            Món tôi phụ trách
          </label>
        )}
        <small className="muted">Tự làm mới mỗi 15 giây khi đang xem.</small>
      </div>
      <div className={service ? '' : 'kitchen-board'}>
        {(service ? [columns[2]!] : columns).map((column) => {
          const tasks =
            r.data?.tasks.filter(
              (t) =>
                t.state === column.state &&
                (!mine || t.assignee_id === user?.id) &&
                (t.table_code + ' ' + t.name_snapshot).toLowerCase().includes(filter.toLowerCase()),
            ) ?? [];
          return (
            <section className="kitchen-column" key={column.state}>
              <h2>
                {column.title} <span className="badge">{tasks.length}</span>
              </h2>
              {tasks.map((t) => (
                <article className={`kitchen-ticket ${t.state}`} key={t.id}>
                  <div className="row between">
                    <strong>
                      {t.table_code} · Lượt {t.batch_no}
                    </strong>
                    <span>
                      {Math.max(
                        0,
                        Math.floor((clock - new Date(t.submitted_at).getTime()) / 60000),
                      )}{' '}
                      phút
                    </span>
                  </div>
                  <h3>{t.name_snapshot}</h3>
                  <p>
                    {t.options_snapshot.map((o) => o.name).join(', ') || 'Phần tiêu chuẩn'}{' '}
                    {t.seat_label && `· Ghế ${t.seat_label}`}
                  </p>
                  {t.notes && <p className="allergy-note">{t.notes}</p>}
                  {t.cancellation_reason && (
                    <p className="allergy-note">Chờ duyệt hủy: {t.cancellation_reason}</p>
                  )}
                  <small>
                    Gửi {time(t.submitted_at)}
                    {t.assignee_name && ` · ${t.assignee_name}`}
                  </small>
                  {t.ready_at && (
                    <p className="muted">
                      Ra quầy{' '}
                      {Math.max(0, Math.floor((clock - new Date(t.ready_at).getTime()) / 60000))}{' '}
                      phút trước
                    </p>
                  )}
                  <div className="actions">
                    {t.state === 'waiting' && user?.permissions.includes('kitchen.write') && (
                      <button
                        className="button"
                        disabled={a.busy || Boolean(pending.current) || Boolean(t.cancellation_id)}
                        onClick={() => void a.run(() => action(t.id, 'claim'), 'Đã nhận phần món.')}
                      >
                        Nhận nấu phần này
                      </button>
                    )}
                    {t.state === 'cooking' &&
                      user?.permissions.includes('kitchen.write') &&
                      (t.assignee_id === user.id || user.role === 'admin') && (
                        <button
                          className="button"
                          disabled={
                            a.busy || Boolean(pending.current) || Boolean(t.cancellation_id)
                          }
                          onClick={() =>
                            void a.run(() => action(t.id, 'ready'), 'Đã báo sẵn sàng.')
                          }
                        >
                          Sẵn sàng bưng
                        </button>
                      )}
                    {t.state === 'ready' && user?.permissions.includes('service.write') && (
                      <button
                        className="button"
                        disabled={a.busy || Boolean(pending.current) || Boolean(t.cancellation_id)}
                        onClick={() =>
                          void a.run(() => action(t.id, 'serve'), 'Đã ghi nhận bưng món.')
                        }
                      >
                        Đã bưng phần này
                      </button>
                    )}
                    {user?.permissions.includes('kitchen.write') && (
                      <button
                        className="button ghost"
                        disabled={a.busy || Boolean(pending.current)}
                        onClick={() =>
                          void a.run(() => action(t.id, 'cancel'), 'Đã xử lý yêu cầu.')
                        }
                      >
                        {t.cancellation_id ? 'Duyệt hủy' : 'Hủy có lý do'}
                      </button>
                    )}
                    {t.cancellation_id && user?.permissions.includes('kitchen.write') && (
                      <button
                        className="button outline"
                        disabled={a.busy || Boolean(pending.current)}
                        onClick={() =>
                          void a.run(() => action(t.id, 'reject-cancel'), 'Đã từ chối yêu cầu hủy.')
                        }
                      >
                        Từ chối hủy
                      </button>
                    )}
                  </div>
                </article>
              ))}
              {!tasks.length && <p className="empty">Chưa có món ở bước này.</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
