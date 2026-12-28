import { Scenario } from './Scenario';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useResource, useAction } from '../../../services/api/hooks';
import { api, money, time } from '../../../services/api/client';
import { Feedback } from '../../../components/feedback/Feedback';
import { SalesCharts, Operations, number, percent, type Report } from './Charts';
import './overview.css';

const vnToday = () =>
  new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date());
function Metric({
  label,
  value,
  hint,
  to,
}: {
  label: string;
  value: string | number;
  hint?: string;
  to?: string;
}) {
  const body = (
    <>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </>
  );
  return to ? <Link to={to}>{body}</Link> : <div>{body}</div>;
}
function Costs({ usage }: { usage: Report['usage'] }) {
  const [prices, edit] = useState<Record<string, string>>({});
  const missing = usage.filter(
    (i) =>
      !prices[i.id]?.trim() || Number(prices[i.id]) < 0 || !Number.isFinite(Number(prices[i.id])),
  );
  const total = usage.reduce((s, i) => s + i.quantity * Number(prices[i.id]), 0);
  return (
    <details className="dash-panel">
      <summary>
        Chi phí nguyên liệu ước tính ·{' '}
        {missing.length ? 'Thiếu ' + missing.length + ' đơn giá' : money(total)}
      </summary>
      <p>
        Lượng xuất khi bếp nhận nấu trong kỳ, gồm mọi phương thức. Nhập giá theo đơn vị kho. Đơn giá
        chỉ dùng trong màn hình này và không được lưu.
      </p>
      {usage.map((i) => (
        <label key={i.id} className="dash-price">
          {i.name} · {number(i.quantity)} {i.unit}
          <input
            type="number"
            min="0"
            step="any"
            placeholder={'đ/' + i.unit}
            value={prices[i.id] ?? ''}
            onChange={(e) => edit({ ...prices, [i.id]: e.target.value })}
          />
        </label>
      ))}
    </details>
  );
}
type Range = { from: string; to: string; method: string };
type CsvRow = {
  day: string;
  invoice_count: number;
  guests: string;
  cash: string;
  simulated: string;
  refund_cash: string;
  refund_simulated: string;
};
async function exportCsv({ from, to }: Range) {
  const { daily } = await api<{ daily: CsvRow[] }>('/reports?from=' + from + '&to=' + to);
  const content =
    '\ufeffNgày,Số hóa đơn,Số khách,Tiền mặt,QR mô phỏng,Hoàn tiền mặt,Hoàn mô phỏng\n' +
    daily
      .map((d) =>
        [
          d.day.slice(0, 10),
          d.invoice_count,
          d.guests,
          d.cash,
          d.simulated,
          d.refund_cash,
          d.refund_simulated,
        ].join(','),
      )
      .join('\n');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.download = 'nhatlee-' + from + '-' + to + '.csv';
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function OverviewPage() {
  const today = vnToday();
  const [range, apply] = useState<Range>({
    from: today.slice(0, 8) + '01',
    to: today,
    method: 'cash',
  });
  const [draft, edit] = useState(range);
  const valid =
    !!draft.from &&
    !!draft.to &&
    draft.from <= draft.to &&
    Date.parse(draft.to) - Date.parse(draft.from) <= 365 * 86400000;
  const r = useResource<Report>('/reports/overview?' + new URLSearchParams(range));
  const a = useAction();
  const d =
    r.data?.from === range.from && r.data.to === range.to && r.data.method === range.method
      ? r.data
      : null;
  const pick = (n: number) => {
    const from = n
      ? new Date(Date.parse(today) - (n - 1) * 86400000).toISOString().slice(0, 10)
      : today.slice(0, 8) + '01';
    const next = { ...draft, from, to: today };
    edit(next);
    apply(next);
  };
  const total = (field: 'invoices' | 'gross' | 'refunded' | 'guests') =>
    d?.daily.reduce((s, day) => s + day[field], 0) ?? 0;
  const c = d?.current;
  return (
    <div className="dash">
      <header className="page-heading row between">
        <div>
          <p className="eyebrow">NHATLEE · QUẢN TRỊ</p>
          <h1>Tổng quan nhà hàng</h1>
          {d && <small>Cập nhật {time(d.asOf)} · Giờ Việt Nam</small>}
        </div>
        <div className="actions">
          <button className="button outline" onClick={() => void r.reload()}>
            Làm mới
          </button>
          <button
            className="button"
            disabled={!d || a.busy}
            onClick={() => void a.run(() => exportCsv(range), '')}
          >
            Xuất CSV cả hai phương thức
          </button>
        </div>
      </header>
      <nav className="actions" aria-label="Truy cập nhanh">
        <Link to="/phuc-vu">Ca phục vụ</Link>
        <Link to="/phuc-vu/so-do">Sơ đồ bàn</Link>
        <Link to="/bep">Điều phối bếp</Link>
        <Link to="/phuc-vu/dat-ban">Lịch đặt</Link>
        <Link to="/thu-ngan/lich-su">Hóa đơn</Link>
        <Link to="/bep/kho">Kho nguyên liệu</Link>
        <Link to="/quan-tri/phan-tich">Giá vốn theo lô và lợi nhuận</Link>
      </nav>
      <Feedback error={r.error || a.error} loading={!d && r.loading} />
      {c && d && (
        <>
          <div className="dash-metrics dash-live">
            <Metric
              label="Hôm nay"
              value={money(c.today)}
              hint="Tiền mặt sau hoàn"
              to="/thu-ngan/lich-su"
            />
            <Metric label="Tháng này" value={money(c.month)} hint="Tiền mặt sau hoàn" />
            <Metric
              label="Bàn đang phục vụ"
              value={c.occupied + ' / ' + c.capacity}
              hint={'Lấp đầy ' + percent(c.occupied, c.capacity)}
              to="/phuc-vu/so-do"
            />
            <Metric
              label="Đang chế biến"
              value={c.cooking}
              hint={c.ready + ' phần chờ bưng'}
              to="/bep"
            />
            <Metric
              label="Yêu cầu đang mở"
              value={c.requests}
              hint={d.stock.length + ' nguyên liệu sắp hết'}
              to="/phuc-vu"
            />
          </div>
          {d.stock.length > 0 && (
            <details className="dash-panel">
              <summary>Cảnh báo kho · {d.stock.length} nguyên liệu ở hoặc dưới ngưỡng</summary>
              {d.stock.map((i) => (
                <p key={i.id}>
                  {i.name} · còn {number(i.available)} {i.unit} · ngưỡng {number(i.threshold)}{' '}
                  {i.unit}
                </p>
              ))}
              <Link to="/bep/kho">Mở kho nguyên liệu →</Link>
            </details>
          )}
        </>
      )}
      <form
        className="dash-filters"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) apply(draft);
        }}
      >
        <div className="actions">
          {['Tháng này', 'Hôm nay', '7 ngày', '30 ngày'].map((label, i) => (
            <button
              type="button"
              className="button outline"
              key={label}
              onClick={() => pick([0, 1, 7, 30][i]!)}
            >
              {label}
            </button>
          ))}
        </div>
        <label>
          Từ ngày kinh doanh
          <input
            required
            type="date"
            value={draft.from}
            onChange={(e) => edit({ ...draft, from: e.target.value })}
          />
        </label>
        <label>
          Đến ngày
          <input
            required
            type="date"
            value={draft.to}
            onChange={(e) => edit({ ...draft, to: e.target.value })}
          />
        </label>
        <label>
          Doanh số
          <select value={draft.method} onChange={(e) => edit({ ...draft, method: e.target.value })}>
            <option value="cash">Tiền mặt</option>
            <option value="simulated">QR mô phỏng</option>
          </select>
        </label>
        <button className="button" disabled={!valid}>
          Áp dụng
        </button>
        {!valid && <small role="alert">Chọn từ 1 đến 366 ngày liên tiếp.</small>}
      </form>
      {d && (
        <>
          <h2>
            {d.method === 'cash' ? 'Tiền mặt' : 'QR mô phỏng · không thu tiền thật'} · {d.from} –{' '}
            {d.to}
          </h2>
          <div className="dash-metrics">
            <Metric
              label="Doanh thu sau hoàn"
              value={money(total('gross') - total('refunded'))}
              hint={'Đã hoàn ' + money(total('refunded'))}
            />
            <Metric
              label="Đơn đã thanh toán"
              value={total('invoices')}
              hint={'Trước hoàn ' + money(total('gross'))}
            />
            <Metric label="Lượt khách" value={total('guests')} hint="Theo hóa đơn" />
            <Metric
              label="Hóa đơn trung bình"
              value={total('invoices') ? money(total('gross') / total('invoices')) : '—'}
              hint="Trước hoàn tiền"
            />
          </div>
          <Scenario data={d} />
          <SalesCharts data={d} />
          <details className="dash-panel">
            <summary>Chi tiết doanh thu từng ngày</summary>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {['Ngày', 'Hóa đơn', 'Lượt khách', 'Doanh thu', 'Đã hoàn', 'Sau hoàn'].map(
                      (h) => (
                        <th key={h}>{h}</th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {d.daily.map((day) => (
                    <tr key={day.day}>
                      <td>{day.day}</td>
                      <td>{day.invoices}</td>
                      <td>{day.guests}</td>
                      <td>{money(day.gross)}</td>
                      <td>{money(day.refunded)}</td>
                      <td>{money(day.gross - day.refunded)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <h2>Vận hành trong kỳ · Toàn quán</h2>
          <div className="dash-metrics">
            <Metric label="Đặt bàn" value={d.bookings.booked} to="/phuc-vu/dat-ban" />
            <Metric
              label="Khách không đến"
              value={percent(d.bookings.absent, d.bookings.absent + d.bookings.arrived)}
              hint={d.bookings.absent + ' lịch vắng'}
            />
            <Metric
              label="Phục vụ trung bình"
              value={d.speed.minutes === null ? '—' : number(d.speed.minutes) + ' phút'}
              hint="Từ gửi bếp đến bưng món"
            />
            <Metric label="Đã phục vụ" value={d.speed.served + ' phần'} to="/phuc-vu/cho-bung" />
          </div>
          <Operations data={d} />
          <Costs usage={d.usage} />
        </>
      )}
    </div>
  );
}
