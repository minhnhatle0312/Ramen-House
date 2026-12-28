import { TierPreview } from './TierPreview';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { RamenRecipe } from '@nhatlee/contracts';
import { readSaved, recipeLink, storeRecipes } from '../ramen-customizer/recipes';
import { favoriteKey, isFavorite } from '../menu-gallery/explore';
import { useResource } from '../../services/api/hooks';
import { money, post, time } from '../../services/api/client';
import type { MenuData } from '../../services/api/types';
import { useDesk, Grid, Form, Field, QR, type Row } from './shared';
export const tierCols = {
  name: 'Hạng',
  minimum: 'Điểm tích lũy',
  discount: 'Giảm %',
  benefit: 'Quyền lợi',
  booking_priority: 'Ưu tiên đặt bàn',
};
export const offersCols = {
  code: 'Mã',
  kind: 'Loại',
  value: 'Giá trị',
  audience: 'Đối tượng',
  min_rank: 'Từ hạng số',
  minimum: 'Đơn tối thiểu',
  days: 'Thứ (1 là T2)',
  start_hour: 'Từ giờ',
  end_hour: 'Trước giờ',
};
export function Amounts({ bill }: { bill: Row }) {
  const p = bill.policy;
  if (!p) return null;
  return (
    <div className="desk-group">
      <p>
        Tạm tính {money(p.subtotal)} · Hạng −{money(p.memberDiscount)} · Ưu đãi {p.voucher} −
        {money(p.promo)} · Đổi {p.points} điểm · Thẻ {money(p.gift)} · Tích {p.earned} điểm
      </p>
      {(p.manual > 0 || p.surcharge > 0) && (
        <p>
          Dịch vụ {money(p.serviceFee)} · Đóng gói {money(p.packing)} · Giảm thêm {money(p.manual)}{' '}
          · {p.reason}
        </p>
      )}
      {!!bill.paid?.length && (
        <Grid rows={bill.paid} cols={{ payer: 'Người nộp trước', amount: 'Đã thu trước' }} />
      )}
      <Grid
        rows={(bill.allocations ?? []).map((a: Row) => ({
          ...a,
          items: a.lines
            ?.map(
              (l: Row) =>
                l.quantity +
                ' × ' +
                (bill.lines?.find((r: Row) => r.id === l.id)?.name_snapshot ?? 'món'),
            )
            .join(', '),
        }))}
        cols={{ label: 'Người trả', items: 'Chi tiết', method: 'Phương thức', amount: 'Số tiền' }}
      />
    </div>
  );
}
function Receipt({ row: r }: { row: Row }) {
  return (
    <>
      <h2>
        Hóa đơn #{r.invoice_number} {r.is_simulated ? '· Mô phỏng' : ''}
      </h2>
      <p>{time(r.issued_at)}</p>
      <Grid
        rows={r.lines}
        cols={{
          name_snapshot: 'Món',
          billed_quantity: 'Số phần',
          base_price: 'Đơn giá',
          option_price: 'Thêm',
        }}
      />
      <Amounts bill={r} />
      {r.reversed && <p>Đã hoàn lại quyền lợi thành viên.</p>}
      <strong>
        Thu {money(r.total)} · Hoàn {money(Number(r.refunded) + Number(r.gift_refunded ?? 0))}
      </strong>
    </>
  );
}
export function BillPage() {
  const [row, set] = useState<Row>(),
    [error, show] = useState('');
  useEffect(() => {
    void post<Row>('/customers/receipt', { code: location.hash.slice(1) })
      .then(set)
      .catch((e) => show(e.message));
  }, []);
  return (
    <div className="desk">
      {row ? (
        <>
          <Receipt row={row} />
          <button onClick={() => window.print()}>In / Lưu PDF</button>
        </>
      ) : (
        error || 'Đang mở hóa đơn…'
      )}
    </div>
  );
}
export function Members() {
  const { data: d, send, status, result, clear, run } = useDesk('/customers'),
    [mode, set] = useState(location.pathname === '/dang-ky' ? 'register' : 'login'),
    nav = useNavigate();
  const menu = useResource<MenuData>('/public/menu').data;
  if (!d) return status;
  const a = d.account,
    p = a?.preferences ?? {},
    tier = d.tiers.filter((r: Row) => r.minimum <= a?.earned).at(-1);
  const labels: Record<string, string> = {
    register: 'Đăng ký',
    login: 'Đăng nhập',
    reset: 'Đặt lại mật khẩu',
  };
  function reorder(row: Row) {
    const key = 'nhatlee-qr-v1',
      guest = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (!guest?.token || Date.parse(guest.expiresAt) <= Date.now())
      throw Error('Hãy quét QR tại bàn rồi quay lại lịch sử để gọi món.');
    if (guest.pending || guest.moving) throw Error('Giỏ đang được gửi.');
    const lines = row.lines
      .filter((l: Row) => l.billed_quantity > 0)
      .map((l: Row) => {
        const dish = menu?.dishes.find((m) => m.id === l.dish_id);
        if (!dish?.available || Number(dish.available_portions) < l.billed_quantity)
          throw Error('Món hiện không đủ hoặc đã đổi · ' + l.name_snapshot);
        const optionIds = l.options_snapshot.map((o: Row) => o.id);
        const price = optionIds.reduce((sum: number, id: string) => {
          const opt = dish.options.find((o) => o.id === id && o.active && !o.manual_lock);
          if (!opt) throw Error('Tùy chọn đã thay đổi. Hãy chọn lại trên thực đơn.');
          return sum + Number(opt.price);
        }, Number(dish.price));
        return {
          dishId: dish.id,
          optionIds,
          quantity: l.billed_quantity,
          acceptedUnitPrice: price,
          seatLabel: '',
          notes: '',
        };
      });
    if (!lines.length) throw Error('Chưa có món để gọi lại.');
    sessionStorage.setItem(
      key,
      JSON.stringify({ ...guest, key: crypto.randomUUID(), lines: [...guest.lines, ...lines] }),
    );
    nav('/tai-ban/gio-hang');
  }
  return (
    <div className="desk">
      {location.pathname === '/thanh-vien' ? (
        <>
          <aside className="chef-thanks">
            <div>
              <small lang="ja">いつもありがとうございます</small>
              <h2>{a ? 'Chào ' + a.display_name : 'Mừng bạn ghé bếp!'}</h2>
              <p>
                Cảm ơn bạn đã tin tưởng NhatLee và chọn dùng bữa tại đây. Lần tới ghé quán, nhớ kể
                cho tôi nghe bạn thích tô mì của mình thế nào nhé!
              </p>
              <em>Đầu bếp An　·　感謝</em>
            </div>
            <img src="/images/thanks.png" alt="Đầu bếp An mỉm cười cúi chào khách" />
          </aside>
          <TierPreview tiers={d.tiers} earned={a ? Number(a.earned) : undefined} />
        </>
      ) : (
        <h1>{a ? 'Chào ' + a.display_name : 'Thành viên NhatLee'}</h1>
      )}
      {status}
      {result.recovery && (
        <section>
          Lưu mã khôi phục ở nơi an toàn trước khi tiếp tục. Mã chỉ hiện lần này.
          <code>{result.recovery}</code>
          <button onClick={clear}>Đã lưu</button>
        </section>
      )}
      {!a ? (
        <section id="member-access">
          {Object.entries(labels).map(([k, l]) => (
            <button aria-pressed={mode === k} key={k} onClick={() => set(k)}>
              {l}
            </button>
          ))}
          <Form
            key={mode}
            label={labels[mode]!}
            submit={(f) =>
              send(
                {
                  ...f,
                  action: mode,
                  invite:
                    mode === 'register'
                      ? new URLSearchParams(location.search).get('invite') || undefined
                      : undefined,
                },
                '/customers/access',
                () => set('login'),
              )
            }
          >
            {mode === 'register' && <Field n="name" t="Tên hiển thị" />}
            <Field n="email" t="Email" type="email" />
            {mode === 'reset' && <Field n="recovery" t="Mã khôi phục" />}
            <Field
              n="password"
              t={mode === 'login' ? 'Mật khẩu' : 'Mật khẩu mới · từ 12 ký tự'}
              type="password"
            />
          </Form>
        </section>
      ) : (
        <div key={a.id}>
          <Link to="/khach-hang/thanh-tich">Hộ chiếu, huy hiệu và bình chọn</Link>
          {a.avatar && (
            <img
              loading="lazy"
              width={80}
              height={80}
              referrerPolicy="no-referrer"
              src={a.avatar}
              alt="Ảnh đại diện"
            />
          )}
          <section>
            <div className="desk-kpis">
              <div>
                {tier?.name}
                <strong>{a.balance} điểm</strong>
              </div>
              <div>
                Đã tích<strong>{a.earned}</strong>
              </div>
              <div>
                {a.visits} lần ghé<strong>{money(a.spent)}</strong>
              </div>
            </div>
            <p>
              {tier?.benefit} · Mỗi 10.000 đ thanh toán tiền mặt tích 1 điểm. Đổi 1 điểm được giảm
              100 đ.
            </p>
            <Form label="Tạo mã cho thu ngân" submit={(f) => send({ ...f, action: 'pass' })}>
              <Field
                n="points"
                t="Số điểm tối đa cho phép đổi"
                type="number"
                v={0}
                max={Math.max(0, a.balance)}
              />
            </Form>
            {result.pass && (
              <>
                <code>{result.pass}</code>
                <QR url={result.pass} />
                <p>Dùng một lần trong 10 phút. Mã mới thay thế mã cũ.</p>
              </>
            )}
            <button onClick={() => send({ action: 'logout' })}>Đăng xuất</button>
          </section>
          <details key={a.version} open={location.pathname.endsWith('/ho-so')}>
            <summary>Hồ sơ và khẩu vị · {a.email}</summary>
            <Form
              label="Lưu hồ sơ"
              submit={({ displayName, avatar, birthday, consent, ...preferences }) =>
                send({
                  action: 'profile',
                  displayName,
                  avatar,
                  birthday: birthday || null,
                  consent,
                  preferences,
                  version: a.version,
                })
              }
            >
              <Field n="displayName" t="Tên" v={a.display_name} />
              <Field n="avatar" t="Ảnh đại diện HTTPS" v={a.avatar} optional />
              <Field n="birthday" type="date" t="Ngày sinh" v={a.birthday} optional />
              {Object.entries({
                broth: 'Nước dùng',
                noodle: 'Sợi mì',
                toppings: 'Ăn kèm',
                avoid: 'Món cần tránh',
                diet: 'Chế độ ăn',
                allergy: 'Dị ứng',
              }).map(([n, t]) => (
                <Field key={n} n={n} t={t} v={p[n]} optional />
              ))}
              <Field n="heat" type="number" t="Độ cay" max={5} v={p.heat ?? 0} />
              <Field n="budget" type="number" t="Ngân sách" v={p.budget ?? 0} />
              <label>
                <input type="checkbox" name="consent" defaultChecked={a.consent} />
                Đồng ý nhận ưu đãi qua email
              </label>
            </Form>
            <p>Hãy báo trực tiếp cho nhân viên về dị ứng trước khi gọi món.</p>
          </details>
          <details open={/\/(yeu-thich|cong-thuc)$/.test(location.pathname)}>
            <summary>Yêu thích và công thức đã lưu</summary>
            {menu?.dishes
              .filter((m) => a.favorites.includes(m.id))
              .map((m) => (
                <p key={m.id}>
                  <Link to={'/thuc-don/' + m.slug}>{m.name}</Link>
                </p>
              ))}
            {a.recipes.map((r: RamenRecipe, i: number) => (
              <p key={i}>
                <a href={recipeLink(r)}>{r.ramen.name || 'Tô ramen ' + (i + 1)}</a>
              </p>
            ))}
            <p>Đồng bộ sẽ thay thế danh sách tại nơi nhận.</p>
            {menu && (
              <>
                <button
                  onClick={() =>
                    send({
                      action: 'collection',
                      version: a.version,
                      favorites: menu.dishes.filter((m) => isFavorite(m.id)).map((m) => m.id),
                      recipes: readSaved(),
                    })
                  }
                >
                  Lưu danh sách máy lên tài khoản
                </button>
                <button
                  onClick={() =>
                    run(async () => {
                      storeRecipes(a.recipes);
                      for (const m of menu.dishes)
                        if (a.favorites.includes(m.id))
                          localStorage.setItem(favoriteKey(m.id), '1');
                        else localStorage.removeItem(favoriteKey(m.id));
                    })
                  }
                >
                  Chép từ tài khoản về máy
                </button>
              </>
            )}
          </details>
          <details open={location.pathname.endsWith('/lich-su')}>
            <summary>Hóa đơn, gọi lại và khảo sát</summary>
            <p>
              Quét QR tại bàn trước khi gọi lại. Giỏ dùng giá mới, bạn cần chọn lại khẩu vị và ghi
              chú.
            </p>
            {d.invoices.map((r: Row) => (
              <section key={r.id}>
                <button
                  onClick={(e) => {
                    const el = e.currentTarget.closest('section')!;
                    el.classList.add('print-one');
                    try {
                      window.print();
                    } finally {
                      el.classList.remove('print-one');
                    }
                  }}
                >
                  In hóa đơn / Lưu PDF
                </button>
                <Receipt row={r} />
                {r.rating && (
                  <p>
                    Đánh giá đã gửi · {r.rating}/5 · {r.body}
                  </p>
                )}
                {r.code && (
                  <p>
                    {r.code} · {r.voided ? 'Đã hoàn lượt' : 'Đã dùng'}
                  </p>
                )}
                <button onClick={() => run(async () => reorder(r))}>Thêm lại vào giỏ</button>
                {r.score ? (
                  <p>
                    {r.score}/5 · {r.comment}
                  </p>
                ) : (
                  <Form
                    label="Gửi khảo sát"
                    submit={(f) => send({ ...f, action: 'survey', id: r.id })}
                  >
                    <Field n="score" type="number" t="Điểm từ 1 đến 5" min={1} max={5} />
                    <Field n="comment" t="Nhận xét" optional />
                  </Form>
                )}
              </section>
            ))}
          </details>
          <details open={location.pathname.endsWith('/diem-thuong')}>
            <summary>Sổ điểm và lịch đặt bàn</summary>
            <Grid
              rows={d.ledger}
              cols={{
                created_at: 'Ngày',
                invoice_number: 'Hóa đơn',
                kind: 'Giao dịch',
                amount: 'Điểm',
              }}
            />
            <Form label="Liên kết đặt bàn" submit={(f) => send({ ...f, action: 'booking' })}>
              <Field n="code" t="Mã tra cứu" />
            </Form>
            <Grid
              rows={d.bookings}
              cols={{ start_at: 'Giờ', guest_count: 'Khách', status: 'Trạng thái' }}
            />
          </details>
          <details>
            <summary>Thiết bị và mật khẩu</summary>
            <Grid
              rows={d.sessions}
              cols={{ device: 'Thiết bị', created_at: 'Đăng nhập' }}
              action={(s) =>
                s.own ? (
                  'Máy này'
                ) : (
                  <button onClick={() => send({ action: 'revoke', id: s.id })}>Thu hồi</button>
                )
              }
            />
            <button onClick={() => send({ action: 'all' })}>Đăng xuất mọi thiết bị</button>
            <Form label="Đổi mật khẩu" password submit={(f) => send({ ...f, action: 'password' })}>
              <Field n="next" type="password" t="Mật khẩu mới" />
            </Form>
            <Form
              label="Xóa tài khoản"
              password
              submit={(f) =>
                window.confirm('Xóa vĩnh viễn hồ sơ và quyền sử dụng điểm?') &&
                send({ ...f, action: 'delete' })
              }
            />
          </details>
        </div>
      )}
      <section>
        <h2>Hạng thành viên</h2>
        <Grid rows={d.tiers} cols={tierCols} />
        <h2 id="voucher">Ưu đãi</h2>
        <p>
          Thời gian theo giờ Việt Nam. Hạn mức tính cho từng tài khoản, thu ngân xác nhận điều kiện
          khi chốt đơn.
        </p>
        <Grid
          rows={d.offers}
          cols={{
            ...offersCols,
            per_member: 'Lượt mỗi khách',
            remaining: 'Lượt còn toàn quán',
            starts: 'Từ ngày',
            ends: 'Đến ngày',
          }}
        />
      </section>
    </div>
  );
}
