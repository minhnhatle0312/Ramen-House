import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, X, Clock3, Flame, Soup } from 'lucide-react';
import { money } from '../../services/api/client';
import type { Dish } from '../../services/api/types';
import { depth, favoriteKey, heat, highlightNames, isFavorite } from './explore';

export function DishTags({ dish }: { dish: Dish }) {
  return (
    <div className="menu-tags">
      {dish.highlights?.map((h) => (
        <span key={h.kind}>{highlightNames[h.kind]}</span>
      ))}
      {dish.sale_capped && <span>Giới hạn theo ca</span>}
      {dish.limited && <span>Sắp hết</span>}
      {!dish.available && <span>Tạm hết</span>}
    </div>
  );
}

export function TasteProfile({ dish }: { dish: Dish }) {
  return (
    <div className="taste-profile">
      <span>
        <Flame size={16} aria-hidden="true" />
        {heat[dish.spicy]} · {dish.spicy}/3
      </span>
      <span>
        <Soup size={16} aria-hidden="true" />
        {depth[dish.richness]} · {dish.richness}/3
      </span>
      {dish.preparation_minutes && (
        <span>
          <Clock3 size={16} aria-hidden="true" />~{dish.preparation_minutes} phút
        </span>
      )}
    </div>
  );
}

export function FavoriteButton({ dish, onChange }: { dish: Dish; onChange?: () => void }) {
  const [saved, setSaved] = useState(() => isFavorite(dish.id));
  const [error, setError] = useState(false);
  function toggle() {
    try {
      if (saved) localStorage.removeItem(favoriteKey(dish.id));
      else localStorage.setItem(favoriteKey(dish.id), '1');
      setSaved(!saved);
      setError(false);
      onChange?.();
    } catch {
      setError(true);
    }
  }
  return (
    <div className="menu-favorite">
      <button
        type="button"
        aria-label={'Yêu thích ' + dish.name}
        aria-pressed={saved}
        onClick={toggle}
      >
        <Heart size={20} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />
      </button>
      {error && <small role="alert">Không thể lưu trên thiết bị này.</small>}
    </div>
  );
}

export function Ingredients({ dish }: { dish: Dish }) {
  return (
    <div className="ingredient-note">
      <strong>Thành phần công khai</strong>
      <p>{dish.public_recipe || 'Quán chưa công bố danh sách thành phần.'}</p>
      <strong>Thông tin dị ứng</strong>
      <p>{dish.allergens || 'Chưa có thông tin. Hãy hỏi nhân viên trước khi gọi món.'}</p>
    </div>
  );
}

const comparison: [string, (dish: Dish) => string][] = [
  ['Giá cơ bản', (d) => money(d.price)],
  ['Nước dùng', (d) => d.broth || '—'],
  ['Độ cay', (d) => heat[d.spicy] + ' · ' + d.spicy + '/3'],
  ['Độ đậm', (d) => depth[d.richness] + ' · ' + d.richness + '/3'],
  ['Chuẩn bị', (d) => (d.preparation_minutes ? 'Khoảng ' + d.preparation_minutes + ' phút' : '—')],
  ['Thành phần', (d) => d.public_recipe || 'Chưa công bố'],
  ['Dị ứng', (d) => d.allergens || 'Hỏi nhân viên'],
  [
    'Topping',
    (d) =>
      d.options
        .filter((o) => o.active)
        .map((o) => o.name + ' (+' + money(o.price) + ')')
        .join(', ') || '—',
  ],
  [
    'Tình trạng',
    (d) =>
      !d.available
        ? 'Tạm hết'
        : d.limited
          ? 'Sắp hết'
          : d.sale_capped
            ? 'Giới hạn theo ca'
            : 'Đang phục vụ',
  ],
];

export function Comparison({
  dishes,
  remove,
  query,
}: {
  dishes: Dish[];
  remove: (id: string) => void;
  query: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  if (!dishes.length) return null;
  return (
    <aside className="compare-tray" aria-label="Món đã chọn để so sánh">
      <div>
        {dishes.map((d) => (
          <button key={d.id} aria-label={'Bỏ so sánh ' + d.name} onClick={() => remove(d.id)}>
            {d.name}
            <X size={16} aria-hidden="true" />
          </button>
        ))}
      </div>
      <button
        className="button"
        disabled={dishes.length !== 2}
        onClick={() => dialog.current?.showModal()}
      >
        {dishes.length === 2 ? 'So sánh 2 món' : 'Chọn thêm 1 món'}
      </button>
      <dialog className="menu-compare" ref={dialog} aria-labelledby="compare-title">
        <div className="row between">
          <h2 id="compare-title">Hai lựa chọn của bạn</h2>
          <button type="button" className="button outline" onClick={() => dialog.current?.close()}>
            Đóng
          </button>
        </div>
        <div className="comparison-scroll" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Tiêu chí</th>
                {dishes.map((d) => (
                  <th key={d.id} scope="col">
                    <Link to={'/thuc-don/' + d.slug + query}>{d.name}</Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparison.map(([label, read]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {dishes.map((d) => (
                    <td key={d.id}>{read(d)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>Hãy xác nhận với nhân viên nếu bạn có dị ứng thực phẩm.</p>
      </dialog>
    </aside>
  );
}
