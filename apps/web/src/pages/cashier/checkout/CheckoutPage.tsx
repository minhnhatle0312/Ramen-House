import { Form, Field, Grid, type Row } from '../../../features/p2/shared';
import { Amounts } from '../../../features/p2/Members';
import { Split, checkout } from '../../../features/p2/Finance';
import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { useResource, useAction } from '../../../services/api/hooks';
import { post, money, time } from '../../../services/api/client';
import { Feedback } from '../../../components/feedback/Feedback';
interface Quote {
  paid: { rows: Row[]; total: number };
  lines: {
    id: string;
    name_snapshot: string;
    base_price: string;
    option_price: string;
    billed_quantity: number;
    pending_quantity: number;
  }[];
  total: number;
  pending: number;
  sessionVersion: number;
}
interface PaymentRequest {
  allocations: { label: string; amount: number; method: string }[];
  id: string;
  amount: number;
  method: string;
  expiresAt: string;
  qrPayload: string | null;
}
export function CheckoutPage() {
  const { id } = useParams(),
    r = useResource<Quote>(`/payments/quote/${id}`),
    a = useAction(),
    navigate = useNavigate();
  const [method, setMethod] = useState<'cash' | 'simulated_qr'>('cash'),
    [request, setRequest] = useState<PaymentRequest | null>(null),
    [cash, setCash] = useState(0),
    [parts, setParts] = useState<Record<number, number>>({}),
    [qr, setQr] = useState('');
  const advanceKey = useRef(crypto.randomUUID());
  function collect(f: Row) {
    return a.run(async () => {
      await post(
        '/payments/installments',
        { ...f, sessionId: id, version: r.data!.sessionVersion },
        advanceKey.current,
      );
      advanceKey.current = crypto.randomUUID();
      requestKey.current = crypto.randomUUID();
      await r.reload();
    }, 'Đã cập nhật khoản thu trước.');
  }
  const requestKey = useRef(crypto.randomUUID()),
    confirmKey = useRef(crypto.randomUUID());
  useEffect(() => {
    let alive = true;
    if (request?.qrPayload)
      void QRCode.toDataURL(request.qrPayload, { width: 256, margin: 2 }).then((url) => {
        if (alive) setQr(url);
      });
    return () => {
      alive = false;
    };
  }, [request]);
  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">THU NGÂN</p>
        <h1>Hoàn tất một bữa ăn</h1>
        <Link to="/thu-ngan/doi-soat">Danh sách bàn</Link>
      </div>
      <Feedback error={r.error || a.error} message={a.message} />
      <div className="two-columns">
        <section className="card">
          <h2>Tạm tính các lượt gọi</h2>
          {r.data?.lines.map((l) => (
            <div className="row between invoice-line" key={l.id}>
              <span>
                {l.name_snapshot} × {l.billed_quantity}
                {l.pending_quantity > 0 && <small>Còn {l.pending_quantity} phần chưa xong</small>}
              </span>
              <strong>
                {money(l.billed_quantity * (Number(l.base_price) + Number(l.option_price)))}
              </strong>
            </div>
          ))}
          <div className="row between draft-total">
            <h2>Tạm tính</h2>
            <h2>{money(r.data?.total ?? 0)}</h2>
          </div>
          <p className="muted">Kiểm tra số tiền sau ưu đãi trước khi xác nhận.</p>
          {!request && r.data && (
            <section
              className="desk"
              onChange={(e) => {
                if ((e.target as HTMLInputElement).type !== 'password')
                  advanceKey.current = crypto.randomUUID();
              }}
            >
              <h3>Thu từng phần · đã thu {money(r.data.paid.total)}</h3>
              <p>
                Khoản thu tiền mặt được lưu theo bàn. Khi chốt, hệ thống trừ cho người trùng tên
                trước, rồi trừ vào các phần còn lại theo thứ tự.
              </p>
              <Grid
                rows={r.data.paid.rows}
                cols={{ payer: 'Người trả', amount: 'Đã nhận' }}
                action={(x) => (
                  <details>
                    <summary>Trả lại tiền trước khi chốt</summary>
                    <Form
                      password
                      label="Ghi nhận trả lại"
                      submit={(f) => collect({ ...f, id: x.id, action: 'return' })}
                    >
                      <Field n="reason" t="Lý do" />
                    </Form>
                  </details>
                )}
              />
              {r.data.total > r.data.paid.total && (
                <Form
                  label="Ghi nhận đã thu"
                  password
                  submit={(f) => collect({ ...f, action: 'collect' })}
                >
                  <Field n="payer" t="Tên người trả" />
                  <Field
                    n="amount"
                    type="number"
                    min={1}
                    max={r.data.total - r.data.paid.total}
                    t="Số tiền mặt"
                  />
                </Form>
              )}
            </section>
          )}
          {!!r.data?.pending && (
            <p className="notice error">
              Còn {r.data.pending} phần chưa hoàn tất. Phục vụ hoặc xử lý hủy trước khi chốt.
            </p>
          )}
        </section>
        <section className="card">
          <h2>Thanh toán</h2>
          {!request ? (
            <form
              onChange={() => {
                requestKey.current = crypto.randomUUID();
              }}
              onSubmit={(e) => {
                e.preventDefault();
                const options = checkout(e.currentTarget, r.data!.lines);
                void a.run(
                  async () =>
                    setRequest(
                      await post(
                        '/payments/requests',
                        {
                          sessionId: id,
                          sessionVersion: r.data!.sessionVersion,
                          method,
                          checkout: options,
                        },
                        requestKey.current,
                      ),
                    ),
                  'Đã tạo yêu cầu; chưa ghi nhận thu tiền.',
                );
              }}
            >
              <label>
                Phương thức
                <select
                  value={method}
                  onChange={(e) => {
                    setMethod(e.target.value as typeof method);
                    requestKey.current = crypto.randomUUID();
                  }}
                >
                  <option value="cash">Tiền mặt</option>
                  <option value="simulated_qr">QR mô phỏng</option>
                </select>
              </label>
              <Split lines={r.data?.lines ?? []} cash={method === 'cash'} />
              {method === 'simulated_qr' && (
                <p className="notice">
                  Mô phỏng – không chuyển tiền thật. Không có tài khoản nhận tiền thật.
                </p>
              )}
              <button
                className="button full"
                disabled={a.busy || !r.data || !!r.data.pending || !r.data.lines.length}
              >
                Tạo yêu cầu thanh toán
              </button>
            </form>
          ) : (
            <>
              <span className="badge">Chờ xác nhận</span>
              <h2>Còn thu {money(request.amount)}</h2>
              <Amounts bill={{ ...request, lines: r.data?.lines }} />
              {request.method === 'simulated_qr' ? (
                <>
                  <p className="notice">Mô phỏng – không chuyển tiền thật</p>
                  {qr && (
                    <img
                      className="payment-qr"
                      src={qr}
                      alt="QR chứa mã tham chiếu và số tiền mô phỏng"
                    />
                  )}
                  <small>Quét mã không tự xác nhận thanh toán.</small>
                </>
              ) : request.allocations.filter((x) => x.method === 'cash').length > 1 ? (
                <div>
                  {request.allocations.map(
                    (x, i) =>
                      x.method === 'cash' && (
                        <label key={i}>
                          {x.label} · cần {money(x.amount)}
                          <input
                            type="number"
                            min={x.amount}
                            value={parts[i] ?? 0}
                            onChange={(e) => {
                              const next = { ...parts, [i]: Number(e.target.value) };
                              setParts(next);
                              setCash(Object.values(next).reduce((n, v) => n + v, 0));
                              confirmKey.current = crypto.randomUUID();
                            }}
                          />
                          <small>
                            Còn thiếu {money(Math.max(0, x.amount - (parts[i] ?? 0)))} · Trả lại{' '}
                            {money(Math.max(0, (parts[i] ?? 0) - x.amount))}
                          </small>
                        </label>
                      ),
                  )}
                  <p>Tổng khách đưa {money(cash)}</p>
                </div>
              ) : (
                <label>
                  Tiền khách đưa
                  <input
                    type="number"
                    min={request.amount}
                    value={cash}
                    onChange={(e) => {
                      setCash(Number(e.target.value));
                      confirmKey.current = crypto.randomUUID();
                    }}
                  />
                </label>
              )}
              {request.method === 'cash' && (
                <p>Tiền trả: {money(Math.max(0, cash - request.amount))}</p>
              )}
              <p>Hiệu lực đến {time(request.expiresAt)}</p>
              <button
                className="button full"
                disabled={
                  a.busy ||
                  (request.method === 'cash' &&
                    (cash < request.amount ||
                      (request.allocations.filter((x) => x.method === 'cash').length > 1 &&
                        request.allocations.some(
                          (x, i) => x.method === 'cash' && (parts[i] ?? 0) < x.amount,
                        ))))
                }
                onClick={() =>
                  void a.run(async () => {
                    const result = await post<{
                      invoiceId: string;
                      reviewCode: string;
                      receiptCode: string;
                    }>(
                      `/payments/requests/${request.id}/confirm`,
                      request.method === 'cash' ? { cashTendered: cash } : {},
                      confirmKey.current,
                    );
                    sessionStorage.setItem('receipt-code:' + result.invoiceId, result.receiptCode);
                    sessionStorage.setItem('review-code:' + result.invoiceId, result.reviewCode);
                    navigate('/thu-ngan/hoa-don/' + result.invoiceId);
                  }, '')
                }
              >
                {request.method === 'simulated_qr' ? 'Xác nhận mô phỏng' : 'Xác nhận đã thu'}{' '}
                {money(request.amount)}
              </button>
              <button
                className="button ghost"
                onClick={() => {
                  setRequest(null);
                  setCash(0);
                  setParts({});
                  requestKey.current = crypto.randomUUID();
                  confirmKey.current = crypto.randomUUID();
                  void r.reload();
                }}
              >
                Lập lại yêu cầu
              </button>
            </>
          )}
        </section>
      </div>
    </>
  );
}
