import { Amounts } from '../../../features/p2/Members';
import { Refund } from '../../../features/p2/Finance';
import { QR, Grid, type Row } from '../../../features/p2/shared';
import { Link, useParams } from 'react-router-dom';
import { useResource } from '../../../services/api/hooks';
import { money, time } from '../../../services/api/client';
import type { Invoice } from '../../../services/api/types';
import { Feedback } from '../../../components/feedback/Feedback';
export function InvoicePage() {
  const { id } = useParams(),
    r = useResource<{
      invoice: Invoice;
      gifts: Row[];
      adjustments: { id: string; amount: string; reason: string; created_at: string }[];
    }>(`/invoices/${id}`),
    i = r.data?.invoice,
    receipt = sessionStorage.getItem('receipt-code:' + id),
    code = id ? sessionStorage.getItem('review-code:' + id) : null;
  return (
    <>
      <div className="page-heading no-print row between">
        <div>
          <p className="eyebrow">ĐÃ GHI NHẬN THANH TOÁN</p>
          <h1>Hóa đơn của bàn</h1>
        </div>
        <div className="actions">
          <Link className="button outline" to="/thu-ngan/doi-soat">
            Về thu ngân
          </Link>
          <button className="button" onClick={() => window.print()}>
            In / lưu PDF
          </button>
        </div>
      </div>
      <Feedback error={r.error} loading={r.loading} />
      {i && (
        <article className="receipt">
          <h2>{i.snapshot.restaurant.name}</h2>
          <p>
            {i.snapshot.restaurant.address || 'Thông tin nhà hàng minh họa'}
            <br />
            {i.snapshot.restaurant.phone}
          </p>
          <h3>HÓA ĐƠN #{String(i.invoice_number).padStart(6, '0')}</h3>
          {i.is_simulated && <p className="notice">MÔ PHỎNG – KHÔNG CHUYỂN TIỀN THẬT</p>}
          <p>
            Bàn: {i.snapshot.tables.map((t) => t.code).join(', ')} · {i.snapshot.guestCount} khách
            <br />
            Mở: {time(i.snapshot.openedAt)}
            <br />
            Chốt: {time(i.issued_at)}
            <br />
            Thu ngân: {i.snapshot.cashier}
          </p>
          <hr />
          {i.snapshot.lines.map((l, n) => (
            <div className="invoice-line" key={n}>
              <strong>{l.name_snapshot}</strong>
              <small>{l.options_snapshot.map((o) => o.name).join(', ')}</small>
              <div className="row between">
                <span>
                  {l.billed_quantity} × {money(Number(l.base_price) + Number(l.option_price))}
                </span>
                <strong>
                  {money(l.billed_quantity * (Number(l.base_price) + Number(l.option_price)))}
                </strong>
              </div>
            </div>
          ))}
          <hr />
          <div className="row between">
            <h3>THỰC THU SAU THẺ</h3>
            <h3>{money(i.total)}</h3>
          </div>
          <p>
            {i.is_simulated ? 'QR mô phỏng' : 'Tiền mặt'} · Ngày kinh doanh{' '}
            {String(i.business_date).slice(0, 10)}
          </p>
          <p>
            Cảm ơn bạn đã ghé NhatLee.
            <br />
            Hẹn một tô mì, một ngày gần nhất.
          </p>
          <Amounts bill={i.snapshot} />
          {receipt && (
            <div>
              <p>Quét để xem hóa đơn điện tử</p>
              <QR url={location.origin + '/hoa-don#' + receipt} />
            </div>
          )}
          {code && (
            <div className="no-print notice">
              <label>
                Mã đánh giá dành cho khách
                <input readOnly value={code} />
              </label>
              <QR url={location.origin + '/viet-danh-gia#invite=' + encodeURIComponent(code)} />
              <Link to="/viet-danh-gia">Mở trang đánh giá</Link>
            </div>
          )}
        </article>
      )}
      {i && id && <Refund id={id} />}{' '}
      {!!r.data?.gifts.length && (
        <Grid rows={r.data.gifts} cols={{ amount: 'Hoàn thẻ', created_at: 'Ngày' }} />
      )}
      {!!r.data?.adjustments.length && (
        <section className="card no-print">
          <h2>Chứng từ hoàn liên kết</h2>
          {r.data.adjustments.map((a) => (
            <p key={a.id}>
              {time(a.created_at)} · {money(a.amount)} · {a.reason}
            </p>
          ))}
        </section>
      )}
    </>
  );
}
export function InvoiceHistoryPage() {
  const r = useResource<{ invoices: Invoice[] }>('/invoices');
  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">CHỨNG TỪ & ĐỐI SOÁT</p>
        <h1>Lịch sử hóa đơn</h1>
      </div>
      <Feedback error={r.error} loading={r.loading} />
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Mã</th>
              <th>Bàn</th>
              <th>Phát hành</th>
              <th>Tổng thu</th>
              <th>Phương thức</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {r.data?.invoices.map((i) => (
              <tr key={i.id}>
                <td>#{i.invoice_number}</td>
                <td>{i.snapshot.tables.map((t) => t.code).join(', ')}</td>
                <td>{time(i.issued_at)}</td>
                <td>{money(i.total)}</td>
                <td>{i.is_simulated ? 'QR mô phỏng' : 'Tiền mặt'}</td>
                <td>
                  <Link to={'/thu-ngan/hoa-don/' + i.id}>Xem / in lại</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!r.data?.invoices.length && (
          <p className="empty">Chưa có hóa đơn trong phạm vi của bạn.</p>
        )}
      </div>
    </>
  );
}
