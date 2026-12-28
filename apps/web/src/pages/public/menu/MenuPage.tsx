import { preference, taste } from '../../../experience/MealPlan';
import { MenuSpotlight } from '../../../features/menu-gallery/MenuSpotlight';
import { DishGallery } from '../../../features/menu-gallery/DishGallery';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { menuHighlights } from '@nhatlee/contracts';
import { useResource } from '../../../services/api/hooks';
import { money } from '../../../services/api/client';
import type { MenuData } from '../../../services/api/types';
import { DishVisual } from '../../../features/menu-gallery/DishVisual';
import { customizerPath } from '../../../features/ramen-customizer/recipes';
import { Feedback } from '../../../components/feedback/Feedback';
import { dishImages } from '../../../features/menu-gallery/dishImages';
import { readMenu, saveMenu } from '../../../features/offline/menu';
import { SavedMenu, useOnline, Install } from '../../../features/offline/Pwa';
import {
  depth,
  heat,
  highlightNames,
  matchesQuery,
  rank,
  isFavorite,
} from '../../../features/menu-gallery/explore';
import {
  Comparison,
  DishTags,
  FavoriteButton,
  Ingredients,
  TasteProfile,
} from '../../../features/menu-gallery/MenuTools';

function usePublicMenu() {
  const resource = useResource<MenuData>('/public/menu');
  const online = useOnline();
  const [snapshot, store] = useState(readMenu);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!resource.data) return;
    const next = saveMenu(resource.data);
    setFailed(!next);
    if (next) store(next);
  }, [resource.data]);
  const { reload } = resource;
  useEffect(() => {
    const sync = () => {
      if (!document.hidden && navigator.onLine) void reload();
    };
    const timer = window.setInterval(sync, 60000);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('online', sync);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('online', sync);
    };
  }, [reload]);
  return { ...resource, snapshot, failed, offline: !online || Boolean(resource.error && snapshot) };
}

