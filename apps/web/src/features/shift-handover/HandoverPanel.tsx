import { useRef, useState } from 'react';
import { useAuth } from '../../app/providers/auth';
import { useResource, useAction } from '../../services/api/hooks';
import { post, time } from '../../services/api/client';
import { Feedback } from '../../components/feedback/Feedback';

interface WorkData {
  sessions: { id: string; tables: string; guest_count: number }[];
  tasks: { id: string; name_snapshot: string; session_id: string }[];
  colleagues: { id: string; display_name: string; role_code: string }[];
  handovers: {
    id: string;
    from_user_id: string;
    to_user_id: string;
    from_name: string;
    to_name: string;
    status: string;
    note: string;
    created_at: string;
    resolved_at: string | null;
    response_note: string | null;
    session_ids: string[];
    task_ids: string[];
  }[];
}
const labels: Record<string, string> = {
  pending: 'Chờ người nhận',
  accepted: 'Đã nhận bàn giao',
  rejected: 'Đã từ chối',
  cancelled: 'Đã hủy',
};
export function HandoverPanel() {
  const r = useResource<WorkData>('/shifts/work'),
    a = useAction(),
    { user } = useAuth();
  const [recipient, setRecipient] = useState(''),
    [sessions, setSessions] = useState<string[]>([]),
    [tasks, setTasks] = useState<string[]>([]),
    [note, setNote] = useState('');
  const key = useRef(crypto.randomUUID());
  function changed() {
    key.current = crypto.randomUUID();
  }
  return (
    <section className="card">
      <div className="row between">
        <h2>Bàn giao công việc đang mở</h2>
        <button className="button outline" onClick={() => void r.reload()}>
          Làm mới công việc
        </button>
      </div>
      <p className="muted">
        Người nhận cần có ca đang mở và quyền phù hợp. Trách nhiệm chỉ chuyển khi họ xác nhận.
      </p>
      <Feedback error={r.error || a.error} message={a.message} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void a.run(async () => {
            await post(
              '/shifts/handover',
              { toUserId: recipient, sessionIds: sessions, taskIds: tasks, note },
              key.current,
            );
            changed();
            setSessions([]);
            setTasks([]);
            setNote('');
            await r.reload();
          }, 'Đã gửi yêu cầu, đang chờ người nhận xác nhận.');
        }}
      >
        <div className="two-columns">
          <div>
            <h3>Bàn đang phụ trách</h3>
            {r.data?.sessions.map((s) => (
              <label className="check" key={s.id}>
                <input
                  type="checkbox"
                  checked={sessions.includes(s.id)}
                  onChange={(e) => {
                    setSessions(
                      e.target.checked ? [...sessions, s.id] : sessions.filter((id) => id !== s.id),
                    );
                    changed();
                  }}
                />
                Bàn {s.tables} · {s.guest_count} khách
              </label>
            ))}
            {!r.data?.sessions.length && <p className="muted">Không có bàn cần bàn giao.</p>}
          </div>
          <div>
            <h3>Phần món đang chế biến</h3>
            {r.data?.tasks.map((t) => (
              <label className="check" key={t.id}>
                <input
                  type="checkbox"
                  checked={tasks.includes(t.id)}
                  onChange={(e) => {
                    setTasks(
                      e.target.checked ? [...tasks, t.id] : tasks.filter((id) => id !== t.id),
                    );
                    changed();
                  }}
                />
                {t.name_snapshot}
              </label>
            ))}
            {!r.data?.tasks.length && <p className="muted">Không có phần món đang nấu.</p>}
          </div>
        </div>
        <label>
          Người nhận
          <select
            required
            value={recipient}
            onChange={(e) => {
              setRecipient(e.target.value);
              changed();
            }}
          >
            <option value="">Chọn người nhận đang trong ca</option>
            {r.data?.colleagues.map((c) => (
              <option key={c.id} value={c.id}>
                {c.display_name} · {c.role_code}
              </option>
            ))}
          </select>
        </label>
        <label>
          Nội dung bàn giao
          <textarea
            required
            minLength={3}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              changed();
            }}
            placeholder="Lưu ý về bàn, dị ứng, phần món đang chế biến…"
          />
        </label>
        <button className="button" disabled={a.busy || sessions.length + tasks.length === 0}>
          Gửi yêu cầu bàn giao
        </button>
      </form>
      <h3 className="section-subheading">Yêu cầu gửi / nhận gần đây</h3>
      {r.data?.handovers.map((h) => (
        <article className="submitted-line" key={h.id}>
          <div className="row between">
            <strong>
              {h.from_name} giao cho {h.to_name}
            </strong>
            <span className="badge">{labels[h.status]}</span>
          </div>
          <p>
            {h.session_ids.length} phiên bàn · {h.task_ids.length} phần món
          </p>
          <p>{h.note}</p>
          <small>
            {time(h.created_at)}
            {h.resolved_at && ` · Xử lý ${time(h.resolved_at)}`}
          </small>
          {h.response_note && <p>{h.response_note}</p>}
          {h.status === 'pending' && (
            <div className="actions">
              {(h.to_user_id === user?.id ? ['accept', 'reject'] : ['cancel']).map((kind) => (
                <button
                  key={kind}
                  className={'button ' + (kind === 'accept' ? '' : 'outline')}
                  disabled={a.busy}
                  onClick={() =>
                    void a.run(async () => {
                      const responseNote =
                        kind === 'accept'
                          ? 'Đã tiếp nhận công việc.'
                          : (window.prompt('Ghi chú phản hồi:') ?? '');
                      await post(
                        `/shifts/handover/${h.id}/respond`,
                        { action: kind, note: responseNote },
                        crypto.randomUUID(),
                      );
                      await r.reload();
                    })
                  }
                >
                  {kind === 'accept'
                    ? 'Nhận bàn giao'
                    : kind === 'reject'
                      ? 'Từ chối'
                      : 'Hủy yêu cầu'}
                </button>
              ))}
            </div>
          )}
        </article>
      ))}
    </section>
  );
}
