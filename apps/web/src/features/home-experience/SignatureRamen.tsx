import { DishGallery } from '../menu-gallery/DishGallery';
import { useState } from 'react';
import { Heart, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { money } from '../../services/api/client';
import type { Dish } from '../../services/api/types';
import { dishImages } from '../menu-gallery/dishImages';
import { favoriteKey, isFavorite } from '../menu-gallery/explore';
import { customizerPath } from '../ramen-customizer/recipes';

export function SignatureRamen({
  dish,
  customize,
  preview,
}: {
  dish: Dish;
  customize: () => void;
  preview: () => void;
}) {
  const images = dishImages(dish);
  const [index, show] = useState(0);
  const image = images[index] ?? images[0];
  const [broken, mark] = useState('');
  const key = favoriteKey(dish.id);
  const [saved, save] = useState(() => isFavorite(dish.id));
  const [temporary, warn] = useState(false);
  function favorite() {
    try {
      if (saved) localStorage.removeItem(key);
      else localStorage.setItem(key, '1');
    } catch {
      warn(true);
    }
    save(!saved);
  }
  return (
    <article className="signature">
      <div className="signature-photo">
        {image?.url && image.url !== broken ? (
          <DishGallery dish={dish} index={index}>
            <img
              key={image.url}
              src={image.url}
              alt={image.alt || dish.name}
              loading="lazy"
              onError={() => mark(image.url)}
            />
          </DishGallery>
        ) : (
          <span lang="ja">{dish.name_ja || '麺'}</span>
        )}
        <button
          className="save-dish"
          aria-label={'Yêu thích ' + dish.name}
          aria-pressed={saved}
          onClick={favorite}
        >
          <Heart size={20} fill={saved ? 'currentColor' : 'none'} />
        </button>
        {images.length > 1 && (
          <button
            className="next-photo"
            aria-label={'Ảnh tiếp theo của ' + dish.name}
            onClick={() => show((index + 1) % images.length)}
          >
            {index + 1}/{images.length}
            <ChevronRight size={16} />
          </button>
        )}
        <span className="flavor-note" aria-hidden="true">
          {dish.public_recipe || dish.description}
        </span>
      </div>
      <div className="signature-info">
        <p className="eyebrow">{dish.name_ja || dish.category_name}</p>
        <div className="row between">
          <h3>
            <Link to={'/thuc-don/' + dish.slug}>{dish.name}</Link>
          </h3>
          <strong>{money(dish.price)}</strong>
        </div>
        <p>{dish.description}</p>
        <small>
          Cay {dish.spicy}/3 · Đậm {dish.richness}/3{' '}
          {dish.preparation_minutes && ' · ' + dish.preparation_minutes + ' phút'}
        </small>
        <details>
          <summary>Thành phần & dị ứng</summary>
          <p>{dish.public_recipe || dish.broth || dish.description}</p>
          <p>{dish.allergens || 'Vui lòng xác nhận thông tin dị ứng với quán.'}</p>
        </details>
        {saved && (
          <small role="status">
            {temporary ? 'Đã thích trong lần xem này' : 'Đã lưu trên thiết bị'}
          </small>
        )}
        <div className="actions">
          <Link to={'/thuc-don/' + dish.slug}>Chi tiết</Link>
          {dish.broth && (
            <a href="#bowl-hero" onClick={preview}>
              Tô mẫu 3D
            </a>
          )}
          {dish.available && dish.broth && (
            <a href="#build-ramen" onClick={customize}>
              Chọn topping
            </a>
          )}
          {!dish.available && <span className="badge">Tạm hết</span>}
        </div>
      </div>
    </article>
  );
}

export function BowlPreview({
  dishes,
  selected,
  choose,
}: {
  dishes: Dish[];
  selected: string;
  choose: (id: string) => void;
}) {
  const available = dishes.filter((d) => d.available && d.broth);
  const dish = available.find((d) => d.id === selected) ?? available[0];
  return (
    <section className="journey bowl-preview" id="build-ramen">
      <div>
        <p className="eyebrow">・ お好み · TỰ CHỌN RAMEN</p>
        <h2>Tô mì của riêng bạn.</h2>
        <p>
          Chọn nền nước dùng và phần ăn thêm để xem giá dự kiến. Bạn có thể đổi lựa chọn trước khi
          gọi món tại quán.
        </p>
        <small>Bản xem thử, chưa gửi món đến bếp.</small>
      </div>
      {dish ? (
        <div className="preview-panel">
          <label>
            Nước dùng
            <select value={dish.id} onChange={(e) => choose(e.target.value)}>
              {available.map((d) => (
                <option value={d.id} key={d.id}>
                  {d.name} · {d.broth}
                </option>
              ))}
            </select>
          </label>
          <Options key={dish.id} dish={dish} />
        </div>
      ) : (
        <p>
          Chưa có ramen khả dụng để thử. <Link to="/thuc-don">Xem thực đơn</Link>
        </p>
      )}
    </section>
  );
}

function Options({ dish }: { dish: Dish }) {
  const [ids, setIds] = useState<string[]>([]);
  const items = dish.options.filter((o) => o.active);
  const total = items.reduce(
    (sum, o) => sum + (ids.includes(o.id) ? Number(o.price) : 0),
    Number(dish.price),
  );
  return (
    <>
      {items.map((o) => (
        <label className="check" key={o.id}>
          <input
            type="checkbox"
            checked={ids.includes(o.id)}
            onChange={(e) =>
              setIds(e.target.checked ? [...ids, o.id] : ids.filter((id) => id !== o.id))
            }
          />
          {o.name} · +{money(o.price)}
        </label>
      ))}
      {!items.length && <p>Chưa có topping cho món này.</p>}
      <div className="row between">
        <strong aria-live="polite">{money(total)}</strong>
        <Link
          className="button"
          to={customizerPath(
            dish.id,
            items.filter((o) => ids.includes(o.id)).map((o) => o.id),
          )}
        >
          Tùy chỉnh 6 bước
        </Link>
      </div>
    </>
  );
}
