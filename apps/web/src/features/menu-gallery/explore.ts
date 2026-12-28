import type { MenuHighlight } from '@nhatlee/contracts';
import { normalize } from '../../services/api/client';
import type { Dish } from '../../services/api/types';

export const highlightNames: Record<MenuHighlight, string> = {
  daily: 'Đặc biệt hôm nay',
  seasonal: 'Theo mùa',
  chef: 'Đầu bếp chọn',
};
export const heat = ['Không cay', 'Cay nhẹ', 'Cay vừa', 'Cay nhiều'];
export const depth = ['Rất nhẹ', 'Thanh', 'Vừa vị', 'Đậm đà'];
export const favoriteKey = (id: string) => 'nhatlee-favorite:' + id;
export function isFavorite(id: string) {
  try {
    return localStorage.getItem(favoriteKey(id)) === '1';
  } catch {
    return false;
  }
}
export function matchesQuery(dish: Dish, query: string) {
  const text = normalize(
    [
      dish.name,
      dish.name_ja,
      dish.category_name,
      dish.description,
      dish.broth,
      dish.public_recipe,
      ...dish.options.filter((o) => o.active).map((o) => o.name),
      ...(dish.highlights ?? []).map((h) => h.note),
    ].join(' '),
  );
  return normalize(query.trim())
    .split(/\s+/)
    .every((word) => text.includes(word));
}
export function rank(d: Dish) {
  return (
    (d.available ? 16 : 0) +
    (d.highlights ?? []).reduce((n, h) => n + { daily: 8, chef: 4, seasonal: 2 }[h.kind], 0) +
    Number(d.featured)
  );
}
