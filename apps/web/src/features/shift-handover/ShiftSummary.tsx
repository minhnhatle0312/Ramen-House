import { useResource } from '../../services/api/hooks';
import { money } from '../../services/api/client';
import { Feedback } from '../../components/feedback/Feedback';
export function ShiftSummary({ shiftId }: { shiftId: string }) {
  const r = useResource<{
    payments: { cash: string; simulated: string; invoice_count: number };
    refunds: { cash: string; simulated: string };
    expectedCash: number;
  }>(`/shifts/${shiftId}/summary`);
  return (
    <section className="card">
      <h2>Đối soát ca hiện tại</h2>
      <Feedback error={r.error} loading={r.loading} />
      {r.data && (
        <div className="metric-grid">
          <div className="metric">
            <span>THU TIỀN MẶT</span>
            <strong>{money(r.data.payments.cash)}</strong>
            <small>Hoàn mặt: {money(r.data.refunds.cash)}</small>
          </div>
          <div className="metric">
            <span>THU QR MÔ PHỎNG</span>
            <strong>{money(r.data.payments.simulated)}</strong>
            <small>Hoàn mô phỏng: {money(r.data.refunds.simulated)}</small>
          </div>
          <div className="metric">
            <span>TIỀN MẶT KỲ VỌNG</span>
            <strong>{money(r.data.expectedCash)}</strong>
            <small>Đầu ca + thu mặt − hoàn mặt</small>
          </div>
          <div className="metric">
            <span>HÓA ĐƠN TRONG CA</span>
            <strong>{r.data.payments.invoice_count}</strong>
            <small>Giao dịch đã xác nhận</small>
          </div>
        </div>
      )}
      <button className="button outline" onClick={() => void r.reload()}>
        Cập nhật đối soát
      </button>
    </section>
  );
}
