import { useState } from 'react';
import { money } from '../../../services/api/client';
export interface Day {
  day: string;
  invoices: number;
  guests: number;
  gross: number;
  refunded: number;
}
export interface Report {
  heat?: { id: string; code: string; area: string; visits: number }[];
  events?: { id: string; created_at: string; action: string; dish: string; room: string }[];
  from: string;
  to: string;
  method: string;
  asOf: string;
  today: string;
  daily: Day[];
  current: {
    today: number;
    month: number;
    capacity: number;
    occupied: number;
    cooking: number;
    ready: number;
    requests: number;
  };
  methods: { cash: number; simulated: number };
  items: { name: string; category: string; price: number; quantity: number }[];
  traffic: { weekday: number; hour: number; guests: number }[];
  bookings: {
    booked: number;
    confirmed: number;
    arrived: number;
    absent: number;
    completed: number;
  };
  speed: {
    served: number;
    minutes: number | null;
    waiting?: number | null;
    preparing?: number | null;
    carrying?: number | null;
    ontime: number;
    prompt: number;
    first_try: number;
  };
  stock: { name: string; id: string; unit: string; available: number; threshold: number }[];
  usage: { name: string; id: string; unit: string; quantity: number }[];
}
export const number = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
export const percent = (n: number, total: number) =>
  total ? number((100 * n) / total) + '%' : '—';
