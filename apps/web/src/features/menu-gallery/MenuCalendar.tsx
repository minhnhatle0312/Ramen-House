import { menuHighlights, type MenuEvent, type MenuHighlight } from '@nhatlee/contracts';
import { useResource } from '../../services/api/hooks';
import type { MenuData } from '../../services/api/types';
import { highlightNames } from './explore';

export function MenuCalendar({
  events,
  onChange,
}: {
  events: MenuEvent[];
  onChange: (events: MenuEvent[]) => void;
}) {
  const menu = useResource<MenuData>('/public/menu');
  const dishes = menu.data?.dishes ?? [];
  function patch(index: number, change: Partial<MenuEvent>) {
    onChange(
      events.map((item, n) => {
        if (n !== index) return item;
        const next = { ...item, ...change };
        if (next.kind === 'daily') next.end = next.start;
        return next;
      }),
    );
  }
  return (
    <fieldset className="dining-editor menu-calendar">
      <legend>Lịch giới thiệu món</legend>
      <p className="muted">
        Tính cả ngày kết thúc theo giờ Việt Nam. Hết lịch, món vẫn có trong thực đơn nếu đang hiển
        thị. Hạn mức bán do bếp quản lý.
      </p>
      {menu.error && (
        <p role="alert">
          {menu.error}{' '}
          <button type="button" className="text-link" onClick={() => void menu.reload()}>
            Tải lại
          </button>
        </p>
      )}
      {events.map((item, index) => (
        <fieldset key={index}>
          <legend>Lịch {index + 1}</legend>
          <div className="form-grid">
            <label>
              Món
              <select
                required
                value={item.dishId}
                onChange={(e) => patch(index, { dishId: e.target.value })}
              >
                <option value="">Chọn món công khai</option>
                {item.dishId && !dishes.some((d) => d.id === item.dishId) && (
                  <option value={item.dishId}>
                    {menu.loading ? 'Đang tải…' : 'Món không có trong thực đơn công khai'}
                  </option>
                )}
                {dishes.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Nhóm giới thiệu
              <select
                value={item.kind}
                onChange={(e) => patch(index, { kind: e.target.value as MenuHighlight })}
              >
                {menuHighlights.map((kind) => (
                  <option key={kind} value={kind}>
                    {highlightNames[kind]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {item.kind === 'daily' ? 'Ngày giới thiệu' : 'Từ ngày'}
              <input
                required
                type="date"
                value={item.start}
                onChange={(e) => patch(index, { start: e.target.value })}
              />
            </label>
            {item.kind !== 'daily' && (
              <label>
                Đến hết ngày
                <input
                  required
                  type="date"
                  min={item.start}
                  value={item.end}
                  onChange={(e) => patch(index, { end: e.target.value })}
                />
              </label>
            )}
          </div>
          <label>
            Lời giới thiệu trên thực đơn
            <input
              maxLength={180}
              value={item.note}
              onChange={(e) => patch(index, { note: e.target.value })}
            />
          </label>
          <button
            type="button"
            className="button outline"
            onClick={() => onChange(events.filter((_, n) => n !== index))}
          >
            Xóa lịch {index + 1}
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        className="button outline"
        disabled={events.length >= 100 || !dishes.length}
        onClick={() =>
          onChange([...events, { kind: 'daily', dishId: '', start: '', end: '', note: '' }])
        }
      >
        Thêm lịch giới thiệu món
      </button>
      {menu.data && !dishes.length && <p>Hãy hiển thị món trong mục Thực đơn & công thức trước.</p>}
    </fieldset>
  );
}
