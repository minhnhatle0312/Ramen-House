import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useResource } from '../../services/api/hooks';
import type { Dish, RestaurantContent } from '../../services/api/types';
import { localClock } from './CinematicHero';

interface Pulse {
  areas: { id: string; name: string; free: number; total: number; seats: number }[];
  popular: { name: string; slug: string }[];
  minutes: number | null;
  asOf: string;
}
export function useRestaurantPulse(refreshMenu: () => Promise<void>) {
  const { data, error, reload } = useResource<Pulse>('/public/live');
  const [clock, setClock] = useState(localClock);
  useEffect(() => {
    let count = 0;
    const refresh = () => {
      setClock(localClock());
      if (document.hidden) return;
      void reload();
      if (++count % 2 === 0) void refreshMenu();
    };
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [reload, refreshMenu]);
  return { data, error, reload, clock };
}
export function RestaurantPulse({
  pulse,
  dishes,
  content,
}: {
  pulse: ReturnType<typeof useRestaurantPulse>;
  dishes: Dish[];
  content?: RestaurantContent;
}) {
  const { data, error, clock } = pulse;
  const hours = content?.hours
    ?.trim()
    .match(/^([01]?\d:[0-5]\d|2[0-3]:[0-5]\d)\s*[-–—]\s*([01]?\d:[0-5]\d|2[0-3]:[0-5]\d)$/);
  const start = hours?.[1]?.padStart(5, '0'),
    end = hours?.[2]?.padStart(5, '0');
  const open =
    start && end && start !== end
      ? start < end
        ? clock >= start && clock < end
        : clock >= start || clock < end
      : null;
  const free = data?.areas.reduce((n, a) => n + a.free, 0);
  const total = data?.areas.reduce((n, a) => n + a.total, 0);
  const counters = data?.areas.filter((a) => /omakase/i.test(a.name)) ?? [];
  const special = dishes.find((d) => d.available && d.highlights?.some((h) => h.kind === 'daily'));
  const feature = special ?? dishes.find((d) => d.featured && d.available);
  const limited = dishes.filter((d) => d.limited && d.available);
  return (
    <section className="journey pulse" aria-label="Tình hình quán">
      <div className="pulse-heading">
        <p className="eyebrow">・ TẠI QUÁN · {clock} GIỜ VIỆT NAM</p>
        <h2>{open === null ? 'Giờ phục vụ' : open ? 'Đang mở cửa' : 'Đang đóng cửa'}</h2>
        <p>{open ? 'Theo lịch, đóng lúc ' + end : content?.hours || 'Chưa công bố lịch'}</p>
        {content?.isDemo && <small>Dữ liệu minh họa</small>}
      </div>
      {error ? (
        <button className="button outline" onClick={() => void pulse.reload()}>
          Tải lại tình hình quán
        </button>
      ) : data ? (
        <dl>
          <div>
            <dt>Bàn nhận khách ngay · trong số bàn cho đặt</dt>
            <dd>
              {free} / {total}
            </dd>
          </div>
          <div>
            <dt>Chỗ tại quầy ngoài suất Omakase</dt>
            <dd>{counters.length ? counters.reduce((n, a) => n + a.seats, 0) : '—'}</dd>
          </div>
          <div>
            <dt>Thời gian ra món trung bình · 2 giờ qua</dt>
            <dd>
              {data.minutes === null
                ? 'Chưa có dữ liệu'
                : data.minutes === 0
                  ? 'Dưới 1 phút'
                  : data.minutes + ' phút'}
            </dd>
          </div>
        </dl>
      ) : (
        <p role="status">Đang tải tình hình quán…</p>
      )}
      <div className="pulse-notes">
        {feature && (
          <Link to={'/thuc-don/' + feature.slug}>
            {special ? 'Đặc biệt hôm nay' : 'Gợi ý từ quầy'} · {feature.name}
          </Link>
        )}
        {limited.map((d) => (
          <Link key={d.id} to={'/thuc-don/' + d.slug}>
            Sắp hết · {d.name}
          </Link>
        ))}
        {data && !error && (
          <details>
            <summary>
              {data.areas.reduce((sum, area) => sum + area.seats, 0)} chỗ trống theo khu vực
            </summary>
            {data.areas.map((area) => (
              <p key={area.id}>
                {area.name} · {area.free}/{area.total} bàn · {area.seats} chỗ trống
              </p>
            ))}
            <small>
              Cập nhật lúc{' '}
              {new Date(data.asOf).toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}
            </small>
          </details>
        )}
        <small>Chỗ trống thay đổi theo lịch đặt. Liên hệ quán để biết thời gian chờ bàn.</small>
      </div>
    </section>
  );
}

export function Community({ popular }: { popular: Pulse['popular'] }) {
  const reviews = useResource<{
    reviews: { display_name: string; rating: number; body: string }[];
  }>('/public/reviews');
  return (
    <section className="journey community">
      <div>
        <p className="eyebrow">08 / お客様 · CỘNG ĐỒNG</p>
        <h2>Chuyện từ những vị khách.</h2>
        {reviews.error ? (
          <button className="button outline" onClick={() => void reviews.reload()}>
            Tải lại đánh giá
          </button>
        ) : (
          reviews.data?.reviews.slice(0, 3).map((review, i) => (
            <blockquote key={i}>
              <p>“{review.body}”</p>
              <cite>
                {review.display_name} · {review.rating}/5 ★
              </cite>
            </blockquote>
          ))
        )}
        {reviews.data?.reviews.length === 0 && (
          <p>
            Chưa có đánh giá công khai. Nếu bạn đã ghé quán, hãy dùng mã trên hóa đơn để chia sẻ
            trải nghiệm.
          </p>
        )}
        <div className="actions">
          <Link to="/ghe-quan">Xem đánh giá</Link>
          <Link to="/viet-danh-gia">Viết đánh giá</Link>
        </div>
      </div>
      <aside>
        <h3>Được phục vụ nhiều hôm nay</h3>
        {popular.length ? (
          <ol>
            {popular.map((d) => (
              <li key={d.slug}>
                <Link to={'/thuc-don/' + d.slug}>{d.name}</Link>
              </li>
            ))}
          </ol>
        ) : (
          <p>Chưa có bảng xếp hạng hôm nay.</p>
        )}
        <small>Tính theo số phần đã phục vụ từ 00:00 giờ Việt Nam.</small>
      </aside>
    </section>
  );
}
