import { DishRatings } from './DishRatings';
import { createPortal } from 'react-dom';
import { useRef, useState, useEffect, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, X, Expand } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useResource } from '../../services/api/hooks';
import { money } from '../../services/api/client';
import type { Dish } from '../../services/api/types';
import { dishImages } from './dishImages';

export function DishGallery({
  dish,
  index = 0,
  children,
}: {
  dish: Dish;
  index?: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="dish-zoom"
        aria-label={'Xem bộ ảnh và đánh giá · ' + dish.name}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {children}
        <span aria-hidden="true">
          <Expand size={17} />
        </span>
      </button>
      {open && <GalleryDialog dish={dish} start={index} close={() => setOpen(false)} />}
    </>
  );
}

function GalleryDialog({ dish, start, close }: { dish: Dish; start: number; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const touch = useRef(0);
  const [index, select] = useState(start);
  const images = dishImages(dish);
  const current = images[index] ?? images[0]!;
  const move = (by: number) => select((i) => (i + by + images.length) % images.length);
  const { data, error } = useResource<{
    reviews: { display_name: string; rating: number; body: string }[];
    distribution: { rating: number; count: number }[];
  }>('/public/reviews');
  const count = data?.distribution.reduce((s, r) => s + r.count, 0) ?? 0;
  const score =
    count && data
      ? (data.distribution.reduce((s, r) => s + r.rating * r.count, 0) / count).toFixed(1)
      : '';
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className="dish-viewer"
      aria-label={dish.name}
      onClose={(e) => {
        if (!e.currentTarget.open) close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') move(1);
        if (e.key === 'ArrowLeft') move(-1);
      }}
    >
      <div className="viewer-grid">
        <button className="viewer-close" aria-label="Đóng bộ ảnh" onClick={close}>
          <X />
        </button>
        <div
          className="viewer-stage"
          onTouchStart={(e) => (touch.current = e.touches[0]!.clientX)}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0]!.clientX - touch.current;
            if (Math.abs(dx) > 48) move(dx < 0 ? 1 : -1);
          }}
        >
          <img key={current.url} src={current.url} alt={current.alt || dish.name} />
          {images.length > 1 && (
            <>
              <button aria-label="Ảnh trước" onClick={() => move(-1)}>
                <ChevronLeft />
              </button>
              <button aria-label="Ảnh sau" onClick={() => move(1)}>
                <ChevronRight />
              </button>
            </>
          )}
          <small aria-live="polite">
            {index + 1} / {images.length}
          </small>
        </div>
        <div className="viewer-copy">
          <small>
            {dish.name_ja} · {money(dish.price)}
          </small>
          <h2>{dish.name}</h2>
          {images.length > 1 && (
            <div className="viewer-strip">
              {images.map((m, i) => (
                <button
                  key={m.url}
                  aria-pressed={i === index}
                  aria-label={'Ảnh ' + (i + 1)}
                  onClick={() => select(i)}
                >
                  <img src={m.url} alt="" />
                </button>
              ))}
            </div>
          )}
          <p>{dish.description}</p>
          <DishRatings key={dish.id} dishId={dish.id} />
          <h3>Đánh giá về quán</h3>
          {count > 0 ? (
            <>
              <strong>
                ★ {score} / 5 · {count} đánh giá
              </strong>
              {data?.reviews.slice(0, 2).map((r, i) => (
                <blockquote key={i}>
                  <b>
                    {r.display_name} · {'★'.repeat(r.rating)}
                  </b>
                  <br />
                  {r.body}
                </blockquote>
              ))}
            </>
          ) : (
            <p>
              {error
                ? 'Chưa tải được đánh giá.'
                : data
                  ? 'Chưa có đánh giá công khai.'
                  : 'Đang tải đánh giá…'}
            </p>
          )}
          <div className="actions">
            <Link onClick={close} to={'/thuc-don/' + dish.slug}>
              Chi tiết món
            </Link>
            <Link onClick={close} to="/ghe-quan">
              Ghé quán
            </Link>
          </div>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
