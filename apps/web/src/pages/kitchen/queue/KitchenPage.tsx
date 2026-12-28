import { Coordination } from './Coordination';
import { Link } from 'react-router-dom';
import {
  grouped,
  late,
  StationConfig,
  Timer,
  History,
  OrderAlert,
  type Board,
} from './StationTools';
import { Fragment, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../../app/providers/auth';
import { useResource, useAction } from '../../../services/api/hooks';
import { ApiError, post, time } from '../../../services/api/client';

import { Feedback } from '../../../components/feedback/Feedback';

const columns = [
  { state: 'waiting', title: 'Chờ nhận' },
  { state: 'cooking', title: 'Đang chế biến' },
  { state: 'ready', title: 'Sẵn sàng bưng' },
];
export function KitchenPage({ service = false }: { service?: boolean }) {
  const r = useResource<Board>('/kitchen'),
    a = useAction(),
    { user } = useAuth();
  const [mine, setMine] = useState(false),
    [filter, setFilter] = useState(''),
    [large, setLarge] = useState(false),
    [clock, setClock] = useState(Date.now());
  const [station, setStation] = useState(''),
    [mode, setMode] = useState('priority'),
    [config, setConfig] = useState(false),
    [history, setHistory] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const stations = r.data?.stations ?? [];
  const activeStation = stations.some((s) => s.enabled && s.code === station) ? station : '';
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
    const offset = r.data ? Date.parse(r.data.now) - Date.now() : 0;
    const update = () => setClock(Date.now() + offset);
    update();
    const timer = window.setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [r.data?.now]);
  async function action(id: string, kind: string, destination = '') {
    if (!pending.current) {
      let reason = '',
        ingredientPolicy = 'waste';
      if (kind === 'route') reason = destination;
      if (kind === 'delay' || kind === 'remake') {
        const text = window
          .prompt(
            kind === 'delay'
              ? 'Vì sao món chậm?'
              : 'Lý do làm lại món? Ghi nhận hao hụt nguyên liệu riêng trong Kho.',
          )
          ?.trim();
        if (!text) return;
        if (text.length < 3 || text.length > 500) throw new Error('Lý do cần từ 3 đến 500 ký tự.');
        reason = text;
      }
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
    <div ref={root} className={large ? 'kds kitchen-large' : 'kds'}>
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
            onClick={() =>
              void a.run(async () => {
                if (document.fullscreenElement) await document.exitFullscreen();
                else if (root.current?.requestFullscreen) await root.current.requestFullscreen();
                else throw new Error('Trình duyệt chưa hỗ trợ toàn màn hình.');
              }, '')
            }
          >
            Bật / tắt toàn màn hình
          </button>
          <button className="button" onClick={() => void r.reload()}>
            Làm mới
          </button>
        </div>
      </div>
      <OrderAlert tasks={r.data?.tasks} service={service} />
      {!service && (
        <div className="actions">
          <button
            className="button outline"
            aria-expanded={history}
            onClick={() => setHistory(!history)}
          >
            Lịch sử chế biến
          </button>
          {user?.permissions.includes('menu.manage') && (
            <button
              className="button outline"
              aria-expanded={config}
              onClick={() => setConfig(!config)}
            >
              Quản lý trạm
            </button>
          )}
          {user?.permissions.includes('kitchen.write') && (
            <Link className="button outline" to="/bep/trang-thai-ban">
              Báo hết món
            </Link>
          )}
          {user?.permissions.includes('inventory.manage') && (
            <Link className="button outline" to="/bep/kho">
              Kho nguyên liệu
            </Link>
          )}
        </div>
      )}
      {!service && r.data && (
        <Coordination board={r.data} clock={clock} choose={setStation} selected={activeStation} />
      )}
      {config && !service && <StationConfig stations={stations} reload={r.reload} />}
      {history && !service && <History stations={stations} />}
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
        <label>
          Trạm bếp
          <select value={activeStation} onChange={(e) => setStation(e.target.value)}>
            <option value="">Tất cả trạm</option>
            {stations
              .filter((s) => s.enabled)
              .map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Hiển thị
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="priority">Quá hạn và chờ lâu trước</option>
            <option value="dish">Gom món giống nhau</option>
            <option value="table">Theo bàn</option>
            <option value="batch">Theo lượt gọi</option>
          </select>
        </label>
        <small className="muted">Tự cập nhật khi có thay đổi. Xem kết nối trong Thông báo.</small>
      </div>
      <div className={service ? '' : 'kitchen-board'}>
        {(service ? [columns[2]!] : columns).map((column) => {
          const tasks =
            r.data?.tasks.filter(
              (t) =>
                t.state === column.state &&
                (!activeStation || t.active_station === activeStation) &&
                (!mine || t.assignee_id === user?.id) &&
                (t.table_code + ' ' + t.name_snapshot).toLowerCase().includes(filter.toLowerCase()),
            ) ?? [];
          return (
            <section className="kitchen-column" key={column.state}>
              <h2>
                {column.title} <span className="badge">{tasks.length}</span>
              </h2>
              {grouped(tasks, mode, clock).map(({ t, heading }) => (
                <Fragment key={t.id}>
                  {heading && <div className="kds-group">{heading}</div>}
                  <article
                    className={'kitchen-ticket ' + t.state + (late(t, clock) ? ' late' : '')}
                  >
                    <div className="row between">
                      <strong>
                        {t.table_code} · Lượt {t.batch_no}
                      </strong>
                      <Timer task={t} clock={clock} />
                    </div>
                    <div className="eyebrow">
                      {stations.find((s) => s.code === t.active_station)?.name} · Phần{' '}
                      {t.portion_index}
                    </div>
                    <h3>{t.name_snapshot}</h3>
                    <p>
                      {t.options_snapshot.length
                        ? t.options_snapshot.map((o) => (
                            <span className="kds-tag" key={o.id}>
                              + {o.name}
                            </span>
                          ))
                        : 'Phần tiêu chuẩn'}{' '}
                      {t.seat_label && `· Ghế ${t.seat_label}`}
                    </p>
                    {t.avoid_ingredients && (
                      <p className="allergy-note">
                        <strong>Khách cần tránh · </strong>
                        {t.avoid_ingredients}
                      </p>
                    )}
                    {t.allergens && (
                      <p>
                        <strong>Dị nguyên · </strong>
                        {t.allergens}
                      </p>
                    )}
                    {t.delay_reason && <p className="allergy-note">Báo chậm · {t.delay_reason}</p>}
                    {t.remake_count > 0 && <p>Làm lại {t.remake_count} lần</p>}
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
                          disabled={
                            a.busy || Boolean(pending.current) || Boolean(t.cancellation_id)
                          }
                          onClick={() =>
                            void a.run(() => action(t.id, 'claim'), 'Đã nhận phần món.')
                          }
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
                          disabled={
                            a.busy || Boolean(pending.current) || Boolean(t.cancellation_id)
                          }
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
                            void a.run(
                              () => action(t.id, 'reject-cancel'),
                              'Đã từ chối yêu cầu hủy.',
                            )
                          }
                        >
                          Từ chối hủy
                        </button>
                      )}
                    </div>
                    {!service &&
                      user?.permissions.includes('kitchen.write') &&
                      !t.cancellation_id &&
                      (!t.assignee_id || t.assignee_id === user.id || user.role === 'admin') && (
                        <details>
                          <summary>Điều phối và báo sự cố</summary>
                          <div className="actions">
                            {t.state !== 'ready' && (
                              <>
                                <label>
                                  Chuyển trạm
                                  <select
                                    value={t.active_station}
                                    disabled={a.busy || !!pending.current}
                                    onChange={(e) => {
                                      const dest = e.target.value;
                                      void a.run(() => action(t.id, 'route', dest), 'Đã đổi trạm.');
                                    }}
                                  >
                                    {stations
                                      .filter((s) => s.enabled)
                                      .map((s) => (
                                        <option key={s.code} value={s.code}>
                                          {s.name}
                                        </option>
                                      ))}
                                  </select>
                                </label>
                                <button
                                  className="button outline"
                                  disabled={a.busy || !!pending.current}
                                  onClick={() => void a.run(() => action(t.id, 'delay'), '')}
                                >
                                  Báo chậm
                                </button>
                              </>
                            )}
                            {t.state !== 'waiting' && (
                              <button
                                className="button outline"
                                disabled={a.busy || !!pending.current}
                                onClick={() => void a.run(() => action(t.id, 'remake'), '')}
                              >
                                Báo làm lại
                              </button>
                            )}
                          </div>
                        </details>
                      )}
                  </article>
                </Fragment>
              ))}
              {!tasks.length && <p className="empty">Chưa có món ở bước này.</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
