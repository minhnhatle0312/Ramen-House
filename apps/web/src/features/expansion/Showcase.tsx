import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Row } from '../p2/shared';
import { useMotion } from '../../experience/MotionProvider';
import { ramenSummary } from '@nhatlee/contracts';
const Stage = lazy(() => import('./Studio').then((m) => ({ default: m.Stage })));
const colors = ['#963a24', '#254839', '#242844', '#925125'];
const characters = ['猫', '龍', '桜', '月', '火', '海'];
export function Showcase({ data: d }: { data: Row }) {
  const fx = useMotion();
  const key = 'nhatlee.display.' + d.account.referral;
  const [style, choose] = useState(() => {
    try {
      return Number(localStorage.getItem(key)) || 0;
    } catch {
      return 0;
    }
  });
  const [year, setYear] = useState(0),
    [dish, setDish] = useState(''),
    [show, toggle] = useState(false),
    [item, select] = useState('');
  const years: Row[] = d.seasons ?? [],
    gallery: Row[] = d.gallery ?? [];
  const row = years.find((y) => y.year === year) ?? years[0],
    active = gallery.find((g) => g.dish_id === dish) ?? gallery[0];
  const current = years.find((y) => String(y.year) === d.today?.slice(0, 4));
  const days = years.reduce((n, y) => n + y.week_days, 0);
  const unlocked = d.stamps.length >= 3;
  function save(v: number) {
    choose(v);
    try {
      localStorage.setItem(key, String(v));
    } catch {}
  }
  const theme = Math.floor(style / 10) % 4,
    avatar = style % 10;
  const special = theme === 3 && unlocked;
  return (
    <section className="member-shelf" style={{ backgroundColor: colors[theme] }}>
      <div className="row between">
        <h3>私の一杯　/　Góc trưng bày</h3>
        <span className="medal" key={avatar}>
          {characters[avatar]}
        </span>
      </div>
      <details>
        <summary>Tạo dấu đại diện trên thiết bị này</summary>
        <div className="actions">
          {characters.map((c, i) => (
            <button key={c} aria-pressed={avatar === i} onClick={() => save(theme * 10 + i)}>
              {c} · {['Mèo', 'Rồng', 'Hoa', 'Trăng', 'Lửa', 'Biển'][i]}
            </button>
          ))}
        </div>
        <div className="actions">
          {['Son', 'Trà', 'Đêm', 'Gốm vàng'].map((c, i) => (
            <button
              key={c}
              aria-pressed={theme === i}
              disabled={i === 3 && !unlocked}
              onClick={() => save(i * 10 + avatar)}
            >
              {c}
            </button>
          ))}
        </div>
        <p>Ba dấu món mở nền gốm vàng và tô hoa văn.</p>
      </details>
      <div className="ops-grid">
        <div>
          Tuần này · Ghé hai ngày <progress value={days} max={2} />
          {days} ngày {days >= 2 ? '✓' : ''}
        </div>
        <div>
          Quý này · Thử món theo mùa
          <progress value={current?.seasonal ?? 0} max={1} />
          {current?.seasonal ?? 0} món {current?.seasonal ? '✓' : ''}
        </div>
      </div>
      {row ? (
        <>
          <label>
            Nhìn lại năm
            <select value={row.year} onChange={(e) => setYear(+e.target.value)}>
              {years.map((y) => (
                <option key={y.year}>{y.year}</option>
              ))}
            </select>
          </label>
          <p key={row.year} className="ops-changes">
            {row.visits} hóa đơn · {row.variety} loại món · {row.bowls} loại ramen
          </p>
        </>
      ) : (
        <p>Hành trình sẽ hiện khi có hóa đơn đủ điều kiện.</p>
      )}
      {active && (
        <>
          <label>
            Tô gần nhất của từng loại
            <select
              value={active.dish_id}
              onChange={(e) => {
                setDish(e.target.value);
                select('');
              }}
            >
              {gallery.map((g) => (
                <option key={g.dish_id} value={g.dish_id}>
                  {g.name} · {g.day}
                </option>
              ))}
            </select>
          </label>
          <p>
            {active.prefs
              ? ramenSummary(active.prefs)
              : 'Không có tùy chỉnh đã lưu. Hình dùng sợi và gia vị mặc định.'}{' '}
            · {active.toppings.map((t: Row) => t.name).join(', ')}
          </p>
          <p>Mô hình minh họa dùng nước dùng hiện tại và phần thêm trên hóa đơn.</p>
          <div className="actions">
            {!fx.lite && (
              <button onClick={() => toggle(!show)}>{show ? 'Cất tô' : 'Trưng bày 3D'}</button>
            )}
            <Link to={'/tu-tao-ramen?dish=' + active.dish_id}>Tạo tô mới</Link>
          </div>
          {show && !fx.lite && (
            <Suspense fallback="Đang dựng tô…">
              <Stage
                model={{
                  mode: 'bowl',
                  prefs: active.prefs ?? {
                    heat: 0,
                    noodle: 'Sợi nhỏ',
                    garlic: 'Không',
                    onion: 'Không',
                  },
                  toppings: active.toppings.map((t: Row) => t.name),
                  broth: active.broth,
                  color: special ? '#c68832' : colors[theme],
                  pattern: special,
                  tray: true,
                  paused: !fx.background,
                }}
                select={select}
              />
              <p>{item}</p>
            </Suspense>
          )}
        </>
      )}
    </section>
  );
}
