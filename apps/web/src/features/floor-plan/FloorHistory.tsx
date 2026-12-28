import { useEffect, useState } from 'react';
import type { FloorData } from '../../services/api/types';
import { labels, tableState } from './FloorMap';
export function FloorHistory({ snapshot }: { snapshot: FloorData }) {
  const [frames, record] = useState<FloorData[]>([]),
    [stamp, seek] = useState(''),
    [play, start] = useState(false);
  useEffect(() => {
    record((prev) => (prev.at(-1)?.asOf === snapshot.asOf ? prev : [...prev.slice(-59), snapshot]));
  }, [snapshot]);
  const i = stamp
    ? Math.max(
        0,
        frames.findIndex((f) => f.asOf === stamp),
      )
    : frames.length - 1;
  const frame = frames[i] ?? snapshot,
    previous = frames[i - 1];
  useEffect(() => {
    if (!play) return;
    const timer = setTimeout(() => {
      const next = frames[i + 1];
      seek(next?.asOf ?? '');
      if (!next) start(false);
    }, 1300);
    return () => clearTimeout(timer);
  }, [play, i, frames]);
  const pass = frame.tables
    .filter(
      (t, i, list) => t.ready_count && list.findIndex((b) => b.session_id === t.session_id) === i,
    )
    .sort((a, b) => a.area_name.localeCompare(b.area_name) || a.y - b.y || a.x - b.x);
  const changed = frame.tables.flatMap((t) => {
    const old = previous?.tables.find((b) => b.id === t.id);
    const from =
      t.session_id &&
      previous?.tables.find(
        (b) =>
          b.session_id === t.session_id &&
          !frame.tables.some((v) => v.id === b.id && v.session_id === t.session_id),
      );
    if (from && old?.session_id !== t.session_id) return [from.code + ' → ' + t.code];
    return old && old.status !== t.status
      ? [t.code + ' · ' + labels[tableState(t, Date.parse(frame.asOf))]]
      : [];
  });
  return (
    <details
      className="ops-panel"
      onToggle={(e) => {
        if (!e.currentTarget.open) start(false);
      }}
    >
      <summary>
        Quầy bếp · {pass.reduce((a, t) => a + (t.ready_count ?? 0), 0)} phần chờ bưng · Xem mật độ
        và diễn biến
      </summary>
      <p>
        {stamp ? 'Phát lại' : 'Gần nhất'} · {new Date(frame.asOf).toLocaleTimeString('vi-VN')} · Lưu
        tối đa 60 lần cập nhật khi mở trang. Sơ đồ thao tác bên dưới luôn theo dữ liệu mới nhất.
      </p>
      <div className="actions">
        <button
          type="button"
          className="button outline"
          disabled={frames.length < 2}
          onClick={() => {
            if (!play && i === frames.length - 1) seek(frames[0]!.asOf);
            start(!play);
          }}
        >
          {play ? 'Dừng' : 'Phát lại'}
        </button>
        <input
          aria-label="Mốc dữ liệu"
          type="range"
          min={0}
          max={Math.max(0, frames.length - 1)}
          value={Math.max(0, i)}
          onChange={(e) => {
            start(false);
            seek(frames[+e.target.value]?.asOf ?? '');
          }}
        />
        <button
          className="text-link"
          onClick={() => {
            start(false);
            seek('');
          }}
        >
          Hiện tại
        </button>
      </div>
      <div className="ops-grid">
        {frame.areas.map((a) => {
          const list = frame.tables.filter((t) => t.area_id === a.id && t.status !== 'inactive'),
            busy = list.filter((t) => t.session_id).length;
          return (
            <div
              key={a.id}
              style={{
                background: 'rgba(211,97,39,' + (0.04 + (0.3 * busy) / (list.length || 1)) + ')',
              }}
            >
              <b>
                {a.name} · {busy}/{list.length} bàn có khách
              </b>
              <p>
                {list
                  .filter((t) => t.session_id)
                  .map((t) => t.code + (t.help_since ? ' 🔔' : ''))
                  .join(' · ')}
              </p>
            </div>
          );
        })}
      </div>
      {pass.length > 0 && (
        <p>
          Gợi ý theo khu và vị trí · Quầy bếp →{' '}
          {pass.map((t) => t.area_name + ' / ' + t.code + ' (' + t.ready_count + ')').join(' → ')}
        </p>
      )}
      <div key={frame.asOf} className="ops-changes">
        {changed.join(' · ')}
      </div>
    </details>
  );
}
