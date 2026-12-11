import { useState } from 'react';
import { useResource, useAction } from '../../../services/api/hooks';
import { post, time } from '../../../services/api/client';
import type { ContentData } from '../../../services/api/types';
import { Feedback } from '../../../components/feedback/Feedback';
const labels: Record<string, string> = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  arrived: 'Đã nhận khách',
  cancelled: 'Đã hủy',
  no_show: 'Khách vắng',
};
export function ReservationPage() {
  const r = useResource<ContentData>('/public/content'),
    a = useAction();
  const [name, setName] = useState(''),
    [contact, setContact] = useState(''),
    [date, setDate] = useState(''),
    [guests, setGuests] = useState(2),
    [area, setArea] = useState(''),
    [notes, setNotes] = useState(''),
    [result, setResult] = useState<{ lookupCode: string; message: string } | null>(null);
  return (
    <section className="section booking">
      <div>
        <p className="eyebrow">MỘT CUỘC HẸN BÊN QUẦY</p>
        <h1>
          Chừa một chỗ
          <br />
          cho bạn.
        </h1>
        <p>
          Chọn thời gian và không gian bạn thích. Nhân viên sẽ liên hệ xác nhận trước khi giữ chỗ.
        </p>
        <p className="muted">
          Khung đặt hiện tại: 11:00–21:00, thời lượng dự kiến 90 phút. Vui lòng ghi rõ yêu cầu dị
          ứng hoặc hỗ trợ tiếp cận.
        </p>
      </div>
      <div className="card">
        {result ? (
          <>
            <span className="badge">Chờ xác nhận</span>
            <h2>Đã nhận lời hẹn của bạn.</h2>
            <p>{result.message}</p>
            <label>
              Mã tra cứu — hãy lưu lại
              <input readOnly value={result.lookupCode} />
            </label>
            <button
              className="button"
              onClick={() =>
                void a.run(
                  () => navigator.clipboard.writeText(result.lookupCode),
                  'Đã sao chép mã.',
                )
              }
            >
              Sao chép mã
            </button>
            <a href="/tra-cuu-dat-ban">Tra cứu lịch đặt</a>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void a.run(
                async () =>
                  setResult(
                    await post('/public/reservations', {
                      name,
                      contact,
                      guestCount: guests,
                      areaId: area || null,
                      startAt: date + ':00+07:00',
                      notes,
                    }),
                  ),
                '',
              );
            }}
          >
            <h2>Thông tin đặt bàn</h2>
            <div className="two-columns">
              <label>
                Ngày và giờ Việt Nam
                <input
                  type="datetime-local"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <label>
                Số khách
                <input
                  type="number"
                  min={1}
                  max={30}
                  required
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                />
              </label>
            </div>
            <label>
              Không gian
              <select value={area} onChange={(e) => setArea(e.target.value)}>
                <option value="">Để quán sắp xếp</option>
                {r.data?.areas.map((ar) => (
                  <option key={ar.id} value={ar.id}>
                    {ar.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tên của bạn
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            </label>
            <label>
              Số liên hệ
              <input
                required
                minLength={8}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                autoComplete="tel"
              />
            </label>
            <label>
              Lời nhắn cho quán
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Dị ứng, ghế trẻ em, yêu cầu chỗ ngồi…"
              />
            </label>
            <button className="button full" disabled={a.busy}>
              {a.busy ? 'Đang gửi…' : 'Gửi yêu cầu đặt bàn'}
            </button>
          </form>
        )}
        <Feedback error={a.error || r.error} message={a.message} />
      </div>
    </section>
  );
}
export function LookupPage() {
  const a = useAction(),
    [code, setCode] = useState(''),
    [result, setResult] = useState<{
      customer_name: string;
      guest_count: number;
      start_at: string;
      status: string;
    } | null>(null);
  return (
    <section className="section narrow">
      <p className="eyebrow">LỊCH HẸN CỦA BẠN</p>
      <h1>Tra cứu đặt bàn</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void a.run(async () => {
            const r = await post<{ reservation: typeof result }>('/public/reservations/lookup', {
              code,
            });
            setResult(r.reservation);
          }, '');
        }}
      >
        <label>
          Mã tra cứu riêng
          <input required value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        <button className="button" disabled={a.busy}>
          Xem lịch hẹn
        </button>
      </form>
      <Feedback error={a.error} />
      {result && (
        <div className="card">
          <span className="badge">{labels[result.status]}</span>
          <h2>{result.customer_name}</h2>
          <p>
            {time(result.start_at)} · {result.guest_count} khách
          </p>
        </div>
      )}
    </section>
  );
}
