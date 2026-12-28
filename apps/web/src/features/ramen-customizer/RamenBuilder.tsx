import { SavePlan, taste } from '../../experience/MealPlan';
import { recall, remember } from '../../experience/TransitionManager';
import { ramenRecipe } from '@nhatlee/contracts';
import { DishVisual } from '../menu-gallery/DishVisual';
import { Bowl } from '../expansion/Studio';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft, Copy, Bookmark, Soup } from 'lucide-react';
import {
  combinationError,
  extraType,
  firmness,
  noodleTypes,
  portions,
  quantities,
  seasoning,
  ramenSummary,
  type RamenPreferences,
  type RamenQuote,
  type RamenRecipe,
} from '@nhatlee/contracts';
import type { Dish, DraftLine } from '../../services/api/types';
import { money, post } from '../../services/api/client';

import { createRecipe, readLink, readSaved, recipeLink, storeRecipes } from './recipes';

const stages = ['Nước dùng', 'Loại mì', 'Độ chín', 'Khẩu vị', 'Topping', 'Tổng kết'];
const questions = [
  'Bạn thích nước dùng nào?',
  'Chọn sợi mì',
  'Mì chín tới đâu?',
  'Nêm theo ý bạn',
  'Thêm gì vào tô?',
  'Tô mì của bạn',
];
const flavor = [
  ['heat', 'Độ cay'],
  ['salt', 'Độ mặn'],
  ['fat', 'Độ béo'],
] as const;
function Choices<T extends string>({
  label,
  values,
  current,
  select,
  disabled,
}: {
  label: string;
  values: readonly T[];
  current: T;
  select: (v: T) => void;
  disabled?: (v: T) => boolean;
}) {
  return (
    <fieldset className="ramen-choices">
      <legend>{label}</legend>
      {values.map((v) => (
        <button
          type="button"
          key={v}
          disabled={disabled?.(v)}
          aria-pressed={current === v}
          onClick={() => select(v)}
        >
          {v}
        </button>
      ))}
    </fieldset>
  );
}

