import type { Dish } from '../../services/api/types';

const illustrations: Record<string, string> = {
  SHOYU: 'shoyu',
  MISO: 'miso',
  SPICY: 'tantan',
  GYOZA: 'gyoza',
};
export function dishImages(dish: Dish) {
  if (dish.media.length) return dish.media;
  const name = illustrations[dish.code];
  return name ? [{ url: `/images/menu/${name}.jpg`, alt: `Ảnh minh họa AI · ${dish.name}` }] : [];
}
