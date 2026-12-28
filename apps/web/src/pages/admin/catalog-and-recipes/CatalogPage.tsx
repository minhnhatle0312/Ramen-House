import { useState } from 'react';
import { useResource, useAction } from '../../../services/api/hooks';
import { api, post, money } from '../../../services/api/client';
import type { MenuData, Dish } from '../../../services/api/types';
import type { Ingredient } from '../../kitchen/stock/StockPage';
import { Feedback } from '../../../components/feedback/Feedback';
import { brothSuggestions, extraBroth, extraNoodles, toppingSuggestions } from '@nhatlee/contracts';
const empty = {
  categoryId: '',
  code: '',
  slug: '',
  name: '',
  nameJa: '',
  description: '',
  story: '',
  price: 0,
  preparationMinutes: 10,
  broth: '',
  spicy: 0,
  richness: 1,
  allergens: '',
  publicRecipe: '',
  featured: false,
  visible: true,
  media: [] as { url: string; alt: string }[],
};
export function CatalogPage() {
  const [optionDish, setOptionDish] = useState('');
  const [optionName, setOptionName] = useState('');
  const [optionPrice, setOptionPrice] = useState(0);
  const r = useResource<MenuData>('/menu'),
    stock = useResource<{ ingredients: Ingredient[] }>('/inventory'),
    recipes = useResource<{
      recipes: {
        id: string;
        dish_name: string | null;
        option_name: string | null;
        version: number;
        active: boolean;
        instructions: string;
        lines: { ingredientId: string; name: string; quantity: string; unit: string }[];
      }[];
    }>('/recipes'),
    a = useAction();
  const [editing, setEditing] = useState<string | null>(null),
    [show, setShow] = useState(false),
    [form, setForm] = useState(empty),
    [photo, setPhoto] = useState(''),
    [target, setTarget] = useState(''),
    [ingredient, setIngredient] = useState(''),
    [quantity, setQuantity] = useState(0),
    [recipeLines, setRecipeLines] = useState<{ ingredientId: string; quantity: number }[]>([]),
    [instructions, setInstructions] = useState('');
  function edit(d: Dish) {
    setEditing(d.id);
    setForm({
      categoryId: d.category_id,
      code: d.code,
      slug: d.slug,
      name: d.name,
      nameJa: d.name_ja,
      description: d.description,
      story: d.story,
      price: Number(d.price),
      preparationMinutes: d.preparation_minutes ?? 10,
      broth: d.broth,
      spicy: d.spicy,
      richness: d.richness,
      allergens: d.allergens,
      publicRecipe: d.public_recipe,
      featured: d.featured,
      visible: d.visible,
      media: d.media,
    });
    setPhoto(d.media[0]?.url ?? '');
    setShow(true);
  }
  return (
    <>
      <div className="page-heading row between">
        <div>
          <p className="eyebrow">THỰC ĐƠN & ĐỊNH MỨC</p>
          <h1>Món ăn của nhà hàng</h1>
        </div>
        <button
          className="button"
          onClick={() => {
            setEditing(null);
            setForm(empty);
            setPhoto('');
            setShow(true);
          }}
        >
          Thêm món
        </button>
      </div>
      <Feedback error={a.error || r.error || stock.error || recipes.error} message={a.message} />
      {show && (
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            void a.run(async () => {
              const body = {
                ...form,
                media: photo
                  ? [
                      form.media[0]?.url === photo ? form.media[0] : { url: photo, alt: form.name },
                      ...form.media.slice(1),
                    ]
                  : form.media.slice(1),
              };
              await api(editing ? '/menu/dishes/' + editing : '/menu/dishes', {
                method: editing ? 'PUT' : 'POST',
                body: JSON.stringify(body),
              });
              setShow(false);
              await r.reload();
            });
          }}
        >
          <h2>{editing ? 'Chỉnh sửa món' : 'Món mới'}</h2>
          <div className="form-grid">
            <label>
              Danh mục
              <select
                required
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              >
                <option value="">Chọn danh mục</option>
                {r.data?.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            {(['code', 'slug', 'name', 'nameJa', 'broth', 'allergens'] as const).map((field, n) => (
              <label key={field}>
                {
                  [
                    'Mã món',
                    'Đường dẫn không dấu',
                    'Tên món',
                    'Tên Nhật',
                    'Nước dùng',
                    'Thông tin dị ứng',
                  ][n]
                }
                <input
                  required={['code', 'slug', 'name'].includes(field)}
                  list={field === 'broth' ? 'broth-suggestions' : undefined}
                  value={form[field]}
                  onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                />
              </label>
            ))}
            <datalist id="broth-suggestions">
              {brothSuggestions.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
            <label>
              Giá cơ bản
              <input
                type="number"
                min={0}
                required
                value={form.price}
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
              />
            </label>
            <label>
              Thời gian chuẩn bị dự kiến (phút)
              <input
                type="number"
                required
                min={1}
                max={1440}
                value={form.preparationMinutes}
                onChange={(e) => setForm({ ...form, preparationMinutes: Number(e.target.value) })}
              />
            </label>
            <label>
              Độ cay (0–3)
              <input
                type="number"
                min={0}
                max={3}
                value={form.spicy}
                onChange={(e) => setForm({ ...form, spicy: Number(e.target.value) })}
              />
            </label>
            <label>
              Độ đậm (0–3)
              <input
                type="number"
                min={0}
                max={3}
                value={form.richness}
                onChange={(e) => setForm({ ...form, richness: Number(e.target.value) })}
              />
            </label>
            <label>
              Ảnh HTTPS có quyền sử dụng
              <input type="url" value={photo} onChange={(e) => setPhoto(e.target.value)} />
            </label>
          </div>
          <label>
            Mô tả
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </label>
          <label>
            Thành phần và công thức công khai
            <textarea
              placeholder="Liệt kê nguyên liệu khách cần biết. Không nhập định mức nội bộ."
              maxLength={2000}
              value={form.publicRecipe}
              onChange={(e) => setForm({ ...form, publicRecipe: e.target.value })}
            />
          </label>
          <label>
            Câu chuyện món ăn
            <textarea
              maxLength={4000}
              value={form.story}
              onChange={(e) => setForm({ ...form, story: e.target.value })}
            />
          </label>
          <div className="actions">
            <label className="check">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm({ ...form, featured: e.target.checked })}
              />
              Món nổi bật
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={form.visible}
                onChange={(e) => setForm({ ...form, visible: e.target.checked })}
              />
              Hiển thị công khai
            </label>
            <button className="button" disabled={a.busy}>
              Lưu món
            </button>
            <button className="button ghost" type="button" onClick={() => setShow(false)}>
              Hủy
            </button>
          </div>
        </form>
      )}
      <section className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Món</th>
              <th>Giá</th>
              <th>Khả dụng</th>
              <th>Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {r.data?.dishes.map((d) => (
              <tr key={d.id}>
                <td>
                  <strong>{d.name}</strong>
                  <small>
                    {d.category_name} · {d.code}
                  </small>
                </td>
                <td>{money(d.price)}</td>
                <td>{d.available_portions} phần</td>
                <td>
                  {d.manual_lock
                    ? 'Bếp tạm ngừng'
                    : d.available
                      ? 'Đang bán'
                      : 'Hết kho / chưa có công thức'}
                </td>
                <td>
                  <div className="actions">
                    <button className="button ghost" onClick={() => edit(d)}>
                      Sửa
                    </button>
                    <button
                      className="button ghost"
                      disabled={a.busy}
                      onClick={() =>
                        void a.run(async () => {
                          const reason = window.prompt('Lý do thay đổi trạng thái bán:');
                          if (!reason) return;
                          await post(`/menu/dishes/${d.id}/sale-status`, {
                            locked: !d.manual_lock,
                            reason,
                          });
                          await r.reload();
                        })
                      }
                    >
                      {d.manual_lock ? 'Mở bán' : 'Tạm hết'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          void a.run(async () => {
            const name = optionName.trim();
            if (
              r.data?.dishes
                .find((d) => d.id === optionDish)
                ?.options.some((o) => o.name.trim().toLowerCase() === name.toLowerCase())
            )
              throw new Error('Món này đã có phần thêm cùng tên.');
            const { option } = await post<{ option: { id: string } }>(
              '/menu/dishes/' + optionDish + '/options',
              { name, price: optionPrice },
            );
            setOptionName('');
            setOptionPrice(0);
            await r.reload();
            setTarget('option:' + option.id);
          }, 'Đã thêm tùy chọn. Hãy tạo định lượng để bếp có thể bán.');
        }}
      >
        <h2>Thêm topping và nâng cỡ ramen</h2>
        <p>
          Chọn “Thêm mì” cho phần lớn hoặc “Thêm nước dùng” cho nhiều nước dùng. Giá và định lượng
          áp dụng riêng cho từng món.
        </p>
        <div className="form-grid">
          <label>
            Món nền
            <select required value={optionDish} onChange={(e) => setOptionDish(e.target.value)}>
              <option value="">Chọn món</option>
              {r.data?.dishes.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tên phần thêm
            <input
              required
              minLength={2}
              maxLength={100}
              list="ramen-extras"
              value={optionName}
              onChange={(e) => setOptionName(e.target.value)}
            />
            <datalist id="ramen-extras">
              {[extraNoodles, extraBroth, ...toppingSuggestions].map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </label>
          <label>
            Giá phần thêm (đ)
            <input
              required
              type="number"
              min={0}
              value={optionPrice}
              onChange={(e) => setOptionPrice(Number(e.target.value))}
            />
          </label>
        </div>
        <button
          className="button"
          disabled={a.busy || !!recipeLines.length || !!instructions.trim()}
        >
          Tạo phần thêm
        </button>
        {(!!recipeLines.length || !!instructions.trim()) && (
          <p>Hoàn tất công thức đang nhập trước khi tạo phần thêm.</p>
        )}
      </form>
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          void a.run(async () => {
            await post('/recipes', {
              dishId: target.startsWith('dish:') ? target.slice(5) : null,
              optionId: target.startsWith('option:') ? target.slice(7) : null,
              instructions,
              lines: recipeLines,
            });
            setRecipeLines([]);
            setInstructions('');
            await recipes.reload();
            await r.reload();
          }, 'Đã tạo phiên bản công thức mới. Đơn cũ giữ nguyên công thức đã chốt.');
        }}
      >
        <h2>Tạo phiên bản công thức</h2>
        <label>
          Món hoặc topping
          <select required value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Chọn đối tượng</option>
            {r.data?.dishes.flatMap((d) => [
              <option key={d.id} value={'dish:' + d.id}>
                {d.name}
              </option>,
              ...d.options.map((o) => (
                <option key={o.id} value={'option:' + o.id}>
                  {d.name} · {o.name}
                </option>
              )),
            ])}
          </select>
        </label>
        <div className="form-grid">
          <label>
            Nguyên liệu
            <select value={ingredient} onChange={(e) => setIngredient(e.target.value)}>
              <option value="">Chọn nguyên liệu</option>
              {stock.data?.ingredients.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.unit})
                </option>
              ))}
            </select>
          </label>
          <label>
            Lượng cho một phần
            <input
              type="number"
              min={0}
              step="0.001"
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
            />
          </label>
          <button
            className="button outline"
            type="button"
            disabled={
              !ingredient || quantity <= 0 || recipeLines.some((l) => l.ingredientId === ingredient)
            }
            onClick={() => {
              setRecipeLines([...recipeLines, { ingredientId: ingredient, quantity }]);
              setIngredient('');
              setQuantity(0);
            }}
          >
            Thêm định mức
          </button>
        </div>
        {recipeLines.map((l, n) => (
          <div className="row between" key={l.ingredientId}>
            <p>
              {stock.data?.ingredients.find((i) => i.id === l.ingredientId)?.name}: {l.quantity}
            </p>
            <button
              className="button ghost"
              type="button"
              onClick={() => setRecipeLines(recipeLines.filter((_, index) => index !== n))}
            >
              Xóa
            </button>
          </div>
        ))}
        <label>
          Hướng dẫn nội bộ
          <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} />
        </label>
        <button className="button" disabled={a.busy || !recipeLines.length}>
          Áp dụng phiên bản mới
        </button>
      </form>
      <section className="card">
        <h2>Các phiên bản đã lưu</h2>
        {recipes.data?.recipes.map((rv) => (
          <details key={rv.id}>
            <summary>
              {rv.dish_name ?? rv.option_name} · v{rv.version} ·{' '}
              {rv.active ? 'Đang áp dụng' : 'Lịch sử'}
            </summary>
            <p>{rv.instructions}</p>
            {rv.lines.map((l) => (
              <p key={l.ingredientId}>
                {l.name}: {Number(l.quantity)} {l.unit}
              </p>
            ))}
          </details>
        ))}
      </section>
    </>
  );
}
