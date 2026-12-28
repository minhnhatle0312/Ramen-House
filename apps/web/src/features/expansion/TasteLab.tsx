import { useState } from 'react';
import type { Dish } from '../../services/api/types';
import { Link } from 'react-router-dom';
import { money } from '../../services/api/client';
import { recall, remember } from '../../experience/TransitionManager';
import { saveTaste } from '../../experience/MealPlan';
import { customizerPath } from '../ramen-customizer/recipes';
import { DishVisual } from '../menu-gallery/DishVisual';
const axes = ['Vị cay', 'Độ đậm', 'Độ béo', 'Hành', 'Tỏi'] as const;
type Profile = { name: string; values: number[] };
const base = { name: 'Tôi', values: [1, 3, 3, 2, 2] };
function Radar({ values }: { values: number[] }) {
  const point = (i: number, n: number) =>
    [
      140 + Math.sin((i * 2 * Math.PI) / 5) * n * 17,
      124 - Math.cos((i * 2 * Math.PI) / 5) * n * 17,
    ] as const;
  return (
    <svg
      className="taste-radar"
      role="img"
      aria-label={axes.map((a, i) => a + ' ' + values[i] + '/5').join(', ')}
      viewBox="0 0 280 250"
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <polygon
          key={n}
          points={axes.map((_, i) => point(i, n).join(',')).join(' ')}
          fill="none"
          stroke="currentColor"
          opacity=".25"
        />
      ))}
      {axes.map((a, i) => {
        const [x, y] = point(i, 6.6);
        return (
          <g key={a}>
            <line x1="140" y1="124" x2={x} y2={y} stroke="currentColor" opacity=".18" />
            <text x={x} y={y + 4} fill="currentColor" fontSize="11" textAnchor="middle">
              {a}
            </text>
          </g>
        );
      })}
      <polygon
        points={values.map((v, i) => point(i, v).join(',')).join(' ')}
        fill="#dc773e6b"
        stroke="#e57242"
        strokeWidth="2"
      />
      {values.map((v, i) => (
        <circle key={i} cx={point(i, v)[0]} cy={point(i, v)[1]} r="4" fill="#db623a" />
      ))}
    </svg>
  );
}
export function TasteLab({ dishes }: { dishes: Dish[] }) {
  const [people, change] = useState(() => recall<Profile[]>('family', [base]));
  const [index, choose] = useState(0),
    [budget, limit] = useState(300000),
    [wait, minutes] = useState(30),
    [mood, setMood] = useState('auto'),
    [mix, blend] = useState(false);
  const [wanted, wish] = useState(() => recall<string[]>('wish', []));
  const [message, say] = useState('');
  const current = people[index] ?? base;
  const values = mix
    ? axes.map((_, i) => people.reduce((sum, p) => sum + p.values[i]!, 0) / people.length)
    : current.values;
  const hour = (new Date().getUTCHours() + 7) % 24;
  const weather = recall<string>('tour.sky', 'auto');
  const context =
    mood === 'auto'
      ? ['snow', 'rain', 'wind'].includes(weather)
        ? 'warm'
        : hour < 11
          ? 'light'
          : hour < 15
            ? 'full'
            : 'warm'
      : mood;
  const heat = context === 'fire' ? 5 : context === 'light' ? 0 : Math.round(values[0]!);
  const rich = context === 'light' ? 1 : context === 'warm' ? 3 : Math.round((values[1]! * 3) / 5);
  const cap = Math.floor(budget / (mix ? people.length : 1));
  function score(d: Dish) {
    return (
      Math.abs((d.spicy * 5) / 3 - heat) +
      Math.abs(d.richness - rich) +
      (context === 'full' && d.broth ? 0 : context === 'full' ? 2 : 0)
    );
  }
  const choices = dishes
    .filter(
      (d) =>
        d.available &&
        Number(d.price) <= cap &&
        (!wait || (!!d.preparation_minutes && d.preparation_minutes <= wait)),
    )
    .sort((a, b) => score(a) - score(b));
  function update(rows: Profile[]) {
    change(rows);
    remember('family', rows);
    say('');
  }
  return (
    <details className="taste-lab">
      <summary>Khẩu vị gia đình và ngân sách</summary>
      <p>
        Hồ sơ và danh sách muốn thử chỉ lưu trong tab này. Thời gian là ước tính chế biến trên thực
        đơn.
      </p>
      <div className="two-columns">
        <div>
          <div className="desk-row">
            {people.map((p, i) => (
              <button key={i} aria-pressed={index === i} onClick={() => choose(i)}>
                {p.name || 'Bạn ' + (i + 1)}
              </button>
            ))}
            <button
              disabled={people.length >= 10}
              onClick={() => {
                choose(people.length);
                update([...people, { ...base, name: 'Bạn ' + (people.length + 1) }]);
              }}
            >
              + Thêm người
            </button>
          </div>
          <label>
            Biệt danh
            <input
              maxLength={24}
              value={current.name}
              onChange={(e) =>
                update(people.map((p, i) => (index === i ? { ...p, name: e.target.value } : p)))
              }
            />
          </label>
          {axes.map((axis, j) => (
            <label key={axis}>
              {axis} · {current.values[j]}/5
              <input
                type="range"
                min="0"
                max="5"
                value={current.values[j]}
                onChange={(e) =>
                  update(
                    people.map((p, i) =>
                      i === index
                        ? { ...p, values: p.values.map((v, k) => (k === j ? +e.target.value : v)) }
                        : p,
                    ),
                  )
                }
              />
            </label>
          ))}
          {people.length > 1 && (
            <button
              onClick={() => {
                choose(0);
                update(people.filter((_, i) => index !== i));
              }}
            >
              Xóa hồ sơ này
            </button>
          )}
        </div>
        <div>
          <Radar values={values} />
          <label className="check">
            <input type="checkbox" checked={mix} onChange={(e) => blend(e.target.checked)} />
            Gộp khẩu vị {people.length} người
          </label>
          <label>
            Hôm nay bạn muốn
            <select value={mood} onChange={(e) => setMood(e.target.value)}>
              <option value="auto">Theo giờ và thời tiết đã chọn trong phòng 3D</option>
              <option value="taste">Đúng hồ sơ</option>
              <option value="light">Nhẹ bụng</option>
              <option value="fire">Thử thách cay</option>
              <option value="warm">Ấm bụng</option>
              <option value="full">Ăn no</option>
            </select>
          </label>
          <label>
            Ngân sách {mix ? 'cả nhóm' : 'một người'} (đ)
            <input
              type="number"
              min={0}
              value={budget}
              onChange={(e) => limit(Math.max(0, +e.target.value))}
            />
          </label>
          <label>
            Thời gian tối đa · {wait ? wait + ' phút' : 'Không giới hạn'}
            <input
              type="range"
              min="0"
              max="60"
              step="5"
              value={wait}
              onChange={(e) => minutes(+e.target.value)}
            />
          </label>
          <button
            onClick={() => {
              saveTaste({ heat, rich, budget: cap, want: '', avoid: '' });
              remember('seasoning', values);
              say('Đã áp dụng cho trang chủ, thực đơn và tô mới trong tab này.');
            }}
          >
            Dùng khẩu vị này
          </button>
          <p role="status">{message}</p>
        </div>
      </div>
      <h3>Gợi ý trong {money(cap)} mỗi người</h3>
      {!choices.length && <p>Chưa có món phù hợp thời gian và giá.</p>}
      <div className="p3-food">
        {choices.slice(0, 3).map((d) => (
          <article key={d.id}>
            <DishVisual dish={d} />
            <Link to={d.broth ? customizerPath(d.id, []) : '/thuc-don/' + d.slug}>
              {d.name} · {money(d.price)}
            </Link>
            <button
              aria-pressed={wanted.includes(d.id)}
              onClick={() => {
                const next = wanted.includes(d.id)
                  ? wanted.filter((id) => id !== d.id)
                  : [...wanted, d.id];
                wish(next);
                remember('wish', next);
              }}
            >
              {wanted.includes(d.id) ? 'Bỏ khỏi danh sách' : 'Muốn thử'}
            </button>
          </article>
        ))}
      </div>
      {wanted.length > 0 && (
        <p>
          Muốn thử ·{' '}
          {dishes
            .filter((d) => wanted.includes(d.id))
            .map((d) => d.name)
            .join(' · ')}
        </p>
      )}
    </details>
  );
}
