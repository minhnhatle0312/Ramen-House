import { useState, useEffect, useRef } from 'react';
import { useAction, useResource } from '../../../services/api/hooks';
import { post, time } from '../../../services/api/client';
import type { KitchenTask } from '../../../services/api/types';
import { Feedback } from '../../../components/feedback/Feedback';
import './stations.css';

export type Station = { code: string; name: string; enabled: boolean };
export type Board = {
  low?: { name: string; unit: string; remaining: number }[];
  stations: Station[];
  tasks: KitchenTask[];
  now: string;
};
export function age(t: KitchenTask, clock: number) {
  return Math.max(0, Math.floor((clock - Date.parse(t.ready_at ?? t.submitted_at)) / 1000));
}
export function late(t: KitchenTask, clock: number) {
  return age(t, clock) >= (t.state === 'ready' ? 5 : t.target_minutes) * 60;
}
export function Timer({ task, clock }: { task: KitchenTask; clock: number }) {
  const seconds = age(task, clock);
  return (
    <span className="kds-time">
      <progress
        aria-label="Thời gian chờ"
        className={
          late(task, clock)
            ? 'over'
            : seconds >= (task.state === 'ready' ? 5 : task.target_minutes) * 45
              ? 'near'
              : ''
        }
        max={(task.state === 'ready' ? 5 : task.target_minutes) * 60}
        value={seconds}
      />
      {late(task, clock) ? 'Quá hạn · ' : task.state === 'ready' ? 'Chờ bưng · ' : ''}
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')} /{' '}
      {task.state === 'ready' ? 5 : task.target_minutes} phút
    </span>
  );
}
export function grouped(tasks: KitchenTask[], mode: string, clock: number) {
  const key = (t: KitchenTask) =>
    mode === 'table'
      ? t.table_code
      : mode === 'batch'
        ? t.batch_id
        : mode === 'dish'
          ? JSON.stringify([
              t.name_snapshot,
              t.options_snapshot.map((o) => o.name).sort(),
              t.notes,
              t.avoid_ingredients,
              t.allergens,
            ])
          : '';
  const groups = new Map<string, KitchenTask[]>();
  tasks.sort(
    (a, b) => Number(late(b, clock)) - Number(late(a, clock)) || age(b, clock) - age(a, clock),
  );
  for (const t of tasks) {
    const k = key(t);
    const list = groups.get(k) ?? [];
    list.push(t);
    groups.set(k, list);
  }
  return Array.from(groups.values()).flatMap((list) =>
    list.map((t, i) => ({
      t,
      heading:
        mode === 'priority' || i !== 0
          ? ''
          : (mode === 'dish'
              ? t.name_snapshot
              : mode === 'table'
                ? 'Bàn ' + t.table_code
                : t.table_code + ' · Lượt ' + t.batch_no) +
            ' · ' +
            list.length +
            ' phần',
    })),
  );
}

