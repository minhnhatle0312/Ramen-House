import { meal, mealText } from '../../../experience/MealPlan';
import { recall, remember } from '../../../experience/TransitionManager';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAction, useResource } from '../../../services/api/hooks';
import { post, time } from '../../../services/api/client';
import { useDiningContent } from '../../../features/dining-theme/useDiningTheme';
import { Feedback } from '../../../components/feedback/Feedback';
import { SeatPicker, type Schedule } from './SeatPicker';
import { BookingDetails } from './BookingDetails';
const today = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

export function ReservationPage() {
  const [params] = useSearchParams(),
    r = useDiningContent(),
    a = useAction();
  const proposed = params.get('when') ?? '';
  const fromRoom = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(proposed) && proposed.slice(0, 10) >= today();
  const [plan] = useState(meal),
    [include, attach] = useState(params.has('plan'));
  const [previous] = useState(() =>
    recall<{ date: string; slot: string; guests: number; preference: string; area: string } | null>(
      'booking',
      null,
    ),
  );
  const [date, setDate] = useState(() =>
      fromRoom
        ? proposed.slice(0, 10)
        : previous && previous.date >= today()
          ? previous.date
          : today(),
    ),
    [guests, setGuests] = useState(
      fromRoom
        ? Math.min(30, Math.max(1, Number(params.get('guests')) || 1))
        : previous?.guests || 2,
    ),
    [area, setArea] = useState(
      params.get('area') ?? (params.has('table') ? '' : (previous?.area ?? '')),
    ),
    [preference, setPreference] = useState(params.has('table') ? '' : (previous?.preference ?? '')),
    [slot, setSlot] = useState(
      fromRoom ? proposed.slice(11) : previous?.date === date ? previous.slot : '',
    ),
    [choice, setChoice] = useState(params.get('table') ?? ''),
    [result, setResult] = useState('');
  const areaId = r.data?.areas.some((t) => t.id === area) ? area : '';
  const query = new URLSearchParams({
    date: date || today(),
    guestCount: String(guests || 1),
    preference,
  });
  if (areaId) query.set('areaId', areaId);
  const { data, loading, error, reload } = useResource<Schedule>(
    '/public/reservations/availability?' + query,
  );
  useEffect(() => {
    remember('booking', { date, guests, slot, area, preference });
  }, [date, guests, slot, area, preference]);
  const wanted = params.get('table');
  function reset() {
    setSlot('');
    setChoice(wanted || '');
  }
  const schedule = date === data?.date && !error ? data : null;
  const tables = schedule?.tables ?? [];
  const selected = tables.find((t) => t.id === choice && t.slots.includes(slot));
  const wait = choice === 'wait' && !!tables.length && !tables.some((t) => t.slots.includes(slot));
  const manual = choice === 'manual';
  const valid = !!schedule?.slots.includes(slot) && !!(selected || manual || wait);
  return (
    <section className="section visual-booking">
      <p className="eyebrow">予約 / NHATLEE RAMEN HOUSE</p>
      <h2>Một cuộc hẹn bên quầy</h2>
      <div className="actions">
        <Link to="/omakase">Xem suất và chọn ghế Omakase</Link>
        <Link to="/omakase?kind=workshop">Lớp làm ramen</Link>
        <Link to="/omakase?kind=chef">Hẹn đầu bếp</Link>
        <Link to="/hen-nhom">Bình chọn giờ ăn cùng nhóm</Link>
      </div>
      {proposed && (
        <p className="notice">
          {!fromRoom
            ? 'Ngày hẹn đã qua hoặc không hợp lệ. Hãy chọn ngày khác.'
            : schedule && !schedule.slots.includes(proposed.slice(11))
              ? 'Giờ bình chọn không có trong lịch. Hãy chọn giờ khác.'
              : 'Đã điền lịch hẹn của nhóm. Kiểm tra lại số khách và vị trí trước khi đặt.'}
        </p>
      )}
      <p>Giờ Việt Nam · Nhận khách từ 11:00 đến trước 21:00 · Dùng bữa 90 phút</p>
      {result ? (
        <BookingDetails code={result} />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid || loading) return;
            const fields = new FormData(e.currentTarget);
            const notes = [
              ...fields.getAll('requests'),
              fields.get('allergy') ? 'Dị ứng – ' + fields.get('allergy') : '',
              fields.get('surprise')
                ? 'Nhờ quán chuyển riêng khi phục vụ · ' + fields.get('surprise')
                : '',
              fields.get('notes'),
              include && plan ? mealText(plan) : '',
            ]
              .filter(Boolean)
              .join('\n');
            void a.run(async () => {
              if (notes.length > 1000)
                throw new Error(
                  'Tổng ghi chú và món dự kiến vượt 1.000 ký tự. Hãy rút gọn nội dung.',
                );
              try {
                const response = await post<{ lookupCode: string }>('/public/reservations', {
                  name: fields.get('name'),
                  contact: fields.get('contact'),
                  guestCount: guests,
                  areaId: areaId || null,
                  preference,
                  tableId: selected?.id,
                  wait,
                  startAt: date + 'T' + slot + ':00+07:00',
                  notes,
                });
                remember('booking', null);
                setResult(response.lookupCode);
                window.scrollTo(0, 0);
              } catch (err) {
                await reload();
                throw err;
              }
            }, '');
          }}
        >
          <div className="card">
            <h2>01 · Chọn chỗ</h2>
            <div className="two-columns">
              <label>
                Ngày đến
                <input
                  type="date"
                  required
                  min={today()}
                  value={date}
                  onChange={(e) => {
                    reset();
                    setDate(e.target.value);
                  }}
                />
              </label>
              <label>
                Số khách
                <input
                  type="number"
                  required
                  min={1}
                  max={30}
                  value={guests || ''}
                  onChange={(e) => {
                    reset();
                    setGuests(Number(e.target.value));
                  }}
                />
              </label>
              <label>
                Khu vực
                <select
                  value={areaId}
                  onChange={(e) => {
                    reset();
                    setArea(e.target.value);
                  }}
                >
                  <option value="">Tất cả khu vực</option>
                  {r.data?.areas.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Vị trí
                <select
                  value={preference}
                  onChange={(e) => {
                    reset();
                    setPreference(e.target.value);
                  }}
                >
                  <option value="">Tất cả vị trí</option>
                  <option value="window">Cạnh cửa sổ</option>
                  <option value="private">Riêng tư</option>
                  <option value="counter">Chỗ tại quầy</option>
                </select>
              </label>
            </div>
            <div className="row between">
              <h3>Giờ đến</h3>
              {wanted && (
                <small>
                  Ưu tiên bàn từ chuyến tham quan. Hãy kiểm tra lại tình trạng theo giờ.
                </small>
              )}
              <button
                type="button"
                className="text-link"
                disabled={loading}
                onClick={() => void reload()}
              >
                Cập nhật
              </button>
            </div>
            <Feedback error={r.error || error} />
            {loading && <p role="status">Đang tìm bàn…</p>}
            {schedule && !schedule.slots.length && (
              <p>Hôm nay đã hết giờ đặt. Vui lòng chọn ngày khác.</p>
            )}
            <div className="booking-slots">
              {schedule?.slots.map((value) => {
                const count = tables.filter((t) => t.slots.includes(value)).length;
                return (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={slot === value}
                    onClick={() => {
                      setSlot(value);
                      setChoice(
                        tables.some((t) => t.id === wanted && t.slots.includes(value))
                          ? wanted!
                          : '',
                      );
                    }}
                  >
                    <strong>{value}</strong>
                    <small>{count ? count + ' bàn' : tables.length ? 'Chờ lượt' : 'Liên hệ'}</small>
                  </button>
                );
              })}
            </div>
            {slot && schedule?.slots.includes(slot) && (
              <>
                {!tables.length ? (
                  <p>Chưa có bàn đơn phù hợp. Bạn có thể nhờ quán tìm vị trí hoặc ghép bàn.</p>
                ) : (
                  <>
                    {!tables.some((t) => t.slots.includes(slot)) ? (
                      <button
                        type="button"
                        className="button"
                        aria-pressed={wait}
                        onClick={() => setChoice('wait')}
                      >
                        {wait ? 'Đã chọn chờ lượt' : 'Chọn danh sách chờ'}
                      </button>
                    ) : (
                      <p>Chọn bàn trống trên sơ đồ để xác nhận ngay.</p>
                    )}
                    <SeatPicker
                      tables={tables}
                      slot={slot}
                      selected={selected}
                      choose={setChoice}
                    />
                  </>
                )}
                <button
                  type="button"
                  className="button outline"
                  aria-pressed={manual}
                  onClick={() => setChoice('manual')}
                >
                  Nhờ quán xếp bàn và liên hệ xác nhận
                </button>
              </>
            )}
          </div>
          <div className="card">
            <h2>02 · Thông tin của bạn</h2>
            <p role="status">
              {slot
                ? slot +
                  ' · ' +
                  guests +
                  ' khách · ' +
                  (manual
                    ? 'Nhờ quán xếp bàn'
                    : wait
                      ? 'Chờ lượt'
                      : selected
                        ? 'Bàn ' + selected.code
                        : 'Chưa chọn bàn')
                : 'Hãy chọn giờ đến và vị trí.'}
            </p>
            {wait && (
              <p>
                Khi có bàn, bạn có tối đa 5 phút để xác nhận trên trang tra cứu trước giờ hẹn. Hãy
                giữ trang mở.
              </p>
            )}
            <label>
              Tên của bạn
              <input name="name" autoComplete="name" required minLength={2} maxLength={100} />
            </label>
            <label>
              Số liên hệ
              <input
                name="contact"
                type="tel"
                autoComplete="tel"
                required
                minLength={8}
                maxLength={30}
              />
            </label>
            {[
              'Trang trí sinh nhật',
              'Bàn đôi kỷ niệm',
              'Ghế trẻ em',
              'Ưu tiên yên tĩnh',
              'Khu vực sôi động',
              'Tư vấn buổi học làm ramen',
              'Tư vấn gặp đầu bếp',
            ].map((v) => (
              <label className="check" key={v}>
                <input type="checkbox" name="requests" value={v} />
                {v}
              </label>
            ))}
            {plan && (
              <label className="check meal-plan">
                <input
                  type="checkbox"
                  checked={include}
                  onChange={(e) => attach(e.target.checked)}
                />
                Ghi vào phiếu đặt · {mealText(plan)}. Khi đến, quét QR, kiểm tra giá rồi xác nhận
                lại.
              </label>
            )}
            <label>
              Dị ứng thực phẩm
              <input name="allergy" maxLength={180} />
            </label>
            <label>
              Lời nhắn bất ngờ cho người đi cùng
              <textarea
                name="surprise"
                maxLength={160}
                placeholder="Nhờ quán chuyển lời chúc khi mang món…"
              />
              <small>Nhân viên có thể đọc lời nhắn này trong ghi chú đặt bàn.</small>
            </label>
            <label>
              Dịp đặc biệt và lời nhắn
              <textarea name="notes" maxLength={700} />
            </label>
            <Feedback error={a.error} />
            <button className="button full" disabled={a.busy || loading || !valid}>
              {a.busy
                ? 'Đang gửi…'
                : manual
                  ? 'Gửi yêu cầu'
                  : wait
                    ? 'Đăng ký chờ'
                    : 'Xác nhận đặt bàn'}
            </button>
            <Link to="/tra-cuu-dat-ban">Tra cứu lịch đã đặt</Link>
          </div>
        </form>
      )}
    </section>
  );
}

export function LookupPage() {
  const [code, setCode] = useState('');
  return (
    <section className="section narrow">
      <h1>Tra cứu đặt bàn</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setCode(String(new FormData(e.currentTarget).get('code')).trim());
        }}
      >
        <label>
          Mã tra cứu riêng
          <input name="code" required minLength={20} maxLength={100} onChange={() => setCode('')} />
        </label>
        <button className="button">Xem lịch hẹn</button>
      </form>
      {code && <BookingDetails key={code} code={code} />}
    </section>
  );
}