export function MenuPage() {
  const r = usePublicMenu();
  const [params, setParams] = useSearchParams();
  const [, refreshFavorites] = useState(0);
  const get = (key: string) => params.get(key) ?? '';
  function change(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true, preventScrollReset: true });
  }
  const query = params.size ? '?' + params.toString() : '';
  const dishes = r.data?.dishes ?? [];
  const search = get('q'),
    category = get('category'),
    spicy = get('spicy'),
    richness = get('richness'),
    budget = get('budget'),
    only = get('available') === '1',
    sort = get('sort') || 'recommended',
    group = get('group');
  const compare = [...new Set(get('compare').split(','))]
    .filter((id) => dishes.some((d) => d.id === id))
    .slice(0, 2);
  const compared = compare.map((id) => dishes.find((d) => d.id === id)!);
  const specialGroups = [
    ...menuHighlights.map((kind) => ({ kind, label: highlightNames[kind] })),
    { kind: 'limit', label: 'Giới hạn theo ca' },
    { kind: 'saved', label: 'Đã yêu thích' },
  ];
  const profile = taste();
  const list = dishes
    .filter(
      (d) =>
        (!category || d.category_id === category) &&
        matchesQuery(d, search) &&
        (!spicy || d.spicy <= Number(spicy)) &&
        (!richness || d.richness === Number(richness)) &&
        (!budget || Number(d.price) <= Number(budget)) &&
        (!only || d.available) &&
        (!group ||
          (group === 'saved'
            ? isFavorite(d.id)
            : group === 'limit'
              ? d.sale_capped
              : d.highlights?.some((h) => h.kind === group))),
    )
    .sort((a, b) =>
      sort === 'price-up'
        ? Number(a.price) - Number(b.price)
        : sort === 'price-down'
          ? Number(b.price) - Number(a.price)
          : sort === 'fast'
            ? (a.preparation_minutes ?? Infinity) - (b.preparation_minutes ?? Infinity)
            : preference(b, profile) - preference(a, profile) || rank(b) - rank(a),
    );
  function clear() {
    setParams(compare.length ? { compare: compare.join(',') } : {}, {
      replace: true,
      preventScrollReset: true,
    });
  }
  if (r.offline) return <SavedMenu snapshot={r.snapshot} retry={r.reload} loading={r.loading} />;
  return (
    <section className="section menu-experience explore-menu">
      <MenuSpotlight dishes={list} />
      <div className="explore-top">
        <div>
          <p className="eyebrow">お品書き · THỰC ĐƠN</p>
          <h2>Chọn theo khẩu vị</h2>
        </div>
        <label>
          Tìm món
          <input
            type="search"
            placeholder="Tên Việt, tên Nhật, thành phần, topping…"
            value={search}
            onChange={(e) => change('q', e.target.value)}
          />
        </label>
      </div>
      <div className="install-row">
        <small>
          {r.failed
            ? 'Không lưu được bản ngoại tuyến trên thiết bị này.'
            : r.snapshot
              ? 'Đã lưu để xem ngoại tuyến · ' +
                new Date(r.snapshot.savedAt).toLocaleString('vi-VN')
              : ''}
        </small>
        <Install />
      </div>
      <Link className="button ramen-entry" to="/tu-tao-ramen">
        Tự tạo tô ramen →
      </Link>
      <div className="menu-category-tabs" role="group" aria-label="Chọn danh mục">
        <button aria-pressed={!category} onClick={() => change('category', '')}>
          Tất cả <span>{dishes.length}</span>
        </button>
        {r.data?.categories.map((item) => (
          <button
            key={item.id}
            aria-pressed={category === item.id}
            onClick={() => change('category', item.id)}
          >
            {item.name}
            <span>{dishes.filter((d) => d.category_id === item.id).length}</span>
          </button>
        ))}
      </div>
      <div className="menu-picks" role="group" aria-label="Bộ sưu tập">
        {specialGroups.map((item) => (
          <button
            key={item.kind}
            aria-pressed={group === item.kind}
            onClick={() => change('group', group === item.kind ? '' : item.kind)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="filters">
        <label>
          Mức cay tối đa
          <select value={spicy} onChange={(e) => change('spicy', e.target.value)}>
            <option value="">Mọi mức cay</option>
            {heat.map((name, i) => (
              <option key={i} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Độ đậm
          <select value={richness} onChange={(e) => change('richness', e.target.value)}>
            <option value="">Mọi độ đậm</option>
            {depth.map((name, i) => (
              <option key={i} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ngân sách / món
          <select value={budget} onChange={(e) => change('budget', e.target.value)}>
            <option value="">Mọi mức giá</option>
            <option value="90000">Đến 90.000 đ</option>
            <option value="110000">Đến 110.000 đ</option>
            <option value="150000">Đến 150.000 đ</option>
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={only}
            onChange={(e) => change('available', e.target.checked ? '1' : '')}
          />
          Chỉ món đang bán
        </label>
      </div>
      <div className="menu-results-bar">
        <p role="status">{list.length} món dành cho bạn</p>
        <button className="button ghost" onClick={clear}>
          Xóa bộ lọc
        </button>
        <label>
          Sắp xếp
          <select value={sort} onChange={(e) => change('sort', e.target.value)}>
            <option value="recommended">Gợi ý từ quầy</option>
            <option value="price-up">Giá tăng dần</option>
            <option value="price-down">Giá giảm dần</option>
            <option value="fast">Chuẩn bị nhanh nhất</option>
          </select>
        </label>
      </div>
      <Feedback error={r.error} loading={r.loading && !r.data} />
      {r.error && (
        <button className="button outline" onClick={() => void r.reload()}>
          Tải lại thực đơn
        </button>
      )}
      <div className="dish-grid">
        {list.map((d) => {
          const detail = '/thuc-don/' + d.slug + query;
          const checked = compare.includes(d.id);
          return (
            <article key={d.id} className="dish-card">
              <div className="menu-image">
                {dishImages(d).length ? (
                  <DishGallery dish={d}>
                    <DishVisual dish={d} />
                  </DishGallery>
                ) : (
                  <Link to={detail} aria-label={'Xem ' + d.name}>
                    <DishVisual dish={d} />
                  </Link>
                )}
                <FavoriteButton dish={d} onChange={() => refreshFavorites((n) => n + 1)} />
              </div>
              <div className="dish-card-body">
                <DishTags dish={d} />
                <p className="eyebrow" lang={d.name_ja ? 'ja' : 'vi'}>
                  {d.name_ja || d.category_name}
                </p>
                <div className="row between">
                  <h3>
                    <Link to={detail}>{d.name}</Link>
                  </h3>
                  <strong>{money(d.price)}</strong>
                </div>
                <p>{d.description}</p>
                {d.highlights?.map(
                  (h) =>
                    h.note && (
                      <p className="chef-note" key={h.kind}>
                        {h.note}
                      </p>
                    ),
                )}
                <TasteProfile dish={d} />
                <details>
                  <summary>Thành phần & dị ứng</summary>
                  <Ingredients dish={d} />
                </details>
              </div>
              <div className="menu-card-actions">
                <label className="check compare-check">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!checked && compare.length === 2}
                    aria-label={'So sánh món ' + d.name}
                    onChange={() =>
                      change(
                        'compare',
                        (checked ? compare.filter((id) => id !== d.id) : [...compare, d.id]).join(
                          ',',
                        ),
                      )
                    }
                  />
                  So sánh món
                </label>
                <Link to={detail}>Chi tiết →</Link>
              </div>
            </article>
          );
        })}
      </div>
      {!r.loading && !r.error && !list.length && (
        <p className="empty">
          {group === 'saved'
            ? 'Chưa có món yêu thích phù hợp. Nhấn trái tim để lưu món trên thiết bị này.'
            : group
              ? 'Chưa có món phù hợp trong nhóm này. Thử nhóm khác hoặc xóa bộ lọc.'
              : 'Không tìm thấy món phù hợp. Thử đổi bộ lọc nhé.'}
        </p>
      )}
      <Comparison
        dishes={compared}
        query={query}
        remove={(id) => change('compare', compare.filter((key) => key !== id).join(','))}
      />
    </section>
  );
}
export function DishPage() {
  const { slug } = useParams(),
    r = usePublicMenu();
  const [params] = useSearchParams();
  const back = '/thuc-don' + (params.size ? '?' + params.toString() : '');
  const [selected, setSelected] = useState<string[]>([]),
    [image, setImage] = useState(0),
    [broken, setBroken] = useState('');
  const dish = r.data?.dishes.find((d) => d.slug === slug);
  const images = dish ? dishImages(dish) : [];
  if (r.offline)
    return <SavedMenu snapshot={r.snapshot} slug={slug} retry={r.reload} loading={r.loading} />;
  if (!dish)
    return (
      <section className="section">
        <Feedback
          loading={r.loading}
          error={r.error || (!r.loading ? 'Không tìm thấy món.' : '')}
        />
        <Link to={back}>Trở lại thực đơn</Link>
      </section>
    );
  return (
    <section className="section explore-detail">
      <Link to={back}>← Trở lại thực đơn</Link>
      <Feedback error={r.error} />
      <div className="dish-detail">
        <div>
          {images[image]?.url && images[image]?.url !== broken ? (
            <DishGallery dish={dish} index={image}>
              <img
                className="detail-photo"
                src={images[image]!.url}
                alt={images[image]!.alt || dish.name}
                onError={() => setBroken(images[image]!.url)}
              />
            </DishGallery>
          ) : (
            <DishVisual dish={dish} />
          )}

          <div className="actions">
            {images.length > 1 &&
              images.map((m, n) => (
                <button
                  className="thumbnail"
                  key={m.url}
                  onClick={() => setImage(n)}
                  aria-label={`Xem ảnh ${n + 1}`}
                  aria-pressed={image === n}
                >
                  <img src={m.url} alt={m.alt} />
                </button>
              ))}
          </div>
        </div>
        <div>
          <DishTags dish={dish} />
          <div className="row between">
            <p className="eyebrow" lang={dish.name_ja ? 'ja' : 'vi'}>
              {dish.name_ja || dish.category_name}
            </p>
            <FavoriteButton key={dish.id} dish={dish} />
          </div>
          <h1>{dish.name}</h1>
          <p>{dish.description}</p>
          {dish.highlights?.map((h) => (
            <p className="chef-note" key={h.kind}>
              <strong>{highlightNames[h.kind]}</strong> · {h.note}{' '}
              {h.kind !== 'daily' && 'Đến hết ngày ' + h.end.split('-').reverse().join('/')}
            </p>
          ))}
          {dish.story && <p>{dish.story}</p>}
          <TasteProfile dish={dish} />
          {dish.broth && <p>Nước dùng · {dish.broth}</p>}
          <h2 aria-live="polite">
            {money(
              Number(dish.price) +
                dish.options
                  .filter((o) => o.active && selected.includes(o.id))
                  .reduce((s, o) => s + Number(o.price), 0),
            )}
          </h2>
          {dish.options.some((o) => o.active) && <h3>Thêm một chút theo ý bạn</h3>}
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
          <Ingredients dish={dish} />
          {dish.available && <span className="badge">Đang phục vụ</span>}
          <div className="actions">
            {dish.available && dish.broth.trim() && (
              <Link className="button outline" to={customizerPath(dish.id, selected)}>
                Tùy chỉnh tô mì
              </Link>
            )}
            <Link className="button" to="/dat-ban">
              Đặt một chỗ ngồi
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
