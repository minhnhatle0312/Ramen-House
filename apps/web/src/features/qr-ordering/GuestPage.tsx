import { OrderJourney } from '../../scenes/OrderJourney';
import { PlannedDish } from '../../experience/MealPlan';
import { flyToCart } from '../../animations/feedback';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError, post, money, normalize } from '../../services/api/client';
import { useResource, useAction } from '../../services/api/hooks';
import type { Dish, DraftLine, MenuData } from '../../services/api/types';
import { Feedback } from '../../components/feedback/Feedback';
import { DishVisual } from '../menu-gallery/DishVisual';
import { GroupPanel, Tracking, type Group } from './Group';
import { Support } from './Support';
import type { SupportRequest } from '@nhatlee/contracts';
import { useStream } from '../realtime/stream';
import { Line, type Order } from './Orders';

type Guest = {
  token: string;
  code: string;
  expiresAt: string;
  lines: DraftLine[];
  key: string;
  pending: boolean;
  moving?: boolean;
};
const storage = 'nhatlee-qr-v1';
const menuPath = '/tai-ban/thuc-don',
  cartPath = '/tai-ban/gio-hang';

function save(g: Guest) {
  sessionStorage.setItem(storage, JSON.stringify(g));
}
function emptyCart() {
  return { lines: [], key: crypto.randomUUID(), pending: false, moving: false };
}
export function GuestPage() {
  const { tableCode } = useParams();
  const navigate = useNavigate();
  const action = useAction();
  const [pin, setPin] = useState('');
  const guest: Guest | null = JSON.parse(sessionStorage.getItem(storage) ?? 'null');
  if (tableCode)
    return (
      <form
        className="qr-page qr-box"
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(async () => {
            const joined = await post<Guest>('/public/qr/join', { code: tableCode, pin });
            save({ ...joined, ...emptyCart() });
            navigate(menuPath, { replace: true });
          }, '');
        }}
      >
        <p className="eyebrow">GỌI MÓN TẠI BÀN</p>
        <h1>Bàn {tableCode}</h1>
        <label>
          Mã phiên do nhân viên cung cấp
          <input
            required
            minLength={8}
            maxLength={8}
            autoComplete="off"
            value={pin}
            onChange={(e) => setPin(e.target.value.toUpperCase())}
          />
        </label>
        <Feedback error={action.error} />
        <button disabled={action.busy} className="button">
          Tham gia bàn
        </button>
        {guest?.code === tableCode && <Link to={cartPath}>Quay lại giỏ hiện tại</Link>}
      </form>
    );
  return guest ? (
    <AtTable key={guest.token} initial={guest} />
  ) : (
    <p className="qr-page">Vui lòng quét mã QR trên bàn để bắt đầu.</p>
  );
}
function AtTable({ initial }: { initial: Guest }) {
  const [g, setGuest] = useState(initial);
  const [history, setHistory] = useState<Order[]>();
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(false);
  const [search, setSearch] = useState('');
  const menu = useResource<MenuData>('/public/menu');
  const a = useAction();
  const path = useLocation().pathname;
  const cart = path === cartPath,
    grouping = path === '/tai-ban/nhom',
    tracking = path === '/tai-ban/don-hang';
  const [group, setGroup] = useState<Group | null>(null);
  const [requests, setRequests] = useState<SupportRequest[]>([]);
  const bill = path === '/tai-ban/thanh-toan' || path === '/tai-ban/chia-tien',
    support = path === '/tai-ban/ho-tro' || bill;
  function act(body: object, message: string) {
    void a.run(async () => {
      try {
        await api('/public/qr/group', {
          method: 'POST',
          headers: { 'X-Guest-Token': g.token },
          body: JSON.stringify(body),
        });
      } finally {
        setRefresh((v) => v + 1);
      }
    }, message);
  }
  const [refresh, setRefresh] = useState(0);
  const connection = useStream((types) => {
    setRefresh((v) => v + 1);
    if (types.includes('menu') || types.includes('sync')) void menu.reload();
  }, g.token);
  useEffect(() => {
    let live = true;
    async function load() {
      try {
        const data = await api<{
          orders: Order[];
          group: Group | null;
          requests: SupportRequest[];
        }>('/public/qr/mine', {
          headers: { 'X-Guest-Token': g.token },
        });
        if (live) {
          setHistory(data.orders);
          setGroup(data.group);
          setRequests(data.requests);
          setError('');
        }
      } catch (e) {
        if (live) {
          setError((e as Error).message);
          if (e instanceof ApiError && e.status === 401) setExpired(true);
        }
      }
    }
    void load();
    return () => {
      live = false;
    };
  }, [g.token, refresh]);
  function update(next: Guest) {
    save(next);
    setGuest(next);
  }
  function change(lines: DraftLine[]) {
    update({ ...g, ...emptyCart(), lines });
  }
  async function send(moving = false) {
    update({ ...g, moving, pending: true });
    try {
      await api(moving ? '/public/qr/group' : '/public/qr/orders', {
        method: 'POST',
        headers: { 'X-Guest-Token': g.token, 'Idempotency-Key': g.key },
        body: JSON.stringify(
          moving ? { action: 'add', key: g.key, lines: g.lines } : { lines: g.lines },
        ),
      });
      update({ ...g, ...emptyCart() });
      setRefresh((v) => v + 1);
    } catch (e) {
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
        update({ ...g, moving: false, pending: false });
        if (e.status === 401) setExpired(true);
        void menu.reload();
      }
      throw e;
    }
  }
  const count = g.lines.reduce((s, l) => s + l.quantity, 0);
  const ready = [...(history ?? []), ...(group?.orders ?? [])].reduce(
    (n, order) => n + order.states.filter((state) => state === 'ready').length,
    0,
  );
  const total = g.lines.reduce((s, l) => s + l.quantity * l.acceptedUnitPrice, 0);
  const dishes = menu.data?.dishes.filter(
    (d) => d.available && normalize(d.name + ' ' + d.category_name).includes(normalize(search)),
  );
  if (expired)
    return (
      <div className="qr-page qr-box">
        <h1>Phiên đã kết thúc</h1>
        <Link to={'/ban/' + encodeURIComponent(g.code)}>Nhập lại mã phiên bàn {g.code}</Link>
      </div>
    );
  return (
    <section className="qr-page">
      <p className="eyebrow">
        BÀN {g.code} · {connection}
      </p>
      <h1>
        {support
          ? bill
            ? 'Yêu cầu thanh toán'
            : 'Gọi nhân viên'
          : grouping
            ? 'Gọi món nhóm'
            : tracking
              ? 'Theo dõi đơn'
              : cart
                ? 'Giỏ của bạn'
                : 'Thực đơn tại bàn'}
      </h1>
      <nav className="actions">
        <Link className="button outline" to="/tai-ban/chia-tien">
          Chia tiền
        </Link>
        <Link className="button outline" to="/thanh-vien">
          Thành viên · Gọi lại
        </Link>
        <Link className={'button ' + (path === menuPath ? '' : 'outline')} to={menuPath}>
          Thực đơn
        </Link>
        <Link className={'button ' + (cart ? '' : 'outline')} to={cartPath}>
          Giỏ ({count}) · {money(total)}
        </Link>
        <Link className={'button ' + (grouping ? '' : 'outline')} to="/tai-ban/nhom">
          Nhóm{group ? ' (' + group.items.length + ')' : ''}
        </Link>
        <Link className={'button ' + (tracking ? '' : 'outline')} to="/tai-ban/don-hang">
          Theo dõi đơn
        </Link>
        <Link className={'button ' + (support && !bill ? '' : 'outline')} to="/tai-ban/ho-tro">
          Hỗ trợ
        </Link>
        <Link className={'button ' + (bill ? '' : 'outline')} to="/tai-ban/thanh-toan">
          Thanh toán
        </Link>
      </nav>
      {ready > 0 && (
        <div className="qr-box" role="status">
          <strong>{ready} phần đã sẵn sàng, đang chờ nhân viên bưng ra.</strong>
          {!tracking && <Link to="/tai-ban/don-hang">Xem phần món</Link>}
        </div>
      )}
      <Feedback
        loading={(!history && !error) || menu.loading}
        error={error || a.error || menu.error}
        message={a.message}
      />
      {g.pending && (
        <p role="alert">
          Đang chờ kết quả. Nếu mất kết nối, hãy thử lại trong giỏ với cùng yêu cầu.
        </p>
      )}
      {support && history && (
        <Support
          key={path}
          split={path === '/tai-ban/chia-tien'}
          bill={bill}
          requests={requests}
          token={g.token}
          reload={() => setRefresh((v) => v + 1)}
        />
      )}
      {!support &&
        menu.data &&
        history &&
        (grouping ? (
          <GroupPanel group={group} menu={menu.data} busy={a.busy} code={g.code} act={act} />
        ) : tracking ? (
          <>
            <OrderJourney
              orders={[
                ...new Map([...history, ...(group?.orders ?? [])].map((o) => [o.id, o])).values(),
              ]}
              offline={!!error}
            />
            <Tracking orders={group?.orders ?? []} menu={menu.data} />
            <Tracking orders={history} menu={menu.data} />
            {!history.length && !group?.orders.length && <p>Bạn chưa gửi đơn nào.</p>}
          </>
        ) : cart ? (
          <div className="qr-box">
            {g.lines.length === 0 ? (
              <p>Giỏ đang trống. Chọn món trong thực đơn để gọi thêm.</p>
            ) : (
              <>
                {g.lines.map((line, i) => (
                  <article className="qr-box" key={i}>
                    <Line line={line} menu={menu.data!} />
                    <div className="actions">
                      {[-1, 1].map((n) => (
                        <button
                          key={n}
                          className="button outline"
                          disabled={g.pending || line.quantity + n < 1 || line.quantity + n > 50}
                          aria-label={(n === 1 ? 'Tăng' : 'Giảm') + ' dòng ' + (i + 1)}
                          onClick={() =>
                            change(
                              g.lines.map((l, j) =>
                                j === i ? { ...l, quantity: l.quantity + n } : l,
                              ),
                            )
                          }
                        >
                          {n === 1 ? '+' : '−'}
                        </button>
                      ))}
                      <button
                        disabled={g.pending}
                        className="button outline"
                        onClick={() => change(g.lines.filter((_, j) => i !== j))}
                      >
                        Xóa
                      </button>
                    </div>
                  </article>
                ))}
                <strong>Tạm tính {money(total)}</strong>
                {!g.moving && (
                  <button
                    className="button"
                    disabled={a.busy}
                    onClick={() =>
                      void a.run(() => send(), 'Đã gửi yêu cầu. Vui lòng chờ nhân viên xác nhận.')
                    }
                  >
                    {g.pending ? 'Thử gửi lại' : 'Gửi yêu cầu gọi món'}
                  </button>
                )}
                {group && (!g.pending || g.moving) && (
                  <button
                    className="button outline"
                    disabled={a.busy}
                    onClick={() =>
                      void a.run(() => send(true), 'Đã chuyển sang giỏ chung. Mở Nhóm để chia món.')
                    }
                  >
                    {g.moving ? 'Thử chuyển lại' : 'Chuyển giỏ sang nhóm'}
                  </button>
                )}
              </>
            )}
            {history.length > 0 && <h2>Lượt gọi của bạn</h2>}
            <Tracking orders={history} menu={menu.data} />
          </div>
        ) : (
          <>
            <PlannedDish
              busy={g.pending || g.lines.length >= 30}
              onAdd={(l) => change([...g.lines, l])}
            />
            <input
              type="search"
              aria-label="Tìm món tại bàn"
              placeholder="Tìm món hoặc nhóm món"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="qr-grid">
              {dishes?.map((d) => (
                <Choice
                  key={d.id}
                  dish={d}
                  disabled={g.pending || g.lines.length >= 30}
                  add={(l) => change([...g.lines, l])}
                />
              ))}
            </div>
            {!dishes?.length && <p>Không có món phù hợp đang bán.</p>}
          </>
        ))}
    </section>
  );
}
function Choice({
  dish,
  add,
  disabled,
}: {
  dish: Dish;
  add: (line: DraftLine) => void;
  disabled: boolean;
}) {
  const [ids, setIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const options = dish.options.filter(
    (o) => o.active && !o.manual_lock && Number(o.available_portions ?? 1) > 0,
  );
  const price =
    Number(dish.price) +
    options.reduce((s, o) => (ids.includes(o.id) ? s + Number(o.price) : s), 0);
  return (
    <article className="qr-box">
      <div className="qr-photo">
        <DishVisual dish={dish} />
      </div>
      <h2>{dish.name}</h2>
      {dish.allergens && <small>Dị ứng · {dish.allergens}</small>}
      {options.map((o) => (
        <label key={o.id}>
          <input
            type="checkbox"
            checked={ids.includes(o.id)}
            onChange={(e) =>
              setIds(e.target.checked ? [...ids, o.id] : ids.filter((id) => id !== o.id))
            }
          />{' '}
          {o.name} +{money(o.price)}
        </label>
      ))}
      <label>
        Ghi chú
        <input
          maxLength={500}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ví dụ, ít hành"
        />
      </label>
      <button
        className="button"
        disabled={disabled}
        onClick={(event) => {
          add({
            dishId: dish.id,
            quantity: 1,
            notes,
            optionIds: ids,
            acceptedUnitPrice: price,
            seatLabel: '',
          });
          flyToCart(event.currentTarget);
          setNotes('');
          setIds([]);
        }}
      >
        Thêm vào giỏ · {money(price)}
      </button>
    </article>
  );
}
