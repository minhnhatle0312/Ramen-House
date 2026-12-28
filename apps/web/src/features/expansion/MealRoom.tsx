import { RoomAlbum } from './RoomAlbum';
import { SeatPoll, Invitation, type Place } from './SeatPoll';
import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { post, money, time } from '../../services/api/client';
import { useResource } from '../../services/api/hooks';
import type { MenuData } from '../../services/api/types';
import { DishVisual } from '../menu-gallery/DishVisual';
type Vote = {
  tableId?: string;
  mine?: boolean;
  nickname: string;
  dishes: string[];
  arrival: string;
  budget: number;
};
type Room = { title: string; times: string[]; expires: string; votes: Vote[] };
const root = '/customers/experience/plans';
function voter(token: string) {
  const id = crypto.randomUUID();
  try {
    const k = 'nhatlee.ballot.' + token;
    const previous = localStorage.getItem(k);
    if (previous) return previous;
    localStorage.setItem(k, id);
  } catch {}
  return id;
}
export function MealRoom() {
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get('room');
  return token ? <Poll token={token} key={token} /> : <Create />;
}
function Create() {
  const navigate = useNavigate();
  const [error, set] = useState(''),
    [busy, lock] = useState(false);
  return (
    <section className="section narrow">
      <h1>Hẹn nhau ăn ramen</h1>
      <p>
        Đặt tên cho buổi hẹn và đề xuất tối đa sáu khung giờ Việt Nam. Các thành viên dùng liên kết
        riêng để bình chọn món và giờ đến.
      </p>
      <form
        className="card"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          lock(true);
          try {
            const r = await post<{ token: string }>(root + '/create', {
              title: f.get('title'),
              times: f.getAll('arrival').filter(Boolean),
            });
            navigate('#room=' + r.token, { replace: true });
          } catch (err) {
            set((err as Error).message);
          } finally {
            lock(false);
          }
        }}
      >
        <label>
          Tên buổi hẹn
          <input name="title" maxLength={72} required placeholder="Bữa tối cuối tuần" />
        </label>
        <div className="score-grid">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <label key={n}>
              Giờ gợi ý {n}
              <input type="datetime-local" name="arrival" required={n === 1} />
            </label>
          ))}
        </div>
        <p>
          Phòng có hiệu lực 14 ngày. Bất kỳ ai có liên kết đều xem được phiếu. Hãy dùng biệt danh và
          tránh ghi thông tin riêng.
        </p>
        {error && <p role="alert">{error}</p>}
        <button className="button" disabled={busy}>
          Tạo phòng hẹn
        </button>
      </form>
    </section>
  );
}
function Poll({ token }: { token: string }) {
  const menu = useResource<MenuData>('/public/menu');
  const floor = useResource<{ tables: Place[] }>('/customers/experience/room');
  const [table, setTable] = useState<string>();
  const [id] = useState(() => voter(token));
  const [data, show] = useState<Room>(),
    [busy, lock] = useState(false),
    [error, set] = useState(''),
    [note, notify] = useState('');
  const version = useRef(0),
    sending = useRef(false);
  async function refresh(vote?: Vote | null) {
    if (sending.current) return;
    const seq = ++version.current;
    if (vote !== undefined) {
      lock(true);
      sending.current = true;
    }
    try {
      const result = await post<Room>(root, { token, voter: id, vote });
      if (version.current === seq) {
        show(result);
        set('');
        if (vote !== undefined) notify(vote ? 'Đã cập nhật phiếu.' : 'Đã rút phiếu.');
      }
    } catch (e) {
      if (seq === version.current) set((e as Error).message);
    } finally {
      if (vote !== undefined) {
        lock(false);
        sending.current = false;
      }
    }
  }
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 15000);
    return () => {
      clearInterval(timer);
      version.current++;
    };
  }, [token]);
  if (!data)
    return (
      <div className="section">
        {error || 'Đang mở phòng…'} <Link to="/hen-nhom">Tạo phòng khác</Link>
      </div>
    );
  const mine = data.votes.find((v) => v.mine);
  const results = data.times
    .map((date) => ({ date, votes: data.votes.filter((v) => v.arrival === date).length }))
    .sort((a, b) => b.votes - a.votes);
  const dishes = (menu.data?.dishes ?? [])
    .map((d) => ({ ...d, votes: data.votes.filter((v) => v.dishes.includes(d.id)).length }))
    .sort((a, b) => b.votes - a.votes);
  const price = dishes.reduce((n, d) => n + (d.votes ? +d.price : 0), 0);
  const budget = data.votes.reduce((sum, v) => sum + v.budget, 0);
  const arrival = results[0]!.date;
  const tables = (floor.data?.tables ?? [])
    .map((t) => ({ ...t, votes: data.votes.filter((v) => v.tableId === t.id).length }))
    .sort((a, b) => b.votes - a.votes);
  const best = tables.find((t) => t.votes > 0 && t.capacity >= data.votes.length);
  return (
    <section className="section">
      <div className="chapter">
        <div className="chapter-text">
          <small>約束　/　HẸN NHÓM</small>
          <h1>{data.title}</h1>
          <p>
            {data.votes.length}/30 người · Hết hạn {time(data.expires)}
          </p>
          <button
            className="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(location.href);
                notify('Đã sao chép liên kết mời.');
              } catch {
                notify('Hãy sao chép địa chỉ trang trên thanh trình duyệt.');
              }
            }}
          >
            Sao chép liên kết mời
          </button>
          <Invitation title={data.title} />
          <p>
            Ai có liên kết đều có thể xem biệt danh, món, giờ và ngân sách. Phiếu dự kiến chưa giữ
            bàn hay gửi món.
          </p>
        </div>
        <div className="chapter-art">
          <img src="/images/lanterns.jpg" alt="Đèn trước quán" />
        </div>
      </div>
      <RoomAlbum key={token} token={token} voter={id} member={!!mine} />
      <div className="two-columns">
        <form
          key={mine ? 'old' : 'new'}
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void refresh({
              tableId: (table ?? mine?.tableId) || undefined,
              nickname: String(f.get('nickname')),
              budget: Number(f.get('budget')),
              arrival: String(f.get('arrival')),
              dishes: f.getAll('dish').map(String),
            });
          }}
        >
          <h2>Phiếu của bạn</h2>
          <SeatPoll tables={tables} select={setTable} choice={table ?? mine?.tableId ?? ''} />
          {floor.error && <p>Chưa tải được danh sách bàn.</p>}
          <label>
            Biệt danh
            <input name="nickname" required maxLength={30} defaultValue={mine?.nickname} />
          </label>
          <label>
            Ngân sách của bạn (đ)
            <input
              type="number"
              required
              min={0}
              max={100000000}
              name="budget"
              defaultValue={mine?.budget ?? 150000}
            />
          </label>
          <label>
            Giờ đến
            <select name="arrival" defaultValue={mine?.arrival}>
              {data.times.map((t) => (
                <option key={t} value={t}>
                  {time(t + ':00+07:00')}
                </option>
              ))}
            </select>
          </label>
          {dishes.map((d) => (
            <label className="check" key={d.id}>
              <input
                type="checkbox"
                name="dish"
                value={d.id}
                defaultChecked={mine?.dishes.includes(d.id)}
              />
              {d.name} · {money(d.price)} {d.available ? '' : '· Tạm hết'}
            </label>
          ))}
          <small>Chọn từ 1 đến 12 món. Phiếu của bạn được nhận diện trên thiết bị này.</small>
          <div className="actions">
            <button className="button" disabled={busy || !dishes.length}>
              Lưu phiếu
            </button>
            {mine && (
              <button
                type="button"
                className="text-link"
                disabled={busy}
                onClick={() => {
                  setTable('');
                  void refresh(null);
                }}
              >
                Rút phiếu
              </button>
            )}
          </div>
          <p role="status">{error || menu.error || note}</p>
        </form>
        <div className="card">
          <h2>Kết quả tạm thời</h2>
          {tables
            .filter((t) => t.votes)
            .map((t) => (
              <p key={t.id}>
                {t.area} / {t.code} · {t.votes} phiếu · {t.capacity} chỗ
              </p>
            ))}
          {best && <p>Ưu tiên bàn đủ chỗ được chọn nhiều nhất · {best.code}</p>}
          {results.map((r) => (
            <p key={r.date}>
              {time(r.date + ':00+07:00')} · {r.votes} phiếu
            </p>
          ))}
          {dishes
            .filter((d) => d.votes)
            .map((d) => (
              <div className="poll-dish" key={d.id}>
                <DishVisual dish={d} />
                <Link to={'/thuc-don/' + d.slug}>
                  {d.name} · {d.votes} phiếu
                </Link>
              </div>
            ))}
          {data.votes.length > 0 && (
            <>
              <p>
                Ngân sách nhóm {money(budget)}. Nếu gọi một phần mỗi món được chọn, tổng giá niêm
                yết là {money(price)}, khoảng {money(price / data.votes.length)} mỗi người.
              </p>
              <p>
                {price > budget
                  ? 'Vượt ngân sách ' + money(price - budget)
                  : 'Còn lại ' + money(budget - price)}
              </p>
              <details>
                <summary>Phiếu trong phòng</summary>
                {data.votes.map((v, i) => (
                  <p key={i}>
                    {v.nickname} · Nếu gọi riêng{' '}
                    {money(
                      dishes
                        .filter((d) => v.dishes.includes(d.id))
                        .reduce((s, d) => s + Number(d.price), 0),
                    )}{' '}
                    / {money(v.budget)} · {time(v.arrival + ':00+07:00')} ·{' '}
                    {dishes
                      .filter((d) => v.dishes.includes(d.id))
                      .map((d) => d.name)
                      .join(', ')}
                  </p>
                ))}
              </details>
              <Link
                className="button"
                to={
                  '/dat-ban?when=' +
                  encodeURIComponent(arrival) +
                  '&guests=' +
                  data.votes.length +
                  (best ? '&table=' + best.id : '')
                }
              >
                Kiểm tra giờ được chọn nhiều nhất
              </Link>
            </>
          )}
          <p>
            <Link to="/kham-pha-3d">Xem bàn trong quán 3D →</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
