import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { useResource, useAction } from '../../../services/api/hooks';
import { post, money, time } from '../../../services/api/client';
import { Feedback } from '../../../components/feedback/Feedback';
interface Quote {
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
    [qr, setQr] = useState('');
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
        <Link to={'/phuc-vu/phien/' + id}>Trở lại chi tiết bàn</Link>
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
            <h2>Phải thu</h2>
            <h2>{money(r.data?.total ?? 0)}</h2>
          </div>
          <p className="muted">
            Theo đơn giá đã chốt. Chưa cấu hình thuế, giảm giá hoặc phụ phí bổ sung.
          </p>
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
              onSubmit={(e) => {
                e.preventDefault();
                void a.run(
                  async () =>
                    setRequest(
                      await post(
                        '/payments/requests',
                        { sessionId: id, sessionVersion: r.data!.sessionVersion, method },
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
              <h2>{money(request.amount)}</h2>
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
                disabled={a.busy}
                onClick={() =>
                  void a.run(async () => {
                    const result = await post<{ invoiceId: string; reviewCode: string }>(
                      `/payments/requests/${request.id}/confirm`,
                      request.method === 'cash' ? { cashTendered: cash } : {},
                      confirmKey.current,
                    );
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
