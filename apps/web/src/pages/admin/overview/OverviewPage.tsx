import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useResource } from '../../../services/api/hooks';
import { money } from '../../../services/api/client';
import { Feedback } from '../../../components/feedback/Feedback';
interface Day {
  day: string;
  invoice_count: number;
  guests: string;
  cash: string;
  simulated: string;
  refund_cash: string;
  refund_simulated: string;
}
export function OverviewPage() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
    new Date(),
  );
  const [from, setFrom] = useState(today.slice(0, 8) + '01'),
    [to, setTo] = useState(today);
  const r = useResource<{
    daily: Day[];
    operational: { open_sessions: string; ready_portions: string; low_ingredients: string };
  }>(`/reports?from=${from}&to=${to}`);
  const rows = r.data?.daily ?? [];
  const sum = (field: keyof Day) => rows.reduce((s, d) => s + Number(d[field]), 0);
  function csv() {
    const content =
      '\ufeffNgày,Số hóa đơn,Số khách,Tiền mặt,QR mô phỏng,Hoàn tiền mặt,Hoàn mô phỏng\n' +
      rows
        .map((d) =>
          [
            String(d.day).slice(0, 10),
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
    const a = document.createElement('a');
    a.href = url;
    a.download = `nhatlee-${from}-${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <>
      <div className="page-heading row between">
        <div>
          <p className="eyebrow">NHÌN LẠI NHỊP VẬN HÀNH</p>
          <h1>Tổng quan nhà hàng</h1>
        </div>
        <button className="button outline" onClick={csv} disabled={!r.data}>
          Xuất CSV
        </button>
      </div>
      <div className="filters">
        <label>
          Từ ngày kinh doanh
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          Đến ngày
          <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <Feedback error={r.error} loading={r.loading} />
      <div className="metric-grid">
        <Link className="metric" to="/thu-ngan/lich-su">
          <span>TIỀN MẶT SAU HOÀN</span>
          <strong>{money(sum('cash') - sum('refund_cash'))}</strong>
          <small>{sum('invoice_count')} hóa đơn trong kỳ</small>
        </Link>
        <Link className="metric amber" to="/thu-ngan/lich-su">
          <span>QR MÔ PHỎNG SAU HOÀN</span>
          <strong>{money(sum('simulated') - sum('refund_simulated'))}</strong>
          <small>Tách riêng, không chuyển tiền thật</small>
        </Link>
        <Link className="metric" to="/phuc-vu/so-do">
          <span>BÀN ĐANG PHỤC VỤ</span>
          <strong>{r.data?.operational.open_sessions ?? 0}</strong>
          <small>Phiên chưa chốt</small>
        </Link>
        <Link className="metric" to="/phuc-vu/cho-bung">
          <span>PHẦN MÓN CHỜ BƯNG</span>
          <strong>{r.data?.operational.ready_portions ?? 0}</strong>
          <small>Sẵn sàng tại quầy</small>
        </Link>
      </div>
      <section className="card">
        <div className="row between">
          <h2>Doanh thu theo ngày</h2>
          <span className="muted">Giờ Việt Nam · tách tiền thật / mô phỏng</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Hóa đơn</th>
                <th>Khách</th>
                <th>Tiền mặt</th>
                <th>QR mô phỏng</th>
                <th>Hoàn mặt</th>
                <th>Hoàn mô phỏng</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.day}>
                  <td>{String(d.day).slice(0, 10)}</td>
                  <td>{d.invoice_count}</td>
                  <td>{d.guests}</td>
                  <td>{money(d.cash)}</td>
                  <td>{money(d.simulated)}</td>
                  <td>{money(d.refund_cash)}</td>
                  <td>{money(d.refund_simulated)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <Link className="notice" to="/bep/kho">
        {r.data?.operational.low_ingredients ?? 0} nguyên liệu đang ở hoặc dưới ngưỡng cảnh báo.
      </Link>
    </>
  );
}
