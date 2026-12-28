import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAction, useResource } from '../../services/api/hooks';
import { post, time, money } from '../../services/api/client';
import { Field, Form, Grid, useDesk, type Row } from '../p2/shared';
import type { MenuData } from '../../services/api/types';
import { useAuth } from '../../app/providers/auth';
export const apiRoot = '/customers/experience';
export function useSync(reload: () => Promise<void>, delay = 15000) {
  useEffect(() => {
    const poll = () => {
      if (!document.hidden) void reload();
    };
    const id = setInterval(poll, delay);
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [reload, delay]);
}
const newKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
const state = (r: Row) =>
  (
    ({
      waiting: 'Đợi xác nhận',
      declined: 'Quán từ chối',
      accepted: +r.pending ? 'Bếp đang làm' : +r.ready ? 'Sẵn sàng nhận' : 'Đang xử lý',
      completed: 'Đã chốt',
      cancelled: 'Đã hủy',
    }) as Record<string, string>
  )[String(r.status)];
export function Pickup() {
  const { data, error } = useResource<MenuData>('/public/menu'),
    a = useAction(),
    key = useRef(newKey());
  const [bag, set] = useState<Record<string, number>>({}),
    [last, save] = useState(() => sessionStorage.getItem('pickup') ?? ''),
    [ticket, show] = useState<Row>(),
    [lookup, edit] = useState(last);
  const rows = (data?.dishes ?? []).filter((d) => d.available);
  const items = rows
    .filter((d) => bag[d.id])
    .map((d) => ({
      dishId: d.id,
      optionIds: [],
      quantity: bag[d.id]!,
      acceptedUnitPrice: Number(d.price),
    }));
  useEffect(() => {
    if (!last) return;
    let active = true;
    const load = () =>
      post<Row>(apiRoot + '/tracking', { code: last })
        .then((r) => {
          if (active) show(r);
        })
        .catch(() => {});
    void load();
    const timer = setInterval(load, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [last]);
  function remember(code: string) {
    sessionStorage.setItem('pickup', code);
    save(code);
    edit(code);
  }
  return (
    <div className="desk">
      <h1>Đặt món mang đi</h1>
      <p>
        Đặt trước từ 15 phút đến 48 giờ. Quán xác nhận trước khi bếp chuẩn bị. Thanh toán khi đến
        lấy.
      </p>
      {(a.error || error) && <p role="alert">{a.error || error}</p>}
      <section>
        <Form
          label="Tra cứu"
          submit={() =>
            a.run(async () => {
              const r = await post<Row>(apiRoot + '/tracking', { code: lookup });
              remember(lookup);
              show(r);
            }, '')
          }
        >
          <label>
            Mã nhận riêng
            <input required value={lookup} onChange={(e) => edit(e.target.value.trim())} />
          </label>
        </Form>
        {ticket && (
          <>
            <strong>
              #{ticket.number} · {time(ticket.pickup)} · {state(ticket)} · {money(ticket.total)}
            </strong>
            <p>{ticket.reason}</p>
            <code>{last}</code>
            {ticket.status === 'waiting' && (
              <button
                onClick={() =>
                  confirm('Hủy yêu cầu mang đi?') &&
                  a.run(
                    async () =>
                      show(await post<Row>(apiRoot + '/tracking', { code: last, cancel: true })),
                    '',
                  )
                }
              >
                Hủy yêu cầu
              </button>
            )}
            <button
              onClick={() => {
                sessionStorage.removeItem('pickup');
                save('');
                edit('');
                show(undefined);
              }}
            >
              Quên mã trên máy
            </button>
          </>
        )}
      </section>
      <section>
        <Grid
          rows={rows}
          cols={{ name: 'Món', price: 'Giá', allergens: 'Dị nguyên' }}
          action={(r) => (
            <input
              aria-label={'Số lượng ' + r.name}
              type="number"
              min={0}
              max={50}
              value={bag[r.id] ?? 0}
              onChange={(e) => {
                set({ ...bag, [r.id]: Math.max(0, Math.min(50, Math.floor(+e.target.value))) });
                key.current = newKey();
              }}
            />
          )}
        />
        <h2>Tạm tính {money(items.reduce((n, l) => n + l.quantity * l.acceptedUnitPrice, 0))}</h2>
        {items.length > 0 && (
          <div
            onChange={() => {
              key.current = newKey();
            }}
          >
            <Form
              label={a.busy ? 'Đang gửi…' : 'Gửi đơn'}
              submit={(f) =>
                a.run(async () => {
                  const code = key.current;
                  await post(apiRoot + '/pickup', {
                    ...f,
                    pickup: new Date(f.pickup + ':00+07:00').toISOString(),
                    code,
                    lines: items,
                  });
                  remember(code);
                  key.current = newKey();
                  set({});
                  show(await post<Row>(apiRoot + '/tracking', { code }));
                  window.scrollTo(0, 0);
                }, '')
              }
            >
              <Field n="name" t="Người nhận" />
              <Field n="phone" t="Điện thoại" type="tel" />
              <Field n="pickup" t="Giờ nhận tại Việt Nam" type="datetime-local" />
            </Form>
          </div>
        )}
      </section>
    </div>
  );
}
export function PickupDesk() {
  const { data, status, send, reload } = useDesk('/expansion/pickup'),
    { user } = useAuth();
  useSync(reload);
  return (
    <div className="desk">
      <h1>Đơn mang đi</h1>
      {status}
      <p>
        Mở ca để nhận đơn. Bếp nhận phiếu ngay khi xác nhận. Đánh dấu giao món ở mục chờ bưng rồi
        thu tiền.
      </p>
      <Link to="/phuc-vu/cho-bung">Mở danh sách chờ bưng</Link>
      {data?.rows.map((r: Row) => (
        <details key={r.id + r.version} open={r.status === 'waiting'}>
          <summary>
            #{r.number} · {time(r.pickup)} · {state(r)} · {money(r.total)}
          </summary>
          <p>
            {r.name} · {r.phone} · {r.reason}
          </p>
          <Grid rows={r.lines} cols={{ name: 'Món', quantity: 'Phần', acceptedUnitPrice: 'Giá' }} />
          {r.status === 'waiting' && (
            <>
              <button onClick={() => send({ id: r.id, version: r.version, accept: true })}>
                Nhận và gửi bếp
              </button>
              <Form
                label="Từ chối"
                submit={(f) => send({ ...f, id: r.id, version: r.version, accept: false })}
              >
                <Field n="reason" t="Lý do gửi khách" />
              </Form>
            </>
          )}
          {r.status === 'accepted' && user?.permissions.includes('payment.collect') && (
            <Link to={'/thu-ngan/phien/' + r.session_id}>Thu tiền</Link>
          )}
        </details>
      ))}
    </div>
  );
}
