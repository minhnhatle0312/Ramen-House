import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useResource, useAction } from '../../../services/api/hooks';
import { ApiError, post, money, normalize } from '../../../services/api/client';
import type { SessionData, MenuData, Dish, DraftLine } from '../../../services/api/types';
import { Feedback } from '../../../components/feedback/Feedback';
import { TransferPanel } from '../../../features/order-composer/TransferPanel';
import { useDraft } from '../../../features/order-composer/useDraft';
import { CancellationRequests } from '../../../features/order-composer/CancellationRequests';
import { DishVisual } from '../../../features/menu-gallery/DishVisual';
import { ramenSummary } from '@nhatlee/contracts';
import { RamenOrderDialog } from '../../../features/ramen-customizer/RamenOrderDialog';
import { QrReview } from '../../../features/qr-ordering/Orders';

const states: Record<string, string> = {
  waiting: 'Chờ nhận',
  cooking: 'Đang nấu',
  ready: 'Sẵn sàng',
  served: 'Đã bưng',
  cancelled: 'Đã hủy',
};
export function OrderPage() {
  const { id } = useParams();
  return <OrderEditor key={id} />;
}
function OrderEditor() {
  const { id } = useParams(),
    r = useResource<SessionData>(`/sessions/${id}`),
    menu = useResource<MenuData>('/menu'),
    a = useAction();
  const draft = useDraft(id, r.data?.draft);
  const { lines } = draft;
  const [editing, setEditing] = useState<number | null>(null);
  const [ramenIndex, setRamenIndex] = useState<number | 'new' | null>(null);
  const [category, setCategory] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const [prices, setPrices] = useState<
    { index: number; name: string; oldPrice: number; newPrice: number }[]
  >([]);
  const [search, setSearch] = useState(''),
    [dish, setDish] = useState<Dish | null>(null),
    [options, setOptions] = useState<string[]>([]),
    [qty, setQty] = useState(1),
    [notes, setNotes] = useState(''),
    [seat, setSeat] = useState('');
  const send = useRef<{ key: string; version?: number }>({ key: crypto.randomUUID() });
  const dialog = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!dish) return;
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.querySelector<HTMLElement>('button,input,textarea')?.focus();
    return () => previous?.focus();
  }, [dish]);
  useEffect(() => {
    if (!uncertain) return;
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    const links = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('a[href]')) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', guard);
    document.addEventListener('click', links, true);
    return () => {
      window.removeEventListener('beforeunload', guard);
      document.removeEventListener('click', links, true);
    };
  }, [uncertain]);
  function changeDraft(next: DraftLine[]) {
    if (uncertain) return;
    draft.change(next);
    setPrices([]);
    send.current = { key: crypto.randomUUID() };
  }
  async function saveDraft() {
    return draft.save();
  }
  const [showTransfer, setShowTransfer] = useState(false);
  useEffect(() => {
    const refresh = () => {
      void r.reload();
    };
    window.addEventListener('nhatlee:session-refresh', refresh);
    return () => window.removeEventListener('nhatlee:session-refresh', refresh);
  }, [r.reload]);
  const total = lines.reduce((s, l) => s + l.acceptedUnitPrice * l.quantity, 0);
  const names = r.data?.tables
    .filter((t) => !t.detached_at)
    .map((t) => t.code)
    .join(', ');
  return (
    <>
      <div className="page-heading row between">
        <div>
          <p className="eyebrow">PHIÊN PHỤC VỤ · {r.data?.session.guest_count} KHÁCH</p>
          <h1>Bàn {names || r.data?.tables[0]?.code}</h1>
        </div>
        <div className="actions">
          <Link
            className="button outline"
            to="/phuc-vu/so-do"
            onClick={(event) => {
              if (uncertain) event.preventDefault();
            }}
          >
            Sơ đồ bàn
          </Link>
          {r.data?.session.status === 'open' && (
            <button
              className="button outline"
              disabled={a.busy || uncertain}
              onClick={() =>
                void a.run(async () => {
                  await saveDraft();
                  setShowTransfer(!showTransfer);
                }, '')
              }
            >
              Chuyển / ghép bàn
            </button>
          )}
          {r.data?.session.status === 'open' && (
            <Link
              className="button"
              to={'/thu-ngan/phien/' + id}
              onClick={(event) => {
                if (uncertain) event.preventDefault();
              }}
            >
              Tạm tính
            </Link>
          )}
        </div>
      </div>
      <Feedback
        error={a.error || draft.error || r.error || menu.error}
        message={a.message}
        loading={r.loading}
      />
      {id && menu.data && r.data?.session.status === 'open' && (
        <QrReview id={id} menu={menu.data} reload={r.reload} />
      )}
      {uncertain && (
        <p role="alert">
          Chưa nhận được xác nhận gửi bếp. Bấm “Thử lại lần gửi” để tra lại cùng yêu cầu; tạm khóa
          sửa nháp.
        </p>
      )}
      {showTransfer && r.data && id && (
        <TransferPanel
          sessionId={id}
          version={r.data.session.version}
          onClose={() => setShowTransfer(false)}
        />
      )}{' '}
      {r.data?.session.status === 'open' && (
        <div className="order-layout">
          <section>
            <button
              className="button ramen-entry"
              disabled={!menu.data || !r.data.draft || a.busy || uncertain || lines.length >= 100}
              onClick={() => setRamenIndex('new')}
            >
              Tự tạo ramen / Nhập công thức
            </button>
            <label>
              Tìm món
              <input
                placeholder="Tên món, không cần dấu…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <div className="menu-category-tabs" role="group" aria-label="Danh mục gọi món">
              <button aria-pressed={!category} onClick={() => setCategory('')}>
                Tất cả món
              </button>
              {menu.data?.categories.map((item) => (
                <button
                  key={item.id}
                  aria-pressed={category === item.id}
                  onClick={() => setCategory(item.id)}
                >
                  {item.name}
                </button>
              ))}
            </div>
            <div className="order-menu">
              {menu.data?.dishes
                .filter(
                  (d) =>
                    (!category || d.category_id === category) &&
                    normalize(d.name + ' ' + d.broth).includes(normalize(search)),
                )
                .map((d) => (
                  <button
                    key={d.id}
                    className="order-menu-item"
                    disabled={!d.available || a.busy || uncertain || !r.data?.draft}
                    onClick={() => {
                      setEditing(null);
                      setDish(d);
                      setOptions([]);
                      setQty(1);
                      setNotes('');
                      setSeat('');
                    }}
                  >
                    <DishVisual dish={d} />
                    <span className="eyebrow">{d.category_name}</span>
                    <strong>{d.name}</strong>
                    <span>{money(d.price)}</span>
                    <small>
                      {d.available ? `Có thể bán ${d.available_portions} phần` : 'Tạm hết'}
                    </small>
                  </button>
                ))}
            </div>
          </section>
          <section className="card order-draft">
            <div className="row between">
              <h2>Lượt gọi mới</h2>
              <span className="badge">Bản nháp</span>
            </div>
            {!lines.length && <p className="empty">Chọn món để bắt đầu lượt gọi.</p>}
            {lines.map((l, n) => (
              <div className="draft-line" key={n}>
                <div>
                  <strong>{menu.data?.dishes.find((d) => d.id === l.dishId)?.name ?? 'Món'}</strong>
                  <small>
                    {l.optionIds
                      .map(
                        (o) =>
                          menu.data?.dishes
                            .find((d) => d.id === l.dishId)
                            ?.options.find((option) => option.id === o)?.name,
                      )
                      .join(', ')}{' '}
                    {l.notes}
                    {l.ramen && <span className="ramen-line">{ramenSummary(l.ramen)}</span>}
                  </small>
                  <small>{l.seatLabel && `Vị trí ${l.seatLabel}`}</small>
                </div>
                <div className="draft-quantity">
                  <span className="quantity-stepper">
                    <button
                      aria-label={`Bớt một phần dòng ${n + 1}`}
                      disabled={a.busy || uncertain || l.quantity <= 1}
                      onClick={() =>
                        changeDraft(
                          lines.map((line, index) =>
                            index === n ? { ...line, quantity: line.quantity - 1 } : line,
                          ),
                        )
                      }
                    >
                      −
                    </button>
                    <span>{l.quantity}</span>
                    <button
                      aria-label={`Thêm một phần dòng ${n + 1}`}
                      disabled={a.busy || uncertain || l.quantity >= 50}
                      onClick={() =>
                        changeDraft(
                          lines.map((line, index) =>
                            index === n ? { ...line, quantity: line.quantity + 1 } : line,
                          ),
                        )
                      }
                    >
                      +
                    </button>
                  </span>
                  <strong>{money(l.acceptedUnitPrice * l.quantity)}</strong>
                </div>
                <button
                  disabled={a.busy || uncertain}
                  className="button ghost"
                  onClick={() => {
                    if (l.ramen) {
                      setRamenIndex(n);
                      return;
                    }
                    const selected = menu.data?.dishes.find((d) => d.id === l.dishId);
                    if (!selected) return;
                    setEditing(n);
                    setDish(selected);
                    setOptions(l.optionIds);
                    setQty(l.quantity);
                    setNotes(l.notes);
                    setSeat(l.seatLabel);
                  }}
                >
                  Sửa
                </button>
                <button
                  disabled={a.busy || uncertain}
                  aria-label="Xóa dòng nháp"
                  className="button ghost"
                  onClick={() => changeDraft(lines.filter((_, index) => index !== n))}
                >
                  Xóa
                </button>
              </div>
            ))}
            <div className="row between draft-total">
              <span>Tạm tính lượt mới</span>
              <strong>{money(total)}</strong>
            </div>
            <div className="actions">
              <button
                className="button outline"
                disabled={a.busy || uncertain}
                onClick={() =>
                  void a.run(async () => {
                    await saveDraft();
                  }, 'Đã lưu nháp lên máy chủ.')
                }
              >
                Lưu nháp
              </button>
              <button
                className="button"
                disabled={a.busy || !lines.length}
                onClick={() =>
                  void a.run(async () => {
                    if (send.current.version === undefined) {
                      const review = await post<{ prices: typeof prices }>(
                        `/orders/${id}/review-prices`,
                        { lines },
                      );
                      const changed = review.prices.filter(
                        (price) => price.oldPrice !== price.newPrice,
                      );
                      if (changed.length) {
                        setPrices(changed);
                        return;
                      }
                      send.current.version = await saveDraft();
                    }
                    setUncertain(true);
                    try {
                      await post(
                        `/orders/${id}/submit`,
                        { draftVersion: send.current.version },
                        send.current.key,
                      );
                    } catch (error) {
                      if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
                        setUncertain(false);
                        send.current = { key: crypto.randomUUID() };
                      }
                      throw error;
                    }
                    setUncertain(false);
                    draft.submitted();
                    send.current = { key: crypto.randomUUID() };
                    await r.reload();
                    await menu.reload();
                  }, '')
                }
              >
                {uncertain ? 'Thử lại lần gửi' : 'Gửi bếp'}
              </button>
            </div>
            <p role="status">{draft.status}</p>
            {!!prices.length && (
              <section aria-label="Xác nhận giá thay đổi">
                <h3>Giá đã thay đổi</h3>
                {prices.map((price) => (
                  <p key={price.index}>
                    Dòng {price.index + 1} · {price.name}: {money(price.oldPrice)} →{' '}
                    {money(price.newPrice)}
                  </p>
                ))}
                <button
                  className="button"
                  disabled={a.busy || uncertain}
                  onClick={() => {
                    changeDraft(
                      lines.map((line, index) => ({
                        ...line,
                        acceptedUnitPrice:
                          prices.find((price) => price.index === index)?.newPrice ??
                          line.acceptedUnitPrice,
                      })),
                    );
                  }}
                >
                  Đồng ý giá mới và cập nhật nháp
                </button>
                <p>Kiểm tra lại nháp rồi bấm Gửi bếp.</p>
              </section>
            )}
          </section>
        </div>
      )}
      {ramenIndex !== null && menu.data && r.data?.session.status === 'open' && (
        <RamenOrderDialog
          dishes={menu.data.dishes}
          line={ramenIndex === 'new' ? undefined : lines[ramenIndex]}
          onClose={() => setRamenIndex(null)}
          onSave={(line) => {
            changeDraft(
              ramenIndex === 'new'
                ? [...lines, line]
                : lines.map((item, i) => (i === ramenIndex ? line : item)),
            );
            setRamenIndex(null);
          }}
        />
      )}
      {dish && (
        <div className="modal-backdrop" onClick={() => setDish(null)}>
          <section
            ref={dialog}
            className="modal card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dish-dialog-title"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setDish(null);
              if (e.key === 'Tab') {
                const controls = Array.from(
                  e.currentTarget.querySelectorAll<HTMLElement>(
                    'button:not(:disabled),input:not(:disabled),textarea:not(:disabled),[tabindex="0"]',
                  ),
                );
                const first = controls[0],
                  last = controls[controls.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                  e.preventDefault();
                  last?.focus();
                }
                if (!e.shiftKey && document.activeElement === last) {
                  e.preventDefault();
                  first?.focus();
                }
              }
            }}
          >
            <div className="row between">
              <h2 id="dish-dialog-title">{dish.name}</h2>
              <button className="button ghost" onClick={() => setDish(null)}>
                Đóng
              </button>
            </div>
            <p>{dish.allergens}</p>
            {dish.options
              .filter((o) => o.active)
              .map((o) => (
                <label className="check" key={o.id}>
                  <input
                    type="checkbox"
                    checked={options.includes(o.id)}
                    onChange={(e) =>
                      setOptions(
                        e.target.checked ? [...options, o.id] : options.filter((id) => id !== o.id),
                      )
                    }
                  />
                  {o.name} +{money(o.price)}
                </label>
              ))}
            <label>
              Số phần có cùng tùy chọn
              <input
                autoFocus
                type="number"
                min={1}
                max={50}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
              />
            </label>
            <label>
              Ghế / vị trí
              <input value={seat} onChange={(e) => setSeat(e.target.value)} />
            </label>
            <label>
              Ghi chú chế biến / dị ứng
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
            <button
              className="button full"
              disabled={
                a.busy ||
                uncertain ||
                !Number.isInteger(qty) ||
                qty < 1 ||
                qty > 50 ||
                (editing === null && lines.length >= 100) ||
                options.length > 20 ||
                notes.length > 1000 ||
                seat.length > 30
              }
              onClick={() => {
                const nextLine: DraftLine = {
                  dishId: dish.id,
                  quantity: qty,
                  optionIds: options,
                  notes,
                  seatLabel: seat,
                  acceptedUnitPrice:
                    Number(dish.price) +
                    dish.options
                      .filter((o) => options.includes(o.id))
                      .reduce((s, o) => s + Number(o.price), 0),
                };
                changeDraft(
                  editing === null
                    ? [...lines, nextLine]
                    : lines.map((line, index) => (index === editing ? nextLine : line)),
                );
                setDish(null);
              }}
            >
              {editing === null ? 'Thêm vào nháp' : 'Lưu thay đổi dòng'} ·{' '}
              {money(
                qty *
                  (Number(dish.price) +
                    dish.options
                      .filter((option) => options.includes(option.id))
                      .reduce((sum, option) => sum + Number(option.price), 0)),
              )}
            </button>
          </section>
        </div>
      )}
      <section className="card">
        <div className="row between">
          <h2>Các lượt đã gửi</h2>
          <button className="button ghost" onClick={() => void r.reload()}>
            Cập nhật tiến độ
          </button>
        </div>
        {r.data?.lines.map((l) => (
          <article className="submitted-line" key={l.id}>
            <div className="row between">
              <h3>
                Lượt {l.batch_no} · {l.name_snapshot}
              </h3>
              <strong>
                {l.quantity} × {money(Number(l.base_price) + Number(l.option_price))}
              </strong>
            </div>
            <p>
              {l.options_snapshot.map((o) => o.name).join(', ')} {l.notes}
            </p>
            <div className="pills">
              {l.tasks.map((t) => (
                <span key={t.id} className={`badge ${t.state === 'served' ? 'green' : ''}`}>
                  Phần {t.portion_index} · {states[t.state]}
                </span>
              ))}
            </div>
          </article>
        ))}
        {!r.data?.lines.length && <p className="empty">Chưa gửi món tới bếp.</p>}
      </section>
      {id && r.data?.session.status === 'open' && (
        <CancellationRequests sessionId={id} lines={r.data.lines} />
      )}
    </>
  );
}