const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const shortDate = (date: string) => date.slice(8) + '/' + date.slice(5, 7);
const net = (d: Day) => d.gross - d.refunded;
const palette = ['#277c72', '#c15b39', '#c08b36', '#6880b9', '#a15e82', '#568b42'];
function Trend({ rows }: { rows: Day[] }) {
  const [area, toggle] = useState(false),
    [index, focus] = useState<number | null>(null);
  let sum = 0;
  const values = rows.map((d) => (area ? (sum += net(d)) : net(d)));
  const min = Math.min(0, ...values),
    max = Math.max(0, ...values);
  const x = (i: number) => (values.length === 1 ? 310 : 10 + (600 * i) / (values.length - 1));
  const y = (v: number) => 168 - (150 * (v - min)) / (max - min || 1);
  const active = Math.min(index ?? rows.length - 1, rows.length - 1);
  if (!rows.length) return null;
  const points = values.map((v, i) => x(i) + ',' + y(v)).join(' ');
  const selected = rows[active]!;
  const caption = shortDate(selected.day) + ' · ' + money(values[active]!);
  return (
    <section className="dash-panel dash-wide">
      <div className="row between">
        <h2>Doanh thu sau hoàn</h2>
        <div className="actions">
          {['Theo ngày', 'Lũy kế'].map((label, i) => (
            <button
              key={label}
              className={'button ' + (area === !!i ? '' : 'outline')}
              aria-pressed={area === !!i}
              onClick={() => toggle(!!i)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="dash-value">{caption}</div>
      <svg
        className="trend"
        viewBox="0 0 620 180"
        role="img"
        aria-label={caption}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          focus(
            Math.max(
              0,
              Math.round(
                ((((e.clientX - box.left) / box.width) * 620 - 10) / 600) * (rows.length - 1),
              ),
            ),
          );
        }}
      >
        {[18, 68, 118, 168].map((h) => (
          <path
            key={h}
            d={'M10 ' + h + 'H610'}
            stroke="currentColor"
            opacity=".13"
            strokeDasharray="4 4"
          />
        ))}
        <path d={'M10 ' + y(0) + 'H610'} stroke="currentColor" opacity=".45" />
        {area && (
          <polygon
            points={x(0) + ',' + y(0) + ' ' + points + ' ' + x(values.length - 1) + ',' + y(0)}
            fill="currentColor"
            opacity=".14"
          />
        )}
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d={'M' + x(active) + ' 12V168'} stroke="currentColor" opacity=".6" />
        <circle cx={x(active)} cy={y(values[active]!)} r="6" fill="currentColor" />
      </svg>
      {rows.length > 1 && (
        <input
          type="range"
          aria-label="Xem ngày trên biểu đồ"
          aria-valuetext={caption}
          min={0}
          max={rows.length - 1}
          value={active}
          onChange={(e) => focus(+e.target.value)}
        />
      )}
      <div className="row between">
        <small>{shortDate(rows[0]!.day)}</small>
        <small>
          Thấp nhất {money(Math.min(...values))} · Cao nhất {money(Math.max(...values))}
        </small>
        <small>{shortDate(rows[rows.length - 1]!.day)}</small>
      </div>
    </section>
  );
}
function Bars({ entries, amount = false }: { entries: [string, number][]; amount?: boolean }) {
  const max = Math.max(1, ...entries.map((e) => e[1]));
  return (
    <>
      {entries.map(([name, value], i) => (
        <div key={name} className="dash-row">
          <div className="row between">
            <span>{name}</span>
            <strong>{amount ? money(value) : number(value)}</strong>
          </div>
          <div className="dash-track">
            <div
              style={{ width: (value / max) * 100 + '%', background: palette[i % palette.length] }}
            />
          </div>
        </div>
      ))}
    </>
  );
}
export function SalesCharts({ data }: { data: Report }) {
  const { methods, items, daily } = data;
  const count = methods.cash + methods.simulated;
  const dishes = new Map<string, number>(),
    groups = new Map<string, number>();
  for (const i of items) {
    dishes.set(i.name, (dishes.get(i.name) ?? 0) + i.quantity);
    groups.set(i.category, (groups.get(i.category) ?? 0) + i.quantity * i.price);
  }
  const total = Array.from(groups.values()).reduce((s, n) => s + n, 0);
  const ranked = [...groups].sort((a, b) => b[1] - a[1]);
  const maxQty = Math.max(1, ...items.map((i) => i.quantity)),
    maxPrice = Math.max(1, ...items.map((i) => i.price));
  const maxGuests = Math.max(1, ...daily.map((d) => d.guests));
  return (
    <div className="dash-grid">
      <Trend rows={daily} />
      <section className="dash-panel">
        <h2>Phương thức thanh toán</h2>
        <small>Tất cả hóa đơn trong kỳ</small>
        <div
          className="dash-donut"
          style={{
            background: count
              ? 'conic-gradient(#277c72 ' + (methods.cash / count) * 100 + '%,#c15b39 0)'
              : 'var(--border)',
          }}
        >
          <strong>{count}</strong>
        </div>
        <Bars
          entries={[
            ['Tiền mặt', methods.cash],
            ['QR mô phỏng', methods.simulated],
          ]}
        />
      </section>
      {items.length > 0 ? (
        <>
          <section className="dash-panel">
            <h2>Món bán chạy</h2>
            <small>Số phần đã bán · 6 món đầu</small>
            <Bars entries={[...dishes].sort((a, b) => b[1] - a[1]).slice(0, 6)} />
          </section>
          <section className="dash-panel">
            <h2>Doanh thu theo danh mục</h2>
            <small>Trước hoàn tiền · theo danh mục hiện tại</small>
            <div className="dash-stack">
              {ranked.map(([name, v], i) => (
                <span
                  key={name}
                  title={name + ' · ' + money(v)}
                  style={{
                    width: (100 * v) / (total || 1) + '%',
                    background: palette[i % palette.length],
                  }}
                />
              ))}
            </div>
            <Bars entries={ranked} amount />
          </section>
          <section className="dash-panel">
            <h2>Giá bán và số phần</h2>
            <small>Giá gồm topping · Số phần theo trục dọc</small>
            <svg
              viewBox="0 0 320 200"
              role="img"
              aria-label="Giá tăng từ trái sang phải, số phần tăng từ dưới lên"
            >
              <path d="M32 12V170H310" stroke="currentColor" fill="none" />
              <g fill="currentColor" fontSize="11">
                <text x="1" y="20">
                  {maxQty}
                </text>
                <text x="22" y="185">
                  0
                </text>
                <text x="310" textAnchor="end" y="185">
                  {money(maxPrice)}
                </text>
              </g>
              {items.map((i, n) => (
                <circle
                  key={n}
                  cx={32 + (263 * i.price) / maxPrice}
                  cy={170 - (148 * i.quantity) / maxQty}
                  r="6"
                  fill={palette[n % palette.length]}
                  opacity=".8"
                >
                  <title>
                    {i.name} · {money(i.price)} · {i.quantity} phần
                  </title>
                </circle>
              ))}
            </svg>
            <details>
              <summary>Chi tiết giá và lượng bán</summary>
              {items.map((i, n) => (
                <p key={n}>
                  {i.name} · {money(i.price)} · {i.quantity} phần
                </p>
              ))}
            </details>
          </section>
        </>
      ) : (
        <p className="dash-panel dash-wide">Chưa có món đã bán với phương thức này trong kỳ.</p>
      )}
      <section className="dash-panel dash-full">
        <h2>Khách theo ngày thanh toán</h2>
        <small>
          Ô đậm hơn có nhiều khách hơn · tối đa{' '}
          {maxGuests === 1 && !daily.some((d) => d.guests) ? 0 : maxGuests} khách/ngày
        </small>
        <div className="dash-months">
          {[...new Set(daily.map((d) => d.day.slice(0, 7)))].map((month) => {
            const days = daily.filter((d) => d.day.startsWith(month));
            return (
              <div key={month}>
                <strong>
                  {month.slice(5)}/{month.slice(0, 4)}
                </strong>
                <div className="dash-month">
                  {weekdays.map((day) => (
                    <small key={day}>{day}</small>
                  ))}
                  {days.map((d, i) => (
                    <span
                      key={d.day}
                      title={d.day + ' · ' + d.guests + ' khách'}
                      style={{
                        gridColumnStart: i === 0 ? new Date(d.day).getUTCDay() || 7 : undefined,
                        background: heat(d.guests, maxGuests),
                        color: d.guests / maxGuests > 0.6 ? 'white' : undefined,
                      }}
                    >
                      {d.day.slice(8)}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
const heat = (value: number, max: number) =>
  value ? 'rgba(21,110,99,' + (0.2 + (0.8 * value) / max) + ')' : 'var(--border)';
export function Operations({ data }: { data: Report }) {
  const { traffic, bookings: b, speed: s, current: c } = data;
  const max = Math.max(1, ...traffic.map((t) => t.guests));
  const axes: [string, number, number][] = [
    ['Lấp đầy', c.occupied, c.capacity],
    ['Đến hẹn', b.arrived, b.arrived + b.absent],
    ['Đúng giờ', s.ontime, s.served],
    ['Bưng ≤ 5 phút', s.prompt, s.served],
    ['Không làm lại', s.first_try, s.served],
  ];
  function point(i: number, r: number) {
    const angle = (i * Math.PI * 2) / 5;
    return 150 + r * Math.sin(angle) + ',' + (105 - r * Math.cos(angle));
  }
  return (
    <div className="dash-grid">
      <section className="dash-panel">
        <h2>Từ đặt bàn đến chốt phiên</h2>
        {(
          [
            ['Lịch đặt', b.booked],
            ['Xác nhận hoặc đã có kết quả', b.confirmed],
            ['Đã đến', b.arrived],
            ['Đã đóng phiên', b.completed],
          ] as const
        ).map(([name, n]) => (
          <div className="dash-step" key={name}>
            <div style={{ width: (100 * n) / (b.booked || 1) + '%' }} />
            <span>
              {name} · {n}
            </span>
          </div>
        ))}
        <small>
          Vắng {b.absent} · {percent(b.absent, b.arrived + b.absent)} trong số lịch đã đến hoặc
          vắng.
        </small>
      </section>
      <section className="dash-panel">
        <h2>Nhịp vận hành</h2>
        <svg viewBox="0 0 300 210" role="img" aria-label="Năm tỷ lệ vận hành từ 0 đến 100%">
          {[25, 50, 75].map((r) => (
            <polygon
              key={r}
              points={axes.map((_, i) => point(i, r)).join(' ')}
              fill="none"
              stroke="currentColor"
              opacity=".24"
            />
          ))}
          <polygon
            points={axes.map(([, n, t], i) => point(i, t ? (75 * n) / t : 0)).join(' ')}
            fill="#277c7244"
            stroke="#277c72"
            strokeWidth="2"
          />
          {axes.map(([label, n, t], i) => {
            const [x, y] = point(i, 99).split(',');
            return (
              <text
                key={label}
                x={x}
                y={Number(y) + 6}
                fontSize="10"
                textAnchor="middle"
                fill="currentColor"
              >
                {label} {percent(n, t)}
              </text>
            );
          })}
        </svg>
        <small>
          Lấp đầy tính hiện tại. Đúng giờ căn cứ thời gian chế biến từng món. Dấu — là chưa có dữ
          liệu.
        </small>
      </section>
      <section className="dash-panel">
        <h2>Khung giờ đông khách</h2>
        <small>Lượt khách theo giờ mở phiên · giờ Việt Nam</small>
        <div className="dash-scroll">
          <div className="dash-hours">
            <span />
            {weekdays.map((day) => (
              <small key={day}>{day}</small>
            ))}
            {Array.from({ length: 24 }, (_, h) => (
              <div className="dash-hour" key={h}>
                <small>{h}h</small>
                {weekdays.map((day, i) => {
                  const n = traffic.find((t) => t.hour === h && t.weekday === i + 1)?.guests ?? 0;
                  return (
                    <span
                      key={day}
                      style={{
                        background: heat(n, max),
                        color: n / max > 0.6 ? 'white' : undefined,
                      }}
                      title={day + ' · ' + h + 'h · ' + n + ' khách'}
                    >
                      {n || ''}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
