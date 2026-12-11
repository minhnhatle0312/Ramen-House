import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useResource } from '../../../services/api/hooks';
import { money, normalize } from '../../../services/api/client';
import type { MenuData } from '../../../services/api/types';
import { DishCard, DishVisual } from '../home/HomePage';
import { Feedback } from '../../../components/feedback/Feedback';
import { dishImages } from '../../../features/menu-gallery/dishImages';

export function MenuPage() {
  const r = useResource<MenuData>('/public/menu');
  const [search, setSearch] = useState(''),
    [category, setCategory] = useState(''),
    [spicy, setSpicy] = useState(''),
    [only, setOnly] = useState(false),
    [compare, setCompare] = useState<string[]>([]);
  const [sort, setSort] = useState('recommended');
  const [budget, setBudget] = useState('');
  const list =
    r.data?.dishes
      .filter(
        (d) =>
          (!category || d.category_id === category) &&
          normalize(d.name + ' ' + d.description + ' ' + d.broth).includes(normalize(search)) &&
          (!spicy || d.spicy <= Number(spicy)) &&
          (!only || d.available) &&
          (!budget || Number(d.price) <= Number(budget)),
      )
      .sort((a, b) =>
        sort === 'price-up'
          ? Number(a.price) - Number(b.price)
          : sort === 'price-down'
            ? Number(b.price) - Number(a.price)
            : Number(b.featured) - Number(a.featured),
      ) ?? [];
  return (
    <section className="section menu-experience">
      <p className="eyebrow">THỰC ĐƠN NHATLEE</p>
      <h1>Bạn thích vị gì hôm nay?</h1>
      <p className="muted">Thanh nhẹ hay béo đậm, một chút cay hay thật dịu dàng.</p>
      <div className="menu-category-tabs" role="group" aria-label="Chọn danh mục">
        <button aria-pressed={!category} onClick={() => setCategory('')}>
          Tất cả <span>{r.data?.dishes.length ?? 0}</span>
        </button>
        {r.data?.categories.map((item) => (
          <button
            key={item.id}
            aria-pressed={category === item.id}
            onClick={() => setCategory(item.id)}
          >
            {item.name}
            <span>{r.data?.dishes.filter((dish) => dish.category_id === item.id).length}</span>
          </button>
        ))}
      </div>
      <div className="filters">
        <label>
          Tìm món
          <input
            placeholder="Tên món, nước dùng…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          Danh mục
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Tất cả món</option>
            {r.data?.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Mức cay tối đa
          <select value={spicy} onChange={(e) => setSpicy(e.target.value)}>
            <option value="">Mọi mức cay</option>
            <option value="0">Không cay</option>
            <option value="1">Cay nhẹ</option>
            <option value="2">Cay vừa</option>
            <option value="3">Cay nhiều</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />
          Chỉ món đang bán
        </label>
        <label>
          Ngân sách / món
          <select value={budget} onChange={(event) => setBudget(event.target.value)}>
            <option value="">Mọi mức giá</option>
            <option value="90000">Đến 90.000 đ</option>
            <option value="110000">Đến 110.000 đ</option>
            <option value="150000">Đến 150.000 đ</option>
          </select>
        </label>
      </div>
      <div className="menu-results-bar">
        <p role="status">{list.length} món dành cho bạn</p>
        <button
          className="button ghost"
          onClick={() => {
            setSearch('');
            setCategory('');
            setSpicy('');
            setOnly(false);
            setBudget('');
            setSort('recommended');
          }}
        >
          Xóa bộ lọc
        </button>
        <label>
          Sắp xếp
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="recommended">Gợi ý từ quầy</option>
            <option value="price-up">Giá tăng dần</option>
            <option value="price-down">Giá giảm dần</option>
          </select>
        </label>
      </div>
      <Feedback error={r.error} loading={r.loading} />
      <div className="dish-grid">
        {list.map((d) => (
          <div key={d.id}>
            <DishCard dish={d} />
            <label className="check compare-check">
              <input
                type="checkbox"
                checked={compare.includes(d.id)}
                disabled={!compare.includes(d.id) && compare.length === 2}
                onChange={(e) =>
                  setCompare(
                    e.target.checked ? [...compare, d.id] : compare.filter((id) => id !== d.id),
                  )
                }
              />
              So sánh món
            </label>
          </div>
        ))}
      </div>
      {!r.loading && !list.length && (
        <p className="empty">Không tìm thấy món phù hợp. Thử đổi bộ lọc nhé.</p>
      )}
      {compare.length === 2 && (
        <section className="card compare">
          <h2>Hai lựa chọn của bạn</h2>
          <div className="two-columns">
            {r.data?.dishes
              .filter((d) => compare.includes(d.id))
              .map((d) => (
                <div key={d.id}>
                  <h3>{d.name}</h3>
                  <p>
                    {money(d.price)} · Cay {d.spicy}/3 · Đậm {d.richness}/3
                  </p>
                  <p>{d.broth}</p>
                  <p>{d.allergens}</p>
                </div>
              ))}
          </div>
        </section>
      )}
    </section>
  );
}
export function DishPage() {
  const { slug } = useParams(),
    r = useResource<MenuData>('/public/menu');
  const [selected, setSelected] = useState<string[]>([]),
    [image, setImage] = useState(0);
  const dish = r.data?.dishes.find((d) => d.slug === slug);
  const images = dish ? dishImages(dish) : [];
  if (!dish)
    return (
      <section className="section">
        <Feedback
          loading={r.loading}
          error={r.error || (!r.loading ? 'Không tìm thấy món.' : '')}
        />
      </section>
    );
  return (
    <section className="section">
      <Link to="/thuc-don">Trở lại thực đơn</Link>
      <div className="dish-detail">
        <div>
          {images[image]?.url ? (
            <img className="detail-photo" src={images[image]!.url} alt={images[image]!.alt} />
          ) : (
            <DishVisual dish={dish} />
          )}
          <div className="actions">
            {images.map((m, n) => (
              <button
                className="thumbnail"
                key={m.url}
                onClick={() => setImage(n)}
                aria-label={`Xem ảnh ${n + 1}`}
              >
                <img src={m.url} alt={m.alt} />
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="eyebrow">{dish.name_ja}</p>
          <h1>{dish.name}</h1>
          <p>{dish.description}</p>
          <h2>
            {money(
              Number(dish.price) +
                dish.options
                  .filter((o) => selected.includes(o.id))
                  .reduce((s, o) => s + Number(o.price), 0),
            )}
          </h2>
          <div className="pills">
            <span>{dish.broth || dish.category_name}</span>
            <span>Cay {dish.spicy}/3</span>
            <span>Đậm {dish.richness}/3</span>
          </div>
          <h3>Thêm một chút theo ý bạn</h3>
          {dish.options
            .filter((o) => o.active)
            .map((o) => (
              <label className="check" key={o.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(o.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked ? [...selected, o.id] : selected.filter((id) => id !== o.id),
                    )
                  }
                />
                {o.name} · +{money(o.price)}
              </label>
            ))}
          <p className="notice">
            {dish.allergens || 'Vui lòng trao đổi với nhân viên nếu bạn có dị ứng thực phẩm.'}
          </p>
          <p>{dish.public_recipe}</p>
          <span className="badge">{dish.available ? 'Đang phục vụ' : 'Tạm hết'}</span>
          <div className="actions">
            <Link className="button" to="/dat-ban">
              Đặt một chỗ ngồi
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
