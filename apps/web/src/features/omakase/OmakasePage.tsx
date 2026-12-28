import { Seasons } from './Seasons';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Feedback } from '../../components/feedback/Feedback';
import { useDiningContent } from '../dining-theme/useDiningTheme';
import { money, post, time } from '../../services/api/client';
import { useAction } from '../../services/api/hooks';
import { BookingDetails } from '../../pages/public/reservation/BookingDetails';
import { kinds, minutes, useSchedule, type Slot } from './schedule';

export function OmakasePage() {
  const c = useDiningContent().data?.content;
  const r = useSchedule<{ slots: Slot[] }>('/public/omakase');
  const [kind, filter] = useState(() => {
    const k = new URLSearchParams(location.search).get('kind');
    return k && Object.hasOwn(kinds, k) ? k : '';
  });
  const [chef, chooseChef] = useState('');
  const chefs = Array.from(new Set((r.data?.slots ?? []).map((s) => s.chef)));
  const [chapter, change] = useState(0);
  const [id, setId] = useState(() => new URLSearchParams(location.search).get('slot') || ''),
    [code, setCode] = useState(''),
    [date, setDate] = useState('');
  const slots = (r.data?.slots ?? []).filter(
    (s) =>
      (!kind || s.experience_kind === kind) &&
      (!chef || s.chef === chef) &&
      (!date || new Date(Date.parse(s.start_at) + 7 * 3600000).toISOString().slice(0, 10) === date),
  );
  const selected = slots.find((s) => s.id === id) ?? slots[0];
  useEffect(() => {
    if (selected && id !== selected.id) setId(selected.id);
  }, [id, selected]);
  return (
    <section className="section omakase-page">
      {code ? (
        <BookingDetails code={code} />
      ) : (
        <>
          <Seasons />
          <div className="chapter counter-guide">
            <div className="chapter-art">
              <img
                key={chapter}
                src={['/images/counter.jpg', '/images/broth.jpg', '/images/lanterns.jpg'][chapter]}
                alt={
                  ['Đầu bếp hoàn thiện món ăn', 'Nước dùng tại quầy', 'Đèn lồng trước quán'][
                    chapter
                  ]
                }
              />
            </div>
            <div className="chapter-text">
              <small>お任せ　/　TRẢI NGHIỆM TẠI QUẦY</small>
              <h2>Một chỗ bên quầy</h2>
              <div className="chapter-tabs">
                {['Đầu bếp', 'Theo mùa', 'Trước khi đến'].map((t, i) => (
                  <button key={i} aria-pressed={chapter === i} onClick={() => change(i)}>
                    {t}
                  </button>
                ))}
              </div>
              <div className="chapter-change" key={chapter + '-' + selected?.id} aria-live="polite">
                <p>
                  {
                    [
                      c?.chefIntro ||
                        'Ngồi bên quầy, theo dõi đầu bếp hoàn thiện từng món theo mùa.',
                      selected?.seasonal_menu ||
                        c?.seasonalMenu ||
                        'Thực đơn sẽ được cập nhật theo suất.',
                      selected?.deposit_policy
                        ? 'Chính sách đặt cọc · ' + selected.deposit_policy
                        : 'Hãy ghi rõ dị ứng khi đặt và lưu mã tra cứu để kiểm tra lịch hẹn.',
                    ][chapter]
                  }
                </p>
                {selected && (
                  <strong>
                    {selected.chef} · {minutes(selected)} phút · {money(selected.price)} / khách
                  </strong>
                )}
              </div>
              <div className="chapter-links">
                <a href="#lich-quay">Chọn ngày và ghế ↓</a>
                <Link to="/tra-cuu-dat-ban">Xem lịch đã đặt →</Link>
              </div>
            </div>
          </div>
          <div className="omakase-layout" id="lich-quay">
            <div className="omakase-options">
              <label>
                Loại trải nghiệm
                <select
                  value={kind}
                  onChange={(e) => {
                    filter(e.target.value);
                    setId('');
                  }}
                >
                  <option value="">Tất cả trải nghiệm</option>
                  {Object.entries(kinds).map(([k, v]) => (
                    <option value={k} key={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Đầu bếp
                <select
                  value={chef}
                  onChange={(e) => {
                    chooseChef(e.target.value);
                    setId('');
                  }}
                >
                  <option value="">Tất cả đầu bếp</option>
                  {chefs.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label>
                Ngày trải nghiệm · Giờ Việt Nam
                <input
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setId('');
                  }}
                />
              </label>
              <div className="row between">
                <button
                  className="text-link"
                  onClick={() => {
                    setDate('');
                    setId('');
                  }}
                >
                  Tất cả ngày
                </button>
                <button className="text-link" onClick={() => void r.reload()}>
                  Cập nhật
                </button>
              </div>
              <Feedback error={r.error} loading={!r.data && r.loading} />
              {slots.map((s) => (
                <button
                  key={s.id}
                  className="omakase-option"
                  aria-pressed={s.id === selected?.id}
                  onClick={() => setId(s.id)}
                >
                  <span>
                    {time(s.start_at)} · {minutes(s)} phút
                  </span>
                  <strong>
                    {kinds[s.experience_kind]} · {s.package_name}
                  </strong>
                  <span>
                    {s.chef} · Quầy {s.counter}
                  </span>
                  <span>
                    {money(s.price)} / khách ·{' '}
                    {s.available.length
                      ? 'Còn ' + s.available.length + '/' + s.capacity + ' ghế'
                      : 'Chờ lượt'}
                  </span>
                </button>
              ))}
              {!r.loading && !r.error && !slots.length && (
                <p className="notice">
                  {date || kind || chef
                    ? 'Chưa có suất mở theo lựa chọn này.'
                    : 'Quán chưa mở lịch mới.'}
                </p>
              )}
              <Link to="/tra-cuu-dat-ban">Tra cứu suất đã đặt</Link>
              <Link to="/dat-ban">Đặt bàn thường</Link>
            </div>
            {selected ? (
              <SeatForm key={selected.id} slot={selected} reload={r.reload} done={setCode} />
            ) : (
              <div className="card">
                <h2>{id ? 'Suất đã ngừng nhận khách' : 'Thực đơn theo mùa'}</h2>
                <p>{c?.seasonalMenu}</p>
                {c && (
                  <p>
                    Tham khảo · {money(c.omakasePrice)} / khách · {c.omakaseDuration} phút{' '}
                    {c.isDemo && '· Minh họa'}
                  </p>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function SeatForm({
  slot: s,
  reload,
  done,
}: {
  slot: Slot;
  reload: () => Promise<void>;
  done: (code: string) => void;
}) {
  const [gift, wrap] = useState(false);
  const [guests, setGuests] = useState(1),
    [picked, setPicked] = useState<number[]>(() => {
      const q = new URLSearchParams(location.search),
        seat = Number(q.get('seat'));
      return q.get('slot') === s.id && s.available.includes(seat) ? [seat] : [];
    });
  const seats = picked.filter((n) => s.available.includes(n));
  const wait = s.available.length < guests;
  const adjacent = [...s.available]
    .sort((a, b) => a - b)
    .map((n) => Array.from({ length: guests }, (_, i) => n + i))
    .find((group) => group.every((n) => s.available.includes(n)));
  const a = useAction();
  return (
    <form
      className="card omakase-form"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void a.run(async () => {
          if (gift && String(f.get('notes')).length > 210)
            throw Error('Vui lòng rút gọn phần yêu cầu ăn uống còn 210 ký tự khi tặng quà.');
          try {
            const result = await post<{ lookupCode: string }>('/public/omakase/' + s.id + '/book', {
              guests,
              seats: wait ? [] : seats,
              wait,
              name: f.get('name'),
              contact: f.get('contact'),
              avoid: f.get('avoid'),
              notes: [
                gift
                  ? 'Tặng ' +
                    kinds[s.experience_kind] +
                    ' cho ' +
                    f.get('recipient') +
                    ' · Liên hệ người đặt về thẻ quà. ' +
                    f.get('wish')
                  : '',
                f.get('notes'),
              ]
                .filter(Boolean)
                .join('\n'),
              accepted: f.has('accepted'),
            });
            done(result.lookupCode);
            window.scrollTo(0, 0);
          } catch (error) {
            await reload();
            throw error;
          }
        }, '');
      }}
    >
      <p className="eyebrow">
        {s.area_name} · {time(s.start_at)}
      </p>
      <small>{kinds[s.experience_kind]}</small>
      <h2>{s.package_name}</h2>
      {s.experience_kind !== 'omakase' && <p className="notice">{s.seasonal_menu}</p>}
      <p className="omakase-copy">{s.seasonal_menu}</p>
      <label>
        Số khách
        <select
          value={guests}
          onChange={(e) => {
            setGuests(Number(e.target.value));
            setPicked([]);
          }}
        >
          {Array.from({ length: s.capacity }, (_, n) => (
            <option key={n} value={n + 1}>
              {n + 1} khách
            </option>
          ))}
        </select>
      </label>
      <div className="chef-counter">
        Đầu bếp {s.chef} · Quầy {s.counter}
      </div>
      {guests > 1 &&
        !wait &&
        (adjacent ? (
          <button type="button" className="text-link" onClick={() => setPicked(adjacent)}>
            Chọn {guests} ghế liền nhau
          </button>
        ) : (
          <p>Chỉ còn ghế rời cho nhóm này.</p>
        ))}
      <div className="counter-seats">
        {Array.from({ length: s.capacity }, (_, index) => {
          const n = index + 1,
            checked = seats.includes(n),
            free = s.available.includes(n);
          return (
            <button
              type="button"
              key={n}
              aria-label={'Ghế ' + n + (free ? '' : ' đã có khách')}
              disabled={wait || !free}
              aria-pressed={checked}
              onClick={() =>
                setPicked(
                  checked
                    ? seats.filter((v) => v !== n)
                    : [...seats.slice(Math.max(0, seats.length - guests + 1)), n],
                )
              }
            >
              {n}
            </button>
          );
        })}
      </div>
      <p role="status">
        {wait
          ? 'Không đủ ghế. Khi có chỗ, quán sẽ tự xếp ghế và giữ tối đa 5 phút để bạn xác nhận.'
          : 'Đã chọn ' + seats.length + '/' + guests + ' ghế · Ghế mờ đã có khách.'}
      </p>
      <div className="two-columns">
        <label>
          Họ tên
          <input name="name" autoComplete="name" minLength={2} maxLength={100} required />
        </label>
        <label>
          Liên hệ
          <input
            name="contact"
            type="tel"
            autoComplete="tel"
            minLength={8}
            maxLength={30}
            required
          />
        </label>
      </div>
      <label>
        Dị ứng và thành phần cần tránh
        <textarea name="avoid" maxLength={500} />
      </label>
      <label>
        Yêu cầu ăn uống khác
        <input name="notes" maxLength={gift ? 210 : 500} />
      </label>
      <strong>
        {guests} × {money(s.price)} = {money(s.price * guests)}
      </strong>
      <label className="check">
        <input type="checkbox" checked={gift} onChange={(e) => wrap(e.target.checked)} />
        Tặng trải nghiệm này cho người thân
      </label>
      {gift && (
        <div className="meal-plan">
          <h3>Quà bên quầy · {s.package_name}</h3>
          <label>
            Tên người nhận
            <input name="recipient" maxLength={45} required pattern=".*\S.*" />
          </label>
          <label>
            Lời chúc nhờ quán chuyển
            <textarea name="wish" maxLength={130} />
          </label>
          <p>
            Quán sẽ nhận yêu cầu cùng thông tin đặt ghế. Liên hệ quầy để thanh toán và nhận thẻ quà
            tặng. Gửi biểu mẫu chưa phát hành thẻ.
          </p>
        </div>
      )}
      <p className="notice omakase-copy">Chính sách đặt cọc · {s.deposit_policy}</p>
      <label className="check">
        <input
          key={guests + '-' + seats.join(',') + '-' + wait}
          type="checkbox"
          name="accepted"
          required
        />
        Tôi đồng ý với chính sách đặt cọc và{' '}
        {wait ? 'đăng ký chờ cho nhóm.' : 'vị trí ghế đã chọn.'}
      </label>
      <Feedback error={a.error} />
      <button className="button" disabled={a.busy || (!wait && seats.length !== guests)}>
        {wait ? 'Đăng ký chờ' : 'Xác nhận đặt ghế'}
      </button>
    </form>
  );
}
