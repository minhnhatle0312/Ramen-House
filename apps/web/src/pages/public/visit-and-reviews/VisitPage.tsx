import { Locations } from '../../../features/visit/Locations';
import { MealRatings, type Score } from '../../../features/menu-gallery/DishRatings';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useResource, useAction } from '../../../services/api/hooks';
import { post, time } from '../../../services/api/client';
import { useDiningContent } from '../../../features/dining-theme/useDiningTheme';
import { Feedback } from '../../../components/feedback/Feedback';
interface Review {
  display_name: string;
  rating: number;
  body: string;
  reply: string | null;
  created_at: string;
}
export function VisitPage() {
  const r = useDiningContent(),
    reviews = useResource<{ reviews: Review[]; distribution: { rating: number; count: number }[] }>(
      '/public/reviews',
    ),
    c = r.data?.content;
  const total = reviews.data?.distribution.reduce((s, d) => s + d.count, 0) ?? 0,
    average = total
      ? (reviews.data!.distribution.reduce((s, d) => s + d.rating * d.count, 0) / total).toFixed(1)
      : null;
  return (
    <section className="section">
      <Feedback error={r.error || reviews.error} />
      <Locations />
      <div className="two-columns">
        <div className="card visit-address">
          <div className="visit-photo">
            <img src="/images/lanterns.jpg" alt="Ánh đèn trước cửa quán" />
            <div className="rain" aria-hidden="true" />
          </div>
          <h2>{c?.name}</h2>
          <p>{c?.address || 'Địa chỉ chính thức đang được cập nhật.'}</p>
          <p>Giờ phục vụ: {c?.hours}</p>
          <p>Liên hệ: {c?.phone || 'Đang cập nhật'}</p>
          {c?.mapUrl && (
            <a className="button outline" href={c.mapUrl} target="_blank" rel="noreferrer">
              Chỉ đường đến quán
            </a>
          )}
          <Link className="button" to="/dat-ban">
            Đặt bàn
          </Link>
        </div>
        <div className="card">
          <h2>Những lời nhắn sau bữa ăn</h2>
          <p>
            {average
              ? `${average}/5 · ${total} đánh giá đã công bố`
              : 'Chưa có đánh giá. Bạn có thể là người đầu tiên chia sẻ trải nghiệm.'}
          </p>
          {[5, 4, 3, 2, 1].map((n) => (
            <div className="rating-row" key={n}>
              <span>{n} sao</span>
              <progress
                max={total || 1}
                value={reviews.data?.distribution.find((d) => d.rating === n)?.count ?? 0}
              />
              <span>{reviews.data?.distribution.find((d) => d.rating === n)?.count ?? 0}</span>
            </div>
          ))}
          <Link to="/viet-danh-gia">Viết đánh giá bằng mã lượt của bạn</Link>
        </div>
      </div>
      <div className="review-list">
        {reviews.data?.reviews.map((review, i) => (
          <article className="card" key={i}>
            <div className="row between">
              <h3>{review.display_name}</h3>
              <span>{'★'.repeat(review.rating)}</span>
            </div>
            <p>{review.body}</p>
            <small>{time(review.created_at)}</small>
            {review.reply && <blockquote>Nhà hàng: {review.reply}</blockquote>}
          </article>
        ))}
      </div>
    </section>
  );
}
export function WriteReviewPage() {
  const a = useAction(),
    [code, setCode] = useState(
      () => new URLSearchParams(location.hash.slice(1)).get('invite') ?? '',
    ),
    [items, setItems] = useState<Score[]>([]),
    [name, setName] = useState(''),
    [rating, setRating] = useState(5),
    [body, setBody] = useState(''),
    [done, setDone] = useState(false);
  return (
    <section className="section narrow">
      <p className="eyebrow">CẢM ƠN BẠN ĐÃ GHÉ QUÁN</p>
      <h1>Bữa ăn của bạn thế nào?</h1>
      {!done && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void a.run(async () => {
              await post('/public/reviews', { code, displayName: name, rating, body, items });
              setDone(true);
            }, 'Đã gửi đánh giá, đang chờ nhà hàng duyệt.');
          }}
        >
          <label>
            Mã đánh giá sau thanh toán
            <input
              required
              value={code}
              onChange={(e) => {
                setItems([]);
                setCode(e.target.value.trim());
              }}
            />
          </label>
          <label>
            Tên hiển thị
            <input required value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Đánh giá
            <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} sao
                </option>
              ))}
            </select>
          </label>
          <label>
            Cảm nhận của bạn
            <textarea
              required
              minLength={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
          <MealRatings key={code} code={code} items={items} set={setItems} />
          <button className="button" disabled={a.busy}>
            Gửi cảm nhận
          </button>
        </form>
      )}
      <Feedback error={a.error} message={a.message} />
    </section>
  );
}
