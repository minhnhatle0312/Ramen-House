import { useState } from 'react';
import { Link } from 'react-router-dom';
type Tier = {
  name: string;
  minimum: number;
  discount: number;
  benefit: string;
  booking_priority: boolean;
};
export function TierPreview({ tiers, earned }: { tiers: Tier[]; earned?: number }) {
  const [selected, set] = useState<number>();
  const points = earned ?? 0;
  const next = tiers.find((t) => +t.minimum > points);
  const tier = tiers.find((t) => t.minimum === selected) ?? next ?? tiers.at(-1);
  if (!tier) return null;
  const missing = Math.max(0, tier.minimum - points);
  return (
    <div className="chapter club">
      <div className="chapter-text">
        <small>会員証　/　QUYỀN LỢI THÀNH VIÊN</small>
        <h2>Khám phá hạng thẻ</h2>
        <div className="chapter-tabs">
          {tiers.map((t) => (
            <button key={t.name} aria-pressed={t === tier} onClick={() => set(t.minimum)}>
              {t.name}
            </button>
          ))}
        </div>
        <div aria-live="polite" className="chapter-change" key={tier.name}>
          <p>
            {tier.benefit} {tier.booking_priority && 'Ưu tiên đặt bàn.'}
          </p>
          {earned !== undefined ? (
            <>
              <progress
                aria-label="Tiến độ tích điểm"
                max={+tier.minimum || 1}
                value={missing ? points : +tier.minimum || 1}
              />
              <p>
                {missing
                  ? 'Còn ' + missing + ' điểm để đạt hạng ' + tier.name
                  : 'Đã đủ điểm cho hạng ' + tier.name}
              </p>
            </>
          ) : (
            <p>
              Tích lũy từ {tier.minimum} điểm ·{' '}
              <a href="#member-access">Đăng nhập để xem tiến độ</a>
            </p>
          )}
        </div>
        <div className="chapter-links">
          <Link to="/thuc-don?group=saved">Món đã thích →</Link>
          <Link to="/kham-pha#ho-chieu">Hộ chiếu ramen →</Link>
        </div>
      </div>
      <div className="pass-stage">
        <div className="club-pass" key={tier.name} data-rank={tiers.indexOf(tier) % 3}>
          <small>NHATLEE　/　会員</small>
          <strong>{tier.name}</strong>
          <span>
            Từ {tier.minimum} điểm · Giảm {tier.discount}%
          </span>
        </div>
      </div>
    </div>
  );
}
