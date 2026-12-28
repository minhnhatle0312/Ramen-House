import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { shiftList, supportLabels, supportStates, type SupportRequest } from '@nhatlee/contracts';
import { useAuth } from '../../../app/providers/auth';
import { useResource, useAction } from '../../../services/api/hooks';
import { post, time } from '../../../services/api/client';
import { Feedback } from '../../../components/feedback/Feedback';
import './service.css';

type Table = {
  id: string;
  mine: boolean;
  codes: string;
  guest_count: number;
  ready: number;
  pending: number;
  seats: number;
  opened_at: string;
  display_name: string;
};
type RequestItem = SupportRequest & {
  origin: string;
  session_id: string;
  nickname: string | null;
  worker: string | null;
  claimed_by: string | null;
};
type Board = {
  now: string;
  shift: {
    id: string;
    opened_at: string;
    served: number;
    service_checks: Record<string, boolean>;
  } | null;
  tables: Table[];
  requests: RequestItem[];
  notices: { id: string; display_name: string; body: string; created_at: string }[];
};
export function ServicePage() {
  const { user } = useAuth(),
    r = useResource<Board>('/service'),
    a = useAction();
  const [mine, setMine] = useState(false),
    [notice, setNotice] = useState(''),
    [now, tick] = useState(Date.now);
  useEffect(() => {
    const offset = r.data ? Date.parse(r.data.now) - Date.now() : 0;
    const update = () => tick(Date.now() + offset);
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [r.data?.now]);
  const data = r.data;
  if (!data) return <Feedback loading={r.loading} error={r.error} />;
  const { tables, requests, shift } = data;
  const personal = tables.filter((t) => t.mine);
  const queue = requests.filter(
    (q) => !mine || q.claimed_by === user?.id || personal.some((t) => t.id === q.session_id),
  );
  const minutes = (date: string) => Math.max(0, Math.floor((now - Date.parse(date)) / 60000));
  function elapsed(date: string) {
    const seconds = Math.max(0, Math.floor((now - Date.parse(date)) / 1000));
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }
  function run(path: string, body: object, done?: () => void) {
    void a.run(async () => {
      try {
        await post('/service/' + path, body);
        done?.();
      } finally {
        await r.reload();
      }
    }, '');
  }
  const admin = user?.permissions.includes('users.manage');
  const assigned = requests.filter((q) => q.claimed_by === user?.id);
  return (
    <div className="ops">
      <div className="page-heading row between">
        <div>
          <p className="eyebrow">PHỤC VỤ · {user?.displayName}</p>
          <h1>Ca của tôi</h1>
          {shift ? (
            <p>
              Mở ca {time(shift.opened_at)} · {Math.floor(minutes(shift.opened_at) / 60)} giờ{' '}
              {minutes(shift.opened_at) % 60} phút
            </p>
          ) : (
            <p>Mở ca để nhận yêu cầu của khách.</p>
          )}
        </div>
        <Link className="button outline" to="/phuc-vu/ca">
          {shift ? 'Quản lý ca' : 'Mở ca'}
        </Link>
      </div>
      <Feedback error={a.error || r.error} />
      <div className="ops-stats">
        <div>
          Bàn phụ trách<strong>{personal.reduce((n, t) => n + t.seats, 0)}</strong>
        </div>
        <div>
          Khách đã phục vụ trong ca<strong>{shift?.served ?? 0}</strong>
        </div>
        <Link to="/phuc-vu/cho-bung">
          Phần chờ bưng tại bàn tôi<strong>{personal.reduce((n, t) => n + t.ready, 0)}</strong>
        </Link>
        <div>
          Yêu cầu tôi đã nhận<strong>{assigned.length}</strong>
        </div>
      </div>
      {(admin || data.notices.length > 0) && (
        <section className="ops-card">
          <h2>Nhắn nhủ từ quản lý</h2>
          {data.notices.map((n) => (
            <div key={n.id}>
              <strong>{n.body}</strong> · {n.display_name} · {time(n.created_at)}
            </div>
          ))}
          {admin && (
            <form
              className="actions"
              onSubmit={(e) => {
                e.preventDefault();
                run('notice', { body: notice }, () => setNotice(''));
              }}
            >
              <input
                aria-label="Thông báo ca"
                maxLength={400}
                placeholder="Gửi lưu ý cho bộ phận phục vụ trong 24 giờ"
                value={notice}
                onChange={(e) => setNotice(e.target.value)}
              />
              <button className="button outline" disabled={a.busy || !notice.trim()}>
                Gửi thông báo
              </button>
            </form>
          )}
        </section>
      )}
      <div className="row between">
        <h2>Yêu cầu tại bàn · {queue.length}</h2>
        <label className="check">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Bàn
          và việc của tôi
        </label>
      </div>
      {!queue.length && <p className="empty">Không có yêu cầu cần xử lý.</p>}
      <div className="ops-grid">
        {queue.map((q) => {
          const table = tables.find((t) => t.id === q.session_id);
          const bill = ['checkout', 'split'].includes(q.kind);
          const priority = bill || q.kind === 'food' || minutes(q.created_at) >= 5;
          const self = q.claimed_by === user?.id;
          function command(action: string) {
            run(q.id + '/action', { sessionId: q.session_id, action });
          }
          return (
            <article key={q.id} className={'ops-card ' + (priority ? 'ops-priority' : '')}>
              <div className="row between">
                <strong>Bàn {table?.codes ?? q.origin}</strong>
                <span>
                  {priority ? 'Ưu tiên · ' : ''}
                  {elapsed(q.created_at)}
                </span>
              </div>
              <h3>{supportLabels[q.kind]}</h3>
              {q.nickname && <small>{q.nickname}</small>}
              {table?.codes !== q.origin && <small>Gửi từ bàn {q.origin}</small>}
              {q.notes && <p>{q.notes}</p>}
              <div>
                {supportStates[q.status]} {q.worker && ' · ' + q.worker}
              </div>
              <div className="actions">
                {q.status === 'waiting' ? (
                  <button
                    className="button"
                    disabled={a.busy || !shift}
                    onClick={() => command('claim')}
                  >
                    Nhận xử lý
                  </button>
                ) : (
                  <>
                    {self && bill && user?.permissions.includes('payment.collect') && (
                      <Link className="button" to={'/thu-ngan/phien/' + q.session_id}>
                        Tính tiền
                      </Link>
                    )}
                    {self && (
                      <button
                        className="button outline"
                        disabled={a.busy || !shift}
                        onClick={() => command('finish')}
                      >
                        Hoàn tất hỗ trợ
                      </button>
                    )}
                    {(self || admin) && (
                      <button
                        className="button ghost"
                        disabled={a.busy || !shift}
                        onClick={() => command('release')}
                      >
                        Trả về hàng chờ
                      </button>
                    )}
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <h2>{mine ? 'Bàn của tôi' : 'Bàn đang phục vụ'}</h2>
      <div className="ops-grid">
        {(mine ? personal : tables).map((t) => (
          <Link className="ops-card" key={t.id} to={'/phuc-vu/phien/' + t.id}>
            <strong>
              Bàn {t.codes} · {t.guest_count} khách
            </strong>
            <div>
              {t.mine ? 'Bạn phụ trách' : t.display_name} · {minutes(t.opened_at)} phút
            </div>
            <div>
              {t.pending} lượt QR chờ duyệt · {t.ready} phần chờ bưng
            </div>
          </Link>
        ))}
      </div>
      {shift && (
        <div className="ops-grid">
          {['start', 'end'].map((prefix) => (
            <section className="ops-card" key={prefix}>
              <h2>{prefix === 'start' ? 'Việc đầu ca' : 'Việc cuối ca'}</h2>
              {Object.entries(shiftList)
                .filter(([k]) => k.startsWith(prefix))
                .map(([key, label]) => (
                  <label className="check" key={key}>
                    <input
                      type="checkbox"
                      disabled={a.busy}
                      checked={!!shift.service_checks[key]}
                      onChange={(e) =>
                        run('check', { key, value: e.target.checked, shift: shift.id })
                      }
                    />
                    {label}
                  </label>
                ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
