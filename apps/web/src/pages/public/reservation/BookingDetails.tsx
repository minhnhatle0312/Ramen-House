import { kinds } from '../../../features/omakase/schedule';
import { useCallback, useEffect, useRef, useState } from 'react';
import { post, time, money } from '../../../services/api/client';
import { useAction } from '../../../services/api/hooks';
import { Feedback } from '../../../components/feedback/Feedback';
type Booking = {
  package_name: string | null;
  experience_kind?: keyof typeof kinds;
  chef: string;
  price: number;
  deposit_policy: string;
  counter: string;
  seat_numbers: number[];
  avoid_ingredients: string;
  customer_name: string;
  guest_count: number;
  start_at: string;
  end_at: string;
  status: string;
  ticket: number | null;
  offer_until: string | null;
  ahead: number;
  server_time: string;
  average_wait: number | null;
  seats: string | null;
  version: number;
};
const labels: Record<string, string> = {
  pending: 'Chờ quán xác nhận',
  confirmed: 'Đã xác nhận',
  arrived: 'Đã nhận khách',
  cancelled: 'Đã hủy',
  no_show: 'Khách vắng',
};
const stamp = (date: string) =>
  new Date(date).toISOString().replace(/[-:]/g, '').replace('.000', '');
export function BookingDetails({ code }: { code: string }) {
  const [booking, setBooking] = useState<Booking | null>(null),
    [error, setError] = useState(''),
    [now, setNow] = useState(Date.now),
    [move, setMove] = useState(''),
    a = useAction();
  const seq = useRef(0);
  const offset = useRef(0);
  const announced = useRef('');
  const [notify, setNotify] = useState(false);
  const refresh = useCallback(async () => {
    const id = ++seq.current;
    try {
      const { reservation } = await post<{ reservation: Booking }>('/public/reservations/lookup', {
        code,
      });
      if (id === seq.current) {
        setBooking(reservation);
        setError('');
        offset.current = Date.parse(reservation.server_time) - Date.now();
        setNow(Date.now() + offset.current);
      }
    } catch (err) {
      if (id === seq.current) setError((err as Error).message);
    }
  }, [code]);
  const waiting = booking?.status === 'pending' && !!booking.ticket;
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (!document.hidden || notify) void refresh();
    }, 15000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      seq.current++;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [refresh, notify]);
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => setNow(Date.now() + offset.current), 1000);
    return () => clearInterval(timer);
  }, [waiting]);
  function change(action: 'accept' | 'cancel' | 'move') {
    if (!booking || a.busy) return;
    if (action === 'cancel' && !window.confirm('Bạn muốn hủy lịch hoặc rời hàng chờ này?')) return;
    void a.run(
      async () => {
        try {
          await post('/public/reservations/change', {
            code,
            version: booking.version,
            action,
            startAt: action === 'move' ? move + ':00+07:00' : undefined,
          });
          setMove('');
        } finally {
          await refresh();
        }
      },
      action === 'accept'
        ? 'Đã nhận lượt.'
        : action === 'move'
          ? 'Đã cập nhật giờ đến.'
          : 'Đã hủy.',
    );
  }
  const left = booking?.offer_until
    ? Math.max(0, Math.ceil((Date.parse(booking.offer_until) - now) / 1000))
    : 0;
  const future = booking && Date.parse(booking.start_at) > now;
  useEffect(() => {
    if (
      !notify ||
      !waiting ||
      !left ||
      !booking?.offer_until ||
      announced.current === booking.offer_until
    )
      return;
    announced.current = booking.offer_until;
    try {
      const alert = new Notification('NhatLee · Đến lượt bạn!', {
        body: 'Mở trang tra cứu để xác nhận trước ' + time(booking.offer_until),
      });
      alert.onclick = () => window.focus();
    } catch {
      setNotify(false);
      setError('Trình duyệt chỉ hỗ trợ thông báo trong trang này.');
    }
  }, [notify, waiting, left, booking]);
  const calendar = booking
    ? new URLSearchParams({
        action: 'TEMPLATE',
        text: 'Dùng bữa tại NhatLee Ramen House',
        dates: stamp(booking.start_at) + '/' + stamp(booking.end_at),
      })
    : null;
  return (
    <div className="card booking-details">
      <label>
        Mã tra cứu riêng · Hãy lưu trước khi rời trang
        <input readOnly value={code} onFocus={(e) => e.target.select()} />
      </label>
      <div className="actions">
        <button
          className="button outline"
          onClick={() => void a.run(() => navigator.clipboard.writeText(code), 'Đã sao chép mã.')}
        >
          Sao chép mã
        </button>
        <button className="button ghost" onClick={() => void refresh()}>
          Cập nhật
        </button>
      </div>
      <Feedback error={error || a.error} message={a.message} />
      {booking && (
        <>
          <h2 role="status">
            {waiting
              ? booking.offer_until
                ? left
                  ? 'Đến lượt bạn!'
                  : 'Đã hết hạn nhận lượt'
                : 'Đang chờ bàn'
              : labels[booking.status]}
          </h2>
          <p>
            {booking.customer_name} · {booking.guest_count} khách · {time(booking.start_at)}{' '}
            {booking.seats && ' · Bàn ' + booking.seats}
          </p>
          {booking.package_name && (
            <div>
              <h3>
                {kinds[booking.experience_kind ?? 'omakase']} · {booking.package_name}
              </h3>
              <p>
                Đầu bếp {booking.chef} · Quầy {booking.counter}{' '}
                {booking.seat_numbers.length > 0 && ' · Ghế ' + booking.seat_numbers.join(', ')}
              </p>
              <p>
                {time(booking.start_at)} – {time(booking.end_at)} ·{' '}
                {money(booking.price * booking.guest_count)}
              </p>
              <p>Đặt cọc · {booking.deposit_policy}</p>
              {booking.avoid_ingredients && (
                <p>Thành phần cần tránh · {booking.avoid_ingredients}</p>
              )}
            </div>
          )}
          {booking.ticket && (
            <div className="meal-plan">
              <strong>Số chờ #{booking.ticket}</strong>
              {['pending', 'confirmed', 'arrived'].includes(booking.status) && (
                <>
                  <ol className="queue-rail">
                    {['Đã lấy số', 'Mời nhận chỗ', 'Đã xác nhận', 'Đã đến quán'].map((title, i) => {
                      const step =
                        booking.status === 'arrived'
                          ? 3
                          : booking.status === 'confirmed'
                            ? 2
                            : booking.offer_until
                              ? 1
                              : 0;
                      return (
                        <li
                          key={title}
                          data-filled={i <= step}
                          aria-current={i === step ? 'step' : undefined}
                        >
                          <b>{i < step ? '✓' : i + 1}</b>
                          {title}
                        </li>
                      );
                    })}
                  </ol>
                  {waiting && !booking.offer_until && (
                    <div className="queue-people" aria-label={booking.ahead + ' nhóm trước bạn'}>
                      {Array.from({ length: Math.min(12, booking.ahead) }, (_, i) => (
                        <i key={i} />
                      ))}
                      {booking.ahead > 12 && <>+{booking.ahead - 12} </>}
                      <strong>Bạn</strong>
                    </div>
                  )}
                  {waiting && booking.offer_until && (
                    <progress aria-label="Thời gian nhận chỗ còn lại" max={300} value={left} />
                  )}
                </>
              )}
            </div>
          )}
          {waiting &&
            (!booking.offer_until ? (
              <div>
                <p>{booking.ahead} nhóm phía trước trong cùng khung giờ và khu vực.</p>
                <p>
                  {booking.average_wait !== null
                    ? 'Ước tính ' +
                      booking.average_wait +
                      ' phút dựa trên các nhóm cùng số khách được mời trong 30 ngày qua.'
                    : 'Chưa đủ lịch sử để ước tính lúc có bàn. Mỗi nhóm trước có tối đa 5 phút để nhận lượt.'}{' '}
                  Giữ trang mở để nhận thông báo.
                </p>
                {'Notification' in window && !notify && (
                  <button
                    className="button outline"
                    onClick={() =>
                      void a.run(async () => {
                        if ((await Notification.requestPermission()) !== 'granted')
                          throw new Error(
                            'Trình duyệt chưa cho phép thông báo. Hãy theo dõi tại đây.',
                          );
                        setNotify(true);
                      }, 'Đã bật thông báo cho lượt này. Hãy giữ trang mở.')
                    }
                  >
                    Bật thông báo trình duyệt
                  </button>
                )}
              </div>
            ) : left > 0 ? (
              <div className="notice">
                <p>
                  Còn {Math.floor(left / 60)} phút {left % 60} giây để giữ bàn.
                </p>
                <button className="button" disabled={a.busy} onClick={() => change('accept')}>
                  Xác nhận đến
                </button>
              </div>
            ) : (
              <p>Quán sẽ chuyển lượt cho nhóm tiếp theo.</p>
            ))}
          {booking.status === 'confirmed' && calendar && (
            <a
              target="_blank"
              rel="noreferrer"
              href={'https://calendar.google.com/calendar/render?' + calendar}
            >
              Thêm vào Google Calendar
            </a>
          )}
          {future && ['confirmed', 'pending'].includes(booking.status) && (
            <>
              {!waiting && !booking.package_name && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    change('move');
                  }}
                >
                  <label>
                    Đổi giờ đến · Giờ Việt Nam
                    <input
                      required
                      type="datetime-local"
                      value={move}
                      onChange={(e) => setMove(e.target.value)}
                    />
                  </label>
                  <button className="button outline" disabled={a.busy || !move}>
                    Đổi lịch
                  </button>
                </form>
              )}
              <button className="button ghost" disabled={a.busy} onClick={() => change('cancel')}>
                {waiting ? 'Rời hàng chờ' : 'Hủy lịch'}
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
