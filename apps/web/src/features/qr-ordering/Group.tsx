import { useState } from 'react';
import { Link } from 'react-router-dom';
import { money } from '../../services/api/client';
import type { DraftLine, MenuData } from '../../services/api/types';
import { Line, type Order } from './Orders';

export type Group = {
  me: string;
  members: string[];
  revision: string;
  items: { id: string; owner: string; gift_to?: string | null; shared: boolean; line: DraftLine }[];
  orders: Order[];
};
type Props = {
  group: Group | null;
  menu: MenuData;
  code: string;
  busy: boolean;
  act: (body: object, message: string) => void;
};
const labels = { pending: 'Chờ xác nhận', accepted: 'Đã gửi bếp', rejected: 'Đã từ chối' };
const stages: Record<string, string> = {
  waiting: 'Chờ bếp nhận',
  cooking: 'Đang nấu',
  delayed: 'Bếp báo chậm',
  remaking: 'Bếp đang làm lại',
  ready: 'Sẵn sàng',
  served: 'Đã bưng',
  cancelled: 'Đã hủy',
};
function portions(order: Order) {
  let offset = 0;
  return order.lines.map((line) => {
    const states = order.states.slice(offset, offset + line.quantity);
    offset += line.quantity;
    return {
      line,
      states,
      amount:
        (line.quantity - states.filter((s) => s === 'cancelled').length) * line.acceptedUnitPrice,
    };
  });
}
function Split({
  members,
  parts,
}: {
  members: string[];
  parts: { line: DraftLine; amount: number }[];
}) {
  const [even, setEven] = useState(false);
  const total = parts.reduce((sum, p) => sum + p.amount, 0);
  const pool = parts.reduce(
    (sum, p) => sum + (even || p.line.seatLabel === 'Dùng chung' ? p.amount : 0),
    0,
  );
  return (
    <div className="qr-split">
      <div className="row between">
        <strong>Tạm tính · {money(total)}</strong>
        <select
          aria-label="Cách chia tiền"
          value={even ? 'equal' : 'item'}
          onChange={(e) => setEven(e.target.value === 'equal')}
        >
          <option value="item">Theo món</option>
          <option value="equal">Chia đều</option>
        </select>
      </div>
      {members.map((name, i) => {
        const own = even
          ? 0
          : parts.reduce((sum, p) => sum + (p.line.seatLabel === name ? p.amount : 0), 0);
        const share = Math.floor(pool / members.length) + (i < pool % members.length ? 1 : 0);
        return (
          <div className="row between" key={name}>
            <span>{name}</span>
            <strong>{money(own + share)}</strong>
          </div>
        );
      })}
      <small>
        {even ? 'Chia đều cả lượt gọi.' : 'Mỗi người trả phần riêng và chia đều món dùng chung.'}{' '}
        Đồng lẻ tính theo thứ tự tham gia.
      </small>
    </div>
  );
}
export function Tracking({ orders, menu }: { orders: Order[]; menu: MenuData }) {
  return (
    <>
      {orders.map((o, i) => {
        const parts = portions(o);
        return (
          <article className="qr-box" key={o.id}>
            <h2>
              {o.members ? 'Nhóm' : 'Cá nhân'} · Lượt {orders.length - i}
            </h2>
            <b>{labels[o.status]}</b>
            {parts.map(({ line, states }, j) => (
              <div key={j}>
                <Line line={line} menu={menu} />
                <div className="qr-stages">
                  {states.map((s, k) => (
                    <span key={k}>
                      {stages[s] ?? s}
                      {s !== 'cancelled' && (
                        <Link
                          state={{
                            food:
                              'Hỗ trợ ' +
                              (menu.dishes.find((d) => d.id === line.dishId)?.name ?? 'món') +
                              ' · phần ' +
                              (k + 1) +
                              ' · lượt ' +
                              (orders.length - i),
                          }}
                          to="/tai-ban/ho-tro"
                        >
                          {' '}
                          · Hỗ trợ
                        </Link>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            ))}
            {o.members && o.status !== 'rejected' && <Split members={o.members} parts={parts} />}
          </article>
        );
      })}
    </>
  );
}
export function GroupPanel({ group, code, act, busy, menu }: Props) {
  const [nickname, setName] = useState('');
  const [copied, setCopied] = useState(false);
  const url = location.origin + '/ban/' + encodeURIComponent(code);
  if (!group)
    return (
      <form
        className="qr-box"
        onSubmit={(e) => {
          e.preventDefault();
          act({ action: 'join', nickname }, 'Bạn đã tham gia nhóm.');
        }}
      >
        <h2>Tham gia nhóm bàn {code}</h2>
        <p>
          Người đầu tiên là trưởng nhóm. Cả nhóm xem được biệt danh, giỏ chung và đơn nhóm. Giỏ cá
          nhân vẫn riêng tư.
        </p>
        <label>
          Biệt danh
          <input
            value={nickname}
            required
            maxLength={20}
            placeholder="Tên bạn muốn dùng trong bữa ăn"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <button disabled={busy || !nickname.trim()} className="button">
          Tham gia nhóm
        </button>
      </form>
    );
  const leader = group.me === group.members[0];
  return (
    <>
      <section className="qr-box">
        <h2>Thành viên · {group.members.length}</h2>
        <div className="qr-stages">
          {group.members.map((name, i) => (
            <span key={name}>
              {name}
              {i === 0 ? ' · Trưởng nhóm' : ''}
              {name === group.me ? ' (bạn)' : ''}
            </span>
          ))}
        </div>
        <details>
          <summary>Mời bạn cùng bàn</summary>
          <p>
            Gửi liên kết và đọc mã phiên trực tiếp tại bàn. Sau khi vào bàn, chọn Nhóm và nhập biệt
            danh.
          </p>
          <input
            readOnly
            aria-label="Liên kết mời"
            value={url}
            onFocus={(e) => e.target.select()}
          />
          <button
            className="button outline"
            onClick={async () => {
              try {
                if (navigator.share) await navigator.share({ title: 'Bàn ' + code, url });
                else {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                }
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? 'Đã sao chép' : 'Chia sẻ liên kết'}
          </button>
        </details>
      </section>
      <section className="qr-box">
        <h2>Giỏ chung · {group.items.length} dòng</h2>
        <p>
          Chọn món trong thực đơn rồi mở <Link to="/tai-ban/gio-hang">giỏ cá nhân</Link> để chuyển
          món sang đây.
        </p>
        {group.items.map((item) => (
          <article className="qr-box" key={item.id}>
            <Line line={item.line} menu={menu} />
            {item.gift_to && (
              <p className="gift-line">
                🎁 {item.owner} tặng {item.gift_to} · Tạm tính cho {item.owner}
              </p>
            )}
            {item.owner === group.me && (group.members.length > 1 || item.gift_to) && (
              <label>
                Tặng cả dòng món
                <select
                  disabled={busy}
                  value={item.gift_to ?? ''}
                  onChange={(e) =>
                    act(
                      { action: 'gift', id: item.id, recipient: e.target.value || null },
                      e.target.value ? 'Đã đặt món tặng trong giỏ chung.' : 'Đã bỏ lựa chọn tặng.',
                    )
                  }
                >
                  <option value="">Không tặng</option>
                  {item.gift_to && !group.members.includes(item.gift_to) && (
                    <option disabled value={item.gift_to}>
                      {item.gift_to} đã rời nhóm
                    </option>
                  )}
                  {group.members
                    .filter((m) => m !== group.me)
                    .map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                </select>
                <small>
                  Khi chia theo món, bạn trả phần này. Chọn dùng chung sẽ bỏ người nhận.
                </small>
              </label>
            )}
            {item.owner === group.me ? (
              <label>
                <input
                  type="checkbox"
                  checked={item.shared}
                  disabled={busy}
                  onChange={(e) =>
                    act(
                      { action: 'share', id: item.id, shared: e.target.checked },
                      'Đã cập nhật cách chia món.',
                    )
                  }
                />{' '}
                Dùng chung cả nhóm
              </label>
            ) : (
              item.shared && <b>Dùng chung cả nhóm</b>
            )}
            {(leader || item.owner === group.me) && (
              <button
                className="button outline"
                disabled={busy}
                onClick={() => act({ action: 'remove', id: item.id }, 'Đã xóa khỏi giỏ chung.')}
              >
                Xóa khỏi nhóm
              </button>
            )}
          </article>
        ))}
        {group.items.length > 0 && (
          <>
            <Split
              members={group.members}
              parts={group.items.map((i) => ({
                line: { ...i.line, seatLabel: i.shared ? 'Dùng chung' : i.owner },
                amount: i.line.quantity * i.line.acceptedUnitPrice,
              }))}
            />
            {leader ? (
              <button
                className="button"
                disabled={busy}
                onClick={() =>
                  act(
                    { action: 'submit', revision: group.revision },
                    'Đã gửi đơn nhóm cho nhân viên xác nhận.',
                  )
                }
              >
                Xác nhận gửi đơn nhóm
              </button>
            ) : (
              <p>Chờ {group.members[0]} xác nhận gửi đơn nhóm.</p>
            )}
          </>
        )}
      </section>
      <Tracking orders={group.orders} menu={menu} />
    </>
  );
}
