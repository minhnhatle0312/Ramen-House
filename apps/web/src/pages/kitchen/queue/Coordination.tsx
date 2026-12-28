import { age, late, type Board } from './StationTools';
export function Coordination({
  board,
  clock,
  choose,
  selected,
}: {
  board: Board;
  clock: number;
  choose: (s: string) => void;
  selected: string;
}) {
  const active = board.tasks.filter((t) =>
    ['waiting', 'cooking', 'ready', 'delayed', 'remaking'].includes(t.state),
  );
  const queue = active.filter((t) => t.state !== 'ready');
  const groups = Array.from(new Set(active.map((t) => t.batch_id)))
    .map((id) => active.filter((t) => t.batch_id === id))
    .filter((g) => g.length > 1);
  const next = queue
    .filter((t) => t.state === 'waiting' && (!selected || selected === t.active_station))
    .sort((a, b) => (a.target_minutes - b.target_minutes) * 60 - age(a, clock) + age(b, clock))[0];
  return (
    <div className="ops-panel">
      <div className="ops-grid">
        {board.stations
          .filter((s) => s.enabled)
          .map((s) => {
            const jobs = queue.filter((t) => t.active_station === s.code);
            return (
              <button
                type="button"
                key={s.code}
                aria-pressed={selected === s.code}
                onClick={() => choose(selected === s.code ? '' : s.code)}
              >
                <b>
                  {s.name} · {jobs.length} phần
                </b>
                <progress max={queue.length || 1} value={jobs.length} />
                {jobs.filter((t) => late(t, clock)).length} quá hạn
              </button>
            );
          })}
      </div>
      {!!board.low?.length && (
        <details>
          <summary>⚠ {board.low.length} nguyên liệu chạm ngưỡng</summary>
          <p>
            {board.low
              .map((i) => i.name + ' · ' + i.remaining.toLocaleString('vi-VN') + ' ' + i.unit)
              .join(' / ')}
          </p>
        </details>
      )}
      {next && (
        <p>
          Ưu tiên theo thời gian còn lại đến hạn ·{' '}
          <strong>
            {next.table_code} / {next.name_snapshot}
          </strong>{' '}
          · {Math.floor(age(next, clock) / 60)} phút chờ
        </p>
      )}
      {!!groups.length && (
        <details>
          <summary>Phối hợp ra món · {groups.length} lượt nhiều phần</summary>
          {groups.map((g) => (
            <p key={g[0]!.batch_id}>
              <strong>
                {g[0]!.table_code} · Lượt {g[0]!.batch_no}
              </strong>{' '}
              · {g.filter((t) => t.state === 'ready').length}/{g.length} phần sẵn sàng ·{' '}
              {g.map((t) => t.name_snapshot).join(' + ')}
            </p>
          ))}
        </details>
      )}
    </div>
  );
}
