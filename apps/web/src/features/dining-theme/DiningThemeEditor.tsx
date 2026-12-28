import { CalendarDays, Flower2, Flame, Leaf, Moon, Monitor, Plus, Snowflake, Sun, Landmark, Trash2 } from 'lucide-react';
import { diningThemes, type DiningAppearance, type DiningTheme } from '@nhatlee/contracts';
import { useDiningTheme } from './useDiningTheme';

const themes = {
  system: ['Theo thiết bị', Monitor],
  light: ['Kyoto Morning', Sun],
  dark: ['Midnight Tokyo', Moon],
  sakura: ['Sakura', Flower2],
  matsuri: ['Summer Matsuri', Flame],
  autumn: ['Autumn Kyoto', Leaf],
  winter: ['Winter Hokkaido', Snowflake],
  classic: ['Classic Japan', Landmark],
} as const;

export function DiningThemeEditor({
  value = { theme: 'system', events: [] }, onChange,
}: {
  value?: DiningAppearance;
  onChange: (value: DiningAppearance) => void;
}) {
  const current = useDiningTheme(value);
  const { events } = value;
  function update(index: number, patch: Partial<DiningAppearance['events'][number]>) {
    onChange({ ...value, events: events.map((event, i) => i === index ? { ...event, ...patch } : event) });
  }
  return (
    <fieldset className="dining-editor">
      <legend>Giao diện trang khách</legend>
      <p className="muted">Chọn giao diện mặc định khi không có sự kiện.</p>
      <div className="dining-options">
        {diningThemes.map((key) => {
          const [label, Icon] = themes[key];
          return (
            <button key={key} type="button" data-dining-theme={key}
              aria-pressed={key === value.theme}
              onClick={() => onChange({ ...value, theme: key })}>
              <Icon size={20} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>
      <div className="row between">
        <h3><CalendarDays size={18} aria-hidden="true" /> Lịch sự kiện</h3>
        <button type="button" className="button outline" disabled={events.length >= 24}
          onClick={() => onChange({ ...value, events: [...events, { theme: 'sakura', start: '', end: '' }] })}>
          <Plus size={16} aria-hidden="true" /> Thêm lịch
        </button>
      </div>
      <p className="muted">Tính cả ngày kết thúc theo giờ Việt Nam. Các lịch không được trùng ngày.</p>
      {events.map((event, i) => (
        <div className="dining-event" key={i}>
          <label>Giao diện
            <select value={event.theme} onChange={(e) => update(i, { theme: e.target.value as DiningTheme })}>
              {diningThemes.map((key) => <option key={key} value={key}>{themes[key][0]}</option>)}
            </select>
          </label>
          <label>Từ ngày
            <input type="date" required value={event.start} onChange={(e) => update(i, { start: e.target.value })} />
          </label>
          <label>Đến hết ngày
            <input type="date" required min={event.start} value={event.end} onChange={(e) => update(i, { end: e.target.value })} />
          </label>
          <button type="button" className="button outline" aria-label={`Xóa lịch ${i + 1}`}
            onClick={() => onChange({ ...value, events: events.filter((_, index) => index !== i) })}>
            <Trash2 size={17} aria-hidden="true" />
          </button>
        </div>
      ))}
      <div className="dining-sample" data-dining-theme={current} aria-live="polite">
        <span lang="ja">お品書き</span>
        <strong>NhatLee Ramen House</strong>
        <small>Hôm nay theo bản nháp · {themes[current][0]}</small>
      </div>
    </fieldset>
  );
}