export function StationConfig({
  stations,
  reload,
}: {
  stations: Station[];
  reload: () => Promise<void>;
}) {
  const r = useResource<{ dishes: { id: string; name: string; station: string }[] }>(
    '/kitchen/routing',
  );
  const a = useAction();
  function save(body: object) {
    void a.run(async () => {
      await post('/kitchen/routing', body);
      await Promise.all([r.reload(), reload()]);
    }, 'Đã cập nhật phân trạm.');
  }
  return (
    <section className="kds-panel">
      <h2>Phân trạm</h2>
      <p>
        Món ở trạm tắt được đưa về Hoàn thiện. Thay đổi trạm mặc định áp dụng từ lượt gọi tiếp theo.
      </p>
      <div className="actions">
        {stations.map((s) => (
          <label key={s.code} className="check">
            <input
              type="checkbox"
              checked={s.enabled}
              disabled={s.code === 'final' || a.busy}
              onChange={(e) => save({ mode: 'enable', station: s.code, enabled: e.target.checked })}
            />
            {s.name}
          </label>
        ))}
      </div>
      <Feedback error={a.error || r.error} message={a.message} />
      <div className="kds-routing">
        {r.data?.dishes.map((d) => (
          <label key={d.id}>
            {d.name}
            <select
              disabled={a.busy}
              value={d.station}
              onChange={(e) => save({ mode: 'assign', dishId: d.id, station: e.target.value })}
            >
              {stations.map((s) => (
                <option key={s.code} value={s.code} disabled={!s.enabled}>
                  {s.name}
                  {s.enabled ? '' : ' (đang tắt)'}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </section>
  );
}
const names: Record<string, string> = {
  claim: 'Nhận nấu',
  ready: 'Sẵn sàng',
  serve: 'Đã bưng',
  cancel: 'Hủy',
  'request-cancel': 'Yêu cầu hủy',
  'reject-cancel': 'Từ chối hủy',
  remake: 'Làm lại',
  delay: 'Báo chậm',
  route: 'Đổi trạm',
};
type Entry = {
  id: string;
  action: string;
  display_name: string;
  name_snapshot: string;
  reason: string;
  created_at: string;
  table_snapshot: string;
  batch_no: number;
  portion_index: number;
};
export function History({ stations }: { stations: Station[] }) {
  const r = useResource<{ events: Entry[] }>('/kitchen/history');
  const [issues, setIssues] = useState(false);
  return (
    <section className="kds-panel">
      <h2>Lịch sử chế biến</h2>
      <label className="check">
        <input type="checkbox" checked={issues} onChange={(e) => setIssues(e.target.checked)} /> Chỉ
        xem chậm và làm lại trong 100 thao tác gần nhất
      </label>
      <Feedback error={r.error} loading={r.loading} />
      <div className="kds-history">
        {r.data?.events
          .filter((e) => !issues || ['delay', 'remake'].includes(e.action))
          .map((e) => (
            <div key={e.id}>
              <strong>
                {e.table_snapshot} · Lượt {e.batch_no} · {e.name_snapshot} #{e.portion_index}
              </strong>
              <div>
                {names[e.action] ?? e.action} · {e.display_name} · {time(e.created_at)}
              </div>
              {e.action === 'route' ? stations.find((s) => s.code === e.reason)?.name : e.reason}
            </div>
          ))}
      </div>
    </section>
  );
}
export function OrderAlert({
  tasks,
  service,
}: {
  tasks: KitchenTask[] | undefined;
  service: boolean;
}) {
  const previous = useRef<Set<string> | null>(null);
  const sound = useRef<HTMLAudioElement | null>(null);
  const [message, notify] = useState(''),
    [enabled, setEnabled] = useState(false);
  const [problem, setProblem] = useState('');
  function play() {
    const audio = sound.current;
    if (!audio) return;
    audio.currentTime = 0;
    void audio.play().catch(() => {
      setProblem('Không phát được âm báo. Hãy chọn tệp âm thanh khác.');
      setEnabled(false);
    });
  }
  useEffect(
    () => () => {
      if (sound.current) {
        sound.current.pause();
        URL.revokeObjectURL(sound.current.src);
      }
    },
    [],
  );
  useEffect(() => {
    if (!tasks) return;
    const active = tasks.filter((t) => t.state === (service ? 'ready' : 'waiting'));
    const fresh = active.filter((t) => !previous.current?.has(t.id));
    if (previous.current && fresh.length) {
      notify(
        fresh.length +
          (service ? ' phần đã sẵn sàng' : ' phần mới') +
          ' · Bàn ' +
          [...new Set(fresh.map((t) => t.table_code))].join(', '),
      );
      if (enabled) play();
    }
    previous.current = new Set(active.map((t) => t.id));
  }, [tasks, enabled, service]);
  return (
    <>
      <div className="actions">
        <label className="button outline">
          Chọn âm báo
          <input
            hidden
            type="file"
            accept="audio/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (sound.current) {
                sound.current.pause();
                URL.revokeObjectURL(sound.current.src);
              }
              sound.current = new Audio(URL.createObjectURL(file));
              setProblem('');
              setEnabled(true);
              play();
            }}
          />
        </label>
        {sound.current && (
          <button
            className="button outline"
            onClick={() => {
              if (!enabled) play();
              setEnabled(!enabled);
            }}
          >
            {enabled ? 'Tắt âm báo' : 'Bật âm báo'}
          </button>
        )}
        {problem && <span role="alert">{problem}</span>}
      </div>
      {message && (
        <div role="status" className="kds-alert">
          {message}{' '}
          <button className="button outline" onClick={() => notify('')}>
            Đã xem
          </button>
        </div>
      )}
    </>
  );
}