export function RamenBuilder({
  dishes,
  initial,
  onAdd,
  editing = false,
}: {
  dishes: Dish[];
  initial?: RamenRecipe;
  onAdd?: (line: DraftLine) => void;
  editing?: boolean;
}) {
  const bases = dishes.filter((d) => d.visible && d.broth.trim());
  const draftKey = 'draft.' + location.search;
  const [draft] = useState(() =>
    onAdd || location.hash
      ? null
      : recall<{ recipe: RamenRecipe; step: number } | null>(draftKey, null),
  );
  const [recipe, setRecipe] = useState(() => {
    const last = ramenRecipe.safeParse(draft?.recipe);
    if (last.success && bases.some((d) => d.id === last.data.dishId)) return last.data;
    const raw = initial ?? createRecipe(bases.find((d) => d.available));
    const noodle = noodleTypes.find(
      (n) => n === new URLSearchParams(location.search).get('noodle'),
    );
    const base =
      noodle && !onAdd && !location.hash ? { ...raw, ramen: { ...raw.ramen, noodle } } : raw;
    const t = taste();
    if (!t || onAdd || location.hash) return base;
    const pref = recall<number[]>('seasoning', []);
    const level = (value: number | undefined) => seasoning[Math.round((value ?? 3) * 0.6)] ?? 'Vừa';
    return {
      ...base,
      ramen: {
        ...base.ramen,
        heat: Math.round(t.heat),
        fat: Math.max(1, Math.round(pref[2] ?? 1 + (t.rich * 4) / 3)),
        onion: level(pref[3]),
        garlic: level(pref[4]),
      },
    };
  });
  const [step, setStep] = useState(() =>
    draft && ramenRecipe.safeParse(draft.recipe).success && draft.recipe.dishId === recipe.dishId
      ? Math.max(0, Math.min(4, draft.step))
      : 0,
  );
  useEffect(() => {
    if (!onAdd && !location.hash) remember(draftKey, { recipe, step });
  }, [draftKey, recipe, step, onAdd]);
  const [quote, setQuote] = useState<RamenQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('');
  const [shared, setShared] = useState('');
  const [saved, setSaved] = useState(readSaved);
  const heading = useRef<HTMLHeadingElement>(null);
  const dish = bases.find((d) => d.id === recipe.dishId);
  const p = recipe.ramen;
  const items = dish?.options ?? [];
  const chosen = items.filter((o) => recipe.optionIds.includes(o.id));
  const toppings = items.filter((o) => !extraType(o.name));
  const extra = (kind: 'broth' | 'portion') =>
    items.find((o) => o.active && extraType(o.name) === kind);
  const stale = recipe.optionIds.some(
    (id) =>
      !items.some(
        (o) => o.id === id && o.active && !o.manual_lock && Number(o.available_portions ?? 1) > 0,
      ),
  );
  const estimate = Number(dish?.price ?? 0) + chosen.reduce((sum, o) => sum + Number(o.price), 0);
  function move(index: number) {
    setStep(index);
    setMessage('');
    setError('');
    setShared('');
    requestAnimationFrame(() => heading.current?.focus());
  }
  function change(next: RamenRecipe) {
    setRecipe(next);
    setQuote(null);
    setError('');
    setMessage('');
    setShared('');
  }
  function update(patch: Partial<RamenPreferences>) {
    const prefs = { ...p, ...patch };
    let ids = recipe.optionIds;
    for (const kind of ['portion', 'broth'] as const) {
      if (!(kind in patch)) continue;
      ids = ids.filter((id) => !items.some((o) => o.id === id && extraType(o.name) === kind));
      const add = extra(kind);
      if (add && (kind === 'portion' ? prefs.portion === 'Lớn' : prefs.broth === 'Nhiều'))
        ids = [...ids, add.id];
    }
    change({ ...recipe, ramen: prefs, optionIds: ids });
  }
  function load(value: RamenRecipe | null) {
    if (!value) {
      setError('Liên kết công thức không hợp lệ.');
      return;
    }
    change(value);
    move(0);
    setLink('');
    setMessage('Đã mở công thức. Hãy kiểm tra các lựa chọn và giá hiện tại của quán.');
  }
  function clearUnavailable() {
    const valid = items.filter(
      (o) =>
        o.active &&
        !o.manual_lock &&
        Number(o.available_portions ?? 1) > 0 &&
        recipe.optionIds.includes(o.id),
    );
    const kinds = valid.map((o) => extraType(o.name));
    change({
      ...recipe,
      optionIds: valid.map((o) => o.id),
      ramen: {
        ...p,
        portion: p.portion === 'Lớn' && !kinds.includes('portion') ? 'Tiêu chuẩn' : p.portion,
        broth: p.broth === 'Nhiều' && !kinds.includes('broth') ? 'Vừa' : p.broth,
      },
    });
  }
  function persist(next: RamenRecipe[]) {
    try {
      storeRecipes(next);
      setSaved(next);
      setMessage('Đã cập nhật công thức trên thiết bị này.');
    } catch {
      setError('Không ghi được bộ nhớ trình duyệt. Bạn có thể sao chép liên kết.');
    }
  }
  async function verify() {
    if (busy) return;
    setError('');
    setMessage('');
    setBusy(true);
    try {
      if (!dish?.available) throw new Error('Nước dùng này chưa khả dụng. Hãy chọn món khác.');
      if (stale)
        throw new Error('Có phần thêm đã ngừng bán. Hãy bỏ phần không còn bán trước khi tiếp tục.');
      const conflict = combinationError(
        p,
        chosen.map((o) => o.name),
      );
      if (conflict) throw new Error(conflict);
      const result = await post<RamenQuote>('/public/ramen/quote', recipe);
      if (step === 5 && quote && onAdd && JSON.stringify(quote) === JSON.stringify(result)) {
        onAdd({
          ...recipe,
          quantity: 1,
          acceptedUnitPrice: result.total,
          notes: '',
          seatLabel: '',
        });
        return;
      }
      setQuote(result);
      move(5);
      if (quote && JSON.stringify(quote) !== JSON.stringify(result))
        setMessage('Thông tin món đã thay đổi. Hãy xem lại trước khi xác nhận.');
      else if (estimate !== result.total)
        setMessage('Giá vừa thay đổi. Tổng bên dưới là giá mới của quán.');
      else if (step === 5) setMessage('Đã kiểm tra lại giá và kho.');
    } catch (e) {
      setQuote(null);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const controlsDisabled = busy || !dish?.available;
  return (
    <div className="ramen-builder">
      <ol aria-label="Các bước tạo ramen">
        {stages.map((label, i) => (
          <li key={label} aria-current={i === step ? 'step' : undefined}>
            <button disabled={busy || i > step} onClick={() => move(i)}>
              <span>{i < step ? <Check size={15} aria-hidden="true" /> : i + 1}</span>
              {label}
            </button>
          </li>
        ))}
      </ol>
      <div className="ramen-body">
        <section className="ramen-steps">
          <p className="eyebrow">Bước {step + 1} / 6</p>
          <h2 ref={heading} tabIndex={-1}>
            {questions[step]}
          </h2>
          <fieldset className="ramen-inputs" disabled={busy}>
            {step === 0 && (
              <>
                <details className="recipe-library">
                  <summary>Mở công thức đã lưu ({saved.length}) hoặc dán liên kết</summary>
                  {saved.map((row, i) => (
                    <div className="row between" key={i}>
                      <button className="text-link" onClick={() => load(row)}>
                        {row.ramen.name || 'Tô mì ' + (i + 1)} ·{' '}
                        {bases.find((d) => d.id === row.dishId)?.name ?? 'Món đã ẩn'}
                      </button>
                      <button
                        className="button outline"
                        onClick={() => persist(saved.filter((_, n) => n !== i))}
                      >
                        Xóa
                      </button>
                    </div>
                  ))}
                  <label>
                    Liên kết công thức
                    <input
                      type="url"
                      maxLength={6000}
                      value={link}
                      onChange={(e) => setLink(e.target.value)}
                    />
                  </label>
                  <button
                    disabled={!link}
                    className="button outline"
                    onClick={() => load(readLink(link))}
                  >
                    Mở công thức
                  </button>
                </details>
                {!bases.length && <p>Chưa có món có nước dùng trong thực đơn.</p>}
                {recipe.dishId && !dish?.available && (
                  <p role="alert">Món trong công thức đã hết hoặc bị ẩn. Hãy chọn lại.</p>
                )}
                <div className="ramen-bases">
                  {bases.map((d) => (
                    <button
                      key={d.id}
                      disabled={!d.available}
                      aria-pressed={dish?.id === d.id}
                      onClick={() => {
                        if (d.id !== dish?.id) change(createRecipe(d));
                      }}
                    >
                      <DishVisual dish={d} />
                      <span>
                        <strong>{d.name}</strong>
                        <small>{d.broth}</small>
                      </span>
                      <b>{d.available ? money(d.price) : 'Tạm hết'}</b>
                    </button>
                  ))}
                </div>
                <small>Đổi món nền sẽ đặt lại khẩu vị và topping.</small>
              </>
            )}
            {step === 1 && (
              <>
                <Choices
                  label="Kiểu sợi"
                  values={noodleTypes}
                  current={p.noodle}
                  select={(noodle) => update({ noodle })}
                />
                <p>
                  Kiểu sợi là yêu cầu gửi bếp. Hãy hỏi nhân viên về loại mì sẵn có và thành phần
                  trước khi gọi.
                </p>
              </>
            )}
            {step === 2 && (
              <Choices
                label="Độ chín mong muốn"
                values={firmness}
                current={p.firmness}
                select={(value) => update({ firmness: value })}
              />
            )}
            {step === 3 && (
              <>
                {flavor.map(([key, label]) => (
                  <label key={key}>
                    {label} · {p[key]}/5
                    <input
                      type="range"
                      min={key === 'heat' ? 0 : 1}
                      max={5}
                      step={1}
                      value={p[key]}
                      onChange={(e) => update({ [key]: Number(e.target.value) })}
                    />
                  </label>
                ))}
                <Choices
                  label="Hành"
                  values={seasoning}
                  current={p.onion}
                  select={(onion) => update({ onion })}
                />
                <Choices
                  label="Tỏi"
                  values={seasoning}
                  current={p.garlic}
                  select={(garlic) => update({ garlic })}
                />
                <Choices
                  label="Lượng nước dùng"
                  values={quantities}
                  current={p.broth}
                  select={(broth) => update({ broth })}
                  disabled={(v) => v === 'Nhiều' && !extra('broth')}
                />
                <Choices
                  label="Kích thước phần mì"
                  values={portions}
                  current={p.portion}
                  select={(portion) => update({ portion })}
                  disabled={(v) => v === 'Lớn' && !extra('portion')}
                />
                <small>
                  Phần nhỏ và ít nước dùng giữ nguyên giá chuẩn. Phần lớn và nhiều nước dùng chỉ mở
                  khi quán có phần thêm tương ứng.
                </small>
              </>
            )}
            {step === 4 && (
              <>
                {!toppings.length && (
                  <p>Món này chưa có topping riêng. Bạn có thể tiếp tục với món gốc.</p>
                )}
                {toppings.map((o) => (
                  <label data-topping="" className="check ramen-extra" key={o.id}>
                    <input
                      type="checkbox"
                      checked={recipe.optionIds.includes(o.id)}
                      disabled={
                        (!o.active || o.manual_lock || Number(o.available_portions ?? 1) <= 0) &&
                        !recipe.optionIds.includes(o.id)
                      }
                      onChange={(e) =>
                        change({
                          ...recipe,
                          optionIds: e.target.checked
                            ? [...recipe.optionIds, o.id]
                            : recipe.optionIds.filter((id) => id !== o.id),
                        })
                      }
                    />
                    {o.name}
                    <strong>
                      {o.active && !o.manual_lock && Number(o.available_portions ?? 1) > 0
                        ? '+' + money(o.price)
                        : 'Tạm hết'}
                    </strong>
                  </label>
                ))}
                {stale && (
                  <button className="button outline" onClick={clearUnavailable}>
                    Bỏ phần đã ngừng bán
                  </button>
                )}
                <label>
                  Đặt tên cho tô mì (tùy chọn)
                  <input
                    maxLength={60}
                    value={p.name}
                    placeholder="Ví dụ: Tô mì đêm Tokyo"
                    onChange={(e) => update({ name: e.target.value })}
                  />
                </label>
              </>
            )}
            {step === 5 && quote && (
              <>
                <p className="notice">
                  Kho đủ cho một tô tại thời điểm kiểm tra. Chưa giữ nguyên liệu hoặc gửi bếp.
                </p>
                <h3>Thành phần công khai</h3>
                <p>{quote.ingredients || 'Quán chưa công bố đầy đủ thành phần món nền.'}</p>
                <h3>Dị ứng</h3>
                <p>{quote.allergens || 'Chưa có thông tin dị ứng cho món nền.'}</p>
                <p>
                  Hãy xác nhận cả loại mì và topping với nhân viên. Điều chỉnh gia vị không đảm bảo
                  loại bỏ chất gây dị ứng.
                </p>
                <p>Chuẩn bị dự kiến · {quote.preparationMinutes} phút</p>
                {!onAdd && <SavePlan recipe={recipe} quote={quote} />}
                <div className="actions">
                  <button
                    className="button outline"
                    onClick={() =>
                      persist([
                        recipe,
                        ...saved.filter((s) => JSON.stringify(s) !== JSON.stringify(recipe)),
                      ])
                    }
                  >
                    <Bookmark size={16} />
                    Lưu trên thiết bị
                  </button>
                  <button
                    className="button outline"
                    onClick={async () => {
                      const url = recipeLink(recipe);
                      setShared(url);
                      try {
                        await navigator.clipboard.writeText(url);
                        setMessage('Đã sao chép liên kết công thức.');
                      } catch {
                        setMessage('Chọn và sao chép đường dẫn bên dưới.');
                      }
                    }}
                  >
                    <Copy size={16} />
                    Chia sẻ công thức
                  </button>
                </div>
                {shared && (
                  <label>
                    Liên kết gồm tên tô mì và các lựa chọn
                    <input readOnly value={shared} onFocus={(e) => e.target.select()} />
                  </label>
                )}
                {!onAdd && (
                  <p>
                    Đưa liên kết cho nhân viên để thêm món vào bàn.{' '}
                    <Link to="/dat-ban">Đặt bàn</Link>
                  </p>
                )}
              </>
            )}
          </fieldset>
          {message && <p role="status">{message}</p>}
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            {step > 0 && (
              <button disabled={busy} className="button outline" onClick={() => move(step - 1)}>
                <ChevronLeft size={16} />
                Quay lại
              </button>
            )}
            <button
              className="button"
              disabled={controlsDisabled}
              onClick={() => (step < 4 ? move(step + 1) : void verify())}
            >
              {busy
                ? 'Đang kiểm tra…'
                : step < 4
                  ? 'Tiếp tục'
                  : step === 5 && quote && onAdd
                    ? editing
                      ? 'Cập nhật dòng nháp'
                      : 'Thêm vào nháp'
                    : step === 5
                      ? 'Kiểm tra lại'
                      : 'Kiểm tra giá và kho'}
            </button>
          </div>
        </section>
        <aside className="ramen-ticket" aria-label="Xem trước tô mì">
          {dish ? (
            <Bowl
              dish={dish}
              p={p}
              price={estimate}
              toppings={chosen.filter((o) => !extraType(o.name)).map((o) => o.name)}
            />
          ) : (
            <Soup size={46} />
          )}

          <h3>{p.name || dish?.name || 'Chọn nước dùng'}</h3>
          <p>{ramenSummary({ ...p, name: '' })}</p>
          {dish && (
            <>
              <div>
                <span>{quote?.dishName ?? dish.name}</span>
                <strong>{money(quote?.basePrice ?? dish.price)}</strong>
              </div>
              {(quote?.options ?? chosen).map((o) => (
                <div key={o.id}>
                  <span>{o.name}</span>
                  <span>+{money(o.price)}</span>
                </div>
              ))}
              <div>
                <span>Tổng phần thêm</span>
                <strong>{money(quote?.optionPrice ?? estimate - Number(dish.price))}</strong>
              </div>
              <div className="ramen-total" aria-live="polite">
                <span>{quote ? 'Tổng một tô' : 'Tạm tính'}</span>
                <strong>{stale ? 'Cần chọn lại' : money(quote?.total ?? estimate)}</strong>
              </div>
              {stale && <p role="alert">Một phần thêm không còn khả dụng. Xem lại bước topping.</p>}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
