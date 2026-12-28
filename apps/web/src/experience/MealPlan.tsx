import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ramenRecipe, ramenSummary, type RamenRecipe, type RamenQuote } from '@nhatlee/contracts';
import type { Dish, DraftLine } from '../services/api/types';
import { money, post } from '../services/api/client';
import { recipeLink } from '../features/ramen-customizer/recipes';
import { recall, remember } from './TransitionManager';

const key = 'nhatlee.visit.planned';
type Meal = {
  recipe: RamenRecipe;
  quantity: number;
  name: string;
  options: string[];
  unit: number;
};
export function meal(): Meal | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (
      !value ||
      !ramenRecipe.safeParse(value.recipe).success ||
      !Number.isInteger(value.quantity) ||
      value.quantity < 1 ||
      value.quantity > 30 ||
      typeof value.name !== 'string' ||
      !Array.isArray(value.options) ||
      !Number.isFinite(value.unit)
    )
      return null;
    return value;
  } catch {
    return null;
  }
}
export function clearMeal() {
  try {
    localStorage.removeItem(key);
  } catch {}
}
export function mealText(m: Meal) {
  return [
    'DỰ KIẾN · Chưa gọi món',
    m.quantity + ' × ' + m.name,
    ramenSummary(m.recipe.ramen),
    m.options.join(', '),
  ]
    .filter(Boolean)
    .join(' · ');
}
export function SavePlan({ recipe, quote }: { recipe: RamenRecipe; quote: RamenQuote }) {
  const [quantity, change] = useState(1),
    [saved, set] = useState(''),
    [error, fail] = useState(false);
  const plan = {
    recipe,
    quantity,
    name: quote.dishName,
    options: quote.options.map((o) => o.name),
    unit: quote.total,
  };
  const signature = JSON.stringify(plan);
  return (
    <div className="meal-plan">
      <h3>Mang tô này đến buổi hẹn</h3>
      <label>
        Số tô dự kiến
        <input
          type="number"
          min={1}
          max={30}
          value={quantity || ''}
          onChange={(e) => change(+e.target.value)}
        />
      </label>
      <p>{money(quote.total * quantity)} · Chưa giữ nguyên liệu, chưa gửi bếp.</p>
      <div className="actions">
        <button
          type="button"
          className="button"
          disabled={!Number.isInteger(quantity) || quantity < 1 || quantity > 30}
          onClick={() => {
            try {
              localStorage.setItem(key, signature);
              set(signature);
              fail(false);
            } catch {
              fail(true);
            }
          }}
        >
          Lưu kế hoạch trên thiết bị
        </button>
        {saved === signature && (
          <>
            <Link to="/dat-ban?plan=1">Chọn bàn →</Link>
            <Link to="/tai-ban/thuc-don">Đã quét QR</Link>
          </>
        )}
      </div>
      {error && <p role="alert">Không thể lưu trên thiết bị này.</p>}
    </div>
  );
}
export function PlannedDish({
  onAdd,
  busy,
}: {
  onAdd?: (line: DraftLine) => void;
  busy?: boolean;
}) {
  const [m, set] = useState(meal),
    [quote, show] = useState<RamenQuote>(),
    [pending, load] = useState(false),
    [note, say] = useState('');
  const current = useRef({ busy, onAdd, live: true });
  current.current = { busy, onAdd, live: true };
  useEffect(() => {
    current.current.live = true;
    return () => {
      current.current.live = false;
    };
  }, []);
  if (!m) return null;
  const plan = m;
  async function confirm() {
    load(true);
    try {
      const fresh = await post<RamenQuote>('/public/ramen/quote', plan.recipe);
      if (!current.current.live) return;
      if (current.current.busy)
        throw new Error('Giỏ đã thay đổi. Hãy kiểm tra lại giỏ trước khi thêm.');
      if (quote && JSON.stringify(quote) === JSON.stringify(fresh) && current.current.onAdd) {
        current.current.onAdd({
          ...plan.recipe,
          quantity: plan.quantity,
          notes: '',
          seatLabel: '',
          acceptedUnitPrice: fresh.total,
        });
        clearMeal();
        set(null);
      } else {
        show(fresh);
        say(
          (fresh.total !== plan.unit || quote ? 'Giá hoặc cấu hình cần xác nhận lại. ' : '') +
            'Đã kiểm tra một tô. Quán sẽ kiểm tra đủ số phần khi gửi yêu cầu.',
        );
      }
    } catch (e) {
      show(undefined);
      say((e as Error).message);
    } finally {
      load(false);
    }
  }
  return (
    <aside className="meal-plan">
      <strong>
        {m.quantity} × {m.name}
      </strong>
      <p>
        {ramenSummary(m.recipe.ramen)} · {m.options.join(', ')}
      </p>
      <strong>
        {money((quote?.total ?? m.unit) * m.quantity)} {quote ? 'theo báo giá' : 'dự kiến'}
      </strong>
      <div className="actions">
        <Link to={recipeLink(m.recipe).slice(location.origin.length)}>Mở tô đã lưu</Link>
        {onAdd ? (
          <button
            type="button"
            className="button"
            disabled={busy || pending}
            onClick={() => void confirm()}
          >
            {pending
              ? 'Đang kiểm tra…'
              : quote
                ? 'Xác nhận thêm vào giỏ'
                : 'Kiểm tra giá và nguyên liệu'}
          </button>
        ) : (
          <Link to="/dat-ban?plan=1">Đặt bàn cùng món dự kiến</Link>
        )}
        <button
          type="button"
          disabled={pending}
          className="text-link"
          onClick={() => {
            clearMeal();
            set(null);
          }}
        >
          Bỏ kế hoạch
        </button>
      </div>
      <p role="status">{note}</p>
    </aside>
  );
}
export type Taste = { heat: number; rich: number; budget: number; want: string; avoid: string };
export function taste() {
  return recall<Taste | null>('taste', null);
}
export function saveTaste(t: Taste) {
  remember('seasoning', []);
  remember('taste', {
    heat: +t.heat,
    rich: +t.rich,
    budget: +t.budget,
    want: String(t.want ?? ''),
    avoid: String(t.avoid ?? ''),
  });
}
export function preference(d: Dish, t: Taste | null) {
  if (!t) return 0;
  const text = [d.name, d.description, d.broth, d.allergens].join(' ').toLowerCase();
  const avoids = (t.avoid ?? '')
    .toLowerCase()
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  if (!d.available || +d.price > t.budget || avoids.some((x) => text.includes(x))) return -100;
  return (
    50 -
    Math.abs((d.spicy * 5) / 3 - t.heat) * 5 -
    Math.abs(d.richness - t.rich) * 4 +
    (t.want && text.includes(t.want.toLowerCase()) ? 8 : 0)
  );
}
export function Familiar({ dishes }: { dishes: Dish[] }) {
  const [t, set] = useState(taste);
  const d = dishes
    .filter((d) => d.broth && preference(d, t) > 0)
    .sort((a, b) => preference(b, t) - preference(a, t))[0];
  return (
    <>
      <PlannedDish />
      {t && d && (
        <aside className="meal-plan">
          <small>Gợi ý theo khẩu vị trong tab này</small>
          <h3>
            {d.name} · {money(d.price)}
          </h3>
          <p>{d.description}</p>
          <div className="actions">
            <Link to={'/tu-tao-ramen?dish=' + encodeURIComponent(d.id)}>Tùy chỉnh tô này →</Link>
            <button
              type="button"
              className="text-link"
              onClick={() => {
                remember('taste', null);
                set(null);
              }}
            >
              Xóa khẩu vị tạm
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
