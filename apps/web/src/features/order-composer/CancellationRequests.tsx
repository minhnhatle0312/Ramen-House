import { useRef } from 'react';
import { useAction, useResource } from '../../services/api/hooks';
import { post, money, time, ApiError } from '../../services/api/client';
import { Feedback } from '../../components/feedback/Feedback';
import type { SessionData } from '../../services/api/types';

interface Cancellation {
  id: string;
  task_id: string;
  name_snapshot: string;
  portion_index: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  requested_at: string;
  requester_name: string;
  resolver_name: string | null;
  resolution_reason: string | null;
  ingredient_policy: 'release' | 'consumption' | 'waste' | null;
  adjustment_amount: string;
}
export function CancellationRequests({
  sessionId,
  lines,
}: {
  sessionId: string;
  lines: SessionData['lines'];
}) {
  const r = useResource<{ requests: Cancellation[] }>(`/kitchen/cancellations/${sessionId}`);
  const a = useAction();
  const pending = useRef<{ taskId: string; reason: string; key: string } | null>(null);
  async function request(taskId: string) {
    if (!pending.current) {
      const reason = window.prompt('Lý do đề nghị hủy phần món (ít nhất 3 ký tự):')?.trim();
      if (!reason) return;
      if (reason.length < 3) throw new Error('Nhập lý do ít nhất 3 ký tự.');
      pending.current = { taskId, reason, key: crypto.randomUUID() };
    }
    const command = pending.current;
    try {
      await post(
        `/kitchen/${command.taskId}/action`,
        { action: 'request-cancel', reason: command.reason },
        command.key,
      );
    } catch (error) {
      if (error instanceof ApiError && error.status >= 400 && error.status < 500)
        pending.current = null;
      throw error;
    }
    pending.current = null;
    await r.reload();
  }
  return (
    <section className="card">
      <div className="row between">
        <h2>Điều chỉnh món đã gửi</h2>
        <button className="button ghost" onClick={() => void r.reload()}>
          Cập nhật yêu cầu
        </button>
      </div>
      <p>
        Đề nghị hủy từng phần và chờ bếp duyệt. Muốn thay món, thêm món thay thế thành lượt gọi mới
        sau khi thống nhất với khách.
      </p>
      <Feedback error={a.error || r.error} message={a.message} />
      {pending.current && (
        <button
          className="button"
          disabled={a.busy}
          onClick={() => void a.run(() => request(pending.current!.taskId), 'Đã gửi yêu cầu hủy.')}
        >
          Thử lại yêu cầu chưa xác nhận
        </button>
      )}
      {lines.flatMap((line) =>
        line.tasks
          .filter((task) => ['waiting', 'cooking', 'ready'].includes(task.state))
          .map((task) => (
            <div className="row between" key={task.id}>
              <span>
                {line.name_snapshot} · Phần {task.portion_index}
              </span>
              <button
                className="button outline"
                disabled={
                  a.busy ||
                  Boolean(pending.current) ||
                  r.loading ||
                  r.data?.requests.some(
                    (entry) => entry.task_id === task.id && entry.status === 'pending',
                  )
                }
                onClick={() => void a.run(() => request(task.id), 'Đã gửi yêu cầu hủy.')}
              >
                Đề nghị hủy
              </button>
            </div>
          )),
      )}
      {r.data?.requests.map((entry) => (
        <article className="submitted-line" key={entry.id}>
          <strong>
            {entry.name_snapshot} · Phần {entry.portion_index} ·{' '}
            {
              { pending: 'Chờ duyệt', approved: 'Đã duyệt hủy', rejected: 'Đã từ chối' }[
                entry.status
              ]
            }
          </strong>
          <p>
            {entry.requester_name} · {time(entry.requested_at)} · {entry.reason}
          </p>
          {entry.resolver_name && (
            <p>
              {entry.resolver_name}: {entry.resolution_reason}
            </p>
          )}
          {entry.ingredient_policy && (
            <p>
              {
                {
                  release: 'Đã giải phóng nguyên liệu giữ',
                  consumption: 'Giữ ghi nhận tiêu hao chế biến',
                  waste: 'Đã ghi hao hụt sau chế biến',
                }[entry.ingredient_policy]
              }{' '}
              · Giảm tạm tính {money(entry.adjustment_amount)}
            </p>
          )}
        </article>
      ))}
    </section>
  );
}
