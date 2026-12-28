import { useState } from 'react';
import { money } from '../../../services/api/client';
import { number, percent, type Report } from './Charts';
export function Scenario({ data: d }: { data: Report }) {
  const c = d.current;
  const peaks = Math.max(1, ...(d.heat ?? []).map((t) => t.visits));
  const operations: Record<string, string> = {
    claim: 'Nhận nấu',
    serve: 'Đã bưng',
    ready: 'Chờ bưng',
    cancel: 'Hủy',
    delay: 'Báo chậm',
    remake: 'Làm lại',
    route: 'Chuyển trạm',
    'request-cancel': 'Đề nghị hủy',
    'reject-cancel': 'Từ chối hủy',
  };
  const durations = [d.speed.waiting, d.speed.preparing, d.speed.carrying];
  const longest = Math.max(1, ...durations.map((v) => v ?? 0));
  const [price, adjust] = useState(0),
    [volume, change] = useState(0),
    [extra, expand] = useState(0),
    [crew, staff] = useState(4),
    [target, plan] = useState(5);
  const low = d.stock.filter((s) => s.available <= s.threshold);
  const base = d.daily.reduce((n, row) => n + row.gross - row.refunded, 0);
  const estimate = Math.round(base * (1 + price / 100) * (1 + volume / 100));
  const today = d.daily.find((r) => r.day === d.today);
  const alerts = [
    c.requests && c.requests + ' yêu cầu đang mở',
    c.ready && c.ready + ' phần chờ bưng',
    c.capacity && c.occupied >= c.capacity && 'Tất cả bàn đang có khách',
    low.length && low.length + ' nguyên liệu chạm ngưỡng',
  ].filter(Boolean);
  return (
    <section className="dash-panel ops-panel">
      <div className="row between">
        <h2>Điều hành trong ngày</h2>
        <small>{new Date(d.asOf).toLocaleString('vi-VN')}</small>
      </div>
      <div className="order-counts">
        {alerts.length
          ? alerts.map((a) => <span key={String(a)}>{a}</span>)
          : 'Chưa có cảnh báo ở các chỉ số đang theo dõi.'}
      </div>
      {low.length > 0 && (
        <details>
          <summary>Tồn khả dụng và ngưỡng bổ sung</summary>
          <div className="ops-grid">
            {low.map((s) => (
              <div key={s.id}>
                {s.name}
                <progress max={Math.max(1, s.threshold)} value={Math.max(0, s.available)} />
                {number(s.available)} / {number(s.threshold)} {s.unit}
              </div>
            ))}
          </div>
        </details>
      )}
      <details>
        <summary>Mật độ sử dụng bàn trong kỳ</summary>
        <p>Số phiên khác nhau từng gắn với bàn trong kỳ, gồm cả chuyển bàn và ghép bàn.</p>
        <div className="ops-grid">
          {d.heat?.map((t) => (
            <div
              key={t.id}
              style={{
                backgroundColor: 'rgba(214,105,46,' + (0.04 + (0.45 * t.visits) / peaks) + ')',
              }}
            >
              {t.area} · <b>{t.code}</b> · {t.visits} phiên
            </div>
          ))}
        </div>
      </details>
      <details>
        <summary>Thời gian trung bình và 20 sự kiện bếp gần nhất trong kỳ</summary>
        <div className="ops-grid">
          {durations.map((v, i) => (
            <div key={i}>
              {['Chờ tiếp nhận', 'Chế biến', 'Chờ bưng'][i]}
              <progress value={v ?? 0} max={longest} />
              {v == null ? 'Chưa có dữ liệu' : number(v) + ' phút'}
            </div>
          ))}
        </div>
        <ol>
          {d.events?.map((e) => (
            <li key={e.id}>
              {new Date(e.created_at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} ·{' '}
              {e.room} · {e.dish} · {operations[e.action] ?? e.action}
            </li>
          ))}
        </ol>
      </details>
      {today && (
        <details>
          <summary>Tóm tắt ngày {d.today} theo bộ lọc</summary>
          <p>
            {today.invoices} hóa đơn · {today.guests} khách · {money(today.gross)} trước hoàn ·{' '}
            {money(today.refunded)} đã hoàn · Thực thu {money(today.gross - today.refunded)}
          </p>
          <button className="button outline" onClick={() => window.print()}>
            In báo cáo đang xem
          </button>
        </details>
      )}
      <details>
        <summary>Mô phỏng giá, số bàn và nhân sự</summary>
        <p>Thử kịch bản trên số liệu kỳ đã chọn. Các giá trị chỉ dùng để tính tại đây.</p>
        <div className="ops-grid">
          {[
            { label: 'Thay đổi giá (%)', min: -50, max: 50, v: price, set: adjust },
            { label: 'Thay đổi lượng bán (%)', min: -100, max: 100, v: volume, set: change },
            { label: 'Số bàn mở thêm', min: 0, max: 30, v: extra, set: expand },
            { label: 'Nhân viên hiện tại', min: 1, max: 50, v: crew, set: staff },
            { label: 'Nhân viên dự kiến', min: 1, max: 50, v: target, set: plan },
          ].map(({ label, min, max, v, set }) => (
            <label key={label}>
              {label} · {v}
              <input
                type="range"
                value={v}
                min={min}
                max={max}
                onChange={(e) => set(+e.target.value)}
              />
            </label>
          ))}
        </div>
        <div className="ops-grid" aria-live="polite">
          <div>
            <b>{money(estimate)}</b>
            <p>
              Doanh thu giả định · Chênh {money(estimate - base)}. Giá và sản lượng cùng áp dụng lên
              thực thu kỳ này.
            </p>
          </div>
          <div>
            <b>{percent(c.occupied, c.capacity + extra)} sử dụng</b>
            <p>
              Giữ nguyên {c.occupied} bàn có khách. Cần thêm{' '}
              {c.capacity ? Math.ceil((c.occupied * extra) / c.capacity) : '—'} bàn có khách để duy
              trì tỷ lệ hiện tại.
            </p>
          </div>
          <div>
            <b>
              {number(c.occupied / crew)} → {number(c.occupied / target)}
            </b>
            <p>Bàn mỗi người khi chia đều số bàn đang phục vụ.</p>
          </div>
        </div>
        <button
          className="text-link"
          onClick={() => {
            adjust(0);
            change(0);
            expand(0);
            staff(4);
            plan(5);
          }}
        >
          Khôi phục giả định
        </button>
      </details>
    </section>
  );
}
