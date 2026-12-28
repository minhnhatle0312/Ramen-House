import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Dish } from '../../services/api/types';
import { money } from '../../services/api/client';
import { dishImages } from './dishImages';
import { DishGallery } from './DishGallery';
import { customizerPath } from '../ramen-customizer/recipes';

const tastes = ['Thanh nhẹ', 'Đậm đà', 'Cay nồng'];
export function MenuSpotlight({ dishes }: { dishes: Dish[] }) {
  const [taste, choose] = useState(0);
  const [offset, cycle] = useState(0);
  const choices = dishes
    .filter((d) => d.available && dishImages(d).length && d.broth)
    .sort((a, b) =>
      taste === 2
        ? b.spicy - a.spicy
        : taste === 1
          ? b.richness - a.richness
          : a.spicy - b.spicy || a.richness - b.richness,
    );
  const candidates = choices.filter((d) => taste !== 2 || d.spicy > 0);
  const dish = candidates.length ? candidates[offset % candidates.length] : undefined;
  if (!choices.length) return null;
  const photo = dish && dishImages(dish)[0];
  return (
    <div className="chapter menu-feature">
      <div className="chapter-text">
        <small>味覚　/　GỢI Ý TỪ BỘ LỌC</small>
        <div className="chapter-tabs">
          {tastes.map((label, i) => (
            <button
              key={label}
              aria-pressed={taste === i}
              onClick={() => {
                choose(i);
                cycle(0);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div aria-live="polite" key={dish?.id} className="chapter-change">
          {dish ? (
            <>
              <h2>{dish.name}</h2>
              <p>{dish.description}</p>
              <strong>
                {money(dish.price)} · Cay {dish.spicy}/3 · Đậm {dish.richness}/3
              </strong>
              <div className="chapter-links">
                <Link to={'/thuc-don/' + dish.slug}>Xem món →</Link>
                <Link to={customizerPath(dish.id, [])}>Tự chọn topping</Link>
                {candidates.length > 1 && (
                  <button onClick={() => cycle(offset + 1)}>Gợi ý khác ↻</button>
                )}
              </div>
            </>
          ) : (
            <p>Chưa có ramen cay trong bộ lọc này.</p>
          )}
        </div>
      </div>
      <div className="chapter-art">
        {dish && photo ? (
          <DishGallery dish={dish}>
            <img key={photo.url} src={photo.url} alt={dish.name} />
          </DishGallery>
        ) : (
          <img src="/images/noodles.jpg" alt="Sợi mì tươi" />
        )}
        <div className="vapor" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      </div>
    </div>
  );
}
