import { useState } from 'react';
import type { Dish } from '../../services/api/types';
import { dishImages } from './dishImages';

export function DishVisual({ dish }: { dish: Dish }) {
  const [failedUrl, setFailedUrl] = useState('');
  const images = dishImages(dish);
  return images[0]?.url && failedUrl !== images[0].url ? (
    <img
      className="dish-photo"
      src={images[0].url}
      alt={images[0].alt || dish.name}
      loading="lazy"
      decoding="async"
      onError={() => setFailedUrl(images[0]?.url ?? '')}
    />
  ) : (
    <div className={`dish-art spice-${dish.spicy}`} role="img" aria-label={`${dish.name}`}>
      <div className="bowl">
        <span className="noodles" />
        <span className="egg" />
        <span className="greens" />
        <span className="chashu" />
      </div>
      <div className="dish-steam" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
